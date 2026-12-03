export class CalendarApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarApiError';
    this.status = status;
  }
}

export interface CalendarBusyInterval {
  startMs: number;
  endMs: number;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  startIso: string;
  endIso: string;
  location?: string;
  htmlLink?: string;
  isBusy: boolean;
}

export interface CreateCalendarEventInput {
  summary: string;
  description: string;
  location?: string;
  startIso: string;
  endIso: string;
  timeZone?: string;
}

export function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function fetchCalendarEvents(
  accessToken: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '120',
  });

  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new CalendarApiError(
      `Google Calendar API error (${res.status}): ${errText.slice(0, 300)}`,
      res.status
    );
  }

  const data = (await res.json()) as {
    items?: Array<{
      id?: string;
      status?: string;
      transparency?: string;
      summary?: string;
      location?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  const events: CalendarEventItem[] = [];
  for (const item of data.items || []) {
    if (!item.id || item.status === 'cancelled') continue;
    const rawStart =
      item.start?.dateTime ||
      (item.start?.date ? `${item.start.date}T00:00:00Z` : '');
    const rawEnd =
      item.end?.dateTime ||
      (item.end?.date ? `${item.end.date}T00:00:00Z` : '');

    if (!rawStart || !rawEnd) continue;
    const startMs = Date.parse(rawStart);
    const endMs = Date.parse(rawEnd);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      continue;
    }

    events.push({
      id: item.id,
      summary: item.summary || '(Busy)',
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
      location: item.location || undefined,
      htmlLink: sanitizeHttpUrl(item.htmlLink),
      isBusy: item.transparency !== 'transparent',
    });
  }

  return events;
}

export function findNextOpenSlot(
  busyIntervals: CalendarBusyInterval[],
  targetDayOffset: number,
  durationMinutes: number,
  preferredStartHour: number,
  tzOffsetMinutes: number
): { startIso: string; endIso: string } {
  const safeOffset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : 0;
  const safeDurationMs = Math.max(15, Math.min(180, durationMinutes)) * 60_000;
  const minFutureMs = Date.now() + 15 * 60_000;

  // Represent user's current local wall-clock time via UTC fields on shifted Date
  const nowLocal = new Date(Date.now() - safeOffset * 60_000);
  const baseYear = nowLocal.getUTCFullYear();
  const baseMonth = nowLocal.getUTCMonth();
  const baseDate = nowLocal.getUTCDate();

  const startMinDay = 9 * 60;
  const endMaxDay = 18 * 60 - Math.max(15, durationMinutes);
  const clampedPrefMin = Math.max(
    startMinDay,
    Math.min(endMaxDay, Math.round(preferredStartHour * 60))
  );

  // Ordered candidate start minutes within a workday: preferred..18:00, then 09:00..preferred
  const candidateMinutes: number[] = [];
  for (let m = clampedPrefMin; m <= endMaxDay; m += 30) {
    candidateMinutes.push(m);
  }
  for (let m = startMinDay; m < clampedPrefMin; m += 30) {
    candidateMinutes.push(m);
  }

  for (let offset = Math.max(0, targetDayOffset); offset <= targetDayOffset + 21; offset++) {
    const dayProbe = new Date(Date.UTC(baseYear, baseMonth, baseDate + offset, 12, 0, 0));
    const dow = dayProbe.getUTCDay();
    if (dow === 0 || dow === 6) continue; // Weekdays only

    const dayY = dayProbe.getUTCFullYear();
    const dayM = dayProbe.getUTCMonth();
    const dayD = dayProbe.getUTCDate();

    for (const minuteOfDay of candidateMinutes) {
      const hour = Math.floor(minuteOfDay / 60);
      const minute = minuteOfDay % 60;
      const slotStartMs =
        Date.UTC(dayY, dayM, dayD, hour, minute, 0, 0) + safeOffset * 60_000;
      const slotEndMs = slotStartMs + safeDurationMs;

      if (slotStartMs < minFutureMs) continue;

      const hasConflict = busyIntervals.some(
        (b) => slotStartMs < b.endMs && slotEndMs > b.startMs
      );
      if (!hasConflict) {
        return {
          startIso: new Date(slotStartMs).toISOString(),
          endIso: new Date(slotEndMs).toISOString(),
        };
      }
    }
  }

  // Fallback slot after scan window
  const fallbackProbe = new Date(
    Date.UTC(baseYear, baseMonth, baseDate + targetDayOffset + 22, 12, 0, 0)
  );
  while (fallbackProbe.getUTCDay() === 0 || fallbackProbe.getUTCDay() === 6) {
    fallbackProbe.setUTCDate(fallbackProbe.getUTCDate() + 1);
  }
  const fallbackStartMs =
    Date.UTC(
      fallbackProbe.getUTCFullYear(),
      fallbackProbe.getUTCMonth(),
      fallbackProbe.getUTCDate(),
      10,
      0,
      0,
      0
    ) +
    safeOffset * 60_000;
  return {
    startIso: new Date(fallbackStartMs).toISOString(),
    endIso: new Date(fallbackStartMs + safeDurationMs).toISOString(),
  };
}

export async function createCalendarEvent(
  accessToken: string,
  input: CreateCalendarEventInput
): Promise<{
  id: string;
  summary: string;
  startIso: string;
  endIso: string;
  htmlLink?: string;
}> {
  const startMs = Date.parse(input.startIso);
  const endMs = Date.parse(input.endIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new CalendarApiError('Invalid event start/end timestamps.', 400);
  }

  const payload: Record<string, unknown> = {
    summary: input.summary.slice(0, 200),
    description: input.description.slice(0, 4000),
    start: {
      dateTime: new Date(startMs).toISOString(),
      ...(input.timeZone ? { timeZone: input.timeZone } : {}),
    },
    end: {
      dateTime: new Date(endMs).toISOString(),
      ...(input.timeZone ? { timeZone: input.timeZone } : {}),
    },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: 30 }],
    },
  };

  if (input.location?.trim()) {
    payload.location = input.location.trim().slice(0, 200);
  }

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new CalendarApiError(
      `Google Calendar create error (${res.status}): ${errText.slice(0, 300)}`,
      res.status
    );
  }

  const created = (await res.json()) as {
    id?: string;
    summary?: string;
    htmlLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  };

  return {
    id: created.id || `gcal_${Date.now()}`,
    summary: created.summary || input.summary,
    startIso: created.start?.dateTime || new Date(startMs).toISOString(),
    endIso: created.end?.dateTime || new Date(endMs).toISOString(),
    htmlLink: sanitizeHttpUrl(created.htmlLink),
  };
}

export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<{ deleted: boolean; alreadyGone?: boolean }> {
  const cleanId = eventId.trim();
  if (!cleanId) {
    throw new CalendarApiError('Calendar event ID is required.', 400);
  }

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(cleanId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 404 || res.status === 410) {
    return { deleted: true, alreadyGone: true };
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new CalendarApiError(
      `Google Calendar delete error (${res.status}): ${errText.slice(0, 300)}`,
      res.status
    );
  }

  return { deleted: true };
}
