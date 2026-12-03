import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertCircle,
  MessageSquareText,
  CheckCircle2,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  InterviewAnswerFeedback,
  InterviewChecklistItem,
  InterviewEmployerType,
  InterviewPrepKit,
  InterviewQuestionCategory,
  PostInterviewDebriefEntry,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { InterviewChecklistCard } from './InterviewChecklistCard.tsx';
import { MockInterviewCalendarCard } from './MockInterviewCalendarCard.tsx';
import { PostInterviewDebriefCard } from './PostInterviewDebriefCard.tsx';

interface InterviewPrepViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  interviewPrep: InterviewPrepKit | null | undefined;
  checklist: InterviewChecklistItem[];
  debriefs: PostInterviewDebriefEntry[];
  prefillRole?: string;
  prefillIndustry?: string;
  gmailToken: string | null;
  scheduledCalendarEvents: ScheduledJobEvent[];
  onGoogleSignIn: () => void;
  onAddScheduledEvents: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent: (id: string) => void;
  onSavePrepKit: (kit: InterviewPrepKit) => void;
  onUpdateChecklist: (next: InterviewChecklistItem[]) => void;
  onUpdateDebriefs: (next: PostInterviewDebriefEntry[]) => void;
  onClearPrefill?: () => void;
}

const BAKU_QUICK_ROLES = [
  'Product Manager',
  'Data Analyst',
  'Software Engineer',
  'Financial Analyst',
  'Project Manager',
  'HR Business Partner',
];

