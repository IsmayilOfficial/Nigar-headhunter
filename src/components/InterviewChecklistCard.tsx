import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ListChecks,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  InterviewChecklistCategory,
  InterviewChecklistItem,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import {
  BUILTIN_INTERVIEW_CHECKLIST_LABELS,
  createDefaultInterviewChecklist,
} from '../lib/storage.ts';

interface InterviewChecklistCardProps {
  uiLang: UiLanguage;
  items: InterviewChecklistItem[];
  onUpdateItems: (next: InterviewChecklistItem[]) => void;
}

type ChecklistFilter = 'all' | 'pending' | 'completed';

export const InterviewChecklistCard: React.FC<InterviewChecklistCardProps> = ({
  uiLang,
  items,
  onUpdateItems,
}) => {
  const copy = UI_COPY[uiLang].interview.checklist;
  const [filter, setFilter] = useState<ChecklistFilter>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] =
    useState<InterviewChecklistCategory>('custom');

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredItems = items.filter((item) => {
    if (filter === 'pending') return !item.completed;
    if (filter === 'completed') return item.completed;
    return true;
  });

  const handleToggleItem = (id: string) => {
    onUpdateItems(
      items.map((item) => {
        if (item.id !== id) return item;
        const nextCompleted = !item.completed;
        return {
          ...item,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
        };
      })
    );
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    const nextItem: InterviewChecklistItem = {
      id: `chk_custom_${Date.now()}`,
      title: clean,
      category: newCategory,
      completed: false,
      isCustom: true,
    };
    onUpdateItems([...items, nextItem]);
    setNewTitle('');
  };

  const handleDeleteItem = (id: string) => {
    onUpdateItems(items.filter((item) => item.id !== id));
  };

  const handleClearCompleted = () => {
    onUpdateItems(
      items.map((item) => ({
        ...item,
        completed: false,
        completedAt: undefined,
      }))
    );
  };

  const handleResetDefaults = () => {
    const customItems = items.filter((i) => i.isCustom);
    onUpdateItems([...createDefaultInterviewChecklist(uiLang), ...customItems]);
    setFilter('all');
  };

  const getDisplayTitle = (item: InterviewChecklistItem) => {
    if (!item.isCustom && BUILTIN_INTERVIEW_CHECKLIST_LABELS[item.id]) {
      return BUILTIN_INTERVIEW_CHECKLIST_LABELS[item.id][uiLang];
    }
    return item.title;
  };

  const handleDownloadChecklistMd = () => {
    const lines: string[] = [
      `# ${copy.title}`,
      `**Progress:** ${completedCount}/${totalCount} (${progressPercent}%)`,
      '',
      ...items.map(
        (item) =>
          `- [${item.completed ? 'x' : ' '}] ${getDisplayTitle(item)} *(${copy.categories[item.category]})*`
      ),
    ];
    const dateKey = new Date().toISOString().slice(0, 10);
    const blob = new Blob([lines.join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `interview_checklist_${dateKey}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <ListChecks className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0 self-start">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {completedCount}/{totalCount}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {copy.progressLabel}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="font-semibold text-teal-800 dark:text-teal-300">
            {progressPercent}%
          </span>
        </div>
      </div>

      {/* Slim Progress Track */}
      <div
        className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-teal-700 dark:bg-teal-500 transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Filter Tabs & Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
          role="group"
          aria-label="Checklist filter"
        >
          {(['all', 'pending', 'completed'] as const).map((key) => {
            const active = filter === key;
            const count =
              key === 'all'
                ? totalCount
                : key === 'pending'
                ? totalCount - completedCount
                : completedCount;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.filters[key]}{' '}
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {items.length > 0 && (
            <button
              id="interview-checklist-download-md-btn"
              type="button"
              onClick={handleDownloadChecklistMd}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3" />
              <span>
                {uiLang === 'az'
                  ? '.md yüklə'
                  : uiLang === 'ru'
                  ? 'Скачать .md'
                  : 'Download .md'}
              </span>
            </button>
          )}
          {completedCount > 0 && (
            <button
              id="interview-checklist-reset-completed-btn"
              type="button"
              onClick={handleClearCompleted}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium whitespace-nowrap shrink-0"
            >
              {uiLang === 'az'
                ? 'Tamamlananları sıfırla'
                : uiLang === 'ru'
                ? 'Сбросить отмеченные'
                : 'Reset Completed'}
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-teal-800 dark:hover:text-teal-300 font-medium whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{copy.resetDefaultsBtn}</span>
          </button>
        </div>
      </div>

      {totalCount > 0 && completedCount === totalCount && (
        <div className="flex items-center gap-2 p-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <span>{copy.allDoneNotice}</span>
        </div>
      )}

      {/* Checklist Rows */}
      {filteredItems.length > 0 ? (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {filteredItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <label className="flex items-start sm:items-center gap-3 flex-1 min-w-0 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => handleToggleItem(item.id)}
                  className="mt-0.5 sm:mt-0 w-4 h-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-500 focus:ring-teal-700 dark:focus:ring-teal-500 shrink-0 cursor-pointer"
                />
                <span
                  className={`text-sm leading-snug ${
                    item.completed
                      ? 'line-through text-slate-400 dark:text-slate-500'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {getDisplayTitle(item)}
                </span>
              </label>

              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {copy.categories[item.category]}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  aria-label={copy.deleteAria}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-600 dark:text-slate-400">
          {copy.emptyFilter}
        </div>
      )}

      {/* Add New Task Form */}
      <form
        onSubmit={handleAddItem}
        className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-slate-800"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={copy.addPlaceholder}
          className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        />
        <select
          value={newCategory}
          onChange={(e) =>
            setNewCategory(e.target.value as InterviewChecklistCategory)
          }
          aria-label="Checklist category"
          className="sm:w-40 px-2.5 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        >
          {(
            ['research', 'stories', 'questions', 'logistics', 'custom'] as const
          ).map((cat) => (
            <option key={cat} value={cat}>
              {copy.categories[cat]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{copy.addBtn}</span>
        </button>
      </form>
    </section>
  );
};
