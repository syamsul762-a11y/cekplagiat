import { Router, type Request, type Response } from 'express';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'node:path';
import { extractText as extractPdfText } from 'unpdf';
import type { AnalyzeRequestPayload } from '../../src/types/analysis.ts';
import { analyzeDocumentText } from '../analyzers/index.ts';

const MAX_TEXT_LENGTH = 150_000;
const MIN_TEXT_LENGTH = 20;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set(['.txt', '.docx', '.pdf']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Format file tidak didukung. Gunakan .txt, .docx, atau .pdf.'));
      return;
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

    // Simulasi jeda pemrosesan singkat agar transisi UX & skeleton loader terasa natural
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

    try {
      const ext = path.extname(req.file.originalname).toLowerCase();
      let extracted = '';

      if (ext === '.txt') {
        extracted = req.file.buffer.toString('utf-8');
      } else if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer: req.file.buffer });
        extracted = result.value ?? '';
      } else if (ext === '.pdf') {
        const result = await extractPdfText(new Uint8Array(req.file.buffer), {
          mergePages: true,
        });
        extracted = typeof result.text === 'string' ? result.text : '';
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
          error: 'Tidak ada teks yang dapat diekstrak dari dokumen ini (kemungkinan PDF berbasis gambar/scan).',
        });
        return;
      }

      const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
      res.json({
        fileName: path.basename(req.file.originalname),
        text: cleaned,
        wordCount,
      });
    } catch {
      res.status(422).json({
        error: 'Gagal membaca isi dokumen. Pastikan file tidak rusak atau terenkripsi kata sandi.',
      });
    }
  });
});
