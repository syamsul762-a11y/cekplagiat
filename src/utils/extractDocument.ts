import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_TEXT_LENGTH = 150_000;

export type SupportedFormat = 'txt' | 'docx' | 'pdf';

export interface ExtractedDocumentResult {
  fileName: string;
  text: string;
  wordCount: number;
}

const MIME_TO_FORMAT: Record<string, SupportedFormat> = {
  'text/plain': 'txt',
  'text/markdown': 'txt',
  'application/pdf': 'pdf',
  'application/x-pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export function detectDocumentFormat(file: File): SupportedFormat | 'doc' | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'txt' || ext === 'docx' || ext === 'pdf') {
    return ext;
  }
  if (ext === 'doc') {
    return 'doc';
  }
  const mime = (file.type || '').toLowerCase();
  if (mime === 'application/msword') return 'doc';
  return MIME_TO_FORMAT[mime] ?? null;
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\0/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

async function extractTxtInBrowser(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  // Jika banyak karakter pengganti UTF-8 muncul, coba fallback Windows-1252 / Latin-1
  const replacementCount = (utf8Text.match(/\uFFFD/g) ?? []).length;
  if (replacementCount > 5) {
    return new TextDecoder('windows-1252').decode(buffer);
  }
  return utf8Text;
}

function extractParagraphsFromWordXml(xmlString: string): string {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, 'application/xml');
  const parseError = xmlDoc.getElementsByTagName('parsererror');
  if (parseError.length > 0) {
    // Fallback regex bila XML memiliki namespace/tag tak standar
    return xmlString
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<w:tab[^>]*\/>/g, ' ')
      .replace(/<[^>]+>/g, '');
  }

  const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));
  if (paragraphs.length === 0) {
    const textNodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 't'));
    return textNodes.map((n) => n.textContent ?? '').join(' ');
  }

  const lines: string[] = [];
  for (const p of paragraphs) {
    const walker = xmlDoc.createTreeWalker(p, NodeFilter.SHOW_ELEMENT);
    let paragraphText = '';
    let node: Node | null = walker.currentNode;
    while (node) {
      if (node instanceof Element) {
        const local = node.localName;
        if (local === 't' || local === 'delText') {
          paragraphText += node.textContent ?? '';
        } else if (local === 'tab') {
          paragraphText += ' ';
        } else if (local === 'br' || local === 'cr') {
          paragraphText += '\n';
        }
      }
      node = walker.nextNode();
    }
    const trimmedLine = paragraphText.trim();
    if (trimmedLine) {
      lines.push(trimmedLine);
    }
  }

  return lines.join('\n\n');
}

async function extractDocxInBrowser(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const documentFile = zip.file('word/document.xml');
  if (!documentFile) {
    throw new Error('Struktur file DOCX tidak valid (word/document.xml tidak ditemukan).');
  }

  const parts: string[] = [];
  const mainXml = await documentFile.async('string');
  const mainText = extractParagraphsFromWordXml(mainXml);
  if (mainText) parts.push(mainText);

  // Sertakan teks dari catatan kaki / endnotes bila ada
  for (const extraPath of ['word/footnotes.xml', 'word/endnotes.xml']) {
    const extraFile = zip.file(extraPath);
    if (extraFile) {
      const extraXml = await extraFile.async('string');
      const extraText = extractParagraphsFromWordXml(extraXml);
      if (extraText) parts.push(extraText);
    }
  }

  return parts.join('\n\n');
}

async function extractPdfInBrowser(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  try {
    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      let pageStr = '';
      let lastY: number | null = null;
      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const textItem = item as { str: string; hasEOL?: boolean; transform?: number[] };
        const currentY = Array.isArray(textItem.transform) ? textItem.transform[5] : null;
        if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 4) {
          pageStr += '\n';
        }
        pageStr += textItem.str;
        if (textItem.hasEOL) {
          pageStr += '\n';
        } else if (textItem.str && !textItem.str.endsWith(' ')) {
          pageStr += ' ';
        }
        if (currentY !== null) lastY = currentY;
      }

      const cleanedPage = pageStr.replace(/[ \t]+/g, ' ').trim();
      if (cleanedPage) {
        pageTexts.push(cleanedPage);
      }
      page.cleanup();
    }
    return pageTexts.join('\n\n');
  } finally {
    await loadingTask.destroy();
  }
}

async function extractViaServerFallback(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file, file.name);

  const response = await fetch('/api/extract', {
    method: 'POST',
    body: formData,
  });

  const rawBody = await response.text();
  let payload: { text?: string; error?: string } = {};
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    payload = {};
  }

  if (!response.ok || !payload.text) {
    throw new Error(
      payload.error ??
        `Gagal mengekstrak teks dari dokumen (status ${response.status}).`
    );
  }

  return payload.text;
}

export async function extractDocumentText(file: File): Promise<ExtractedDocumentResult> {
  const format = detectDocumentFormat(file);
  if (format === 'doc') {
    throw new Error(
      'Format .doc lama tidak didukung. Simpan ulang dokumen sebagai .docx, .pdf, atau .txt.'
    );
  }
  if (!format) {
    throw new Error('Format file tidak didukung. Unggah file .txt, .docx, atau .pdf.');
  }
  if (file.size === 0) {
    throw new Error('File yang dipilih kosong (0 byte).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal adalah 10 MB.');
  }

  let extracted = '';
  let browserError: unknown = null;

  try {
    if (format === 'txt') {
      extracted = await extractTxtInBrowser(file);
    } else if (format === 'docx') {
      extracted = await extractDocxInBrowser(file);
    } else if (format === 'pdf') {
      extracted = await extractPdfInBrowser(file);
    }
  } catch (err) {
    browserError = err;
  }

  let cleaned = normalizeExtractedText(extracted);

  // Jika ekstraksi browser gagal atau hasilnya kosong untuk .docx/.pdf, coba endpoint server /api/extract
  if (!cleaned && (format === 'docx' || format === 'pdf')) {
    try {
      const serverExtracted = await extractViaServerFallback(file);
      cleaned = normalizeExtractedText(serverExtracted);
    } catch (serverErr) {
      if (serverErr instanceof Error && serverErr.message) {
        throw serverErr;
      }
      if (browserError instanceof Error && browserError.message) {
        throw browserError;
      }
      throw new Error('Gagal membaca isi dokumen. Pastikan file tidak rusak atau terenkripsi.');
    }
  }

  if (!cleaned) {
    if (browserError instanceof Error && /password/i.test(browserError.message)) {
      throw new Error('Dokumen PDF dilindungi kata sandi. Hapus proteksi kata sandi terlebih dahulu.');
    }
    throw new Error(
      format === 'pdf'
        ? 'Tidak ada teks yang dapat diekstrak dari PDF ini (kemungkinan PDF berisi gambar/hasil scan tanpa lapisan teks).'
        : 'Dokumen kosong atau tidak memiliki teks yang dapat diekstrak.'
    );
  }

  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  return {
    fileName: file.name,
    text: cleaned,
    wordCount,
  };
}
