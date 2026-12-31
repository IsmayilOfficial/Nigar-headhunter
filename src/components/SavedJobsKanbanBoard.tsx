import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  CalendarPlus,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  History,
  Mail,
  NotebookPen,
  Scale,
  ScanSearch,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  JobListing,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { getJobStaleInfo } from '../lib/jobPipelineUtils.ts';

export type KanbanCardDensity = 'compact' | 'comfortable' | 'detailed';

const KANBAN_DENSITY_STORAGE_KEY = 'nigar_kanban_card_density_v1';
const KANBAN_HIDE_CLOSED_STORAGE_KEY = 'nigar_kanban_hide_closed_v1';

interface SavedJobsKanbanBoardProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  onUpdateStatus: (sourceUrl: string, status: SavedJobApplicationStatus) => void;
  onRemoveJob: (job: JobListing) => void;
  onTailorCvForJob: (job: JobListing) => void;
  onAtsMatchForJob?: (job: JobListing) => void;
  onDraftEmailForJob: (job: JobListing) => void;
  onPrepInterviewForJob?: (job: JobListing) => void;
  onNegotiateSalaryForJob?: (job: JobListing) => void;
  onScheduleJobInCalendar: (job: JobListing) => void;
  onOpenActivityDrawer?: (job: JobListing) => void;
  onOpenCompanyIntel?: (job: JobListing) => void;
  onOpenApplicationKit?: (job: JobListing) => void;
}

const KANBAN_COLUMNS: Array<{
  id: SavedJobApplicationStatus;
  swatchClass: string;
}> = [
  { id: 'saved', swatchClass: 'bg-slate-500 dark:bg-slate-400' },
  { id: 'applied', swatchClass: 'bg-sky-600 dark:bg-sky-400' },
  { id: 'interviewing', swatchClass: 'bg-amber-600 dark:bg-amber-500' },
  { id: 'offer', swatchClass: 'bg-teal-700 dark:bg-teal-400' },
  { id: 'rejected', swatchClass: 'bg-rose-700 dark:bg-rose-400' },
  { id: 'withdrawn', swatchClass: 'bg-slate-400 dark:bg-slate-500' },
];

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

