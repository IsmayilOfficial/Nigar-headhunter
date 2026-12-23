import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Sparkles, X } from 'lucide-react';
import type { JobListing, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import {
  analyzeDocumentSections,
  computeAtsKeywordMatch,
  type AtsMatchResult,
} from '../lib/atsMatch.ts';

interface CvAtsMatchPanelProps {
  uiLang: UiLanguage;
  documentContent: string;
  savedJobs: JobListing[];
  defaultCompany?: string;
  initialCustomText?: string;
  onTailorMissingKeywords: (missingKeywords: string[], targetCompany?: string) => void;
  onClose?: () => void;
}

function getTierColorClass(tier: AtsMatchResult['tier']): string {
  switch (tier) {
    case 'strong':
      return 'text-teal-700 dark:text-teal-300';
    case 'good':
      return 'text-sky-700 dark:text-sky-300';
    case 'fair':
      return 'text-amber-700 dark:text-amber-300';
    case 'low':
    default:
      return 'text-red-700 dark:text-red-300';
  }
}

function getProgressBarColorClass(tier: AtsMatchResult['tier']): string {
  switch (tier) {
    case 'strong':
      return 'bg-teal-600 dark:bg-teal-500';
    case 'good':
      return 'bg-sky-600 dark:bg-sky-500';
    case 'fair':
      return 'bg-amber-500 dark:bg-amber-400';
    case 'low':
    default:
      return 'bg-red-500 dark:bg-red-400';
  }
}

function getWidthBucketClass(score: number): string {
  const pct = Math.max(0, Math.min(100, score));
  if (pct === 0) return 'w-0';
  if (pct <= 10) return 'w-[10%]';
  if (pct <= 20) return 'w-[20%]';
  if (pct <= 30) return 'w-[30%]';
  if (pct <= 40) return 'w-[40%]';
  if (pct <= 50) return 'w-[50%]';
  if (pct <= 60) return 'w-[60%]';
  if (pct <= 70) return 'w-[70%]';
  if (pct <= 80) return 'w-[80%]';
  if (pct <= 90) return 'w-[90%]';
  return 'w-full';
}

export const CvAtsMatchPanel: React.FC<CvAtsMatchPanelProps> = ({
  uiLang,
  documentContent,
  savedJobs,
  defaultCompany = '',
  initialCustomText = '',
  onTailorMissingKeywords,
  onClose,
}) => {
  const copy = UI_COPY[uiLang].documents.atsMatch;

  const matchedDefaultJobUrl = useMemo(() => {
    if (!savedJobs.length) return '';
    if (defaultCompany.trim()) {
      const normalized = defaultCompany.trim().toLowerCase();
      const hit = savedJobs.find((j) =>
        (j.company || '').toLowerCase().includes(normalized)
      );
      if (hit) return hit.sourceUrl;
    }
    return savedJobs[0].sourceUrl;
  }, [savedJobs, defaultCompany]);

  const [sourceMode, setSourceMode] = useState<'saved' | 'custom'>(() =>
    savedJobs.length > 0 ? 'saved' : 'custom'
  );
  const [selectedJobUrl, setSelectedJobUrl] = useState<string>(
    matchedDefaultJobUrl
  );
  const [customText, setCustomText] = useState<string>(initialCustomText);

  useEffect(() => {
    if (defaultCompany.trim() && matchedDefaultJobUrl) {
      setSourceMode('saved');
      setSelectedJobUrl(matchedDefaultJobUrl);
      return;
    }
    if (!selectedJobUrl && matchedDefaultJobUrl) {
      setSelectedJobUrl(matchedDefaultJobUrl);
    }
  }, [defaultCompany, matchedDefaultJobUrl, selectedJobUrl]);

  useEffect(() => {
    if (initialCustomText && !customText) {
      setCustomText(initialCustomText);
      if (!savedJobs.length) {
        setSourceMode('custom');
      }
    }
  }, [initialCustomText, customText, savedJobs.length]);

  const selectedJob = useMemo(() => {
    if (sourceMode !== 'saved' || !selectedJobUrl) return null;
    return savedJobs.find((j) => j.sourceUrl === selectedJobUrl) || null;
  }, [sourceMode, selectedJobUrl, savedJobs]);

  const matchResult = useMemo(
    () =>
      computeAtsKeywordMatch({
        documentContent,
        job: sourceMode === 'saved' ? selectedJob : null,
        customJobText: sourceMode === 'custom' ? customText : '',
      }),
    [documentContent, sourceMode, selectedJob, customText]
  );

  const sectionChecks = useMemo(
    () => analyzeDocumentSections(documentContent),
    [documentContent]
  );

  const checkItems = [
    { label: copy.sectionContact, ok: sectionChecks.hasContact },
    { label: copy.sectionSummary, ok: sectionChecks.hasSummary },
    { label: copy.sectionExperience, ok: sectionChecks.hasExperience },
    { label: copy.sectionSkills, ok: sectionChecks.hasSkills },
    { label: copy.sectionEducation, ok: sectionChecks.hasEducation },
  ];

  return (
    <section
      id="cv-ats-match-panel"
      aria-label={copy.title}
      className="px-6 py-4 bg-slate-50/90 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 space-y-3.5 no-print"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              {copy.title}
            </h4>
            {matchResult.totalKeywords > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span
                  data-testid="ats-match-score-value"
                  className={`font-mono text-sm font-bold tabular-nums ${getTierColorClass(
                    matchResult.tier
                  )}`}
                >
                  {matchResult.score}%
                </span>
                <span
                  className={`text-xs font-semibold ${getTierColorClass(
                    matchResult.tier
                  )}`}
                >
                  {copy.tiers[matchResult.tier]}
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label={copy.title}
            className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md"
          >
            <button
              id="ats-source-saved-btn"
              type="button"
              role="tab"
              aria-selected={sourceMode === 'saved'}
              onClick={() => setSourceMode('saved')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                sourceMode === 'saved'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.sourceSavedJob}
            </button>
            <button
              id="ats-source-custom-btn"
              type="button"
              role="tab"
              aria-selected={sourceMode === 'custom'}
              onClick={() => setSourceMode('custom')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                sourceMode === 'custom'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.sourceCustomText}
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Target selector */}
      {sourceMode === 'saved' ? (
        savedJobs.length > 0 ? (
          <select
            id="ats-saved-job-select"
            value={selectedJobUrl}
            onChange={(e) => setSelectedJobUrl(e.target.value)}
            aria-label={copy.sourceSavedJob}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="">{copy.selectJobPlaceholder}</option>
            {savedJobs.map((job) => (
              <option key={job.sourceUrl} value={job.sourceUrl}>
                {job.company} — {job.title}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.emptySavedJobs}
          </p>
        )
      ) : (
        <textarea
          id="ats-custom-jd-textarea"
          rows={3}
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder={copy.customPlaceholder}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        />
      )}

      {/* Score bar + keywords */}
      {matchResult.totalKeywords > 0 ? (
        <div className="space-y-3">
          <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${getProgressBarColorClass(
                matchResult.tier
              )} ${getWidthBucketClass(matchResult.score)}`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.matchedLabel}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  ({matchResult.matchedKeywords.length}/{matchResult.totalKeywords})
                </span>
              </div>
              {matchResult.matchedKeywords.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {matchResult.matchedKeywords.map((kw) => {
                    const syn = matchResult.matchedViaSynonym[kw];
                    return (
                      <span
                        key={kw}
                        title={syn ? `Matched via "${syn}"` : undefined}
                        className="px-2 py-0.5 text-[11px] font-medium text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded"
                      >
                        {kw}
                        {syn && (
                          <span className="ml-1 font-normal text-[10px] text-teal-700/80 dark:text-teal-300/80">
                            ≈ {syn}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">—</span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.missingLabel}</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    ({matchResult.missingKeywords.length})
                  </span>
                </div>

                {matchResult.missingKeywords.length > 0 && (
                  <button
                    id="ats-tailor-missing-btn"
                    type="button"
                    onClick={() =>
                      onTailorMissingKeywords(
                        matchResult.missingKeywords.slice(0, 8),
                        selectedJob?.company
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-200 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{copy.tailorMissingBtn}</span>
                  </button>
                )}
              </div>

              {matchResult.missingKeywords.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {matchResult.missingKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-teal-700 dark:text-teal-300">
                  {copy.tiers.strong}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {copy.noKeywordsYet}
        </p>
      )}

      {/* Compact ATS Section Hygiene Footer */}
      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-slate-600 dark:text-slate-400">
            {copy.sectionsLabel}:
          </span>
          {checkItems.map((item) => (
            <span
              key={item.label}
              className={`inline-flex items-center gap-1 ${
                item.ok
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {item.ok ? (
                <CheckCircle2 className="w-3 h-3 shrink-0" />
              ) : (
                <AlertCircle className="w-3 h-3 shrink-0" />
              )}
              <span>{item.label}</span>
            </span>
          ))}
        </div>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {sectionChecks.wordCount} {copy.wordsLabel}
        </span>
      </div>
    </section>
  );
};
