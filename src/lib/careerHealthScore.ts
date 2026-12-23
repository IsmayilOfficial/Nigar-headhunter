import type {
  EmailDraft,
  FollowUpRecord,
  JobListing,
  PostInterviewDebriefEntry,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';

export type CareerHealthTimeframe = '4w' | '12w' | '6m';

export type CareerHealthTier =
  | 'empty'
  | 'starting'
  | 'building'
  | 'healthy'
  | 'strong';

export interface CareerHealthComponentMetric {
  key:
    | 'successRate'
    | 'interviewFrequency'
    | 'outreachConsistency'
    | 'pipelineMomentum';
  score: number;
  maxScore: number;
  percent: number;
  displayValue: string;
}

export interface CareerHealthTrendPoint {
  periodKey: string;
  label: string;
  fullRangeLabel: string;
  applicationsCount: number;
  progressedCount: number;
  interviewInvitesCount: number;
  offersCount: number;
  applicationSuccessRate: number;
  cumulativeSuccessRate: number;
}

export interface CareerHealthSummary {
  overallScore: number;
  tier: CareerHealthTier;
  hasActivity: boolean;
  timeframe: CareerHealthTimeframe;
  totalSavedJobs: number;
  totalApplications: number;
  interviewInvitesTotal: number;
  offersTotal: number;
  repliedCount: number;
  applicationSuccessRate: number;
  interviewInviteRate: number;
  invitesPerActiveWeek: number;
  followUpComplianceRate: number;
  trendDeltaSuccessRate: number | null;
  trendDeltaInvites: number | null;
  components: CareerHealthComponentMetric[];
  trend: CareerHealthTrendPoint[];
}

export interface ComputeCareerHealthInput {
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  drafts: EmailDraft[];
  scheduledCalendarEvents: ScheduledJobEvent[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
  timeframe: CareerHealthTimeframe;
  uiLang: UiLanguage;
  now?: Date;
}

interface NormalizedApplication {
  key: string;
  appliedDate: Date;
  progressedDate?: Date;
  stage: 'applied' | 'replied' | 'interviewing' | 'offer';
  hasExplicitInterviewRecord: boolean;
}

interface InterviewInviteItem {
  key: string;
  date: Date;
}

interface TimeBucket {
  periodKey: string;
  label: string;
  fullRangeLabel: string;
  start: Date;
  end: Date;
}

function parseDateSafe(raw?: string): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]) - 1;
    const day = Number(ymd[3]);
    const d = new Date(year, month, day, 12, 0, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function normalizePairKey(company?: string, role?: string, fallback?: string): string {
  const c = (company || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const r = (role || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (c && r) return `${c}::${r}`;
  if (c) return `${c}::*`;
  if (r) return `*::${r}`;
  return (fallback || 'item').trim().toLowerCase();
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function startOfMondayWeek(d: Date): Date {
  const day = d.getDay(); // 0=Sun .. 6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  const out = startOfDay(d);
  out.setDate(out.getDate() + diff);
  return out;
}

function addDays(d: Date, days: number): Date {
  const out = new Date(d.getTime());
  out.setDate(out.getDate() + days);
  return out;
}

function getStageRank(stage: NormalizedApplication['stage']): number {
  switch (stage) {
    case 'applied':
      return 1;
    case 'replied':
      return 2;
    case 'interviewing':
      return 3;
    case 'offer':
      return 4;
  }
}

function formatDayMonth(d: Date, uiLang: UiLanguage): string {
  const locale = uiLang === 'az' ? 'az-Latn-AZ' : uiLang === 'ru' ? 'ru-RU' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
    }).format(d);
  } catch {
    return `${d.getDate()}/${d.getMonth() + 1}`;
  }
}

function formatShortMonth(d: Date, uiLang: UiLanguage): string {
  const locale = uiLang === 'az' ? 'az-Latn-AZ' : uiLang === 'ru' ? 'ru-RU' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
    }).format(d);
  } catch {
    return `${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`;
  }
}