export const SavedJobsKanbanBoard: React.FC<SavedJobsKanbanBoardProps> = ({
  uiLang,
  savedJobs,
  onUpdateStatus,
  onRemoveJob,
  onTailorCvForJob,
  onAtsMatchForJob,
  onDraftEmailForJob,
  onPrepInterviewForJob,
  onNegotiateSalaryForJob,
  onScheduleJobInCalendar,
  onOpenActivityDrawer,
  onOpenCompanyIntel,
  onOpenApplicationKit,
}) => {
  const jobsCopy = UI_COPY[uiLang].jobs;
  const statusCopy = jobsCopy.statusFilter;
  const stageLabels = jobsCopy.pipelineSummary.stages;
  const kanbanCopy = jobsCopy.kanban;
  const fitLabels = jobsCopy.fitLabels;

  const [draggedUrl, setDraggedUrl] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] =
    useState<SavedJobApplicationStatus | null>(null);
  const [density, setDensity] = useState<KanbanCardDensity>(() => {
    try {
      const saved = window.localStorage.getItem(KANBAN_DENSITY_STORAGE_KEY);
      if (
        saved === 'compact' ||
        saved === 'comfortable' ||
        saved === 'detailed'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage failures
    }
    return 'comfortable';
  });

  const handleChangeDensity = (next: KanbanCardDensity) => {
    setDensity(next);
    try {
      window.localStorage.setItem(KANBAN_DENSITY_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  const [hideClosedColumns, setHideClosedColumns] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(KANBAN_HIDE_CLOSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleToggleHideClosed = () => {
    setHideClosedColumns((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          KANBAN_HIDE_CLOSED_STORAGE_KEY,
          next ? '1' : '0'
        );
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const grouped = useMemo(() => {
    const buckets: Record<SavedJobApplicationStatus, JobListing[]> = {
      saved: [],
      applied: [],
      interviewing: [],
      offer: [],
      rejected: [],
      withdrawn: [],
    };
    for (const job of savedJobs) {
      const status: SavedJobApplicationStatus = job.applicationStatus || 'saved';
      if (buckets[status]) {
        buckets[status].push(job);
      } else {
        buckets.saved.push(job);
      }
    }
    return buckets;
  }, [savedJobs]);

  if (savedJobs.length === 0) {
    return (
      <div
        data-testid="kanban-empty-state"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-2"
      >
        <Briefcase className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {kanbanCopy.emptyBoardTitle}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {kanbanCopy.emptyBoardDesc}
        </p>
      </div>
    );
  }

  const handleDragStart = (
    e: React.DragEvent<HTMLElement>,
    sourceUrl: string
  ) => {
    setDraggedUrl(sourceUrl);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', sourceUrl);
    } catch {
      // ignore fallback to React state
    }
  };

  const handleDragEnd = () => {
    setDraggedUrl(null);
    setDragOverColumn(null);
  };

  const handleColumnDragOver = (
    e: React.DragEvent<HTMLElement>,
    colId: SavedJobApplicationStatus
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleColumnDragLeave = (
    e: React.DragEvent<HTMLElement>,
    colId: SavedJobApplicationStatus
  ) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      if (dragOverColumn === colId) {
        setDragOverColumn(null);
      }
    }
  };

  const handleColumnDrop = (
    e: React.DragEvent<HTMLElement>,
    colId: SavedJobApplicationStatus
  ) => {
    e.preventDefault();
    let url = draggedUrl;
    if (!url) {
      try {
        url = e.dataTransfer.getData('text/plain') || null;
      } catch {
        url = null;
      }
    }
    setDragOverColumn(null);
    setDraggedUrl(null);
    if (!url) return;

    const job = savedJobs.find((j) => j.sourceUrl === url);
    if (!job) return;
    const currentStatus: SavedJobApplicationStatus =
      job.applicationStatus || 'saved';
    if (currentStatus !== colId) {
      onUpdateStatus(job.sourceUrl, colId);
    }
  };

  const isCompact = density === 'compact';
  const isDetailed = density === 'detailed';
  const columnWidthClass = isCompact
    ? 'w-[228px]'
    : isDetailed
    ? 'w-[316px]'
    : 'w-[272px]';
  const columnListClass = isCompact
    ? 'p-2 space-y-1.5 overflow-y-auto flex-1 min-h-[120px]'
    : isDetailed
    ? 'p-3 space-y-3 overflow-y-auto flex-1 min-h-[150px]'
    : 'p-2.5 space-y-2.5 overflow-y-auto flex-1 min-h-[140px]';

  const densityOptions: Array<{ id: KanbanCardDensity; label: string }> = [
    { id: 'compact', label: kanbanCopy.densityCompact },
    { id: 'comfortable', label: kanbanCopy.densityComfortable },
    { id: 'detailed', label: kanbanCopy.densityDetailed },
  ];

  const closedCount = grouped.rejected.length + grouped.withdrawn.length;
  const visibleColumns = hideClosedColumns
    ? KANBAN_COLUMNS.filter(
        (c) => c.id !== 'rejected' && c.id !== 'withdrawn'
      )
    : KANBAN_COLUMNS;

  return (
    <section
      id="saved-jobs-kanban-board"
      data-density={density}
      data-hide-closed={hideClosedColumns ? 'true' : 'false'}
      aria-label={kanbanCopy.boardAria}
      className="space-y-3"
    >
      {/* Card Density & Column Visibility Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          id="kanban-toggle-closed-btn"
          type="button"
          aria-pressed={hideClosedColumns}
          onClick={handleToggleHideClosed}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
            hideClosedColumns
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 font-semibold'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          {hideClosedColumns ? (
            <Eye className="w-3.5 h-3.5" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" />
          )}
          <span>
            {hideClosedColumns
              ? kanbanCopy.showClosedBtn
              : kanbanCopy.hideClosedBtn}
          </span>
          <span className="font-mono tabular-nums opacity-75">
            ({closedCount})
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {kanbanCopy.densityLabel}:
          </span>
          <div
            id="kanban-density-control"
            role="group"
            aria-label={kanbanCopy.densityLabel}
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {densityOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`kanban-density-${opt.id}`}
                aria-pressed={density === opt.id}
                onClick={() => handleChangeDensity(opt.id)}
                className={`px-2.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
                  density === opt.id
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-3 -mx-1 px-1">
        <div className="flex items-start gap-3 min-w-max">
          {visibleColumns.map((col) => {
            const items = grouped[col.id];
            const isDropTarget = dragOverColumn === col.id;
            const colLabel = stageLabels[col.id];

            return (
              <div
                key={col.id}
                data-testid={`kanban-column-${col.id}`}
                data-status={col.id}
                onDragOver={(e) => handleColumnDragOver(e, col.id)}
                onDragLeave={(e) => handleColumnDragLeave(e, col.id)}
                onDrop={(e) => handleColumnDrop(e, col.id)}
                className={`${columnWidthClass} shrink-0 rounded-lg border transition-all flex flex-col max-h-[680px] ${
                  isDropTarget
                    ? 'border-teal-600 dark:border-teal-400 bg-teal-50/50 dark:bg-teal-950/30 border-dashed'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/70'
                }`}
              >
                {/* Column Header */}
                <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-sm shrink-0 ${col.swatchClass}`}
                    />
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {colLabel}
                    </h3>
                  </div>
                  <span
                    data-testid={`kanban-count-${col.id}`}
                    className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0"
                  >
                    {items.length}
                  </span>
                </div>

                {/* Column Cards */}
                <div className={columnListClass}>
                  {items.length === 0 ? (
                    <div
                      className={`h-full min-h-[112px] rounded-md border border-dashed flex items-center justify-center p-3 text-center text-[11px] leading-relaxed ${
                        isDropTarget
                          ? 'border-teal-600 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-medium'
                          : 'border-slate-300/80 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isDropTarget ? kanbanCopy.dropHint : kanbanCopy.columnEmpty}
                    </div>
                  ) : (
                    items.map((job) => {
                      const isDragging = draggedUrl === job.sourceUrl;
                      const currentStatus: SavedJobApplicationStatus =
                        job.applicationStatus || 'saved';
                      const href = safeHttpUrl(job.sourceUrl);
                      const fitColor =
                        job.fitLevel === 'strong'
                          ? 'text-teal-800 dark:text-teal-400'
                          : job.fitLevel === 'good'
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-amber-700 dark:text-amber-400';

                      return (
                        <article
                          key={job.sourceUrl}
                          draggable
                          data-testid="kanban-card"
                          data-job-id={job.id}
                          data-job-url={job.sourceUrl}
                          onDragStart={(e) => handleDragStart(e, job.sourceUrl)}
                          onDragEnd={handleDragEnd}
                          className={`bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md cursor-grab active:cursor-grabbing transition-opacity ${
                            isCompact
                              ? 'p-2 space-y-1.5'
                              : isDetailed
                              ? 'p-3.5 space-y-3'
                              : 'p-3 space-y-2.5'
                          } ${
                            isDragging
                              ? 'opacity-45 ring-2 ring-teal-600 dark:ring-teal-400'
                              : 'hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {/* Top Row: Title + Grip Handle */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4
                                className={`font-semibold text-slate-900 dark:text-slate-100 leading-snug ${
                                  isCompact
                                    ? 'text-[11px] truncate'
                                    : isDetailed
                                    ? 'text-sm line-clamp-2'
                                    : 'text-xs line-clamp-2'
                                }`}
                              >
                                {job.title}
                              </h4>
                              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate mt-0.5">
                                {job.company}
                              </p>
                            </div>
                            <span
                              aria-label={kanbanCopy.dragHint}
                              title={kanbanCopy.dragHint}
                              className="text-slate-400 dark:text-slate-500 shrink-0 mt-0.5"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          {/* Metadata Row */}
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {!isCompact && (
                              <span className="truncate max-w-[140px]">
                                {job.location}
                              </span>
                            )}
                            {job.salary && (
                              <>
                                {!isCompact && <span aria-hidden="true">·</span>}
                                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                  {job.salary}
                                </span>
                              </>
                            )}
                            {(!isCompact || job.salary) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span className={`font-semibold ${fitColor}`}>
                              {fitLabels[job.fitLevel]}
                            </span>
                            {isDetailed && job.sourceName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{job.sourceName}</span>
                              </>
                            )}
                          </div>

                          {/* Stale Follow-up Nudge */}
                          {(() => {
                            const stale = getJobStaleInfo(job, uiLang);
                            if (!stale.isStale) return null;
                            return (
                              <div
                                data-testid="kanban-stale-badge"
                                className={`inline-flex items-center gap-1 self-start font-mono tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  stale.severity === 'urgent'
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5 shrink-0" />
                                <span>{stale.label}</span>
                              </div>
                            );
                          })()}

                          {/* Detailed mode: Fit summary & missing gaps */}
                          {isDetailed && job.whyItFits && (
                            <p
                              data-testid="kanban-card-why-fits"
                              className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-3"
                            >
                              {job.whyItFits}
                            </p>
                          )}

                          {isDetailed &&
                            job.missingGaps &&
                            job.missingGaps.length > 0 && (
                              <div
                                data-testid="kanban-card-gaps"
                                className="text-[11px] text-slate-500 dark:text-slate-400"
                              >
                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                  {kanbanCopy.gapsLabel}:{' '}
                                </span>
                                <span>{job.missingGaps.slice(0, 3).join(', ')}</span>
                              </div>
                            )}

                          {/* Linked CV Version & Notes Preview */}
                          {!isCompact && job.linkedVersionLabel && (
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 truncate">
                              <FileText className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {job.linkedVersionLabel}
                              </span>
                            </div>
                          )}

                          {!isCompact && job.notes && job.notes.trim() && (
                            <div
                              data-testid="kanban-card-notes"
                              className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded px-2 py-1.5"
                            >
                              <NotebookPen className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                              <span
                                className={`leading-snug ${
                                  isDetailed ? 'line-clamp-4' : 'line-clamp-2'
                                }`}
                              >
                                {job.notes.trim()}
                              </span>
                            </div>
                          )}

                          {/* Status Select Fallback (Keyboard / Touch) */}
                          {!isCompact && (
                            <select
                              data-testid="kanban-card-status-select"
                              value={currentStatus}
                              aria-label={kanbanCopy.moveAria}
                              onChange={(e) =>
                                onUpdateStatus(
                                  job.sourceUrl,
                                  e.target.value as SavedJobApplicationStatus
                                )
                              }
                              className="w-full px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                            >
                              <option value="saved">{statusCopy.saved}</option>
                              <option value="applied">{statusCopy.applied}</option>
                              <option value="interviewing">
                                {statusCopy.interviewing}
                              </option>
                              <option value="offer">{statusCopy.offer}</option>
                              <option value="rejected">
                                {statusCopy.rejected}
                              </option>
                              <option value="withdrawn">
                                {statusCopy.withdrawn}
                              </option>
                            </select>
                          )}

                          {/* Action Row */}
                          <div
                            className={`flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800 ${
                              isCompact ? 'pt-1 flex-wrap' : 'pt-1.5'
                            }`}
                          >
                            <div className="flex items-center gap-0.5 flex-wrap">
                              {onOpenApplicationKit && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-kit"
                                  onClick={() => onOpenApplicationKit(job)}
                                  title={
                                    uiLang === 'ru'
                                      ? 'Комплект отклика'
                                      : uiLang === 'az'
                                      ? 'Müraciət dəsti'
                                      : 'Apply Kit'
                                  }
                                  aria-label={
                                    uiLang === 'ru'
                                      ? 'Комплект отклика'
                                      : uiLang === 'az'
                                      ? 'Müraciət dəsti'
                                      : 'Apply Kit'
                                  }
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onOpenCompanyIntel && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-intel"
                                  onClick={() => onOpenCompanyIntel(job)}
                                  title={jobsCopy.companyIntel.cardBtn}
                                  aria-label={jobsCopy.companyIntel.cardBtn}
                                  className={`relative ${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <Building2 className="w-3.5 h-3.5" />
                                  {job.companyIntel && (
                                    <span
                                      className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onTailorCvForJob(job)}
                                title={jobsCopy.tailorCv}
                                aria-label={jobsCopy.tailorCv}
                                className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              {onAtsMatchForJob && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-ats"
                                  onClick={() => onAtsMatchForJob(job)}
                                  title={kanbanCopy.atsMatchBtn}
                                  aria-label={kanbanCopy.atsMatchBtn}
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <ScanSearch className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDraftEmailForJob(job)}
                                title={jobsCopy.draftEmail}
                                aria-label={jobsCopy.draftEmail}
                                className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors`}
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                              {onPrepInterviewForJob && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-interview"
                                  onClick={() => onPrepInterviewForJob(job)}
                                  title={jobsCopy.prepInterview}
                                  aria-label={jobsCopy.prepInterview}
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <Award className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onNegotiateSalaryForJob && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-negotiate"
                                  onClick={() => onNegotiateSalaryForJob(job)}
                                  title={kanbanCopy.negotiateSalaryBtn}
                                  aria-label={kanbanCopy.negotiateSalaryBtn}
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <Scale className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!isCompact && (
                                <button
                                  type="button"
                                  onClick={() => onScheduleJobInCalendar(job)}
                                  title={jobsCopy.calendarScheduler.scheduleBtn}
                                  aria-label={
                                    jobsCopy.calendarScheduler.scheduleBtn
                                  }
                                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onOpenActivityDrawer && (
                                <button
                                  type="button"
                                  data-testid="kanban-quick-activity"
                                  onClick={() => onOpenActivityDrawer(job)}
                                  title={jobsCopy.activityDrawer.openBtn}
                                  aria-label={jobsCopy.activityDrawer.openBtn}
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <History className="w-3.5 h-3.5" />
                                  {!isCompact && (job.activityLog?.length || 0) > 0 && (
                                    <span className="font-mono tabular-nums text-[10px] font-semibold">
                                      {job.activityLog?.length}
                                    </span>
                                  )}
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {href && (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={kanbanCopy.openBtn}
                                  aria-label={kanbanCopy.openBtn}
                                  className={`${isCompact ? 'p-1' : 'p-1.5'} text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded transition-colors`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => onRemoveJob(job)}
                                title={kanbanCopy.removeBtn}
                                aria-label={kanbanCopy.removeBtn}
                                className={`${isCompact ? 'p-1' : 'p-1.5'} text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
