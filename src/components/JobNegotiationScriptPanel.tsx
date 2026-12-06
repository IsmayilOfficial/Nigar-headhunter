import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileSignature,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  SalaryComparisonResult,
  SalaryNegotiationScriptResult,
  SalaryTrendsResult,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';

interface JobNegotiationScriptPanelProps {
  uiLang: UiLanguage;
  job: JobListing;
  profile: CandidateProfile;
  marketChartData: SalaryTrendsResult | null;
  salaryComparison?: SalaryComparisonResult;
  defaultCurrency: 'AZN' | 'USD';
  cachedResult?: SalaryNegotiationScriptResult;
  onResultSaved: (jobId: string, result: SalaryNegotiationScriptResult) => void;
  onClose: () => void;
}

export const JobNegotiationScriptPanel: React.FC<
  JobNegotiationScriptPanelProps
> = ({
  uiLang,
  job,
  profile,
  marketChartData,
  salaryComparison,
  defaultCurrency,
  cachedResult,
  onResultSaved,
  onClose,
}) => {
  const copy = UI_COPY[uiLang].jobs.negotiationScript;

  const [result, setResult] = useState<SalaryNegotiationScriptResult | null>(
    cachedResult || null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeScriptTab, setActiveScriptTab] = useState<'call' | 'email'>(
    'call'
  );
  const [copiedTab, setCopiedTab] = useState<'call' | 'email' | null>(null);

  const generateScript = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiJson<
        SalaryNegotiationScriptResult & { error?: string }
      >('/api/jobs/negotiation-script', {
        method: 'POST',
        uiLang,
        body: {
          job,
          profile,
          marketChartData,
          salaryComparison: salaryComparison || null,
          currency: marketChartData?.currency || defaultCurrency,
          uiLang,
        },
      });
      setResult(data);
      onResultSaved(job.id, data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate negotiation script'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!cachedResult && !loading && !result && !error) {
      void generateScript();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  const handleCopy = async (text: string, tab: 'call' | 'email') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTab(tab);
      setTimeout(() => {
        setCopiedTab((prev) => (prev === tab ? null : prev));
      }, 2000);
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  const activeText =
    activeScriptTab === 'call'
      ? result?.liveCallScript || ''
      : result?.emailScript || '';

  return (
    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSignature className="w-4 h-4 text-teal-800 dark:text-teal-300 shrink-0" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.panelTitle}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateScript()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
            />
            <span>{loading ? copy.generating : copy.regenerateBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading && !result && (
        <div className="space-y-3 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-md" />
            <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-md" />
            <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-md" />
          </div>
          <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-md" />
        </div>
      )}

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void generateScript()}
            className="px-3 py-1 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {result.usedMarketChart ? copy.chartSyncedNote : copy.liveMarketNote}
          </p>

          {/* 3-metric calibration strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-md space-y-1">
              <div className="font-semibold text-slate-500 dark:text-slate-400">
                {copy.experienceLabel}
              </div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {result.experienceLevelLabel}
              </div>
            </div>

            <div className="p-3 bg-teal-50 dark:bg-teal-950/50 rounded-md space-y-1">
              <div className="font-semibold text-teal-800 dark:text-teal-300">
                {copy.targetAskLabel}
              </div>
              <div className="font-semibold text-teal-950 dark:text-teal-100 font-mono tabular-nums">
                {result.targetAskSummary}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-md space-y-1">
              <div className="font-semibold text-slate-500 dark:text-slate-400">
                {copy.marketAnchorLabel}
              </div>
              <div className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                {result.marketAnchorUsed}
              </div>
            </div>
          </div>

          {/* Opening positioning */}
          <div className="text-xs space-y-1">
            <div className="font-semibold text-slate-700 dark:text-slate-300">
              {copy.openingLabel}
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {result.openingStatement}
            </p>
          </div>

          {/* Tabbed Call / Email Script with Copy button */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => setActiveScriptTab('call')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    activeScriptTab === 'call'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.liveCallTab}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScriptTab('email')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    activeScriptTab === 'email'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.emailTab}
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy(activeText, activeScriptTab)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {copiedTab === activeScriptTab ? (
                  <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedTab === activeScriptTab
                    ? copy.copiedBtn
                    : copy.copyBtn}
                </span>
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
              {activeText}
            </div>
          </div>

          {/* Value Talking Points & Objection Handlers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {copy.talkingPointsTitle}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.talkingPoints.map((tp, idx) => (
                  <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="font-semibold text-teal-800 dark:text-teal-300">
                      {tp.anchorPoint}
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {tp.evidenceFromProfile}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {copy.objectionsTitle}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.objectionHandlers.map((obj, idx) => (
                  <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      “{obj.employerPushback}”
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {obj.recommendedResponse}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {result.walkAwayTip && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
              <strong className="font-semibold">{copy.walkAwayLabel}: </strong>
              <span>{result.walkAwayTip}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
