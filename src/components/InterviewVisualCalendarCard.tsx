import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CalendarSessionKind,
  FollowUpRecord,
  JobListing,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { getSavedJobStatusLabel } from './SavedJobStatusFilter.tsx';

interface RemoteCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
  htmlLink?: string;
}

interface VisualCalendarItem {
  id: string;
  scheduledEventId?: string;
  isFromWorkspaceSchedule?: boolean;
  dateKey: string; // YYYY-MM-DD in local time
  sortTimestamp: number;
  category: 'interview' | 'followup';
  kindKey:
    | 'mock_interview'
    | 'interview_prep'
    | 'google_calendar'
    | 'saved_job_interview'
    | 'application_followup'
    | 'saved_job_deadline';
  title: string;
  company: string;
  role: string;
  timeLabel: string;
  isDeadline: boolean;
  jobUrl?: string;
  calendarLink?: string;
  savedJob?: JobListing;
}

interface InterviewVisualCalendarCardProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  scheduledEvents: ScheduledJobEvent[];
  gmailToken: string | null;
  onAddScheduledEvents?: (events: ScheduledJobEvent[]) => void;
  onRemoveScheduledEvent?: (id: string) => void;
  onSelectRoleForPrep?: (role: string, industry?: string) => void;
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function toLocalDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDateKeyToLocalDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysLocal(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatTimeRange(startIso: string, endIso?: string): string {
  const start = formatTimeShort(startIso);
  if (!start) return '';
  if (!endIso) return start;
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return start;
  }
  const end = formatTimeShort(endIso);
  return end && end !== start ? `${start} – ${end}` : start;
}

function getRelativeDayBadge(
  dateKey: string,
  todayKey: string,
  copy: { todayBadge: string; tomorrowBadge: string; inDaysSuffix: string }
): string {
  const target = parseDateKeyToLocalDate(dateKey);
  const today = parseDateKeyToLocalDate(todayKey);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)
  );
  if (diffDays === 0) return copy.todayBadge;
  if (diffDays === 1) return copy.tomorrowBadge;
  if (diffDays > 1) return `+${diffDays} ${copy.inDaysSuffix}`;
  return '';
}

function computeSavedJobDeadlineDate(job: JobListing, idx: number): Date {
  const today = new Date();
  const todayMid = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  // Offset based on saved job application stage
  const stageOffsetDays =
    job.applicationStatus === 'interviewing'
      ? 3
      : job.applicationStatus === 'applied'
      ? 5
      : 4;

  if (job.postedAt) {
    const parsed = new Date(job.postedAt);
    if (!Number.isNaN(parsed.getTime())) {
      const candidate = addDaysLocal(
        new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()),
        stageOffsetDays
      );
      const diffDays = Math.round(
        (candidate.getTime() - todayMid.getTime()) / (24 * 60 * 60 * 1000)
      );
      // Keep deadline within a relevant window (-7 to +30 days from today)
      if (diffDays >= -7 && diffDays <= 30) {
        return candidate;
      }
    }
  }

  return addDaysLocal(todayMid, stageOffsetDays + (idx % 4));
}

