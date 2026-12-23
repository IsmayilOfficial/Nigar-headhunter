import React, { useState, useMemo } from 'react';
import * as d3 from 'd3';
import { Grid, AlertCircle } from 'lucide-react';
import type {
  CandidateProfile,
  SkillHeatmapCell,
  SkillHeatmapResult,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface SkillMarketHeatmapProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
}

export const SkillMarketHeatmap: React.FC<SkillMarketHeatmapProps> = ({
  uiLang,
  profile,
}) => {
  const copy = UI_COPY[uiLang].profile.heatmap;
  const isDark = useIsDarkTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<SkillHeatmapResult | null>(null);
  const [metricMode, setMetricMode] = useState<'count' | 'density'>('count');
  const [activeCell, setActiveCell] = useState<SkillHeatmapCell | null>(null);

  const hasInputs =
    profile.skills.length > 0 ||
    Boolean(profile.targetRole.trim()) ||
    profile.experience.some((e) => Boolean(e.role.trim()));

  const colorScale = useMemo(
    () =>
      d3
        .scaleLinear<string>()
        .domain([0, 35, 70, 100])
        .range(
          isDark
            ? ['#1E293B', '#115E59', '#0D9488', '#2DD4BF']
            : ['#F8FAFC', '#CCFBF1', '#2DD4BF', '#0F766E']
        )
        .clamp(true),
    [isDark]
  );

  const handleAnalyze = async () => {
    if (loading || !hasInputs) return;
    recordDailyActivity('profile');
    setLoading(true);
    setError('');
    try {
      const json = await apiJson<SkillHeatmapResult & { error?: string }>(
        '/api/profile/skill-heatmap',
        {
          method: 'POST',
          uiLang,
          body: {
            skills: profile.skills,
            targetRole: profile.targetRole,
            industry: profile.industry,
            location: profile.location,
            experience: profile.experience.map((e) => ({
              role: e.role,
              company: e.company,
            })),
            uiLang,
          },
        }
      );
      setData(json);
      const peak = [...(json.cells || [])].sort(
        (a, b) => b.densityScore - a.densityScore || b.postingCount - a.postingCount
      )[0];
      setActiveCell(peak || null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to build skill heatmap'
      );
    } finally {
      setLoading(false);
    }
  };

  const cellLookup = useMemo(() => {
    const map = new Map<string, SkillHeatmapCell>();
    if (!data) return map;
    for (const c of data.cells) {
      map.set(`${c.industry}||${c.role}`, c);
    }
    return map;
  }, [data]);

  const rowTotals = useMemo(() => {
    const totals = new Map<string, number>();
    if (!data) return totals;
    for (const ind of data.industries) {
      let sum = 0;
      for (const rol of data.roles) {
        sum += cellLookup.get(`${ind}||${rol}`)?.postingCount || 0;
      }
      totals.set(ind, sum);
    }
    return totals;
  }, [data, cellLookup]);

  const colTotals = useMemo(() => {
    const totals = new Map<string, number>();
    if (!data) return totals;
    for (const rol of data.roles) {
      let sum = 0;
      for (const ind of data.industries) {
        sum += cellLookup.get(`${ind}||${rol}`)?.postingCount || 0;
      }
      totals.set(rol, sum);
    }
    return totals;
  }, [data, cellLookup]);

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <Grid className="w-4 h-4 text-teal-700 dark:text-teal-400 mt-1 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data && (
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => setMetricMode('count')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  metricMode === 'count'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.metricCount}
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('density')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  metricMode === 'density'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.metricDensity}
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={loading || !hasInputs}
            onClick={() => void handleAnalyze()}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loading ? copy.analyzingBtn : copy.analyzeBtn}
          </button>
        </div>
      </div>

      {!hasInputs && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
          {copy.missingSkillsNotice}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="py-4 space-y-3 animate-pulse">
          <div className="h-4 w-56 bg-slate-200 dark:bg-slate-700 rounded" />
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 15 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-slate-100 dark:bg-slate-800 rounded" />
            ))}
          </div>
        </div>
      )}

      {!loading && data && (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            <span>
              {copy.analyzedLabel}:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {data.totalAnalyzedPostings}
              </strong>
            </span>
            {data.sourcesUsed.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {data.sourcesUsed.join(', ')}
                </span>
              </>
            )}
            {data.topOpportunity && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-teal-800 dark:text-teal-300 font-medium">
                  {copy.topOpportunityLabel}: {data.topOpportunity}
                </span>
              </>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-3 text-left font-semibold text-slate-600 dark:text-slate-400 min-w-[140px]">
                    {copy.industryColHeader}
                  </th>
                  {data.roles.map((rol) => (
                    <th
                      key={rol}
                      className="py-2 px-1.5 text-center font-semibold text-slate-700 dark:text-slate-300 min-w-[100px]"
                    >
                      {rol}
                    </th>
                  ))}
                  <th className="py-2 pl-3 text-right font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {copy.totalColHeader}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.industries.map((ind) => (
                  <tr key={ind}>
                    <td className="py-1.5 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {ind}
                    </td>
                    {data.roles.map((rol) => {
                      const cell = cellLookup.get(`${ind}||${rol}`) || {
                        industry: ind,
                        role: rol,
                        postingCount: 0,
                        densityScore: 0,
                        topMatchedSkills: [],
                      };
                      const bgColor = colorScale(cell.densityScore);
                      const useDarkText = isDark
                        ? cell.densityScore >= 75
                        : cell.densityScore < 62;
                      const isSelected =
                        activeCell?.industry === cell.industry &&
                        activeCell?.role === cell.role;

                      return (
                        <td key={rol} className="p-1">
                          <button
                            type="button"
                            onMouseEnter={() => setActiveCell(cell)}
                            onFocus={() => setActiveCell(cell)}
                            onClick={() => setActiveCell(cell)}
                            style={{ backgroundColor: bgColor }}
                            className={`w-full h-10 rounded flex items-center justify-center font-mono tabular-nums font-semibold transition-transform ${
                              useDarkText ? 'text-slate-900' : 'text-white'
                            } ${
                              isSelected
                                ? 'ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 dark:ring-offset-slate-900'
                                : 'border border-slate-200/70 dark:border-slate-700/70'
                            }`}
                            aria-label={`${ind} — ${rol}: ${cell.postingCount} (${cell.densityScore}%)`}
                          >
                            {metricMode === 'count'
                              ? cell.postingCount
                              : `${cell.densityScore}%`}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-1.5 pl-3 text-right font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {rowTotals.get(ind) || 0}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <td className="py-2 pr-3 font-semibold text-slate-600 dark:text-slate-400">
                    {copy.totalColHeader}
                  </td>
                  {data.roles.map((rol) => (
                    <td
                      key={rol}
                      className="py-2 px-1.5 text-center font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {colTotals.get(rol) || 0}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {Array.from(rowTotals.values()).reduce((a, b) => a + b, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Cell Detail Inspector + Scale Legend */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="text-slate-700 dark:text-slate-300">
              {activeCell ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {activeCell.industry} · {activeCell.role}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeCell.postingCount}{' '}
                    {uiLang === 'az'
                      ? 'vakansiya'
                      : uiLang === 'ru'
                        ? 'вакансий'
                        : 'postings'} (
                    {activeCell.densityScore}%)
                  </span>
                  {activeCell.topMatchedSkills.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-800 dark:text-teal-300">
                        {copy.matchedSkillsLabel}:{' '}
                        {activeCell.topMatchedSkills.join(', ')}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">{copy.cellHint}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
              <span>{copy.lowScale}</span>
              {[0, 25, 50, 75, 100].map((val) => (
                <span
                  key={val}
                  style={{ backgroundColor: colorScale(val) }}
                  className="w-4 h-3 rounded-xs border border-slate-200 dark:border-slate-700 inline-block"
                  title={`${val}%`}
                />
              ))}
              <span>{copy.highScale}</span>
            </div>
          </div>

          {data.summary && (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {data.summary}
            </p>
          )}
        </div>
      )}

      {!loading && !data && !error && hasInputs && (
        <div className="py-4 text-center space-y-1 border-t border-slate-100 dark:border-slate-800">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}
    </section>
  );
};
