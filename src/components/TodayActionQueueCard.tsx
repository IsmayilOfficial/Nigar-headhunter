import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileSearch,
  Mail,
  Sparkles,
} from 'lucide-react';
import type {
  EmailDraft,
  GeneratedDocument,
  JobListing,
  ScheduledJobEvent,
  UiLanguage,
  WorkspaceTab,
} from '../types.ts';
import type { DueFollowUpItem } from '../lib/followUpNotifications.ts';

interface TodayActionQueueCardProps {
  uiLang: UiLanguage;
  dueFollowUps: DueFollowUpItem[];
  drafts: EmailDraft[];
  savedJobs: JobListing[];
  documents: GeneratedDocument[];
  scheduledCalendarEvents: ScheduledJobEvent[];
  interviewingJobs: JobListing[];
  onOpenOutreach: () => void;
  onOpenDraftConfirm: (draft: EmailDraft) => void;
  onOpenInterviewCalendar: () => void;
  onPrepJobInterview: (job: JobListing) => void;
  onOpenJobApplicationKit: (job: JobListing) => void;
  onRunJobAtsMatch: (job: JobListing) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

type QueueCategory = 'follow_up' | 'interview' | 'draft' | 'apply_job' | 'ats_gap';

interface ActionQueueItem {
  id: string;
  category: QueueCategory;
  urgent: boolean;
  title: string;
  meta: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readDoneIdsForToday(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(
      `nigar_today_queue_done_${getTodayDateKey()}`
    );
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDoneIdsForToday(next: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(
      `nigar_today_queue_done_${getTodayDateKey()}`,
      JSON.stringify(next)
    );
  } catch {
    // ignore storage errors
  }
}

const COPY: Record<
  UiLanguage,
  {
    title: string;
    subtitle: string;
    doneCount: string;
    allCaughtUp: string;
    showMore: string;
    showLess: string;
    markDoneAria: string;
    dueToday: string;
    overdueSuffix: string;
    pendingDraft: string;
    today: string;
    tomorrow: string;
    interviewStage: string;
    needsApply: string;
    gapsPrefix: string;
    actions: {
      openOutreach: string;
      reviewSend: string;
      prepInterview: string;
      openCalendar: string;
      openKit: string;
      atsMatch: string;
      openJob: string;
    };
  }
> = {
  az: {
    title: 'Günün Fəaliyyət Növbəsi',
    subtitle: 'Vakansiyalar, cavab gözləyən izləmələr və müsahibələr üzrə prioritet addımlar',
    doneCount: 'tamamlandı',
    allCaughtUp: 'Bu gün üçün bütün prioritet tapşırıqlar tamamlandı.',
    showMore: 'Hamısını göstər',
    showLess: 'Daha az göstər',
    markDoneAria: 'Bu gün üçün tamamlandı kimi işarələ',
    dueToday: 'Bu gün vaxtıdır',
    overdueSuffix: 'g gecikib',
    pendingDraft: 'Göndərilməni gözləyir',
    today: 'Bu gün',
    tomorrow: 'Sabah',
    interviewStage: 'Müsahibə mərhələsi',
    needsApply: 'Müraciət üçün hazırdır',
    gapsPrefix: 'Boşluqlar:',
    actions: {
      openOutreach: 'İzləməni aç',
      reviewSend: 'Bax və göndər',
      prepInterview: 'Müsahibəyə hazırlaş',
      openCalendar: 'Təqvimi aç',
      openKit: '1-klik dəst',
      atsMatch: 'ATS yoxla',
      openJob: 'Vakansiyanı aç',
    },
  },
  ru: {
    title: 'План действий на сегодня',
    subtitle: 'Приоритетные шаги по вакансиям, follow-up и собеседованиям',
    doneCount: 'выполнено',
    allCaughtUp: 'Все приоритетные задачи на сегодня выполнены.',
    showMore: 'Показать все',
    showLess: 'Свернуть',
    markDoneAria: 'Отметить выполненным на сегодня',
    dueToday: 'Срок сегодня',
    overdueSuffix: 'д просрочено',
    pendingDraft: 'Ожидает отправки',
    today: 'Сегодня',
    tomorrow: 'Завтра',
    interviewStage: 'Этап интервью',
    needsApply: 'Готово к отклику',
    gapsPrefix: 'Пробелы:',
    actions: {
      openOutreach: 'К follow-up',
      reviewSend: 'Проверить и отправить',
      prepInterview: 'Тренировать ответы',
      openCalendar: 'Открыть календарь',
      openKit: 'Комплект отклика',
      atsMatch: 'ATS-проверка',
      openJob: 'Открыть вакансию',
    },
  },
  en: {
    title: 'Today Action Queue',
    subtitle: 'Prioritized next steps across your saved jobs, follow-ups, and interviews',
    doneCount: 'done today',
    allCaughtUp: 'All priority actions for today are completed.',
    showMore: 'Show all',
    showLess: 'Show fewer',
    markDoneAria: 'Mark done for today',
    dueToday: 'Due today',
    overdueSuffix: 'd overdue',
    pendingDraft: 'Awaiting send',
    today: 'Today',
    tomorrow: 'Tomorrow',
    interviewStage: 'Interview stage',
    needsApply: 'Saved · ready to apply',
    gapsPrefix: 'Gaps:',
    actions: {
      openOutreach: 'Open Follow-ups',
      reviewSend: 'Review & Send',
      prepInterview: 'Mock Interview',
      openCalendar: 'Open Calendar',
      openKit: '1-Click Kit',
      atsMatch: 'ATS Match',
      openJob: 'View Job',
    },
  },
};

export const TodayActionQueueCard: React.FC<TodayActionQueueCardProps> = ({
  uiLang,
  dueFollowUps,
  drafts,
  savedJobs,
  documents,
  scheduledCalendarEvents,
  interviewingJobs,
  onOpenOutreach,
  onOpenDraftConfirm,
  onOpenInterviewCalendar,
  onPrepJobInterview,
  onOpenJobApplicationKit,
  onRunJobAtsMatch,
  onNavigate,
}) => {
  const c = COPY[uiLang];
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>(() =>
    readDoneIdsForToday()
  );
  const [expanded, setExpanded] = useState(false);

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
    if (isToday) return `${c.today} · ${timeStr}`;
    if (isTomorrow) return `${c.tomorrow} · ${timeStr}`;
    return `${dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })} · ${timeStr}`;
  };

