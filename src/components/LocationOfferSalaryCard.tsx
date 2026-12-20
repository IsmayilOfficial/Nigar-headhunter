import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  JobListing,
  LocationSalaryMarketResult,
  SalaryVerdict,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface LocationOfferSalaryCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  defaultLocation: string;
  yearsOfExperience?: string;
  defaultCurrency: 'AZN' | 'USD';
  savedJobs: JobListing[];
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractOfferNumeric(salary?: string): string {
  if (!salary) return '';
  const cleaned = salary.replace(/[\s,]/g, '');
  const kMatch = cleaned.match(/(\d+(?:\.\d+)?)k/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    return String(val > 15000 ? Math.round(val / 12) : val);
  }
  const numMatch = cleaned.match(/\d{3,6}/);
  if (!numMatch) return '';
  const num = Number(numMatch[0]);
  return String(num > 15000 ? Math.round(num / 12) : num);
}

function detectCurrency(text?: string, fallback: 'AZN' | 'USD' = 'AZN'): 'AZN' | 'USD' | 'EUR' | 'GBP' {
  if (!text) return fallback;
  if (/£|gbp/i.test(text)) return 'GBP';
  if (/€|eur/i.test(text)) return 'EUR';
  if (/\$|usd/i.test(text)) return 'USD';
  if (/azn|₼/i.test(text)) return 'AZN';
  return fallback;
}

function computeVerdict(pctDiff: number): SalaryVerdict {
  if (pctDiff <= -10) return 'below_market';
  if (pctDiff < 10) return 'competitive';
  if (pctDiff < 25) return 'above_market';
  return 'premium';
}

function renderVerdictIcon(verdict: SalaryVerdict) {
  if (verdict === 'below_market') {
    return (
      <TrendingDown className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
    );
  }
  if (verdict === 'competitive') {
    return (
      <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
    );
  }
  return (
    <TrendingUp className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
  );
}

