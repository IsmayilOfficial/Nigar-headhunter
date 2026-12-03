import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  ExternalLink,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type { SalaryBenchmarkResult, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface MarketSalaryInsightsCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  defaultIndustry: string;
}

export const MarketSalaryInsightsCard: React.FC<
  MarketSalaryInsightsCardProps
> = ({ uiLang, defaultRole, defaultIndustry }) => {
  const copy = UI_COPY[uiLang].jobs.salaryBenchmark;
  const [role, setRole] = useState(defaultRole || '');
  const [industry, setIndustry] = useState(defaultIndustry || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<SalaryBenchmarkResult | null>(null);

  useEffect(() => {
    if (defaultRole && !role) {
      setRole(defaultRole);
    }
  }, [defaultRole, role]);

  useEffect(() => {
    if (defaultIndustry && !industry) {
      setIndustry(defaultIndustry);
    }
  }, [defaultIndustry, industry]);

  const handleFetch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!role.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/jobs/salary-benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: role.trim(),
          industry: industry.trim(),
          uiLang,
        }),
      });
      const json = (await res.json()) as SalaryBenchmarkResult & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Failed to fetch market salary insights');
      }
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error fetching salary insights'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-slate-100 rounded-md text-teal-800 shrink-0 mt-0.5">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        <form
          onSubmit={handleFetch}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700 sm:w-48"
          />
          <input
            type="text"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder={copy.industryPlaceholder}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700 sm:w-44"
          />
          <button
            type="submit"
            disabled={loading || !role.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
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
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 pt-4 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="py-2 sm:py-0 sm:px-4 first:pl-0 last:pr-0 space-y-2"
            >
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-6 w-36 bg-slate-200 rounded" />
              <div className="h-3 w-44 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => handleFetch()}
            className="px-3 py-1 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded hover:bg-red-100 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* Populated Grounded Market Salary Insights */}
      {!loading && !error && data && (
        <div className="space-y-4 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-800">{data.role}</span>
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
                <span className="font-semibold text-teal-800">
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
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              {data.tiers.map((tier) => (
                <div
                  key={tier.level}
                  className="py-3 sm:py-1 sm:px-4 first:pl-0 last:pr-0 space-y-1"
                >
                  <div className="text-xs font-semibold text-slate-500">
                    {tier.label}
                  </div>
                  <div className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                    {tier.rangeAzn}
                  </div>
                  {tier.notes && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {tier.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {(data.demandSummary ||
            data.marketInsight ||
            data.negotiationTip ||
            (data.topPayingSectors && data.topPayingSectors.length > 0)) && (
            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-700 leading-relaxed">
              {data.demandSummary && <p>{data.demandSummary}</p>}
              {data.marketInsight && <p>{data.marketInsight}</p>}
              {data.topPayingSectors && data.topPayingSectors.length > 0 && (
                <p>
                  <strong className="font-semibold text-slate-900">
                    {copy.topSectorsLabel}:{' '}
                  </strong>
                  <span>{data.topPayingSectors.join(' · ')}</span>
                </p>
              )}
              {data.negotiationTip && (
                <p>
                  <strong className="font-semibold text-slate-900">
                    {copy.negotiationLabel}:{' '}
                  </strong>
                  <span>{data.negotiationTip}</span>
                </p>
              )}
            </div>
          )}

          {data.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                {copy.sourcesLabel}:
              </span>
              {data.sources.map((src, idx) => (
                <a
                  key={idx}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 hover:underline max-w-[220px] truncate"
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
        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
          {copy.emptyPrompt}
        </p>
      )}
    </section>
  );
};
