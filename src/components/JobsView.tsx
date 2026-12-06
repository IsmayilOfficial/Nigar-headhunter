import React, { useState } from 'react';
import {
  Search,
  ExternalLink,
  AlertTriangle,
  Bookmark,
  FileText,
  Mail,
  Briefcase,
  Award,
  Scale,
  LineChart,
  CalendarPlus,
  FileSignature,
  Link2,
  BookmarkCheck,
} from 'lucide-react';
import type {
  CandidateProfile,
  EmailDraft,
  FollowUpRecord,
  JobAlertSettings,
  JobListing,
  PostInterviewDebriefEntry,
  SalaryComparisonResult,
  SalaryNegotiationScriptResult,
  SalaryTrendsResult,
  SavedJobApplicationStatus,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { MarketSalaryInsightsCard } from './MarketSalaryInsightsCard.tsx';
import { JobAlertsCard } from './JobAlertsCard.tsx';
import { JobSalaryComparePanel } from './JobSalaryComparePanel.tsx';
import { JobNegotiationScriptPanel } from './JobNegotiationScriptPanel.tsx';
import { SalaryTrendsD3Chart } from './SalaryTrendsD3Chart.tsx';
import { CalendarSchedulerCard } from './CalendarSchedulerCard.tsx';
import {
  SavedJobStatusFilter,
  getSavedJobStatusLabel,
  type SavedStatusFilterValue,
} from './SavedJobStatusFilter.tsx';
import { JobsPipelineSummaryCard } from './JobsPipelineSummaryCard.tsx';
import { LocationOfferSalaryCard } from './LocationOfferSalaryCard.tsx';
import { CareerHealthScoreCard } from './CareerHealthScoreCard.tsx';
import { AddSavedJobModal } from './AddSavedJobModal.tsx';
import { JobMatchMonitorCard } from './JobMatchMonitorCard.tsx';
import type { DesktopNotificationPermission } from '../lib/followUpNotifications.ts';

interface JobsViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  jobs: JobListing[];
  savedJobs: JobListing[];
  followUps?: FollowUpRecord[];
  drafts?: EmailDraft[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
  onJobsFound: (jobs: JobListing[]) => void;
  onToggleSaveJob: (job: JobListing) => void;
  onAddSavedJob?: (job: JobListing) => void;
  onUpdateSavedJobStatus: (
    sourceUrl: string,
    status: SavedJobApplicationStatus
  ) => void;
  onTailorCvForJob: (job: JobListing) => void;
  onDraftEmailForJob: (job: JobListing) => void;
  onPrepInterviewForJob?: (job: JobListing) => void;
  jobAlerts: JobAlertSettings;
  gmailToken: string | null;
  gmailEmail: string | null;
  onGoogleSignIn: () => void;
  onUpdateJobAlerts: (next: JobAlertSettings) => void;
  scheduledCalendarEvents: ScheduledJobEvent[];
  onAddScheduledEvents: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent: (id: string) => void;
  isSignedIn?: boolean;
  notificationPermission?: DesktopNotificationPermission;
  onRequestNotificationPermission?: () => Promise<void> | void;
  monitorChecking?: boolean;
  monitorStatusMessage?: string;
  monitorStatusKind?: 'success' | 'info' | 'error';
  onCheckJobMatchesNow?: () => Promise<void> | void;
}

function extractNumericSalary(raw?: string): string {
  if (!raw) return '';
  const match = raw.replace(/[\s,]/g, '').match(/\d{3,6}/);
  return match ? match[0] : '';
}

function extractNumericFromListing(salaryText?: string): number | null {
  if (!salaryText) return null;
  const normalized = salaryText.replace(/,/g, '');
  const kMatch = normalized.match(/(\d+(?:\.\d+)?)\s*k/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    // Remotive salaries are often annual USD when > 20000
    return val > 15000 ? Math.round(val / 12) : val;
  }
  const numMatch = normalized.match(/\d{3,6}/);
  if (!numMatch) return null;
  const num = Number(numMatch[0]);
  return num > 15000 ? Math.round(num / 12) : num;
}

export const JobsView: React.FC<JobsViewProps> = ({
  uiLang,
  profile,
  jobs,
  savedJobs,
  followUps = [],
  drafts = [],
  postInterviewDebriefs = [],
  onJobsFound,
  onToggleSaveJob,
  onAddSavedJob,
  onUpdateSavedJobStatus,
  onTailorCvForJob,
  onDraftEmailForJob,
  onPrepInterviewForJob,
  jobAlerts,
  gmailToken,
  gmailEmail,
  onGoogleSignIn,
  onUpdateJobAlerts,
  scheduledCalendarEvents,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
  isSignedIn = false,
  notificationPermission = 'default',
  onRequestNotificationPermission,
  monitorChecking = false,
  monitorStatusMessage = '',
  monitorStatusKind = 'info',
  onCheckJobMatchesNow,
}) => {
  const copy = UI_COPY[uiLang].jobs;
  const [query, setQuery] = useState(profile.targetRole || '');
  const [location, setLocation] = useState(profile.location || 'Bakı, Azərbaycan');
  const [minSalary, setMinSalary] = useState(() =>
    extractNumericSalary(profile.salaryExpectation)
  );
  const [salaryCurrency, setSalaryCurrency] = useState<'AZN' | 'USD'>(() =>
    /usd|\$/i.test(profile.salaryExpectation || '') ? 'USD' : 'AZN'
  );
  const [onlyDisclosedSalary, setOnlyDisclosedSalary] = useState(false);
  const [searching, setSearching] = useState(false);
  const [summaryNote, setSummaryNote] = useState('');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'results' | 'saved'>('results');
  const [savedStatusFilter, setSavedStatusFilter] =
    useState<SavedStatusFilterValue>('all');
  const [compareJobId, setCompareJobId] = useState<string | null>(null);
  const [comparisonsByJob, setComparisonsByJob] = useState<
    Record<string, SalaryComparisonResult>
  >({});
  const [selectedTrendJob, setSelectedTrendJob] = useState<JobListing | null>(
    null
  );
  const [trendTriggerVersion, setTrendTriggerVersion] = useState(0);
  const [currentTrendData, setCurrentTrendData] =
    useState<SalaryTrendsResult | null>(null);
  const [negotiationJobId, setNegotiationJobId] = useState<string | null>(null);
  const [scriptsByJob, setScriptsByJob] = useState<
    Record<string, SalaryNegotiationScriptResult>
  >({});
  const [calendarTriggerJob, setCalendarTriggerJob] =
    useState<JobListing | null>(null);
  const [calendarTriggerVersion, setCalendarTriggerVersion] = useState(0);
  const [quickImportOpen, setQuickImportOpen] = useState(false);
  const [criteriaSavedNotice, setCriteriaSavedNotice] = useState(false);

  const combinedAvailableJobs = Array.from(
    new Map([...jobs, ...savedJobs].map((j) => [j.sourceUrl, j])).values()
  );

  const handleOpenJobSalaryTrends = (job: JobListing) => {
    recordDailyActivity('job');
    setSelectedTrendJob(job);
    setTrendTriggerVersion((v) => v + 1);
    const el = document.getElementById('salary-trends-d3-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleScheduleJobInCalendar = (job: JobListing) => {
    setCalendarTriggerJob(job);
    setCalendarTriggerVersion((v) => v + 1);
    const el = document.getElementById('calendar-scheduler-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || searching) return;
    recordDailyActivity('job');
    setSearching(true);
    setError('');
    setViewMode('results');
    const parsedMin = Number(minSalary);
    try {
      const data = await apiJson<{
        jobs?: JobListing[];
        summaryNote?: string;
        error?: string;
      }>('/api/jobs/search', {
        method: 'POST',
        uiLang,
        body: {
          query: query.trim(),
          location: location.trim(),
          minSalary: Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
          salaryCurrency,
          profile,
          uiLang,
        },
      });
      onJobsFound(data.jobs || []);
      setSummaryNote(data.summaryNote || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search error');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveSearchCriteria = () => {
    const cleanRole = query.trim();
    if (!cleanRole) return;
    const parsedMin = Number(minSalary);
    onUpdateJobAlerts({
      ...jobAlerts,
      targetRole: cleanRole,
      location: location.trim() || jobAlerts.location || 'Bakı, Azərbaycan',
      minSalary:
        Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
      salaryCurrency,
    });
    setCriteriaSavedNotice(true);
    window.setTimeout(() => setCriteriaSavedNotice(false), 3500);
  };

  const parsedMinFilter = Number(minSalary);
  const baseJobs = viewMode === 'saved' ? savedJobs : jobs;
  const displayedJobs = baseJobs.filter((job) => {
    if (viewMode === 'saved' && savedStatusFilter !== 'all') {
      if ((job.applicationStatus || 'saved') !== savedStatusFilter) {
        return false;
      }
    }
    const listedMonthly = extractNumericFromListing(job.salary);
    if (onlyDisclosedSalary && listedMonthly === null) {
      return false;
    }
    if (
      Number.isFinite(parsedMinFilter) &&
      parsedMinFilter > 0 &&
      listedMonthly !== null
    ) {
      const isUsdListing = /\$|usd/i.test(job.salary || '');
      const listedInSelectedCurrency =
        salaryCurrency === 'AZN' && isUsdListing
          ? listedMonthly * 1.7
          : salaryCurrency === 'USD' && !isUsdListing
          ? listedMonthly / 1.7
          : listedMonthly;
      return listedInSelectedCurrency >= parsedMinFilter;
    }
    return true;
  });

  const totalSavedCount = savedJobs.length;
  const interviewStageCount = savedJobs.filter(
    (job) => job.applicationStatus === 'interviewing'
  ).length;
  const offerStageCount = savedJobs.filter(
    (job) => job.applicationStatus === 'offer'
  ).length;
  const advancedStageCount = interviewStageCount + offerStageCount;
  const successRatePercent =
    totalSavedCount > 0
      ? Math.round((advancedStageCount / totalSavedCount) * 100)
      : 0;
  const interviewBarWidth =
    totalSavedCount > 0
      ? Number(((interviewStageCount / totalSavedCount) * 100).toFixed(2))
      : 0;
  const offerBarWidth =
    totalSavedCount > 0
      ? Number(((offerStageCount / totalSavedCount) * 100).toFixed(2))
      : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <header
        id="jobs-tab-header"
        className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {copy.pageSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-end shrink-0">
            <button
              id="quick-import-job-btn"
              type="button"
              onClick={() => setQuickImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{copy.quickImport.triggerBtn}</span>
            </button>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('results')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  viewMode === 'results'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {uiLang === 'az' ? `Axtarış (${jobs.length})` : `Поиск (${jobs.length})`}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('saved')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  viewMode === 'saved'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {uiLang === 'az'
                  ? `Saxlanılan (${savedJobs.length})`
                  : `Сохранённые (${savedJobs.length})`}
              </button>
            </div>
          </div>
        </div>

        {/* Visual Interview + Offer Success Rate Progress Bar */}
        <div
          id="jobs-header-success-rate"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 space-y-2"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {copy.headerSuccessRate.title}
            </span>
            <div className="flex items-baseline gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span
                data-testid="jobs-success-rate-fraction"
                className="font-mono tabular-nums"
              >
                {advancedStageCount}/{totalSavedCount}{' '}
                {copy.headerSuccessRate.ofSavedSuffix}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <strong
                data-testid="jobs-success-rate-percent"
                className="font-mono tabular-nums text-sm font-bold text-teal-800 dark:text-teal-300"
              >
                {successRatePercent}%
              </strong>
            </div>
          </div>

          <div
            role="progressbar"
            aria-label={copy.headerSuccessRate.ariaLabel}
            aria-valuenow={successRatePercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
          >
            <svg
              aria-hidden="true"
              className="block w-full h-full"
              viewBox="0 0 100 8"
              preserveAspectRatio="none"
            >
              {interviewBarWidth > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={interviewBarWidth}
                  height="8"
                  className="fill-amber-600 dark:fill-amber-500"
                />
              )}
              {offerBarWidth > 0 && (
                <rect
                  x={interviewBarWidth}
                  y="0"
                  width={offerBarWidth}
                  height="8"
                  className="fill-teal-700 dark:fill-teal-400"
                />
              )}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'saved' && savedStatusFilter === 'interviewing') {
                    setSavedStatusFilter('all');
                  } else {
                    setViewMode('saved');
                    setSavedStatusFilter('interviewing');
                  }
                }}
                className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-sm bg-amber-600 dark:bg-amber-500 shrink-0"
                />
                <span>{copy.headerSuccessRate.interviewLabel}:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {interviewStageCount}
                </span>
              </button>

              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>

              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'saved' && savedStatusFilter === 'offer') {
                    setSavedStatusFilter('all');
                  } else {
                    setViewMode('saved');
                    setSavedStatusFilter('offer');
                  }
                }}
                className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-sm bg-teal-700 dark:bg-teal-400 shrink-0"
                />
                <span>{copy.headerSuccessRate.offerLabel}:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {offerStageCount}
                </span>
              </button>
            </div>

            {totalSavedCount === 0 && (
              <span className="text-slate-500 dark:text-slate-400">
                {copy.headerSuccessRate.emptyHint}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Summary Cards + D3 Donut Chart for Saved Job Stages */}
      <JobsPipelineSummaryCard
        uiLang={uiLang}
        savedJobs={savedJobs}
        activeFilter={savedStatusFilter}
        isSavedTabActive={viewMode === 'saved'}
        onSelectStage={(stage) => {
          if (viewMode === 'saved' && savedStatusFilter === stage) {
            setSavedStatusFilter('all');
          } else {
            setViewMode('saved');
            setSavedStatusFilter(stage);
          }
        }}
      />

      {/* Career Health Score & Application/Interview Trend Dashboard */}
      <CareerHealthScoreCard
        uiLang={uiLang}
        savedJobs={savedJobs}
        followUps={followUps}
        drafts={drafts}
        scheduledCalendarEvents={scheduledCalendarEvents}
        postInterviewDebriefs={postInterviewDebriefs}
      />

      {/* Search Form with Minimum Salary Filter */}
      <form
        onSubmit={handleSearch}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.queryPlaceholder}
            className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            className="sm:w-56 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? copy.searching : copy.searchBtn}</span>
          </button>
          <button
            id="save-search-criteria-btn"
            type="button"
            disabled={!query.trim()}
            onClick={handleSaveSearchCriteria}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>{copy.saveCriteriaBtn}</span>
          </button>
        </div>

        {criteriaSavedNotice && (
          <div
            data-testid="search-criteria-saved-notice"
            className="px-3 py-2 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-900 dark:text-teal-200"
          >
            {copy.criteriaSavedNotice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="min-salary-input"
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              {copy.minSalaryLabel}:
            </label>
            <div className="flex items-center">
              <input
                id="min-salary-input"
                type="number"
                min={0}
                step={100}
                value={minSalary}
                onChange={(e) => setMinSalary(e.target.value)}
                placeholder={copy.minSalaryPlaceholder}
                className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-l-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
              <select
                value={salaryCurrency}
                onChange={(e) =>
                  setSalaryCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
                }
                aria-label="Salary currency"
                className="px-2 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-l-0 border-slate-300 dark:border-slate-700 rounded-r-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                <option value="AZN">AZN</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              {[
                { label: copy.anySalary, val: '' },
                { label: '1,000+', val: '1000' },
                { label: '1,500+', val: '1500' },
                { label: '2,500+', val: '2500' },
                { label: '4,000+', val: '4000' },
              ].map((preset) => {
                const active = minSalary === preset.val;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMinSalary(preset.val)}
                    className={`px-2.5 py-1 text-xs font-medium font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDisclosedSalary}
              onChange={(e) => setOnlyDisclosedSalary(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
            />
            <span>{copy.onlyDisclosedSalary}</span>
          </label>
        </div>
      </form>

      {/* Automated Job Match Alerts Monitor (Periodic Criteria Polling + Desktop Notification) */}
      <JobMatchMonitorCard
        uiLang={uiLang}
        profile={profile}
        jobAlerts={jobAlerts}
        savedJobs={savedJobs}
        currentSearchQuery={query}
        currentSearchLocation={location}
        currentSearchMinSalary={
          Number.isFinite(parsedMinFilter) && parsedMinFilter > 0
            ? parsedMinFilter
            : undefined
        }
        currentSearchCurrency={salaryCurrency}
        isSignedIn={isSignedIn}
        notificationPermission={notificationPermission}
        checking={monitorChecking}
        statusMessage={monitorStatusMessage}
        statusKind={monitorStatusKind}
        onRequestNotificationPermission={() => {
          if (onRequestNotificationPermission) {
            return onRequestNotificationPermission();
          }
        }}
        onUpdateJobAlerts={onUpdateJobAlerts}
        onCheckNow={() => {
          if (onCheckJobMatchesNow) {
            return onCheckJobMatchesNow();
          }
        }}
        onToggleSaveJob={onToggleSaveJob}
      />

      {/* Email Notifications for Matching Roles */}
      <JobAlertsCard
        uiLang={uiLang}
        profile={profile}
        jobAlerts={jobAlerts}
        gmailToken={gmailToken}
        gmailEmail={gmailEmail}
        onGoogleSignIn={onGoogleSignIn}
        onUpdateJobAlerts={onUpdateJobAlerts}
        onJobsDiscovered={onJobsFound}
      />

      {/* Google Calendar Follow-ups & Interview Prep Scheduler */}
      <CalendarSchedulerCard
        uiLang={uiLang}
        savedJobs={savedJobs}
        gmailToken={gmailToken}
        scheduledEvents={scheduledCalendarEvents}
        onGoogleSignIn={onGoogleSignIn}
        onAddScheduledEvents={onAddScheduledEvents}
        onRemoveScheduledEvent={onRemoveScheduledEvent}
        quickTriggerJob={calendarTriggerJob}
        quickTriggerVersion={calendarTriggerVersion}
      />

      {/* Search-Grounded Average Market Salary by Role & Location + Offer Evaluator */}
      <LocationOfferSalaryCard
        uiLang={uiLang}
        defaultRole={query || profile.targetRole}
        defaultLocation={location || profile.location}
        yearsOfExperience={profile.yearsOfExperience}
        defaultCurrency={salaryCurrency}
        savedJobs={savedJobs}
      />

      {/* Salary Benchmarking (Role, Location & Industry Data) */}
      <MarketSalaryInsightsCard
        uiLang={uiLang}
        defaultRole={query || profile.targetRole}
        defaultLocation={location || profile.location}
        defaultIndustry={profile.industry}
        defaultCurrency={salaryCurrency}
      />

      {/* D3 Salary Trends Chart (Role + Selected Job Industry & Location) */}
      <SalaryTrendsD3Chart
        uiLang={uiLang}
        profile={profile}
        availableJobs={combinedAvailableJobs}
        selectedJob={selectedTrendJob}
        onSelectJob={setSelectedTrendJob}
        defaultCurrency={salaryCurrency}
        autoTriggerVersion={trendTriggerVersion}
        onTrendDataChange={setCurrentTrendData}
      />

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {summaryNote && viewMode === 'results' && (
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-300">
          {summaryNote}
        </div>
      )}

      {/* Saved Jobs Status Filter (All Saved, Applied, Interviewing, Offer) */}
      {(viewMode === 'saved' || savedJobs.length > 0) && (
        <SavedJobStatusFilter
          uiLang={uiLang}
          savedJobs={savedJobs}
          activeFilter={savedStatusFilter}
          isSavedTabActive={viewMode === 'saved'}
          onSelectFilter={(nextFilter) => {
            setViewMode('saved');
            setSavedStatusFilter(nextFilter);
          }}
        />
      )}

      {/* Results List */}
      {displayedJobs.length > 0 ? (
        <div className="space-y-4">
          {displayedJobs.map((job) => {
            const savedRecord = savedJobs.find(
              (s) => s.sourceUrl === job.sourceUrl
            );
            const isSaved = Boolean(savedRecord);
            const currentSavedStatus: SavedJobApplicationStatus =
              savedRecord?.applicationStatus || job.applicationStatus || 'saved';
            const fitText = copy.fitLabels[job.fitLevel];
            const fitColor =
              job.fitLevel === 'strong'
                ? 'text-teal-800 dark:text-teal-400'
                : job.fitLevel === 'good'
                ? 'text-slate-700 dark:text-slate-300'
                : 'text-amber-700 dark:text-amber-400';

            return (
              <article
                key={job.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {job.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {job.company}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{job.location}</span>
                      {job.salary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {job.salary}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{job.sourceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${fitColor}`}>{fitText}</span>
                      {isSaved && currentSavedStatus !== 'saved' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-teal-800 dark:text-teal-400">
                            {getSavedJobStatusLabel(currentSavedStatus, uiLang)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isSaved && (
                      <select
                        value={currentSavedStatus}
                        onChange={(e) =>
                          onUpdateSavedJobStatus(
                            job.sourceUrl,
                            e.target.value as SavedJobApplicationStatus
                          )
                        }
                        aria-label={copy.statusFilter.statusSelectAria}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                      >
                        <option value="saved">{copy.statusFilter.saved}</option>
                        <option value="applied">{copy.statusFilter.applied}</option>
                        <option value="interviewing">
                          {copy.statusFilter.interviewing}
                        </option>
                        <option value="offer">{copy.statusFilter.offer}</option>
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSaveJob(job)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap ${
                        isSaved
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isSaved ? copy.savedJob : copy.saveJob}</span>
                    </button>
                    <a
                      href={job.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                    >
                      <span>{copy.openSource}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {job.scamWarning && (
                  <div className="flex items-start gap-2.5 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-300">
                    <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold">
                        {copy.scamWarningTitle}:{' '}
                      </strong>
                      <span>{job.scamWarning}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {copy.whyFits}
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
                      {job.whyItFits}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {copy.missingGaps}
                    </div>
                    {job.missingGaps.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-slate-700 dark:text-slate-300 space-y-1">
                        {job.missingGaps.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
                    )}
                  </div>
                </div>

                {job.requirements && job.requirements.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      {copy.requirementsLabel}
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 list-disc list-inside text-xs text-slate-700 dark:text-slate-300">
                      {job.requirements.map((reqItem, idx) => (
                        <li key={idx}>{reqItem}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onTailorCvForJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{copy.tailorCv}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDraftEmailForJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{copy.draftEmail}</span>
                  </button>
                  {onPrepInterviewForJob && (
                    <button
                      type="button"
                      onClick={() => onPrepInterviewForJob(job)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>{copy.prepInterview}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setCompareJobId((prev) => (prev === job.id ? null : job.id))
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap ${
                      compareJobId === job.id
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>{copy.salaryCompare.btnLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenJobSalaryTrends(job)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap ${
                      selectedTrendJob?.id === job.id
                        ? 'bg-teal-700 dark:bg-teal-600 text-white border-teal-700 dark:border-teal-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <LineChart className="w-3.5 h-3.5" />
                    <span>{copy.salaryTrends.btnLabel}</span>
                  </button>
                  {isSaved && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleScheduleJobInCalendar(job)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 rounded-md hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>{copy.calendarScheduler.scheduleBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setNegotiationJobId((prev) =>
                            prev === job.id ? null : job.id
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap ${
                          negotiationJobId === job.id
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                            : 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                        }`}
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        <span>{copy.negotiationScript.btnLabel}</span>
                      </button>
                    </>
                  )}
                </div>

                {compareJobId === job.id && (
                  <JobSalaryComparePanel
                    uiLang={uiLang}
                    job={job}
                    profile={profile}
                    defaultCurrency={salaryCurrency}
                    defaultMinSalary={minSalary}
                    cachedResult={comparisonsByJob[job.id]}
                    onResultSaved={(id, result) =>
                      setComparisonsByJob((prev) => ({ ...prev, [id]: result }))
                    }
                    onClose={() => setCompareJobId(null)}
                  />
                )}

                {isSaved && negotiationJobId === job.id && (
                  <JobNegotiationScriptPanel
                    uiLang={uiLang}
                    job={job}
                    profile={profile}
                    marketChartData={currentTrendData}
                    salaryComparison={comparisonsByJob[job.id]}
                    defaultCurrency={salaryCurrency}
                    cachedResult={scriptsByJob[job.id]}
                    onResultSaved={(id, result) =>
                      setScriptsByJob((prev) => ({ ...prev, [id]: result }))
                    }
                    onClose={() => setNegotiationJobId(null)}
                  />
                )}
              </article>
            );
          })}
        </div>
      ) : viewMode === 'saved' && savedJobs.length > 0 && savedStatusFilter !== 'all' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {copy.statusFilter.emptyFiltered}
          </p>
          <button
            type="button"
            onClick={() => setSavedStatusFilter('all')}
            className="px-4 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60"
          >
            {copy.statusFilter.showAllBtn}
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}

      <AddSavedJobModal
        open={quickImportOpen}
        uiLang={uiLang}
        profile={profile}
        onClose={() => setQuickImportOpen(false)}
        onSaveJob={(importedJob) => {
          if (onAddSavedJob) {
            onAddSavedJob(importedJob);
          } else {
            onToggleSaveJob(importedJob);
          }
          setQuickImportOpen(false);
          setViewMode('saved');
          setSavedStatusFilter(importedJob.applicationStatus || 'all');
        }}
      />
    </div>
  );
};