  const items = useMemo<ActionQueueItem[]>(() => {
    const list: ActionQueueItem[] = [];
    const nowMs = Date.now();

    // 1. Overdue / Due today follow-ups
    for (const item of dueFollowUps.slice(0, 4)) {
      list.push({
        id: `fu:${item.record.id}`,
        category: 'follow_up',
        urgent: item.daysOverdue > 0,
        title: `${item.record.company} · ${item.record.role}`,
        meta:
          item.daysOverdue > 0
            ? `${item.daysOverdue}${c.overdueSuffix}`
            : c.dueToday,
        primaryLabel: c.actions.openOutreach,
        onPrimary: onOpenOutreach,
      });
    }

    // 2. Upcoming scheduled calendar events (next 7 days)
    const upcomingEvents = scheduledCalendarEvents
      .filter((ev) => {
        const ts = new Date(ev.startIso).getTime();
        return (
          Number.isFinite(ts) &&
          ts >= nowMs - 2 * 60 * 60 * 1000 &&
          ts <= nowMs + 7 * 24 * 60 * 60 * 1000
        );
      })
      .sort(
        (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
      );

    for (const ev of upcomingEvents.slice(0, 3)) {
      const matchedJob = savedJobs.find(
        (j) =>
          (ev.jobUrl && j.sourceUrl === ev.jobUrl) ||
          (ev.company &&
            j.company.toLowerCase() === ev.company.toLowerCase() &&
            ev.jobTitle &&
            j.title.toLowerCase() === ev.jobTitle.toLowerCase())
      );
      list.push({
        id: `ev:${ev.id}`,
        category: 'interview',
        urgent: false,
        title: `${ev.company || ev.jobTitle || ev.summary}${
          ev.company && ev.jobTitle ? ` · ${ev.jobTitle}` : ''
        }`,
        meta: formatEventWhen(ev.startIso),
        primaryLabel: matchedJob ? c.actions.prepInterview : c.actions.openCalendar,
        onPrimary: () =>
          matchedJob ? onPrepJobInterview(matchedJob) : onOpenInterviewCalendar(),
      });
    }

    // 3. Interviewing jobs without a calendar block yet
    if (upcomingEvents.length === 0) {
      for (const job of interviewingJobs.slice(0, 3)) {
        list.push({
          id: `int:${job.sourceUrl}`,
          category: 'interview',
          urgent: false,
          title: `${job.company} · ${job.title}`,
          meta: c.interviewStage,
          primaryLabel: c.actions.prepInterview,
          onPrimary: () => onPrepJobInterview(job),
        });
      }
    }

    // 4. Pending email drafts waiting for confirmation
    const pendingDrafts = drafts
      .filter((d) => d.status === 'pending_confirmation')
      .slice(0, 3);
    for (const draft of pendingDrafts) {
      list.push({
        id: `draft:${draft.id}`,
        category: 'draft',
        urgent: false,
        title: draft.company
          ? `${draft.company} · ${draft.subject}`
          : draft.subject,
        meta: `${c.pendingDraft} · ${draft.to}`,
        primaryLabel: c.actions.reviewSend,
        onPrimary: () => onOpenDraftConfirm(draft),
      });
    }

    // 5. Saved jobs awaiting application / CV tailoring
    const unappliedJobs = savedJobs
      .filter(
        (j) => !j.applicationStatus || j.applicationStatus === 'saved'
      )
      .slice(0, 4);
    for (const job of unappliedJobs) {
      const hasLinkedDoc =
        Boolean(job.linkedDocId) &&
        documents.some((d) => d.id === job.linkedDocId);
      const gapsCount = (job.missingGaps || []).length;
      list.push({
        id: `job:${job.sourceUrl}`,
        category: hasLinkedDoc && gapsCount > 0 ? 'ats_gap' : 'apply_job',
        urgent: false,
        title: `${job.company} · ${job.title}`,
        meta:
          gapsCount > 0
            ? `${c.gapsPrefix} ${(job.missingGaps || []).slice(0, 2).join(', ')}`
            : c.needsApply,
        primaryLabel: c.actions.openKit,
        onPrimary: () => onOpenJobApplicationKit(job),
        secondaryLabel: c.actions.atsMatch,
        onSecondary: () => onRunJobAtsMatch(job),
      });
    }

    return list;
  }, [
    dueFollowUps,
    scheduledCalendarEvents,
    interviewingJobs,
    drafts,
    savedJobs,
    documents,
    uiLang,
  ]);

  const toggleDone = (id: string) => {
    setDoneMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      writeDoneIdsForToday(next);
      return next;
    });
  };

