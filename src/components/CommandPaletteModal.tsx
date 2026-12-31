import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Compass,
  FileText,
  History,
  Mail,
  MessageSquare,
  Moon,
  PackageCheck,
  Printer,
  Scale,
  ScanSearch,
  Search,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import type {
  JobListing,
  ThemeMode,
  UiLanguage,
  WorkspaceTab,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface CommandPaletteModalProps {
  open: boolean;
  uiLang: UiLanguage;
  theme: ThemeMode;
  savedJobs: JobListing[];
  onClose: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: UiLanguage) => void;
  onTriggerDraftEmail: (job?: JobListing) => void;
  onTriggerAtsMatch: (job?: JobListing) => void;
  onTriggerTailorCv: (job?: JobListing) => void;
  onTriggerInterviewPrep: (job?: JobListing) => void;
  onTriggerNegotiateSalary: (job?: JobListing) => void;
  onOpenWeeklyReport: () => void;
  onOpenJobTimeline: (job: JobListing) => void;
  onOpenJobIntel?: (job: JobListing) => void;
  onOpenJobApplyKit?: (job: JobListing) => void;
}

interface PaletteCommandItem {
  id: string;
  group: 'ai' | 'nav' | 'tools';
  title: string;
  subtitle?: string;
  keywords: string;
  icon: typeof Sparkles;
  shortcut?: string;
  onExecute: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  uiLang,
  theme,
  savedJobs,
  onClose,
  onNavigate,
  onToggleTheme,
  onChangeLanguage,
  onTriggerDraftEmail,
  onTriggerAtsMatch,
  onTriggerTailorCv,
  onTriggerInterviewPrep,
  onTriggerNegotiateSalary,
  onOpenWeeklyReport,
  onOpenJobTimeline,
  onOpenJobIntel,
  onOpenJobApplyKit,
}) => {
  const copy = UI_COPY[uiLang];
  const paletteCopy = copy.commandPalette;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [open]);

  const commands = useMemo<PaletteCommandItem[]>(() => {
    const firstActiveJob =
      savedJobs.find(
        (j) =>
          j.applicationStatus === 'interviewing' ||
          j.applicationStatus === 'offer' ||
          j.applicationStatus === 'applied'
      ) || savedJobs[0];

    return [
      {
        id: 'ai-draft-email',
        group: 'ai',
        title: paletteCopy.actions.draftEmailTitle,
        subtitle: firstActiveJob
          ? `${paletteCopy.actions.draftEmailDesc} · ${firstActiveJob.company}`
          : paletteCopy.actions.draftEmailDesc,
        keywords: 'draft email outreach gmail write cover message ai',
        icon: Mail,
        onExecute: () => {
          onClose();
          onTriggerDraftEmail(firstActiveJob);
        },
      },
      {
        id: 'ai-ats-match',
        group: 'ai',
        title: paletteCopy.actions.atsMatchTitle,
        subtitle: firstActiveJob
          ? `${paletteCopy.actions.atsMatchDesc} · ${firstActiveJob.title}`
          : paletteCopy.actions.atsMatchDesc,
        keywords: 'ats resume cv match score keywords ai',
        icon: ScanSearch,
        onExecute: () => {
          onClose();
          onTriggerAtsMatch(firstActiveJob);
        },
      },
      {
        id: 'ai-tailor-cv',
        group: 'ai',
        title: paletteCopy.actions.tailorCvTitle,
        subtitle: paletteCopy.actions.tailorCvDesc,
        keywords: 'cv resume generate create tailor studio ai',
        icon: FileText,
        onExecute: () => {
          onClose();
          onTriggerTailorCv(firstActiveJob);
        },
      },
      {
        id: 'ai-interview-prep',
        group: 'ai',
        title: paletteCopy.actions.interviewPrepTitle,
        subtitle: paletteCopy.actions.interviewPrepDesc,
        keywords: 'interview prep star questions mock simulator ai',
        icon: Award,
        onExecute: () => {
          onClose();
          onTriggerInterviewPrep(firstActiveJob);
        },
      },
      {
        id: 'ai-negotiate-salary',
        group: 'ai',
        title: paletteCopy.actions.negotiateSalaryTitle,
        subtitle: paletteCopy.actions.negotiateSalaryDesc,
        keywords: 'salary negotiation simulator offer compensation counter ai',
        icon: Scale,
        onExecute: () => {
          onClose();
          onTriggerNegotiateSalary(firstActiveJob);
        },
      },
      {
        id: 'ai-ask-nigar',
        group: 'ai',
        title: paletteCopy.actions.askNigarTitle,
        subtitle: paletteCopy.actions.askNigarDesc,
        keywords: 'chat nigar ai assistant headhunter home',
        icon: MessageSquare,
        onExecute: () => {
          onClose();
          onNavigate('chat');
        },
      },
      {
        id: 'ai-weekly-report',
        group: 'ai',
        title: paletteCopy.actions.weeklyReportTitle,
        subtitle: paletteCopy.actions.weeklyReportDesc,
        keywords: 'weekly report print pdf insights summary status export',
        icon: Printer,
        onExecute: () => {
          onClose();
          onOpenWeeklyReport();
        },
      },
      {
        id: 'nav-profile',
        group: 'nav',
        title: copy.nav.profile,
        keywords: 'profile dossier skills experience linkedin',
        icon: User,
        onExecute: () => {
          onClose();
          onNavigate('profile');
        },
      },
      {
        id: 'nav-documents',
        group: 'nav',
        title: copy.nav.documents,
        keywords: 'documents cv letters history ats',
        icon: FileText,
        onExecute: () => {
          onClose();
          onNavigate('documents');
        },
      },
      {
        id: 'nav-jobs',
        group: 'nav',
        title: copy.nav.jobs,
        keywords: 'jobs kanban pipeline search saved compare',
        icon: Briefcase,
        onExecute: () => {
          onClose();
          onNavigate('jobs');
        },
      },
      {
        id: 'nav-outreach',
        group: 'nav',
        title: copy.nav.outreach,
        keywords: 'outreach gmail inbox drafts followups templates',
        icon: Mail,
        onExecute: () => {
          onClose();
          onNavigate('outreach');
        },
      },
      {
        id: 'nav-insights',
        group: 'nav',
        title: copy.nav.insights,
        keywords: 'insights salary breakdown growth timeline analytics',
        icon: Compass,
        onExecute: () => {
          onClose();
          onNavigate('insights');
        },
      },
      {
        id: 'tool-theme',
        group: 'tools',
        title: paletteCopy.actions.toggleThemeTitle,
        keywords: 'theme dark light mode appearance',
        icon: theme === 'dark' ? Sun : Moon,
        onExecute: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'tool-lang-en',
        group: 'tools',
        title: 'Switch UI to English (EN)',
        keywords: 'language english en switch',
        icon: Sparkles,
        onExecute: () => {
          onChangeLanguage('en');
          onClose();
        },
      },
      {
        id: 'tool-lang-az',
        group: 'tools',
        title: 'Azərbaycan dilinə keç (AZ)',
        keywords: 'language azerbaijani az switch',
        icon: Sparkles,
        onExecute: () => {
          onChangeLanguage('az');
          onClose();
        },
      },
      {
        id: 'tool-lang-ru',
        group: 'tools',
        title: 'Переключить на русский (RU)',
        keywords: 'language russian ru switch',
        icon: Sparkles,
        onExecute: () => {
          onChangeLanguage('ru');
          onClose();
        },
      },
    ];
  }, [
    copy.nav,
    paletteCopy,
    savedJobs,
    theme,
    onClose,
    onTriggerDraftEmail,
    onTriggerAtsMatch,
    onTriggerTailorCv,
    onTriggerInterviewPrep,
    onTriggerNegotiateSalary,
    onNavigate,
    onOpenWeeklyReport,
    onToggleTheme,
    onChangeLanguage,
  ]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCommands = useMemo(() => {
    if (!normalizedQuery) return commands;
    return commands.filter((cmd) => {
      const hay = `${cmd.title} ${cmd.subtitle || ''} ${cmd.keywords}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [commands, normalizedQuery]);

  const filteredJobs = useMemo(() => {
    if (savedJobs.length === 0) return [];
    if (!normalizedQuery) return savedJobs.slice(0, 4);
    return savedJobs
      .filter((job) => {
        const hay = `${job.title} ${job.company} ${job.location} ${job.applicationStatus || ''}`.toLowerCase();
        return hay.includes(normalizedQuery);
      })
      .slice(0, 6);
  }, [savedJobs, normalizedQuery]);

  const selectableCount = filteredCommands.length + filteredJobs.length;

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (selectableCount > 0) {
          setActiveIndex((prev) => (prev + 1) % selectableCount);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (selectableCount > 0) {
          setActiveIndex((prev) => (prev - 1 + selectableCount) % selectableCount);
        }
      } else if (e.key === 'Enter' && selectableCount > 0) {
        e.preventDefault();
        if (activeIndex < filteredCommands.length) {
          filteredCommands[activeIndex]?.onExecute();
        } else {
          const job = filteredJobs[activeIndex - filteredCommands.length];
          if (job) {
            onClose();
            onOpenJobTimeline(job);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    open,
    selectableCount,
    activeIndex,
    filteredCommands,
    filteredJobs,
    onClose,
    onOpenJobTimeline,
  ]);

  if (!open) return null;

  const aiCommands = filteredCommands.filter((c) => c.group === 'ai');
  const navCommands = filteredCommands.filter((c) => c.group === 'nav');
  const toolCommands = filteredCommands.filter((c) => c.group === 'tools');

  const renderCommandRow = (cmd: PaletteCommandItem, globalIdx: number) => {
    const Icon = cmd.icon;
    const isActive = globalIdx === activeIndex;
    return (
      <button
        key={cmd.id}
        type="button"
        data-testid={`palette-item-${cmd.id}`}
        onMouseEnter={() => setActiveIndex(globalIdx)}
        onClick={cmd.onExecute}
        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left rounded-md transition-colors ${
          isActive
            ? 'bg-teal-50 dark:bg-teal-950/60 text-slate-900 dark:text-slate-100'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive
                ? 'text-teal-700 dark:text-teal-300'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">{cmd.title}</div>
            {cmd.subtitle && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {cmd.subtitle}
              </div>
            )}
          </div>
        </div>
        {cmd.shortcut && (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
            {cmd.shortcut}
          </span>
        )}
      </button>
    );
  };

  let runningIndex = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={paletteCopy.title}
      data-testid="command-palette-modal"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 dark:bg-black/65"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={paletteCopy.placeholder}
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
            {paletteCopy.escHint}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={paletteCopy.escHint}
            className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Command List */}
        <div className="overflow-y-auto p-3 space-y-4">
          {selectableCount === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {paletteCopy.empty}
            </div>
          ) : (
            <>
              {aiCommands.length > 0 && (
                <div className="space-y-1">
                  <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    {paletteCopy.groups.ai}
                  </div>
                  {aiCommands.map((cmd) => renderCommandRow(cmd, runningIndex++))}
                </div>
              )}

              {navCommands.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {paletteCopy.groups.nav}
                  </div>
                  {navCommands.map((cmd) => renderCommandRow(cmd, runningIndex++))}
                </div>
              )}

              {toolCommands.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {paletteCopy.groups.tools}
                  </div>
                  {toolCommands.map((cmd) => renderCommandRow(cmd, runningIndex++))}
                </div>
              )}

              {filteredJobs.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {paletteCopy.groups.jobs}
                  </div>
                  {filteredJobs.map((job) => {
                    const currentIdx = runningIndex++;
                    const isActive = currentIdx === activeIndex;
                    return (
                      <div
                        key={job.sourceUrl}
                        onMouseEnter={() => setActiveIndex(currentIdx)}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-md transition-colors ${
                          isActive
                            ? 'bg-teal-50 dark:bg-teal-950/60'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenJobTimeline(job);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {job.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {job.company} · {copy.jobs.statusFilter[job.applicationStatus || 'saved']}
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenJobTimeline(job);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded hover:border-teal-700 dark:hover:border-teal-500"
                          >
                            <History className="w-3 h-3" />
                            <span>{paletteCopy.jobActionOpen}</span>
                          </button>
                          {onOpenJobIntel && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenJobIntel(job);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-800 dark:text-sky-300 bg-white dark:bg-slate-950 border border-sky-200 dark:border-sky-800 rounded hover:bg-sky-50 dark:hover:bg-sky-950/40"
                            >
                              <Building2 className="w-3 h-3" />
                              <span>
                                {uiLang === 'az'
                                  ? 'Analiz'
                                  : uiLang === 'ru'
                                  ? 'Интел'
                                  : 'Intel'}
                              </span>
                            </button>
                          )}
                          {onOpenJobApplyKit && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenJobApplyKit(job);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/50"
                            >
                              <PackageCheck className="w-3 h-3" />
                              <span>
                                {uiLang === 'az'
                                  ? 'Apply Kit'
                                  : uiLang === 'ru'
                                  ? 'Apply Kit'
                                  : 'Apply Kit'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onTriggerAtsMatch(job);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-950 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-50 dark:hover:bg-teal-950/40"
                          >
                            <ScanSearch className="w-3 h-3" />
                            <span>{paletteCopy.jobActionAts}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onTriggerDraftEmail(job);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-slate-900 dark:bg-teal-700 rounded hover:bg-slate-800 dark:hover:bg-teal-600"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{paletteCopy.jobActionDraft}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
