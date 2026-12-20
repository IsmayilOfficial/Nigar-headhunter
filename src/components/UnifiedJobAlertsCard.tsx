import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Mail,
  Radar,
  RefreshCw,
  Send,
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
import { apiJson } from '../lib/apiClient.ts';

interface UnifiedJobAlertsCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  jobAlerts: JobAlertSettings;
  savedJobs: JobListing[];
  currentSearchQuery: string;
  currentSearchLocation: string;
  currentSearchMinSalary?: number;
  currentSearchCurrency: 'AZN' | 'USD';
  isSignedIn: boolean;
  gmailToken: string | null;
  gmailEmail: string | null;
  notificationPermission: DesktopNotificationPermission;
  monitorChecking: boolean;
  monitorStatusMessage: string;
  monitorStatusKind: 'success' | 'info' | 'error';
  onGoogleSignIn: () => void;
  onRequestNotificationPermission: () => Promise<void> | void;
  onUpdateJobAlerts: (next: JobAlertSettings) => void;
  onCheckDesktopNow: () => Promise<void> | void;
  onToggleSaveJob: (job: JobListing) => void;
  onJobsDiscovered?: (jobs: JobListing[]) => void;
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

export const UnifiedJobAlertsCard: React.FC<UnifiedJobAlertsCardProps> = ({
  uiLang,
  profile,
  jobAlerts,
  savedJobs,
  currentSearchQuery,
  currentSearchLocation,
  currentSearchMinSalary,
  currentSearchCurrency,
  isSignedIn,
  gmailToken,
  gmailEmail,
  notificationPermission,
  monitorChecking,
  monitorStatusMessage,
  monitorStatusKind,
  onGoogleSignIn,
  onRequestNotificationPermission,
  onUpdateJobAlerts,
  onCheckDesktopNow,
  onToggleSaveJob,
  onJobsDiscovered,
}) => {
  const unifiedCopy = UI_COPY[uiLang].jobs.unifiedAlerts;
  const monitorCopy = UI_COPY[uiLang].jobs.jobMatchMonitor;
  const emailCopy = UI_COPY[uiLang].jobs.emailAlerts;
  const fitLabels = UI_COPY[uiLang].jobs.fitLabels;

  const [emailChecking, setEmailChecking] = useState(false);
  const [emailStatusMessage, setEmailStatusMessage] = useState('');
  const [emailStatusKind, setEmailStatusKind] = useState<
    'success' | 'info' | 'error'
  >('info');
  const lastAutoFilledEmailRef = useRef<string>('');

  useEffect(() => {
    const defaultEmail = (gmailEmail || profile.email || '').trim();
    if (
      defaultEmail &&
      !jobAlerts.email &&
      lastAutoFilledEmailRef.current !== defaultEmail
    ) {
      lastAutoFilledEmailRef.current = defaultEmail;
      onUpdateJobAlerts({ ...jobAlerts, email: defaultEmail });
    }
  }, [gmailEmail, profile.email, jobAlerts, onUpdateJobAlerts]);

  const isDesktopEnabled = Boolean(jobAlerts.desktopMonitorEnabled);
  const isEmailEnabled = Boolean(jobAlerts.enabled);
  const pollInterval = jobAlerts.pollIntervalMinutes || 30;
  const onlyStrongOrGood = jobAlerts.onlyStrongOrGoodFit !== false;

  const effectiveRole = (jobAlerts.targetRole || profile.targetRole || '').trim();
  const effectiveLocation = (
    jobAlerts.location ||
    profile.location ||
    'Bakı, Azərbaycan'
  ).trim();
  const effectiveEmail = (
    jobAlerts.email ||
    gmailEmail ||
    profile.email ||
    ''
  ).trim();
  const recentMatches = jobAlerts.recentMatchedJobs || [];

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
      email: gmailEmail || profile.email || jobAlerts.email,
    });
  };

  const handleToggleDesktopMonitor = async () => {
    const nextEnabled = !isDesktopEnabled;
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

  const handleToggleEmailAlerts = () => {
    const nextEnabled = !isEmailEnabled;
    setEmailStatusMessage('');
    onUpdateJobAlerts({
      ...jobAlerts,
      enabled: nextEnabled,
      targetRole: jobAlerts.targetRole || profile.targetRole || '',
      location: jobAlerts.location || profile.location || 'Bakı, Azərbaycan',
      email: effectiveEmail,
    });
  };

  const handleClearRecent = () => {
    onUpdateJobAlerts({
      ...jobAlerts,
      recentMatchedJobs: [],
    });
  };

  const handleCheckAndSendEmail = async () => {
    if (emailChecking || !effectiveRole) return;
    setEmailChecking(true);
    setEmailStatusMessage('');
    try {
      const data = await apiJson<{
        checkedAt?: string;
        totalMatched?: number;
        newJobs?: JobListing[];
        allMatchedJobs?: JobListing[];
        emailSent?: boolean;
        needsGmailAuth?: boolean;
        emailError?: string;
        error?: string;
      }>('/api/jobs/check-alerts', {
        method: 'POST',
        uiLang,
        googleAccessToken: gmailToken,
        body: {
          targetRole: effectiveRole,
          location: effectiveLocation,
          minSalary: jobAlerts.minSalary,
          salaryCurrency: jobAlerts.salaryCurrency,
          recipientEmail: effectiveEmail,
          notifiedUrls: jobAlerts.notifiedUrls,
          sendEmail: Boolean(gmailToken && effectiveEmail),
          profile,
          uiLang,
        },
      });

      const newJobs = data.newJobs || [];
      const newUrls = newJobs.map((j) => j.sourceUrl);
      const mergedUrls = Array.from(
        new Set([
          ...(jobAlerts.notifiedUrls || []),
          ...(data.emailSent ? newUrls : []),
        ])
      ).slice(-100);

      onUpdateJobAlerts({
        ...jobAlerts,
        lastCheckedAt: data.checkedAt || new Date().toISOString(),
        lastSentAt: data.emailSent
          ? data.checkedAt || new Date().toISOString()
          : jobAlerts.lastSentAt,
        lastNewCount: newJobs.length,
        notifiedUrls: mergedUrls,
      });

      if (
        data.allMatchedJobs &&
        data.allMatchedJobs.length > 0 &&
        onJobsDiscovered
      ) {
        onJobsDiscovered(data.allMatchedJobs);
      }

      if (data.emailError) {
        setEmailStatusKind('error');
        setEmailStatusMessage(data.emailError);
      } else if (data.emailSent) {
        setEmailStatusKind('success');
        setEmailStatusMessage(`${newJobs.length} ${emailCopy.sentSuccess}`);
      } else if (newJobs.length > 0 && data.needsGmailAuth) {
        setEmailStatusKind('info');
        setEmailStatusMessage(`${newJobs.length} ${emailCopy.foundNeedsGmail}`);
      } else {
        setEmailStatusKind('info');
        setEmailStatusMessage(emailCopy.noNewMatches);
      }
    } catch (err) {
      setEmailStatusKind('error');
      setEmailStatusMessage(
        err instanceof Error ? err.message : 'Alert check failed'
      );
    } finally {
      setEmailChecking(false);
    }
  };

  const permissionLabel =
    notificationPermission === 'granted'
      ? monitorCopy.permGranted
      : notificationPermission === 'denied'
      ? monitorCopy.permDenied
      : notificationPermission === 'unsupported'
      ? monitorCopy.permUnsupported
      : monitorCopy.permDefault;

  const permissionColor =
    notificationPermission === 'granted'
      ? 'text-teal-800 dark:text-teal-300'
      : notificationPermission === 'denied'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-600 dark:text-slate-400';

  const anyEnabled = isDesktopEnabled || isEmailEnabled;

  return (
    <section
      id="job-match-monitor-section"
      aria-labelledby="unified-job-alerts-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800"
    >
      {/* Shared Header + Single Saved Criteria Strip */}
      <div className="p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-md shrink-0 mt-0.5 ${
              anyEnabled
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="unified-job-alerts-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {unifiedCopy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {unifiedCopy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-slate-500 dark:text-slate-400">
              {monitorCopy.savedCriteriaLabel}:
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

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {currentSearchQuery.trim() && (
              <button
                type="button"
                onClick={handleSyncFromSearch}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{monitorCopy.syncFromSearchBtn}</span>
              </button>
            )}
            {(profile.targetRole || profile.location) && (
              <button
                type="button"
                onClick={handleSyncFromProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap shrink-0"
              >
                <span>{monitorCopy.syncFromProfileBtn}</span>
              </button>
            )}
          </div>
        </div>

        {!effectiveRole && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
            {monitorCopy.missingCriteriaNotice}
          </div>
        )}
      </div>

      {/* Section 1: Desktop Monitor */}
      <div className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Radar
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isDesktopEnabled
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {unifiedCopy.desktopSectionTitle}
                </h3>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span
                  data-testid="job-monitor-status-text"
                  className={`text-xs font-semibold ${
                    isDesktopEnabled
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isDesktopEnabled
                    ? monitorCopy.enabledStatus
                    : monitorCopy.disabledStatus}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {monitorCopy.subtitle}
              </p>
            </div>
          </div>

          <button
            id="job-monitor-toggle"
            type="button"
            role="switch"
            aria-checked={isDesktopEnabled}
            aria-label={monitorCopy.toggleLabel}
            onClick={() => void handleToggleDesktopMonitor()}
            className="inline-flex items-center gap-2.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isDesktopEnabled ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  isDesktopEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {monitorCopy.toggleLabel}
            </span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {monitorCopy.intervalLabel}:
              </span>
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
                role="group"
                aria-label={monitorCopy.intervalLabel}
              >
                {([15, 30, 60] as const).map((mins) => {
                  const active = pollInterval === mins;
                  const label =
                    mins === 15
                      ? monitorCopy.interval15
                      : mins === 30
                      ? monitorCopy.interval30
                      : monitorCopy.interval60;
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
              <span>{monitorCopy.onlyRelevantLabel}</span>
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
                <span>{monitorCopy.enableNotifBtn}</span>
              </button>
            )}

            <button
              id="job-monitor-check-now-btn"
              type="button"
              disabled={monitorChecking || !effectiveRole}
              onClick={() => void onCheckDesktopNow()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${monitorChecking ? 'animate-spin' : ''}`}
              />
              <span>
                {monitorChecking
                  ? monitorCopy.checkingBtn
                  : monitorCopy.checkNowBtn}
              </span>
            </button>
          </div>
        </div>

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
              {monitorCopy.lastCheckedLabel}:{' '}
              {new Date(jobAlerts.lastCheckedAt).toLocaleString()}
            </span>
          )}
        </div>

        {!isSignedIn && isDesktopEnabled && (
          <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300">
            {monitorCopy.signInHint}
          </div>
        )}

        {monitorStatusMessage && (
          <div
            data-testid="job-monitor-feedback"
            className={`flex items-start gap-2 p-3 rounded-md border text-xs ${
              monitorStatusKind === 'error'
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                : monitorStatusKind === 'success'
                ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            {monitorStatusKind === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            )}
            <span>{monitorStatusMessage}</span>
          </div>
        )}

        {recentMatches.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {monitorCopy.recentMatchesTitle} ({recentMatches.length})
              </span>
              <button
                type="button"
                onClick={handleClearRecent}
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>{monitorCopy.clearRecentBtn}</span>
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
                        <span>
                          {isSaved ? monitorCopy.savedBtn : monitorCopy.saveBtn}
                        </span>
                      </button>

                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                        >
                          <span>{monitorCopy.openBtn}</span>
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

      {/* Section 2: Email Alerts (Gmail) */}
      <div className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Mail
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isEmailEnabled
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {unifiedCopy.emailSectionTitle}
                </h3>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isEmailEnabled
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEmailEnabled
                    ? emailCopy.enabledStatus
                    : emailCopy.disabledStatus}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {emailCopy.subtitle}
              </p>
            </div>
          </div>

          <button
            id="email-alerts-toggle"
            type="button"
            role="switch"
            aria-checked={isEmailEnabled}
            aria-label={emailCopy.toggleLabel}
            onClick={handleToggleEmailAlerts}
            className="inline-flex items-center gap-2.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isEmailEnabled ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  isEmailEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {emailCopy.toggleLabel}
            </span>
          </button>
        </div>

        {isEmailEnabled && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
              <input
                type="email"
                value={jobAlerts.email}
                onChange={(e) =>
                  onUpdateJobAlerts({ ...jobAlerts, email: e.target.value })
                }
                placeholder={emailCopy.emailPlaceholder}
                className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start lg:self-auto">
                {(['instant', 'daily'] as const).map((freq) => {
                  const active = jobAlerts.frequency === freq;
                  return (
                    <button
                      key={freq}
                      type="button"
                      onClick={() =>
                        onUpdateJobAlerts({ ...jobAlerts, frequency: freq })
                      }
                      className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {freq === 'instant' ? emailCopy.instant : emailCopy.daily}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={emailChecking || !effectiveRole}
                onClick={() => void handleCheckAndSendEmail()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {emailChecking
                    ? emailCopy.checkingBtn
                    : emailCopy.checkNowBtn}
                </span>
              </button>
            </div>

            {!gmailToken && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300">
                <span>{emailCopy.connectGmailPrompt}</span>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  {emailCopy.connectGmailBtn}
                </button>
              </div>
            )}

            {emailStatusMessage && (
              <div
                className={`flex items-start gap-2 p-3 rounded-md border text-xs ${
                  emailStatusKind === 'error'
                    ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                    : emailStatusKind === 'success'
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {emailStatusKind === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                )}
                <span>{emailStatusMessage}</span>
              </div>
            )}

            {jobAlerts.lastSentAt && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {emailCopy.lastSentLabel}:{' '}
                {new Date(jobAlerts.lastSentAt).toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
