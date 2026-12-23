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
  Calendar,
  Clock,
  ArrowRight,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  ChatMessage,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobListing,
  ScheduledJobEvent,
  UiLanguage,
  WorkspaceTab,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { DueFollowUpItem } from '../lib/followUpNotifications.ts';
import { OnboardingWelcomeCard } from './OnboardingWelcomeCard.tsx';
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
  scheduledCalendarEvents?: ScheduledJobEvent[];
  interviewingJobs?: JobListing[];
  onOpenOutreach?: () => void;
  onOpenInterviewCalendar?: () => void;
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
  scheduledCalendarEvents = [],
  interviewingJobs = [],
  onOpenOutreach,
  onOpenInterviewCalendar,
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
  const showOnboardingChecklist =
    !checklistDismissed && onboardingDoneCount < onboardingSteps.length;

  const nowMs = Date.now();
  const upcomingEvents = scheduledCalendarEvents
    .filter((ev) => {
      const ts = new Date(ev.startIso).getTime();
      return Number.isFinite(ts) && ts >= nowMs - 2 * 60 * 60 * 1000;
    })
    .sort((a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime())
    .slice(0, 3);

  const visibleDueFollowUps = dueFollowUps.slice(0, 3);
  const showInterviewingFallback =
    upcomingEvents.length === 0 && interviewingJobs.length > 0;
  const hasPriorities =
    visibleDueFollowUps.length > 0 ||
    upcomingEvents.length > 0 ||
    showInterviewingFallback;

  const formatEventWhen = (iso: string): string => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    const today = new Date();
    const isToday =
      dt.getFullYear() === today.getFullYear() &&
      dt.getMonth() === today.getMonth() &&
      dt.getDate() === today.getDate();
    const tomorrow = new Date(today.getTime() + 86400000);
    const isTomorrow =
      dt.getFullYear() === tomorrow.getFullYear() &&
      dt.getMonth() === tomorrow.getMonth() &&
      dt.getDate() === tomorrow.getDate();
    const timeStr = dt.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (isToday) return `${copy.priorities.todayBadge} · ${timeStr}`;
    if (isTomorrow) return `${copy.priorities.tomorrowBadge} · ${timeStr}`;
    return `${dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })} · ${timeStr}`;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-5xl mx-auto w-full px-4 sm:px-6 py-4 gap-4">
      {/* Editorial Header Banner with Nigar Portrait & Baku Skyline */}
      <section className="relative overflow-hidden border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-900 text-white shrink-0">
        {!skylineFailed ? (
          <img
            src={bakuSkylineImg}
            alt="Baku business skyline"
            referrerPolicy="no-referrer"
            onError={() => setSkylineFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
        ) : null}
        <div
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-900/65"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden border border-white/25 bg-slate-800 shrink-0">
              {!portraitFailed ? (
                <img
                  src={nigarPortraitImg}
                  alt="Nigar — AI Headhunter"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-xl font-bold text-teal-300">
                  N
                </div>
              )}
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {copy.pageTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-1">
                <span>
                  {profile.targetRole ||
                    (uiLang === 'az'
                      ? 'Hədəf vəzifə seçilməyib'
                      : uiLang === 'ru'
                      ? 'Целевая роль не указана'
                      : 'No target role set')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {uiLang === 'az'
                    ? `Profil: ${completedFields}/6 bölmə`
                    : uiLang === 'ru'
                    ? `Профиль: ${completedFields}/6 полей`
                    : `Profile: ${completedFields}/6 fields`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{profile.location || 'Bakı'}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetChat}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 border border-white/20 rounded-md hover:bg-white/20 transition-colors self-start sm:self-center whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetChat}</span>
          </button>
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

      {/* Today's Priorities Strip: Overdue Follow-ups & Upcoming Interviews */}
      {hasPriorities && (
        <section
          id="chat-todays-priorities"
          aria-label={copy.priorities.title}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 space-y-2.5 shrink-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {copy.priorities.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
              {visibleDueFollowUps.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenOutreach ? onOpenOutreach() : onNavigate('outreach')
                  }
                  className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap"
                >
                  <span>{copy.priorities.openOutreachBtn}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
              {(upcomingEvents.length > 0 || showInterviewingFallback) && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenInterviewCalendar
                      ? onOpenInterviewCalendar()
                      : onNavigate('interview')
                  }
                  className="inline-flex items-center gap-1 text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap"
                >
                  <span>{copy.priorities.openCalendarBtn}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleDueFollowUps.length > 0 && (
              <div
                data-testid="priorities-overdue-group"
                className="space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.priorities.overdueLabel}</span>
                  <span className="font-mono tabular-nums text-amber-700/80 dark:text-amber-400/80">
                    ({dueFollowUps.length})
                  </span>
                </div>
                <div className="space-y-1">
                  {visibleDueFollowUps.map((item) => (
                    <button
                      key={item.record.id}
                      type="button"
                      onClick={() =>
                        onOpenOutreach
                          ? onOpenOutreach()
                          : onNavigate('outreach')
                      }
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs rounded border border-amber-200/80 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                    >
                      <span className="min-w-0 truncate font-medium text-slate-900 dark:text-slate-100">
                        {item.record.company} · {item.record.role}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                        {item.daysOverdue > 0
                          ? `${item.daysOverdue}${copy.priorities.overdueSuffix}`
                          : copy.priorities.dueTodayBadge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(upcomingEvents.length > 0 || showInterviewingFallback) && (
              <div
                data-testid="priorities-upcoming-group"
                className="space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.priorities.upcomingLabel}</span>
                  <span className="font-mono tabular-nums text-teal-700/80 dark:text-teal-400/80">
                    ({upcomingEvents.length > 0 ? upcomingEvents.length : interviewingJobs.length})
                  </span>
                </div>
                <div className="space-y-1">
                  {upcomingEvents.length > 0
                    ? upcomingEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            onOpenInterviewCalendar
                              ? onOpenInterviewCalendar()
                              : onNavigate('interview')
                          }
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs rounded border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/40 dark:bg-teal-950/25 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                        >
                          <span className="min-w-0 truncate font-medium text-slate-900 dark:text-slate-100">
                            {ev.company || ev.jobTitle || ev.summary}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-800 dark:text-teal-300 shrink-0">
                            {formatEventWhen(ev.startIso)}
                          </span>
                        </button>
                      ))
                    : interviewingJobs.slice(0, 3).map((job) => (
                        <button
                          key={job.sourceUrl}
                          type="button"
                          onClick={() =>
                            onOpenInterviewCalendar
                              ? onOpenInterviewCalendar()
                              : onNavigate('interview')
                          }
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs rounded border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/40 dark:bg-teal-950/25 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                        >
                          <span className="min-w-0 truncate font-medium text-slate-900 dark:text-slate-100">
                            {job.company} · {job.title}
                          </span>
                          <span className="text-[11px] font-medium text-teal-800 dark:text-teal-300 shrink-0">
                            {copy.priorities.interviewingStageHint}
                          </span>
                        </button>
                      ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Compact Onboarding Progress Checklist */}
      {showOnboardingChecklist && (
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

      {/* Conversation Stream */}
      <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-6 space-y-5">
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

      {/* Quick Prompts (shown smoothly when chat is fresh) */}
      {messages.length <= 2 && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            {copy.quickPromptsTitle}:
          </span>
          {copy.quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => onSendMessage(prompt)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:border-teal-600 dark:hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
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