  if (items.length === 0) return null;

  const doneCount = items.filter((item) => Boolean(doneMap[item.id])).length;
  const activeItems = items.filter((item) => !doneMap[item.id]);
  const completedItems = items.filter((item) => Boolean(doneMap[item.id]));
  const ordered = [...activeItems, ...completedItems];
  const visibleItems = expanded ? ordered : ordered.slice(0, 4);

  const renderIcon = (category: QueueCategory, urgent: boolean) => {
    if (category === 'follow_up') {
      return (
        <Clock
          className={`w-3.5 h-3.5 shrink-0 ${
            urgent
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        />
      );
    }
    if (category === 'interview') {
      return <Award className="w-3.5 h-3.5 shrink-0 text-teal-700 dark:text-teal-400" />;
    }
    if (category === 'draft') {
      return <Mail className="w-3.5 h-3.5 shrink-0 text-slate-700 dark:text-slate-300" />;
    }
    if (category === 'ats_gap') {
      return <FileSearch className="w-3.5 h-3.5 shrink-0 text-teal-700 dark:text-teal-400" />;
    }
    return <Briefcase className="w-3.5 h-3.5 shrink-0 text-slate-700 dark:text-slate-300" />;
  };

  return (
    <section
      id="chat-todays-priorities"
      data-testid="today-action-queue"
      aria-label={c.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 space-y-2.5 shrink-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {c.title}
            </h2>
            <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-800 dark:text-teal-300">
              {doneCount}/{items.length} {c.doneCount}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {c.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium shrink-0">
          {dueFollowUps.length > 0 && (
            <button
              type="button"
              onClick={onOpenOutreach}
              data-testid="priorities-overdue-group"
              className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap"
            >
              <span>{c.actions.openOutreach}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="inline-flex items-center gap-1 text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap"
          >
            <span>{c.actions.openJob}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {activeItems.length === 0 ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/50 dark:bg-teal-950/25 text-xs text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <span>{c.allCaughtUp}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        {visibleItems.map((item) => {
          const isDone = Boolean(doneMap[item.id]);
          return (
            <div
              key={item.id}
              data-testid="action-queue-item"
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-md border transition-colors ${
                isDone
                  ? 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 opacity-65'
                  : item.urgent
                  ? 'border-amber-200/90 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => toggleDone(item.id)}
                  aria-label={c.markDoneAria}
                  aria-pressed={isDone}
                  className={`mt-0.5 sm:mt-0 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    isDone
                      ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-600 dark:border-teal-600'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-teal-600'
                  }`}
                >
                  {isDone && <Check className="w-3 h-3" />}
                </button>
                {renderIcon(item.category, item.urgent)}
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-medium truncate ${
                      isDone
                        ? 'line-through text-slate-500 dark:text-slate-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.meta}
                  </div>
                </div>
              </div>

              {!isDone && (
                <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                  {item.secondaryLabel && item.onSecondary && (
                    <button
                      type="button"
                      onClick={item.onSecondary}
                      className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {item.secondaryLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={item.onPrimary}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded whitespace-nowrap"
                  >
                    {item.category === 'apply_job' && (
                      <Sparkles className="w-3 h-3" />
                    )}
                    {item.category === 'interview' && (
                      <Calendar className="w-3 h-3" />
                    )}
                    <span>{item.primaryLabel}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {ordered.length > 4 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 hover:underline"
        >
          {expanded ? c.showLess : `${c.showMore} (${ordered.length})`}
        </button>
      )}
    </section>
  );
};
