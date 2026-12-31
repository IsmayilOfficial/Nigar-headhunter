import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  RotateCcw,
  Scale,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { getSavedJobStatusLabel } from './SavedJobStatusFilter.tsx';
import {
  parseSalaryRangeFromListing,
  type SalaryCurrency,
} from './SalaryRangeFilterSlider.tsx';

interface OfferComparatorCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
  defaultCurrency: SalaryCurrency;
  onPrepInterviewForJob?: (job: JobListing) => void;
  onNegotiateSalaryForJob?: (job: JobListing) => void;
  onGoToPipeline: () => void;
}

type SubjectiveCriterion = 'growth' | 'flexibility' | 'benefits';
type WeightKey = 'salary' | 'fit' | SubjectiveCriterion;

interface JobRatings {
  growth: number;
  flexibility: number;
  benefits: number;
}

const RATINGS_STORAGE_KEY = 'nigar_offer_comparator_ratings_v1';
const WEIGHTS_STORAGE_KEY = 'nigar_offer_comparator_weights_v1';

const DEFAULT_WEIGHTS: Record<WeightKey, number> = {
  salary: 5,
  fit: 4,
  growth: 4,
  flexibility: 3,
  benefits: 3,
};

const DEFAULT_RATINGS: JobRatings = {
  growth: 3,
  flexibility: 3,
  benefits: 3,
};

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function loadRatings(): Record<string, JobRatings> {
  try {
    const raw = window.localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<JobRatings>>;
    const out: Record<string, JobRatings> = {};
    for (const [k, v] of Object.entries(parsed || {})) {
      if (!v || typeof v !== 'object') continue;
      out[k] = {
        growth: clampRating(v.growth),
        flexibility: clampRating(v.flexibility),
        benefits: clampRating(v.benefits),
      };
    }
    return out;
  } catch {
    return {};
  }
}

function loadWeights(): Record<WeightKey, number> {
  try {
    const raw = window.localStorage.getItem(WEIGHTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WEIGHTS };
    const parsed = JSON.parse(raw) as Partial<Record<WeightKey, number>>;
    return {
      salary: clampWeight(parsed.salary, DEFAULT_WEIGHTS.salary),
      fit: clampWeight(parsed.fit, DEFAULT_WEIGHTS.fit),
      growth: clampWeight(parsed.growth, DEFAULT_WEIGHTS.growth),
      flexibility: clampWeight(parsed.flexibility, DEFAULT_WEIGHTS.flexibility),
      benefits: clampWeight(parsed.benefits, DEFAULT_WEIGHTS.benefits),
    };
  } catch {
    return { ...DEFAULT_WEIGHTS };
  }
}

function clampRating(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, Math.round(n)));
}

function clampWeight(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(5, Math.round(n)));
}

function statusPriority(status?: JobListing['applicationStatus']): number {
  switch (status) {
    case 'offer':
      return 0;
    case 'interviewing':
      return 1;
    case 'applied':
      return 2;
    case 'saved':
      return 3;
    case 'rejected':
    case 'withdrawn':
    default:
      return 4;
  }
}

function fitToScore(fit: JobListing['fitLevel']): number {
  if (fit === 'strong') return 5;
  if (fit === 'good') return 3.8;
  return 2.5;
}

