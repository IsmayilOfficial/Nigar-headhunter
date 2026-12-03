import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  DocLanguage,
  InterviewPerformanceOutcome,
  PostInterviewDebriefEntry,
  PostInterviewLessonsSummary,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface PostInterviewDebriefCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  language: DocLanguage;
  debriefs: PostInterviewDebriefEntry[];
  onUpdateDebriefs: (next: PostInterviewDebriefEntry[]) => void;
}

function getTodayDateInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const PostInterviewDebriefCard: React.FC<
  PostInterviewDebriefCardProps
> = ({ uiLang, defaultRole, language, debriefs, onUpdateDebriefs }) => {
  const copy = UI_COPY[uiLang].interview.debrief;

  const [activeId, setActiveId] = useState<string | null>(
    debriefs[0]?.id || null
  );
  const [company, setCompany] = useState(debriefs[0]?.company || '');
  const [role, setRole] = useState(debriefs[0]?.role || defaultRole || '');
  const [interviewStage, setInterviewStage] = useState(
    debriefs[0]?.interviewStage || ''
  );
  const [interviewDate, setInterviewDate] = useState(
    debriefs[0]?.interviewDate || getTodayDateInput()
  );
  const [outcome, setOutcome] = useState<InterviewPerformanceOutcome>(
    debriefs[0]?.outcome || 'mixed'
  );
  const [notes, setNotes] = useState(debriefs[0]?.notes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    setOutcome(entry.outcome);
    setNotes(entry.notes);
    setError('');
  };

  const handleStartNew = () => {
    setActiveId(null);
    setCompany('');
    setRole(defaultRole || '');
    setInterviewStage('');
    setInterviewDate(getTodayDateInput());
    setOutcome('mixed');
    setNotes('');
    setError('');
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

  const handleGenerateLessons = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanNotes = notes.trim();
    if (!cleanNotes || loading) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/interview/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: company.trim(),
          role: role.trim() || defaultRole.trim(),
          interviewStage: interviewStage.trim(),
          outcome,
          notes: cleanNotes,
          language,
          uiLang,
        }),
      });

      const data = (await res.json()) as {
        lessonsSummary?: PostInterviewLessonsSummary;
        error?: string;
      };

      if (!res.ok || !data.lessonsSummary) {
        throw new Error(
          data.error || 'Failed to generate Key Lessons Learned summary'
        );
      }

      const nowIso = new Date().toISOString();
      const targetId = activeEntry?.id || `debrief_${Date.now()}`;
      const updatedEntry: PostInterviewDebriefEntry = {
        id: targetId,
        company: company.trim(),
        role: role.trim() || defaultRole.trim(),
        interviewStage: interviewStage.trim(),
        interviewDate: interviewDate || getTodayDateInput(),
        outcome,
        notes: cleanNotes,
        lessonsSummary: data.lessonsSummary,
        createdAt: activeEntry?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      const exists = debriefs.some((d) => d.id === targetId);
      const next = exists
        ? debriefs.map((d) => (d.id === targetId ? updatedEntry : d))
        : [updatedEntry, ...debriefs];

      onUpdateDebriefs(next);
      setActiveId(targetId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to analyze interview notes'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="post-interview-debrief-section"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 text-teal-800 shrink-0 mt-0.5">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {copy.title}
              </h2>
              {debriefs.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {debriefs.length}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        {(activeEntry || notes.trim()) && (
          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{copy.newEntryBtn}</span>
          </button>
        )}
      </div>

      {/* Saved debrief history strip */}
      {debriefs.length > 0 && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="text-xs font-semibold text-slate-600">
            {copy.savedHistoryTitle}
          </div>
          <div className="flex flex-wrap gap-2">
            {debriefs.map((entry) => {
              const isActive = entry.id === activeId;
              const label =
                [entry.company, entry.role].filter(Boolean).join(' — ') ||
                entry.interviewDate;
              return (
                <div
                  key={entry.id}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs transition-colors ${
                    isActive
                      ? 'bg-teal-50 border-teal-400 text-slate-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectEntry(entry)}
                    className="text-left truncate max-w-[260px]"
                  >
                    <span>{label}</span>
                    {entry.interviewDate && (
                      <span className="ml-2 font-mono tabular-nums text-slate-400">
                        {entry.interviewDate}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    aria-label={copy.deleteBtn}
                    className="text-slate-400 hover:text-red-700 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-interview notes form */}
      <form
        onSubmit={handleGenerateLessons}
        className="pt-3 border-t border-slate-100 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="debrief-company"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.companyLabel}
            </label>
            <input
              id="debrief-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={copy.companyPlaceholder}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-role"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.roleLabel}
            </label>
            <input
              id="debrief-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-stage"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.stageLabel}
            </label>
            <input
              id="debrief-stage"
              type="text"
              value={interviewStage}
              onChange={(e) => setInterviewStage(e.target.value)}
              placeholder={copy.stagePlaceholder}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-date"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.dateLabel}
            </label>
            <input
              id="debrief-date"
              type="date"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600">
            {copy.outcomeLabel}
          </span>
          <div className="flex items-center p-1 bg-slate-100 rounded-md self-start sm:self-auto">
            {(['strong', 'mixed', 'challenging'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setOutcome(opt)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  outcome === opt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.outcomes[opt]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="debrief-notes"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            {copy.notesLabel}
          </label>
          <textarea
            id="debrief-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={copy.notesPlaceholder}
            className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-md focus:outline-none focus:border-teal-700 leading-relaxed"
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={loading || notes.trim().length < 5}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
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
      </form>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateLessons()}
            className="px-3 py-1 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded hover:bg-red-100 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* AI-Generated Key Lessons Learned Summary */}
      {activeEntry?.lessonsSummary && (
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-teal-800 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-900">
                {copy.keyLessonsTitle}
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {new Date(
                activeEntry.lessonsSummary.generatedAt
              ).toLocaleDateString()}
            </span>
          </div>

          {/* Performance headline */}
          <div className="p-3.5 bg-slate-50 rounded-md space-y-1">
            <div className="text-xs font-semibold text-slate-600">
              {copy.headlineLabel}
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              {activeEntry.lessonsSummary.headline}
            </p>
          </div>

          {/* Strengths vs Improvement areas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-teal-800">
                {copy.strengthsLabel}
              </div>
              <ul className="space-y-1.5 text-slate-700">
                {activeEntry.lessonsSummary.strengthsObserved.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-amber-800">
                {copy.improvementsLabel}
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                {activeEntry.lessonsSummary.improvementAreas.map((area, i) => (
                  <li key={i}>{area}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Numbered Key Lessons Learned + Action Steps */}
          {activeEntry.lessonsSummary.keyLessons.length > 0 && (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {activeEntry.lessonsSummary.keyLessons.map((item, idx) => (
                <div key={idx} className="py-3 space-y-1">
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-teal-800 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="font-semibold text-slate-900">
                      {item.lesson}
                    </span>
                  </div>
                  {item.actionStep && (
                    <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                      <strong className="font-semibold text-slate-700">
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
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-950">
              <strong className="font-semibold text-teal-900">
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
