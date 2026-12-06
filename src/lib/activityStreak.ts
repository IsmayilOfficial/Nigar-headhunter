import { getLocalDateKey } from './followUpNotifications.ts';

export const ACTIVITY_STREAK_KEY = 'nigar_activity_streak_v1';
export const ACTIVITY_STREAK_EVENT = 'nigar:activity-updated';

export type ActivityKind =
  | 'chat'
  | 'profile'
  | 'document'
  | 'job'
  | 'interview'
  | 'outreach';

export interface ActivityStreakState {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  recentDates: string[];
  todayActionsCount: number;
  lastActionKind: ActivityKind | null;
  updatedAt: string | null;
}

export interface StreakDayDot {
  dateKey: string;
  active: boolean;
  isToday: boolean;
}

export interface ActivityStreakSummary {
  displayStreak: number;
  bestStreak: number;
  activeToday: boolean;
  canContinueToday: boolean;
  todayActionsCount: number;
  lastActionKind: ActivityKind | null;
  lastActiveDate: string | null;
  last7Days: StreakDayDot[];
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_RECENT_DATES = 30;

export function createEmptyActivityStreak(): ActivityStreakState {
  return {
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    recentDates: [],
    todayActionsCount: 0,
    lastActionKind: null,
    updatedAt: null,
  };
}

function parseDateKeyToUtcMs(dateKey: string): number | null {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

export function diffLocalDateKeys(fromKey: string, toKey: string): number | null {
  const fromMs = parseDateKeyToUtcMs(fromKey);
  const toMs = parseDateKeyToUtcMs(toKey);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const baseMs = parseDateKeyToUtcMs(dateKey);
  if (baseMs === null) return dateKey;
  const d = new Date(baseMs + deltaDays * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function normalizeRecentDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  const valid = new Set<string>();
  for (const item of dates) {
    if (typeof item === 'string' && parseDateKeyToUtcMs(item) !== null) {
      valid.add(item);
    }
  }
  return Array.from(valid).sort().slice(-MAX_RECENT_DATES);
}

function isValidKind(kind: unknown): kind is ActivityKind {
  return (
    kind === 'chat' ||
    kind === 'profile' ||
    kind === 'document' ||
    kind === 'job' ||
    kind === 'interview' ||
    kind === 'outreach'
  );
}

export function loadActivityStreak(): ActivityStreakState {
  try {
    const raw = localStorage.getItem(ACTIVITY_STREAK_KEY);
    if (!raw) return createEmptyActivityStreak();
    const parsed = JSON.parse(raw) as Partial<ActivityStreakState>;
    const lastActiveDate =
      typeof parsed.lastActiveDate === 'string' &&
      parseDateKeyToUtcMs(parsed.lastActiveDate) !== null
        ? parsed.lastActiveDate
        : null;
    const recentDates = normalizeRecentDates(parsed.recentDates);
    if (lastActiveDate && !recentDates.includes(lastActiveDate)) {
      recentDates.push(lastActiveDate);
      recentDates.sort();
    }
    const currentStreak =
      typeof parsed.currentStreak === 'number' &&
      Number.isFinite(parsed.currentStreak) &&
      parsed.currentStreak >= 0
        ? Math.floor(parsed.currentStreak)
        : 0;
    const bestStreak =
      typeof parsed.bestStreak === 'number' &&
      Number.isFinite(parsed.bestStreak) &&
      parsed.bestStreak >= 0
        ? Math.max(Math.floor(parsed.bestStreak), currentStreak)
        : currentStreak;
    const todayActionsCount =
      typeof parsed.todayActionsCount === 'number' &&
      Number.isFinite(parsed.todayActionsCount) &&
      parsed.todayActionsCount >= 0
        ? Math.floor(parsed.todayActionsCount)
        : 0;

    return {
      currentStreak,
      bestStreak,
      lastActiveDate,
      recentDates: recentDates.slice(-MAX_RECENT_DATES),
      todayActionsCount,
      lastActionKind: isValidKind(parsed.lastActionKind) ? parsed.lastActionKind : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyActivityStreak();
  }
}

export function saveActivityStreak(state: ActivityStreakState): void {
  try {
    localStorage.setItem(ACTIVITY_STREAK_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ActivityStreakState>(ACTIVITY_STREAK_EVENT, {
        detail: state,
      })
    );
  }
}

export function clearActivityStreak(): ActivityStreakState {
  const empty = createEmptyActivityStreak();
  try {
    localStorage.removeItem(ACTIVITY_STREAK_KEY);
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ActivityStreakState>(ACTIVITY_STREAK_EVENT, {
        detail: empty,
      })
    );
  }
  return empty;
}

export function recordDailyActivity(
  kind: ActivityKind,
  now: Date = new Date()
): ActivityStreakState {
  const prev = loadActivityStreak();
  const todayKey = getLocalDateKey(now);
  const gap = prev.lastActiveDate
    ? diffLocalDateKeys(prev.lastActiveDate, todayKey)
    : null;

  let nextStreak: number;
  let nextTodayCount: number;

  if (gap === 0) {
    nextStreak = Math.max(1, prev.currentStreak);
    nextTodayCount = Math.max(0, prev.todayActionsCount) + 1;
  } else if (gap === 1) {
    nextStreak = Math.max(1, prev.currentStreak) + 1;
    nextTodayCount = 1;
  } else if (gap !== null && gap < 0) {
    // Guard against device clock moving backwards
    nextStreak = Math.max(1, prev.currentStreak);
    nextTodayCount = Math.max(1, prev.todayActionsCount);
  } else {
    nextStreak = 1;
    nextTodayCount = 1;
  }

  const nextRecentSet = new Set(prev.recentDates);
  nextRecentSet.add(todayKey);
  const nextRecentDates = Array.from(nextRecentSet)
    .sort()
    .slice(-MAX_RECENT_DATES);

  const nextState: ActivityStreakState = {
    currentStreak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    lastActiveDate:
      gap !== null && gap < 0 && prev.lastActiveDate ? prev.lastActiveDate : todayKey,
    recentDates: nextRecentDates,
    todayActionsCount: nextTodayCount,
    lastActionKind: kind,
    updatedAt: now.toISOString(),
  };

  saveActivityStreak(nextState);
  return nextState;
}

export function getStreakSummary(
  state: ActivityStreakState,
  now: Date = new Date()
): ActivityStreakSummary {
  const todayKey = getLocalDateKey(now);
  const gap = state.lastActiveDate
    ? diffLocalDateKeys(state.lastActiveDate, todayKey)
    : null;

  const activeToday = gap === 0;
  const canContinueToday = gap === 1 && state.currentStreak > 0;
  const isAlive = activeToday || canContinueToday || (gap !== null && gap < 0 && state.currentStreak > 0);
  const displayStreak = isAlive ? state.currentStreak : 0;

  const recentSet = new Set(state.recentDates);
  if (state.lastActiveDate) {
    recentSet.add(state.lastActiveDate);
  }

  const last7Days: StreakDayDot[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    last7Days.push({
      dateKey,
      active: recentSet.has(dateKey),
      isToday: offset === 0,
    });
  }

  return {
    displayStreak,
    bestStreak: Math.max(state.bestStreak, displayStreak),
    activeToday,
    canContinueToday,
    todayActionsCount: activeToday ? state.todayActionsCount : 0,
    lastActionKind: state.lastActionKind,
    lastActiveDate: state.lastActiveDate,
    last7Days,
  };
}

export function subscribeActivityStreak(
  listener: (state: ActivityStreakState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const onCustomEvent = (event: Event) => {
    const custom = event as CustomEvent<ActivityStreakState>;
    if (custom.detail) {
      listener(custom.detail);
    } else {
      listener(loadActivityStreak());
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === ACTIVITY_STREAK_KEY || event.key === null) {
      listener(loadActivityStreak());
    }
  };

  window.addEventListener(ACTIVITY_STREAK_EVENT, onCustomEvent);
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener(ACTIVITY_STREAK_EVENT, onCustomEvent);
    window.removeEventListener('storage', onStorage);
  };
}
