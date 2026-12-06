import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  DocLanguage,
  InterviewPerformanceOutcome,
  InterviewPerformanceRating,
  PostInterviewDebriefEntry,
  PostInterviewLessonsSummary,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { getDebriefRating } from '../lib/storage.ts';

interface PostInterviewDebriefCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  language: DocLanguage;
  debriefs: PostInterviewDebriefEntry[];
  activeId?: string | null;
  onActiveIdChange?: (id: string | null) => void;
  onUpdateDebriefs: (next: PostInterviewDebriefEntry[]) => void;
}

function getTodayDateInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function ratingToOutcome(
  rating: InterviewPerformanceRating
): InterviewPerformanceOutcome {
  if (rating >= 4) return 'strong';
  if (rating === 3) return 'mixed';
  return 'challenging';
}

const RATING_VALUES: InterviewPerformanceRating[] = [1, 2, 3, 4, 5];

export const PostInterviewDebriefCard: React.FC<
  PostInterviewDebriefCardProps
> = ({
  uiLang,
  defaultRole,
  language,
  debriefs,
  activeId: controlledActiveId,
  onActiveIdChange,
  onUpdateDebriefs,
}) => {
  const copy = UI_COPY[uiLang].interview.debrief;

  const [internalActiveId, setInternalActiveId] = useState<string | null>(
    debriefs[0]?.id || null
  );
  const activeId =
    controlledActiveId !== undefined ? controlledActiveId : internalActiveId;

  const setActiveId = (nextId: string | null) => {
    if (onActiveIdChange) {
      onActiveIdChange(nextId);
    } else {
      setInternalActiveId(nextId);
    }
  };

  const initialEntry = activeId
    ? debriefs.find((d) => d.id === activeId) || debriefs[0]
    : debriefs[0];

  const [company, setCompany] = useState(initialEntry?.company || '');
  const [role, setRole] = useState(initialEntry?.role || defaultRole || '');
  const [interviewStage, setInterviewStage] = useState(
    initialEntry?.interviewStage || ''
  );
  const [interviewDate, setInterviewDate] = useState(
    initialEntry?.interviewDate || getTodayDateInput()
  );
  const [performanceRating, setPerformanceRating] =
    useState<InterviewPerformanceRating>(
      initialEntry ? getDebriefRating(initialEntry) : 3
    );
  const [notes, setNotes] = useState(initialEntry?.notes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync form fields when user clicks a different debrief entry (including from chart)
  useEffect(() => {
    if (!activeId) return;
    const found = debriefs.find((d) => d.id === activeId);
    if (!found) return;
    setCompany(found.company);
    setRole(found.role);
    setInterviewStage(found.interviewStage);
    setInterviewDate(found.interviewDate);
    setPerformanceRating(getDebriefRating(found));
    setNotes(found.notes);
    setError('');
  }, [activeId, debriefs]);

  // Keep default role synced for blank new drafts
  useEffect(() => {
    if (!activeId && !role.trim() && defaultRole.trim()) {
      setRole(defaultRole.trim());
    }
  }, [activeId, defaultRole, role]);

  const activeEntry = activeId
    ? debriefs.find((d) => d.id === activeId) || null
    : null;

  const handleSelectEntry = (entry: PostInterviewDebriefEntry) => {
    setActiveId(entry.id);
    setCompany(entry.company);
    setRole(entry.role);
    setInterviewStage(entry.interviewStage);
    setInterviewDate(entry.interviewDate);
    setPerformanceRating(getDebriefRating(entry));
    setNotes(entry.notes);
    setError('');
    setSavedNotice(false);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setCompany('');
    setRole(defaultRole || '');
    setInterviewStage('');
    setInterviewDate(getTodayDateInput());
    setPerformanceRating(3);
    setNotes('');
    setError('');
    setSavedNotice(false);
  };

  const handleDeleteEntry = (id: string) => {
    const next = debriefs.filter((d) => d.id !== id);
    onUpdateDebriefs(next);
    if (activeId === id) {
      if (next[0]) {
        handleSelectEntry(next[0]);
      } else {
        handleStartNew();
      }
    }
  };

  const upsertEntry = (lessonsSummary?: PostInterviewLessonsSummary) => {
    const nowIso = new Date().toISOString();
    const targetId = activeEntry?.id || `debrief_${Date.now()}`;
    const outcome = ratingToOutcome(performanceRating);
    const updatedEntry: PostInterviewDebriefEntry = {
      id: targetId,
      company: company.trim(),
      role: role.trim() || defaultRole.trim(),
      interviewStage: interviewStage.trim(),
      interviewDate: interviewDate || getTodayDateInput(),
      outcome,
      performanceRating,
      notes: notes.trim(),
      lessonsSummary: lessonsSummary ?? activeEntry?.lessonsSummary,
      createdAt: activeEntry?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const exists = debriefs.some((d) => d.id === targetId);
    const next = exists
      ? debriefs.map((d) => (d.id === targetId ? updatedEntry : d))
      : [updatedEntry, ...debriefs];

    onUpdateDebriefs(next);
    setActiveId(targetId);
  };

  const handleSaveRatingOnly = () => {
    if (
      loading ||
      (!company.trim() && !role.trim() && !notes.trim() && !activeEntry)
    ) {
      return;
    }
    setError('');
    upsertEntry();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleGenerateLessons = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanNotes = notes.trim();
    if (cleanNotes.length < 5 || loading) return;

    setLoading(true);
    setError('');
    setSavedNotice(false);
    const outcome = ratingToOutcome(performanceRating);

    try {
      const data = await apiJson<{
        lessonsSummary?: PostInterviewLessonsSummary;
        error?: string;
      }>('/api/interview/debrief', {
        method: 'POST',
        uiLang,
        body: {
          company: company.trim(),
          role: role.trim() || defaultRole.trim(),
          interviewStage: interviewStage.trim(),
          outcome,
          performanceRating,
          notes: cleanNotes,
          language,
          uiLang,
        },
      });

      if (!data.lessonsSummary) {
        throw new Error(
          data.error || 'Failed to generate Key Lessons Learned summary'
        );
      }

      upsertEntry(data.lessonsSummary);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to analyze interview notes'
      );
    } finally {
      setLoading(false);
    }
  };

  const canSaveDirectly = Boolean(
    company.trim() || role.trim() || notes.trim() || activeEntry
  );

  return (
    <section
      id="post-interview-debrief-section"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
              </h2>
              {debriefs.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {debriefs.length}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {(activeEntry || notes.trim() || company.trim()) && (
          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{copy.newEntryBtn}</span>
          </button>
        )}
      </div>

      {/* Saved debrief history strip */}
      {debriefs.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {copy.savedHistoryTitle}
          </div>
          <div className="flex flex-wrap gap-2">
            {debriefs.map((entry) => {
              const isActive = entry.id === activeId;
              const entryRating = getDebriefRating(entry);
              const label =
                [entry.company, entry.role].filter(Boolean).join(' — ') ||
                entry.interviewDate;
              return (
                <div
                  key={entry.id}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs transition-colors ${
                    isActive
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-400 dark:border-teal-600 text-slate-900 dark:text-slate-100 font-semibold'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectEntry(entry)}
                    className="text-left truncate max-w-[300px] inline-flex items-center gap-2"
                  >
                    <span className="truncate">{label}</span>
                    <span className="font-mono tabular-nums text-teal-800 dark:text-teal-300 shrink-0">
                      {entryRating}/5
                    </span>
                    {entry.interviewDate && (
                      <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {entry.interviewDate}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    aria-label={copy.deleteBtn}
                    className="text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-interview notes & 1-5 rating form */}
      <form
        onSubmit={handleGenerateLessons}
        className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="debrief-company"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.companyLabel}
            </label>
            <input
              id="debrief-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={copy.companyPlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-role"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.roleLabel}
            </label>
            <input
              id="debrief-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-stage"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.stageLabel}
            </label>
            <input
              id="debrief-stage"
              type="text"
              value={interviewStage}
              onChange={(e) => setInterviewStage(e.target.value)}
              placeholder={copy.stagePlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-date"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.dateLabel}
            </label>
            <input
              id="debrief-date"
              type="date"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
        </div>

        {/* 1-5 Performance Rating Scale */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.ratingLabel}
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              {copy.ratingScale[performanceRating]}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={copy.ratingLabel}
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto"
          >
            {RATING_VALUES.map((val) => {
              const selected = performanceRating === val;
              const filled = val <= performanceRating;
              return (
                <button
                  key={val}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={copy.ratingScale[val]}
                  onClick={() => setPerformanceRating(val)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono tabular-nums font-semibold rounded transition-colors ${
                    selected
                      ? 'bg-white dark:bg-slate-950 text-teal-800 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      filled
                        ? 'fill-teal-700 dark:fill-teal-400 text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{val}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="debrief-notes"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.notesLabel}
          </label>
          <textarea
            id="debrief-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={copy.notesPlaceholder}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                <Check className="w-3.5 h-3.5" />
                <span>{copy.savedNotice}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canSaveDirectly || loading}
              onClick={handleSaveRatingOnly}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{copy.saveEntryBtn}</span>
            </button>

            <button
              type="submit"
              disabled={loading || notes.trim().length < 5}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span>
                {loading
                  ? copy.generatingBtn
                  : activeEntry?.lessonsSummary
                  ? copy.regenerateBtn
                  : copy.generateBtn}
              </span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateLessons()}
            className="px-3 py-1 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/70 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* AI-Generated Key Lessons Learned Summary */}
      {activeEntry?.lessonsSummary && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-teal-800 dark:text-teal-300 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.keyLessonsTitle}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-teal-800 dark:text-teal-300">
                {getDebriefRating(activeEntry)}/5
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {new Date(
                  activeEntry.lessonsSummary.generatedAt
                ).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Performance headline */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-md space-y-1">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {copy.headlineLabel}
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {activeEntry.lessonsSummary.headline}
            </p>
          </div>

          {/* Strengths vs Improvement areas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-teal-800 dark:text-teal-300">
                {copy.strengthsLabel}
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                {activeEntry.lessonsSummary.strengthsObserved.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                {copy.improvementsLabel}
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                {activeEntry.lessonsSummary.improvementAreas.map((area, i) => (
                  <li key={i}>{area}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Numbered Key Lessons Learned + Action Steps */}
          {activeEntry.lessonsSummary.keyLessons.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {activeEntry.lessonsSummary.keyLessons.map((item, idx) => (
                <div key={idx} className="py-3 space-y-1">
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.lesson}
                    </span>
                  </div>
                  {item.actionStep && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 pl-6 leading-relaxed">
                      <strong className="font-semibold text-slate-700 dark:text-slate-300">
                        {copy.actionStepPrefix}:{' '}
                      </strong>
                      <span>{item.actionStep}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Priority focus for next interview */}
          {activeEntry.lessonsSummary.nextInterviewFocus && (
            <div className="p-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-950 dark:text-teal-200">
              <strong className="font-semibold text-teal-900 dark:text-teal-100">
                {copy.nextFocusLabel}:{' '}
              </strong>
              <span>{activeEntry.lessonsSummary.nextInterviewFocus}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
