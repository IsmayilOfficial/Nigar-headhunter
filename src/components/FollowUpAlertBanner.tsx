import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Send,
  X,
} from 'lucide-react';
import type { FollowUpRecord, UiLanguage } from '../types.ts';
import type {
  DesktopNotificationPermission,
  DueFollowUpItem,
} from '../lib/followUpNotifications.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface FollowUpAlertBannerProps {
  uiLang: UiLanguage;
  dueItems: DueFollowUpItem[];
  showOpenTrackerAction: boolean;
  notificationPermission: DesktopNotificationPermission;
  onEnableDesktopNotifications: () => void;
  onPrepareFollowUpDraft: (record: FollowUpRecord) => void;
  onSnoozeRecord: (record: FollowUpRecord) => void;
  onMarkReplied: (record: FollowUpRecord) => void;
  onOpenTracker: () => void;
  onDismissToday: () => void;
}

export const FollowUpAlertBanner: React.FC<FollowUpAlertBannerProps> = ({
  uiLang,
  dueItems,
  showOpenTrackerAction,
  notificationPermission,
  onEnableDesktopNotifications,
  onPrepareFollowUpDraft,
  onSnoozeRecord,
  onMarkReplied,
  onOpenTracker,
  onDismissToday,
}) => {
  const copy = UI_COPY[uiLang].outreach.followUpAlerts;
  const outreachCopy = UI_COPY[uiLang].outreach;
  const [expanded, setExpanded] = useState(false);

  if (dueItems.length === 0) return null;

  const lead = dueItems[0];
  const headline =
    dueItems.length === 1
      ? copy.singleDueTitle
      : `${dueItems.length} ${copy.multiDueTitlePrefix}`;

  const formatTiming = (item: DueFollowUpItem) =>
    item.isToday
      ? copy.dueTodayLabel
      : `${item.daysOverdue} ${copy.overdueSuffix}`;

  return (
    <section
      id="followup-alert-banner"
      aria-label={copy.bannerBadge}
      aria-live="polite"
      className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-300 dark:border-amber-800/80 px-4 sm:px-6 py-3 no-print"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-1.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5">
            <BellRing className="w-4 h-4" />
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-amber-950 dark:text-amber-100">
              <span>{headline}</span>
              {dueItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap"
                >
                  <span>
                    {expanded ? copy.hideAllBtn : copy.showAllBtn}
                  </span>
                  {expanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-amber-900 dark:text-amber-200">
              <span className="font-semibold">{lead.record.company}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[260px]">{lead.record.role}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-medium">
                {formatTiming(lead)} (
                {new Date(lead.record.nextFollowUpDate).toLocaleDateString()})
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onPrepareFollowUpDraft(lead.record)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-800 dark:bg-amber-600 rounded-md hover:bg-amber-900 dark:hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{outreachCopy.prepareFollowUp}</span>
          </button>

          <button
            type="button"
            onClick={() => onSnoozeRecord(lead.record)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-md hover:bg-amber-100/70 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{copy.snoozeBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => onMarkReplied(lead.record)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-md hover:bg-amber-100/70 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{copy.markRepliedBtn}</span>
          </button>

          {showOpenTrackerAction && (
            <button
              type="button"
              onClick={onOpenTracker}
              className="px-2.5 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200 hover:underline whitespace-nowrap shrink-0"
            >
              {copy.openTrackerBtn}
            </button>
          )}

          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onEnableDesktopNotifications}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{copy.desktopEnableBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismissToday}
            aria-label={copy.dismissTodayBtn}
            title={copy.dismissTodayBtn}
            className="p-1.5 text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white rounded-md hover:bg-amber-200/60 dark:hover:bg-amber-900/50 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && dueItems.length > 1 && (
        <div className="mt-3 pt-2.5 border-t border-amber-200 dark:border-amber-800/80 divide-y divide-amber-200/70 dark:divide-amber-800/60">
          {dueItems.slice(1).map((item) => (
            <div
              key={item.record.id}
              className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-amber-950 dark:text-amber-100">
                <span className="font-semibold">{item.record.company}</span>
                <span aria-hidden="true">·</span>
                <span>{item.record.role}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-amber-800 dark:text-amber-300">
                  {formatTiming(item)}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPrepareFollowUpDraft(item.record)}
                  className="px-2.5 py-1 font-semibold text-white bg-amber-800 dark:bg-amber-600 rounded hover:bg-amber-900 dark:hover:bg-amber-500 whitespace-nowrap"
                >
                  {outreachCopy.prepareFollowUp}
                </button>
                <button
                  type="button"
                  onClick={() => onSnoozeRecord(item.record)}
                  className="px-2 py-1 font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded hover:bg-amber-100/70 dark:hover:bg-amber-900/40 whitespace-nowrap"
                >
                  {copy.snoozeBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onMarkReplied(item.record)}
                  className="px-2 py-1 font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded hover:bg-amber-100/70 dark:hover:bg-amber-900/40 whitespace-nowrap"
                >
                  {copy.markRepliedBtn}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
