import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  FileText,
  History,
  Mail,
  NotebookPen,
  Plus,
  Scale,
  ScanSearch,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GeneratedDocument,
  JobListing,
  SavedJobActivityEntry,
  SavedJobActivityKind,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { ensureDocumentVersions } from '../lib/storage.ts';
import { SavedJobContactsSection } from './SavedJobContactsSection.tsx';

interface SavedJobDrawerProps {
  open: boolean;
  uiLang: UiLanguage;
  job: JobListing | null;
  documents: GeneratedDocument[];
  onClose: () => void;
  onUpdateStatus: (sourceUrl: string, status: SavedJobApplicationStatus) => void;
  onUpdateDetails: (
    sourceUrl: string,
    patch: Partial<
      Pick<
        JobListing,
        'notes' | 'linkedDocId' | 'linkedVersionId' | 'linkedVersionLabel' | 'contacts'
      >
    >
  ) => void;
  onAddActivityEntry: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
  onRemoveActivityEntry?: (sourceUrl: string, entryId: string) => void;
  onTailorCvForJob: (job: JobListing) => void;
  onAtsMatchForJob?: (job: JobListing) => void;
  onDraftEmailForJob: (job: JobListing) => void;
  onPrepInterviewForJob?: (job: JobListing) => void;
  onNegotiateSalaryForJob?: (job: JobListing) => void;
  onScheduleJobInCalendar?: (job: JobListing) => void;
  onOpenApplicationKit?: (job: JobListing) => void;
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

function formatActivityDate(iso: string, uiLang: UiLanguage): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = uiLang === 'ru' ? 'ru-RU' : uiLang === 'en' ? 'en-US' : 'az-Latn-AZ';
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export const SavedJobDrawer: React.FC<SavedJobDrawerProps> = ({
  open,
  uiLang,
  job,
  documents,
  onClose,
  onUpdateStatus,
  onUpdateDetails,
  onAddActivityEntry,
  onRemoveActivityEntry,
  onTailorCvForJob,
  onAtsMatchForJob,
  onDraftEmailForJob,
  onPrepInterviewForJob,
  onNegotiateSalaryForJob,
  onScheduleJobInCalendar,
  onOpenApplicationKit,
}) => {
  const jobsCopy = UI_COPY[uiLang].jobs;
  const drawerCopy = jobsCopy.activityDrawer;
  const statusCopy = jobsCopy.statusFilter;
  const detailsCopy = jobsCopy.jobDetails;
  const kanbanCopy = jobsCopy.kanban;

  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedFlash, setNotesSavedFlash] = useState(false);
  const [newEntryText, setNewEntryText] = useState('');
  const [newEntryKind, setNewEntryKind] = useState<
    Extract<SavedJobActivityKind, 'custom' | 'note_updated' | 'action'>
  >('custom');

