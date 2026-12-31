import React, { useMemo, useState } from 'react';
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
  Bell,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  Check,
  X,
  BarChart3,
  History,
  Kanban,
  List,
  Building2,
  Sparkles,
  Download,
  Clock,
  Trash2,
} from 'lucide-react';
import type {
  CandidateProfile,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobAlertSettings,
  JobListing,
  PostInterviewDebriefEntry,
  SalaryComparisonResult,
  SalaryNegotiationScriptResult,
  SalaryTrendsResult,
  SavedJobActivityEntry,
  SavedJobApplicationStatus,
  SavedJobContact,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { exportSavedJobsCsv, getJobStaleInfo } from '../lib/jobPipelineUtils.ts';
import { MarketSalaryInsightsCard } from './MarketSalaryInsightsCard.tsx';
import { UnifiedJobAlertsCard } from './UnifiedJobAlertsCard.tsx';
import { JobSalaryComparePanel } from './JobSalaryComparePanel.tsx';
import { JobNegotiationScriptPanel } from './JobNegotiationScriptPanel.tsx';
import { SalaryTrendsD3Chart } from './SalaryTrendsD3Chart.tsx';
import { CalendarSchedulerCard } from './CalendarSchedulerCard.tsx';
import { DisclosureSection } from './DisclosureSection.tsx';
import {
  SavedJobStatusFilter,
  getSavedJobStatusLabel,
  type SavedStatusFilterValue,
} from './SavedJobStatusFilter.tsx';
import { JobsPipelineSummaryCard } from './JobsPipelineSummaryCard.tsx';
import { LocationOfferSalaryCard } from './LocationOfferSalaryCard.tsx';
import { CareerHealthScoreCard } from './CareerHealthScoreCard.tsx';
import { AddSavedJobModal } from './AddSavedJobModal.tsx';
import { SavedJobsKanbanBoard } from './SavedJobsKanbanBoard.tsx';
import { OfferComparatorCard } from './OfferComparatorCard.tsx';
import { SavedJobDrawer, type SavedJobDrawerTab } from './SavedJobDrawer.tsx';
import {
  SalaryRangeFilterSlider,
  SALARY_BOUNDS,
  matchesSalaryRangeFilter,
  type SalaryCurrency,
} from './SalaryRangeFilterSlider.tsx';
import type { DesktopNotificationPermission } from '../lib/followUpNotifications.ts';

type JobsSubTab = 'pipeline' | 'compare' | 'alerts' | 'salary';

const SAVED_LAYOUT_STORAGE_KEY = 'nigar_jobs_saved_layout_v1';

interface JobsViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents?: GeneratedDocument[];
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
  onUpdateSavedJobDetails?: (
    sourceUrl: string,
    patch: Partial<
      Pick<
        JobListing,
        | 'notes'
        | 'linkedDocId'
        | 'linkedVersionId'
        | 'linkedVersionLabel'
        | 'contacts'
        | 'companyIntel'
      >
    >
  ) => void;
  onTailorCvForJob: (job: JobListing) => void;
  onAtsMatchForJob?: (job: JobListing) => void;
  onDraftEmailForJob: (job: JobListing, contact?: SavedJobContact) => void;
  onPrepInterviewForJob?: (job: JobListing) => void;
  onNegotiateSalaryForJob?: (job: JobListing) => void;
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
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
  onRemoveSavedJobActivity?: (sourceUrl: string, entryId: string) => void;
  initialDrawerJobUrl?: string | null;
  initialDrawerTab?: SavedJobDrawerTab;
  onClearInitialDrawerJob?: () => void;
  onOpenApplicationKit?: (job: JobListing) => void;
  onClearClosedSavedJobs?: () => void;
  onCreateDraft?: (draft: EmailDraft) => void;
}

function extractNumericSalary(raw?: string): string {
  if (!raw) return '';
  const match = raw.replace(/[\s,]/g, '').match(/\d{3,6}/);
  return match ? match[0] : '';
}

function getStatusTextClass(status: SavedJobApplicationStatus): string {
  if (status === 'offer') return 'text-teal-800 dark:text-teal-400';
  if (status === 'interviewing') return 'text-amber-700 dark:text-amber-400';
  if (status === 'applied') return 'text-sky-700 dark:text-sky-400';
  if (status === 'rejected') return 'text-rose-700 dark:text-rose-400';
  if (status === 'withdrawn') return 'text-slate-500 dark:text-slate-400';
  return 'text-slate-700 dark:text-slate-300';
}

