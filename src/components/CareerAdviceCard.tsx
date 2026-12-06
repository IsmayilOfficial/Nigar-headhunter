import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';
import type {
  CandidateProfile,
  CareerAdviceResult,
  GeneratedDocument,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface CareerAdviceCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents: GeneratedDocument[];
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

export const CareerAdviceCard: React.FC<CareerAdviceCardProps> = ({
  uiLang,
  profile,
  documents,
}) => {
  const copy = UI_COPY[uiLang].profile.careerAdvice;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CareerAdviceResult | null>(null);

  const latestCvDoc = documents.find((d) => d.type === 'cv');
  const hasTargetRole = Boolean(profile.targetRole?.trim());
  const hasCvOrBackground =
    Boolean(latestCvDoc?.content?.trim()) ||
    Boolean(profile.rawCvText?.trim()) ||
    (profile.skills?.length || 0) > 0 ||
    (profile.experience?.length || 0) > 0 ||
    (profile.education?.length || 0) > 0 ||
    Boolean(profile.summary?.trim());

  const canAnalyze = hasTargetRole && hasCvOrBackground;

  const handleAnalyze = async () => {
    if (!canAnalyze || loading) return;
    recordDailyActivity('profile');
    setLoading(true);
    setError('');
    try {
      const data = await apiJson<CareerAdviceResult & { error?: string }>(
        '/api/profile/career-advice',
        {
          method: 'POST',
          uiLang,
          body: {
            profile,
            cvDocumentContent: latestCvDoc?.content || '',
            cvDocumentTitle: latestCvDoc?.title || '',
            uiLang,
          },
        }
      );
      if (!Array.isArray(data.gaps)) {
        throw new Error(data.error || 'Failed to generate career advice');
      }
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Career advice request failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || !canAnalyze}
          onClick={() => void handleAnalyze()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>{loading ? copy.loadingBtn : copy.btnLabel}</span>
        </button>
      </div>

      {!canAnalyze && !result && !loading && (
        <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-600 dark:text-slate-400">
          {copy.missingDataNotice}
        </div>
      )}

      {loading && (
        <div className="space-y-3 pt-2 animate-pulse">
          <div className="h-3 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="py-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
            >
              <div className="h-4 w-52 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="h-12 w-full bg-slate-50 dark:bg-slate-800/60 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            className="px-3 py-1.5 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {!loading && !error && !result && canAnalyze && (
        <div className="p-5 bg-slate-50 dark:bg-slate-950/60 rounded-md text-center space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}

      {!loading && result && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {result.targetRole}
              </span>
              <span aria-hidden="true">·</span>
              <span>{copy.sourceLabels[result.analyzedCvSource]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(result.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {result.summary}
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {result.gaps.map((gap, idx) => (
              <div key={idx} className="py-4 first:pt-4 last:pb-1 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-teal-800 dark:text-teal-300 shrink-0">
                      0{idx + 1}.
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {gap.skillGap}
                    </h3>
                  </div>

                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      gap.priority === 'high'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {copy.priorityLabels[gap.priority]}
                  </span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {gap.whyItMatters}
                </p>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {copy.evidenceLabel}:{' '}
                  </strong>
                  <span>{gap.currentEvidence}</span>
                </p>

                {gap.courses.length > 0 && (
                  <div className="bg-slate-50 dark:bg-slate-950/60 rounded-md px-3.5 py-2.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <BookOpen className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      <span>{copy.coursesLabel}</span>
                    </div>
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                      {gap.courses.map((course, cIdx) => (
                        <div
                          key={cIdx}
                          className="py-2 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {course.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {course.platform}
                              </span>
                              {course.estimatedDuration && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {course.estimatedDuration}
                                  </span>
                                </>
                              )}
                              {course.level && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{course.level}</span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {course.whyRecommended}
                            </p>
                          </div>

                          {isSafeHttpUrl(course.searchUrl) && (
                            <a
                              href={course.searchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap shrink-0 self-start"
                            >
                              <span>{copy.findCourseLink}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
