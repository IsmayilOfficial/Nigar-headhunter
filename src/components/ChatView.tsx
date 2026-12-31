import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  ListTodo,
  Mic,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
  X,
  Paperclip,
  AlertCircle,
  Copy,
  Check,
  Download,
} from 'lucide-react';
import type {
  CandidateProfile,
  ChatAttachmentKind,
  ChatAttachmentUpload,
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
import {
  ALLOWED_DOCUMENT_ACCEPT,
  formatFileSize,
  readDocumentFileAsBase64,
} from '../lib/documentUpload.ts';
import { OnboardingWelcomeCard } from './OnboardingWelcomeCard.tsx';
import { TodayActionQueueCard } from './TodayActionQueueCard.tsx';
import nigarPortraitImg from '../assets/images/nigar_headhunter_portrait_1796256061080.jpg';

interface ChatViewProps {
  uiLang: UiLanguage;
  messages: ChatMessage[];
  profile: CandidateProfile;
  loading: boolean;
  onSendMessage: (text: string, attachments?: ChatAttachmentUpload[]) => void;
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

const MENU_COPY: Record<
  UiLanguage,
  {
    menuLabel: string;
    todayQueue: string;
    guidedSetup: string;
    voiceInterview: string;
    loadDemo: string;
    exitDemo: string;
    hidePanel: string;
    noTargetRole: string;
  }
> = {
  az: {
    menuLabel: 'Menyu',
    todayQueue: 'Bugünkü növbə',
    guidedSetup: '3 addımlı profil qurulumu',
    voiceInterview: 'Canlı səsli müsahibə',
    loadDemo: 'Demo məkanı aç',
    exitDemo: 'Demonu bağla',
    hidePanel: 'Gizlət',
    noTargetRole: 'Hədəf vəzifə seçilməyib',
  },
  ru: {
    menuLabel: 'Меню',
    todayQueue: 'Очередь на сегодня',
    guidedSetup: 'Быстрая настройка (3 шага)',
    voiceInterview: 'Голосовое интервью',
    loadDemo: 'Открыть демо',
    exitDemo: 'Выйти из демо',
    hidePanel: 'Скрыть',
    noTargetRole: 'Целевая роль не указана',
  },
  en: {
    menuLabel: 'Menu',
    todayQueue: 'Today Action Queue',
    guidedSetup: '3-Step Guided Setup',
    voiceInterview: 'Live Voice Interview',
    loadDemo: 'Explore Sample Demo',
    exitDemo: 'Exit Demo Mode',
    hidePanel: 'Hide',
    noTargetRole: 'No target role set',
  },
};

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
  const menuCopy = MENU_COPY[uiLang];
  const [input, setInput] = useState('');
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [checklistPanelOpen, setChecklistPanelOpen] = useState(false);
  const [queuePanelOpen, setQueuePanelOpen] = useState(false);
  const [guidedWizardOpen, setGuidedWizardOpen] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const optionsMenuRef = useRef<HTMLDivElement>(null);
  const messageNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchingMsgIds = useMemo(() => {
    if (!normalizedSearch) return [] as string[];
    return messages
      .filter((m) => m.text.toLowerCase().includes(normalizedSearch))
      .map((m) => m.id);
  }, [messages, normalizedSearch]);

  const activeMatchMsgId =
    matchingMsgIds.length > 0
      ? matchingMsgIds[Math.min(activeMatchIdx, matchingMsgIds.length - 1)]
      : null;

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [normalizedSearch]);

  useEffect(() => {
    if (!activeMatchMsgId) return;
    const node = messageNodeRefs.current[activeMatchMsgId];
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeMatchMsgId, activeMatchIdx]);

  const renderHighlightedText = (text: string, isCurrentMatch: boolean) => {
    if (!normalizedSearch) return text;
    const lowerText = text.toLowerCase();
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    let matchPos = lowerText.indexOf(normalizedSearch, cursor);
    let keyIdx = 0;
    while (matchPos !== -1) {
      if (matchPos > cursor) {
        parts.push(text.slice(cursor, matchPos));
      }
      parts.push(
        <mark
          key={`hl_${keyIdx++}`}
          className={`rounded px-0.5 ${
            isCurrentMatch
              ? 'bg-amber-300 text-slate-950'
              : 'bg-amber-100/90 text-slate-900 dark:bg-amber-500/40 dark:text-amber-50'
          }`}
        >
          {text.slice(matchPos, matchPos + normalizedSearch.length)}
        </mark>
      );
      cursor = matchPos + normalizedSearch.length;
      matchPos = lowerText.indexOf(normalizedSearch, cursor);
    }
    if (cursor < text.length) {
      parts.push(text.slice(cursor));
    }
    return parts.length > 0 ? parts : text;
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => {
        setCopiedMsgId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportChatMd = () => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const headerTitle =
      uiLang === 'az'
        ? '# NIGAR Söhbət Tarixçəsi'
        : uiLang === 'ru'
        ? '# История чата с NIGAR'
        : '# NIGAR Chat Transcript';
    const exportedLabel =
      uiLang === 'az'
        ? 'İxrac tarixi'
        : uiLang === 'ru'
        ? 'Дата экспорта'
        : 'Exported';
    const userLabel =
      uiLang === 'az' ? 'Siz' : uiLang === 'ru' ? 'Вы' : 'You';

    const sections = messages.map((m) => {
      const ts = new Date(m.timestamp).toLocaleString();
      const speaker = m.role === 'user' ? userLabel : UI_COPY[uiLang].brandTitle;
      const attachLines =
        m.attachments && m.attachments.length > 0
          ? `\n\n_${uiLang === 'az' ? 'Əlavələr' : uiLang === 'ru' ? 'Вложения' : 'Attachments'}: ${m.attachments
              .map((a) => `${a.name} (${a.kind})`)
              .join(', ')}_`
          : '';
      return `## ${speaker} · ${ts}\n\n${m.text}${attachLines}`;
    });

    const content = `${headerTitle}\n\n${exportedLabel}: ${dateKey}\n\n---\n\n${sections.join('\n\n---\n\n')}\n`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nigar_chat_${dateKey}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDismissChecklist = () => {
    setChecklistDismissed(true);
    setChecklistPanelOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!optionsMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        optionsMenuRef.current &&
        !optionsMenuRef.current.contains(e.target as Node)
      ) {
        setOptionsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOptionsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [optionsMenuOpen]);

  const [attachedFiles, setAttachedFiles] = useState<ChatAttachmentUpload[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePickFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setAttachmentError('');
    const newUploads = [...attachedFiles];
    for (const file of Array.from(files)) {
      if (newUploads.length >= 2) {
        setAttachmentError(copy.fileUpload.maxFilesError);
        break;
      }
      try {
        const encoded = await readDocumentFileAsBase64(file, uiLang);
        newUploads.push(encoded);
      } catch (err) {
        setAttachmentError(err instanceof Error ? err.message : 'File upload failed');
      }
    }
    setAttachedFiles(newUploads);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAttachmentKindChange = (index: number, kind: ChatAttachmentKind) => {
    setAttachedFiles((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, kind } : item))
    );
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== index));
    setAttachmentError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachedFiles.length === 0) || loading) return;
    const finalPrompt =
      input.trim() ||
      (attachedFiles.length > 0 ? copy.fileUpload.defaultSendPrompt : '');
    onSendMessage(finalPrompt, attachedFiles);
    setInput('');
    setAttachedFiles([]);
    setAttachmentError('');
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

  const pendingActionCount =
    dueFollowUps.length +
    drafts.filter((d) => d.status === 'pending_confirmation').length +
    interviewingJobs.length;

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem)] md:h-[calc(100vh-4rem)] max-w-4xl mx-auto w-full px-3 sm:px-6 py-2.5 gap-2">
      {/* Slim Single-Line Chat Header */}
      <header className="flex items-center justify-between gap-3 py-2 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
            {!portraitFailed ? (
              <img
                src={nigarPortraitImg}
                alt="Nigar — AI Headhunter"
                referrerPolicy="no-referrer"
                onError={() => setPortraitFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-display text-sm font-bold text-teal-700 dark:text-teal-300">
                N
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate leading-tight">
              {copy.pageTitle}
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate max-w-[200px]">
                {profile.targetRole || menuCopy.noTargetRole}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{profile.location || 'Bakı'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {messages.length > 0 && (
            <button
              id="chat-search-toggle-btn"
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setTimeout(() => searchInputRef.current?.focus(), 20);
                  } else {
                    setSearchQuery('');
                  }
                  return next;
                });
              }}
              aria-label={
                uiLang === 'az'
                  ? 'Söhbətdə axtar'
                  : uiLang === 'ru'
                  ? 'Поиск по чату'
                  : 'Search chat'
              }
              title={
                uiLang === 'az'
                  ? 'Söhbətdə axtar'
                  : uiLang === 'ru'
                  ? 'Поиск по чату'
                  : 'Search chat'
              }
              className={`inline-flex items-center justify-center p-1.5 rounded-lg border transition-colors ${
                searchOpen
                  ? 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Consolidated Dropdown Menu for Infrequently Used Options */}
          <div ref={optionsMenuRef} className="relative shrink-0">
          <button
            id="chat-options-menu-btn"
            type="button"
            onClick={() => setOptionsMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={optionsMenuOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              optionsMenuOpen
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-700 dark:border-teal-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span>{menuCopy.menuLabel}</span>
            {pendingActionCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                · {pendingActionCount}
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 opacity-70 transition-transform ${
                optionsMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {optionsMenuOpen && (
            <div
              role="menu"
              aria-label={menuCopy.menuLabel}
              className="absolute right-0 top-full mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1.5 z-30"
            >
              <button
                id="chat-menu-queue-btn"
                type="button"
                role="menuitem"
                onClick={() => {
                  setQueuePanelOpen((v) => !v);
                  setOptionsMenuOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <ListTodo className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate">{menuCopy.todayQueue}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  {queuePanelOpen ? menuCopy.hidePanel : pendingActionCount}
                </span>
              </button>

              {canShowOnboardingChecklist && (
                <button
                  id="chat-checklist-menu-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setChecklistPanelOpen((v) => !v);
                    setOptionsMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <ListChecks className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span className="truncate">{copy.onboarding.title}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    {onboardingDoneCount}/{onboardingSteps.length}
                  </span>
                </button>
              )}

              {onSaveProfile && (
                <button
                  id="chat-menu-wizard-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setGuidedWizardOpen(true);
                    setOptionsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">{menuCopy.guidedSetup}</span>
                </button>
              )}

              {onStartVoiceInterview && (
                <button
                  id="chat-menu-voice-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOptionsMenuOpen(false);
                    onStartVoiceInterview();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Mic className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">{menuCopy.voiceInterview}</span>
                </button>
              )}

              {onLoadDemo && onExitDemo && (
                <button
                  id="chat-menu-demo-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOptionsMenuOpen(false);
                    if (demoActive) {
                      onExitDemo();
                    } else {
                      onLoadDemo();
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate">
                    {demoActive ? menuCopy.exitDemo : menuCopy.loadDemo}
                  </span>
                </button>
              )}

              <button
                id="chat-menu-export-md-btn"
                type="button"
                role="menuitem"
                disabled={messages.length === 0}
                onClick={() => {
                  setOptionsMenuOpen(false);
                  handleExportChatMd();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="truncate">
                  {uiLang === 'az'
                    ? 'Söhbəti ixrac et (.md)'
                    : uiLang === 'ru'
                    ? 'Экспорт чата (.md)'
                    : 'Export chat (.md)'}
                </span>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

              <button
                id="chat-menu-reset-btn"
                type="button"
                role="menuitem"
                onClick={() => {
                  setOptionsMenuOpen(false);
                  onResetChat();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="truncate">{copy.resetChat}</span>
              </button>
            </div>
          )}
        </div>
        </div>
      </header>

      {/* Guided Setup Modal + Active Demo Mode Bar Only (no idle banner clutter) */}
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
          externalWizardOpen={guidedWizardOpen}
          onExternalWizardClose={() => setGuidedWizardOpen(false)}
          hideInlineBanner={true}
        />
      )}

      {/* Optional Today Action Queue Drawer (only shown when opened from Menu) */}
      {queuePanelOpen && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setQueuePanelOpen(false)}
            aria-label={menuCopy.hidePanel}
            className="absolute top-3 right-3 z-10 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <TodayActionQueueCard
            uiLang={uiLang}
            dueFollowUps={dueFollowUps}
            drafts={drafts}
            savedJobs={savedJobs}
            documents={documents}
            scheduledCalendarEvents={scheduledCalendarEvents}
            interviewingJobs={interviewingJobs}
            defaultCollapsed={false}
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
        </div>
      )}

      {/* In-Chat Search Bar */}
      {searchOpen && (
        <div
          id="chat-search-bar"
          data-testid="chat-search-bar"
          className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
          <input
            ref={searchInputRef}
            id="chat-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchOpen(false);
                setSearchQuery('');
              } else if (e.key === 'Enter' && matchingMsgIds.length > 0) {
                e.preventDefault();
                setActiveMatchIdx((prev) =>
                  e.shiftKey
                    ? (prev - 1 + matchingMsgIds.length) % matchingMsgIds.length
                    : (prev + 1) % matchingMsgIds.length
                );
              }
            }}
            placeholder={
              uiLang === 'az'
                ? 'Söhbətdə söz axtar...'
                : uiLang === 'ru'
                ? 'Найти сообщение в чате...'
                : 'Search messages...'
            }
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {normalizedSearch && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {matchingMsgIds.length > 0
                ? `${Math.min(activeMatchIdx + 1, matchingMsgIds.length)} / ${matchingMsgIds.length}`
                : '0 / 0'}
            </span>
          )}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={matchingMsgIds.length === 0}
              onClick={() =>
                setActiveMatchIdx(
                  (prev) =>
                    (prev - 1 + matchingMsgIds.length) % matchingMsgIds.length
                )
              }
              aria-label="Previous match"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-35 rounded"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={matchingMsgIds.length === 0}
              onClick={() =>
                setActiveMatchIdx((prev) => (prev + 1) % matchingMsgIds.length)
              }
              aria-label="Next match"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-35 rounded"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Close search"
              className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Optional Onboarding Checklist Drawer (only shown when opened from Menu) */}
      {canShowOnboardingChecklist && checklistPanelOpen && (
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

      {/* Streamlined, Borderless Conversation Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto px-1 sm:px-2 py-3">
        <div className="max-w-3xl mx-auto w-full space-y-5">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            const prevSameRole =
              index > 0 && messages[index - 1]?.role === msg.role;
            const timeLabel = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            if (isUser) {
              return (
                <div
                  key={msg.id}
                  className="group flex flex-col items-end gap-1.5"
                >
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap justify-end gap-1.5 max-w-[85%] sm:max-w-[75%]">
                      {msg.attachments.map((att, attIdx) => (
                        <div
                          key={`${att.name}-${attIdx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md"
                        >
                          <FileText className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{att.name}</span>
                          <span className="text-[10px] text-teal-700 dark:text-teal-300 font-semibold">
                            · {copy.fileUpload.kinds[att.kind] || copy.fileUpload.kinds.document}
                          </span>
                          <span className="font-mono tabular-nums text-[10px] text-slate-400">
                            {formatFileSize(att.sizeBytes)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div
                    ref={(el) => {
                      messageNodeRefs.current[msg.id] = el;
                    }}
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-slate-900 dark:bg-teal-700 text-white px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap shadow-xs ${
                      activeMatchMsgId === msg.id
                        ? 'ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-slate-950'
                        : ''
                    }`}
                  >
                    {renderHighlightedText(msg.text, activeMatchMsgId === msg.id)}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity px-1">
                    {timeLabel}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                ref={(el) => {
                  messageNodeRefs.current[msg.id] = el;
                }}
                className={`group flex items-start gap-3 rounded-lg transition-colors ${
                  activeMatchMsgId === msg.id
                    ? 'ring-2 ring-amber-400/80 bg-amber-50/40 dark:bg-amber-950/20 p-2 -mx-2'
                    : ''
                }`}
              >
                <div className="w-7 h-7 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                  {!portraitFailed ? (
                    <img
                      src={nigarPortraitImg}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-xs font-bold text-teal-700 dark:text-teal-300">
                      N
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {!prevSameRole ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {UI_COPY[uiLang].brandTitle}
                        </span>
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity font-mono tabular-nums text-[11px]">
                          · {timeLabel}
                        </span>
                      </div>
                    ) : (
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity font-mono tabular-nums text-[11px]">
                        {timeLabel}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyMessage(msg.id, msg.text)}
                      aria-label={
                        uiLang === 'az'
                          ? 'Cavabı kopyala'
                          : uiLang === 'ru'
                          ? 'Скопировать ответ'
                          : 'Copy message'
                      }
                      title={
                        uiLang === 'az'
                          ? 'Cavabı kopyala'
                          : uiLang === 'ru'
                          ? 'Скопировать ответ'
                          : 'Copy message'
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 rounded hover:bg-slate-100 dark:hover:bg-slate-800 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                          <span className="text-teal-700 dark:text-teal-300">
                            {uiLang === 'az'
                              ? 'Kopyalandı'
                              : uiLang === 'ru'
                              ? 'Скопировано'
                              : 'Copied'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>
                            {uiLang === 'az'
                              ? 'Kopyala'
                              : uiLang === 'ru'
                              ? 'Копир.'
                              : 'Copy'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-[14.5px] leading-[1.65] text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                    {renderHighlightedText(msg.text, activeMatchMsgId === msg.id)}
                  </div>

                  {/* Inline Tool Result Actions */}
                  {msg.toolEvents && msg.toolEvents.length > 0 && (
                    <div className="pt-1 space-y-2 max-w-xl">
                      {msg.toolEvents.map((ev, idx) => {
                        if (ev.toolName === 'save_profile') {
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-3 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs"
                            >
                              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 min-w-0">
                                <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                                <span className="truncate">
                                  {uiLang === 'az'
                                    ? 'Profil yeniləndi:'
                                    : uiLang === 'ru'
                                      ? 'Профиль обновлён:'
                                      : 'Profile updated:'}{' '}
                                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                                    {ev.summary}
                                  </strong>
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
                              className="flex items-center justify-between gap-3 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs"
                            >
                              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100 min-w-0">
                                <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                                <span className="font-semibold truncate">{doc.title}</span>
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
                              className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2"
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
                              className="flex items-center justify-between gap-3 px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-xs"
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

                  {/* One-click follow-up actions after CV or job posting upload */}
                  {index > 0 &&
                    messages[index - 1]?.role === 'user' &&
                    messages[index - 1]?.attachments &&
                    (messages[index - 1].attachments?.length || 0) > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {messages[index - 1].attachments?.some(
                          (a) => a.kind === 'cv'
                        ) && (
                          <>
                            <button
                              type="button"
                              onClick={() => onNavigate('profile')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md transition-colors whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>
                                {uiLang === 'ru'
                                  ? 'Импортировать CV в профиль'
                                  : uiLang === 'az'
                                  ? 'CV-ni profilə idxal et'
                                  : 'Import CV to Profile'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('documents')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>
                                {uiLang === 'ru'
                                  ? 'Открыть студию CV'
                                  : uiLang === 'az'
                                  ? 'CV studiyasını aç'
                                  : 'Open CV Studio'}
                              </span>
                            </button>
                          </>
                        )}
                        {messages[index - 1].attachments?.some(
                          (a) => a.kind === 'job_spec'
                        ) && (
                          <>
                            <button
                              type="button"
                              onClick={() => onNavigate('jobs')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Briefcase className="w-3.5 h-3.5" />
                              <span>
                                {uiLang === 'ru'
                                  ? 'Сохранить в воронку'
                                  : uiLang === 'az'
                                  ? 'Vakansiyanı yadda saxla'
                                  : 'Save to Job Pipeline'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('interview')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                              <span>
                                {UI_COPY[uiLang].nav.interview}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 py-1 pl-9">
              <span>{copy.thinking}</span>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Starter Prompts (shown only before first reply, single clean row) */}
      {messages.length <= 1 && (
        <div className="max-w-3xl mx-auto w-full flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
          {copy.quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => onSendMessage(prompt)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-teal-600 dark:hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer with PDF/DOCX/TXT/MD Drag-and-Drop & Preview Chips */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDraggingFiles) setIsDraggingFiles(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDraggingFiles(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
          void handlePickFiles(e.dataTransfer.files);
        }}
        className={`max-w-3xl mx-auto w-full flex flex-col gap-1.5 bg-white dark:bg-slate-900 border rounded-xl p-1.5 shadow-xs transition-colors shrink-0 ${
          isDraggingFiles
            ? 'border-dashed border-teal-600 dark:border-teal-400 bg-teal-50/40 dark:bg-teal-950/30'
            : 'border-slate-200 dark:border-slate-700/80 focus-within:border-teal-600 dark:focus-within:border-teal-500'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_DOCUMENT_ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => void handlePickFiles(e.target.files)}
        />

        {isDraggingFiles && (
          <div className="px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.fileUpload.dropHint}</span>
          </div>
        )}

        {attachmentError && (
          <div className="mx-1 px-2.5 py-1.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{attachmentError}</span>
            </span>
            <button
              type="button"
              onClick={() => setAttachmentError('')}
              aria-label={copy.fileUpload.removeAria}
              className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50 rounded shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {attachedFiles.length > 0 && (
          <div
            data-testid="chat-attachment-chips"
            className="flex flex-wrap items-center gap-2 px-1.5 pt-1"
          >
            {attachedFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs max-w-full"
              >
                <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="font-medium text-slate-800 dark:text-slate-100 truncate max-w-[140px]">
                  {file.name}
                </span>
                <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                  {formatFileSize(file.sizeBytes)}
                </span>
                <select
                  aria-label={copy.fileUpload.kindLabel}
                  value={file.kind}
                  onChange={(e) =>
                    handleAttachmentKindChange(idx, e.target.value as ChatAttachmentKind)
                  }
                  className="ml-0.5 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:border-teal-600"
                >
                  <option value="cv">{copy.fileUpload.kinds.cv}</option>
                  <option value="job_spec">{copy.fileUpload.kinds.job_spec}</option>
                  <option value="document">{copy.fileUpload.kinds.document}</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(idx)}
                  aria-label={copy.fileUpload.removeAria}
                  className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            id="chat-attach-file-btn"
            type="button"
            disabled={loading || attachedFiles.length >= 2}
            onClick={() => fileInputRef.current?.click()}
            title={copy.fileUpload.attachAria}
            aria-label={copy.fileUpload.attachAria}
            className="inline-flex items-center justify-center p-2 text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40 shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={copy.placeholder}
            disabled={loading}
            className="flex-1 px-2 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none bg-transparent min-w-0"
          />
          <button
            type="submit"
            disabled={loading || (!input.trim() && attachedFiles.length === 0)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{copy.send}</span>
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