  useEffect(() => {
    if (open && job) {
      setNotesDraft(job.notes || '');
      setNotesSavedFlash(false);
      setNewEntryText('');
    }
  }, [open, job?.sourceUrl, job?.notes]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const cvVersionOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [];
    for (const doc of documents) {
      const normalized = ensureDocumentVersions(doc);
      const versions = normalized.versions || [];
      for (const ver of versions) {
        const companyPart = ver.targetCompany ? ` · ${ver.targetCompany}` : '';
        opts.push({
          value: `${doc.id}::${ver.id}`,
          label: `${doc.title} · v${ver.versionNumber}${companyPart}`,
        });
      }
    }
    return opts;
  }, [documents]);

  const timelineEntries = useMemo<SavedJobActivityEntry[]>(() => {
    if (!job) return [];
    const logged = Array.isArray(job.activityLog) ? [...job.activityLog] : [];
    if (logged.length === 0) {
      const synthetic: SavedJobActivityEntry[] = [];
      if (job.statusUpdatedAt && job.applicationStatus && job.applicationStatus !== 'saved') {
        synthetic.push({
          id: 'syn_status',
          timestamp: job.statusUpdatedAt,
          kind: 'status_change',
          summary: `${drawerCopy.kindLabels.status_change}: ${statusCopy[job.applicationStatus]}`,
          status: job.applicationStatus,
        });
      }
      if (job.notes?.trim()) {
        synthetic.push({
          id: 'syn_note',
          timestamp: job.statusUpdatedAt || job.savedAt || new Date().toISOString(),
          kind: 'note_updated',
          summary: drawerCopy.kindLabels.note_updated,
          detail: job.notes.trim(),
        });
      }
      if (job.savedAt) {
        synthetic.push({
          id: 'syn_saved',
          timestamp: job.savedAt,
          kind: 'saved',
          summary: drawerCopy.kindLabels.saved,
        });
      }
      return synthetic.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    }
    return logged.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [job, drawerCopy.kindLabels, statusCopy]);

  if (!open || !job) return null;

  const currentStatus: SavedJobApplicationStatus = job.applicationStatus || 'saved';
  const linkedSelectValue =
    job.linkedDocId && job.linkedVersionId
      ? `${job.linkedDocId}::${job.linkedVersionId}`
      : '';
  const href = safeHttpUrl(job.sourceUrl);

  const handleSaveNotes = () => {
    onUpdateDetails(job.sourceUrl, { notes: notesDraft });
    setNotesSavedFlash(true);
    window.setTimeout(() => setNotesSavedFlash(false), 2000);
  };

  const handleAppendTemplate = (template: string) => {
    const prefix = notesDraft.trim() ? `${notesDraft.trim()}\n- ${template}: ` : `- ${template}: `;
    setNotesDraft(prefix);
  };

  const handleLinkedCvChange = (val: string) => {
    if (!val) {
      onUpdateDetails(job.sourceUrl, {
        linkedDocId: undefined,
        linkedVersionId: undefined,
        linkedVersionLabel: undefined,
      });
      return;
    }
    const found = cvVersionOptions.find((o) => o.value === val);
    const [docId, verId] = val.split('::');
    onUpdateDetails(job.sourceUrl, {
      linkedDocId: docId,
      linkedVersionId: verId,
      linkedVersionLabel: found?.label,
    });
  };

  const handleSubmitNewActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEntryText.trim();
    if (!trimmed) return;
    onAddActivityEntry(job.sourceUrl, {
      kind: newEntryKind,
      summary: trimmed,
    });
    setNewEntryText('');
  };

  const kindColorClass = (kind: SavedJobActivityKind) => {
    switch (kind) {
      case 'status_change':
        return 'text-teal-700 dark:text-teal-300';
      case 'note_updated':
        return 'text-amber-700 dark:text-amber-300';
      case 'cv_linked':
      case 'action':
        return 'text-sky-700 dark:text-sky-300';
      default:
        return 'text-slate-600 dark:text-slate-400';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-job-drawer-title"
      data-testid="saved-job-drawer"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 dark:bg-black/65 transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>{drawerCopy.openBtn}</span>
            </div>
            <h2
              id="saved-job-drawer-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug"
            >
              {job.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {job.company}
              </span>
              {job.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{job.location}</span>
                </>
              )}
              {job.salary && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {job.salary}
                  </span>
                </>
              )}
              {href && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 hover:underline font-medium"
                  >
                    <span>{kanbanCopy.openBtn}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          </div>
          <button
            id="saved-job-drawer-close"
            type="button"
            onClick={onClose}
            aria-label={drawerCopy.closeAria}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Status + Linked CV Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="drawer-status-select"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                {statusCopy.statusSelectAria}
              </label>
              <select
                id="drawer-status-select"
                value={currentStatus}
                onChange={(e) =>
                  onUpdateStatus(
                    job.sourceUrl,
                    e.target.value as SavedJobApplicationStatus
                  )
                }
                className="w-full px-3 py-2 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                <option value="saved">{statusCopy.saved}</option>
                <option value="applied">{statusCopy.applied}</option>
                <option value="interviewing">{statusCopy.interviewing}</option>
                <option value="offer">{statusCopy.offer}</option>
                <option value="rejected">{statusCopy.rejected}</option>
                <option value="withdrawn">{statusCopy.withdrawn}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="drawer-cv-select"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                {detailsCopy.linkedCvLabel}
              </label>
              {cvVersionOptions.length > 0 ? (
                <select
                  id="drawer-cv-select"
                  value={linkedSelectValue}
                  onChange={(e) => handleLinkedCvChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  <option value="">{detailsCopy.noCvLinked}</option>
                  {cvVersionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
                  {detailsCopy.noDocumentsHint}
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {drawerCopy.quickActionsLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenApplicationKit && (
                <button
                  id="drawer-application-kit-btn"
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApplicationKit(job);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {uiLang === 'ru'
                      ? 'Комплект отклика'
                      : uiLang === 'az'
                      ? 'Müraciət dəsti'
                      : 'Application Kit'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTailorCvForJob(job);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{jobsCopy.tailorCv}</span>
              </button>
              {onAtsMatchForJob && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAtsMatchForJob(job);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>{kanbanCopy.atsMatchBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDraftEmailForJob(job);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{jobsCopy.draftEmail}</span>
              </button>
              {onPrepInterviewForJob && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPrepInterviewForJob(job);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>{jobsCopy.prepInterview}</span>
                </button>
              )}
              {onNegotiateSalaryForJob && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNegotiateSalaryForJob(job);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{kanbanCopy.negotiateSalaryBtn}</span>
                </button>
              )}
              {onScheduleJobInCalendar && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onScheduleJobInCalendar(job);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>{jobsCopy.calendarScheduler.scheduleBtn}</span>
                </button>
              )}
            </div>
          </div>

          {/* Notes Section */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="drawer-notes-textarea"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <NotebookPen className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>{detailsCopy.notesLabel}</span>
              </label>
              {notesSavedFlash && (
                <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {detailsCopy.notesSaved}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                {drawerCopy.quickNoteTemplatesLabel}:
              </span>
              {drawerCopy.quickNoteTemplates.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => handleAppendTemplate(tpl)}
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors"
                >
                  + {tpl}
                </button>
              ))}
            </div>

            <textarea
              id="drawer-notes-textarea"
              data-testid="drawer-notes-textarea"
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder={detailsCopy.notesPlaceholder}
              className="w-full px-3 py-2 text-xs leading-relaxed bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <div className="flex justify-end">
              <button
                id="drawer-save-notes-btn"
                type="button"
                onClick={handleSaveNotes}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-700 rounded-md hover:bg-slate-800 dark:hover:bg-teal-600 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{detailsCopy.saveNotesBtn}</span>
              </button>
            </div>
          </div>

          {/* Recruiter & Referral Contacts */}
          <SavedJobContactsSection
            uiLang={uiLang}
            job={job}
            onUpdateContacts={(nextContacts, activity) => {
              onUpdateDetails(job.sourceUrl, { contacts: nextContacts });
              if (activity) {
                onAddActivityEntry(job.sourceUrl, activity);
              }
            }}
          />

          {/* Activity Timeline Section */}
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>{drawerCopy.timelineTitle}</span>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {timelineEntries.length}
              </span>
            </div>

            {/* Log new timeline event */}
            <form
              onSubmit={handleSubmitNewActivity}
              className="flex flex-col sm:flex-row gap-2"
            >
              <select
                aria-label={drawerCopy.addEntryKindLabel}
                value={newEntryKind}
                onChange={(e) =>
                  setNewEntryKind(
                    e.target.value as Extract<
                      SavedJobActivityKind,
                      'custom' | 'note_updated' | 'action'
                    >
                  )
                }
                className="px-2.5 py-2 text-xs font-medium bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 sm:w-36 shrink-0"
              >
                <option value="custom">{drawerCopy.kinds.custom}</option>
                <option value="note_updated">{drawerCopy.kinds.note_updated}</option>
                <option value="action">{drawerCopy.kinds.action}</option>
              </select>
              <input
                id="drawer-new-activity-input"
                type="text"
                value={newEntryText}
                onChange={(e) => setNewEntryText(e.target.value)}
                placeholder={drawerCopy.addEntryPlaceholder}
                maxLength={350}
                className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
              <button
                id="drawer-add-activity-btn"
                type="submit"
                disabled={!newEntryText.trim()}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{drawerCopy.addEntryBtn}</span>
              </button>
            </form>

            {timelineEntries.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
                {drawerCopy.emptyTimeline}
              </div>
            ) : (
              <ol
                data-testid="job-activity-timeline"
                className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800"
              >
                {timelineEntries.map((entry) => (
                  <li
                    key={entry.id}
                    data-testid="job-activity-item"
                    className="py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
                        <span className={`font-semibold ${kindColorClass(entry.kind)}`}>
                          {drawerCopy.kindLabels[entry.kind] || entry.kind}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatActivityDate(entry.timestamp, uiLang)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                        {entry.summary}
                      </p>
                      {entry.detail && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
                          {entry.detail}
                        </p>
                      )}
                    </div>
                    {onRemoveActivityEntry && !entry.id.startsWith('syn_') && (
                      <button
                        type="button"
                        onClick={() => onRemoveActivityEntry(job.sourceUrl, entry.id)}
                        aria-label={drawerCopy.removeEntryAria}
                        title={drawerCopy.removeEntryAria}
                        className="p-1 text-slate-400 hover:text-rose-700 dark:text-slate-500 dark:hover:text-rose-400 rounded transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
