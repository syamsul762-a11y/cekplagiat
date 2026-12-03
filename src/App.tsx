import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AnalysisDashboard } from './components/AnalysisDashboard.tsx';
import { DocumentInputPanel } from './components/DocumentInputPanel.tsx';
import { SAMPLE_DOCUMENT_TEXT } from './data/sampleText.ts';
import { runMockAnalysisEngine } from './engine/analysisEngine.ts';
import { searchLiveReferenceCorpus } from './engine/liveCorpusSearch.ts';
import type { AnalysisResult } from './types/analysis.ts';

type ThemeMode = 'light' | 'dark';
type SensitivityMode = 'standard' | 'strict';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('veritext-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Fallback gracefully
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [text, setText] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState<SensitivityMode>('standard');

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('veritext-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  async function runBrowserFallbackAnalysis(
    targetText: string,
    mode: SensitivityMode
  ): Promise<AnalysisResult> {
    const liveDocs = await searchLiveReferenceCorpus(targetText);
    return runMockAnalysisEngine(targetText, mode, undefined, liveDocs);
  }

  async function runAnalysis(targetText: string, mode: SensitivityMode = sensitivity) {
    const trimmed = targetText.trim();
    if (trimmed.length < 20) {
      setError('Masukkan minimal 20 karakter (dan 5 kata) untuk memulai analisis.');
      return;
    }

    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount < 5) {
      setError('Masukkan minimal 5 kata agar analisis linguistik dan plagiarisme dapat dijalankan.');
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: targetText, sensitivity: mode }),
      });

      const rawText = await response.text();
      let payload: (AnalysisResult & { error?: string }) | null = null;
      try {
        payload = JSON.parse(rawText) as AnalysisResult & { error?: string };
      } catch {
        payload = null;
      }

      if (response.ok && payload && Array.isArray(payload.sentences)) {
        setResult(payload);
        return;
      }

      // Hanya tampilkan error langsung bila input ditolak (400/422) dengan pesan valid dari server
      if (response.status >= 400 && response.status < 500 && response.status !== 404 && payload?.error) {
        setError(payload.error);
        return;
      }

      // Bila endpoint /api/analyze mengembalikan 404 (mode static/preview) atau 5xx, jalankan engine isomorfik langsung di browser
      const fallbackResult = await runBrowserFallbackAnalysis(trimmed, mode);
      setResult(fallbackResult);
    } catch {
      try {
        const fallbackResult = await runBrowserFallbackAnalysis(trimmed, mode);
        setResult(fallbackResult);
      } catch {
        setError('Terjadi kesalahan saat menganalisis dokumen. Silakan coba lagi.');
      }
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleReset() {
    setText('');
    setUploadedFileName(null);
    setResult(null);
    setError(null);
  }

  function handleLoadSample() {
    setText(SAMPLE_DOCUMENT_TEXT);
    setUploadedFileName('Contoh-Artikel-Akademik.txt');
    setError(null);
  }

  function handleRunSampleAndAnalyze() {
    setText(SAMPLE_DOCUMENT_TEXT);
    setUploadedFileName('Contoh-Artikel-Akademik.txt');
    void runAnalysis(SAMPLE_DOCUMENT_TEXT, sensitivity);
  }

  function handleSensitivityChange(nextMode: SensitivityMode) {
    setSensitivity(nextMode);
    if (result && text.trim().length >= 20) {
      void runAnalysis(text, nextMode);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar (3-Zone Contract) */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#pemeriksa"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            VeriText
          </a>

          <nav
            aria-label="Navigasi Utama"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-400"
          >
            <a
              href="#pemeriksa"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-slate-100"
            >
              Pemeriksa
            </a>
            <a
              href="#hasil"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-slate-100"
            >
              Hasil Skor
            </a>
            <a
              href="#panduan-metrik"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-slate-100"
            >
              Metodologi
            </a>
            <a
              href="#integrasi"
              className="transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-slate-100"
            >
              Integrasi API
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  <span>Mode Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Workspace Toolbar */}
        <div
          id="pemeriksa"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Ruang Kerja</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Pemeriksaan Dokumen
              </span>
              {uploadedFileName && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-mono text-indigo-600 dark:text-indigo-400">
                    {uploadedFileName}
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Audit Plagiarisme &amp; Deteksi Konten AI
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sensitivitas:
            </span>
            <div
              role="group"
              aria-label="Tingkat sensitivitas analisis"
              className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => handleSensitivityChange('standard')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sensitivity === 'standard'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Standar
              </button>
              <button
                type="button"
                onClick={() => handleSensitivityChange('strict')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sensitivity === 'strict'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Ketat
              </button>
            </div>
          </div>
        </div>

        {/* 2-Column Split Screen Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <DocumentInputPanel
              text={text}
              onTextChange={(val) => {
                setText(val);
                if (error) setError(null);
              }}
              uploadedFileName={uploadedFileName}
              onFileExtracted={(extractedText, fileName) => {
                setText(extractedText);
                setUploadedFileName(fileName);
                setError(null);
              }}
              onClearUploadedFile={() => setUploadedFileName(null)}
              onAnalyze={() => void runAnalysis(text)}
              onReset={handleReset}
              onLoadSample={handleLoadSample}
              isAnalyzing={isAnalyzing}
            />
          </div>

          <div id="hasil" className="lg:col-span-6">
            <AnalysisDashboard
              result={result}
              isLoading={isAnalyzing}
              error={error}
              uploadedFileName={uploadedFileName}
              onRetry={() => void runAnalysis(text)}
              onRunSample={handleRunSampleAndAnalyze}
            />
          </div>
        </div>

        {/* Metodologi & Panduan Interpretasi */}
        <section
          id="panduan-metrik"
          className="mt-10 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 md:grid-cols-3 dark:border-slate-800"
        >
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Analisis Perplexity &amp; Burstiness
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Teks buatan AI cenderung memiliki tingkat prediktabilitas tinggi (perplexity rendah) serta panjang kalimat yang seragam (burstiness rendah). Penulis manusia secara alami mencampur kalimat pendek dan panjang dengan diksi yang lebih bervariasi.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pencocokan Frasa &amp; Korpus
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Setiap kalimat dibandingkan terhadap indeks frasa kanonik, struktur n-gram, dan pengulangan internal. Kalimat yang cocok ditandai warna merah/oranye dan terhubung langsung ke kartu tautan sumber terkait.
            </p>
          </div>

          <div id="integrasi" className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Arsitektur API Modular
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Endpoint <code className="font-mono text-slate-800 dark:text-slate-200">/api/analyze</code> menggunakan mesin linguistik bawaan secara default dan siap dihubungkan ke OpenAI, HuggingFace, Google Custom Search, atau Bing Search melalui variabel lingkungan server.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <span>
            &copy; 2026 Syamsul Arifin · Hak Cipta Dilindungi
          </span>
          <span>VeriText · Mendukung format .txt, .docx, dan .pdf</span>
        </div>
      </footer>
    </div>
  );
}
