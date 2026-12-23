import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  RotateCcw,
  FileText,
  Briefcase,
  Mail,
  UserCheck,
  ExternalLink,
  CheckCircle2,
  Circle,
  ListChecks,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  ChatMessage,
  EmailDraft,
  GeneratedDocument,
  JobListing,
  ScheduledJobEvent,
  UiLanguage,
  WorkspaceTab,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { DueFollowUpItem } from '../lib/followUpNotifications.ts';
import { OnboardingWelcomeCard } from './OnboardingWelcomeCard.tsx';
import { TodayActionQueueCard } from './TodayActionQueueCard.tsx';
import bakuSkylineImg from '../assets/images/baku_career_skyline_1796256060710.jpg';
import nigarPortraitImg from '../assets/images/nigar_headhunter_portrait_1796256061080.jpg';

interface ChatViewProps {
  uiLang: UiLanguage;
  messages: ChatMessage[];
  profile: CandidateProfile;
  loading: boolean;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onSelectDocument: (docId: string) => void;
  onOpenDraftConfirm: (draft: EmailDraft) => void;
  documentsCount?: number;
  savedJobsCount?: number;
  hasPrepOrOutreach?: boolean;
  dueFollowUps?: DueFollowUpItem[];
  drafts?: EmailDraft[];
  savedJobs?: JobListing[];
  documents?: GeneratedDocument[];
  scheduledCalendarEvents?: ScheduledJobEvent[];
  interviewingJobs?: JobListing[];
  onOpenOutreach?: () => void;
  onOpenInterviewCalendar?: () => void;
  onPrepJobInterview?: (job: JobListing) => void;
  onOpenJobApplicationKit?: (job: JobListing) => void;
  onRunJobAtsMatch?: (job: JobListing) => void;
  onOpenSavedJobDrawer?: (job: JobListing) => void;
  isSignedIn?: boolean;
  demoActive?: boolean;
  onLoadDemo?: () => void;
  onExitDemo?: () => void;
  onSaveProfile?: (updated: CandidateProfile) => void;
  onGoogleSignIn?: () => void;
  onStartVoiceInterview?: () => void;
}

const ONBOARDING_DISMISSED_KEY = 'baku_career_onboarding_dismissed_v1';

