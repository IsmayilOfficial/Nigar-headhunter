export const GUEST_TRIAL_LIMIT = 3;
const STORAGE_KEY = 'nigar_guest_trial_used_v1';

export interface GuestTrialState {
  used: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
}

export function getGuestTrialState(): GuestTrialState {
  let used = 0;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed > 0) {
      used = Math.min(parsed, GUEST_TRIAL_LIMIT);
    }
  } catch {
    used = 0;
  }
  const remaining = Math.max(0, GUEST_TRIAL_LIMIT - used);
  return {
    used,
    limit: GUEST_TRIAL_LIMIT,
    remaining,
    exhausted: remaining === 0,
  };
}

export function consumeGuestTrial(): GuestTrialState {
  const current = getGuestTrialState();
  if (current.exhausted) return current;
  const nextUsed = Math.min(GUEST_TRIAL_LIMIT, current.used + 1);
  try {
    window.localStorage.setItem(STORAGE_KEY, String(nextUsed));
  } catch {
    // ignore storage failures
  }
  return {
    used: nextUsed,
    limit: GUEST_TRIAL_LIMIT,
    remaining: Math.max(0, GUEST_TRIAL_LIMIT - nextUsed),
    exhausted: nextUsed >= GUEST_TRIAL_LIMIT,
  };
}

export function resetGuestTrial(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
