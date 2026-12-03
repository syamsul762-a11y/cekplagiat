import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileSearch,
  Globe,
  RotateCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AnalysisResult,
  SentenceAnalysis,
  SentenceClassification,
} from '../types/analysis.ts';
import { exportAnalysisToPdf, formatSummaryForClipboard } from '../utils/exportPdf.ts';
import { DonutScoreCard } from './DonutScoreCard.tsx';

interface AnalysisDashboardProps {
  result: AnalysisResult | null;
  isLoading: boolean;
  error: string | null;
  uploadedFileName: string | null;
  onRetry: () => void;
  onRunSample: () => void;
}

type HighlightFilter = 'all' | 'plagiarism' | 'ai' | 'human';

function safeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return '#';
}

export function AnalysisDashboard({
  result,
  isLoading,
  error,
  uploadedFileName,
  onRetry,
  onRunSample,
}: AnalysisDashboardProps) {
  const [filter, setFilter] = useState<HighlightFilter>('all');
  const [selectedSentence, setSelectedSentence] = useState<SentenceAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const highlightSectionRef = useRef<HTMLDivElement | null>(null);

  async function handleCopySummary() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(formatSummaryForClipboard(result));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored silently
    }
  }

  function handleDownloadPdf() {
    if (!result) return;
    exportAnalysisToPdf(result, uploadedFileName ?? undefined);
  }

  function getHighlightClasses(classification: SentenceClassification, isSelected: boolean): string {
    const selectedRing = isSelected
      ? 'ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 dark:ring-offset-slate-900'
      : '';

    switch (classification) {
      case 'plagiarism':
      case 'both':
        return `bg-rose-100/90 text-rose-950 border-b-2 border-rose-500 hover:bg-rose-200/80 dark:bg-rose-950/60 dark:text-rose-100 dark:border-rose-400 dark:hover:bg-rose-900/70 ${selectedRing}`;
      case 'ai':
        return `bg-indigo-100/85 text-indigo-950 border-b-2 border-indigo-500 hover:bg-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-100 dark:border-indigo-400 dark:hover:bg-indigo-900/70 ${selectedRing}`;
      case 'human':
      default:
        return `hover:bg-slate-100 dark:hover:bg-slate-800/80 ${selectedRing}`;
    }
  }

  function matchesFilter(s: SentenceAnalysis): boolean {
    if (filter === 'all') return true;
    if (filter === 'plagiarism') return s.classification === 'plagiarism' || s.classification === 'both';
    if (filter === 'ai') return s.classification === 'ai' || s.classification === 'both';
    return s.classification === 'human';
  }

  // 1. State Loading Skeleton
  if (isLoading) {
    return (
      <section
        aria-label="Memindai Dokumen"
        aria-busy="true"
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="space-y-2">
            <div className="h-5 w-52 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-72 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
          <div className="h-9 w-28 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex items-center gap-5 rounded-xl border border-slate-200 p-5 dark:border-slate-800"
            >
              <div className="h-24 w-24 shrink-0 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
              <div className="flex-1 space-y-2.5">
                <div className="h-3 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-4 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-3 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-4 dark:border-slate-800">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-5 w-14 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      </section>
    );
  }

  // 2. State Error
  if (error) {
    return (
      <section
        aria-label="Kesalahan Analisis"
        className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-white px-6 py-16 text-center dark:border-rose-900/50 dark:bg-slate-900"
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Analisis Tidak Dapat Diselesaikan
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          <span>Coba Lagi</span>
        </button>
      </section>
    );
  }

  // 3. State Empty (belum ada hasil)
  if (!result) {
    return (
      <section
        aria-label="Dashboard Hasil Analisis"
        className="flex h-full min-h-[460px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600 dark:border-slate-800 dark:bg-slate-950 dark:text-indigo-400">
          <FileSearch className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Siap Memverifikasi Orisinalitas Dokumen
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Masukkan teks atau unggah berkas di kolom kiri, lalu klik{' '}
          <strong className="font-semibold text-slate-900 dark:text-slate-200">
            Analisis Teks
          </strong>{' '}
          untuk melihat skor plagiarisme, probabilitas konten AI, highlight kalimat, dan daftar sumber kemiripan.
        </p>

        <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-3 text-left text-xs text-slate-600 dark:text-slate-400">
          <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-slate-200">Deteksi Plagiarisme</p>
            <p className="mt-1">Mencocokkan frasa dengan repositori akademik dan menautkan URL sumber.</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-slate-200">Deteksi Konten AI</p>
            <p className="mt-1">Mengukur perplexity, burstiness, dan pola sintaksis generasi model AI.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRunSample}
          className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Uji dengan Contoh Teks</span>
        </button>
      </section>
    );
  }

  // 4. Populated State
  const activeSentence =
    selectedSentence
      ? (result.sentences.find(
          (s) => s.id === selectedSentence.id && s.text === selectedSentence.text
        ) ?? null)
      : null;

  return (
    <section aria-label="Hasil Analisis Dokumen" className="space-y-5">
      {/* Header Verdict & Tombol Ekspor */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Ringkasan Audit</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(result.analyzedAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {result.verdict}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {result.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Ringkasan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Skor (2 Donut Charts) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DonutScoreCard
          title="Skor Plagiarisme"
          percentage={result.plagiarismScore}
          secondaryLabel="Orisinalitas"
          secondaryValue={result.originalityScore}
          variant="plagiarism"
        />
        <DonutScoreCard
          title="Skor Deteksi AI"
          percentage={result.aiScore}
          secondaryLabel="Tulisan Manusia"
          secondaryValue={result.humanScore}
          variant="ai"
          footnote={
            result.aiSourceAttribution?.isAiDetected
              ? `Perkiraan: ${result.aiSourceAttribution.primaryEstimate}`
              : 'Gaya penulisan alami manusia'
          }
        />
      </div>

      {/* Perkiraan Sumber AI */}
      {result.aiSourceAttribution && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Perkiraan Sumber AI
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {result.aiSourceAttribution.primaryEstimate}
              </span>
              {result.aiSourceAttribution.isAiDetected && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-indigo-700 tabular-nums dark:text-indigo-400">
                    Kecocokan {result.aiSourceAttribution.confidence}%
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-4 px-5 py-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {result.aiSourceAttribution.summary}
            </p>

            {result.aiSourceAttribution.isAiDetected &&
              result.aiSourceAttribution.candidates.length > 0 && (
                <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                  {result.aiSourceAttribution.candidates.map((candidate, idx) => (
                    <div key={candidate.id} className="py-3 first:pt-3 last:pb-0">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`font-semibold ${
                              idx === 0
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {candidate.name}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {candidate.vendor}
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-indigo-700 tabular-nums dark:text-indigo-400">
                          {candidate.confidence}%
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            idx === 0
                              ? 'bg-indigo-600 dark:bg-indigo-400'
                              : 'bg-slate-400 dark:bg-slate-600'
                          }`}
                          style={{ width: `${candidate.confidence}%` }}
                        />
                      </div>

                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {candidate.matchedSignals.join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Strip Metrik Linguistik */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Perplexity</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {result.metrics.perplexityEstimate}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Burstiness</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {result.metrics.burstinessIndex}/100
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Keragaman Leksikal</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {result.metrics.lexicalDiversity}%
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Rata-rata Kalimat</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {result.metrics.avgSentenceLength} kata
          </p>
        </div>
      </div>

      {/* Highlight Teks Interaktif */}
      <div
        ref={highlightSectionRef}
        className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Highlight Teks Interaktif
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik kalimat bertanda untuk melihat detail analisis atau URL sumber
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter highlight kalimat"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'plagiarism', label: 'Plagiat' },
                { id: 'ai', label: 'AI' },
                { id: 'human', label: 'Manusia' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legenda Warna */}
        <div className="flex flex-wrap items-center gap-5 border-b border-slate-100 px-5 py-2.5 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border-b-2 border-rose-500 bg-rose-200 dark:bg-rose-900" aria-hidden="true" />
            <span>Indikasi Plagiarisme</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border-b-2 border-indigo-500 bg-indigo-200 dark:bg-indigo-900" aria-hidden="true" />
            <span>Indikasi Kuat AI</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950" aria-hidden="true" />
            <span>Tulisan Alami Manusia</span>
          </div>
        </div>

        {/* Isi Teks Ter-highlight */}
        <div className="px-5 py-4 text-[15px] leading-[1.85] text-slate-800 dark:text-slate-200">
          {result.sentences.filter(matchesFilter).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada kalimat yang cocok dengan filter ini.
            </p>
          ) : (
            <div className="space-y-2">
              <p>
                {result.sentences.map((sentence) => {
                  const visible = matchesFilter(sentence);
                  if (!visible) return null;
                  const isSelected = activeSentence?.id === sentence.id;
                  return (
                    <span key={sentence.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSentence(isSelected ? null : sentence)
                        }
                        className={`inline cursor-pointer rounded-xs px-1 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-indigo-600 ${getHighlightClasses(
                          sentence.classification,
                          isSelected
                        )}`}
                      >
                        {sentence.text}
                      </button>{' '}
                    </span>
                  );
                })}
              </p>
            </div>
          )}
        </div>

        {/* Pop-up / Detail Card Interaktif untuk Kalimat yang Diklik */}
        {activeSentence && (
          <div
            role="region"
            aria-label="Detail Kalimat Terpilih"
            className="border-t border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      activeSentence.classification === 'plagiarism' ||
                      activeSentence.classification === 'both'
                        ? 'text-rose-700 dark:text-rose-400'
                        : activeSentence.classification === 'ai'
                          ? 'text-indigo-700 dark:text-indigo-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {activeSentence.classification === 'both'
                      ? 'Terdeteksi Plagiat & Indikasi AI'
                      : activeSentence.classification === 'plagiarism'
                        ? 'Terdeteksi Kemiripan Sumber'
                        : activeSentence.classification === 'ai'
                          ? 'Terindikasi Ditulis oleh AI'
                          : 'Kalimat Alami Manusia'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                    Kalimat #{activeSentence.index + 1}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                    AI {activeSentence.aiProbability}%
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                    Plagiat {activeSentence.plagiarismScore}%
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeSentence.reason}
                </p>
                {activeSentence.suspectedAiModel && (
                  <p className="text-xs text-indigo-700 dark:text-indigo-300">
                    Perkiraan gaya model AI:{' '}
                    <span className="font-semibold">{activeSentence.suspectedAiModel}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedSentence(null)}
                aria-label="Tutup detail kalimat"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeSentence.matchedUrl && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-white p-3 dark:border-rose-900/50 dark:bg-slate-900">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {activeSentence.matchedTitle ?? 'Sumber Referensi Cocok'}
                  </p>
                  {activeSentence.matchedSnippet && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {activeSentence.matchedSnippet}
                    </p>
                  )}
                  <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {activeSentence.matchedUrl}
                  </p>
                </div>

                <a
                  href={safeHttpUrl(activeSentence.matchedUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-indigo-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-slate-700"
                >
                  <span>Buka Sumber</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Daftar Sumber Plagiarisme */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Sumber Plagiarisme Terdeteksi
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {result.sources.length} sumber
          </span>
        </div>

        {result.sources.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 text-sm text-slate-600 dark:text-slate-400">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              Tidak ditemukan kecocokan signifikan dengan sumber publik yang terindeks.
            </span>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {result.sources.map((src) => (
              <li key={src.id} className="px-5 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{src.sourceType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{src.domain}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{src.matchedWords} kata cocok</span>
                    </div>

                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-indigo-600 hover:underline dark:text-slate-100 dark:hover:text-indigo-400"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>

                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      “{src.snippet}”
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="font-mono text-base font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                      {src.matchPercentage}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const match = result.sentences.find(
                          (s) => s.matchedSourceId === src.id
                        );
                        if (match) {
                          setFilter('all');
                          setSelectedSentence(match);
                          highlightSectionRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                          });
                        }
                      }}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Lihat di teks
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
