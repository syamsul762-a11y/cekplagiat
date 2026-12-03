import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface DonutScoreCardProps {
  title: string;
  percentage: number;
  secondaryLabel: string;
  secondaryValue: number;
  variant: 'plagiarism' | 'ai';
  footnote?: string;
}

export function DonutScoreCard({
  title,
  percentage,
  secondaryLabel,
  secondaryValue,
  variant,
  footnote,
}: DonutScoreCardProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const isHigh = variant === 'plagiarism' ? clamped >= 25 : clamped >= 65;
  const isMedium = variant === 'plagiarism' ? clamped >= 10 && clamped < 25 : clamped >= 35 && clamped < 65;

  const strokeColor =
    variant === 'plagiarism'
      ? isHigh
        ? 'stroke-rose-600 dark:stroke-rose-500'
        : isMedium
          ? 'stroke-amber-500 dark:stroke-amber-400'
          : 'stroke-emerald-600 dark:stroke-emerald-500'
      : isHigh
        ? 'stroke-indigo-600 dark:stroke-indigo-400'
        : isMedium
          ? 'stroke-violet-500 dark:stroke-violet-400'
          : 'stroke-emerald-600 dark:stroke-emerald-500';

  const statusTextColor =
    variant === 'plagiarism'
      ? isHigh
        ? 'text-rose-700 dark:text-rose-400'
        : isMedium
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-emerald-700 dark:text-emerald-400'
      : isHigh
        ? 'text-indigo-700 dark:text-indigo-400'
        : isMedium
          ? 'text-violet-700 dark:text-violet-400'
          : 'text-emerald-700 dark:text-emerald-400';

  const statusLabel =
    variant === 'plagiarism'
      ? isHigh
        ? 'Kemiripan Tinggi'
        : isMedium
          ? 'Kemiripan Sedang'
          : 'Orisinalitas Baik'
      : isHigh
        ? 'Indikasi Kuat AI'
        : isMedium
          ? 'Campuran AI & Manusia'
          : 'Dominan Manusia';

  const StatusIcon = isHigh ? AlertTriangle : isMedium ? Info : CheckCircle2;

  return (
    <div className="flex items-center gap-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="relative h-24 w-24 shrink-0">
        <svg
          className="h-24 w-24 -rotate-90 transform"
          viewBox="0 0 88 88"
          role="img"
          aria-label={`${title}: ${clamped} persen`}
        >
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            strokeWidth="8"
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className={`${strokeColor} transition-[stroke-dashoffset] duration-700 ease-out`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {clamped}%
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <div className={`flex items-center gap-1.5 text-sm font-semibold ${statusTextColor}`}>
          <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{statusLabel}</span>
        </div>
        <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {secondaryLabel}: <span className="font-medium text-slate-700 dark:text-slate-300">{secondaryValue}%</span>
        </p>
        {footnote && (
          <p className="truncate text-xs text-slate-600 dark:text-slate-300" title={footnote}>
            {footnote}
          </p>
        )}
      </div>
    </div>
  );
}
