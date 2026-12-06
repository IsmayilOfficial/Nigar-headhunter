import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  InterviewEmployerType,
  InterviewPrepKit,
  ProposedCalendarBlock,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { ApiClientError, apiJson } from '../lib/apiClient.ts';
import { CalendarConfirmModal } from './CalendarConfirmModal.tsx';

interface SuggestedMockSlot {
  id: string;
  startIso: string;
  endIso: string;
  durationMinutes: number;
}

interface BusyIntervalIso {
  startIso: string;
  endIso: string;
}

interface MockInterviewCalendarCardProps {
  uiLang: UiLanguage;
  role: string;
  industry: string;
  employerType: InterviewEmployerType;
  interviewPrep: InterviewPrepKit | null | undefined;
  gmailToken: string | null;
  scheduledEvents: ScheduledJobEvent[];
  onGoogleSignIn: () => void;
  onAddScheduledEvents: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent: (id: string) => void;
}

const DURATION_OPTIONS = [30, 45, 60, 90] as const;

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getDefaultLocalSlot(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  // Advance off weekends cleanly
  if (d.getDay() === 6) d.setDate(d.getDate() + 2);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function isoToLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const MockInterviewCalendarCard: React.FC<
  MockInterviewCalendarCardProps
> = ({
  uiLang,
  role,
  industry,
  employerType,
  interviewPrep,
  gmailToken,
  scheduledEvents,
  onGoogleSignIn,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
}) => {
  const copy = UI_COPY[uiLang].interview.mockCalendar;
  const employerLabel = UI_COPY[uiLang].interview.employerTypes[employerType];

  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [slotLocalValue, setSlotLocalValue] = useState<string>(() =>
    getDefaultLocalSlot()
  );
  const [focusNotes, setFocusNotes] = useState<string>('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsChecked, setSlotsChecked] = useState(false);
  const [suggestedSlots, setSuggestedSlots] = useState<SuggestedMockSlot[]>([]);
  const [busyIntervals, setBusyIntervals] = useState<BusyIntervalIso[]>([]);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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

  useEffect(() => {
    if (gmailToken) {
      setNeedsReconnect(false);
    }
  }, [gmailToken]);

  const mockEvents = useMemo(
    () => scheduledEvents.filter((ev) => ev.kind === 'mock_interview'),
    [scheduledEvents]
  );

  const selectedWindow = useMemo(() => {
    const startMs = Date.parse(slotLocalValue);
    if (!Number.isFinite(startMs)) return null;
    const endMs = startMs + durationMinutes * 60_000;
    return {
      startMs,
      endMs,
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
    };
  }, [slotLocalValue, durationMinutes]);

  const hasConflictWithCalendar = useMemo(() => {
    if (!slotsChecked || !selectedWindow || busyIntervals.length === 0) {
      return false;
    }
    return busyIntervals.some((iv) => {
      const bStart = Date.parse(iv.startIso);
      const bEnd = Date.parse(iv.endIso);
      if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) return false;
      return selectedWindow.startMs < bEnd && selectedWindow.endMs > bStart;
    });
  }, [slotsChecked, selectedWindow, busyIntervals]);

  const handleFindOpenSlots = async () => {
    if (loadingSlots) return;
    if (!gmailToken) {
      setStatusKind('info');
      setStatusMessage(copy.connectPrompt);
      return;
    }

    setLoadingSlots(true);
    setStatusMessage('');
    setNeedsReconnect(false);

    try {
      const data = await apiJson<{
        suggestedSlots?: SuggestedMockSlot[];
        busyIntervals?: BusyIntervalIso[];
        error?: string;
      }>('/api/calendar/mock-slots', {
        method: 'POST',
        uiLang,
        googleAccessToken: gmailToken,
        body: {
          durationMinutes,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
        },
      });

      const slots = data.suggestedSlots || [];
      setSuggestedSlots(slots);
      setBusyIntervals(data.busyIntervals || []);
      setSlotsChecked(true);

      if (slots.length > 0) {
        setSlotLocalValue(isoToLocalInputValue(slots[0].startIso));
      } else {
        setStatusKind('info');
        setStatusMessage(copy.emptySlotsNotice);
      }
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsReconnect(true);
      }
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Calendar lookup failed'
      );
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleOpenConfirmModal = () => {
    if (!selectedWindow) return;
    if (!gmailToken) {
      setStatusKind('info');
      setStatusMessage(copy.connectPrompt);
      return;
    }

    const cleanRole =
      role.trim() ||
      interviewPrep?.role ||
      (uiLang === 'ru' ? 'Целевая позиция' : 'Hədəf vəzifə');
    const cleanIndustry = industry.trim() || interviewPrep?.industry || '';

    const summary =
      uiLang === 'ru'
        ? `Пробное интервью (Mock): ${cleanRole}`
        : `Sınaq Müsahibə (Mock): ${cleanRole}`;

    const sampleQuestions = (interviewPrep?.questions || [])
      .slice(0, 3)
      .map((q, idx) => `${idx + 1}. ${q.question}`);

    const lines: string[] =
      uiLang === 'ru'
        ? [
            'Тренировочная сессия интервью (NIGAR Career Platform)',
            `Должность: ${cleanRole}`,
            cleanIndustry ? `Отрасль: ${cleanIndustry}` : '',
            `Формат работодателя: ${employerLabel}`,
            focusNotes.trim() ? `\nЗаметки и фокус:\n${focusNotes.trim()}` : '',
            sampleQuestions.length > 0
              ? `\nВопросы для прогона (STAR):\n${sampleQuestions.join('\n')}`
              : '',
          ]
        : [
            'Sınaq müsahibə məşq sessiyası (NIGAR Career Platform)',
            `Vəzifə: ${cleanRole}`,
            cleanIndustry ? `Sahə: ${cleanIndustry}` : '',
            `İşəgötürən tipi: ${employerLabel}`,
            focusNotes.trim() ? `\nMəşq qeydləri:\n${focusNotes.trim()}` : '',
            sampleQuestions.length > 0
              ? `\nMəşq ediləcək suallar (STAR):\n${sampleQuestions.join('\n')}`
              : '',
          ];

    const proposal: ProposedCalendarBlock = {
      tempId: `mock_${Date.now()}`,
      jobUrl: '',
      jobTitle: cleanRole,
      company: cleanIndustry || employerLabel,
      location: 'Mock Interview Practice',
      kind: 'mock_interview',
      summary,
      description: lines.filter(Boolean).join('\n'),
      startIso: selectedWindow.startIso,
      endIso: selectedWindow.endIso,
      durationMinutes,
      selected: true,
    };

    setProposals([proposal]);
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
      setStatusMessage(copy.createdNotice);

      // Refresh suggested slots cleanly if they were open
      if (slotsChecked) {
        setSuggestedSlots((prev) =>
          prev.filter(
            (s) => !created.some((ev) => ev.startIso === s.startIso)
          )
        );
      }
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsReconnect(true);
      }
      setStatusKind('error');
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to create event'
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
      setStatusMessage(copy.deletedNotice);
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

  return (
    <section
      id="mock-interview-calendar-section"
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
              {mockEvents.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span className="text-xs font-mono tabular-nums text-teal-800 dark:text-teal-300 font-semibold">
                    {mockEvents.length}
                  </span>
                </>
              )}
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

      {/* Time slot & duration picker */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {copy.durationLabel}
            </span>
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md h-[38px]">
              {DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(mins)}
                  className={`flex-1 py-1 text-xs font-mono tabular-nums font-semibold rounded transition-colors whitespace-nowrap ${
                    durationMinutes === mins
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {mins} {copy.durationUnit}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor="mock-interview-datetime"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.customSlotLabel}
            </label>
            <input
              id="mock-interview-datetime"
              type="datetime-local"
              value={slotLocalValue}
              onChange={(e) => setSlotLocalValue(e.target.value)}
              className="w-full h-[38px] px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="button"
              disabled={!gmailToken || loadingSlots}
              onClick={() => void handleFindOpenSlots()}
              className="w-full h-[38px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>
                {loadingSlots ? copy.loadingSlotsBtn : copy.findOpenSlotsBtn}
              </span>
            </button>
          </div>
        </div>

        {/* Availability status against Google Calendar when checked */}
        {slotsChecked && selectedWindow && (
          <div
            className={`text-xs flex items-center gap-2 px-3 py-2 rounded-md ${
              hasConflictWithCalendar
                ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                : 'bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
            }`}
          >
            {hasConflictWithCalendar ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
            )}
            <span>
              {hasConflictWithCalendar
                ? copy.conflictWarning
                : copy.slotFreeNotice}
            </span>
          </div>
        )}

        {/* Suggested open slots returned from Google Calendar */}
        {suggestedSlots.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {copy.suggestedSlotsLabel}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {copy.pickSlotHint}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {suggestedSlots.map((slot) => {
                const startDate = new Date(slot.startIso);
                const endDate = new Date(slot.endIso);
                const isSelected =
                  selectedWindow &&
                  Math.abs(selectedWindow.startMs - startDate.getTime()) < 60_000;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(slot.durationMinutes);
                      setSlotLocalValue(isoToLocalInputValue(slot.startIso));
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-left transition-colors ${
                      isSelected
                        ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 dark:border-teal-600 text-slate-900 dark:text-slate-100 font-semibold'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-400 dark:hover:border-teal-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="text-xs font-mono tabular-nums truncate">
                        {startDate.toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        ·{' '}
                        {startDate.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        –
                        {endDate.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Focus notes + primary Schedule CTA */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="mock-interview-notes"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.focusNotesLabel}
            </label>
            <input
              id="mock-interview-notes"
              type="text"
              value={focusNotes}
              onChange={(e) => setFocusNotes(e.target.value)}
              placeholder={copy.focusNotesPlaceholder}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <button
            type="button"
            disabled={!gmailToken || !selectedWindow || submitting}
            onClick={handleOpenConfirmModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-end"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>{copy.scheduleBtn}</span>
          </button>
        </div>
      </div>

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

      {/* Synced Mock Interview Events */}
      {mockEvents.length > 0 && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.scheduledTitle} ({mockEvents.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {mockEvents.map((ev) => (
              <div
                key={ev.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {ev.summary}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {new Date(ev.startIso).toLocaleString([], {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      –{' '}
                      {new Date(ev.endIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {ev.company && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{ev.company}</span>
                      </>
                    )}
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
