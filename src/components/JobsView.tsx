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
} from 'lucide-react';
import type {
  CandidateProfile,
  JobAlertSettings,
  JobListing,
  SalaryComparisonResult,
  SalaryNegotiationScriptResult,
  SalaryTrendsResult,
  SavedJobApplicationStatus,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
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

interface JobsViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  jobs: JobListing[];
  savedJobs: JobListing[];
  onJobsFound: (jobs: JobListing[]) => void;
  onToggleSaveJob: (job: JobListing) => void;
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
  onJobsFound,
  onToggleSaveJob,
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

  const combinedAvailableJobs = Array.from(
    new Map([...jobs, ...savedJobs].map((j) => [j.sourceUrl, j])).values()
  );

  const handleOpenJobSalaryTrends = (job: JobListing) => {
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
    setSearching(true);
    setError('');
    setViewMode('results');
    const parsedMin = Number(minSalary);
    try {
      const res = await fetch('/api/jobs/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          location: location.trim(),
          minSalary: Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
          salaryCurrency,
          profile,
          uiLang,
        }),
      });
      const data = (await res.json()) as {
        jobs?: JobListing[];
        summaryNote?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Search failed');
      }
      onJobsFound(data.jobs || []);
      setSummaryNote(data.summaryNote || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search error');
    } finally {
      setSearching(false);
    }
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {copy.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{copy.pageSubtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
          <button
            type="button"
            onClick={() => setViewMode('results')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'results'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {uiLang === 'az' ? `Axtarış (${jobs.length})` : `Поиск (${jobs.length})`}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('saved')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'saved'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {uiLang === 'az'
              ? `Saxlanılan (${savedJobs.length})`
              : `Сохранённые (${savedJobs.length})`}
          </button>
        </div>
      </div>

      {/* Search Form with Minimum Salary Filter */}
      <form
        onSubmit={handleSearch}
        className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.queryPlaceholder}
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            className="sm:w-56 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? copy.searching : copy.searchBtn}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="min-salary-input"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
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
                className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-l-md focus:outline-none focus:border-teal-700"
              />
              <select
                value={salaryCurrency}
                onChange={(e) =>
                  setSalaryCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
                }
                aria-label="Salary currency"
                className="px-2 py-1.5 text-xs font-semibold bg-slate-50 border border-l-0 border-slate-300 rounded-r-md focus:outline-none focus:border-teal-700"
              >
                <option value="AZN">AZN</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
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
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDisclosedSalary}
              onChange={(e) => setOnlyDisclosedSalary(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>{copy.onlyDisclosedSalary}</span>
          </label>
        </div>
      </form>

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

      {/* Market Salary Insights (Azerbaijani Market Trends) */}
      <MarketSalaryInsightsCard
        uiLang={uiLang}
        defaultRole={query || profile.targetRole}
        defaultIndustry={profile.industry}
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
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

      {summaryNote && viewMode === 'results' && (
        <div className="p-4 bg-white border border-slate-200 rounded-lg text-sm text-slate-700">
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
                ? 'text-teal-800'
                : job.fitLevel === 'good'
                ? 'text-slate-700'
                : 'text-amber-700';

            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {job.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                      <span className="font-semibold text-slate-700">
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
                          <span className="font-semibold text-teal-800">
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
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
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
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isSaved ? copy.savedJob : copy.saveJob}</span>
                    </button>
                    <a
                      href={job.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap"
                    >
                      <span>{copy.openSource}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {job.scamWarning && (
                  <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold">
                        {copy.scamWarningTitle}:{' '}
                      </strong>
                      <span>{job.scamWarning}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-1">
                      {copy.whyFits}
                    </div>
                    <p className="text-slate-800 text-sm leading-relaxed">
                      {job.whyItFits}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-1">
                      {copy.missingGaps}
                    </div>
                    {job.missingGaps.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
                        {job.missingGaps.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">—</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onTailorCvForJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{copy.tailorCv}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDraftEmailForJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{copy.draftEmail}</span>
                  </button>
                  {onPrepInterviewForJob && (
                    <button
                      type="button"
                      onClick={() => onPrepInterviewForJob(job)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap"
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
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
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
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white border border-teal-300 rounded-md hover:bg-teal-50 transition-colors whitespace-nowrap"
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
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-teal-800 border-teal-300 hover:bg-teal-50'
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
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">
            {copy.statusFilter.emptyFiltered}
          </p>
          <button
            type="button"
            onClick={() => setSavedStatusFilter('all')}
            className="px-4 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100"
          >
            {copy.statusFilter.showAllBtn}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            {copy.emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}
    </div>
  );
};