export const OfferComparatorCard: React.FC<OfferComparatorCardProps> = ({
  uiLang,
  profile,
  savedJobs,
  defaultCurrency,
  onPrepInterviewForJob,
  onNegotiateSalaryForJob,
  onGoToPipeline,
}) => {
  const copy = UI_COPY[uiLang].jobs.comparator;
  const fitLabels = UI_COPY[uiLang].jobs.fitLabels;

  const [currency, setCurrency] = useState<SalaryCurrency>(defaultCurrency);
  const [ratingsByUrl, setRatingsByUrl] = useState<Record<string, JobRatings>>(
    () => loadRatings()
  );
  const [weights, setWeights] = useState<Record<WeightKey, number>>(() =>
    loadWeights()
  );

  const sortedJobs = useMemo(
    () =>
      [...savedJobs].sort(
        (a, b) =>
          statusPriority(a.applicationStatus) -
          statusPriority(b.applicationStatus)
      ),
    [savedJobs]
  );

  const [selectedUrls, setSelectedUrls] = useState<string[]>(() =>
    sortedJobs.slice(0, 4).map((j) => j.sourceUrl)
  );

  useEffect(() => {
    setSelectedUrls((prev) => {
      const valid = prev.filter((url) =>
        savedJobs.some((j) => j.sourceUrl === url)
      );
      if (valid.length > 0) return valid;
      return sortedJobs.slice(0, 4).map((j) => j.sourceUrl);
    });
  }, [savedJobs, sortedJobs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        RATINGS_STORAGE_KEY,
        JSON.stringify(ratingsByUrl)
      );
    } catch {
      // Ignore storage failures
    }
  }, [ratingsByUrl]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WEIGHTS_STORAGE_KEY, JSON.stringify(weights));
    } catch {
      // Ignore storage failures
    }
  }, [weights]);

  const targetParsed = useMemo(
    () => parseSalaryRangeFromListing(profile.salaryExpectation, currency),
    [profile.salaryExpectation, currency]
  );
  const targetMid = targetParsed
    ? Math.round((targetParsed.min + targetParsed.max) / 2)
    : null;

  const comparedJobs = useMemo(
    () =>
      selectedUrls
        .map((url) => savedJobs.find((j) => j.sourceUrl === url))
        .filter((j): j is JobListing => Boolean(j)),
    [selectedUrls, savedJobs]
  );

  const maxMidSalary = useMemo(() => {
    let best = targetMid || 0;
    for (const job of comparedJobs) {
      const parsed = parseSalaryRangeFromListing(job.salary, currency);
      if (parsed) {
        const mid = (parsed.min + parsed.max) / 2;
        if (mid > best) best = mid;
      }
    }
    return best;
  }, [comparedJobs, currency, targetMid]);

  const scoredItems = useMemo(() => {
    const totalWeight =
      weights.salary +
      weights.fit +
      weights.growth +
      weights.flexibility +
      weights.benefits;

    return comparedJobs.map((job) => {
      const parsedSalary = parseSalaryRangeFromListing(job.salary, currency);
      const midSalary = parsedSalary
        ? Math.round((parsedSalary.min + parsedSalary.max) / 2)
        : null;

      let salaryScore = 2.5;
      if (midSalary !== null && maxMidSalary > 0) {
        salaryScore = Math.max(1, Math.min(5, (midSalary / maxMidSalary) * 5));
      }

      const fitScore = fitToScore(job.fitLevel);
      const ratings = ratingsByUrl[job.sourceUrl] || DEFAULT_RATINGS;

      const weightedSum =
        salaryScore * weights.salary +
        fitScore * weights.fit +
        ratings.growth * weights.growth +
        ratings.flexibility * weights.flexibility +
        ratings.benefits * weights.benefits;

      const score100 =
        totalWeight > 0 ? Math.round((weightedSum / (totalWeight * 5)) * 100) : 0;

      let vsTarget: 'above' | 'below' | 'aligned' | null = null;
      if (midSalary !== null && targetMid !== null && targetMid > 0) {
        const ratio = midSalary / targetMid;
        if (ratio >= 1.05) vsTarget = 'above';
        else if (ratio <= 0.95) vsTarget = 'below';
        else vsTarget = 'aligned';
      }

      return {
        job,
        parsedSalary,
        midSalary,
        salaryScore,
        fitScore,
        ratings,
        score100,
        vsTarget,
      };
    });
  }, [comparedJobs, currency, maxMidSalary, ratingsByUrl, targetMid, weights]);

  const bestScore = useMemo(
    () =>
      scoredItems.length > 1
        ? Math.max(...scoredItems.map((item) => item.score100))
        : -1,
    [scoredItems]
  );

  const toggleJobSelection = (sourceUrl: string) => {
    setSelectedUrls((prev) => {
      if (prev.includes(sourceUrl)) {
        return prev.filter((u) => u !== sourceUrl);
      }
      if (prev.length >= 4) return prev;
      return [...prev, sourceUrl];
    });
  };

  const handleSetRating = (
    sourceUrl: string,
    criterion: SubjectiveCriterion,
    value: number
  ) => {
    setRatingsByUrl((prev) => ({
      ...prev,
      [sourceUrl]: {
        ...(prev[sourceUrl] || DEFAULT_RATINGS),
        [criterion]: value,
      },
    }));
  };

  const [copiedMatrix, setCopiedMatrix] = useState(false);

  const handleResetAll = () => {
    setRatingsByUrl({});
    setWeights({ ...DEFAULT_WEIGHTS });
  };

  const buildComparisonMarkdown = () => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const ranked = [...scoredItems].sort((a, b) => b.score100 - a.score100);
    const lines = [
      `# ${copy.title}`,
      '',
      `- **Date**: ${dateKey}`,
      `- **Currency**: ${currency}`,
      `- **Weights**: Salary ${weights.salary} · Fit ${weights.fit} · Growth ${weights.growth} · Flexibility ${weights.flexibility} · Benefits ${weights.benefits}`,
      '',
      '| Rank | Role | Company | Mid Salary | Score | Growth | Flexibility | Benefits |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
      ...ranked.map((item, idx) => {
        const sal = item.midSalary !== null ? `${item.midSalary.toLocaleString()} ${currency}` : (item.job.salary || '—');
        return `| #${idx + 1} | ${item.job.title.replace(/\|/g, '/')} | ${item.job.company.replace(/\|/g, '/')} | ${sal} | **${item.score100}/100** | ${item.ratings.growth}/5 | ${item.ratings.flexibility}/5 | ${item.ratings.benefits}/5 |`;
      }),
    ];
    return lines.join('\n') + '\n';
  };

  const handleCopyMatrix = async () => {
    try {
      await navigator.clipboard.writeText(buildComparisonMarkdown());
      setCopiedMatrix(true);
      setTimeout(() => setCopiedMatrix(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadMatrixMd = () => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const blob = new Blob([buildComparisonMarkdown()], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offer_comparison_${dateKey}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (savedJobs.length < 2) {
    return (
      <div
        id="offer-comparator-empty"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3"
      >
        <Scale className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {copy.emptyTitle}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {copy.emptyDesc}
        </p>
        <button
          type="button"
          onClick={onGoToPipeline}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors"
        >
          <span>{copy.backToPipelineBtn}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const weightKeys: WeightKey[] = [
    'salary',
    'fit',
    'growth',
    'flexibility',
    'benefits',
  ];
  const subjectiveKeys: SubjectiveCriterion[] = [
    'growth',
    'flexibility',
    'benefits',
  ];

  return (
    <section
      id="offer-comparator-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={copy.currencyAria}
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {(['AZN', 'USD'] as SalaryCurrency[]).map((curr) => (
              <button
                key={curr}
                id={`comparator-currency-${curr.toLowerCase()}`}
                type="button"
                onClick={() => setCurrency(curr)}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                  currency === curr
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>

          <button
            id="comparator-copy-md-btn"
            type="button"
            disabled={scoredItems.length === 0}
            onClick={() => void handleCopyMatrix()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {copiedMatrix ? (
              <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedMatrix
                ? uiLang === 'az'
                  ? 'Kopyalandı'
                  : uiLang === 'ru'
                  ? 'Скопировано'
                  : 'Copied'
                : uiLang === 'az'
                ? 'Kopyala'
                : uiLang === 'ru'
                ? 'Копировать'
                : 'Copy'}
            </span>
          </button>

          <button
            id="comparator-download-md-btn"
            type="button"
            disabled={scoredItems.length === 0}
            onClick={handleDownloadMatrixMd}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.md</span>
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetRatingsBtn}</span>
          </button>
        </div>
      </div>

      {/* Job Picker Strip */}
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {copy.pickLabel}
          </span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {selectedUrls.length}/4 {copy.selectedCount}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {sortedJobs.map((job) => {
            const isSelected = selectedUrls.includes(job.sourceUrl);
            const atLimit = !isSelected && selectedUrls.length >= 4;
            return (
              <button
                key={job.sourceUrl}
                type="button"
                data-testid={`comparator-pick-${job.id}`}
                disabled={atLimit}
                onClick={() => toggleJobSelection(job.sourceUrl)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap max-w-full ${
                  isSelected
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 font-semibold'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45'
                }`}
              >
                {isSelected && <Check className="w-3 h-3 shrink-0" />}
                <span className="truncate max-w-[180px]">
                  {job.company} · {job.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Criteria Weights Bar */}
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {copy.weightsTitle}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {weightKeys.map((key) => (
            <label key={key} className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span className="truncate">{copy.criteria[key]}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {weights[key]}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={weights[key]}
                aria-label={`${copy.weightsTitle}: ${copy.criteria[key]}`}
                onChange={(e) =>
                  setWeights((prev) => ({
                    ...prev,
                    [key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-teal-700 dark:accent-teal-500"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Comparison Matrix */}
      {scoredItems.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {copy.noneSelectedHint}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <th className="w-40 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 align-top">
                  &nbsp;
                </th>
                {scoredItems.map(({ job, score100 }) => {
                  const isBest =
                    scoredItems.length > 1 && score100 === bestScore;
                  return (
                    <th
                      key={job.sourceUrl}
                      className={`px-4 py-3 align-top border-l border-slate-200 dark:border-slate-800 ${
                        isBest ? 'bg-teal-50/50 dark:bg-teal-950/20' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {job.title}
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                            {job.company}
                          </div>
                          {isBest && (
                            <div
                              data-testid="comparator-best-overall"
                              className="mt-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300"
                            >
                              {copy.bestOverall}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleJobSelection(job.sourceUrl)}
                          aria-label={`${copy.removeAria}: ${job.title}`}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {/* Weighted Score */}
              <tr>
                <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300 align-middle">
                  {copy.weightedScore}
                </th>
                {scoredItems.map(({ job, score100 }) => {
                  const isBest =
                    scoredItems.length > 1 && score100 === bestScore;
                  return (
                    <td
                      key={job.sourceUrl}
                      className={`px-4 py-3 border-l border-slate-200 dark:border-slate-800 ${
                        isBest ? 'bg-teal-50/40 dark:bg-teal-950/15' : ''
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <span
                          data-testid={`comparator-score-${job.id}`}
                          className={`text-lg font-bold font-mono tabular-nums ${
                            isBest
                              ? 'text-teal-800 dark:text-teal-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {score100}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                          /100
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isBest
                              ? 'bg-teal-700 dark:bg-teal-400'
                              : 'bg-slate-500 dark:bg-slate-400'
                          }`}
                          style={{ width: `${Math.max(4, score100)}%` }}
                        />
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Status */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400">
                  {copy.rows.status}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 font-medium text-slate-800 dark:text-slate-200"
                  >
                    {getSavedJobStatusLabel(
                      job.applicationStatus || 'saved',
                      uiLang
                    )}
                  </td>
                ))}
              </tr>

              {/* Salary */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400 align-top">
                  {copy.rows.salary}
                </th>
                {scoredItems.map(({ job, parsedSalary, midSalary, vsTarget }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 align-top"
                  >
                    {parsedSalary ? (
                      <div className="space-y-0.5">
                        <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {parsedSalary.min.toLocaleString()}
                          {parsedSalary.max > parsedSalary.min
                            ? ` – ${parsedSalary.max.toLocaleString()}`
                            : ''}{' '}
                          {currency}
                        </div>
                        {vsTarget && (
                          <div
                            className={`text-[11px] font-medium ${
                              vsTarget === 'above'
                                ? 'text-teal-700 dark:text-teal-400'
                                : vsTarget === 'below'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            ~{midSalary?.toLocaleString()} {currency} ·{' '}
                            {vsTarget === 'above'
                              ? copy.vsTargetAbove
                              : vsTarget === 'below'
                              ? copy.vsTargetBelow
                              : copy.vsTargetAligned}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">
                        {job.salary || copy.salaryUndisclosed}
                      </span>
                    )}
                  </td>
                ))}
              </tr>

              {/* Location */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400">
                  {copy.rows.location}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    {job.location}
                  </td>
                ))}
              </tr>

              {/* Match Fit */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400">
                  {copy.rows.fit}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className={`px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 font-semibold ${
                      job.fitLevel === 'strong'
                        ? 'text-teal-800 dark:text-teal-300'
                        : job.fitLevel === 'good'
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {fitLabels[job.fitLevel]}
                  </td>
                ))}
              </tr>

              {/* Gaps */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400 align-top">
                  {copy.rows.gaps}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 align-top text-slate-600 dark:text-slate-400"
                  >
                    {job.missingGaps.length > 0 ? (
                      <ul className="list-disc list-inside space-y-0.5">
                        {job.missingGaps.slice(0, 3).map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    ) : (
                      '—'
                    )}
                  </td>
                ))}
              </tr>

              {/* Subjective 1-5 Ratings */}
              {subjectiveKeys.map((criterion) => (
                <tr key={criterion}>
                  <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400">
                    {copy.criteria[criterion]}
                  </th>
                  {scoredItems.map(({ job, ratings }) => {
                    const current = ratings[criterion];
                    return (
                      <td
                        key={job.sourceUrl}
                        className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800"
                      >
                        <div
                          role="group"
                          aria-label={`${copy.criteria[criterion]}: ${job.company}`}
                          className="inline-flex items-center gap-1"
                        >
                          {[1, 2, 3, 4, 5].map((val) => (
                            <button
                              key={val}
                              type="button"
                              data-testid={`rate-${criterion}-${job.id}-${val}`}
                              onClick={() =>
                                handleSetRating(job.sourceUrl, criterion, val)
                              }
                              className={`w-6 h-6 text-[11px] font-mono tabular-nums rounded border transition-colors ${
                                current === val
                                  ? 'bg-teal-700 dark:bg-teal-600 border-teal-700 dark:border-teal-600 text-white font-semibold'
                                  : val < current
                                  ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-400'
                              }`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Notes */}
              <tr>
                <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400 align-top">
                  {copy.rows.notes}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-2.5 border-l border-slate-200 dark:border-slate-800 align-top text-slate-600 dark:text-slate-400"
                  >
                    {job.notes ? job.notes : '—'}
                  </td>
                ))}
              </tr>

              {/* Quick Actions */}
              <tr>
                <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400">
                  {copy.rows.actions}
                </th>
                {scoredItems.map(({ job }) => (
                  <td
                    key={job.sourceUrl}
                    className="px-4 py-3 border-l border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isSafeHttpUrl(job.sourceUrl) && (
                        <a
                          href={job.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{copy.openBtn}</span>
                        </a>
                      )}
                      {onPrepInterviewForJob && (
                        <button
                          type="button"
                          onClick={() => onPrepInterviewForJob(job)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Award className="w-3 h-3" />
                          <span>{copy.interviewBtn}</span>
                        </button>
                      )}
                      {onNegotiateSalaryForJob && (
                        <button
                          type="button"
                          onClick={() => onNegotiateSalaryForJob(job)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                        >
                          <Scale className="w-3 h-3" />
                          <span>{copy.negotiateBtn}</span>
                        </button>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