function formatMonthYear(d: Date, uiLang: UiLanguage): string {
  const locale = uiLang === 'az' ? 'az-Latn-AZ' : uiLang === 'ru' ? 'ru-RU' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return `${d.getMonth() + 1}/${d.getFullYear()}`;
  }
}

function buildTimeBuckets(
  timeframe: CareerHealthTimeframe,
  now: Date,
  uiLang: UiLanguage
): TimeBucket[] {
  const buckets: TimeBucket[] = [];

  if (timeframe === '6m') {
    const baseMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    for (let i = 5; i >= 0; i -= 1) {
      const start = new Date(baseMonth.getFullYear(), baseMonth.getMonth() - i, 1, 0, 0, 0, 0);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
      const yyyy = start.getFullYear();
      const mm = String(start.getMonth() + 1).padStart(2, '0');
      buckets.push({
        periodKey: `${yyyy}-${mm}`,
        label: formatShortMonth(start, uiLang),
        fullRangeLabel: formatMonthYear(start, uiLang),
        start,
        end,
      });
    }
    return buckets;
  }

  const weekCount = timeframe === '4w' ? 4 : 12;
  const currentWeekStart = startOfMondayWeek(now);
  for (let i = weekCount - 1; i >= 0; i -= 1) {
    const start = addDays(currentWeekStart, -7 * i);
    const end = endOfDay(addDays(start, 6));
    const yyyy = start.getFullYear();
    const mm = String(start.getMonth() + 1).padStart(2, '0');
    const dd = String(start.getDate()).padStart(2, '0');
    const endDay = addDays(start, 6);
    buckets.push({
      periodKey: `${yyyy}-${mm}-${dd}`,
      label: formatDayMonth(start, uiLang),
      fullRangeLabel: `${formatDayMonth(start, uiLang)} – ${formatDayMonth(endDay, uiLang)}`,
      start,
      end,
    });
  }

  return buckets;
}

function findBucketIndex(
  date: Date,
  buckets: TimeBucket[],
  allowUpcomingInLastBucket: boolean
): number {
  const t = date.getTime();
  for (let i = 0; i < buckets.length; i += 1) {
    if (t >= buckets[i].start.getTime() && t <= buckets[i].end.getTime()) {
      return i;
    }
  }
  if (
    allowUpcomingInLastBucket &&
    buckets.length > 0 &&
    t > buckets[buckets.length - 1].end.getTime()
  ) {
    return buckets.length - 1;
  }
  return -1;
}