export const LocationOfferSalaryCard: React.FC<LocationOfferSalaryCardProps> = ({
  uiLang,
  defaultRole,
  defaultLocation,
  yearsOfExperience,
  defaultCurrency,
  savedJobs,
}) => {
  const copy = UI_COPY[uiLang].jobs.offerMarketEvaluator;

  const [role, setRole] = useState(defaultRole || '');
  const [location, setLocation] = useState(defaultLocation || 'Bakı, Azərbaycan');
  const [currency, setCurrency] = useState<'AZN' | 'USD' | 'EUR' | 'GBP'>(
    defaultCurrency
  );
  const [payPeriod, setPayPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [offerInput, setOfferInput] = useState('');
  const [selectedJobKey, setSelectedJobKey] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LocationSalaryMarketResult | null>(null);

  useEffect(() => {
    if (defaultRole && !role) {
      setRole(defaultRole);
    }
  }, [defaultRole, role]);

  useEffect(() => {
    if (defaultLocation && !location) {
      setLocation(defaultLocation);
    }
  }, [defaultLocation, location]);

  // Prioritize saved jobs marked 'offer' or 'interviewing' in the quick-pick dropdown
  const orderedSavedJobs = useMemo(() => {
    const rank = (status?: JobListing['applicationStatus']) => {
      if (status === 'offer') return 0;
      if (status === 'interviewing') return 1;
      if (status === 'applied') return 2;
      if (status === 'saved' || !status) return 3;
      if (status === 'rejected') return 4;
      return 5;
    };
    return [...savedJobs].sort(
      (a, b) => rank(a.applicationStatus) - rank(b.applicationStatus)
    );
  }, [savedJobs]);

  const handleSelectSavedJob = (jobId: string) => {
    setSelectedJobKey(jobId);
    if (!jobId) return;
    const picked = savedJobs.find((j) => j.id === jobId);
    if (!picked) return;
    setRole(picked.title);
    if (picked.location) setLocation(picked.location);
    const extracted = extractOfferNumeric(picked.salary);
    if (extracted) setOfferInput(extracted);
    setCurrency(detectCurrency(picked.salary, defaultCurrency));
  };

  const handleFetch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!role.trim() || !location.trim() || loading) return;

    recordDailyActivity('job');
    setLoading(true);
    setError('');

    const parsedOffer = Number(offerInput);
    try {
      const json = await apiJson<
        LocationSalaryMarketResult & { error?: string }
      >('/api/jobs/location-salary-average', {
        method: 'POST',
        uiLang,
        body: {
          role: role.trim(),
          location: location.trim(),
          currency,
          payPeriod,
          offerAmount:
            Number.isFinite(parsedOffer) && parsedOffer > 0
              ? parsedOffer
              : undefined,
          yearsOfExperience,
          uiLang,
        },
      });
      setResult(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error fetching location salary market data'
      );
    } finally {
      setLoading(false);
    }
  };

  // Live offer evaluation calculation against fetched average/range
  const liveOfferEval = useMemo(() => {
    if (!result || result.averageSalary <= 0) return null;
    const rawNum = Number(offerInput);
    if (!Number.isFinite(rawNum) || rawNum <= 0) {
      return result.offerVerdict || null;
    }
    const offeredAmount = Math.round(rawNum);
    const pctDiff =
      Math.round(
        ((offeredAmount - result.averageSalary) / result.averageSalary) * 1000
      ) / 10;
    const verdict = computeVerdict(pctDiff);
    const matchesServerOffer =
      result.offerVerdict &&
      result.offerVerdict.offeredAmount === offeredAmount;
    return {
      offeredAmount,
      verdict,
      percentDiffFromAverage: pctDiff,
      guidance: matchesServerOffer ? result.offerVerdict?.guidance || '' : '',
    };
  }, [result, offerInput]);

  // Range spectrum bar coordinates (min .. max, plus optional offer marker)
  const spectrum = useMemo(() => {
    if (!result) return null;
    const offerVal = liveOfferEval?.offeredAmount;
    const domainMin = Math.min(
      result.minSalary,
      offerVal ?? result.minSalary
    );
    const domainMax = Math.max(
      result.maxSalary,
      offerVal ?? result.maxSalary
    );
    const span = Math.max(1, domainMax - domainMin);
    const toPct = (val: number) =>
      Math.max(0, Math.min(100, ((val - domainMin) / span) * 100));

    return {
      bandLeftPct: toPct(result.minSalary),
      bandWidthPct: Math.max(
        2,
        toPct(result.maxSalary) - toPct(result.minSalary)
      ),
      avgPct: toPct(result.averageSalary),
      medianPct: toPct(result.medianSalary),
      offerPct: offerVal ? toPct(offerVal) : null,
      domainMin,
      domainMax,
    };
  }, [result, liveOfferEval]);

  const periodSuffix =
    result?.payPeriod === 'annual' ? copy.annualLabel : copy.monthlyLabel;

  return (
    <section
      id="location-offer-salary-section"
      aria-label={copy.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      {/* Header + Quick-pick from saved jobs/offers */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-teal-50 dark:bg-teal-950/50 rounded-md text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {orderedSavedJobs.length > 0 && (
          <div className="lg:w-64 shrink-0">
            <label htmlFor="offer-saved-job-pick" className="sr-only">
              {copy.savedJobQuickPickLabel}
            </label>
            <select
              id="offer-saved-job-pick"
              value={selectedJobKey}
              onChange={(e) => handleSelectSavedJob(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            >
              <option value="">{copy.savedJobQuickPickDefault}</option>
              {orderedSavedJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.applicationStatus === 'offer' ? '★ ' : ''}
                  {j.title} — {j.company}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Query Form: Role + Location + Currency + Period + Optional Offer */}
      <form
        onSubmit={handleFetch}
        className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-1"
      >
        <div className="sm:flex-[2_1_190px]">
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            aria-label={copy.rolePlaceholder}
            className="w-full px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="sm:flex-[2_1_180px]">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            aria-label={copy.locationPlaceholder}
            className="w-full px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="sm:flex-[1_1_150px]">
          <input
            type="number"
            min={0}
            step={50}
            value={offerInput}
            onChange={(e) => setOfferInput(e.target.value)}
            placeholder={copy.offerPlaceholder}
            aria-label={copy.offerPlaceholder}
            className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={currency}
            onChange={(e) => {
              const val = e.target.value;
              if (
                val === 'AZN' ||
                val === 'USD' ||
                val === 'EUR' ||
                val === 'GBP'
              ) {
                setCurrency(val);
              }
            }}
            aria-label={copy.currencyAria}
            className="px-2 py-1.5 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>

          <div
            className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
            role="group"
            aria-label="Pay cadence"
          >
            {(['monthly', 'annual'] as const).map((p) => {
              const active = payPeriod === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPayPeriod(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {p === 'monthly' ? copy.monthlyLabel : copy.annualLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="shrink-0">
          <button
            type="submit"
            disabled={loading || !role.trim() || !location.trim()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>{loading ? copy.fetchingBtn : copy.fetchBtn}</span>
          </button>
        </div>
      </form>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-4 animate-pulse">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="py-2 sm:py-0 sm:px-4 first:pl-0 last:pr-0 space-y-2"
            >
              <div className="h-3 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-6 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-40 bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error Banner */}
      {!loading && error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleFetch()}
            className="px-3 py-1 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* Grounded Location Market Data & Offer Evaluation */}
      {!loading && !error && result && (
        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          {/* Metadata strip (no pills) */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {result.role}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {result.location}
            </span>
            <span aria-hidden="true">·</span>
            <span>{periodSuffix}</span>
            {result.experienceAdjustedAverage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-teal-800 dark:text-teal-300 font-medium">
                  {copy.expAdjustedPrefix}:{' '}
                  {result.experienceAdjustedAverage.toLocaleString()}{' '}
                  {result.currency}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {new Date(result.updatedAt).toLocaleDateString()}
            </span>
          </div>

          {/* 3-Column Benchmark KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="py-2 sm:py-0 sm:pr-4 space-y-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {copy.avgLabel}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-teal-800 dark:text-teal-300">
                {result.averageSalary.toLocaleString()} {result.currency}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {periodSuffix}
              </div>
            </div>

            <div className="py-2 sm:py-0 sm:px-4 space-y-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {copy.medianLabel}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.medianSalary.toLocaleString()} {result.currency}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                50th percentile
              </div>
            </div>

            <div className="py-2 sm:py-0 sm:pl-4 space-y-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {copy.rangeLabel}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.minSalary.toLocaleString()} –{' '}
                {result.maxSalary.toLocaleString()} {result.currency}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                25th – 75th percentile
              </div>
            </div>
          </div>

          {/* Visual Market Range Spectrum + Interactive Offer Evaluator */}
          {spectrum && (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="live-offer-eval-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                  >
                    {copy.liveOfferLabel}:
                  </label>
                  <input
                    id="live-offer-eval-input"
                    type="number"
                    min={0}
                    step={50}
                    value={offerInput}
                    onChange={(e) => setOfferInput(e.target.value)}
                    placeholder={copy.liveOfferPlaceholder}
                    className="w-28 px-2.5 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {result.currency}
                  </span>
                </div>

                {liveOfferEval && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {renderVerdictIcon(liveOfferEval.verdict)}
                    <span
                      className={`font-semibold ${
                        liveOfferEval.verdict === 'below_market'
                          ? 'text-amber-800 dark:text-amber-300'
                          : 'text-teal-800 dark:text-teal-300'
                      }`}
                    >
                      {copy.verdictLabels[liveOfferEval.verdict]}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {liveOfferEval.percentDiffFromAverage > 0 ? '+' : ''}
                      {liveOfferEval.percentDiffFromAverage}%{' '}
                      <span className="font-sans font-normal text-slate-500 dark:text-slate-400">
                        {copy.vsAverageSuffix}
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {/* Spectrum Bar */}
              <div className="space-y-1.5 pt-1">
                <div className="relative h-3 bg-slate-200 dark:bg-slate-800 rounded-full">
                  {/* Typical market range span */}
                  <div
                    className="absolute top-0 h-3 bg-teal-600/30 dark:bg-teal-400/25 rounded-full"
                    style={{
                      left: `${spectrum.bandLeftPct}%`,
                      width: `${spectrum.bandWidthPct}%`,
                    }}
                  />
                  {/* Median tick */}
                  <div
                    title={`${copy.medianMarkerLabel}: ${result.medianSalary.toLocaleString()} ${result.currency}`}
                    className="absolute -top-0.5 w-0.5 h-4 bg-slate-600 dark:bg-slate-400"
                    style={{ left: `${spectrum.medianPct}%` }}
                  />
                  {/* Average marker */}
                  <div
                    title={`${copy.avgMarkerLabel}: ${result.averageSalary.toLocaleString()} ${result.currency}`}
                    className="absolute -top-1 w-1 h-5 bg-teal-700 dark:bg-teal-400 rounded-sm"
                    style={{ left: `${spectrum.avgPct}%` }}
                  />
                  {/* Offer marker */}
                  {spectrum.offerPct !== null && liveOfferEval && (
                    <div
                      title={`${copy.offerMarkerLabel}: ${liveOfferEval.offeredAmount.toLocaleString()} ${result.currency}`}
                      className={`absolute -top-1 w-3 h-5 -ml-1.5 rounded-sm border-2 border-white dark:border-slate-950 shadow-sm ${
                        liveOfferEval.verdict === 'below_market'
                          ? 'bg-amber-600 dark:bg-amber-400'
                          : 'bg-slate-900 dark:bg-white'
                      }`}
                      style={{ left: `${spectrum.offerPct}%` }}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>
                    {spectrum.domainMin.toLocaleString()} {result.currency}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 font-sans">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-sm bg-teal-700 dark:bg-teal-400 inline-block" />
                      <span>
                        {copy.avgMarkerLabel}:{' '}
                        <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {result.averageSalary.toLocaleString()}
                        </strong>
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-sm bg-slate-600 dark:bg-slate-400 inline-block" />
                      <span>
                        {copy.medianMarkerLabel}:{' '}
                        <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {result.medianSalary.toLocaleString()}
                        </strong>
                      </span>
                    </span>
                    {liveOfferEval && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`w-2 h-2 rounded-sm inline-block ${
                            liveOfferEval.verdict === 'below_market'
                              ? 'bg-amber-600 dark:bg-amber-400'
                              : 'bg-slate-900 dark:bg-white'
                          }`}
                        />
                        <span>
                          {copy.offerMarkerLabel}:{' '}
                          <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {liveOfferEval.offeredAmount.toLocaleString()}
                          </strong>
                        </span>
                      </span>
                    )}
                  </div>
                  <span>
                    {spectrum.domainMax.toLocaleString()} {result.currency}
                  </span>
                </div>
              </div>

              {liveOfferEval?.guidance && (
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-200 dark:border-slate-800">
                  {liveOfferEval.guidance}
                </p>
              )}
            </div>
          )}

          {/* Grounded Narrative & Offer Evaluation Checklist */}
          {(result.marketSummary || result.offerEvaluationChecklist.length > 0) && (
            <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {result.marketSummary && <p>{result.marketSummary}</p>}
              {result.offerEvaluationChecklist.length > 0 && (
                <div className="pt-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    {copy.checklistTitle}:
                  </div>
                  <ul className="list-disc list-inside space-y-1">
                    {result.offerEvaluationChecklist.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Search Grounding Sources & Search Queries */}
          {(result.sources.length > 0 || result.searchQueries.length > 0) && (
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              {result.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {copy.sourcesLabel}:
                  </span>
                  {result.sources
                    .filter((src) => isSafeHttpUrl(src.uri))
                    .map((src, idx) => (
                      <a
                        key={idx}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline max-w-[240px] truncate"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                </div>
              )}
              {result.searchQueries.length > 0 && (
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="font-medium">{copy.queriesLabel}: </span>
                  <span>{result.searchQueries.join(' · ')}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Initial Empty State */}
      {!loading && !error && !result && (
        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          {copy.emptyPrompt}
        </p>
      )}
    </section>
  );
};