export const InterviewPrepView: React.FC<InterviewPrepViewProps> = ({
  uiLang,
  profile,
  interviewPrep,
  checklist,
  debriefs,
  prefillRole,
  prefillIndustry,
  gmailToken,
  scheduledCalendarEvents,
  onGoogleSignIn,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
  onSavePrepKit,
  onUpdateChecklist,
  onUpdateDebriefs,
  onClearPrefill,
}) => {
  const copy = UI_COPY[uiLang].interview;

  const [role, setRole] = useState(
    prefillRole || interviewPrep?.role || profile.targetRole || ''
  );
  const [industry, setIndustry] = useState(
    prefillIndustry || interviewPrep?.industry || profile.industry || ''
  );
  const [employerType, setEmployerType] = useState<InterviewEmployerType>(
    interviewPrep?.employerType || 'all'
  );
  const [language, setLanguage] = useState<DocLanguage>(
    interviewPrep?.language || uiLang
  );
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | InterviewQuestionCategory
  >('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [critiquingId, setCritiquingId] = useState<string | null>(null);
  const [critiqueError, setCritiqueError] = useState<Record<string, string>>({});

  const autoFetchedKeyRef = useRef<string>('');

  const runGenerate = async (
    targetRoleVal: string,
    targetIndustryVal: string,
    empTypeVal: InterviewEmployerType,
    docLangVal: DocLanguage
  ) => {
    const cleanRole = targetRoleVal.trim();
    if (!cleanRole || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/interview/prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: cleanRole,
          industry: targetIndustryVal.trim(),
          employerType: empTypeVal,
          language: docLangVal,
          profile,
          uiLang,
        }),
      });
      const data = (await res.json()) as {
        kit?: InterviewPrepKit;
        error?: string;
      };
      if (!res.ok || !data.kit) {
        throw new Error(data.error || 'Failed to generate interview prep kit');
      }
      onSavePrepKit(data.kit);
      const firstId = data.kit.questions[0]?.id;
      if (firstId) {
        setExpandedIds({ [firstId]: true });
      }
      setCategoryFilter('all');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error generating interview prep'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (prefillRole) {
      setRole(prefillRole);
      if (prefillIndustry !== undefined) {
        setIndustry(prefillIndustry);
      }
      const key = `prefill:${prefillRole}:${prefillIndustry || ''}`;
      if (autoFetchedKeyRef.current !== key) {
        autoFetchedKeyRef.current = key;
        void runGenerate(prefillRole, prefillIndustry || '', employerType, language);
        onClearPrefill?.();
      }
      return;
    }

    if (!interviewPrep && profile.targetRole.trim()) {
      const key = `auto:${profile.targetRole}:${uiLang}`;
      if (autoFetchedKeyRef.current !== key) {
        autoFetchedKeyRef.current = key;
        setRole(profile.targetRole);
        setIndustry(profile.industry || '');
        void runGenerate(
          profile.targetRole,
          profile.industry || '',
          employerType,
          language
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillRole, profile.targetRole]);

  useEffect(() => {
    if (interviewPrep && interviewPrep.questions.length > 0) {
      const anyOpen = Object.values(expandedIds).some(Boolean);
      if (!anyOpen) {
        setExpandedIds({ [interviewPrep.questions[0].id]: true });
      }
    }
  }, [interviewPrep, expandedIds]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGenerate(role, industry, employerType, language);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDraftChange = (questionId: string, val: string) => {
    if (!interviewPrep) return;
    onSavePrepKit({
      ...interviewPrep,
      questions: interviewPrep.questions.map((q) =>
        q.id === questionId ? { ...q, userDraftAnswer: val } : q
      ),
    });
  };

  const handleCritiqueAnswer = async (questionId: string) => {
    if (!interviewPrep || critiquingId) return;
    const item = interviewPrep.questions.find((q) => q.id === questionId);
    if (!item || !item.userDraftAnswer?.trim()) return;

    setCritiquingId(questionId);
    setCritiqueError((prev) => ({ ...prev, [questionId]: '' }));
    try {
      const res = await fetch('/api/interview/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: interviewPrep.role,
          question: item.question,
          draftAnswer: item.userDraftAnswer,
          language: interviewPrep.language,
          uiLang,
        }),
      });
      const data = (await res.json()) as {
        feedback?: InterviewAnswerFeedback;
        error?: string;
      };
      if (!res.ok || !data.feedback) {
        throw new Error(data.error || 'Failed to evaluate answer');
      }
      onSavePrepKit({
        ...interviewPrep,
        questions: interviewPrep.questions.map((q) =>
          q.id === questionId ? { ...q, aiFeedback: data.feedback } : q
        ),
      });
    } catch (err) {
      setCritiqueError((prev) => ({
        ...prev,
        [questionId]:
          err instanceof Error ? err.message : 'Critique request failed',
      }));
    } finally {
      setCritiquingId(null);
    }
  };

  const filteredQuestions = (interviewPrep?.questions || []).filter((q) =>
    categoryFilter === 'all' ? true : q.category === categoryFilter
  );

  const countByCategory = (cat: 'all' | InterviewQuestionCategory) => {
    const all = interviewPrep?.questions || [];
    return cat === 'all'
      ? all.length
      : all.filter((q) => q.category === cat).length;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {copy.pageTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{copy.pageSubtitle}</p>
      </div>

      {/* Target Role & Baku Context Controls */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="interview-role"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.targetRoleLabel}
            </label>
            <input
              id="interview-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="interview-industry"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.industryLabel}
            </label>
            <input
              id="interview-industry"
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder={copy.industryPlaceholder}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="interview-employer-type"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {copy.employerTypeLabel}
            </label>
            <select
              id="interview-employer-type"
              value={employerType}
              onChange={(e) =>
                setEmployerType(e.target.value as InterviewEmployerType)
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            >
              <option value="all">{copy.employerTypes.all}</option>
              <option value="holding_bank">
                {copy.employerTypes.holding_bank}
              </option>
              <option value="international">
                {copy.employerTypes.international}
              </option>
              <option value="tech_startup">
                {copy.employerTypes.tech_startup}
              </option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1">
              {copy.languageLabel}
            </span>
            <div className="flex items-center p-1 bg-slate-100 rounded-md h-[38px]">
              {(['az', 'ru', 'en'] as DocLanguage[]).map((langOpt) => (
                <button
                  key={langOpt}
                  type="button"
                  onClick={() => setLanguage(langOpt)}
                  className={`flex-1 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                    language === langOpt
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {langOpt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-600">
              {copy.quickRolesLabel}:
            </span>
            {BAKU_QUICK_ROLES.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => {
                  setRole(qr);
                  void runGenerate(qr, industry, employerType, language);
                }}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:border-teal-600 hover:text-teal-800 transition-colors whitespace-nowrap"
              >
                {qr}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || !role.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? copy.generating : copy.generateBtn}</span>
          </button>
        </div>
      </form>

      {!profile.targetRole.trim() && !interviewPrep && !loading && (
        <div className="px-4 py-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-600">
          {copy.profileNotice}
        </div>
      )}

      {/* Interactive Interview Preparation Checklist */}
      <InterviewChecklistCard
        uiLang={uiLang}
        items={checklist}
        onUpdateItems={onUpdateChecklist}
      />

      {/* Mock Interview Practice — Google Calendar Scheduler */}
      <MockInterviewCalendarCard
        uiLang={uiLang}
        role={role}
        industry={industry}
        employerType={employerType}
        interviewPrep={interviewPrep}
        gmailToken={gmailToken}
        scheduledEvents={scheduledCalendarEvents}
        onGoogleSignIn={onGoogleSignIn}
        onAddScheduledEvents={onAddScheduledEvents}
        onRemoveScheduledEvent={onRemoveScheduledEvent}
      />

      {/* Post-Interview Notes & AI Key Lessons Learned */}
      <PostInterviewDebriefCard
        uiLang={uiLang}
        defaultRole={role || profile.targetRole || ''}
        language={language}
        debriefs={debriefs}
        onUpdateDebriefs={onUpdateDebriefs}
      />

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4 animate-pulse">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="h-4 w-56 bg-slate-200 rounded" />
            <div className="h-3 w-full bg-slate-100 rounded" />
            <div className="h-3 w-4/5 bg-slate-100 rounded" />
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void runGenerate(role, industry, employerType, language)}
            className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded hover:bg-red-100 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* Populated Baku Interview Prep & STAR Guide */}
      {!loading && interviewPrep && (
        <div className="space-y-6">
          {/* 1. Baku Market Context & Stages */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {copy.marketBriefTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">
                  {interviewPrep.role}
                </span>
                {interviewPrep.industry && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{interviewPrep.industry}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{copy.employerTypes[interviewPrep.employerType]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {new Date(interviewPrep.generatedAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {interviewPrep.bakuMarketContext}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 text-xs">
              <div>
                <div className="font-semibold text-slate-900 mb-2">
                  {copy.stagesLabel}
                </div>
                <ol className="space-y-1.5 text-slate-700">
                  {interviewPrep.interviewStages.map((stage, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono tabular-nums font-semibold text-teal-800">
                        0{i + 1}.
                      </span>
                      <span>{stage}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <div className="font-semibold text-slate-900 mb-2">
                  {copy.competenciesLabel}
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-slate-700">
                  {interviewPrep.keyCompetencies.map((comp, i) => (
                    <li key={i}>{comp}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-slate-900 mb-2">
                  {copy.pitfallsLabel}
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-slate-700">
                  {interviewPrep.localPitfalls.map((pit, i) => (
                    <li key={i}>{pit}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* 2. STAR-Method Baku Calibration Strip */}
          {interviewPrep.starTips.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                {copy.starGuideTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 pt-2 border-t border-slate-100">
                {interviewPrep.starTips.map((tip) => (
                  <div
                    key={tip.letter}
                    className="py-3 sm:py-1 sm:px-4 first:pl-0 last:pr-0 space-y-1.5"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-base font-bold text-teal-800">
                        {tip.letter}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">
                        {tip.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {tip.bakuTip}
                    </p>
                    {tip.exampleMetric && (
                      <p className="text-xs text-slate-500 pt-1">
                        {tip.exampleMetric}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3. Typical Questions & Interactive STAR Practice */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                {copy.questionsTitle}
              </h2>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
                {(
                  [
                    'all',
                    'behavioral_star',
                    'technical_case',
                    'hr_cultural',
                  ] as const
                ).map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {copy.categories[cat]}{' '}
                      <span className="font-mono tabular-nums text-slate-400 ml-1">
                        {countByCategory(cat)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              {filteredQuestions.map((item, idx) => {
                const isOpen = Boolean(expandedIds[item.id]);
                const isCritiquing = critiquingId === item.id;
                const qCritiqueErr = critiqueError[item.id];

                return (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums font-semibold text-teal-800">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="font-medium text-slate-700">
                            {copy.categories[item.category]}
                          </span>
                          {item.aiFeedback && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{copy.strengthsLabel}</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 leading-snug">
                          {item.question}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          <strong className="font-semibold text-slate-700">
                            {copy.intentLabel}:{' '}
                          </strong>
                          <span>{item.interviewerIntent}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpand(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 self-start"
                      >
                        <span>
                          {isOpen ? copy.hideStarBtn : copy.showStarBtn}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                          <div>
                            <div className="font-semibold text-teal-800 mb-1">
                              {copy.starLabels.S}
                            </div>
                            <p className="text-slate-700 leading-relaxed">
                              {item.starFramework.situationHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 mb-1">
                              {copy.starLabels.T}
                            </div>
                            <p className="text-slate-700 leading-relaxed">
                              {item.starFramework.taskHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 mb-1">
                              {copy.starLabels.A}
                            </div>
                            <p className="text-slate-700 leading-relaxed">
                              {item.starFramework.actionHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 mb-1">
                              {copy.starLabels.R}
                            </div>
                            <p className="text-slate-700 leading-relaxed">
                              {item.starFramework.resultHint}
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
                          <strong className="font-semibold text-amber-800">
                            {copy.avoidLabel}:{' '}
                          </strong>
                          <span>{item.avoidSaying}</span>
                        </div>

                        {/* Practice Your STAR Answer */}
                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                          <label
                            htmlFor={`practice-${item.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            {copy.practiceLabel}
                          </label>
                          <textarea
                            id={`practice-${item.id}`}
                            rows={3}
                            value={item.userDraftAnswer || ''}
                            onChange={(e) =>
                              handleDraftChange(item.id, e.target.value)
                            }
                            placeholder={copy.practicePlaceholder}
                            className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                          />
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              disabled={
                                isCritiquing || !item.userDraftAnswer?.trim()
                              }
                              onClick={() => void handleCritiqueAnswer(item.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <MessageSquareText className="w-3.5 h-3.5" />
                              <span>
                                {isCritiquing
                                  ? copy.critiquing
                                  : copy.critiqueBtn}
                              </span>
                            </button>
                          </div>

                          {qCritiqueErr && (
                            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                              {qCritiqueErr}
                            </div>
                          )}

                          {item.aiFeedback && (
                            <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs text-slate-700">
                              <p className="text-slate-800 leading-relaxed">
                                {item.aiFeedback.feedback}
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <div className="font-semibold text-teal-800 mb-1">
                                    {copy.strengthsLabel}
                                  </div>
                                  <ul className="list-disc list-inside space-y-1">
                                    {item.aiFeedback.strengths.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div>
                                  <div className="font-semibold text-amber-800 mb-1">
                                    {copy.improvementsLabel}
                                  </div>
                                  <ul className="list-disc list-inside space-y-1">
                                    {item.aiFeedback.improvements.map(
                                      (imp, i) => (
                                        <li key={i}>{imp}</li>
                                      )
                                    )}
                                  </ul>
                                </div>
                              </div>
                              {item.aiFeedback.polishedExample && (
                                <div className="pt-2">
                                  <div className="font-semibold text-slate-900 mb-1">
                                    {copy.polishedLabel}
                                  </div>
                                  <p className="p-3 bg-slate-50 rounded-md text-slate-800 leading-relaxed whitespace-pre-wrap">
                                    {item.aiFeedback.polishedExample}
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && !interviewPrep && (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
          <Award className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">
            {copy.emptyTitle}
          </h2>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}
    </div>
  );
};
