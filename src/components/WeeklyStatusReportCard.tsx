import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, Printer } from 'lucide-react';
import type {
  SavedJobApplicationStatus,
  UiLanguage,
  WorkspaceState,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { getDueFollowUps } from '../lib/followUpNotifications.ts';
import { getStreakSummary, loadActivityStreak } from '../lib/activityStreak.ts';

type ReportPeriod = '7d' | '14d' | '30d';

const WEEKLY_REPORT_NOTE_KEY = 'nigar_weekly_report_note_v1';

interface WeeklyStatusReportCardProps {
  uiLang: UiLanguage;
  workspace: WorkspaceState;
}

function formatShortDate(iso: string, uiLang: UiLanguage): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = uiLang === 'ru' ? 'ru-RU' : uiLang === 'en' ? 'en-US' : 'az-Latn-AZ';
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export const WeeklyStatusReportCard: React.FC<WeeklyStatusReportCardProps> = ({
  uiLang,
  workspace,
}) => {
  const copy = UI_COPY[uiLang].insights.weeklyReport;
  const stageLabels = UI_COPY[uiLang].jobs.pipelineSummary.stages;

  const [period, setPeriod] = useState<ReportPeriod>('7d');
  const [copied, setCopied] = useState(false);
  const [focusNote, setFocusNote] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WEEKLY_REPORT_NOTE_KEY) || '';
    } catch {
      return '';
    }
  });

  const handleNoteChange = (val: string) => {
    setFocusNote(val);
    try {
      window.localStorage.setItem(WEEKLY_REPORT_NOTE_KEY, val);
    } catch {
      // ignore storage errors
    }
  };

  const daysBack = period === '7d' ? 7 : period === '14d' ? 14 : 30;
  const cutoffMs = Date.now() - daysBack * 86_400_000;

  const streakSummary = useMemo(
    () => getStreakSummary(loadActivityStreak(), new Date()),
    [workspace]
  );

  const dueFollowUps = useMemo(
    () => getDueFollowUps(workspace.followUps, new Date()),
    [workspace.followUps]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<SavedJobApplicationStatus, number> = {
      saved: 0,
      applied: 0,
      interviewing: 0,
      offer: 0,
      rejected: 0,
      withdrawn: 0,
    };
    for (const job of workspace.savedJobs) {
      const status = job.applicationStatus || 'saved';
      counts[status] = (counts[status] || 0) + 1;
    }
    return counts;
  }, [workspace.savedJobs]);

  const recentJobEvents = useMemo(() => {
    const events: Array<{
      id: string;
      company: string;
      title: string;
      summary: string;
      timestamp: string;
    }> = [];

    for (const job of workspace.savedJobs) {
      if (job.activityLog && job.activityLog.length > 0) {
        for (const entry of job.activityLog) {
          const ms = new Date(entry.timestamp).getTime();
          if (!Number.isNaN(ms) && ms >= cutoffMs) {
            events.push({
              id: `${job.id}_${entry.id}`,
              company: job.company,
              title: job.title,
              summary: entry.summary,
              timestamp: entry.timestamp,
            });
          }
        }
      } else {
        const ts = job.statusUpdatedAt || job.savedAt;
        const ms = ts ? new Date(ts).getTime() : NaN;
        if (ts && !Number.isNaN(ms) && ms >= cutoffMs) {
          const st = job.applicationStatus || 'saved';
          events.push({
            id: `${job.id}_state`,
            company: job.company,
            title: job.title,
            summary: stageLabels[st],
            timestamp: ts,
          });
        }
      }
    }

    return events
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, 10);
  }, [workspace.savedJobs, cutoffMs, stageLabels]);

  const touchedJobsCount = useMemo(() => {
    const urls = new Set<string>();
    for (const job of workspace.savedJobs) {
      const baseTs = job.statusUpdatedAt || job.savedAt;
      if (baseTs && new Date(baseTs).getTime() >= cutoffMs) {
        urls.add(job.sourceUrl);
      }
      if (job.activityLog?.some((e) => new Date(e.timestamp).getTime() >= cutoffMs)) {
        urls.add(job.sourceUrl);
      }
    }
    return urls.size;
  }, [workspace.savedJobs, cutoffMs]);

  const upcomingItems = useMemo(() => {
    const now = Date.now();
    const list: Array<{ id: string; label: string; when: string }> = [];

    for (const ev of workspace.scheduledCalendarEvents || []) {
      const ms = new Date(ev.startIso).getTime();
      if (!Number.isNaN(ms) && ms >= now - 3600_000) {
        list.push({
          id: ev.id,
          label: `${ev.company || ev.jobTitle || ev.summary}`,
          when: formatShortDate(ev.startIso, uiLang),
        });
      }
    }

    for (const fu of dueFollowUps.slice(0, 5)) {
      list.push({
        id: fu.record.id,
        label: `Follow-up: ${fu.record.company} · ${fu.record.role}`,
        when:
          fu.daysOverdue > 0
            ? `-${fu.daysOverdue}d`
            : formatShortDate(fu.record.nextFollowUpDate, uiLang),
      });
    }

    return list.slice(0, 8);
  }, [workspace.scheduledCalendarEvents, dueFollowUps, uiLang]);

  const activePipelineCount =
    stageCounts.saved +
    stageCounts.applied +
    stageCounts.interviewing +
    stageCounts.offer;

  const activeDaysInLast7 = streakSummary.last7Days.filter(
    (d) => d.active
  ).length;

  const todayDisplay = formatShortDate(new Date().toISOString(), uiLang);

  const buildReportMarkdown = () => {
    const lines = [
      `# ${copy.title} (${copy.periods[period]})`,
      `${copy.generatedLabel}: ${todayDisplay}`,
      workspace.profile.fullName
        ? `${copy.candidateLabel}: ${workspace.profile.fullName}`
        : '',
      workspace.profile.targetRole
        ? `${copy.targetRoleLabel}: ${workspace.profile.targetRole}`
        : '',
      '',
      `## Metrics`,
      `- ${copy.kpis.activePipeline}: ${activePipelineCount}`,
      `- ${copy.kpis.touchedPeriod}: ${touchedJobsCount}`,
      `- ${copy.kpis.interviewing}: ${stageCounts.interviewing}`,
      `- ${copy.kpis.offers}: ${stageCounts.offer}`,
      `- ${copy.kpis.followUpsDue}: ${dueFollowUps.length}`,
      `- ${copy.kpis.streakDays}: ${activeDaysInLast7}/7`,
      '',
      `## ${copy.stageBreakdownTitle}`,
      ...(['saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn'] as const).map(
        (st) => `- ${stageLabels[st]}: ${stageCounts[st]}`
      ),
      '',
      `## ${copy.recentActivityTitle}`,
      ...(recentJobEvents.length > 0
        ? recentJobEvents.map(
            (e) =>
              `- [${formatShortDate(e.timestamp, uiLang)}] ${e.company} (${e.title}): ${e.summary}`
          )
        : [`- ${copy.emptyActivity}`]),
    ];

    if (focusNote.trim()) {
      lines.push('', `## ${copy.focusNoteLabel}`, focusNote.trim());
    }

    return lines.filter(Boolean).join('\n');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildReportMarkdown());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownloadMarkdown = () => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const blob = new Blob([buildReportMarkdown()], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `weekly_status_report_${dateKey}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="weekly-status-report-sheet"
      aria-labelledby="weekly-report-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5 print-document"
    >
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-teal-700 dark:text-teal-300 no-print" />
            <h2
              id="weekly-report-heading"
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {copy.title}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 dark:text-slate-300 pt-0.5">
            <span className="font-mono tabular-nums">
              {copy.generatedLabel}: {todayDisplay}
            </span>
            {workspace.profile.fullName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold">{workspace.profile.fullName}</span>
              </>
            )}
            {workspace.profile.targetRole && (
              <>
                <span aria-hidden="true">·</span>
                <span>{workspace.profile.targetRole}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
          <div
            role="group"
            aria-label={copy.periodLabel}
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {(['7d', '14d', '30d'] as const).map((p) => (
              <button
                key={p}
                type="button"
                data-testid={`weekly-report-period-${p}`}
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  period === p
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.periods[p]}
              </button>
            ))}
          </div>

          <button
            id="weekly-report-copy-btn"
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? copy.copiedBtn : copy.copyBtn}</span>
          </button>

          <button
            id="weekly-report-download-md-btn"
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap"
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

          <button
            id="weekly-report-print-btn"
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-700 rounded-md hover:bg-slate-800 dark:hover:bg-teal-600 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{copy.printBtn}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.activePipeline}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activePipelineCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.touchedPeriod}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
            {touchedJobsCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.interviewing}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {stageCounts.interviewing}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.offers}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {stageCounts.offer}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.followUpsDue}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {dueFollowUps.length}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpis.streakDays}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeDaysInLast7}/7
          </div>
        </div>
      </div>

      {/* Two-Column Report Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
        {/* Recent Job Activity */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.recentActivityTitle}
          </h3>
          {recentJobEvents.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {recentJobEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="py-2 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {ev.company}
                    </span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">
                      · {ev.title}
                    </span>
                    <div className="text-slate-700 dark:text-slate-300 mt-0.5">
                      {ev.summary}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {formatShortDate(ev.timestamp, uiLang)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {copy.emptyActivity}
            </p>
          )}
        </div>

        {/* Stage Breakdown + Scheduled Interviews / Follow-ups */}
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.stageBreakdownTitle}
            </h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(
                [
                  'saved',
                  'applied',
                  'interviewing',
                  'offer',
                  'rejected',
                  'withdrawn',
                ] as const
              ).map((st) => (
                <div
                  key={st}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-100 dark:border-slate-800"
                >
                  <span className="text-slate-600 dark:text-slate-300 truncate">
                    {stageLabels[st]}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {stageCounts[st]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.upcomingTitle}
            </h3>
            {upcomingItems.length > 0 ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {upcomingItems.map((item) => (
                  <li
                    key={item.id}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-700 dark:text-teal-300 shrink-0">
                      {item.when}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {copy.emptyUpcoming}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Reflection Note (editable on screen, clean block in print) */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
        <label
          htmlFor="weekly-report-focus-note"
          className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
        >
          {copy.focusNoteLabel}
        </label>
        <textarea
          id="weekly-report-focus-note"
          rows={2}
          value={focusNote}
          onChange={(e) => handleNoteChange(e.target.value)}
          placeholder={copy.focusNotePlaceholder}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 no-print"
        />
        {focusNote.trim() && (
          <p className="hidden print:block text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
            {focusNote.trim()}
          </p>
        )}
      </div>
    </section>
  );
};