export const ChatView: React.FC<ChatViewProps> = ({
  uiLang,
  messages,
  profile,
  loading,
  onSendMessage,
  onResetChat,
  onNavigate,
  onSelectDocument,
  onOpenDraftConfirm,
  documentsCount = 0,
  savedJobsCount = 0,
  hasPrepOrOutreach = false,
  dueFollowUps = [],
  drafts = [],
  savedJobs = [],
  documents = [],
  scheduledCalendarEvents = [],
  interviewingJobs = [],
  onOpenOutreach,
  onOpenInterviewCalendar,
  onPrepJobInterview,
  onOpenJobApplicationKit,
  onRunJobAtsMatch,
  onOpenSavedJobDrawer,
  isSignedIn = false,
  demoActive = false,
  onLoadDemo,
  onExitDemo,
  onSaveProfile,
  onGoogleSignIn,
  onStartVoiceInterview,
}) => {
  const copy = UI_COPY[uiLang].chat;
  const [input, setInput] = useState('');
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [skylineFailed, setSkylineFailed] = useState(false);
  const [checklistMenuOpen, setChecklistMenuOpen] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const handleDismissChecklist = () => {
    setChecklistDismissed(true);
    setChecklistMenuOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const completedFields = [
    profile.fullName,
    profile.targetRole,
    profile.industry,
    profile.yearsOfExperience,
    profile.skills.length > 0 ? 'skills' : '',
    profile.salaryExpectation,
  ].filter(Boolean).length;

  const onboardingSteps: {
    id: string;
    label: string;
    done: boolean;
    tab: WorkspaceTab;
  }[] = [
    {
      id: 'profile',
      label: copy.onboarding.steps.profile,
      done: completedFields >= 3,
      tab: 'profile',
    },
    {
      id: 'document',
      label: copy.onboarding.steps.document,
      done: documentsCount > 0,
      tab: 'documents',
    },
    {
      id: 'savedJob',
      label: copy.onboarding.steps.savedJob,
      done: savedJobsCount > 0,
      tab: 'jobs',
    },
    {
      id: 'prepOrOutreach',
      label: copy.onboarding.steps.prepOrOutreach,
      done: hasPrepOrOutreach,
      tab: 'interview',
    },
  ];

  const onboardingDoneCount = onboardingSteps.filter((s) => s.done).length;
  const canShowOnboardingChecklist =
    !checklistDismissed && onboardingDoneCount < onboardingSteps.length;

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem)] md:h-[calc(100vh-4rem)] max-w-5xl mx-auto w-full px-4 sm:px-6 py-3 gap-2.5">
      {/* Compact Editorial Header Banner */}
      <section className="relative overflow-hidden border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-900 text-white shrink-0">
        {!skylineFailed ? (
          <img
            src={bakuSkylineImg}
            alt="Baku business skyline"
            referrerPolicy="no-referrer"
            onError={() => setSkylineFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        ) : null}
        <div
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-900/65"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between gap-3 p-3 sm:px-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg overflow-hidden border border-white/25 bg-slate-800 shrink-0">
              {!portraitFailed ? (
                <img
                  src={nigarPortraitImg}
                  alt="Nigar — AI Headhunter"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-lg font-bold text-teal-300">
                  N
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                {copy.pageTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                <span className="truncate max-w-[180px]">
                  {profile.targetRole ||
                    (uiLang === 'az'
                      ? 'Hədəf vəzifə seçilməyib'
                      : uiLang === 'ru'
                      ? 'Целевая роль не указана'
                      : 'No target role set')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {completedFields}/6
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{profile.location || 'Bakı'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canShowOnboardingChecklist && (
              <button
                id="chat-checklist-menu-btn"
                type="button"
                onClick={() => setChecklistMenuOpen((v) => !v)}
                aria-expanded={checklistMenuOpen}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  checklistMenuOpen
                    ? 'bg-teal-600/30 border-teal-400/50 text-white'
                    : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/20'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">
                  {onboardingDoneCount}/{onboardingSteps.length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetChat}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-100 bg-white/10 border border-white/20 rounded-md hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.resetChat}</span>
            </button>
          </div>
        </div>
      </section>

      {onLoadDemo && onExitDemo && onSaveProfile && onGoogleSignIn && onStartVoiceInterview && (
        <OnboardingWelcomeCard
          uiLang={uiLang}
          profile={profile}
          isSignedIn={isSignedIn}
          demoActive={demoActive}
          onLoadDemo={onLoadDemo}
          onExitDemo={onExitDemo}
          onSaveProfile={onSaveProfile}
          onGoogleSignIn={onGoogleSignIn}
          onStartVoiceInterview={onStartVoiceInterview}
          onNavigate={onNavigate}
        />
      )}

      {/* Daily Today Action Queue (collapsed 1-line bar by default inside chat) */}
      <TodayActionQueueCard
        uiLang={uiLang}
        dueFollowUps={dueFollowUps}
        drafts={drafts}
        savedJobs={savedJobs}
        documents={documents}
        scheduledCalendarEvents={scheduledCalendarEvents}
        interviewingJobs={interviewingJobs}
        defaultCollapsed={true}
        onOpenOutreach={() =>
          onOpenOutreach ? onOpenOutreach() : onNavigate('outreach')
        }
        onOpenDraftConfirm={onOpenDraftConfirm}
        onOpenInterviewCalendar={() =>
          onOpenInterviewCalendar
            ? onOpenInterviewCalendar()
            : onNavigate('interview')
        }
        onPrepJobInterview={(job) =>
          onPrepJobInterview
            ? onPrepJobInterview(job)
            : onNavigate('interview')
        }
        onOpenJobApplicationKit={(job) =>
          onOpenJobApplicationKit
            ? onOpenJobApplicationKit(job)
            : onNavigate('jobs')
        }
        onRunJobAtsMatch={(job) =>
          onRunJobAtsMatch ? onRunJobAtsMatch(job) : onNavigate('documents')
        }
        onOpenSavedJobDrawer={(job) =>
          onOpenSavedJobDrawer ? onOpenSavedJobDrawer(job) : onNavigate('jobs')
        }
        onNavigate={onNavigate}
      />

      {/* Collapsible Onboarding Progress Checklist (opened from header menu button) */}
      {canShowOnboardingChecklist && checklistMenuOpen && (
        <section
          id="chat-onboarding-checklist"
          aria-label={copy.onboarding.title}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 space-y-2.5 shrink-0"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {copy.onboarding.title}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                data-testid="onboarding-progress-count"
                className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-300"
              >
                {onboardingDoneCount}/{onboardingSteps.length}
              </span>
            </div>

            <button
              id="chat-onboarding-dismiss-btn"
              type="button"
              onClick={handleDismissChecklist}
              aria-label={copy.onboarding.dismissAria}
              className="p-1 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div
            className="h-1 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <div
              className={`h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300 ${
                onboardingDoneCount === 0
                  ? 'w-0'
                  : onboardingDoneCount === 1
                  ? 'w-1/4'
                  : onboardingDoneCount === 2
                  ? 'w-1/2'
                  : onboardingDoneCount === 3
                  ? 'w-3/4'
                  : 'w-full'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {onboardingSteps.map((step) => (
              <button
                key={step.id}
                id={`onboarding-step-${step.id}`}
                type="button"
                onClick={() => onNavigate(step.tab)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-left text-xs transition-colors ${
                  step.done
                    ? 'border-teal-200 bg-teal-50/70 text-teal-900 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200'
                    : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:text-teal-300'
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={step.done ? 'line-through opacity-80 truncate' : 'truncate font-medium'}>
                  {step.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Conversation Stream (guaranteed visible height) */}
      <div className="flex-1 min-h-[260px] sm:min-h-[340px] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {msg.role === 'user'
                  ? profile.fullName ||
                    (uiLang === 'az' ? 'Siz' : uiLang === 'ru' ? 'Вы' : 'You')
                  : UI_COPY[uiLang].brandTitle}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <div
              className={`max-w-[88%] sm:max-w-[78%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-slate-900 dark:bg-teal-700 text-white'
                  : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
              }`}
            >
              {msg.text}
            </div>

            {/* Inline Tool Result Actions */}
            {msg.toolEvents && msg.toolEvents.length > 0 && (
              <div className="mt-2.5 space-y-2 w-full max-w-[88%] sm:max-w-[78%]">
                {msg.toolEvents.map((ev, idx) => {
                  if (ev.toolName === 'save_profile') {
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-3 py-2 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                      >
                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                          <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                          <span>
                            {uiLang === 'az'
                              ? 'Profil yeniləndi:'
                              : uiLang === 'ru'
                                ? 'Профиль обновлён:'
                                : 'Profile updated:'}{' '}
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">{ev.summary}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('profile')}
                          className="text-teal-700 dark:text-teal-400 font-semibold hover:underline whitespace-nowrap shrink-0"
                        >
                          {UI_COPY[uiLang].nav.profile}
                        </button>
                      </div>
                    );
                  }

                  if (ev.toolName === 'generate_cv' && ev.payload) {
                    const doc = ev.payload as GeneratedDocument;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                      >
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                          <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                          <span className="font-semibold">{doc.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDocument(doc.id);
                            onNavigate('documents');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap shrink-0"
                        >
                          {copy.openInStudio}
                        </button>
                      </div>
                    );
                  }

                  if (ev.toolName === 'search_jobs' && Array.isArray(ev.payload)) {
                    const jobs = ev.payload as JobListing[];
                    return (
                      <div
                        key={idx}
                        className="p-3 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-md space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                            <Briefcase className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                            {ev.summary}
                          </span>
                          <button
                            type="button"
                            onClick={() => onNavigate('jobs')}
                            className="text-teal-700 dark:text-teal-400 font-semibold hover:underline whitespace-nowrap shrink-0"
                          >
                            {UI_COPY[uiLang].nav.jobs}
                          </button>
                        </div>
                        {jobs.slice(0, 3).map((job) => (
                          <div
                            key={job.id}
                            className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {job.title}
                              </div>
                              <div className="text-slate-500 dark:text-slate-400 truncate">
                                {job.company} · {job.location} · {job.sourceName}
                              </div>
                            </div>
                            <a
                              href={job.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium hover:underline whitespace-nowrap shrink-0"
                            >
                              <span>{UI_COPY[uiLang].jobs.openSource}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    );
                  }

                  if (ev.toolName === 'draft_email' && ev.payload) {
                    const draft = ev.payload as EmailDraft;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 text-amber-950 dark:text-amber-200">
                          <Mail className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                          <span className="truncate">
                            <strong>{draft.to}</strong> — {draft.subject}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenDraftConfirm(draft)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap shrink-0"
                        >
                          {copy.reviewDraft}
                        </button>
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
            <span>{copy.thinking}</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Quick Prompts (compact single horizontal row when chat is fresh) */}
      {messages.length <= 2 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap shrink-0">
            {copy.quickPromptsTitle}:
          </span>
          {copy.quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => onSendMessage(prompt)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:border-teal-600 dark:hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={copy.placeholder}
          disabled={loading}
          className="flex-1 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none bg-transparent"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <span>{copy.send}</span>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
