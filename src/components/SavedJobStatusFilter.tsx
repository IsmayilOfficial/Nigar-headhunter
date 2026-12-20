import React from 'react';
import { Filter } from 'lucide-react';
import type {
  JobListing,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

export type SavedStatusFilterValue =
  | 'all'
  | 'saved'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

interface SavedJobStatusFilterProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  activeFilter: SavedStatusFilterValue;
  isSavedTabActive: boolean;
  onSelectFilter: (filter: SavedStatusFilterValue) => void;
}

export const SavedJobStatusFilter: React.FC<SavedJobStatusFilterProps> = ({
  uiLang,
  savedJobs,
  activeFilter,
  isSavedTabActive,
  onSelectFilter,
}) => {
  const copy = UI_COPY[uiLang].jobs.statusFilter;

  const counts = {
    all: savedJobs.length,
    saved: savedJobs.filter(
      (j) => !j.applicationStatus || j.applicationStatus === 'saved'
    ).length,
    applied: savedJobs.filter((j) => j.applicationStatus === 'applied').length,
    interviewing: savedJobs.filter((j) => j.applicationStatus === 'interviewing')
      .length,
    offer: savedJobs.filter((j) => j.applicationStatus === 'offer').length,
    rejected: savedJobs.filter((j) => j.applicationStatus === 'rejected').length,
    withdrawn: savedJobs.filter((j) => j.applicationStatus === 'withdrawn')
      .length,
  };

  const options: Array<{ id: SavedStatusFilterValue; label: string; count: number }> = [
    { id: 'all', label: copy.all, count: counts.all },
    { id: 'saved', label: copy.saved, count: counts.saved },
    { id: 'applied', label: copy.applied, count: counts.applied },
    { id: 'interviewing', label: copy.interviewing, count: counts.interviewing },
    { id: 'offer', label: copy.offer, count: counts.offer },
    { id: 'rejected', label: copy.rejected, count: counts.rejected },
    { id: 'withdrawn', label: copy.withdrawn, count: counts.withdrawn },
  ];

  return (
    <div
      id="saved-job-status-filter"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
        <Filter className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 shrink-0" />
        <span>{copy.label}</span>
      </div>

      <div
        className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto"
        role="group"
        aria-label={copy.label}
      >
        {options.map((opt) => {
          const active = isSavedTabActive && activeFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`saved-status-filter-${opt.id}`}
              onClick={() => onSelectFilter(opt.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>{opt.label}</span>{' '}
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 ml-1">
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export function getSavedJobStatusLabel(
  status: SavedJobApplicationStatus | undefined,
  uiLang: UiLanguage
): string {
  const copy = UI_COPY[uiLang].jobs.statusFilter;
  if (status === 'applied') return copy.applied;
  if (status === 'interviewing') return copy.interviewing;
  if (status === 'offer') return copy.offer;
  if (status === 'rejected') return copy.rejected;
  if (status === 'withdrawn') return copy.withdrawn;
  return copy.saved;
}
