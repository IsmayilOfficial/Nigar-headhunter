import type { FollowUpRecord, UiLanguage } from '../types.ts';

export const FOLLOWUP_NOTIFIED_KEY = 'nigar_followup_notified_v1';
export const FOLLOWUP_BANNER_DISMISSED_KEY = 'nigar_followup_banner_dismissed_v1';
export const FOLLOWUP_DESKTOP_ENABLED_KEY = 'nigar_followup_desktop_enabled_v1';

export type DesktopNotificationPermission = NotificationPermission | 'unsupported';

export interface DueFollowUpItem {
  record: FollowUpRecord;
  scheduledDateKey: string;
  daysOverdue: number;
  isToday: boolean;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSnoozedFollowUpDate(days: number = 3, base: Date = new Date()): string {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

export function getDueFollowUps(
  followUps: FollowUpRecord[],
  now: Date = new Date()
): DueFollowUpItem[] {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const due: DueFollowUpItem[] = [];

  for (const record of followUps) {
    if (record.status === 'replied' || record.status === 'closed') continue;
    if (record.followUpsSent >= 2) continue;

    const parsed = new Date(record.nextFollowUpDate);
    const hasValidDate = !Number.isNaN(parsed.getTime());
    if (!hasValidDate && record.status !== 'ready') continue;

    const scheduledStart = hasValidDate
      ? new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
      : todayStart;

    const diffMs = todayStart.getTime() - scheduledStart.getTime();
    const diffDays = Math.round(diffMs / 86_400_000);

    if (diffDays >= 0 || record.status === 'ready') {
      const daysOverdue = Math.max(0, diffDays);
      due.push({
        record,
        scheduledDateKey: getLocalDateKey(scheduledStart),
        daysOverdue,
        isToday: daysOverdue === 0,
      });
    }
  }

  return due.sort((a, b) => {
    if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
    return a.record.company.localeCompare(b.record.company);
  });
}

function readBooleanMap(storageKey: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, boolean>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function writeBooleanMap(storageKey: string, map: Record<string, boolean>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadDismissedBannerKeys(): Record<string, boolean> {
  return readBooleanMap(FOLLOWUP_BANNER_DISMISSED_KEY);
}

export function dismissBannerItemsForToday(
  items: DueFollowUpItem[],
  todayKey: string = getLocalDateKey()
): Record<string, boolean> {
  const current = readBooleanMap(FOLLOWUP_BANNER_DISMISSED_KEY);
  const next: Record<string, boolean> = {};
  // Keep only today's dismissals so storage stays bounded
  for (const [k, v] of Object.entries(current)) {
    if (v && k.endsWith(`:${todayKey}`)) {
      next[k] = true;
    }
  }
  for (const item of items) {
    next[`${item.record.id}:${todayKey}`] = true;
  }
  writeBooleanMap(FOLLOWUP_BANNER_DISMISSED_KEY, next);
  return next;
}

export function isItemDismissedForToday(
  item: DueFollowUpItem,
  dismissedMap: Record<string, boolean>,
  todayKey: string = getLocalDateKey()
): boolean {
  return Boolean(dismissedMap[`${item.record.id}:${todayKey}`]);
}

export function loadDesktopNotificationsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(FOLLOWUP_DESKTOP_ENABLED_KEY);
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return true;
}

export function saveDesktopNotificationsEnabled(enabled: boolean) {
  try {
    localStorage.setItem(FOLLOWUP_DESKTOP_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function getDesktopNotificationPermission(): DesktopNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestDesktopNotificationPermission(): Promise<DesktopNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const perm = await window.Notification.requestPermission();
    return perm;
  } catch {
    return window.Notification.permission;
  }
}

export function buildFollowUpNotificationContent(
  item: DueFollowUpItem,
  uiLang: UiLanguage
): { title: string; body: string } {
  const { record, isToday, daysOverdue } = item;
  if (uiLang === 'ru') {
    const timing = isToday
      ? 'Сегодня наступила дата повторного письма.'
      : `Просрочено на ${daysOverdue} дн.`;
    return {
      title: `Follow-up: ${record.company}`,
      body: `${record.role} — ${timing}`,
    };
  }
  if (uiLang === 'en') {
    const timing = isToday
      ? 'Follow-up is due today.'
      : `Overdue by ${daysOverdue} day${daysOverdue === 1 ? '' : 's'}.`;
    return {
      title: `Follow-up: ${record.company}`,
      body: `${record.role} — ${timing}`,
    };
  }
  const timing = isToday
    ? 'Bu gün təqib (follow-up) tarixi çatıb.'
    : `${daysOverdue} gün gecikir.`;
  return {
    title: `Follow-up: ${record.company}`,
    body: `${record.role} — ${timing}`,
  };
}

export function dispatchFollowUpDesktopNotifications(
  dueItems: DueFollowUpItem[],
  uiLang: UiLanguage,
  options?: {
    forceAll?: boolean;
    onSelectRecord?: (record: FollowUpRecord) => void;
  }
): number {
  if (typeof window === 'undefined' || !('Notification' in window)) return 0;
  if (window.Notification.permission !== 'granted') return 0;
  if (!loadDesktopNotificationsEnabled() && !options?.forceAll) return 0;
  if (dueItems.length === 0) return 0;

  const notifiedMap = readBooleanMap(FOLLOWUP_NOTIFIED_KEY);
  const pending = options?.forceAll
    ? dueItems
    : dueItems.filter(
        (item) => !notifiedMap[`${item.record.id}:${item.scheduledDateKey}`]
      );

  if (pending.length === 0) return 0;

  let dispatched = 0;

  if (pending.length <= 3) {
    for (const item of pending) {
      const { title, body } = buildFollowUpNotificationContent(item, uiLang);
      try {
        const notif = new window.Notification(title, {
          body,
          tag: `nigar-followup-${item.record.id}-${item.scheduledDateKey}`,
        });
        notif.onclick = () => {
          try {
            window.focus();
          } catch {
            // ignore focus restrictions
          }
          options?.onSelectRecord?.(item.record);
          notif.close();
        };
        dispatched += 1;
      } catch {
        // ignore OS notification creation error in restricted contexts
      }
      notifiedMap[`${item.record.id}:${item.scheduledDateKey}`] = true;
    }
  } else {
    const lead = pending[0];
    const title =
      uiLang === 'ru'
        ? `Напоминание о Follow-up (${pending.length})`
        : uiLang === 'en'
          ? `Follow-up Reminder (${pending.length})`
          : `Follow-up Xəbərdarlığı (${pending.length})`;
    const body =
      uiLang === 'ru'
        ? `${lead.record.company} (${lead.record.role}) и ещё ${pending.length - 1} откликов ждут повторного письма.`
        : uiLang === 'en'
          ? `${lead.record.company} (${lead.record.role}) and ${pending.length - 1} more applications are ready for follow-up.`
          : `${lead.record.company} (${lead.record.role}) və daha ${pending.length - 1} müraciət üçün follow-up vaxtı çatıb.`;
    try {
      const notif = new window.Notification(title, {
        body,
        tag: `nigar-followup-batch-${getLocalDateKey()}`,
      });
      notif.onclick = () => {
        try {
          window.focus();
        } catch {
          // ignore
        }
        options?.onSelectRecord?.(lead.record);
        notif.close();
      };
      dispatched += 1;
    } catch {
      // ignore
    }
    for (const item of pending) {
      notifiedMap[`${item.record.id}:${item.scheduledDateKey}`] = true;
    }
  }

  writeBooleanMap(FOLLOWUP_NOTIFIED_KEY, notifiedMap);
  return dispatched;
}

export function clearFollowUpAlertStorage() {
  try {
    localStorage.removeItem(FOLLOWUP_NOTIFIED_KEY);
    localStorage.removeItem(FOLLOWUP_BANNER_DISMISSED_KEY);
    localStorage.removeItem(FOLLOWUP_DESKTOP_ENABLED_KEY);
  } catch {
    // ignore
  }
}
