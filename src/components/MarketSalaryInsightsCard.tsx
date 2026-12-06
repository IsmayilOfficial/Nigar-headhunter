import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  ExternalLink,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type { SalaryBenchmarkResult, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface MarketSalaryInsightsCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  defaultLocation: string;
  defaultIndustry: string;
  defaultCurrency?: 'AZN' | 'USD';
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

export const MarketSalaryInsightsCard: React.FC<
  MarketSalaryInsightsCardProps
> = ({
  uiLang,
  defaultRole,
  defaultLocation,
  defaultIndustry,
  defaultCurrency = 'AZN',
}) => {
  const copy = UI_COPY[uiLang].jobs.salaryBenchmark;
  const [role, setRole] = useState(defaultRole || '');
  const [location, setLocation] = useState(defaultLocation || 'Bakı, Azərbaycan');
  const [industry, setIndustry] = useState(defaultIndustry || '');
  const [currency, setCurrency] = useState<'AZN' | 'USD' | 'EUR'>(defaultCurrency);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<SalaryBenchmarkResult | null>(null);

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

  useEffect(() => {
    if (defaultIndustry && !industry) {
      setIndustry(defaultIndustry);
    }
  }, [defaultIndustry, industry]);

  const handleFetch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!role.trim() || !location.trim() || loading) return;
    recordDailyActivity('job');
    setLoading(true);
    setError('');
    try {
      const json = await apiJson<SalaryBenchmarkResult & { error?: string }>(
        '/api/jobs/salary-benchmark',
        {
          method: 'POST',
          uiLang,
          body: {
            role: role.trim(),
            location: location.trim(),
            industry: industry.trim() || undefined,
            currency,
            uiLang,
          },
        }
      );
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error fetching salary benchmark data'
      );
    } finally {
      setLoading(false);
    }
  };

  // Global max across tiers to draw proportional horizontal range bars
  const maxAcrossTiers = useMemo(() => {
    if (!data?.tiers?.length) return 0;
    return data.tiers.reduce((acc, tier) => {
      const top = Number(tier.maxAmount || 0);
      return Number.isFinite(top) && top > acc ? top : acc;
    }, 0);
  }, [data]);

  const safeSources = useMemo(
    () => (data?.sources || []).filter((src) => isSafeHttpUrl(src.uri)),
    [data]
  );

  return (
    <section
      id="salary-benchmarking-section"
      aria-labelledby="salary-benchmarking-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-md text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="salary-benchmarking-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleFetch}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <input
            id="salary-benchmark-role-input"
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            maxLength={200}
            className="sm:col-span-4 px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <input
            id="salary-benchmark-location-input"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            maxLength={200}
            className="sm:col-span-3 px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <input
            id="salary-benchmark-industry-input"
            type="text"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder={copy.industryPlaceholder}
            maxLength={200}
            className="sm:col-span-2 px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <select
            value={currency}
            onChange={(e) => {
              const val = e.target.value;
              setCurrency(val === 'USD' || val === 'EUR' ? val : 'AZN');
            }}
            aria-label={copy.currencyAria}
            className="sm:col-span-1 px-2 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
          <button
            id="salary-benchmark-submit-btn"
            type="submit"
            disabled={loading || !role.trim() || !location.trim()}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-700 rounded-md hover:bg-slate-800 dark:hover:bg-teal-600 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>{loading ? copy.fetching : copy.fetchBtn}</span>
          </button>
        </form>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-4 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="py-2 sm:py-0 sm:px-4 first:pl-0 last:pr-0 space-y-2"
            >
              <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-6 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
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

      {/* Populated Salary Benchmarking Analysis */}
      {!loading && !error && data && (
        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {data.role}
            </span>
            {data.location && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {data.location}
                </span>
              </>
            )}
            {data.industry && (
              <>
                <span aria-hidden="true">·</span>
                <span>{data.industry}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{data.period}</span>
            {data.demandLevel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-teal-800 dark:text-teal-300">
                  {copy.demandLabels[data.demandLevel]}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {new Date(data.updatedAt).toLocaleDateString()}
            </span>
          </div>

          {data.tiers.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
              {data.tiers.map((tier) => {
                const hasNumeric =
                  maxAcrossTiers > 0 &&
                  typeof tier.minAmount === 'number' &&
                  typeof tier.maxAmount === 'number' &&
                  tier.maxAmount > 0;
                const leftPct = hasNumeric
                  ? Math.max(0, Math.min(92, (tier.minAmount! / maxAcrossTiers) * 100))
                  : 0;
                const widthPct = hasNumeric
                  ? Math.max(8, ((tier.maxAmount! - tier.minAmount!) / maxAcrossTiers) * 100)
                  : 0;

                return (
                  <div
                    key={tier.level}
                    className="py-3 sm:py-1 sm:px-4 first:pl-0 last:pr-0 space-y-1.5"
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {tier.label}
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {tier.rangeAzn}
                    </div>
                    {hasNumeric && (
                      <div
                        className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden"
                        aria-hidden="true"
                      >
                        <div
                          className="absolute top-0 bottom-0 bg-teal-700 dark:bg-teal-400 rounded"
                          style={{
                            left: `${leftPct}%`,
                            width: `${Math.min(100 - leftPct, widthPct)}%`,
                          }}
                        />
                      </div>
                    )}
                    {tier.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tier.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {(data.demandSummary ||
            data.marketInsight ||
            data.negotiationTip ||
            (data.topPayingSectors && data.topPayingSectors.length > 0)) && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {data.demandSummary && <p>{data.demandSummary}</p>}
              {data.marketInsight && <p>{data.marketInsight}</p>}
              {data.topPayingSectors && data.topPayingSectors.length > 0 && (
                <p>
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {copy.topSectorsLabel}:{' '}
                  </strong>
                  <span>{data.topPayingSectors.join(' · ')}</span>
                </p>
              )}
              {data.negotiationTip && (
                <p>
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {copy.negotiationLabel}:{' '}
                  </strong>
                  <span>{data.negotiationTip}</span>
                </p>
              )}
            </div>
          )}

          {safeSources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.sourcesLabel}:
              </span>
              {safeSources.map((src, idx) => (
                <a
                  key={idx}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline max-w-[220px] truncate"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty Initial State */}
      {!loading && !error && !data && (
        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          {copy.emptyPrompt}
        </p>
      )}
    </section>
  );
};
