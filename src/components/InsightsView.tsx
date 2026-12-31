import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart2,
  Clock,
  Compass,
  ExternalLink,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  CareerGrowthActionStep,
  CareerGrowthInsightsResult,
  CareerGrowthSkillSuggestion,
  UiLanguage,
  WorkspaceState,
  WorkspaceTab,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import {
  computeCareerHealthSummary,
  type CareerHealthComponentMetric,
  type CareerHealthTier,
} from '../lib/careerHealthScore.ts';
import { CareerTimelineD3Chart } from './CareerTimelineD3Chart.tsx';
import { CareerAdviceCard } from './CareerAdviceCard.tsx';
import { SkillMarketHeatmap } from './SkillMarketHeatmap.tsx';
import { CareerRoadmap } from './CareerRoadmap.tsx';
import { SalaryBreakdownChart } from './SalaryBreakdownChart.tsx';
import { WeeklyStatusReportCard } from './WeeklyStatusReportCard.tsx';
import { BakuCisMarketCard } from './BakuCisMarketCard.tsx';

interface InsightsViewProps {
  uiLang: UiLanguage;
  workspace: WorkspaceState;
  onSaveGrowthInsights: (result: CareerGrowthInsightsResult) => void;
  onNavigate: (tab: WorkspaceTab) => void;
  focusWeeklyReportVersion?: number;
}

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getTierTextClass(tier: CareerHealthTier): string {
  switch (tier) {
    case 'strong':
    case 'healthy':
      return 'text-teal-700 dark:text-teal-300';
    case 'building':
      return 'text-amber-700 dark:text-amber-300';
    case 'starting':
      return 'text-sky-700 dark:text-sky-300';
    case 'empty':
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

function getDemandClass(
  demand: CareerGrowthSkillSuggestion['trendDemand']
): string {
  switch (demand) {
    case 'rising':
      return 'text-teal-700 dark:text-teal-300';
    case 'high_demand':
      return 'text-sky-700 dark:text-sky-300';
    case 'foundational':
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

function getPriorityClass(priority: CareerGrowthSkillSuggestion['priority']): string {
  return priority === 'high'
    ? 'text-amber-700 dark:text-amber-300'
    : 'text-slate-600 dark:text-slate-400';
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  uiLang,
  workspace,
  onSaveGrowthInsights,
  onNavigate,
  focusWeeklyReportVersion = 0,
}) => {
  const copy = UI_COPY[uiLang].insights;
  const healthCopy = UI_COPY[uiLang].jobs.careerHealth;

  const [insightsSubTab, setInsightsSubTab] = useState<
    'overview' | 'skills' | 'salary' | 'timeline'
  >('overview');

  React.useEffect(() => {
    if (focusWeeklyReportVersion > 0) {
      setInsightsSubTab('overview');
      window.setTimeout(() => {
        document
          .getElementById('weekly-status-report-sheet')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [focusWeeklyReportVersion]);
  const [targetRole, setTargetRole] = useState<string>(
    () =>
      workspace.careerGrowthInsights?.targetRole ||
      workspace.profile.targetRole ||
      workspace.savedJobs[0]?.title ||
      ''
  );
  const [focusIndustry, setFocusIndustry] = useState<string>(
    () =>
      workspace.careerGrowthInsights?.industryFocus ||
      workspace.profile.industry ||
      ''
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const healthSummary = useMemo(
    () =>
      computeCareerHealthSummary({
        savedJobs: workspace.savedJobs,
        followUps: workspace.followUps,
        drafts: workspace.drafts,
        scheduledCalendarEvents: workspace.scheduledCalendarEvents || [],
        postInterviewDebriefs: workspace.postInterviewDebriefs || [],
        timeframe: '12w',
        uiLang,
      }),
    [
      workspace.savedJobs,
      workspace.followUps,
      workspace.drafts,
      workspace.scheduledCalendarEvents,
      workspace.postInterviewDebriefs,
      uiLang,
    ]
  );

  const weakestComponent: CareerHealthComponentMetric | null = useMemo(() => {
    if (!healthSummary.components.length) return null;
    return [...healthSummary.components].sort(
      (a, b) => a.percent - b.percent
    )[0];
  }, [healthSummary.components]);

  const pipelineFunnel = useMemo(() => {
    const jobs = workspace.savedJobs || [];
    const saved = jobs.length;
    const applied = jobs.filter((j) =>
      j.applicationStatus === 'applied' ||
      j.applicationStatus === 'interviewing' ||
      j.applicationStatus === 'offer'
    ).length;
    const interviewing = jobs.filter((j) =>
      j.applicationStatus === 'interviewing' || j.applicationStatus === 'offer'
    ).length;
    const offer = jobs.filter((j) => j.applicationStatus === 'offer').length;

    const pct = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 100) : 0;

    return {
      total: saved,
      stages: [
        {
          key: 'saved',
          label:
            uiLang === 'az'
              ? 'Saxlanılan'
              : uiLang === 'ru'
              ? 'Сохранено'
              : 'Saved',
          count: saved,
          widthPct: saved > 0 ? 100 : 0,
          conversionPct: null as number | null,
          barClass: 'bg-slate-400 dark:bg-slate-500',
        },
        {
          key: 'applied',
          label:
            uiLang === 'az'
              ? 'Müraciət edildi'
              : uiLang === 'ru'
              ? 'Отклики'
              : 'Applied',
          count: applied,
          widthPct: pct(applied, saved),
          conversionPct: saved > 0 ? pct(applied, saved) : null,
          barClass: 'bg-sky-600 dark:bg-sky-500',
        },
        {
          key: 'interviewing',
          label:
            uiLang === 'az'
              ? 'Müsahibə'
              : uiLang === 'ru'
              ? 'Интервью'
              : 'Interviewing',
          count: interviewing,
          widthPct: pct(interviewing, saved),
          conversionPct: applied > 0 ? pct(interviewing, applied) : null,
          barClass: 'bg-teal-600 dark:bg-teal-500',
        },
        {
          key: 'offer',
          label:
            uiLang === 'az'
              ? 'Təklif'
              : uiLang === 'ru'
              ? 'Оффер'
              : 'Offer',
          count: offer,
          widthPct: pct(offer, saved),
          conversionPct: interviewing > 0 ? pct(offer, interviewing) : null,
          barClass: 'bg-emerald-600 dark:bg-emerald-500',
        },
      ],
    };
  }, [workspace.savedJobs, uiLang]);

  const savedInsights = workspace.careerGrowthInsights || null;

  const handleGenerateInsights = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      const sanitizedComponents = healthSummary.components.map((c) => ({
        key: c.key,
        score: c.score,
        maxScore: c.maxScore,
        percent: c.percent,
      }));

      const payload = {
        healthSummary: {
          overallScore: healthSummary.overallScore,
          tier: healthSummary.tier,
          totalSavedJobs: healthSummary.totalSavedJobs,
          totalApplications: healthSummary.totalApplications,
          interviewInvitesTotal: healthSummary.interviewInvitesTotal,
          offersTotal: healthSummary.offersTotal,
          repliedCount: healthSummary.repliedCount,
          applicationSuccessRate: healthSummary.applicationSuccessRate,
          interviewInviteRate: healthSummary.interviewInviteRate,
          invitesPerActiveWeek: healthSummary.invitesPerActiveWeek,
          followUpComplianceRate: healthSummary.followUpComplianceRate,
          trendDeltaSuccessRate: healthSummary.trendDeltaSuccessRate,
          trendDeltaInvites: healthSummary.trendDeltaInvites,
          components: sanitizedComponents,
        },
        profile: {
          fullName: (workspace.profile.fullName || '').slice(0, 200),
          location: (workspace.profile.location || '').slice(0, 200),
          targetRole: (
            targetRole.trim() ||
            workspace.profile.targetRole ||
            ''
          ).slice(0, 200),
          industry: (
            focusIndustry.trim() ||
            workspace.profile.industry ||
            ''
          ).slice(0, 200),
          yearsOfExperience: (workspace.profile.yearsOfExperience || '').slice(
            0,
            60
          ),
          skills: (workspace.profile.skills || []).slice(0, 80),
          languages: (workspace.profile.languages || []).slice(0, 30),
          certifications: (workspace.profile.certifications || []).slice(0, 40),
          workMode: workspace.profile.workMode,
          salaryExpectation: (workspace.profile.salaryExpectation || '').slice(
            0,
            120
          ),
        },
        savedJobsSummary: workspace.savedJobs.slice(0, 20).map((job) => ({
          title: (job.title || '').slice(0, 240),
          company: (job.company || '').slice(0, 200),
          location: (job.location || '').slice(0, 200),
          applicationStatus: job.applicationStatus || 'saved',
          requirements: (job.requirements || [])
            .slice(0, 15)
            .map((r) => r.slice(0, 400)),
          missingGaps: (job.missingGaps || [])
            .slice(0, 10)
            .map((g) => g.slice(0, 300)),
        })),
        focusIndustry: focusIndustry.trim().slice(0, 200) || undefined,
        targetRole: targetRole.trim().slice(0, 200) || undefined,
        uiLang,
      };

      const res = await apiJson<CareerGrowthInsightsResult>(
        '/api/insights/career-growth',
        {
          method: 'POST',
          uiLang,
          body: payload,
        }
      );

      onSaveGrowthInsights(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : UI_COPY[uiLang].apiErrors.genericError
      );
    } finally {
      setLoading(false);
    }
  };

  const renderMetricLabel = (key: CareerGrowthActionStep['targetMetric']) => {
    return healthCopy.components[key];
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 print:p-0 print:max-w-none">
      {/* Page Header */}
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <Compass className="w-3.5 h-3.5" />
              <span>{UI_COPY[uiLang].nav.insights}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              {copy.pageSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            <span>{copy.openJobsDashboardBtn}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label={copy.pageTitle}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
        >
          <button
            id="insights-subtab-overview"
            type="button"
            role="tab"
            aria-selected={insightsSubTab === 'overview'}
            onClick={() => setInsightsSubTab('overview')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              insightsSubTab === 'overview'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>{copy.subTabs.overview}</span>
          </button>

          <button
            id="insights-subtab-skills"
            type="button"
            role="tab"
            aria-selected={insightsSubTab === 'skills'}
            onClick={() => setInsightsSubTab('skills')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              insightsSubTab === 'skills'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{copy.subTabs.skills}</span>
          </button>

          <button
            id="insights-subtab-salary"
            type="button"
            role="tab"
            aria-selected={insightsSubTab === 'salary'}
            onClick={() => setInsightsSubTab('salary')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              insightsSubTab === 'salary'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>{copy.subTabs.salary}</span>
          </button>

          <button
            id="insights-subtab-timeline"
            type="button"
            role="tab"
            aria-selected={insightsSubTab === 'timeline'}
            onClick={() => setInsightsSubTab('timeline')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              insightsSubTab === 'timeline'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{copy.subTabs.timeline}</span>
          </button>
        </div>
      </div>

      {insightsSubTab === 'overview' && (
        <div className="space-y-6">
          <WeeklyStatusReportCard uiLang={uiLang} workspace={workspace} />

          {/* Application Conversion Funnel */}
          <section
            id="insights-pipeline-funnel"
            data-testid="insights-pipeline-funnel"
            aria-labelledby="insights-pipeline-funnel-heading"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-4 no-print"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <h2
                id="insights-pipeline-funnel-heading"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                {uiLang === 'az'
                  ? 'Müraciət qıfı (Saved → Offer)'
                  : uiLang === 'ru'
                  ? 'Воронка откликов (Saved → Offer)'
                  : 'Pipeline Conversion Funnel'}
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {pipelineFunnel.total}{' '}
                {uiLang === 'az'
                  ? 'vakansiya izlənilir'
                  : uiLang === 'ru'
                  ? 'вакансий в трекере'
                  : 'jobs tracked'}
              </span>
            </div>

            {pipelineFunnel.total === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                {uiLang === 'az'
                  ? 'Konversiya qıfını görmək üçün Vakansiyalar bölməsində iş elanı saxlayın.'
                  : uiLang === 'ru'
                  ? 'Сохраните вакансии в разделе «Вакансии», чтобы увидеть воронку конверсии.'
                  : 'Save jobs in the Jobs tab to populate your conversion funnel.'}
              </p>
            ) : (
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                {pipelineFunnel.stages.map((stage) => (
                  <div
                    key={stage.key}
                    className="grid grid-cols-12 items-center gap-3 text-xs"
                  >
                    <div className="col-span-4 sm:col-span-3 font-medium text-slate-700 dark:text-slate-300 truncate">
                      {stage.label}
                    </div>
                    <div className="col-span-5 sm:col-span-6">
                      <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                        <div
                          className={`h-full rounded transition-all duration-300 ${stage.barClass}`}
                          style={{
                            width: `${stage.count > 0 ? Math.max(stage.widthPct, 4) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="col-span-3 flex items-baseline justify-end gap-2 font-mono tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {stage.count}
                      </span>
                      {stage.conversionPct !== null ? (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 min-w-[3.25rem] text-right">
                          {stage.conversionPct}%
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-600 min-w-[3.25rem] text-right">
                          —
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

      {/* Career Health Score Telemetry Bridge */}
      <section
        aria-labelledby="insights-health-bridge"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5 no-print"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2
            id="insights-health-bridge"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            {copy.healthSnapshotTitle}
          </h2>
          {weakestComponent && (
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <span className="text-slate-500 dark:text-slate-400">
                {copy.weakestLeverLabel}:
              </span>{' '}
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                {healthCopy.components[weakestComponent.key]}
              </span>{' '}
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ({weakestComponent.score}/{weakestComponent.maxScore})
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {healthCopy.scoreLabel}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {healthSummary.overallScore}
              </span>
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
                {healthCopy.outOf100}
              </span>
            </div>
            <div
              className={`mt-0.5 text-xs font-semibold ${getTierTextClass(healthSummary.tier)}`}
            >
              {healthCopy.tiers[healthSummary.tier]}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {healthCopy.metrics.successRateLabel}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
              {healthSummary.applicationSuccessRate}%
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {healthCopy.metrics.successRateHint}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {healthCopy.metrics.interviewFreqLabel}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {healthSummary.invitesPerActiveWeek.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {healthCopy.metrics.interviewFreqUnit}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {healthSummary.interviewInviteRate}% {healthCopy.metrics.interviewConvLabel}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {healthCopy.components.outreachConsistency}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {healthSummary.followUpComplianceRate}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {healthSummary.totalApplications} {healthCopy.metrics.applicationsLabel}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {healthCopy.metrics.offersLabel}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {healthSummary.offersTotal}
            </div>
            <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {healthSummary.interviewInvitesTotal}{' '}
              {healthCopy.chart.invitesCountLabel.toLowerCase()}
            </div>
          </div>
        </div>

        {/* AI Career Growth Controls */}
        <form
          onSubmit={handleGenerateInsights}
          className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4 space-y-1">
            <label
              htmlFor="insights-target-role"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {copy.roleInputLabel}
            </label>
            <input
              id="insights-target-role"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              maxLength={200}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="md:col-span-4 space-y-1">
            <label
              htmlFor="insights-focus-industry"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {copy.industryInputLabel}
            </label>
            <input
              id="insights-focus-industry"
              type="text"
              value={focusIndustry}
              onChange={(e) => setFocusIndustry(e.target.value)}
              placeholder={copy.industryPlaceholder}
              maxLength={200}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="md:col-span-4 flex justify-end">
            <button
              id="generate-career-growth-btn"
              type="submit"
              disabled={loading}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-600 transition-colors whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.regeneratingBtn}</span>
                </>
              ) : savedInsights ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>{copy.refreshBtn}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{copy.generateBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Error Notice */}
      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {/* AI Personalized Career Growth Advice & Industry-Trend Skills */}
      <section
        aria-labelledby="insights-advice-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-6 no-print"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700 dark:text-teal-300" />
            <h2
              id="insights-advice-heading"
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {copy.adviceSectionTitle}
            </h2>
          </div>
          {savedInsights?.generatedAt && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {savedInsights.targetRole} · {savedInsights.industryFocus}
            </span>
          )}
        </div>

        {loading && !savedInsights && (
          <div className="space-y-4 animate-pulse pt-2">
            <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-14 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-36 bg-slate-100 dark:bg-slate-800/60 rounded" />
              <div className="h-36 bg-slate-100 dark:bg-slate-800/60 rounded" />
            </div>
          </div>
        )}

        {!loading && !savedInsights && (
          <div className="py-8 text-center space-y-2 border-t border-slate-100 dark:border-slate-800">
            <div className="mx-auto w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-teal-700 dark:text-teal-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.emptyAdviceTitle}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
              {copy.emptyAdviceDesc}
            </p>
          </div>
        )}

        {savedInsights && (
          <div className="space-y-6 border-t border-slate-100 dark:border-slate-800 pt-5">
            {/* Headline & Career Health Score Diagnosis */}
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                {savedInsights.headline}
              </h3>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {copy.diagnosisLabel}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                {savedInsights.scoreDiagnosis}
              </p>
            </div>

            {/* Recommended Skills Based on Industry Trends */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {copy.skillsToLearnTitle}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedInsights.skillsToLearn.map((item, idx) => (
                  <div
                    key={`${item.skill}-${idx}`}
                    className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                        {item.skill}
                      </div>
                      <div className="text-[11px] font-semibold whitespace-nowrap shrink-0">
                        <span className={getPriorityClass(item.priority)}>
                          {copy.priorityLabels[item.priority]}
                        </span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className={getDemandClass(item.trendDemand)}>
                          {copy.trendDemandLabels[item.trendDemand]}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <p>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {copy.rationaleLabel}:
                        </span>{' '}
                        {item.rationale}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {copy.industryTrendLabel}:
                        </span>{' '}
                        {item.industryTrendNote}
                      </p>
                      <p>
                        <span className="font-semibold text-teal-800 dark:text-teal-300">
                          {copy.healthImpactLabel}:
                        </span>{' '}
                        {item.impactOnHealthScore}
                      </p>
                      <p className="pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">
                          {copy.learningPathLabel}:
                        </span>{' '}
                        {item.learningPath}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Metric-Linked Action Plan */}
            {savedInsights.actionPlan.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.actionPlanTitle}
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {savedInsights.actionPlan.map((step, idx) => (
                    <div
                      key={`${step.title}-${idx}`}
                      className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                            {step.title}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-medium text-teal-700 dark:text-teal-300">
                            {renderMetricLabel(step.targetMetric)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {step.recommendation}
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        {step.timeframe}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Grounded Market Sources */}
            {savedInsights.sources.filter((s) => isSafeHttpUrl(s.uri)).length >
              0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.sourcesLabel}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {savedInsights.sources
                    .filter((s) => isSafeHttpUrl(s.uri))
                    .map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline dark:text-teal-300"
                      >
                        <span className="truncate max-w-[260px]">
                          {src.title}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
        </div>
      )}

      {insightsSubTab === 'skills' && (
        <div className="space-y-6">
          <CareerAdviceCard
            uiLang={uiLang}
            profile={workspace.profile}
            documents={workspace.documents}
          />
          <SkillMarketHeatmap uiLang={uiLang} profile={workspace.profile} />
          <CareerRoadmap
            uiLang={uiLang}
            profile={workspace.profile}
            onJumpToProfile={() => onNavigate('profile')}
          />
        </div>
      )}

      {insightsSubTab === 'salary' && (
        <div className="space-y-6">
          <BakuCisMarketCard uiLang={uiLang} />
          <SalaryBreakdownChart
            uiLang={uiLang}
            profile={workspace.profile}
            savedJobs={workspace.savedJobs}
          />
        </div>
      )}

      {insightsSubTab === 'timeline' && (
        <CareerTimelineD3Chart
          uiLang={uiLang}
          profile={workspace.profile}
          documents={workspace.documents}
          savedJobs={workspace.savedJobs}
          followUps={workspace.followUps}
          drafts={workspace.drafts}
          scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
          postInterviewDebriefs={workspace.postInterviewDebriefs || []}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
};
