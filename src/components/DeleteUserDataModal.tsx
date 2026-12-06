import React from 'react';
import { ShieldAlert, Trash2, X } from 'lucide-react';
import type { UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface DeleteUserDataModalProps {
  open: boolean;
  uiLang: UiLanguage;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteUserDataModal: React.FC<DeleteUserDataModalProps> = ({
  open,
  uiLang,
  deleting,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  const copy = UI_COPY[uiLang].deleteDataModal;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-data-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3
            id="delete-user-data-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {copy.title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            aria-label={copy.cancelBtn}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-start gap-3 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{copy.warning}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {copy.cancelBtn}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 dark:bg-red-600 rounded-md hover:bg-red-800 dark:hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deleting ? copy.deletingBtn : copy.confirmBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
