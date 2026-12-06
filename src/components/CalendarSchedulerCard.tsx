import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import type {
  JobListing,
  ProposedCalendarBlock,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { ApiClientError, apiJson } from '../lib/apiClient.ts';
import { CalendarConfirmModal } from './CalendarConfirmModal.tsx';

interface CalendarSchedulerCardProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  gmailToken: string | null;
  scheduledEvents: ScheduledJobEvent[];
  onGoogleSignIn: () => void;
  onAddScheduledEvents: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent: (id: string) => void;
  quickTriggerJob?: JobListing | null;
  quickTriggerVersion?: number;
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

export const CalendarSchedulerCard: React.FC<CalendarSchedulerCardProps> = ({
  uiLang,
  savedJobs,
  gmailToken,
  scheduledEvents,
  onGoogleSignIn,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
  quickTriggerJob,
  quickTriggerVersion = 0,
}) => {
  const copy = UI_COPY[uiLang].jobs.calendarScheduler;
  const [selectedJobUrls, setSelectedJobUrls] = useState<string[]>(() =>
    savedJobs.slice(0, 5).map((j) => j.sourceUrl)
  );
  const [includePrep, setIncludePrep] = useState(true);
  const [includeFollowUp, setIncludeFollowUp] = useState(true);
  const [planning, setPlanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusKind, setStatusKind] = useState<'success' | 'info' | 'error'>(
    'info'
  );
  const [proposals, setProposals] = useState<ProposedCalendarBlock[] | null>(
    null
  );
  const [eventToDelete, setEventToDelete] = useState<ScheduledJobEvent | null>(
    null
  );
  const prevSavedUrlsRef = useRef<string>('');
  const lastTriggerRef = useRef<number>(0);

  // Sync newly added saved jobs into selection cleanly
  useEffect(() => {
    const key = savedJobs.map((j) => j.sourceUrl).join('|');
    if (key !== prevSavedUrlsRef.current) {
      prevSavedUrlsRef.current = key;
      const validSet = new Set(savedJobs.map((j) => j.sourceUrl));
      setSelectedJobUrls((prev) => {
        const kept = prev.filter((u) => validSet.has(u));
        if (kept.length > 0) return kept;
        return savedJobs.slice(0, 5).map((j) => j.sourceUrl);
      });
    }
  }, [savedJobs]);

  // Clear reconnect notice when fresh token arrives
  useEffect(() => {
    if (gmailToken) {
      setNeedsReconnect(false);
    }
  }, [gmailToken]);

  const planSlotsForJobs = async (targetJobs: JobListing[]) => {
    if (planning || targetJobs.length === 0) return;
    if (!gmailToken) {
      setStatusKind('info');
      setStatusMessage(copy.connectPrompt);
      return;
    }

    setPlanning(true);
    setStatusMessage('');
    setNeedsReconnect(false);

    try {
      const data = await apiJson<{
        proposals?: ProposedCalendarBlock[];
        error?: string;
      }>('/api/calendar/plan', {
        method: 'POST',
        uiLang,
        googleAccessToken: gmailToken,
        body: {
          savedJobs: targetJobs,
          includePrep,
          includeFollowUp,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
          uiLang,
        },
      });

      if (!data.proposals || data.proposals.length === 0) {
        setStatusKind('info');
        setStatusMessage(copy.noSavedJobs);
        return;
      }

      setProposals(data.proposals);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsReconnect(true);
      }
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Calendar planning failed'
      );
    } finally {
      setPlanning(false);
    }
  };

  // Handle quick-schedule action triggered directly from a job card
  useEffect(() => {
    if (
      quickTriggerJob &&
      quickTriggerVersion > 0 &&
      quickTriggerVersion !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = quickTriggerVersion;
      setSelectedJobUrls([quickTriggerJob.sourceUrl]);
      void planSlotsForJobs([quickTriggerJob]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickTriggerJob, quickTriggerVersion]);

  const handleToggleJobUrl = (url: string) => {
    setSelectedJobUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleConfirmSchedule = async (
    selectedBlocks: ProposedCalendarBlock[]
  ) => {
    if (!gmailToken || selectedBlocks.length === 0 || submitting) return;
    setSubmitting(true);
    setStatusMessage('');

    try {
      const data = await apiJson<{
        createdEvents?: ScheduledJobEvent[];
        error?: string;
      }>('/api/calendar/schedule', {
        method: 'POST',
        uiLang,
        googleAccessToken: gmailToken,
        body: {
          blocks: selectedBlocks,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          confirmed: true,
        },
      });

      const created = data.createdEvents || [];
      onAddScheduledEvents(created);
      setProposals(null);
      setStatusKind('success');
      setStatusMessage(`${created.length} ${copy.createdSuccessNotice}`);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsReconnect(true);
      }
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to create events'
      );
      setProposals(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (ev: ScheduledJobEvent) => {
    if (!gmailToken || submitting) return;
    setSubmitting(true);
    setStatusMessage('');

    try {
      const data = await apiJson<{
        deleted?: boolean;
        error?: string;
      }>(`/api/calendar/events/${encodeURIComponent(ev.calendarEventId)}`, {
        method: 'DELETE',
        uiLang,
        googleAccessToken: gmailToken,
        body: { confirmed: true },
      });

      if (!data.deleted) {
        throw new Error(data.error || 'Failed to delete Calendar event');
      }

      onRemoveScheduledEvent(ev.id);
      setEventToDelete(null);
      setStatusKind('success');
      setStatusMessage(copy.deletedSuccessNotice);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsReconnect(true);
      }
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to delete event'
      );
      setEventToDelete(null);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedSavedJobs = savedJobs.filter((j) =>
    selectedJobUrls.includes(j.sourceUrl)
  );

  return (
    <section
      id="calendar-scheduler-section"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {savedJobs.length} {copy.savedJobsCountLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        {!gmailToken || needsReconnect ? (
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-950 border border-teal-300 dark:border-teal-700 rounded-md hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap shrink-0 self-start"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>{needsReconnect ? copy.reconnectBtn : copy.connectBtn}</span>
          </button>
        ) : null}
      </div>

      {!gmailToken && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-700 dark:text-slate-300">
          <span>{copy.connectPrompt}</span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-950 border border-teal-300 dark:border-teal-700 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.connectBtn}
          </button>
        </div>
      )}

      {savedJobs.length === 0 ? (
        <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-600 dark:text-slate-400">
          {copy.noSavedJobs}
        </div>
      ) : (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap gap-2">
            {savedJobs.map((job) => {
              const checked = selectedJobUrls.includes(job.sourceUrl);
              return (
                <label
                  key={job.sourceUrl}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-300 dark:border-teal-700 text-slate-900 dark:text-slate-100 font-medium'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleJobUrl(job.sourceUrl)}
                    className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
                  />
                  <span className="truncate max-w-[240px]">
                    {job.title} — {job.company}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePrep}
                  onChange={(e) => setIncludePrep(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
                />
                <span>{copy.includePrepLabel}</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFollowUp}
                  onChange={(e) => setIncludeFollowUp(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
                />
                <span>{copy.includeFollowUpLabel}</span>
              </label>
            </div>

            <button
              type="button"
              disabled={
                planning ||
                !gmailToken ||
                selectedSavedJobs.length === 0 ||
                (!includePrep && !includeFollowUp)
              }
              onClick={() => void planSlotsForJobs(selectedSavedJobs)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{planning ? copy.findingSlotsBtn : copy.findSlotsBtn}</span>
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          className={`flex items-start justify-between gap-2 p-3 rounded-md border text-xs ${
            statusKind === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
              : statusKind === 'success'
              ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
              : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {statusKind === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            )}
            <span>{statusMessage}</span>
          </div>
          {needsReconnect && (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="text-xs font-semibold underline shrink-0"
            >
              {copy.reconnectBtn}
            </button>
          )}
        </div>
      )}

      {scheduledEvents.length > 0 && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.scheduledTitle} ({scheduledEvents.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {scheduledEvents.map((ev) => (
              <div
                key={ev.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {ev.summary}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        ev.kind === 'interview_prep'
                          ? 'text-teal-800 dark:text-teal-300 font-medium'
                          : 'text-slate-700 dark:text-slate-300 font-medium'
                      }
                    >
                      {ev.kind === 'interview_prep'
                        ? copy.prepKind
                        : copy.followUpKind}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(ev.startIso).toLocaleString([], {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isSafeHttpUrl(ev.htmlLink) && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                    >
                      <span>{copy.openCalendarLink}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={!gmailToken}
                    onClick={() => setEventToDelete(ev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded disabled:opacity-40 whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{copy.removeBtn}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <CalendarConfirmModal
        uiLang={uiLang}
        proposals={proposals}
        eventToDelete={eventToDelete}
        submitting={submitting}
        onCancel={() => {
          setProposals(null);
          setEventToDelete(null);
        }}
        onConfirmSchedule={handleConfirmSchedule}
        onConfirmDelete={handleConfirmDelete}
      />
    </section>
  );
};