const MONTH_NAMES: Record<UiLanguage, string[]> = {
  az: [
    'Yanvar',
    'Fevral',
    'Mart',
    'Aprel',
    'May',
    'İyun',
    'İyul',
    'Avqust',
    'Sentyabr',
    'Oktyabr',
    'Noyabr',
    'Dekabr',
  ],
  ru: [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

const SHORT_MONTH_NAMES: Record<UiLanguage, string[]> = {
  az: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'],
  ru: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function getMondayOfWeek(d: Date): Date {
  const weekday = (d.getDay() + 6) % 7;
  return addDaysLocal(d, -weekday);
}

export const InterviewVisualCalendarCard: React.FC<
  InterviewVisualCalendarCardProps
> = ({
  uiLang,
  savedJobs,
  followUps,
  scheduledEvents,
  gmailToken,
  onAddScheduledEvents,
  onRemoveScheduledEvent,
  onSelectRoleForPrep,
}) => {
  const copy = UI_COPY[uiLang].interview.visualCalendar;

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [gridMode, setGridMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'interview' | 'followup'
  >('all');

  const [remoteEvents, setRemoteEvents] = useState<RemoteCalendarEvent[]>([]);
  const [syncingRemote, setSyncingRemote] = useState(false);

  // Quick-add local workspace scheduledCalendarEvents form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [formKind, setFormKind] = useState<CalendarSessionKind>('interview_prep');
  const [formJobUrl, setFormJobUrl] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formRole, setFormRole] = useState('');
  const [formDate, setFormDate] = useState(todayKey);
  const [formTime, setFormTime] = useState('10:00');
  const [formDuration, setFormDuration] = useState<number>(45);
  const [formSummary, setFormSummary] = useState('');
  const [formError, setFormError] = useState('');

  const fetchGoogleCalendarEvents = useCallback(async () => {
    if (!gmailToken || syncingRemote) return;
    setSyncingRemote(true);
    try {
      const data = await apiJson<{ events?: RemoteCalendarEvent[] }>(
        '/api/calendar/events',
        {
          uiLang,
          googleAccessToken: gmailToken,
        }
      );
      if (Array.isArray(data.events)) {
        setRemoteEvents(data.events);
      }
    } catch {
      // Quietly fallback to local scheduled & saved job events
    } finally {
      setSyncingRemote(false);
    }
  }, [gmailToken, syncingRemote, uiLang]);

  useEffect(() => {
    if (gmailToken) {
      void fetchGoogleCalendarEvents();
    } else {
      setRemoteEvents([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmailToken]);

  const savedJobsByUrl = useMemo(() => {
    const map = new Map<string, JobListing>();
    for (const j of savedJobs) {
      if (j.sourceUrl) map.set(j.sourceUrl, j);
    }
    return map;
  }, [savedJobs]);

  // Merge scheduled interviews, Google Calendar events, follow-ups, and saved-job deadlines
  const allItems: VisualCalendarItem[] = useMemo(() => {
    const items: VisualCalendarItem[] = [];
    const seenCalendarIds = new Set<string>();
    const savedJobUrlsWithFollowup = new Set<string>();
    const savedJobUrlsWithInterview = new Set<string>();

    // 1. Scheduled Workspace Calendar Events (mock_interview, interview_prep, application_followup)
    for (const ev of scheduledEvents) {
      const d = new Date(ev.startIso);
      if (Number.isNaN(d.getTime())) continue;
      if (ev.calendarEventId) seenCalendarIds.add(ev.calendarEventId);

      const matchedJob =
        (ev.jobUrl ? savedJobsByUrl.get(ev.jobUrl) : undefined) ||
        savedJobs.find(
          (j) =>
            j.company.toLowerCase() === (ev.company || '').toLowerCase() &&
            j.title.toLowerCase() === (ev.jobTitle || '').toLowerCase()
        );

      const isFollowUp = ev.kind === 'application_followup';
      if (matchedJob?.sourceUrl) {
        if (isFollowUp) {
          savedJobUrlsWithFollowup.add(matchedJob.sourceUrl);
        } else {
          savedJobUrlsWithInterview.add(matchedJob.sourceUrl);
        }
      }

      items.push({
        id: `sched_${ev.id}`,
        scheduledEventId: ev.id,
        isFromWorkspaceSchedule: true,
        dateKey: toLocalDateKey(d),
        sortTimestamp: d.getTime(),
        category: isFollowUp ? 'followup' : 'interview',
        kindKey: ev.kind,
        title: ev.summary || ev.jobTitle || ev.company,
        company: ev.company || matchedJob?.company || '',
        role: ev.jobTitle || matchedJob?.title || '',
        timeLabel:
          formatTimeRange(ev.startIso, ev.endIso) ||
          (isFollowUp ? copy.deadlineLabel : ''),
        isDeadline: isFollowUp,
        jobUrl: ev.jobUrl || matchedJob?.sourceUrl,
        calendarLink: ev.htmlLink,
        savedJob: matchedJob,
      });
    }

    // 2. Live Google Calendar events (career / interview / follow-up / saved-company matches)
    for (const rev of remoteEvents) {
      if (seenCalendarIds.has(rev.id)) continue;
      const d = new Date(rev.startIso);
      if (Number.isNaN(d.getTime())) continue;

      const haystack = `${rev.summary} ${rev.description || ''}`.toLowerCase();
      const matchesCareerKeyword =
        /interview|müsahibə|интервью|mock|sınaq|follow-?up|izləmə|screening|technical round|hr call|offer/.test(
          haystack
        );
      const matchedJob = savedJobs.find((j) =>
        haystack.includes(j.company.trim().toLowerCase())
      );

      if (!matchesCareerKeyword && !matchedJob) continue;

      const isFollowUp = /follow-?up|izləmə|deadline/.test(haystack);
      if (matchedJob?.sourceUrl) {
        if (isFollowUp) {
          savedJobUrlsWithFollowup.add(matchedJob.sourceUrl);
        } else {
          savedJobUrlsWithInterview.add(matchedJob.sourceUrl);
        }
      }

      items.push({
        id: `gcal_${rev.id}`,
        dateKey: toLocalDateKey(d),
        sortTimestamp: d.getTime(),
        category: isFollowUp ? 'followup' : 'interview',
        kindKey: isFollowUp ? 'application_followup' : 'google_calendar',
        title: rev.summary,
        company: matchedJob?.company || rev.location || '',
        role: matchedJob?.title || '',
        timeLabel: rev.startIso.includes('T')
          ? formatTimeShort(rev.startIso)
          : copy.deadlineLabel,
        isDeadline: isFollowUp,
        jobUrl: matchedJob?.sourceUrl,
        calendarLink: rev.htmlLink,
        savedJob: matchedJob,
      });
    }

    // 3. Follow-Up Records matched to saved jobs or active outreach
    const seenFollowUpCompanyRole = new Set<string>();
    for (const fu of followUps) {
      if (fu.status === 'closed') continue;
      const d = new Date(fu.nextFollowUpDate);
      if (Number.isNaN(d.getTime())) continue;
      const dateKey = toLocalDateKey(d);
      const key = `${fu.company.trim().toLowerCase()}|${fu.role
        .trim()
        .toLowerCase()}`;
      seenFollowUpCompanyRole.add(key);

      const matchedJob = savedJobs.find(
        (j) =>
          j.company.trim().toLowerCase() === fu.company.trim().toLowerCase()
      );
      if (matchedJob?.sourceUrl) {
        if (savedJobUrlsWithFollowup.has(matchedJob.sourceUrl)) continue;
        savedJobUrlsWithFollowup.add(matchedJob.sourceUrl);
      }

      items.push({
        id: `fu_${fu.id}`,
        dateKey,
        sortTimestamp: new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate(),
          10,
          0
        ).getTime(),
        category: 'followup',
        kindKey: 'application_followup',
        title: `${fu.company} — ${fu.role}`,
        company: fu.company,
        role: fu.role,
        timeLabel: copy.deadlineLabel,
        isDeadline: true,
        jobUrl: matchedJob?.sourceUrl,
        savedJob: matchedJob,
      });
    }

    // 4. Saved Jobs: derive Follow-Up Deadlines & active Interviewing milestones
    savedJobs.forEach((job, idx) => {
      const compRoleKey = `${job.company.trim().toLowerCase()}|${job.title
        .trim()
        .toLowerCase()}`;

      // If status is 'interviewing' and no scheduled interview exists yet, surface interview milestone
      if (
        job.applicationStatus === 'interviewing' &&
        !savedJobUrlsWithInterview.has(job.sourceUrl)
      ) {
        const interviewTargetDate = addDaysLocal(
          new Date(),
          1 + (idx % 3)
        );
        items.push({
          id: `saved_int_${job.id || idx}`,
          dateKey: toLocalDateKey(interviewTargetDate),
          sortTimestamp: new Date(
            interviewTargetDate.getFullYear(),
            interviewTargetDate.getMonth(),
            interviewTargetDate.getDate(),
            11,
            0
          ).getTime(),
          category: 'interview',
          kindKey: 'saved_job_interview',
          title: `${job.company} — ${job.title}`,
          company: job.company,
          role: job.title,
          timeLabel: getSavedJobStatusLabel('interviewing', uiLang),
          isDeadline: false,
          jobUrl: job.sourceUrl,
          savedJob: job,
        });
      }

      // Surface follow-up deadline for active saved / applied / interviewing jobs
      if (
        job.applicationStatus !== 'offer' &&
        job.applicationStatus !== 'rejected' &&
        job.applicationStatus !== 'withdrawn' &&
        !savedJobUrlsWithFollowup.has(job.sourceUrl) &&
        !seenFollowUpCompanyRole.has(compRoleKey)
      ) {
        const deadlineDate = computeSavedJobDeadlineDate(job, idx);
        items.push({
          id: `saved_fu_${job.id || idx}`,
          dateKey: toLocalDateKey(deadlineDate),
          sortTimestamp: new Date(
            deadlineDate.getFullYear(),
            deadlineDate.getMonth(),
            deadlineDate.getDate(),
            17,
            0
          ).getTime(),
          category: 'followup',
          kindKey: 'saved_job_deadline',
          title: `${job.company} — ${job.title}`,
          company: job.company,
          role: job.title,
          timeLabel: copy.deadlineLabel,
          isDeadline: true,
          jobUrl: job.sourceUrl,
          savedJob: job,
        });
      }
    });

    return items.sort((a, b) => a.sortTimestamp - b.sortTimestamp);
  }, [
    scheduledEvents,
    remoteEvents,
    followUps,
    savedJobs,
    savedJobsByUrl,
    uiLang,
    copy.deadlineLabel,
  ]);

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'all') return allItems;
    return allItems.filter((item) => item.category === categoryFilter);
  }, [allItems, categoryFilter]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, VisualCalendarItem[]>();
    for (const item of filteredItems) {
      const arr = map.get(item.dateKey) || [];
      arr.push(item);
      map.set(item.dateKey, arr);
    }
    return map;
  }, [filteredItems]);

  const totalInterviews = useMemo(
    () => allItems.filter((i) => i.category === 'interview').length,
    [allItems]
  );
  const totalDeadlines = useMemo(
    () => allItems.filter((i) => i.category === 'followup').length,
    [allItems]
  );
  const scheduledWorkspaceCount = scheduledEvents.length;

  // Build 6-week (or 5-week) Monday-first month grid
  const calendarCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);

    // Monday=0 ... Sunday=6
    const startWeekday = (firstOfMonth.getDay() + 6) % 7;
    const totalDaysInMonth = lastOfMonth.getDate();
    const totalNeeded = startWeekday + totalDaysInMonth;
    const cellCount = totalNeeded > 35 ? 42 : 35;

    const cells: Array<{
      dateKey: string;
      dayNumber: number;
      inCurrentMonth: boolean;
      isToday: boolean;
    }> = [];

    for (let i = 0; i < cellCount; i++) {
      const date = new Date(year, month, 1 - startWeekday + i);
      const dateKey = toLocalDateKey(date);
      cells.push({
        dateKey,
        dayNumber: date.getDate(),
        inCurrentMonth: date.getMonth() === month,
        isToday: dateKey === todayKey,
      });
    }

    return cells;
  }, [cursorDate, todayKey]);

  // Build 7-day Monday-first weekly grid around cursorDate
  const weekCells = useMemo(() => {
    const monday = getMondayOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDaysLocal(monday, i);
      const dateKey = toLocalDateKey(date);
      return {
        dateKey,
        dayNumber: date.getDate(),
        monthShort: SHORT_MONTH_NAMES[uiLang][date.getMonth()] || '',
        weekdayLabel: copy.weekdays[i] || '',
        isToday: dateKey === todayKey,
      };
    });
  }, [cursorDate, todayKey, uiLang, copy.weekdays]);

  const monthHeading = useMemo(() => {
    const monthName = MONTH_NAMES[uiLang][cursorDate.getMonth()] || '';
    return `${monthName} ${cursorDate.getFullYear()}`;
  }, [cursorDate, uiLang]);

  const weekHeading = useMemo(() => {
    const monday = getMondayOfWeek(cursorDate);
    const sunday = addDaysLocal(monday, 6);
    const startShort = SHORT_MONTH_NAMES[uiLang][monday.getMonth()] || '';
    const endShort = SHORT_MONTH_NAMES[uiLang][sunday.getMonth()] || '';
    if (monday.getMonth() === sunday.getMonth()) {
      return `${monday.getDate()}–${sunday.getDate()} ${endShort} ${sunday.getFullYear()}`;
    }
    return `${monday.getDate()} ${startShort} – ${sunday.getDate()} ${endShort} ${sunday.getFullYear()}`;
  }, [cursorDate, uiLang]);

  const activePeriodHeading = gridMode === 'month' ? monthHeading : weekHeading;

  const selectedDayItems = useMemo(
    () => itemsByDate.get(selectedDateKey) || [],
    [itemsByDate, selectedDateKey]
  );

  const upcomingItems = useMemo(() => {
    return filteredItems.filter((i) => i.dateKey >= todayKey).slice(0, 8);
  }, [filteredItems, todayKey]);

  const handleJumpToItemDate = (item: VisualCalendarItem) => {
    const d = parseDateKeyToLocalDate(item.dateKey);
    setCursorDate(d);
    setSelectedDateKey(item.dateKey);
  };

  const escapeIcsText = (value: string) =>
    value
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const toIcsUtcStamp = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const toIcsDateOnly = (dateKey: string) => dateKey.replace(/-/g, '');

  const handleExportIcs = () => {
    if (allItems.length === 0) return;
    const nowStamp = toIcsUtcStamp(new Date());
    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NIGAR Career Assistant//Interview Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
    ];

    for (const item of allItems) {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${item.id.replace(/[^a-zA-Z0-9_-]/g, '_')}@nigar.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      if (item.isDeadline) {
        const start = parseDateKeyToLocalDate(item.dateKey);
        const end = addDaysLocal(start, 1);
        lines.push(`DTSTART;VALUE=DATE:${toIcsDateOnly(item.dateKey)}`);
        lines.push(`DTEND;VALUE=DATE:${toIcsDateOnly(toLocalDateKey(end))}`);
      } else {
        const start = new Date(item.sortTimestamp);
        const end = new Date(item.sortTimestamp + 60 * 60 * 1000);
        lines.push(`DTSTART:${toIcsUtcStamp(start)}`);
        lines.push(`DTEND:${toIcsUtcStamp(end)}`);
      }
      const summary = [item.title, item.company && !item.title.includes(item.company) ? `(${item.company})` : '']
        .filter(Boolean)
        .join(' ');
      lines.push(`SUMMARY:${escapeIcsText(summary || 'Interview Event')}`);
      const descParts = [
        item.company ? `Company: ${item.company}` : '',
        item.role ? `Role: ${item.role}` : '',
        item.jobUrl ? `Job: ${item.jobUrl}` : '',
      ].filter(Boolean);
      if (descParts.length > 0) {
        lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
      }
      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nigar_interview_calendar_${todayKey}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleOpenAddForm = () => {
    setFormDate(selectedDateKey || todayKey);
    setFormError('');
    setShowAddForm((prev) => !prev);
  };

  const handleSelectFormJob = (url: string) => {
    setFormJobUrl(url);
    if (!url) return;
    const job = savedJobsByUrl.get(url);
    if (job) {
      setFormCompany(job.company);
      setFormRole(job.title);
    }
  };

  const handleSubmitNewEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddScheduledEvents) return;
    const company = formCompany.trim();
    const roleTitle = formRole.trim();
    if ((!company && !roleTitle) || !formDate || !formTime) {
      setFormError(copy.form.validationError);
      return;
    }

    const [year, month, day] = formDate.split('-').map(Number);
    const [hour, minute] = formTime.split(':').map(Number);
    const startDate = new Date(
      year,
      (month || 1) - 1,
      day || 1,
      hour || 0,
      minute || 0,
      0
    );
    if (Number.isNaN(startDate.getTime())) {
      setFormError(copy.form.validationError);
      return;
    }
    const endDate = new Date(
      startDate.getTime() + Math.max(15, formDuration) * 60_000
    );

    const defaultTitle =
      formKind === 'application_followup'
        ? `${copy.kinds.application_followup}: ${company || roleTitle}`
        : `${copy.kinds[formKind]}: ${roleTitle || company}${
            company && roleTitle ? ` — ${company}` : ''
          }`;

    const newEvent: ScheduledJobEvent = {
      id: `local_cal_${Date.now()}`,
      calendarEventId: '',
      jobUrl: formJobUrl,
      jobTitle: roleTitle,
      company,
      kind: formKind,
      summary: formSummary.trim() || defaultTitle,
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
      createdAt: new Date().toISOString(),
    };

    onAddScheduledEvents([newEvent]);
    setCursorDate(
      new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())
    );
    setSelectedDateKey(toLocalDateKey(startDate));
    setFormSummary('');
    setFormError('');
    setShowAddForm(false);
  };

  return (
    <section
      id="interview-visual-calendar-section"
      aria-label={copy.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      {/* Top Header + Summary Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-sm bg-teal-700 dark:bg-teal-500 inline-block"
            />
            <span>{copy.interviewsCountLabel}:</span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalInterviews}
            </strong>
          </span>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-sm bg-amber-600 dark:bg-amber-500 inline-block"
            />
            <span>{copy.deadlinesCountLabel}:</span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalDeadlines}
            </strong>
          </span>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>

          <span className="inline-flex items-center gap-1">
            <span>{copy.scheduledBadge}:</span>
            <strong
              data-testid="calendar-scheduled-count"
              className="font-mono tabular-nums text-slate-900 dark:text-slate-100"
            >
              {scheduledWorkspaceCount}
            </strong>
          </span>

          {onAddScheduledEvents && (
            <button
              type="button"
              onClick={handleOpenAddForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
            >
              {showAddForm ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{showAddForm ? copy.cancelAddBtn : copy.addEventBtn}</span>
            </button>
          )}

          {allItems.length > 0 && (
            <button
              id="visual-calendar-export-ics-btn"
              type="button"
              onClick={handleExportIcs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {uiLang === 'az'
                  ? '.ics ixrac'
                  : uiLang === 'ru'
                  ? 'Экспорт .ics'
                  : 'Export .ics'}
              </span>
            </button>
          )}

          {gmailToken && (
            <button
              type="button"
              onClick={() => void fetchGoogleCalendarEvents()}
              disabled={syncingRemote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingRemote ? 'animate-spin' : ''}`}
              />
              <span>{syncingRemote ? copy.syncingBtn : copy.syncBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Quick-Add Form for Workspace Scheduled Interviews & Follow-up Deadlines */}
      {showAddForm && onAddScheduledEvents && (
        <form
          onSubmit={handleSubmitNewEvent}
          className="border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/70 dark:bg-slate-950/60 space-y-3"
        >
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            {copy.form.title}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="visual-cal-kind"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.kindLabel}
              </label>
              <select
                id="visual-cal-kind"
                value={formKind}
                onChange={(e) =>
                  setFormKind(e.target.value as CalendarSessionKind)
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              >
                <option value="interview_prep">{copy.form.kindInterview}</option>
                <option value="application_followup">
                  {copy.form.kindFollowUp}
                </option>
                <option value="mock_interview">{copy.form.kindMock}</option>
              </select>
            </div>

            {savedJobs.length > 0 && (
              <div>
                <label
                  htmlFor="visual-cal-saved-job"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.form.savedJobLabel}
                </label>
                <select
                  id="visual-cal-saved-job"
                  value={formJobUrl}
                  onChange={(e) => handleSelectFormJob(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
                >
                  <option value="">{copy.form.savedJobNone}</option>
                  {savedJobs.map((job) => (
                    <option key={job.sourceUrl} value={job.sourceUrl}>
                      {job.company} — {job.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="visual-cal-company"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.companyLabel}
              </label>
              <input
                id="visual-cal-company"
                type="text"
                value={formCompany}
                onChange={(e) => setFormCompany(e.target.value)}
                placeholder={copy.form.companyPlaceholder}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="visual-cal-role"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.roleLabel}
              </label>
              <input
                id="visual-cal-role"
                type="text"
                value={formRole}
                onChange={(e) => setFormRole(e.target.value)}
                placeholder={copy.form.rolePlaceholder}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="visual-cal-date"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.dateLabel}
              </label>
              <input
                id="visual-cal-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="visual-cal-time"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.timeLabel}
              </label>
              <input
                id="visual-cal-time"
                type="time"
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="visual-cal-duration"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.durationLabel}
              </label>
              <select
                id="visual-cal-duration"
                value={formDuration}
                onChange={(e) => setFormDuration(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              >
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min</option>
                <option value={90}>90 min</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label
                htmlFor="visual-cal-summary"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.form.summaryLabel}
              </label>
              <input
                id="visual-cal-summary"
                type="text"
                value={formSummary}
                onChange={(e) => setFormSummary(e.target.value)}
                placeholder={copy.form.summaryPlaceholder}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs text-red-700 dark:text-red-400">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {copy.cancelAddBtn}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
            >
              {copy.form.submitBtn}
            </button>
          </div>
        </form>
      )}

      {/* Filter Segmented Control + Monthly/Weekly Grid Toggle + Navigation */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            {(['all', 'interview', 'followup'] as const).map((key) => {
              const active = categoryFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategoryFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.filters[key]}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label={copy.title}
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {(['month', 'week'] as const).map((mode) => {
              const active = gridMode === mode;
              return (
                <button
                  key={mode}
                  id={`calendar-grid-mode-${mode}`}
                  type="button"
                  onClick={() => {
                    if (mode === 'week' && selectedDateKey) {
                      setCursorDate(parseDateKeyToLocalDate(selectedDateKey));
                    }
                    setGridMode(mode);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.gridModes[mode]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start xl:self-auto">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursorDate(
                new Date(now.getFullYear(), now.getMonth(), now.getDate())
              );
              setSelectedDateKey(todayKey);
            }}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {copy.todayBtn}
          </button>

          <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 overflow-hidden">
            <button
              type="button"
              id="calendar-nav-prev-btn"
              aria-label={
                gridMode === 'month' ? copy.prevMonthAria : copy.prevWeekAria
              }
              onClick={() =>
                setCursorDate((prev) =>
                  gridMode === 'month'
                    ? new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                    : addDaysLocal(prev, -7)
                )
              }
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 border-r border-slate-200 dark:border-slate-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span
              data-testid="calendar-period-heading"
              className="px-3 text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 min-w-[164px] text-center whitespace-nowrap"
            >
              {activePeriodHeading}
            </span>
            <button
              type="button"
              id="calendar-nav-next-btn"
              aria-label={
                gridMode === 'month' ? copy.nextMonthAria : copy.nextWeekAria
              }
              onClick={() =>
                setCursorDate((prev) =>
                  gridMode === 'month'
                    ? new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                    : addDaysLocal(prev, 7)
                )
              }
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 border-l border-slate-200 dark:border-slate-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid + Day Agenda Split */}
      {allItems.length === 0 ? (
        <div className="p-6 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-600 dark:text-slate-400 text-center space-y-3">
          <p>{copy.emptyAll}</p>
          {onAddScheduledEvents && (
            <button
              type="button"
              onClick={handleOpenAddForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addEventBtn}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-5 items-start">
          {/* Monthly OR Weekly Calendar Grid */}
          {gridMode === 'month' ? (
            <div
              id="interview-monthly-grid"
              className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden"
            >
              <div className="grid grid-cols-7 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                {copy.weekdays.map((wd) => (
                  <div
                    key={wd}
                    className="py-2 text-center text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {calendarCells.map((cell) => {
                  const dayItems = itemsByDate.get(cell.dateKey) || [];
                  const isSelected = cell.dateKey === selectedDateKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.dateKey)}
                      className={`min-h-[76px] sm:min-h-[90px] p-1.5 text-left flex flex-col gap-1 transition-colors focus:outline-none ${
                        isSelected
                          ? 'bg-teal-50/60 dark:bg-teal-950/50 ring-1 ring-inset ring-teal-600 dark:ring-teal-500'
                          : cell.inCurrentMonth
                          ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          : 'bg-slate-50/60 dark:bg-slate-950/70 text-slate-400 dark:text-slate-600 hover:bg-slate-100/70 dark:hover:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-mono tabular-nums leading-none px-1.5 py-0.5 rounded ${
                            cell.isToday
                              ? 'bg-teal-700 dark:bg-teal-600 text-white font-semibold'
                              : cell.inCurrentMonth
                              ? 'text-slate-800 dark:text-slate-200 font-medium'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 sm:hidden">
                            {dayItems.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-0.5 w-full overflow-hidden">
                        {dayItems.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            title={`${ev.title} (${copy.kinds[ev.kindKey]})`}
                            className={`hidden sm:block text-[10px] leading-tight px-1.5 py-0.5 rounded truncate border ${
                              ev.category === 'interview'
                                ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200 font-medium'
                                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-medium'
                            }`}
                          >
                            {ev.company || ev.title}
                          </div>
                        ))}

                        {/* Mobile compact color bars */}
                        {dayItems.length > 0 && (
                          <div className="flex items-center gap-0.5 sm:hidden pt-0.5">
                            {dayItems.slice(0, 3).map((ev) => (
                              <span
                                key={ev.id}
                                className={`h-1.5 flex-1 rounded-sm ${
                                  ev.category === 'interview'
                                    ? 'bg-teal-700 dark:bg-teal-500'
                                    : 'bg-amber-600 dark:bg-amber-500'
                                }`}
                              />
                            ))}
                          </div>
                        )}

                        {dayItems.length > 2 && (
                          <div className="hidden sm:block text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pl-1">
                            {copy.moreCountPrefix}
                            {dayItems.length - 2}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              id="interview-weekly-grid"
              className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden bg-white dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                {weekCells.map((cell) => {
                  const dayItems = itemsByDate.get(cell.dateKey) || [];
                  const isSelected = cell.dateKey === selectedDateKey;
                  return (
                    <div
                      key={cell.dateKey}
                      className={`flex flex-col min-h-[110px] md:min-h-[260px] ${
                        isSelected
                          ? 'bg-teal-50/35 dark:bg-teal-950/30'
                          : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDateKey(cell.dateKey)}
                        className={`w-full px-2 py-2 border-b border-slate-200 dark:border-slate-800 flex md:flex-col items-center justify-between md:justify-center gap-1 text-center transition-colors ${
                          isSelected
                            ? 'bg-teal-50/80 dark:bg-teal-950/60'
                            : 'bg-slate-50 dark:bg-slate-950 hover:bg-slate-100/70 dark:hover:bg-slate-900'
                        }`}
                      >
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                          {cell.weekdayLabel}
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                            cell.isToday
                              ? 'bg-teal-700 dark:bg-teal-600 text-white font-semibold'
                              : isSelected
                              ? 'text-teal-800 dark:text-teal-300 font-semibold'
                              : 'text-slate-800 dark:text-slate-200 font-medium'
                          }`}
                        >
                          {cell.dayNumber} {cell.monthShort}
                        </span>
                      </button>

                      <div className="p-1.5 space-y-1.5 flex-1">
                        {dayItems.length === 0 ? (
                          <div className="text-[11px] text-slate-400 dark:text-slate-600 py-2 text-center">
                            {copy.weekNoEvents}
                          </div>
                        ) : (
                          dayItems.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => setSelectedDateKey(cell.dateKey)}
                              title={`${ev.title} (${copy.kinds[ev.kindKey]})`}
                              className={`w-full text-left p-1.5 rounded border space-y-0.5 transition-colors ${
                                ev.category === 'interview'
                                  ? 'bg-teal-50/80 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-950 dark:text-teal-100 hover:border-teal-400 dark:hover:border-teal-600'
                                  : 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 hover:border-amber-400 dark:hover:border-amber-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px]">
                                <span
                                  className={`font-semibold truncate ${
                                    ev.category === 'interview'
                                      ? 'text-teal-800 dark:text-teal-300'
                                      : 'text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  {ev.category === 'interview'
                                    ? copy.typeTags.interview
                                    : copy.typeTags.deadline}
                                </span>
                                {ev.timeLabel && (
                                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                                    {ev.timeLabel.split(' – ')[0]}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-semibold leading-snug line-clamp-2">
                                {ev.company || ev.title}
                              </div>
                              {(ev.role || ev.title) && (
                                <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                                  {ev.role || ev.title}
                                </div>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Right Column: Selected Day + Upcoming Deadlines & Interviews */}
          <div className="space-y-4">
            {/* Selected Day Details */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/50">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {copy.selectedDayTitle}
                </h3>
                <span className="text-xs font-mono tabular-nums text-teal-800 dark:text-teal-300 font-semibold">
                  {selectedDateKey}
                </span>
              </div>

              {selectedDayItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {copy.noDayItems}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold ${
                            item.category === 'interview'
                              ? 'text-teal-800 dark:text-teal-300'
                              : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {copy.kinds[item.kindKey]}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{item.timeLabel}</span>
                        </span>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.role || item.title}
                        </div>
                        {item.company && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>{item.company}</span>
                            {item.savedJob?.applicationStatus && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-slate-300 dark:text-slate-700"
                                >
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {getSavedJobStatusLabel(
                                    item.savedJob.applicationStatus,
                                    uiLang
                                  )}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {onSelectRoleForPrep && (item.role || item.company) && (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectRoleForPrep(
                                  item.role || item.title,
                                  item.savedJob?.company
                                )
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline"
                            >
                              <Briefcase className="w-3 h-3" />
                              <span>{copy.prepRoleBtn}</span>
                            </button>
                          )}
                          {isSafeHttpUrl(item.jobUrl) && (
                            <a
                              href={item.jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
                            >
                              <span>{copy.openJobBtn}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {isSafeHttpUrl(item.calendarLink) && (
                            <a
                              href={item.calendarLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
                            >
                              <span>{copy.openCalendarBtn}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        {item.scheduledEventId && onRemoveScheduledEvent && (
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveScheduledEvent(item.scheduledEventId!)
                            }
                            aria-label={copy.removeEventBtn}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 dark:text-red-400 hover:underline"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{copy.removeEventBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Chronological List */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {copy.upcomingTitle}
              </h3>
              {upcomingItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {copy.noUpcomingItems}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {upcomingItems.map((item) => {
                    const relBadge = getRelativeDayBadge(
                      item.dateKey,
                      todayKey,
                      copy
                    );
                    return (
                      <button
                        key={`up_${item.id}`}
                        type="button"
                        onClick={() => handleJumpToItemDate(item)}
                        className="w-full py-2 text-left flex items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded px-1 -mx-1 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.company || item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            <span
                              className={
                                item.category === 'interview'
                                  ? 'text-teal-800 dark:text-teal-300 font-medium'
                                  : 'text-amber-800 dark:text-amber-300 font-medium'
                              }
                            >
                              {copy.kinds[item.kindKey]}
                            </span>
                            {item.role ? ` · ${item.role}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0 pt-0.5">
                          <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {item.dateKey}
                          </div>
                          {relBadge && (
                            <div className="text-[10px] font-medium text-teal-700 dark:text-teal-400">
                              {relBadge}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
