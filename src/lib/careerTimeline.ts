import type {
  CandidateProfile,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobListing,
  PostInterviewDebriefEntry,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';

export type CareerTimelineLane = 'milestone' | 'activity';

export type CareerTimelineEventKind =
  | 'experience_start'
  | 'education_milestone'
  | 'offer'
  | 'interview'
  | 'reply'
  | 'application'
  | 'job_saved'
  | 'document';

export interface CareerTimelineEvent {
  id: string;
  date: Date;
  dateIso: string;
  formattedDate: string;
  lane: CareerTimelineLane;
  kind: CareerTimelineEventKind;
  title: string;
  subtitle: string;
  detail?: string;
}

export interface CareerTimelineDataset {
  events: CareerTimelineEvent[];
  milestonesCount: number;
  activityCount: number;
  applicationsCount: number;
  interviewsCount: number;
  offersCount: number;
  earliestDate: Date | null;
  latestDate: Date | null;
}

export function parseFlexibleDate(raw?: string): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /^(present|current|now|indiki|cari|настоящее)$/i.test(trimmed)) {
    return null;
  }

  // Exact YYYY-MM-DD
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (ymd) {
    const d = new Date(
      Number(ymd[1]),
      Number(ymd[2]) - 1,
      Number(ymd[3]),
      12,
      0,
      0,
      0
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM or YYYY/MM
  const ym = /^(\d{4})[-/](\d{1,2})$/.exec(trimmed);
  if (ym) {
    const month = Number(ym[2]);
    if (month >= 1 && month <= 12) {
      return new Date(Number(ym[1]), month - 1, 15, 12, 0, 0, 0);
    }
  }

  // MM/YYYY or MM-YYYY
  const my = /^(\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (my) {
    const month = Number(my[1]);
    if (month >= 1 && month <= 12) {
      return new Date(Number(my[2]), month - 1, 15, 12, 0, 0, 0);
    }
  }

  // Pure year YYYY (e.g., education year or experience year)
  const yearOnly = /^(\d{4})$/.exec(trimmed);
  if (yearOnly) {
    const yr = Number(yearOnly[1]);
    if (yr >= 1970 && yr <= 2040) {
      return new Date(yr, 5, 15, 12, 0, 0, 0);
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const yr = parsed.getFullYear();
  if (yr < 1970 || yr > 2040) return null;
  return parsed;
}

const AZ_SHORT_MONTHS = [
  'Yan',
  'Fev',
  'Mar',
  'Apr',
  'May',
  'İyn',
  'İyl',
  'Avq',
  'Sen',
  'Okt',
  'Noy',
  'Dek',
];

function formatTimelineDate(date: Date, uiLang: UiLanguage): string {
  if (uiLang === 'az') {
    const day = String(date.getDate()).padStart(2, '0');
    const mon = AZ_SHORT_MONTHS[date.getMonth()] || String(date.getMonth() + 1);
    return `${day} ${mon} ${date.getFullYear()}`;
  }
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function normalizePair(a?: string, b?: string): string {
  return `${(a || '').trim().toLowerCase()}::${(b || '').trim().toLowerCase()}`;
}

export interface BuildCareerTimelineInput {
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  drafts: EmailDraft[];
  scheduledCalendarEvents: ScheduledJobEvent[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
  uiLang: UiLanguage;
  now?: Date;
}

export function buildCareerTimelineDataset({
  profile,
  documents,
  savedJobs,
  followUps,
  drafts,
  scheduledCalendarEvents,
  postInterviewDebriefs = [],
  uiLang,
  now = new Date(),
}: BuildCareerTimelineInput): CareerTimelineDataset {
  const events: CareerTimelineEvent[] = [];
  const seenKeys = new Set<string>();

  const pushEvent = (
    uniqueKey: string,
    date: Date,
    lane: CareerTimelineLane,
    kind: CareerTimelineEventKind,
    title: string,
    subtitle: string,
    detail?: string
  ) => {
    if (seenKeys.has(uniqueKey)) return;
    seenKeys.add(uniqueKey);
    events.push({
      id: uniqueKey,
      date,
      dateIso: date.toISOString(),
      formattedDate: formatTimelineDate(date, uiLang),
      lane,
      kind,
      title: title.trim() || '—',
      subtitle: subtitle.trim(),
      detail: detail?.trim() || undefined,
    });
  };

  // 1. Career Experience Milestones (profile.experience)
  for (const exp of profile.experience || []) {
    const startDate = parseFlexibleDate(exp.startDate);
    if (startDate) {
      pushEvent(
        `exp_${exp.id}`,
        startDate,
        'milestone',
        'experience_start',
        exp.role || (uiLang === 'az' ? 'Karyera rolu' : 'Карьерный этап'),
        exp.company || exp.location || '',
        exp.highlights?.[0]
      );
    }
  }

  // 2. Education Milestones (profile.education)
  for (const edu of profile.education || []) {
    const eduDate = parseFlexibleDate(edu.year);
    if (eduDate) {
      pushEvent(
        `edu_${edu.id}`,
        eduDate,
        'milestone',
        'education_milestone',
        edu.degree || (uiLang === 'az' ? 'Təhsil mərhələsi' : 'Образование'),
        edu.institution || '',
        edu.field
      );
    }
  }

  // 3. Saved Jobs & Pipeline Progression Milestones (saved / applied / interviewing / offer)
  for (const job of savedJobs) {
    const status = job.applicationStatus || 'saved';
    const pair = normalizePair(job.company, job.title);
    const savedDate =
      parseFlexibleDate(job.savedAt) ||
      parseFlexibleDate(job.postedAt) ||
      now;
    const statusDate =
      parseFlexibleDate(job.statusUpdatedAt) ||
      parseFlexibleDate(job.savedAt) ||
      parseFlexibleDate(job.postedAt) ||
      now;

    if (status === 'offer') {
      pushEvent(
        `job_offer_${job.id}`,
        statusDate,
        'milestone',
        'offer',
        job.title,
        job.company,
        job.salary || job.location
      );
    } else if (status === 'interviewing') {
      pushEvent(
        `job_interview_${pair}`,
        statusDate,
        'milestone',
        'interview',
        job.title,
        job.company,
        job.location
      );
    } else if (status === 'applied') {
      pushEvent(
        `app_${pair}`,
        statusDate,
        'activity',
        'application',
        job.title,
        job.company,
        job.location
      );
    } else {
      pushEvent(
        `saved_${job.id}`,
        savedDate,
        'activity',
        'job_saved',
        job.title,
        job.company,
        job.location
      );
    }
  }

  // 4. Follow-Up Records (application sent + employer reply milestones)
  for (const fu of followUps) {
    const pair = normalizePair(fu.company, fu.role);
    const appliedDate = parseFlexibleDate(fu.appliedAt) || now;
    pushEvent(
      `app_${pair}`,
      appliedDate,
      'activity',
      'application',
      fu.role,
      fu.company,
      fu.notes
    );
    if (fu.status === 'replied') {
      const replyDate = parseFlexibleDate(fu.nextFollowUpDate) || appliedDate;
      pushEvent(
        `reply_${fu.id}`,
        replyDate,
        'activity',
        'reply',
        fu.role,
        fu.company,
        fu.recipientEmail
      );
    }
  }

  // 5. Sent Email Drafts (historical outreach)
  for (const draft of drafts) {
    if (draft.status !== 'sent') continue;
    const sentDate =
      parseFlexibleDate(draft.sentAt) ||
      parseFlexibleDate(draft.createdAt) ||
      now;
    if (!draft.isFollowUp) {
      const pair = normalizePair(draft.company, draft.role);
      pushEvent(
        `app_${pair || draft.id}`,
        sentDate,
        'activity',
        'application',
        draft.role || draft.subject,
        draft.company || draft.to
      );
    }
  }

  // 6. Post-Interview Debriefs (milestones)
  for (const db of postInterviewDebriefs) {
    const dbDate =
      parseFlexibleDate(db.interviewDate) ||
      parseFlexibleDate(db.createdAt) ||
      now;
    pushEvent(
      `debrief_${db.id}`,
      dbDate,
      'milestone',
      'interview',
      db.role || db.interviewStage,
      db.company,
      db.interviewStage
    );
  }

  // 7. Scheduled Interview Calendar Events (milestones)
  for (const ev of scheduledCalendarEvents) {
    if (ev.kind === 'application_followup') continue;
    const evDate =
      parseFlexibleDate(ev.startIso) ||
      parseFlexibleDate(ev.createdAt) ||
      now;
    pushEvent(
      `cal_${ev.id}`,
      evDate,
      'milestone',
      'interview',
      ev.jobTitle || ev.summary,
      ev.company,
      ev.summary
    );
  }

  // 8. Tailored CV & Cover Letter Creation Activity
  for (const doc of documents) {
    const docDate = parseFlexibleDate(doc.createdAt);
    if (docDate) {
      pushEvent(
        `doc_${doc.id}`,
        docDate,
        'activity',
        'document',
        doc.title || doc.targetRole,
        doc.targetCompany || doc.targetRole
      );
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime());

  const milestonesCount = events.filter((e) => e.lane === 'milestone').length;
  const activityCount = events.filter((e) => e.lane === 'activity').length;
  const applicationsCount = events.filter((e) => e.kind === 'application').length;
  const interviewsCount = events.filter((e) => e.kind === 'interview').length;
  const offersCount = events.filter((e) => e.kind === 'offer').length;

  return {
    events,
    milestonesCount,
    activityCount,
    applicationsCount,
    interviewsCount,
    offersCount,
    earliestDate: events.length > 0 ? events[0].date : null,
    latestDate: events.length > 0 ? events[events.length - 1].date : null,
  };
}
