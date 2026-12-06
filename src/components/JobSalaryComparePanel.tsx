import React, { useState } from 'react';
import {
  Scale,
  X,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  ExternalLink,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  SalaryComparisonResult,
  SalaryVerdict,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface JobSalaryComparePanelProps {
  uiLang: UiLanguage;
  job: JobListing;
  profile: CandidateProfile;
  defaultCurrency: 'AZN' | 'USD';
  defaultMinSalary?: string;
  cachedResult?: SalaryComparisonResult;
  onResultSaved: (jobId: string, result: SalaryComparisonResult) => void;
  onClose: () => void;
}

function getInitialMin(
  jobSalary?: string,
  defaultMinSalary?: string,
  profileSalary?: string
): string {
  if (defaultMinSalary && /^\d+$/.test(defaultMinSalary)) return defaultMinSalary;
  const source = jobSalary || profileSalary || '';
  const match = source.replace(/[\s,]/g, '').match(/\d{3,6}/);
  return match ? match[0] : '';
}

function renderVerdictIcon(verdict: SalaryVerdict) {
  if (verdict === 'competitive') {
    return <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />;
  }
  if (verdict === 'below_market') {
    return <TrendingDown className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />;
  }
  if (verdict === 'above_market') {
    return <TrendingUp className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />;
  }
  return <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />;
}

export const JobSalaryComparePanel: React.FC<JobSalaryComparePanelProps> = ({
  uiLang,
  job,
  profile,
  defaultCurrency,
  defaultMinSalary,
  cachedResult,
  onResultSaved,
  onClose,
}) => {
  const copy = UI_COPY[uiLang].jobs.salaryCompare;
  const [minInput, setMinInput] = useState(() =>
    cachedResult
      ? String(cachedResult.expectedMin)
      : getInitialMin(job.salary, defaultMinSalary, profile.salaryExpectation)
  );
  const [maxInput, setMaxInput] = useState(() =>
    cachedResult ? String(cachedResult.expectedMax) : ''
  );
  const [currency, setCurrency] = useState<'AZN' | 'USD'>(() => {
    if (cachedResult) return cachedResult.currency;
    if (/\$|usd/i.test(job.salary || '')) return 'USD';
    return defaultCurrency;
  });
  const [industry, setIndustry] = useState(profile.industry || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const parsedMin = Number(minInput);
    const parsedMax = Number(maxInput);
    const hasMin = Number.isFinite(parsedMin) && parsedMin > 0;
    const hasMax = Number.isFinite(parsedMax) && parsedMax > 0;

    if ((!hasMin && !hasMax) || (hasMin && hasMax && parsedMin > parsedMax)) {
      setError(copy.validationError);
      return;
    }

    recordDailyActivity('job');
    setLoading(true);
    setError('');
    try {
      const data = await apiJson<SalaryComparisonResult & { error?: string }>(
        '/api/jobs/salary-compare',
        {
          method: 'POST',
          uiLang,
          body: {
            jobId: job.id,
            jobTitle: job.title,
            company: job.company,
            location: job.location,
            industry: industry.trim(),
            listedSalary: job.salary,
            expectedMin: hasMin ? parsedMin : undefined,
            expectedMax: hasMax ? parsedMax : undefined,
            currency,
            profile,
            uiLang,
          },
        }
      );
      onResultSaved(job.id, data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Scale className="w-4 h-4 text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.panelTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.panelSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
          aria-label={copy.closeBtn}
        >
          <X className="w-3.5 h-3.5" />
          <span>{copy.closeBtn}</span>
        </button>
      </div>

      <form
        onSubmit={handleCompare}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {copy.minLabel}
          </label>
          <input
            type="number"
            min={0}
            step={50}
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            placeholder="2000"
            className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {copy.maxLabel}
          </label>
          <input
            type="number"
            min={0}
            step={50}
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            placeholder="2800"
            className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {copy.currencyLabel}
          </label>
          <select
            value={currency}
            onChange={(e) =>
              setCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
            }
            className="w-full px-2.5 py-1.5 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {copy.industryLabel}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder={copy.industryPlaceholder}
              className="flex-1 min-w-0 px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? copy.comparingBtn : copy.compareBtn}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {loading && (
        <div className="py-3 border-y border-slate-100 dark:border-slate-800 space-y-2 animate-pulse">
          <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
          <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
        </div>
      )}

      {cachedResult && !loading && (
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{copy.yourRangeLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {cachedResult.expectedMin === cachedResult.expectedMax
                  ? `${cachedResult.expectedMin.toLocaleString()} ${cachedResult.currency}`
                  : `${cachedResult.expectedMin.toLocaleString()} – ${cachedResult.expectedMax.toLocaleString()} ${cachedResult.currency}`}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {copy.marketRangeLabel}
              </div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {cachedResult.marketRangeSummary}
              </div>
              {cachedResult.marketMedianEstimate && (
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {copy.medianLabel}: {cachedResult.marketMedianEstimate}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {cachedResult.location}
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                {renderVerdictIcon(cachedResult.verdict)}
                <span
                  className={`text-sm font-semibold ${
                    cachedResult.verdict === 'competitive' ||
                    cachedResult.verdict === 'above_market'
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {copy.verdictLabels[cachedResult.verdict]}
                </span>
              </div>
            </div>
          </div>

          {cachedResult.alignmentNote && (
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {cachedResult.alignmentNote}
            </p>
          )}

          {cachedResult.analysis && (
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {cachedResult.analysis}
            </p>
          )}

          {cachedResult.factors.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.factorsLabel}
              </div>
              <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-1">
                {cachedResult.factors.map((f, idx) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {cachedResult.negotiationAdvice && (
            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-800 dark:text-slate-200">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {copy.negotiationLabel}:{' '}
              </span>
              <span>{cachedResult.negotiationAdvice}</span>
            </div>
          )}

          {cachedResult.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {copy.sourcesLabel}:
              </span>
              {cachedResult.sources.map((src, idx) => (
                <a
                  key={idx}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline"
                >
                  <span>{src.title}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