export function computeCareerHealthSummary({
  savedJobs,
  followUps,
  drafts,
  scheduledCalendarEvents,
  postInterviewDebriefs = [],
  timeframe,
  uiLang,
  now = new Date(),
}: ComputeCareerHealthInput): CareerHealthSummary {
  const appMap = new Map<string, NormalizedApplication>();
  const interviewInvites: InterviewInviteItem[] = [];
  const seenInviteKeys = new Set<string>();

  const upsertApp = (
    key: string,
    appliedDate: Date,
    stage: NormalizedApplication['stage'],
    progressedDate?: Date
  ) => {
    const existing = appMap.get(key);
    if (!existing) {
      appMap.set(key, {
        key,
        appliedDate,
        progressedDate,
        stage,
        hasExplicitInterviewRecord: false,
      });
      return;
    }
    if (appliedDate.getTime() < existing.appliedDate.getTime()) {
      existing.appliedDate = appliedDate;
    }
    if (getStageRank(stage) > getStageRank(existing.stage)) {
      existing.stage = stage;
    }
    if (progressedDate) {
      if (
        !existing.progressedDate ||
        progressedDate.getTime() < existing.progressedDate.getTime()
      ) {
        existing.progressedDate = progressedDate;
      }
    }
  };

  // 1. Submitted follow-up records represent confirmed sent applications
  for (const fu of followUps) {
    const key = normalizePairKey(fu.company, fu.role, fu.id);
    const appliedDate = parseDateSafe(fu.appliedAt) || now;
    const stage: NormalizedApplication['stage'] =
      fu.status === 'replied' ? 'replied' : 'applied';
    const progressedDate =
      fu.status === 'replied'
        ? parseDateSafe(fu.nextFollowUpDate) || appliedDate
        : undefined;
    upsertApp(key, appliedDate, stage, progressedDate);
  }

  // 2. Sent primary email drafts (non-follow-up)
  for (const draft of drafts) {
    if (draft.status !== 'sent' || draft.isFollowUp) continue;
    const key = normalizePairKey(draft.company, draft.role, draft.id);
    const sentDate =
      parseDateSafe(draft.sentAt) || parseDateSafe(draft.createdAt) || now;
    upsertApp(key, sentDate, 'applied');
  }

  // 3. Saved jobs whose pipeline status has progressed past 'saved'
  for (const job of savedJobs) {
    const status = job.applicationStatus || 'saved';
    const key = normalizePairKey(job.company, job.title, job.id || job.sourceUrl);
    const baseDate =
      parseDateSafe(job.savedAt) ||
      parseDateSafe(job.postedAt) ||
      now;
    const statusDate =
      parseDateSafe(job.statusUpdatedAt) ||
      parseDateSafe(job.savedAt) ||
      parseDateSafe(job.postedAt) ||
      now;

    if (
      status === 'applied' ||
      status === 'interviewing' ||
      status === 'offer' ||
      status === 'rejected' ||
      status === 'withdrawn'
    ) {
      const mappedStage: NormalizedApplication['stage'] =
        status === 'offer'
          ? 'offer'
          : status === 'interviewing'
          ? 'interviewing'
          : 'applied';
      const progressed =
        mappedStage === 'interviewing' || mappedStage === 'offer'
          ? statusDate
          : undefined;
      upsertApp(key, baseDate, mappedStage, progressed);
    } else if (appMap.has(key)) {
      // Saved job matches an existing sent application; keep earlier reference date
      upsertApp(key, baseDate, 'applied');
    }
  }

  // 4. Post-interview debriefs (real recorded interviews)
  for (const debrief of postInterviewDebriefs) {
    const key = normalizePairKey(debrief.company, debrief.role, debrief.id);
    const interviewDate =
      parseDateSafe(debrief.interviewDate) ||
      parseDateSafe(debrief.createdAt) ||
      now;
    upsertApp(key, interviewDate, 'interviewing', interviewDate);
    const existing = appMap.get(key);
    if (existing) existing.hasExplicitInterviewRecord = true;

    const dedupeTag = `${key}::debrief::${interviewDate.toISOString().slice(0, 10)}`;
    if (!seenInviteKeys.has(dedupeTag)) {
      seenInviteKeys.add(dedupeTag);
      interviewInvites.push({ key, date: interviewDate });
    }
  }

  // 5. Scheduled interview calendar events (interview_prep / mock_interview)
  for (const ev of scheduledCalendarEvents) {
    if (ev.kind === 'application_followup') continue;
    const key = normalizePairKey(ev.company, ev.jobTitle, ev.id);
    const evDate =
      parseDateSafe(ev.startIso) || parseDateSafe(ev.createdAt) || now;
    upsertApp(key, evDate, 'interviewing', evDate);
    const existing = appMap.get(key);
    if (existing) existing.hasExplicitInterviewRecord = true;

    // Avoid double counting if a debrief was logged for the same job within the same week
    const weekStamp = startOfMondayWeek(evDate).toISOString().slice(0, 10);
    const alreadyHasSameWeekInvite = interviewInvites.some(
      (item) =>
        item.key === key &&
        startOfMondayWeek(item.date).toISOString().slice(0, 10) === weekStamp
    );
    if (!alreadyHasSameWeekInvite) {
      interviewInvites.push({ key, date: evDate });
    }
  }

  // 6. Ensure interviewing/offer jobs without explicit debrief/calendar event still register an interview invite
  for (const app of appMap.values()) {
    if (
      (app.stage === 'interviewing' || app.stage === 'offer') &&
      !app.hasExplicitInterviewRecord
    ) {
      const inviteDate = app.progressedDate || app.appliedDate;
      interviewInvites.push({ key: app.key, date: inviteDate });
    }
  }

  const allApps = Array.from(appMap.values());
  const totalSavedJobs = savedJobs.length;
  const totalApplications = allApps.length;
  const offersTotal = allApps.filter((a) => a.stage === 'offer').length;
  const repliedCount = allApps.filter((a) => a.stage === 'replied').length;
  const progressedAppsCount = allApps.filter(
    (a) =>
      a.stage === 'replied' ||
      a.stage === 'interviewing' ||
      a.stage === 'offer'
  ).length;
  const interviewInvitesTotal = interviewInvites.length;

  const uniqueInterviewAppsCount = new Set(
    allApps
      .filter((a) => a.stage === 'interviewing' || a.stage === 'offer')
      .map((a) => a.key)
  ).size;

  const applicationSuccessRate =
    totalApplications > 0
      ? Math.min(100, Math.round((progressedAppsCount / totalApplications) * 100))
      : 0;

  const interviewInviteRate =
    totalApplications > 0
      ? Math.min(
          100,
          Math.round((uniqueInterviewAppsCount / totalApplications) * 100)
        )
      : 0;

  // Build timeframe trend buckets
  const buckets = buildTimeBuckets(timeframe, now, uiLang);
  const bucketApps = buckets.map(() => 0);
  const bucketProgressed = buckets.map(() => 0);
  const bucketInvites = buckets.map(() => 0);
  const bucketOffers = buckets.map(() => 0);

  for (const app of allApps) {
    const idx = findBucketIndex(app.appliedDate, buckets, false);
    if (idx >= 0) {
      bucketApps[idx] += 1;
      if (
        app.stage === 'replied' ||
        app.stage === 'interviewing' ||
        app.stage === 'offer'
      ) {
        bucketProgressed[idx] += 1;
      }
      if (app.stage === 'offer') {
        const offerIdx = findBucketIndex(
          app.progressedDate || app.appliedDate,
          buckets,
          true
        );
        if (offerIdx >= 0) {
          bucketOffers[offerIdx] += 1;
        }
      }
    }
  }

  for (const invite of interviewInvites) {
    const idx = findBucketIndex(invite.date, buckets, true);
    if (idx >= 0) {
      bucketInvites[idx] += 1;
    }
  }

  let runningApps = 0;
  let runningProgressed = 0;

  const trend: CareerHealthTrendPoint[] = buckets.map((bucket, idx) => {
    const appsCount = bucketApps[idx];
    const progressedCount = bucketProgressed[idx];
    const invitesCount = bucketInvites[idx];
    const offersCount = bucketOffers[idx];

    runningApps += appsCount;
    runningProgressed += Math.max(progressedCount, invitesCount);

    const cumulativeSuccessRate =
      runningApps > 0
        ? Math.min(100, Math.round((runningProgressed / runningApps) * 100))
        : 0;

    let periodSuccessRate = 0;
    if (appsCount > 0) {
      periodSuccessRate = Math.min(
        100,
        Math.round((Math.max(progressedCount, invitesCount) / appsCount) * 100)
      );
    } else if (invitesCount > 0 || offersCount > 0) {
      // Interview arrived this week for an earlier application
      periodSuccessRate = cumulativeSuccessRate > 0 ? cumulativeSuccessRate : 100;
    }

    return {
      periodKey: bucket.periodKey,
      label: bucket.label,
      fullRangeLabel: bucket.fullRangeLabel,
      applicationsCount: appsCount,
      progressedCount,
      interviewInvitesCount: invitesCount,
      offersCount,
      applicationSuccessRate: periodSuccessRate,
      cumulativeSuccessRate,
    };
  });

  // Active weeks span for weekly interview invitation frequency
  const datedEvents: Date[] = [
    ...allApps.map((a) => a.appliedDate),
    ...interviewInvites.map((i) => i.date),
  ];
  let activeWeeks = 1;
  if (datedEvents.length > 1) {
    const minMs = Math.min(...datedEvents.map((d) => d.getTime()));
    const maxMs = Math.max(...datedEvents.map((d) => d.getTime()), now.getTime());
    const diffWeeks = Math.ceil((maxMs - minMs) / (7 * 24 * 60 * 60 * 1000));
    activeWeeks = Math.max(1, Math.min(diffWeeks || 1, 26));
  }
  const invitesPerActiveWeek = Number(
    (interviewInvitesTotal / activeWeeks).toFixed(1)
  );

  // Follow-up & outreach consistency
  const nowStartMs = startOfDay(now).getTime();
  let followUpComplianceRate = 0;
  if (followUps.length > 0) {
    const healthyCount = followUps.filter((fu) => {
      if (fu.status === 'replied' || fu.followUpsSent > 0) return true;
      const due = parseDateSafe(fu.nextFollowUpDate);
      return due ? startOfDay(due).getTime() >= nowStartMs : true;
    }).length;
    followUpComplianceRate = Math.round((healthyCount / followUps.length) * 100);
  } else if (drafts.some((d) => d.status === 'sent')) {
    followUpComplianceRate = 75;
  } else if (
    scheduledCalendarEvents.some((e) => e.kind === 'application_followup')
  ) {
    followUpComplianceRate = 70;
  } else if (totalApplications > 0) {
    followUpComplianceRate = 40;
  }

  // Trend deltas across timeframe (second half vs first half with activity)
  const activeBuckets = trend.filter(
    (p) => p.applicationsCount > 0 || p.interviewInvitesCount > 0
  );
  let trendDeltaSuccessRate: number | null = null;
  let trendDeltaInvites: number | null = null;
  if (activeBuckets.length >= 2) {
    const mid = Math.floor(activeBuckets.length / 2);
    const firstHalf = activeBuckets.slice(0, mid);
    const secondHalf = activeBuckets.slice(mid);
    const avgRateFirst =
      firstHalf.reduce((acc, p) => acc + p.applicationSuccessRate, 0) /
      firstHalf.length;
    const avgRateSecond =
      secondHalf.reduce((acc, p) => acc + p.applicationSuccessRate, 0) /
      secondHalf.length;
    trendDeltaSuccessRate = Math.round(avgRateSecond - avgRateFirst);

    const avgInvFirst =
      firstHalf.reduce((acc, p) => acc + p.interviewInvitesCount, 0) /
      firstHalf.length;
    const avgInvSecond =
      secondHalf.reduce((acc, p) => acc + p.interviewInvitesCount, 0) /
      secondHalf.length;
    trendDeltaInvites = Number((avgInvSecond - avgInvFirst).toFixed(1));
  }

  const hasActivity =
    totalApplications > 0 ||
    interviewInvitesTotal > 0 ||
    followUps.length > 0 ||
    drafts.some((d) => d.status === 'sent');

  if (!hasActivity) {
    return {
      overallScore: 0,
      tier: 'empty',
      hasActivity: false,
      timeframe,
      totalSavedJobs,
      totalApplications: 0,
      interviewInvitesTotal: 0,
      offersTotal: 0,
      repliedCount: 0,
      applicationSuccessRate: 0,
      interviewInviteRate: 0,
      invitesPerActiveWeek: 0,
      followUpComplianceRate: 0,
      trendDeltaSuccessRate: null,
      trendDeltaInvites: null,
      components: [
        {
          key: 'successRate',
          score: 0,
          maxScore: 35,
          percent: 0,
          displayValue: '0%',
        },
        {
          key: 'interviewFrequency',
          score: 0,
          maxScore: 30,
          percent: 0,
          displayValue: '0.0',
        },
        {
          key: 'outreachConsistency',
          score: 0,
          maxScore: 20,
          percent: 0,
          displayValue: '0%',
        },
        {
          key: 'pipelineMomentum',
          score: 0,
          maxScore: 15,
          percent: 0,
          displayValue: '0',
        },
      ],
      trend,
    };
  }

  // Deterministic 0..100 Career Health Score breakdown
  const successRatio = Math.min(1, applicationSuccessRate / 50);
  const successScore = Math.round(successRatio * 35);

  const weeklyCadenceRatio = Math.min(1, invitesPerActiveWeek / 1.5);
  const inviteConvRatio = Math.min(1, interviewInviteRate / 40);
  const freqRatio = 0.5 * weeklyCadenceRatio + 0.5 * inviteConvRatio;
  const freqScore = Math.round(freqRatio * 30);

  const outreachRatio = Math.min(1, followUpComplianceRate / 100);
  const outreachScore = Math.round(outreachRatio * 20);

  let debriefQualityBoost = 0;
  const ratedDebriefs = postInterviewDebriefs.filter(
    (d) => typeof d.performanceRating === 'number' && d.performanceRating > 0
  );
  if (ratedDebriefs.length > 0) {
    const avgRating =
      ratedDebriefs.reduce((sum, d) => sum + (d.performanceRating || 0), 0) /
      ratedDebriefs.length;
    debriefQualityBoost = (avgRating / 5) * 0.4;
  } else if (postInterviewDebriefs.some((d) => d.outcome === 'strong')) {
    debriefQualityBoost = 0.35;
  }

  const offerBoost = offersTotal > 0 ? 0.65 : uniqueInterviewAppsCount > 0 ? 0.35 : 0.15;
  const momentumRatio = Math.min(1, offerBoost + debriefQualityBoost);
  const momentumScore = Math.round(momentumRatio * 15);

  const overallScore = Math.max(
    0,
    Math.min(100, successScore + freqScore + outreachScore + momentumScore)
  );

  const tier: CareerHealthTier =
    overallScore >= 75
      ? 'strong'
      : overallScore >= 50
      ? 'healthy'
      : overallScore >= 25
      ? 'building'
      : 'starting';

  return {
    overallScore,
    tier,
    hasActivity: true,
    timeframe,
    totalSavedJobs,
    totalApplications,
    interviewInvitesTotal,
    offersTotal,
    repliedCount,
    applicationSuccessRate,
    interviewInviteRate,
    invitesPerActiveWeek,
    followUpComplianceRate,
    trendDeltaSuccessRate,
    trendDeltaInvites,
    components: [
      {
        key: 'successRate',
        score: successScore,
        maxScore: 35,
        percent: Math.round((successScore / 35) * 100),
        displayValue: `${applicationSuccessRate}%`,
      },
      {
        key: 'interviewFrequency',
        score: freqScore,
        maxScore: 30,
        percent: Math.round((freqScore / 30) * 100),
        displayValue: `${invitesPerActiveWeek.toFixed(1)}`,
      },
      {
        key: 'outreachConsistency',
        score: outreachScore,
        maxScore: 20,
        percent: Math.round((outreachScore / 20) * 100),
        displayValue: `${followUpComplianceRate}%`,
      },
      {
        key: 'pipelineMomentum',
        score: momentumScore,
        maxScore: 15,
        percent: Math.round((momentumScore / 15) * 100),
        displayValue: `${offersTotal > 0 ? offersTotal : uniqueInterviewAppsCount}`,
      },
    ],
    trend,
  };
}