export const JobsView: React.FC<JobsViewProps> = ({
  uiLang,
  profile,
  documents = [],
  jobs,
  savedJobs,
  followUps = [],
  drafts = [],
  postInterviewDebriefs = [],
  onJobsFound,
  onToggleSaveJob,
  onAddSavedJob,
  onUpdateSavedJobStatus,
  onUpdateSavedJobDetails,
  onTailorCvForJob,
  onAtsMatchForJob,
  onDraftEmailForJob,
  onPrepInterviewForJob,
  onNegotiateSalaryForJob,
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
  onAddSavedJobActivity,
  onRemoveSavedJobActivity,
  initialDrawerJobUrl,
  initialDrawerTab,
  onClearInitialDrawerJob,
  onOpenApplicationKit,
  onClearClosedSavedJobs,
  onCreateDraft,
}) => {
  const copy = UI_COPY[uiLang].jobs;
  const [jobsSubTab, setJobsSubTab] = useState<JobsSubTab>('pipeline');
  const [drawerJobUrl, setDrawerJobUrl] = useState<string | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<SavedJobDrawerTab>('overview');

  React.useEffect(() => {
    if (initialDrawerJobUrl) {
      setJobsSubTab('pipeline');
      setViewMode('saved');
      setDrawerInitialTab(initialDrawerTab || 'overview');
      setDrawerJobUrl(initialDrawerJobUrl);
      onClearInitialDrawerJob?.();
    }
  }, [initialDrawerJobUrl, initialDrawerTab, onClearInitialDrawerJob]);
  const [query, setQuery] = useState(profile.targetRole || '');
  const [location, setLocation] = useState(profile.location || 'Bakı, Azərbaycan');
  const [salaryCurrency, setSalaryCurrency] = useState<SalaryCurrency>(() =>
    /usd|\$/i.test(profile.salaryExpectation || '') ? 'USD' : 'AZN'
  );
  const [minSalaryNum, setMinSalaryNum] = useState<number>(() => {
    const initCurrency: SalaryCurrency = /usd|\$/i.test(
      profile.salaryExpectation || ''
    )
      ? 'USD'
      : 'AZN';
    const bounds = SALARY_BOUNDS[initCurrency];
    const parsed = Number(extractNumericSalary(profile.salaryExpectation));
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(bounds.max, Math.round(parsed / bounds.step) * bounds.step);
  });
  const [maxSalaryNum, setMaxSalaryNum] = useState<number>(() => {
    const initCurrency: SalaryCurrency = /usd|\$/i.test(
      profile.salaryExpectation || ''
    )
      ? 'USD'
      : 'AZN';
    return SALARY_BOUNDS[initCurrency].max;
  });
  const minSalary = minSalaryNum > 0 ? String(minSalaryNum) : '';
  const [onlyDisclosedSalary, setOnlyDisclosedSalary] = useState(false);

  const handleChangeSalaryCurrency = (nextCurrency: SalaryCurrency) => {
    if (nextCurrency === salaryCurrency) return;
    const prevBounds = SALARY_BOUNDS[salaryCurrency];
    const nextBounds = SALARY_BOUNDS[nextCurrency];
    const rate = nextCurrency === 'USD' ? 1 / 1.7 : 1.7;
    const convert = (val: number) =>
      Math.max(
        nextBounds.min,
        Math.min(
          nextBounds.max,
          Math.round((val * rate) / nextBounds.step) * nextBounds.step
        )
      );
    const nextMin = minSalaryNum > 0 ? convert(minSalaryNum) : 0;
    const nextMax =
      maxSalaryNum >= prevBounds.max
        ? nextBounds.max
        : Math.max(nextMin, convert(maxSalaryNum));
    setSalaryCurrency(nextCurrency);
    setMinSalaryNum(nextMin);
    setMaxSalaryNum(nextMax);
  };

  const handleResetSalaryFilter = () => {
    setMinSalaryNum(0);
    setMaxSalaryNum(SALARY_BOUNDS[salaryCurrency].max);
    setOnlyDisclosedSalary(false);
  };
  const [searching, setSearching] = useState(false);
  const [summaryNote, setSummaryNote] = useState('');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'results' | 'saved'>('results');
  const [savedStatusFilter, setSavedStatusFilter] =
    useState<SavedStatusFilterValue>('all');
  const [savedSearchQuery, setSavedSearchQuery] = useState('');
  const [savedOnlyStale, setSavedOnlyStale] = useState(false);
  const [savedHideRejected, setSavedHideRejected] = useState(false);
  const [confirmingClearClosed, setConfirmingClearClosed] = useState(false);
  const [savedSortBy, setSavedSortBy] = useState<
    'newest' | 'stalest' | 'salary' | 'company'
  >('newest');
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
  const [showPipelineAnalytics, setShowPipelineAnalytics] = useState(false);
  const [savedViewLayout, setSavedViewLayout] = useState<'list' | 'board'>(
    () => {
      try {
        const stored = window.localStorage.getItem(SAVED_LAYOUT_STORAGE_KEY);
        if (stored === 'board' || stored === 'list') return stored;
      } catch {
        // Ignore storage failures
      }
      return 'list';
    }
  );

  const handleChangeSavedLayout = (next: 'list' | 'board') => {
    setSavedViewLayout(next);
    try {
      window.localStorage.setItem(SAVED_LAYOUT_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };
  const [expandedDetailsByUrl, setExpandedDetailsByUrl] = useState<
    Record<string, boolean>
  >({});
  const [noteDraftByUrl, setNoteDraftByUrl] = useState<Record<string, string>>(
    {}
  );
  const [savedNoteFlashByUrl, setSavedNoteFlashByUrl] = useState<
    Record<string, boolean>
  >({});

  const combinedAvailableJobs = Array.from(
    new Map([...jobs, ...savedJobs].map((j) => [j.sourceUrl, j])).values()
  );

  const cvVersionOptions = useMemo(() => {
    const options: Array<{
      value: string;
      docId: string;
      versionId: string;
      label: string;
    }> = [];

    for (const doc of documents) {
      const versions =
        Array.isArray(doc.versions) && doc.versions.length > 0
          ? [...doc.versions].sort((a, b) => b.versionNumber - a.versionNumber)
          : [];
      if (versions.length > 0) {
        for (const ver of versions) {
          const suffix = ver.label ? ` · ${ver.label}` : '';
          const label = `${doc.title} — v${ver.versionNumber}${suffix}`;
          options.push({
            value: `${doc.id}::${ver.id}`,
            docId: doc.id,
            versionId: ver.id,
            label,
          });
        }
      } else {
        const fallbackId = doc.activeVersionId || `${doc.id}_v1`;
        options.push({
          value: `${doc.id}::${fallbackId}`,
          docId: doc.id,
          versionId: fallbackId,
          label: `${doc.title} — v1`,
        });
      }
    }

    return options;
  }, [documents]);

  const scrollToSectionAfterTabSwitch = (elementId: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 60);
  };

  const handleOpenJobSalaryTrends = (job: JobListing) => {
    recordDailyActivity('job');
    setSelectedTrendJob(job);
    setTrendTriggerVersion((v) => v + 1);
    setJobsSubTab('salary');
    scrollToSectionAfterTabSwitch('salary-trends-d3-section');
  };

  const handleScheduleJobInCalendar = (job: JobListing) => {
    setCalendarTriggerJob(job);
    setCalendarTriggerVersion((v) => v + 1);
    setJobsSubTab('alerts');
    scrollToSectionAfterTabSwitch('calendar-scheduler-section');
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || searching) return;
    recordDailyActivity('job');
    setSearching(true);
    setError('');
    setJobsSubTab('pipeline');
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
          minSalary:
            Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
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

  const handleSaveNote = (sourceUrl: string, currentValue: string) => {
    if (!onUpdateSavedJobDetails) return;
    onUpdateSavedJobDetails(sourceUrl, {
      notes: currentValue.slice(0, 4000),
    });
    setSavedNoteFlashByUrl((prev) => ({ ...prev, [sourceUrl]: true }));
    window.setTimeout(() => {
      setSavedNoteFlashByUrl((prev) => ({ ...prev, [sourceUrl]: false }));
    }, 2000);
  };

  const handleLinkedCvChange = (sourceUrl: string, rawValue: string) => {
    if (!onUpdateSavedJobDetails) return;
    if (!rawValue) {
      onUpdateSavedJobDetails(sourceUrl, {
        linkedDocId: undefined,
        linkedVersionId: undefined,
        linkedVersionLabel: undefined,
      });
      return;
    }
    const picked = cvVersionOptions.find((opt) => opt.value === rawValue);
    if (!picked) return;
    onUpdateSavedJobDetails(sourceUrl, {
      linkedDocId: picked.docId,
      linkedVersionId: picked.versionId,
      linkedVersionLabel: picked.label,
    });
  };

  const salaryBounds = SALARY_BOUNDS[salaryCurrency];
  const isSalaryFilterActive =
    minSalaryNum > 0 ||
    maxSalaryNum < salaryBounds.max ||
    onlyDisclosedSalary;

  const jobPassesSalaryFilter = (job: JobListing) =>
    matchesSalaryRangeFilter({
      salaryText: job.salary,
      minFilter: minSalaryNum,
      maxFilter: maxSalaryNum,
      sliderMax: salaryBounds.max,
      currency: salaryCurrency,
      onlyDisclosed: onlyDisclosedSalary,
    });

  const normalizedSavedSearch = savedSearchQuery.trim().toLowerCase();
  const jobPassesSavedFilters = (job: JobListing): boolean => {
    if (savedHideRejected && job.applicationStatus === 'rejected') {
      return false;
    }
    if (savedOnlyStale && !getJobStaleInfo(job, uiLang).isStale) {
      return false;
    }
    if (normalizedSavedSearch) {
      const hay = `${job.title} ${job.company} ${job.location} ${job.notes || ''}`.toLowerCase();
      if (!hay.includes(normalizedSavedSearch)) return false;
    }
    return true;
  };

  const parseMaxSalaryValue = (raw?: string): number => {
    if (!raw) return -1;
    const nums = raw
      .replace(/,/g, '')
      .match(/\d+(?:\.\d+)?/g)
      ?.map((n) => Number(n))
      .filter((n) => Number.isFinite(n));
    return nums && nums.length > 0 ? Math.max(...nums) : -1;
  };

  const getJobTimestamp = (job: JobListing): number => {
    const raw = job.savedAt || job.postedAt;
    if (!raw) return 0;
    const ts = new Date(raw).getTime();
    return Number.isNaN(ts) ? 0 : ts;
  };

  const sortSavedJobs = (list: JobListing[]): JobListing[] => {
    const copyList = [...list];
    if (savedSortBy === 'stalest') {
      copyList.sort((a, b) => {
        const sa = getJobStaleInfo(a, uiLang);
        const sb = getJobStaleInfo(b, uiLang);
        if (sa.isStale !== sb.isStale) return sa.isStale ? -1 : 1;
        return sb.daysSinceUpdate - sa.daysSinceUpdate;
      });
      return copyList;
    }
    if (savedSortBy === 'salary') {
      copyList.sort((a, b) => parseMaxSalaryValue(b.salary) - parseMaxSalaryValue(a.salary));
      return copyList;
    }
    if (savedSortBy === 'company') {
      copyList.sort((a, b) => {
        const cmp = (a.company || '').localeCompare(b.company || '');
        return cmp !== 0 ? cmp : (a.title || '').localeCompare(b.title || '');
      });
      return copyList;
    }
    copyList.sort((a, b) => getJobTimestamp(b) - getJobTimestamp(a));
    return copyList;
  };

  const baseJobs = viewMode === 'saved' ? savedJobs : jobs;
  const filteredBaseJobs = baseJobs.filter((job) => {
    if (viewMode === 'saved') {
      if (savedStatusFilter !== 'all' && (job.applicationStatus || 'saved') !== savedStatusFilter) {
        return false;
      }
      if (!jobPassesSavedFilters(job)) return false;
    }
    return jobPassesSalaryFilter(job);
  });
  const displayedJobs =
    viewMode === 'saved' ? sortSavedJobs(filteredBaseJobs) : filteredBaseJobs;

  const filteredKanbanJobs = sortSavedJobs(
    savedJobs.filter((job) => jobPassesSavedFilters(job) && jobPassesSalaryFilter(job))
  );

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

  const activeAlertsCount =
    (jobAlerts.desktopMonitorEnabled ? 1 : 0) + (jobAlerts.enabled ? 1 : 0);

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
              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-700"
              >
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
                  setJobsSubTab('pipeline');
                  if (
                    viewMode === 'saved' &&
                    savedStatusFilter === 'interviewing'
                  ) {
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

              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-700"
              >
                ·
              </span>

              <button
                type="button"
                onClick={() => {
                  setJobsSubTab('pipeline');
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

        {/* 3 Clean Jobs Sub-Tabs */}
        <div
          role="tablist"
          aria-label={copy.pageTitle}
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md overflow-x-auto max-w-full"
        >
          <button
            id="jobs-subtab-pipeline"
            type="button"
            role="tab"
            aria-selected={jobsSubTab === 'pipeline'}
            onClick={() => setJobsSubTab('pipeline')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              jobsSubTab === 'pipeline'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{copy.subTabs.pipeline}</span>
            <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
              {savedJobs.length}
            </span>
          </button>

          <button
            id="jobs-subtab-compare"
            type="button"
            role="tab"
            aria-selected={jobsSubTab === 'compare'}
            onClick={() => setJobsSubTab('compare')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              jobsSubTab === 'compare'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{copy.subTabs.compare}</span>
            {savedJobs.length >= 2 && (
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {Math.min(4, savedJobs.length)}
              </span>
            )}
          </button>

          <button
            id="jobs-subtab-alerts"
            type="button"
            role="tab"
            aria-selected={jobsSubTab === 'alerts'}
            onClick={() => setJobsSubTab('alerts')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              jobsSubTab === 'alerts'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{copy.subTabs.alerts}</span>
            {(activeAlertsCount > 0 || scheduledCalendarEvents.length > 0) && (
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {activeAlertsCount + scheduledCalendarEvents.length}
              </span>
            )}
          </button>

          <button
            id="jobs-subtab-salary"
            type="button"
            role="tab"
            aria-selected={jobsSubTab === 'salary'}
            onClick={() => setJobsSubTab('salary')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              jobsSubTab === 'salary'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            <span>{copy.subTabs.salary}</span>
          </button>
        </div>
      </header>

      {/* SUB-TAB 1: Search & Saved Pipeline */}
      {jobsSubTab === 'pipeline' && (
        <div role="tabpanel" aria-labelledby="jobs-subtab-pipeline" className="space-y-6">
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

            <SalaryRangeFilterSlider
              uiLang={uiLang}
              currency={salaryCurrency}
              minVal={minSalaryNum}
              maxVal={maxSalaryNum}
              onlyDisclosed={onlyDisclosedSalary}
              onChangeRange={(nextMin, nextMax) => {
                setMinSalaryNum(nextMin);
                setMaxSalaryNum(nextMax);
              }}
              onChangeCurrency={handleChangeSalaryCurrency}
              onToggleOnlyDisclosed={setOnlyDisclosedSalary}
              onReset={handleResetSalaryFilter}
            />
          </form>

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

          {/* Pipeline Sub-Toolbar: Results | Saved switch + List | Kanban + Collapsible Analytics */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  data-testid="jobs-pipeline-mode-results"
                  onClick={() => setViewMode('results')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    viewMode === 'results'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {uiLang === 'az'
                    ? `Axtarış (${jobs.length})`
                    : uiLang === 'ru'
                      ? `Поиск (${jobs.length})`
                      : `Search (${jobs.length})`}
                </button>
                <button
                  type="button"
                  data-testid="jobs-pipeline-mode-saved"
                  onClick={() => setViewMode('saved')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    viewMode === 'saved'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {uiLang === 'az'
                    ? `Saxlanılan (${savedJobs.length})`
                    : uiLang === 'ru'
                      ? `Сохранённые (${savedJobs.length})`
                      : `Saved (${savedJobs.length})`}
                </button>
              </div>

              <div
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
                role="group"
                aria-label={copy.kanban.boardAria}
              >
                <button
                  id="jobs-saved-layout-list"
                  type="button"
                  onClick={() => {
                    setViewMode('saved');
                    handleChangeSavedLayout('list');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    viewMode === 'saved' && savedViewLayout === 'list'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>{copy.kanban.listView}</span>
                </button>
                <button
                  id="jobs-saved-layout-board"
                  type="button"
                  onClick={() => {
                    setViewMode('saved');
                    handleChangeSavedLayout('board');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    viewMode === 'saved' && savedViewLayout === 'board'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Kanban className="w-3.5 h-3.5" />
                  <span>{copy.kanban.boardView}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {savedJobs.length > 0 && (
                <button
                  id="jobs-export-csv-btn"
                  type="button"
                  onClick={() => exportSavedJobsCsv(savedJobs, uiLang)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {uiLang === 'ru'
                      ? 'Экспорт CSV'
                      : uiLang === 'az'
                      ? 'CSV ixrac'
                      : 'Export CSV'}
                  </span>
                </button>
              )}
              {onClearClosedSavedJobs && (() => {
                const closedCount = savedJobs.filter(
                  (j) =>
                    j.applicationStatus === 'rejected' ||
                    j.applicationStatus === 'withdrawn'
                ).length;
                if (closedCount === 0) return null;
                return confirmingClearClosed ? (
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-md">
                    <span className="text-xs font-medium text-rose-800 dark:text-rose-200 whitespace-nowrap">
                      {uiLang === 'az'
                        ? `${closedCount} bağlı vakansiya silinsin?`
                        : uiLang === 'ru'
                        ? `Удалить ${closedCount} закрытых?`
                        : `Remove ${closedCount} closed?`}
                    </span>
                    <button
                      id="jobs-clear-closed-confirm-btn"
                      type="button"
                      onClick={() => {
                        onClearClosedSavedJobs();
                        setConfirmingClearClosed(false);
                      }}
                      className="px-2 py-0.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded whitespace-nowrap"
                    >
                      {uiLang === 'az' ? 'Sil' : uiLang === 'ru' ? 'Да' : 'Remove'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingClearClosed(false)}
                      className="px-2 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
                    >
                      {uiLang === 'az' ? 'Xeyr' : uiLang === 'ru' ? 'Нет' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    id="jobs-clear-closed-btn"
                    type="button"
                    onClick={() => setConfirmingClearClosed(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {uiLang === 'az'
                        ? `Bağlıları təmizlə (${closedCount})`
                        : uiLang === 'ru'
                        ? `Очистить закрытые (${closedCount})`
                        : `Clear Closed (${closedCount})`}
                    </span>
                  </button>
                );
              })()}
              <button
                id="jobs-toggle-analytics-btn"
                type="button"
                aria-expanded={showPipelineAnalytics}
                onClick={() => setShowPipelineAnalytics((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>
                  {showPipelineAnalytics
                    ? copy.analyticsToggle.hide
                    : copy.analyticsToggle.show}
                </span>
                {showPipelineAnalytics ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {showPipelineAnalytics && (
            <div className="space-y-6">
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

              <CareerHealthScoreCard
                uiLang={uiLang}
                savedJobs={savedJobs}
                followUps={followUps}
                drafts={drafts}
                scheduledCalendarEvents={scheduledCalendarEvents}
                postInterviewDebriefs={postInterviewDebriefs}
              />
            </div>
          )}

          {!(viewMode === 'saved' && savedViewLayout === 'board') &&
            (viewMode === 'saved' || savedJobs.length > 0) && (
              <SavedJobStatusFilter
                uiLang={uiLang}
                savedJobs={savedJobs}
                activeFilter={savedStatusFilter}
                isSavedTabActive={viewMode === 'saved'}
                onSelectFilter={(nextFilter) => {
                  setViewMode('saved');
                  setSavedViewLayout('list');
                  setSavedStatusFilter(nextFilter);
                }}
              />
            )}

          {viewMode === 'saved' && savedJobs.length > 0 && (
            <div
              id="saved-jobs-quick-filters"
              data-testid="saved-jobs-quick-filters"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <div className="relative flex-1 min-w-0 max-w-md">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="saved-jobs-search-input"
                  type="text"
                  value={savedSearchQuery}
                  onChange={(e) => setSavedSearchQuery(e.target.value)}
                  placeholder={
                    uiLang === 'az'
                      ? 'Saxlanmış vakansiyalarda axtar (vəzifə, şirkət, qeyd)...'
                      : uiLang === 'ru'
                      ? 'Поиск по сохранённым (роль, компания, заметки)...'
                      : 'Filter saved jobs by title, company, or notes...'
                  }
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
                {savedSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setSavedSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  id="saved-filter-stale-btn"
                  type="button"
                  aria-pressed={savedOnlyStale}
                  onClick={() => setSavedOnlyStale((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                    savedOnlyStale
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {uiLang === 'az'
                      ? 'Yalnız sakit qalanlar'
                      : uiLang === 'ru'
                      ? 'Только затихшие'
                      : 'Stale only'}
                  </span>
                </button>

                <button
                  id="saved-filter-hide-rejected-btn"
                  type="button"
                  aria-pressed={savedHideRejected}
                  onClick={() => setSavedHideRejected((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                    savedHideRejected
                      ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>
                    {uiLang === 'az'
                      ? 'Rədd edilənləri gizlət'
                      : uiLang === 'ru'
                      ? 'Скрыть отказы'
                      : 'Hide rejected'}
                  </span>
                </button>

                <select
                  id="saved-jobs-sort-select"
                  value={savedSortBy}
                  onChange={(e) =>
                    setSavedSortBy(
                      e.target.value as 'newest' | 'stalest' | 'salary' | 'company'
                    )
                  }
                  aria-label={
                    uiLang === 'az'
                      ? 'Sıralama'
                      : uiLang === 'ru'
                      ? 'Сортировка'
                      : 'Sort saved jobs'
                  }
                  className="px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  <option value="newest">
                    {uiLang === 'az' ? 'Ən yenilər' : uiLang === 'ru' ? 'Сначала новые' : 'Sort: Newest'}
                  </option>
                  <option value="stalest">
                    {uiLang === 'az' ? 'Ən sakit qalanlar' : uiLang === 'ru' ? 'Сначала затихшие' : 'Sort: Stalest first'}
                  </option>
                  <option value="salary">
                    {uiLang === 'az' ? 'Maaş (yüksək → aşağı)' : uiLang === 'ru' ? 'Зарплата (убыв.)' : 'Sort: Salary'}
                  </option>
                  <option value="company">
                    {uiLang === 'az' ? 'Şirkət (A–Z)' : uiLang === 'ru' ? 'Компания (А–Я)' : 'Sort: Company'}
                  </option>
                </select>
              </div>
            </div>
          )}

          {viewMode === 'saved' && savedViewLayout === 'board' ? (
            <div className="space-y-3">
              {isSalaryFilterActive && savedJobs.length > 0 && (
                <div
                  data-testid="kanban-salary-filter-summary"
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-600 dark:text-slate-300"
                >
                  <span className="font-mono tabular-nums">
                    {copy.salaryRangeSlider.showingFiltered
                      .replace('{shown}', String(filteredKanbanJobs.length))
                      .replace('{total}', String(savedJobs.length))}
                  </span>
                  <button
                    type="button"
                    onClick={handleResetSalaryFilter}
                    className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {copy.salaryRangeSlider.resetBtn}
                  </button>
                </div>
              )}
              <SavedJobsKanbanBoard
                uiLang={uiLang}
                savedJobs={filteredKanbanJobs}
                onUpdateStatus={onUpdateSavedJobStatus}
                onRemoveJob={onToggleSaveJob}
                onTailorCvForJob={onTailorCvForJob}
                onAtsMatchForJob={onAtsMatchForJob}
                onDraftEmailForJob={onDraftEmailForJob}
                onPrepInterviewForJob={onPrepInterviewForJob}
                onNegotiateSalaryForJob={onNegotiateSalaryForJob}
                onScheduleJobInCalendar={handleScheduleJobInCalendar}
                onOpenActivityDrawer={(job) => {
                  setDrawerInitialTab('overview');
                  setDrawerJobUrl(job.sourceUrl);
                }}
                onOpenCompanyIntel={(job) => {
                  setDrawerInitialTab('intel');
                  setDrawerJobUrl(job.sourceUrl);
                }}
                onOpenApplicationKit={onOpenApplicationKit}
              />
            </div>
          ) : displayedJobs.length > 0 ? (
            <div className="space-y-4">
              {displayedJobs.map((job) => {
                const savedRecord = savedJobs.find(
                  (s) => s.sourceUrl === job.sourceUrl
                );
                const isSaved = Boolean(savedRecord);
                const currentSavedStatus: SavedJobApplicationStatus =
                  savedRecord?.applicationStatus ||
                  job.applicationStatus ||
                  'saved';
                const currentNotes =
                  noteDraftByUrl[job.sourceUrl] ?? savedRecord?.notes ?? '';
                const hasSavedDetails = Boolean(
                  savedRecord?.notes?.trim() || savedRecord?.linkedVersionLabel
                );
                const isDetailsOpen =
                  expandedDetailsByUrl[job.sourceUrl] ?? hasSavedDetails;
                const linkedSelectValue =
                  savedRecord?.linkedDocId && savedRecord?.linkedVersionId
                    ? `${savedRecord.linkedDocId}::${savedRecord.linkedVersionId}`
                    : '';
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
                    data-testid="job-card"
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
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
                          <span className={`font-semibold ${fitColor}`}>
                            {fitText}
                          </span>
                          {isSaved && currentSavedStatus !== 'saved' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${getStatusTextClass(
                                  currentSavedStatus
                                )}`}
                              >
                                {getSavedJobStatusLabel(
                                  currentSavedStatus,
                                  uiLang
                                )}
                              </span>
                            </>
                          )}
                          {isSaved && savedRecord?.linkedVersionLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                data-testid="job-linked-cv-meta"
                                className="font-medium text-teal-800 dark:text-teal-300"
                              >
                                {copy.jobDetails.linkedBadgePrefix}:{' '}
                                {savedRecord.linkedVersionLabel}
                              </span>
                            </>
                          )}
                          {isSaved &&
                            savedRecord &&
                            (() => {
                              const stale = getJobStaleInfo(savedRecord, uiLang);
                              if (!stale.isStale) return null;
                              return (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    data-testid="job-stale-badge"
                                    className={`inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                      stale.severity === 'urgent'
                                        ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                    }`}
                                  >
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>{stale.label}</span>
                                  </span>
                                </>
                              );
                            })()}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isSaved && (
                          <select
                            data-testid="job-status-select"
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
                            <option value="saved">
                              {copy.statusFilter.saved}
                            </option>
                            <option value="applied">
                              {copy.statusFilter.applied}
                            </option>
                            <option value="interviewing">
                              {copy.statusFilter.interviewing}
                            </option>
                            <option value="offer">
                              {copy.statusFilter.offer}
                            </option>
                            <option value="rejected">
                              {copy.statusFilter.rejected}
                            </option>
                            <option value="withdrawn">
                              {copy.statusFilter.withdrawn}
                            </option>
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
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            —
                          </p>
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

                    {/* Per-job Notes & Linked CV Version (saved jobs only) */}
                    {isSaved && onUpdateSavedJobDetails && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            data-testid="job-details-toggle"
                            onClick={() =>
                              setExpandedDetailsByUrl((prev) => ({
                                ...prev,
                                [job.sourceUrl]: !isDetailsOpen,
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors"
                          >
                            <NotebookPen className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                            <span>{copy.jobDetails.sectionToggle}</span>
                            {isDetailsOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            data-testid="job-open-drawer-btn"
                            onClick={() => setDrawerJobUrl(job.sourceUrl)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>{copy.activityDrawer.openBtn}</span>
                            {(savedRecord?.activityLog?.length || 0) > 0 && (
                              <span className="font-mono tabular-nums text-[11px] opacity-80">
                                ({savedRecord?.activityLog?.length})
                              </span>
                            )}
                          </button>
                        </div>

                        {isDetailsOpen && (
                          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md">
                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                                {copy.jobDetails.notesLabel}
                              </label>
                              <textarea
                                data-testid="job-notes-textarea"
                                rows={2}
                                value={currentNotes}
                                onChange={(e) =>
                                  setNoteDraftByUrl((prev) => ({
                                    ...prev,
                                    [job.sourceUrl]: e.target.value,
                                  }))
                                }
                                onBlur={() => {
                                  if (
                                    noteDraftByUrl[job.sourceUrl] !== undefined &&
                                    noteDraftByUrl[job.sourceUrl] !==
                                      (savedRecord?.notes ?? '')
                                  ) {
                                    handleSaveNote(job.sourceUrl, currentNotes);
                                  }
                                }}
                                placeholder={copy.jobDetails.notesPlaceholder}
                                className="w-full px-3 py-2 text-xs leading-relaxed bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  data-testid="job-notes-save-btn"
                                  onClick={() =>
                                    handleSaveNote(job.sourceUrl, currentNotes)
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded hover:bg-slate-800 dark:hover:bg-white transition-colors"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>{copy.jobDetails.saveNotesBtn}</span>
                                </button>
                                {savedNoteFlashByUrl[job.sourceUrl] && (
                                  <span className="text-xs font-medium text-teal-800 dark:text-teal-300">
                                    {copy.jobDetails.notesSaved}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                                {copy.jobDetails.linkedCvLabel}
                              </label>
                              {cvVersionOptions.length > 0 ? (
                                <div className="space-y-1.5">
                                  <select
                                    data-testid="job-cv-version-select"
                                    value={linkedSelectValue}
                                    onChange={(e) =>
                                      handleLinkedCvChange(
                                        job.sourceUrl,
                                        e.target.value
                                      )
                                    }
                                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                                  >
                                    <option value="">
                                      {copy.jobDetails.noCvLinked}
                                    </option>
                                    {cvVersionOptions.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  {savedRecord?.linkedVersionLabel && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleLinkedCvChange(job.sourceUrl, '')
                                      }
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>{copy.jobDetails.clearLinkBtn}</span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                  {copy.jobDetails.noDocumentsHint}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      {onOpenApplicationKit && (
                        <button
                          type="button"
                          onClick={() => onOpenApplicationKit(savedRecord || job)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {uiLang === 'ru'
                              ? 'Комплект отклика'
                              : uiLang === 'az'
                              ? 'Müraciət dəsti'
                              : 'Apply Kit'}
                          </span>
                        </button>
                      )}
                      {isSaved && (
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerInitialTab('intel');
                            setDrawerJobUrl(job.sourceUrl);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>{copy.companyIntel.cardBtn}</span>
                          {savedRecord?.companyIntel && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )}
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
                          setCompareJobId((prev) =>
                            prev === job.id ? null : job.id
                          )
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
                          setComparisonsByJob((prev) => ({
                            ...prev,
                            [id]: result,
                          }))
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
                        onCreateEmailDraft={onCreateDraft}
                        onClose={() => setNegotiationJobId(null)}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          ) : viewMode === 'saved' &&
            savedJobs.length > 0 &&
            savedStatusFilter !== 'all' ? (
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
        </div>
      )}

      {/* SUB-TAB 2: Unified Alerts & Calendar */}
      {jobsSubTab === 'alerts' && (
        <div role="tabpanel" aria-labelledby="jobs-subtab-alerts" className="space-y-6">
          <UnifiedJobAlertsCard
            uiLang={uiLang}
            profile={profile}
            jobAlerts={jobAlerts}
            savedJobs={savedJobs}
            currentSearchQuery={query}
            currentSearchLocation={location}
            currentSearchMinSalary={minSalaryNum > 0 ? minSalaryNum : undefined}
            currentSearchCurrency={salaryCurrency}
            isSignedIn={isSignedIn}
            gmailToken={gmailToken}
            gmailEmail={gmailEmail}
            notificationPermission={notificationPermission}
            monitorChecking={monitorChecking}
            monitorStatusMessage={monitorStatusMessage}
            monitorStatusKind={monitorStatusKind}
            onGoogleSignIn={onGoogleSignIn}
            onRequestNotificationPermission={() => {
              if (onRequestNotificationPermission) {
                return onRequestNotificationPermission();
              }
            }}
            onUpdateJobAlerts={onUpdateJobAlerts}
            onCheckDesktopNow={() => {
              if (onCheckJobMatchesNow) {
                return onCheckJobMatchesNow();
              }
            }}
            onToggleSaveJob={onToggleSaveJob}
            onJobsDiscovered={onJobsFound}
          />

          <DisclosureSection
            id="jobs-calendar-disclosure"
            title={
              uiLang === 'az'
                ? 'Google Calendar — Hazırlıq və Təqib Planlayıcısı'
                : uiLang === 'ru'
                ? 'Google Календарь — Планировщик подготовки и follow-up'
                : 'Google Calendar — Prep & Follow-Up Scheduler'
            }
            subtitle={
              uiLang === 'az'
                ? 'Boş vaxtları avtomatik tapın və müsahibə bloklarını təsdiqləyin'
                : uiLang === 'ru'
                ? 'Автоподбор свободных слотов для подготовки и писем'
                : 'Find open calendar slots and confirm prep or follow-up blocks'
            }
            badge={
              scheduledCalendarEvents.length > 0
                ? `${scheduledCalendarEvents.length}`
                : undefined
            }
          >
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
          </DisclosureSection>
        </div>
      )}

      {/* SUB-TAB 2: Side-by-Side Offer Comparator */}
      {jobsSubTab === 'compare' && (
        <div role="tabpanel" aria-labelledby="jobs-subtab-compare" className="space-y-6">
          <OfferComparatorCard
            uiLang={uiLang}
            profile={profile}
            savedJobs={savedJobs}
            defaultCurrency={salaryCurrency}
            onPrepInterviewForJob={onPrepInterviewForJob}
            onNegotiateSalaryForJob={onNegotiateSalaryForJob}
            onGoToPipeline={() => {
              setJobsSubTab('pipeline');
              setViewMode('saved');
            }}
          />
        </div>
      )}

      {/* SUB-TAB 3: Salary & Market Insights */}
      {jobsSubTab === 'salary' && (
        <div role="tabpanel" aria-labelledby="jobs-subtab-salary" className="space-y-6">
          <LocationOfferSalaryCard
            uiLang={uiLang}
            defaultRole={query || profile.targetRole}
            defaultLocation={location || profile.location}
            yearsOfExperience={profile.yearsOfExperience}
            defaultCurrency={salaryCurrency}
            savedJobs={savedJobs}
          />

          <DisclosureSection
            id="jobs-market-insights-disclosure"
            title={
              uiLang === 'az'
                ? 'Əlavə bazar analitikası və D3 maaş trendləri'
                : uiLang === 'ru'
                ? 'Дополнительная аналитика рынка и тренды D3'
                : 'More Market Benchmarks & D3 Salary Trends'
            }
            subtitle={
              uiLang === 'az'
                ? 'Junior/Mid/Senior diapazonları və rüblük qrafik'
                : uiLang === 'ru'
                ? 'Вилки Junior/Mid/Senior и квартальный график'
                : 'Junior/Mid/Senior bands and quarterly compensation chart'
            }
          >
            <MarketSalaryInsightsCard
              uiLang={uiLang}
              defaultRole={query || profile.targetRole}
              defaultLocation={location || profile.location}
              defaultIndustry={profile.industry}
              defaultCurrency={salaryCurrency}
            />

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
          </DisclosureSection>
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
          setJobsSubTab('pipeline');
          setViewMode('saved');
          setSavedStatusFilter(importedJob.applicationStatus || 'all');
        }}
      />

      <SavedJobDrawer
        open={Boolean(drawerJobUrl)}
        uiLang={uiLang}
        job={
          drawerJobUrl
            ? savedJobs.find((s) => s.sourceUrl === drawerJobUrl) || null
            : null
        }
        profile={profile}
        documents={documents}
        initialTab={drawerInitialTab}
        onClose={() => setDrawerJobUrl(null)}
        onUpdateStatus={onUpdateSavedJobStatus}
        onUpdateDetails={(sourceUrl, patch) =>
          onUpdateSavedJobDetails?.(sourceUrl, patch)
        }
        onAddActivityEntry={(sourceUrl, entry) =>
          onAddSavedJobActivity?.(sourceUrl, entry)
        }
        onRemoveActivityEntry={onRemoveSavedJobActivity}
        onTailorCvForJob={onTailorCvForJob}
        onAtsMatchForJob={onAtsMatchForJob}
        onDraftEmailForJob={onDraftEmailForJob}
        onPrepInterviewForJob={onPrepInterviewForJob}
        onNegotiateSalaryForJob={onNegotiateSalaryForJob}
        onScheduleJobInCalendar={handleScheduleJobInCalendar}
        onOpenApplicationKit={onOpenApplicationKit}
        onRemoveJob={onToggleSaveJob}
      />
    </div>
  );
};
