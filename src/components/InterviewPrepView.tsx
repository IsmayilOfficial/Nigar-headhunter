import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertCircle,
  MessageSquareText,
  CheckCircle2,
  ClipboardCheck,
  Scale,
  Check,
  Copy,
  Download,
  Search,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  EmailDraft,
  FollowUpRecord,
  InterviewAnswerFeedback,
  InterviewChecklistItem,
  InterviewEmployerType,
  InterviewPrepKit,
  InterviewQuestionCategory,
  JobListing,
  PostInterviewDebriefEntry,
  SavedJobActivityEntry,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { InterviewChecklistCard } from './InterviewChecklistCard.tsx';
import { InterviewVisualCalendarCard } from './InterviewVisualCalendarCard.tsx';
import { InterviewSimulatorCard } from './InterviewSimulatorCard.tsx';
import { SalaryNegotiationSimulatorCard } from './SalaryNegotiationSimulatorCard.tsx';
import { MockInterviewCalendarCard } from './MockInterviewCalendarCard.tsx';
import { InterviewProgressChart } from './InterviewProgressChart.tsx';
import { PostInterviewDebriefCard } from './PostInterviewDebriefCard.tsx';
import { DisclosureSection } from './DisclosureSection.tsx';

interface InterviewPrepViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  interviewPrep: InterviewPrepKit | null | undefined;
  checklist: InterviewChecklistItem[];
  debriefs: PostInterviewDebriefEntry[];
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  prefillRole?: string;
  prefillIndustry?: string;
  initialSubTab?: 'prep' | 'simulator' | 'negotiation' | 'debrief' | 'calendar';
  prefillJobId?: string;
  initialVoiceMode?: boolean;
  gmailToken: string | null;
  scheduledCalendarEvents: ScheduledJobEvent[];
  onGoogleSignIn: () => void;
  onAddScheduledEvents: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent: (id: string) => void;
  onSavePrepKit: (kit: InterviewPrepKit) => void;
  onUpdateChecklist: (next: InterviewChecklistItem[]) => void;
  onUpdateDebriefs: (next: PostInterviewDebriefEntry[]) => void;
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
  onCreateThankYouDraft?: (draft: EmailDraft) => void;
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
  savedJobs,
  followUps,
  prefillRole,
  prefillIndustry,
  initialSubTab,
  prefillJobId,
  initialVoiceMode,
  gmailToken,
  scheduledCalendarEvents,
  onGoogleSignIn,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
  onSavePrepKit,
  onUpdateChecklist,
  onUpdateDebriefs,
  onAddSavedJobActivity,
  onCreateThankYouDraft,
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
  const [prepSearchQuery, setPrepSearchQuery] = useState('');
  const [copiedPrep, setCopiedPrep] = useState(false);

  const [activeSubView, setActiveSubView] = useState<
    'prep' | 'simulator' | 'negotiation' | 'debrief' | 'calendar'
  >(initialSubTab || 'prep');
  const [negotiationJobId, setNegotiationJobId] = useState<string | undefined>(
    prefillJobId
  );
  const [simulatorJobId, setSimulatorJobId] = useState<string | undefined>(
    prefillJobId
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [critiquingId, setCritiquingId] = useState<string | null>(null);
  const [critiqueError, setCritiqueError] = useState<Record<string, string>>({});
  const [selectedDebriefId, setSelectedDebriefId] = useState<string | null>(
    debriefs[0]?.id || null
  );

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
      const data = await apiJson<{
        kit?: InterviewPrepKit;
        error?: string;
      }>('/api/interview/prep', {
        method: 'POST',
        uiLang,
        body: {
          role: cleanRole,
          industry: targetIndustryVal.trim(),
          employerType: empTypeVal,
          language: docLangVal,
          profile,
          uiLang,
        },
      });
      if (!data.kit) {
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
    if (initialSubTab) {
      setActiveSubView(initialSubTab);
    }
    if (prefillJobId) {
      setNegotiationJobId(prefillJobId);
      setSimulatorJobId(prefillJobId);
    }
    if (initialSubTab === 'negotiation' || initialSubTab === 'simulator') {
      if (prefillRole) {
        setRole(prefillRole);
      }
      if (prefillIndustry !== undefined) {
        setIndustry(prefillIndustry);
      }
      onClearPrefill?.();
      return;
    }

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

    if (activeSubView === 'prep' && !interviewPrep && profile.targetRole.trim()) {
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
  }, [prefillRole, initialSubTab, prefillJobId, profile.targetRole, activeSubView]);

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
    recordDailyActivity('interview');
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

    recordDailyActivity('interview');
    setCritiquingId(questionId);
    setCritiqueError((prev) => ({ ...prev, [questionId]: '' }));
    try {
      const data = await apiJson<{
        feedback?: InterviewAnswerFeedback;
        error?: string;
      }>('/api/interview/feedback', {
        method: 'POST',
        uiLang,
        body: {
          role: interviewPrep.role,
          question: item.question,
          draftAnswer: item.userDraftAnswer,
          language: interviewPrep.language,
          uiLang,
        },
      });
      if (!data.feedback) {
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

  const normalizedPrepQuery = prepSearchQuery.trim().toLowerCase();
  const filteredQuestions = (interviewPrep?.questions || []).filter((q) => {
    if (categoryFilter !== 'all' && q.category !== categoryFilter) return false;
    if (!normalizedPrepQuery) return true;
    const haystack = [
      q.question,
      q.interviewerIntent,
      q.starFramework.situationHint,
      q.starFramework.taskHint,
      q.starFramework.actionHint,
      q.starFramework.resultHint,
      q.avoidSaying,
      q.userDraftAnswer || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedPrepQuery);
  });

  const buildPrepKitMarkdown = (): string => {
    if (!interviewPrep) return '';
    const lines: string[] = [
      `# ${copy.pageTitle}: ${interviewPrep.role}`,
      `${interviewPrep.industry ? `**Industry:** ${interviewPrep.industry}` : ''}`,
      interviewPrep.bakuMarketContext ? `\n## Market Context\n${interviewPrep.bakuMarketContext}` : '',
    ];
    if (interviewPrep.interviewStages.length > 0) {
      lines.push(
        `\n## Interview Stages`,
        ...interviewPrep.interviewStages.map((s, i) => `${i + 1}. ${s}`)
      );
    }
    if (interviewPrep.keyCompetencies.length > 0) {
      lines.push(
        `\n## Key Competencies`,
        ...interviewPrep.keyCompetencies.map((c) => `- ${c}`)
      );
    }
    if (interviewPrep.localPitfalls.length > 0) {
      lines.push(
        `\n## Pitfalls to Avoid`,
        ...interviewPrep.localPitfalls.map((p) => `- ${p}`)
      );
    }
    if (interviewPrep.starTips.length > 0) {
      lines.push(
        `\n## STAR Framework Tips`,
        ...interviewPrep.starTips.map(
          (t) => `- **${t.letter} — ${t.title}:** ${t.bakuTip}${t.exampleMetric ? ` *(e.g. ${t.exampleMetric})*` : ''}`
        )
      );
    }
    lines.push(`\n## ${copy.questionsTitle}`);
    for (const [idx, q] of interviewPrep.questions.entries()) {
      lines.push(
        `\n### ${idx + 1}. ${q.question}`,
        `*${copy.categories[q.category]}*`,
        `**${copy.intentLabel}:** ${q.interviewerIntent}`,
        `- **${copy.starLabels.S}:** ${q.starFramework.situationHint}`,
        `- **${copy.starLabels.T}:** ${q.starFramework.taskHint}`,
        `- **${copy.starLabels.A}:** ${q.starFramework.actionHint}`,
        `- **${copy.starLabels.R}:** ${q.starFramework.resultHint}`,
        `- **${copy.avoidLabel}:** ${q.avoidSaying}`
      );
      if (q.userDraftAnswer?.trim()) {
        lines.push(`\n**My Draft Answer:**\n${q.userDraftAnswer.trim()}`);
      }
      if (q.aiFeedback) {
        lines.push(`\n**Feedback:** ${q.aiFeedback.feedback}`);
        if (q.aiFeedback.strengths.length > 0) {
          lines.push(
            `**${copy.strengthsLabel}:** ${q.aiFeedback.strengths.join('; ')}`
          );
        }
        if (q.aiFeedback.improvements.length > 0) {
          lines.push(
            `**${copy.improvementsLabel}:** ${q.aiFeedback.improvements.join('; ')}`
          );
        }
        if (q.aiFeedback.polishedExample.trim()) {
          lines.push(
            `**Polished Example:** ${q.aiFeedback.polishedExample.trim()}`
          );
        }
      }
    }
    return lines.filter((line) => line !== '').join('\n');
  };

  const handleCopyPrepKit = async () => {
    const md = buildPrepKitMarkdown();
    if (!md) return;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedPrep(true);
      window.setTimeout(() => setCopiedPrep(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const handleDownloadPrepKit = () => {
    const md = buildPrepKitMarkdown();
    if (!md || !interviewPrep) return;
    const safeRole = (interviewPrep.role || 'interview')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `interview_prep_${safeRole || 'kit'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const countByCategory = (cat: 'all' | InterviewQuestionCategory) => {
    const all = interviewPrep?.questions || [];
    return cat === 'all'
      ? all.length
      : all.filter((q) => q.category === cat).length;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {copy.pageSubtitle}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={copy.pageTitle}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
        >
          <button
            id="interview-view-tab-prep"
            type="button"
            role="tab"
            aria-selected={activeSubView === 'prep'}
            onClick={() => setActiveSubView('prep')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeSubView === 'prep'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{copy.viewTabs.prep}</span>
          </button>

          <button
            id="interview-view-tab-simulator"
            type="button"
            role="tab"
            aria-selected={activeSubView === 'simulator'}
            onClick={() => setActiveSubView('simulator')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeSubView === 'simulator'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>{copy.viewTabs.simulator}</span>
          </button>

          <button
            id="interview-view-tab-negotiation"
            type="button"
            role="tab"
            aria-selected={activeSubView === 'negotiation'}
            onClick={() => setActiveSubView('negotiation')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeSubView === 'negotiation'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{copy.viewTabs.negotiation}</span>
          </button>

          <button
            id="interview-view-tab-debrief"
            type="button"
            role="tab"
            aria-selected={activeSubView === 'debrief'}
            onClick={() => setActiveSubView('debrief')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeSubView === 'debrief'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{copy.viewTabs.debrief}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 ml-0.5">
              {debriefs.length}
            </span>
          </button>

          <button
            id="interview-view-tab-calendar"
            type="button"
            role="tab"
            aria-selected={activeSubView === 'calendar'}
            onClick={() => setActiveSubView('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeSubView === 'calendar'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{copy.viewTabs.calendar}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 ml-0.5">
              {scheduledCalendarEvents.length}
            </span>
          </button>
        </div>
      </div>

      {activeSubView === 'simulator' && (
        <InterviewSimulatorCard
          uiLang={uiLang}
          defaultRole={role || profile.targetRole || ''}
          defaultIndustry={industry || profile.industry || ''}
          defaultLanguage={language}
          initialVoiceMode={Boolean(initialVoiceMode)}
          savedJobs={savedJobs}
          prefillJobId={simulatorJobId}
          onAddSavedJobActivity={onAddSavedJobActivity}
        />
      )}

      {activeSubView === 'negotiation' && (
        <SalaryNegotiationSimulatorCard
          uiLang={uiLang}
          profile={profile}
          savedJobs={savedJobs}
          defaultRole={role || profile.targetRole || ''}
          defaultLanguage={language}
          prefillJobId={negotiationJobId}
          onAddSavedJobActivity={onAddSavedJobActivity}
        />
      )}

      {activeSubView === 'debrief' && (
        <div className="space-y-6">
          <InterviewChecklistCard
            uiLang={uiLang}
            items={checklist}
            onUpdateItems={onUpdateChecklist}
          />

          <DisclosureSection
            id="interview-progress-disclosure"
            title={
              uiLang === 'az'
                ? 'Müsahibə irəliləyiş qrafiki (D3)'
                : uiLang === 'ru'
                ? 'График прогресса интервью (D3)'
                : 'Interview Progress Analytics (D3)'
            }
            subtitle={
              uiLang === 'az'
                ? 'Zamanla performans balınızın (1–5) dinamikası'
                : uiLang === 'ru'
                ? 'Динамика вашей оценки выступлений (1–5)'
                : 'Track your 1–5 debrief performance trend over time'
            }
            badge={debriefs.length > 0 ? `${debriefs.length}` : undefined}
            defaultOpen={debriefs.length > 0}
          >
            <InterviewProgressChart
              uiLang={uiLang}
              debriefs={debriefs}
              selectedDebriefId={selectedDebriefId}
              onSelectDebrief={(id) => {
                setSelectedDebriefId(id);
                const el = document.getElementById('post-interview-debrief-section');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
              }}
            />
          </DisclosureSection>

          <PostInterviewDebriefCard
            uiLang={uiLang}
            defaultRole={role || profile.targetRole || ''}
            candidateName={profile.fullName || ''}
            language={language}
            debriefs={debriefs}
            savedJobs={savedJobs}
            activeId={selectedDebriefId}
            onActiveIdChange={setSelectedDebriefId}
            onUpdateDebriefs={onUpdateDebriefs}
            onAddSavedJobActivity={onAddSavedJobActivity}
            onCreateThankYouDraft={onCreateThankYouDraft}
          />
        </div>
      )}

      {activeSubView === 'calendar' && (
        <div className="space-y-6">
          <InterviewVisualCalendarCard
            uiLang={uiLang}
            savedJobs={savedJobs}
            followUps={followUps}
            scheduledEvents={scheduledCalendarEvents}
            gmailToken={gmailToken}
            onAddScheduledEvents={onAddScheduledEvents}
            onRemoveScheduledEvent={onRemoveScheduledEvent}
            onSelectRoleForPrep={(targetRoleVal, targetCompanyVal) => {
              setRole(targetRoleVal);
              if (targetCompanyVal) {
                setIndustry(targetCompanyVal);
              }
              setActiveSubView('prep');
              void runGenerate(
                targetRoleVal,
                targetCompanyVal || industry,
                employerType,
                language
              );
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <DisclosureSection
            id="mock-calendar-disclosure"
            title={
              uiLang === 'az'
                ? 'Sınaq müsahibə sessiyası planla'
                : uiLang === 'ru'
                ? 'Запланировать тренировочное интервью'
                : 'Book a Mock Interview Practice Slot'
            }
            subtitle={
              uiLang === 'az'
                ? 'Google Calendar-da 30 / 45 / 60 dəqiqəlik boş vaxt tapın'
                : uiLang === 'ru'
                ? 'Подберите свободный слот 30 / 45 / 60 мин в Google Календаре'
                : 'Find open 30 / 45 / 60 min practice blocks on Google Calendar'
            }
          >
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
          </DisclosureSection>
        </div>
      )}

      {activeSubView === 'prep' && (
        <>
      {/* Target Role & Baku Context Controls */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="interview-role"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.targetRoleLabel}
            </label>
            <input
              id="interview-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="interview-industry"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.industryLabel}
            </label>
            <input
              id="interview-industry"
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder={copy.industryPlaceholder}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="interview-employer-type"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.employerTypeLabel}
            </label>
            <select
              id="interview-employer-type"
              value={employerType}
              onChange={(e) =>
                setEmployerType(e.target.value as InterviewEmployerType)
              }
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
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
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {copy.languageLabel}
            </span>
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md h-[38px]">
              {(['az', 'ru', 'en'] as DocLanguage[]).map((langOpt) => (
                <button
                  key={langOpt}
                  type="button"
                  onClick={() => setLanguage(langOpt)}
                  className={`flex-1 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                    language === langOpt
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {langOpt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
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
                className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:border-teal-600 dark:hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
              >
                {qr}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || !role.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? copy.generating : copy.generateBtn}</span>
          </button>
        </div>
      </form>

      {!profile.targetRole.trim() && !interviewPrep && !loading && (
        <div className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-600 dark:text-slate-400">
          {copy.profileNotice}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4 animate-pulse">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <div className="h-4 w-56 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
            <div className="h-3 w-4/5 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-900 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void runGenerate(role, industry, employerType, language)}
            className="px-3 py-1.5 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-900/50 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* Populated Baku Interview Prep & STAR Guide */}
      {!loading && interviewPrep && (
        <div className="space-y-6">
          {/* 1. Baku Market Context & Stages */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.marketBriefTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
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

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {interviewPrep.bakuMarketContext}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  {copy.stagesLabel}
                </div>
                <ol className="space-y-1.5 text-slate-700 dark:text-slate-300">
                  {interviewPrep.interviewStages.map((stage, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-400">
                        0{i + 1}.
                      </span>
                      <span>{stage}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  {copy.competenciesLabel}
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300">
                  {interviewPrep.keyCompetencies.map((comp, i) => (
                    <li key={i}>{comp}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  {copy.pitfallsLabel}
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300">
                  {interviewPrep.localPitfalls.map((pit, i) => (
                    <li key={i}>{pit}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* 2. STAR-Method Baku Calibration Strip */}
          {interviewPrep.starTips.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.starGuideTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 pt-2 border-t border-slate-100 dark:border-slate-800">
                {interviewPrep.starTips.map((tip) => (
                  <div
                    key={tip.letter}
                    className="py-3 sm:py-1 sm:px-4 first:pl-0 last:pr-0 space-y-1.5"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-base font-bold text-teal-800 dark:text-teal-400">
                        {tip.letter}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {tip.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {tip.bakuTip}
                    </p>
                    {tip.exampleMetric && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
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
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {copy.questionsTitle}
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyPrepKit()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {copiedPrep ? (
                      <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedPrep
                        ? uiLang === 'az'
                          ? 'Kopyalandı'
                          : uiLang === 'ru'
                          ? 'Скопировано'
                          : 'Copied'
                        : uiLang === 'az'
                        ? 'Hamısını kopyala'
                        : uiLang === 'ru'
                        ? 'Копировать всё'
                        : 'Copy All'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPrepKit}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {uiLang === 'az'
                        ? '.md yüklə'
                        : uiLang === 'ru'
                        ? 'Скачать .md'
                        : 'Download .md'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start">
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
                            ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {copy.categories[cat]}{' '}
                        <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 ml-1">
                          {countByCategory(cat)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={prepSearchQuery}
                    onChange={(e) => setPrepSearchQuery(e.target.value)}
                    placeholder={
                      uiLang === 'az'
                        ? 'Suallarda axtar...'
                        : uiLang === 'ru'
                        ? 'Поиск по вопросам...'
                        : 'Search questions...'
                    }
                    aria-label={
                      uiLang === 'az'
                        ? 'Suallarda axtar'
                        : uiLang === 'ru'
                        ? 'Поиск по вопросам'
                        : 'Search questions'
                    }
                    className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  {prepSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setPrepSearchQuery('')}
                      aria-label={uiLang === 'az' ? 'Təmizlə' : uiLang === 'ru' ? 'Очистить' : 'Clear'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {filteredQuestions.length === 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {uiLang === 'az'
                    ? 'Axtarışa uyğun sual tapılmadı.'
                    : uiLang === 'ru'
                    ? 'Вопросы по вашему запросу не найдены.'
                    : 'No interview questions match your search.'}
                </div>
              )}
              {filteredQuestions.map((item, idx) => {
                const isOpen = Boolean(expandedIds[item.id]);
                const isCritiquing = critiquingId === item.id;
                const qCritiqueErr = critiqueError[item.id];

                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-400">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {copy.categories[item.category]}
                          </span>
                          {item.aiFeedback && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{copy.strengthsLabel}</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.question}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <strong className="font-semibold text-slate-700 dark:text-slate-200">
                            {copy.intentLabel}:{' '}
                          </strong>
                          <span>{item.interviewerIntent}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpand(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 self-start"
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
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                          <div>
                            <div className="font-semibold text-teal-800 dark:text-teal-400 mb-1">
                              {copy.starLabels.S}
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                              {item.starFramework.situationHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 dark:text-teal-400 mb-1">
                              {copy.starLabels.T}
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                              {item.starFramework.taskHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 dark:text-teal-400 mb-1">
                              {copy.starLabels.A}
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                              {item.starFramework.actionHint}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-teal-800 dark:text-teal-400 mb-1">
                              {copy.starLabels.R}
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                              {item.starFramework.resultHint}
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                          <strong className="font-semibold text-amber-800 dark:text-amber-300">
                            {copy.avoidLabel}:{' '}
                          </strong>
                          <span>{item.avoidSaying}</span>
                        </div>

                        {/* Practice Your STAR Answer */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <label
                            htmlFor={`practice-${item.id}`}
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                          />
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              disabled={
                                isCritiquing || !item.userDraftAnswer?.trim()
                              }
                              onClick={() => void handleCritiqueAnswer(item.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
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
                            <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded text-xs text-red-800 dark:text-red-300">
                              {qCritiqueErr}
                            </div>
                          )}

                          {item.aiFeedback && (
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                                {item.aiFeedback.feedback}
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <div className="font-semibold text-teal-800 dark:text-teal-400 mb-1">
                                    {copy.strengthsLabel}
                                  </div>
                                  <ul className="list-disc list-inside space-y-1">
                                    {item.aiFeedback.strengths.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div>
                                  <div className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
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
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                                    {copy.polishedLabel}
                                  </div>
                                  <p className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-md text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-2">
          <Award className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}
        </>
      )}
    </div>
  );
};
