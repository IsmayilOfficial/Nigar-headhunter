import React, { useEffect, useState } from 'react';
import { CalendarCheck, ShieldAlert, Trash2, X } from 'lucide-react';
import type {
  ProposedCalendarBlock,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface CalendarConfirmModalProps {
  uiLang: UiLanguage;
  proposals: ProposedCalendarBlock[] | null;
  eventToDelete: ScheduledJobEvent | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirmSchedule: (selectedBlocks: ProposedCalendarBlock[]) => void;
  onConfirmDelete: (event: ScheduledJobEvent) => void;
}

function isoToLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function localInputValueToIso(localVal: string): string | null {
  if (!localVal) return null;
  const parsed = new Date(localVal);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export const CalendarConfirmModal: React.FC<CalendarConfirmModalProps> = ({
  uiLang,
  proposals,
  eventToDelete,
  submitting,
  onCancel,
  onConfirmSchedule,
  onConfirmDelete,
}) => {
  const copy = UI_COPY[uiLang].jobs.calendarScheduler;
  const [draftBlocks, setDraftBlocks] = useState<ProposedCalendarBlock[]>([]);

  useEffect(() => {
    if (proposals) {
      setDraftBlocks(proposals.map((p) => ({ ...p })));
    } else {
      setDraftBlocks([]);
    }
  }, [proposals]);

  if (!proposals && !eventToDelete) return null;

  if (eventToDelete) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-calendar-delete-title"
      >
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3
              id="confirm-calendar-delete-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.confirmDeleteTitle}
            </h3>
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md"
              aria-label={copy.cancelBtn}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {eventToDelete.summary}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {new Date(eventToDelete.startIso).toLocaleString()} –{' '}
              {new Date(eventToDelete.endIso).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {[eventToDelete.company, eventToDelete.jobTitle]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {copy.cancelBtn}
            </button>
            <button
              type="button"
              onClick={() => onConfirmDelete(eventToDelete)}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-700 dark:bg-red-600 rounded-md hover:bg-red-800 dark:hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>{submitting ? copy.deletingBtn : copy.confirmDeleteBtn}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedBlocks = draftBlocks.filter(
    (b) => b.selected && b.summary.trim()
  );

  const handleToggleBlock = (tempId: string) => {
    setDraftBlocks((prev) =>
      prev.map((b) =>
        b.tempId === tempId ? { ...b, selected: !b.selected } : b
      )
    );
  };

  const handleSummaryChange = (tempId: string, summary: string) => {
    setDraftBlocks((prev) =>
      prev.map((b) => (b.tempId === tempId ? { ...b, summary } : b))
    );
  };

  const handleStartChange = (tempId: string, localDateTime: string) => {
    const startIso = localInputValueToIso(localDateTime);
    if (!startIso) return;
    setDraftBlocks((prev) =>
      prev.map((b) => {
        if (b.tempId !== tempId) return b;
        const endIso = new Date(
          Date.parse(startIso) + b.durationMinutes * 60_000
        ).toISOString();
        return { ...b, startIso, endIso };
      })
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-calendar-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3
            id="confirm-calendar-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {copy.confirmModalTitle}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md"
            aria-label={copy.cancelBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <span>{copy.confirmModalWarning}</span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {draftBlocks.map((block) => (
              <div key={block.tempId} className="py-4 first:pt-0 last:pb-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={block.selected}
                      onChange={() => handleToggleBlock(block.tempId)}
                      className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
                    />
                    <span
                      className={
                        block.kind === 'interview_prep' ||
                        block.kind === 'mock_interview'
                          ? 'text-teal-800 dark:text-teal-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }
                    >
                      {block.kind === 'mock_interview'
                        ? copy.mockKind
                        : block.kind === 'interview_prep'
                        ? copy.prepKind
                        : copy.followUpKind}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {block.durationMinutes} {copy.durationSuffix}
                    </span>
                  </label>

                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {[block.company, block.location].filter(Boolean).join(' · ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {copy.eventTitleLabel}
                    </label>
                    <input
                      type="text"
                      value={block.summary}
                      disabled={!block.selected}
                      onChange={(e) =>
                        handleSummaryChange(block.tempId, e.target.value)
                      }
                      className="w-full px-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400 dark:disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {copy.eventStartLabel}
                    </label>
                    <input
                      type="datetime-local"
                      value={isoToLocalInputValue(block.startIso)}
                      disabled={!block.selected}
                      onChange={(e) =>
                        handleStartChange(block.tempId, e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400 dark:disabled:text-slate-500"
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed bg-slate-50 dark:bg-slate-950/60 px-3 py-2 rounded-md">
                  {block.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {copy.cancelBtn}
          </button>
          <button
            type="button"
            disabled={submitting || selectedBlocks.length === 0}
            onClick={() => onConfirmSchedule(selectedBlocks)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>
              {submitting
                ? copy.schedulingBtn
                : `${copy.confirmScheduleBtn} (${selectedBlocks.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
