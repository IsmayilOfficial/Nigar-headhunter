import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BellOff,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobAlertSettings,
  JobListing,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';

interface JobAlertsCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  jobAlerts: JobAlertSettings;
  gmailToken: string | null;
  gmailEmail: string | null;
  onGoogleSignIn: () => void;
  onUpdateJobAlerts: (next: JobAlertSettings) => void;
  onJobsDiscovered?: (jobs: JobListing[]) => void;
}

export const JobAlertsCard: React.FC<JobAlertsCardProps> = ({
  uiLang,
  profile,
  jobAlerts,
  gmailToken,
  gmailEmail,
  onGoogleSignIn,
  onUpdateJobAlerts,
  onJobsDiscovered,
}) => {
  const copy = UI_COPY[uiLang].jobs.emailAlerts;
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusKind, setStatusKind] = useState<'success' | 'info' | 'error'>(
    'info'
  );
  const lastAutoFilledEmailRef = useRef<string>('');

  // Auto-fill recipient email once when Gmail connects or profile email first appears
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

  const handleToggle = () => {
    const nextEnabled = !jobAlerts.enabled;
    setStatusMessage('');
    onUpdateJobAlerts({
      ...jobAlerts,
      enabled: nextEnabled,
      targetRole: jobAlerts.targetRole || profile.targetRole || '',
      location: jobAlerts.location || profile.location || 'Bakı, Azərbaycan',
      email: effectiveEmail,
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

  const handleCheckAndSend = async () => {
    if (checking || !effectiveRole) return;
    setChecking(true);
    setStatusMessage('');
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
        new Set([...(jobAlerts.notifiedUrls || []), ...(data.emailSent ? newUrls : [])])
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

      if (data.allMatchedJobs && data.allMatchedJobs.length > 0 && onJobsDiscovered) {
        onJobsDiscovered(data.allMatchedJobs);
      }

      if (data.emailError) {
        setStatusKind('error');
        setStatusMessage(data.emailError);
      } else if (data.emailSent) {
        setStatusKind('success');
        setStatusMessage(`${newJobs.length} ${copy.sentSuccess}`);
      } else if (newJobs.length > 0 && data.needsGmailAuth) {
        setStatusKind('info');
        setStatusMessage(`${newJobs.length} ${copy.foundNeedsGmail}`);
      } else {
        setStatusKind('info');
        setStatusMessage(copy.noNewMatches);
      }
    } catch (err) {
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Alert check failed'
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-md shrink-0 mt-0.5 ${
              jobAlerts.enabled
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {jobAlerts.enabled ? (
              <Bell className="w-4 h-4" />
            ) : (
              <BellOff className="w-4 h-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  jobAlerts.enabled
                    ? 'text-teal-800 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {jobAlerts.enabled ? copy.enabledStatus : copy.disabledStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={jobAlerts.enabled}
          aria-label={copy.toggleLabel}
          onClick={handleToggle}
          className="inline-flex items-center gap-2.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer py-1.5"
        >
          <span
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              jobAlerts.enabled ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                jobAlerts.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.toggleLabel}
          </span>
        </button>
      </div>

      {jobAlerts.enabled && (
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {effectiveRole || '—'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{effectiveLocation}</span>
              {jobAlerts.minSalary ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {jobAlerts.minSalary}+ {jobAlerts.salaryCurrency}
                  </span>
                </>
              ) : null}
            </div>

            {(profile.targetRole || profile.location) && (
              <button
                type="button"
                onClick={handleSyncFromProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{copy.syncProfile}</span>
              </button>
            )}
          </div>

          {!effectiveRole && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
              {copy.missingRoleNotice}
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <input
              type="email"
              value={jobAlerts.email}
              onChange={(e) =>
                onUpdateJobAlerts({ ...jobAlerts, email: e.target.value })
              }
              placeholder={copy.emailPlaceholder}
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
                    {freq === 'instant' ? copy.instant : copy.daily}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={checking || !effectiveRole}
              onClick={() => void handleCheckAndSend()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{checking ? copy.checkingBtn : copy.checkNowBtn}</span>
            </button>
          </div>

          {!gmailToken && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300">
              <span>{copy.connectGmailPrompt}</span>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {copy.connectGmailBtn}
              </button>
            </div>
          )}

          {statusMessage && (
            <div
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

          {(jobAlerts.lastCheckedAt || jobAlerts.lastSentAt) && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {jobAlerts.lastCheckedAt && (
                <span>
                  {copy.lastCheckedLabel}:{' '}
                  {new Date(jobAlerts.lastCheckedAt).toLocaleString()}
                </span>
              )}
              {jobAlerts.lastSentAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {copy.lastSentLabel}:{' '}
                    {new Date(jobAlerts.lastSentAt).toLocaleString()}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
