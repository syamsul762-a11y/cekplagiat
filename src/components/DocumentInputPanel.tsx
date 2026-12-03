import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  RotateCcw,
  ScanSearch,
  Sparkles,
  X,
} from 'lucide-react';

interface DocumentInputPanelProps {
  text: string;
  onTextChange: (value: string) => void;
  uploadedFileName: string | null;
  onFileExtracted: (extractedText: string, fileName: string) => void;
  onClearUploadedFile: () => void;
  onAnalyze: () => void;
  onReset: () => void;
  onLoadSample: () => void;
  isAnalyzing: boolean;
}

const ACCEPTED_MIME_MAP: Record<string, 'txt' | 'docx' | 'pdf'> = {
  'text/plain': 'txt',
  'application/pdf': 'pdf',
  'application/x-pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export function DocumentInputPanel({
  text,
  onTextChange,
  uploadedFileName,
  onFileExtracted,
  onClearUploadedFile,
  onAnalyze,
  onReset,
  onLoadSample,
  isAnalyzing,
}: DocumentInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const trimmed = text.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const charCount = text.length;
  const sentenceEstimate = trimmed
    ? trimmed.split(/(?<=[.!?])\s+|\n{2,}/).filter((s) => s.trim().length > 0).length
    : 0;

  const canAnalyze = !isAnalyzing && !isExtracting && trimmed.length >= 20 && wordCount >= 5;

  function openFilePicker() {
    if (isExtracting || isAnalyzing) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }

  function detectExtension(file: File): string {
    const nameExt = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (['txt', 'docx', 'pdf', 'doc'].includes(nameExt)) {
      return nameExt;
    }
    return ACCEPTED_MIME_MAP[file.type.toLowerCase()] ?? '';
  }

  async function processFile(file: File) {
    setUploadError(null);
    setUploadSuccess(null);

    const ext = detectExtension(file);
    if (ext === 'doc') {
      setUploadError(
        'Format .doc lama tidak didukung. Simpan ulang dokumen sebagai .docx, .pdf, atau .txt.'
      );
      return;
    }

    if (!['txt', 'docx', 'pdf'].includes(ext)) {
      setUploadError('Format file tidak didukung. Unggah file .txt, .docx, atau .pdf.');
      return;
    }

    if (file.size === 0) {
      setUploadError('File yang dipilih kosong (0 byte).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Ukuran file maksimal adalah 10 MB.');
      return;
    }

    setIsExtracting(true);
    try {
      // Ekstraksi langsung di browser untuk file teks polos (.txt) agar instan & andal
      if (ext === 'txt') {
        const rawText = (await file.text())
          .replace(/^\uFEFF/, '')
          .replace(/\0/g, '')
          .replace(/\r\n/g, '\n')
          .trim()
          .slice(0, 150_000);

        if (!rawText) {
          setUploadError('File .txt tidak memiliki teks yang dapat dibaca.');
          return;
        }

        const extractedWords = rawText.split(/\s+/).filter(Boolean).length;
        onFileExtracted(rawText, file.name);
        setUploadSuccess(`Berhasil memuat ${extractedWords.toLocaleString('id-ID')} kata dari ${file.name}.`);
        return;
      }

      const formData = new FormData();
      formData.append('file', file, file.name);

      const response = await fetch('/api/extract', {
        method: 'POST',
        body: formData,
      });

      const rawBody = await response.text();
      let payload: { text?: string; fileName?: string; wordCount?: number; error?: string } = {};
      try {
        payload = JSON.parse(rawBody) as typeof payload;
      } catch {
        payload = {};
      }

      if (!response.ok || !payload.text) {
        setUploadError(
          payload.error ??
            `Gagal mengekstrak teks dari dokumen (kode ${response.status}). Pastikan file .docx atau .pdf valid.`
        );
        return;
      }

      const extractedWords =
        typeof payload.wordCount === 'number'
          ? payload.wordCount
          : payload.text.split(/\s+/).filter(Boolean).length;

      onFileExtracted(payload.text, payload.fileName ?? file.name);
      setUploadSuccess(
        `Berhasil memuat ${extractedWords.toLocaleString('id-ID')} kata dari ${payload.fileName ?? file.name}.`
      );
    } catch {
      setUploadError('Gagal memproses file dokumen. Silakan periksa berkas dan coba lagi.');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleDragEnter(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (!isDragging) setIsDragging(true);
  }

  function handleDragOver(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDropzoneKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFilePicker();
    }
  }

  return (
    <section
      aria-label="Area Input Dokumen"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col rounded-xl border bg-white transition-colors dark:bg-slate-900 ${
        isDragging
          ? 'border-indigo-500 ring-2 ring-indigo-500/20 dark:border-indigo-400'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Header panel */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Dokumen Sumber
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tempelkan naskah atau unggah berkas untuk dipindai
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setUploadSuccess(null);
            onLoadSample();
          }}
          disabled={isAnalyzing || isExtracting}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span>Isi Contoh Teks</span>
        </button>
      </div>

      {/* Zona Drag & Drop + Klik Unggah */}
      <div className="px-5 pt-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleFileInputChange}
          className="hidden"
          id="veritext-file-upload"
        />

        <div
          role="button"
          tabIndex={0}
          onClick={openFilePicker}
          onKeyDown={handleDropzoneKeyDown}
          aria-label="Unggah dokumen .txt, .docx, atau .pdf"
          className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
              : 'border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-indigo-500 dark:hover:bg-slate-900'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {isExtracting ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            ) : (
              <FileUp className="h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            )}
            <div className="min-w-0">
              {uploadedFileName ? (
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span className="truncate font-medium">{uploadedFileName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadSuccess(null);
                      setUploadError(null);
                      onClearUploadedFile();
                    }}
                    aria-label="Hapus label nama file"
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {isDragging ? 'Lepaskan file di sini' : 'Klik atau seret & lepas file'}
                  </span>{' '}
                  (.txt, .docx, .pdf · maks. 10 MB)
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isExtracting || isAnalyzing}
            onClick={(e) => {
              e.stopPropagation();
              openFilePicker();
            }}
            className="inline-flex min-h-[36px] cursor-pointer items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {isExtracting ? 'Mengekstrak...' : 'Pilih File'}
          </button>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}

        {uploadSuccess && !uploadError && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{uploadSuccess}</span>
          </div>
        )}
      </div>

      {/* Textarea utama */}
      <div className="flex flex-1 flex-col px-5 py-4">
        <label htmlFor="veritext-editor" className="sr-only">
          Teks dokumen untuk dianalisis
        </label>
        <textarea
          id="veritext-editor"
          value={text}
          onChange={(e) => {
            if (uploadSuccess) setUploadSuccess(null);
            onTextChange(e.target.value);
          }}
          placeholder="Tempelkan esai, artikel, makalah, atau laporan Anda di sini (minimal 5 kata / 20 karakter)..."
          rows={15}
          spellCheck={false}
          className="min-h-[340px] w-full flex-1 resize-y rounded-lg border border-slate-200 bg-slate-50/40 p-4 text-[15px] leading-[1.7] text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
        />

        {/* Penghitung kata & karakter real-time */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {wordCount.toLocaleString('id-ID')}
              </strong>{' '}
              kata
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {charCount.toLocaleString('id-ID')}
              </strong>{' '}
              karakter
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {sentenceEstimate.toLocaleString('id-ID')}
              </strong>{' '}
              kalimat
            </span>
          </div>

          <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
            Batas 150.000 karakter
          </span>
        </div>
      </div>

      {/* Tombol Aksi Utama */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setUploadSuccess(null);
            onReset();
          }}
          disabled={isAnalyzing || (!text && !uploadedFileName)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Hapus / Reset</span>
        </button>

        <button
          type="button"
          onClick={onAnalyze}
          disabled={!canAnalyze}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-indigo-400 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:disabled:bg-indigo-900/60 dark:disabled:text-indigo-300/60 whitespace-nowrap shrink-0"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Memindai Dokumen...</span>
            </>
          ) : (
            <>
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              <span>Analisis Teks</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
