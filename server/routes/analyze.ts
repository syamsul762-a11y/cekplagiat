import { Router, type Request, type Response } from 'express';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'node:path';
import { definePDFJSModule, extractText as extractPdfText } from 'unpdf';
import type { AnalyzeRequestPayload } from '../../src/types/analysis.ts';
import { analyzeDocumentText } from '../analyzers/index.ts';

// Gunakan build legacy pdfjs-dist penuh di Node (termasuk CMaps & standard_fonts)
definePDFJSModule(() => import('pdfjs-dist/legacy/build/pdf.mjs'));

const MAX_TEXT_LENGTH = 150_000;
const MIN_TEXT_LENGTH = 20;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set(['.txt', '.docx', '.pdf']);
const ALLOWED_MIME_TYPES = new Set([
  'text/plain',
  'application/pdf',
  'application/x-pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);

function decodeOriginalFilename(rawName: string): string {
  try {
    return Buffer.from(rawName, 'latin1').toString('utf8');
  } catch {
    return rawName;
  }
}

function resolveFileFormat(file: Express.Multer.File): '.txt' | '.docx' | '.pdf' | '.doc' | null {
  const decodedName = decodeOriginalFilename(file.originalname);
  const ext = path.extname(decodedName).toLowerCase();

  if (ext === '.txt' || ext === '.docx' || ext === '.pdf') {
    return ext;
  }
  if (ext === '.doc') {
    return '.doc';
  }

  const mime = (file.mimetype || '').toLowerCase();
  if (mime === 'text/plain') return '.txt';
  if (mime === 'application/pdf' || mime === 'application/x-pdf') return '.pdf';
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return '.docx';
  }
  if (mime === 'application/msword') return '.doc';

  return null;
}

async function extractDocxWithZipFallback(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value ?? '').trim();
    if (text) return text;
  } catch {
    // Lanjut ke fallback JSZip XML bila mammoth gagal pada gaya/XML khusus
  }

  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Struktur file DOCX tidak valid.');
  }
  const xml = await docFile.async('string');
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<w:tab[^>]*\/>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .trim();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const format = resolveFileFormat(file);
    if (format === '.doc') {
      cb(new Error('Format .doc lama tidak didukung. Simpan ulang dokumen sebagai .docx, .pdf, atau .txt.'));
      return;
    }
    if (!format || !ALLOWED_EXTENSIONS.has(format)) {
      const mime = (file.mimetype || '').toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        cb(new Error('Format file tidak didukung. Gunakan file .txt, .docx, atau .pdf.'));
        return;
      }
    }
    cb(null, true);
  },
});

export const analyzeRouter = Router();

analyzeRouter.post('/analyze', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<AnalyzeRequestPayload> | undefined;
    if (!body || typeof body.text !== 'string') {
      res.status(400).json({
        error: 'Parameter "text" wajib diisi dan harus berupa string.',
      });
      return;
    }

    const sanitizedText = body.text.replace(/\0/g, '').trim();

    if (sanitizedText.length < MIN_TEXT_LENGTH) {
      res.status(400).json({
        error: `Teks terlalu pendek untuk dianalisis (minimal ${MIN_TEXT_LENGTH} karakter).`,
      });
      return;
    }

    if (sanitizedText.length > MAX_TEXT_LENGTH) {
      res.status(400).json({
        error: `Panjang teks melebihi batas maksimal ${MAX_TEXT_LENGTH.toLocaleString('id-ID')} karakter.`,
      });
      return;
    }

    const wordCount = sanitizedText.split(/\s+/).filter(Boolean).length;
    if (wordCount < 5) {
      res.status(400).json({
        error: 'Masukkan minimal 5 kata agar analisis linguistik dan plagiarisme dapat dijalankan.',
      });
      return;
    }

    const sensitivity = body.sensitivity === 'strict' ? 'strict' : 'standard';
    const result = await analyzeDocumentText(sanitizedText, sensitivity);
    res.json(result);
  } catch {
    res.status(500).json({
      error: 'Terjadi kesalahan saat memproses analisis dokumen. Silakan coba lagi.',
    });
  }
});

analyzeRouter.post('/extract', (req: Request, res: Response) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const message =
        uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran file maksimal adalah 10 MB.'
          : uploadErr instanceof Error
            ? uploadErr.message
            : 'Gagal mengunggah file.';
      res.status(400).json({ error: message });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Tidak ada file yang diterima.' });
      return;
    }

    const originalName = path.basename(decodeOriginalFilename(req.file.originalname));
    const format = resolveFileFormat(req.file);

    try {
      let extracted = '';

      if (format === '.txt') {
        extracted = req.file.buffer.toString('utf-8').replace(/^\uFEFF/, '');
      } else if (format === '.docx') {
        extracted = await extractDocxWithZipFallback(req.file.buffer);
      } else if (format === '.pdf') {
        const result = await extractPdfText(new Uint8Array(req.file.buffer), {
          mergePages: true,
        });
        extracted = typeof result.text === 'string' ? result.text : '';
      } else if (format === '.doc') {
        res.status(400).json({
          error: 'Format .doc lama tidak didukung. Simpan ulang sebagai .docx, .pdf, atau .txt.',
        });
        return;
      } else {
        res.status(400).json({
          error: 'Format file tidak didukung. Gunakan .txt, .docx, atau .pdf.',
        });
        return;
      }

      const cleaned = extracted
        .replace(/\0/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, MAX_TEXT_LENGTH);

      if (!cleaned) {
        res.status(422).json({
          error:
            format === '.pdf'
              ? 'Tidak ada teks yang dapat diekstrak dari PDF ini (kemungkinan PDF hasil pindaian/gambar).'
              : 'Dokumen kosong atau tidak memiliki teks yang dapat dibaca.',
        });
        return;
      }

      const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
      res.json({
        fileName: originalName,
        text: cleaned,
        wordCount,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      res.status(422).json({
        error: /password/i.test(msg)
          ? 'Dokumen PDF dilindungi kata sandi. Hapus proteksi kata sandi terlebih dahulu.'
          : 'Gagal membaca isi dokumen. Pastikan file tidak rusak atau terenkripsi kata sandi.',
      });
    }
  });
});
