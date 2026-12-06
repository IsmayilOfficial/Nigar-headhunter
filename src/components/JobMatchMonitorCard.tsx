import React from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Radar,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobAlertSettings,
  JobListing,
  UiLanguage,
} from '../types.ts';
import type { DesktopNotificationPermission } from '../lib/followUpNotifications.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface JobMatchMonitorCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  jobAlerts: JobAlertSettings;
  savedJobs: JobListing[];
  currentSearchQuery: string;
  currentSearchLocation: string;
  currentSearchMinSalary?: number;
  currentSearchCurrency: 'AZN' | 'USD';
  isSignedIn: boolean;
  notificationPermission: DesktopNotificationPermission;
  checking: boolean;
  statusMessage: string;
  statusKind: 'success' | 'info' | 'error';
  onRequestNotificationPermission: () => Promise<void> | void;
  onUpdateJobAlerts: (next: JobAlertSettings) => void;
  onCheckNow: () => Promise<void> | void;
  onToggleSaveJob: (job: JobListing) => void;
}

function safeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const JobMatchMonitorCard: React.FC<JobMatchMonitorCardProps> = ({
  uiLang,
  profile,
  jobAlerts,
  savedJobs,
  currentSearchQuery,
  currentSearchLocation,
  currentSearchMinSalary,
  currentSearchCurrency,
  isSignedIn,
  notificationPermission,
  checking,
  statusMessage,
  statusKind,
  onRequestNotificationPermission,
  onUpdateJobAlerts,
  onCheckNow,
  onToggleSaveJob,
}) => {
  const copy = UI_COPY[uiLang].jobs.jobMatchMonitor;
  const fitLabels = UI_COPY[uiLang].jobs.fitLabels;

  const isEnabled = Boolean(jobAlerts.desktopMonitorEnabled);
  const pollInterval = jobAlerts.pollIntervalMinutes || 30;
  const onlyStrongOrGood = jobAlerts.onlyStrongOrGoodFit !== false;

  const effectiveRole = (jobAlerts.targetRole || profile.targetRole || '').trim();
  const effectiveLocation = (
    jobAlerts.location ||
    profile.location ||
    'Bakı, Azərbaycan'
  ).trim();

  const recentMatches = jobAlerts.recentMatchedJobs || [];

  const handleToggleMonitor = async () => {
    const nextEnabled = !isEnabled;
    if (nextEnabled && notificationPermission === 'default') {
      await onRequestNotificationPermission();
    }
    onUpdateJobAlerts({
      ...jobAlerts,
      desktopMonitorEnabled: nextEnabled,
      pollIntervalMinutes: pollInterval,
      onlyStrongOrGoodFit: onlyStrongOrGood,
      targetRole:
        jobAlerts.targetRole ||
        currentSearchQuery.trim() ||
        profile.targetRole ||
        '',
      location:
        jobAlerts.location ||
        currentSearchLocation.trim() ||
        profile.location ||
        'Bakı, Azərbaycan',
      minSalary:
        jobAlerts.minSalary !== undefined
          ? jobAlerts.minSalary
          : currentSearchMinSalary,
      salaryCurrency: jobAlerts.salaryCurrency || currentSearchCurrency,
    });
  };

  const handleSyncFromSearch = () => {
    onUpdateJobAlerts({
      ...jobAlerts,
      targetRole: currentSearchQuery.trim() || jobAlerts.targetRole,
      location:
        currentSearchLocation.trim() ||
        jobAlerts.location ||
        'Bakı, Azərbaycan',
      minSalary: currentSearchMinSalary,
      salaryCurrency: currentSearchCurrency,
    });
  };

  const handleSyncFromProfile = () => {
    onUpdateJobAlerts({
      ...jobAlerts,
      targetRole: profile.targetRole || jobAlerts.targetRole,
      location: profile.location || jobAlerts.location || 'Bakı, Azərbaycan',
    });
  };

  const handleClearRecent = () => {
    onUpdateJobAlerts({
      ...jobAlerts,
      recentMatchedJobs: [],
    });
  };

  const permissionLabel =
    notificationPermission === 'granted'
      ? copy.permGranted
      : notificationPermission === 'denied'
      ? copy.permDenied
      : notificationPermission === 'unsupported'
      ? copy.permUnsupported
      : copy.permDefault;

  const permissionColor =
    notificationPermission === 'granted'
      ? 'text-teal-800 dark:text-teal-300'
      : notificationPermission === 'denied'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-600 dark:text-slate-400';

  return (
    <section
      id="job-match-monitor-section"
      aria-labelledby="job-match-monitor-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      {/* Header + Primary Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-md shrink-0 mt-0.5 ${
              isEnabled
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Radar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="job-match-monitor-heading"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {copy.title}
              </h2>
              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-600"
              >
                ·
              </span>
              <span
                data-testid="job-monitor-status-text"
                className={`text-xs font-semibold ${
                  isEnabled
                    ? 'text-teal-800 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isEnabled ? copy.enabledStatus : copy.disabledStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <button
          id="job-monitor-toggle"
          type="button"
          role="switch"
          aria-checked={isEnabled}
          aria-label={copy.toggleLabel}
          onClick={() => void handleToggleMonitor()}
          className="inline-flex items-center gap-2.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer py-1.5"
        >
          <span
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              isEnabled ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.toggleLabel}
          </span>
        </button>
      </div>

      {/* Saved Search Criteria + Sync Actions */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">
              {copy.savedCriteriaLabel}:
            </span>
            <span
              data-testid="job-monitor-criteria-role"
              className="font-semibold text-slate-900 dark:text-slate-100"
            >
              {effectiveRole || '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span data-testid="job-monitor-criteria-location">
              {effectiveLocation}
            </span>
            {jobAlerts.minSalary ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {jobAlerts.minSalary}+ {jobAlerts.salaryCurrency}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentSearchQuery.trim() && (
              <button
                type="button"
                onClick={handleSyncFromSearch}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{copy.syncFromSearchBtn}</span>
              </button>
            )}
            {(profile.targetRole || profile.location) && (
              <button
                type="button"
                onClick={handleSyncFromProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap shrink-0"
              >
                <span>{copy.syncFromProfileBtn}</span>
              </button>
            )}
          </div>
        </div>

        {!effectiveRole && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
            {copy.missingCriteriaNotice}
          </div>
        )}

        {/* Controls Strip: Poll Interval + Desktop Permission + Check Now */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {copy.intervalLabel}:
              </span>
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
                role="group"
                aria-label={copy.intervalLabel}
              >
                {([15, 30, 60] as const).map((mins) => {
                  const active = pollInterval === mins;
                  const label =
                    mins === 15
                      ? copy.interval15
                      : mins === 30
                      ? copy.interval30
                      : copy.interval60;
                  return (
                    <button
                      key={mins}
                      id={`job-monitor-interval-${mins}`}
                      type="button"
                      onClick={() =>
                        onUpdateJobAlerts({
                          ...jobAlerts,
                          pollIntervalMinutes: mins,
                        })
                      }
                      className={`px-2.5 py-1 text-xs font-mono tabular-nums font-medium rounded transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                id="job-monitor-relevant-only"
                type="checkbox"
                checked={onlyStrongOrGood}
                onChange={(e) =>
                  onUpdateJobAlerts({
                    ...jobAlerts,
                    onlyStrongOrGoodFit: e.target.checked,
                  })
                }
                className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
              />
              <span>{copy.onlyRelevantLabel}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notificationPermission === 'default' && (
              <button
                id="enable-desktop-notif-btn"
                type="button"
                onClick={() => void onRequestNotificationPermission()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{copy.enableNotifBtn}</span>
              </button>
            )}

            <button
              id="job-monitor-check-now-btn"
              type="button"
              disabled={checking || !effectiveRole}
              onClick={() => void onCheckNow()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`}
              />
              <span>{checking ? copy.checkingBtn : copy.checkNowBtn}</span>
            </button>
          </div>
        </div>

        {/* Desktop Notification Permission + Auth Status Metadata Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className={`inline-flex items-center gap-1.5 ${permissionColor}`}>
            {notificationPermission === 'granted' ? (
              <Bell className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <BellOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span data-testid="job-monitor-permission-label">
              {permissionLabel}
            </span>
          </div>

          {jobAlerts.lastCheckedAt && (
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {copy.lastCheckedLabel}:{' '}
              {new Date(jobAlerts.lastCheckedAt).toLocaleString()}
            </span>
          )}
        </div>

        {!isSignedIn && isEnabled && (
          <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300">
            {copy.signInHint}
          </div>
        )}

        {statusMessage && (
          <div
            data-testid="job-monitor-feedback"
            className={`flex items-start gap-2 p-3 rounded-md border text-xs ${
              statusKind === 'error'
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                : statusKind === 'success'
                ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            {statusKind === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Newly Detected Relevant Job Matches List */}
        {recentMatches.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {copy.recentMatchesTitle} ({recentMatches.length})
              </span>
              <button
                type="button"
                onClick={handleClearRecent}
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>{copy.clearRecentBtn}</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
              {recentMatches.map((job) => {
                const isSaved = savedJobs.some(
                  (s) => s.sourceUrl === job.sourceUrl
                );
                const href = safeHttpUrl(job.sourceUrl);
                const fitColor =
                  job.fitLevel === 'strong'
                    ? 'text-teal-800 dark:text-teal-300'
                    : job.fitLevel === 'good'
                    ? 'text-slate-700 dark:text-slate-300'
                    : 'text-amber-700 dark:text-amber-400';

                return (
                  <div
                    key={job.sourceUrl}
                    data-testid="job-monitor-match-item"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-slate-950/40"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {job.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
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
                        <span className={`font-semibold ${fitColor}`}>
                          {fitLabels[job.fitLevel]}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSaveJob(job)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                          isSaved
                            ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className="w-3 h-3" />
                        <span>{isSaved ? copy.savedBtn : copy.saveBtn}</span>
                      </button>

                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                        >
                          <span>{copy.openBtn}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
