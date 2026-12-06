import { Flame } from 'lucide-react';
import type { UiLanguage } from '../types.ts';
import type { ActivityStreakSummary } from '../lib/activityStreak.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface SidebarStreakCardProps {
  uiLang: UiLanguage;
  summary: ActivityStreakSummary;
}

export function SidebarStreakCard({ uiLang, summary }: SidebarStreakCardProps) {
  const copy = UI_COPY[uiLang].streak;
  const { displayStreak, bestStreak, activeToday, canContinueToday, todayActionsCount, last7Days } =
    summary;

  const containerStyle = activeToday
    ? 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-800/60'
    : canContinueToday
    ? 'bg-slate-50 border-amber-200/70 dark:bg-slate-800/60 dark:border-amber-800/50'
    : 'bg-slate-50 border-slate-200 dark:bg-slate-800/40 dark:border-slate-800';

  const flameClass = activeToday
    ? 'text-amber-500 fill-amber-500/25 dark:text-amber-400 dark:fill-amber-400/25'
    : canContinueToday
    ? 'text-amber-500 dark:text-amber-400'
    : 'text-slate-400 dark:text-slate-500';

  const hintText = activeToday
    ? copy.activeTodayHint
    : canContinueToday
    ? copy.continueTodayHint
    : copy.startTodayHint;

  return (
    <section
      data-testid="sidebar-streak-card"
      aria-label={copy.title}
      className={`rounded-lg border px-3 py-2.5 transition-colors ${containerStyle}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Flame className={`w-3.5 h-3.5 shrink-0 ${flameClass}`} aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
            {copy.title}
          </span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          {copy.bestLabel}: {bestStreak}
        </span>
      </div>

      <div className="mt-1.5 flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1">
          <span
            data-testid="sidebar-streak-count"
            className="font-display text-2xl font-bold tabular-nums leading-none text-slate-900 dark:text-slate-100"
          >
            {displayStreak}
          </span>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {copy.dayUnit}
          </span>
          {activeToday && todayActionsCount > 0 && (
            <span className="ml-1 text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-300">
              · {todayActionsCount} {copy.todayActionsLabel}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-1 pb-0.5"
          role="img"
          aria-label={copy.last7DaysAria}
        >
          {last7Days.map((day) => (
            <span
              key={day.dateKey}
              title={day.dateKey}
              className={`w-2 h-2 rounded-xs transition-colors ${
                day.active
                  ? 'bg-teal-600 dark:bg-teal-400'
                  : day.isToday
                  ? 'border border-amber-500/80 bg-transparent dark:border-amber-400/80'
                  : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
        {hintText}
      </p>
    </section>
  );
}
