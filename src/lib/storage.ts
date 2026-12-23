import type {
  CandidateProfile,
  ChatMessage,
  InterviewChecklistItem,
  InterviewPerformanceRating,
  JobListing,
  PostInterviewDebriefEntry,
  SavedJobApplicationStatus,
  ThemeMode,
  UiLanguage,
  WorkspaceState,
} from '../types.ts';
import { NIGAR_FIRST_MESSAGE } from './i18n.ts';
import { computeLineDiff } from './textDiff.ts';
import { clearFollowUpAlertStorage } from './followUpNotifications.ts';
import { clearActivityStreak } from './activityStreak.ts';

const WORKSPACE_KEY = 'nigar_career_workspace_v1';
const CHAT_KEY = 'nigar_career_chat_v1';
const LANG_KEY = 'nigar_ui_lang_v1';
const THEME_KEY = 'nigar_theme_v1';

export function applyThemeClass(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode) {
  applyThemeClass(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function createEmptyProfile(): CandidateProfile {
  return {
    fullName: '',
    email: '',
    phone: '',
    location: 'Bakı, Azərbaycan',
    linkedin: '',
    targetRole: '',
    industry: '',
    summary: '',
    yearsOfExperience: '',
    skills: [],
    languages: ['Azərbaycan dili', 'Русский язык'],
    salaryExpectation: '',
    workMode: 'any',
    relocationWilling: false,
    dealBreakers: '',
    experience: [],
    education: [],
    certifications: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'az' || saved === 'ru' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'az';
}

export function saveLanguage(lang: UiLanguage) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function createDefaultJobAlerts(profile?: CandidateProfile): WorkspaceState['jobAlerts'] {
  return {
    enabled: false,
    email: profile?.email || '',
    targetRole: profile?.targetRole || '',
    location: profile?.location || 'Bakı, Azərbaycan',
    salaryCurrency: /usd|\$/i.test(profile?.salaryExpectation || '') ? 'USD' : 'AZN',
    frequency: 'daily',
    notifiedUrls: [],
    desktopMonitorEnabled: false,
    pollIntervalMinutes: 30,
    onlyStrongOrGoodFit: true,
    desktopNotifiedUrls: [],
    recentMatchedJobs: [],
  };
}

export const BUILTIN_INTERVIEW_CHECKLIST_LABELS: Record<
  string,
  Record<UiLanguage, string>
> = {
  chk_research_values: {
    az: 'Şirkətin dəyərlərini, məhsullarını və son xəbərlərini araşdır',
    ru: 'Изучить ценности компании, продукты и последние новости',
    en: 'Research company values, products, and recent news',
  },
  chk_prepare_star: {
    az: 'Ölçülə bilən nəticələrlə 3–5 STAR hekayəsi hazırla',
    ru: 'Подготовить 3–5 историй по методу STAR с измеримыми результатами',
    en: 'Prepare 3–5 STAR stories with measurable outcomes',
  },
  chk_draft_questions: {
    az: 'Müsahibə aparan şəxs üçün 3–4 düşünülmüş sual tərtib et',
    ru: 'Составить 3–4 продуманных вопроса для интервьюера',
    en: 'Draft 3–4 thoughtful questions for the interviewer',
  },
  chk_align_jd: {
    az: 'Təcrübə və əsas bacarıqları vakansiya tələbləri ilə uzlaşdır',
    ru: 'Сопоставить свой опыт и навыки с требованиями вакансии',
    en: 'Align experience and skills with job requirements',
  },
  chk_salary_pitch: {
    az: '60 saniyəlik özünü təqdimatı və maaş gözləntisini məşq et',
    ru: 'Отрепетировать самопрезентацию (60 сек) и зарплатную позицию',
    en: 'Practice your 60-second pitch and salary expectation',
  },
  chk_logistics_check: {
    az: 'Görüş linkini/məkanı, sənədləri və texniki hazırlığı yoxla',
    ru: 'Проверить ссылку/локацию, камеру, звук и копии документов',
    en: 'Check meeting link/location, documents, and audio/video',
  },
};

export function createDefaultInterviewChecklist(
  lang: UiLanguage = 'az'
): InterviewChecklistItem[] {
  return [
    {
      id: 'chk_research_values',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_research_values[lang],
      category: 'research',
      completed: false,
    },
    {
      id: 'chk_prepare_star',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_prepare_star[lang],
      category: 'stories',
      completed: false,
    },
    {
      id: 'chk_draft_questions',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_draft_questions[lang],
      category: 'questions',
      completed: false,
    },
    {
      id: 'chk_align_jd',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_align_jd[lang],
      category: 'research',
      completed: false,
    },
    {
      id: 'chk_salary_pitch',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_salary_pitch[lang],
      category: 'stories',
      completed: false,
    },
    {
      id: 'chk_logistics_check',
      title: BUILTIN_INTERVIEW_CHECKLIST_LABELS.chk_logistics_check[lang],
      category: 'logistics',
      completed: false,
    },
  ];
}

export function ensureDocumentVersions(
  doc: WorkspaceState['documents'][number]
): WorkspaceState['documents'][number] {
  if (Array.isArray(doc.versions) && doc.versions.length > 0) {
    const asc = [...doc.versions].sort(
      (a, b) => a.versionNumber - b.versionNumber
    );
    const enrichedAsc = asc.map((ver, idx) => {
      if (idx === 0) {
        return {
          ...ver,
          source: ver.source || ('initial' as const),
        };
      }
      const prev = asc[idx - 1];
      if (
        typeof ver.linesAdded === 'number' &&
        typeof ver.linesRemoved === 'number'
      ) {
        return {
          ...ver,
          source: ver.source || ('manual' as const),
        };
      }
      const diff = computeLineDiff(prev.content, ver.content);
      return {
        ...ver,
        source: ver.source || ('manual' as const),
        linesAdded: diff.linesAdded,
        linesRemoved: diff.linesRemoved,
        changedSections:
          ver.changedSections && ver.changedSections.length > 0
            ? ver.changedSections
            : diff.changedSections,
      };
    });
    const desc = [...enrichedAsc].sort(
      (a, b) => b.versionNumber - a.versionNumber
    );
    return {
      ...doc,
      activeVersionId: doc.activeVersionId || desc[0].id,
      versions: desc,
    };
  }
  const initialId = `${doc.id}_v1`;
  return {
    ...doc,
    activeVersionId: initialId,
    versions: [
      {
        id: initialId,
        versionNumber: 1,
        label: doc.targetCompany || 'v1',
        content: doc.content,
        targetRole: doc.targetRole,
        targetCompany: doc.targetCompany,
        language: doc.language,
        createdAt: doc.createdAt,
        source: 'initial',
      },
    ],
  };
}

export function getDebriefRating(
  entry: Pick<PostInterviewDebriefEntry, 'performanceRating' | 'outcome'>
): InterviewPerformanceRating {
  const raw = Number(entry.performanceRating);
  if (Number.isInteger(raw) && raw >= 1 && raw <= 5) {
    return raw as InterviewPerformanceRating;
  }
  if (entry.outcome === 'strong') return 5;
  if (entry.outcome === 'challenging') return 2;
  return 3;
}

export function loadWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      const profile = { ...createEmptyProfile(), ...parsed.profile };
      const documents = Array.isArray(parsed.documents)
        ? parsed.documents.map(ensureDocumentVersions)
        : [];
      return {
        profile,
        documents,
        savedJobs: Array.isArray(parsed.savedJobs) ? parsed.savedJobs : [],
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
        followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
        interviewPrep: parsed.interviewPrep || null,
        interviewChecklist:
          Array.isArray(parsed.interviewChecklist) &&
          parsed.interviewChecklist.length > 0
            ? parsed.interviewChecklist
            : createDefaultInterviewChecklist(loadLanguage()),
        postInterviewDebriefs: Array.isArray(parsed.postInterviewDebriefs)
          ? parsed.postInterviewDebriefs.map((entry) => ({
              ...entry,
              performanceRating: getDebriefRating(entry),
            }))
          : [],
        jobAlerts: parsed.jobAlerts
          ? { ...createDefaultJobAlerts(profile), ...parsed.jobAlerts }
          : createDefaultJobAlerts(profile),
        scheduledCalendarEvents: Array.isArray(parsed.scheduledCalendarEvents)
          ? parsed.scheduledCalendarEvents
          : [],
        careerGrowthInsights: parsed.careerGrowthInsights || null,
      };
    }
  } catch {
    // ignore
  }
  const emptyProfile = createEmptyProfile();
  return {
    profile: emptyProfile,
    documents: [],
    savedJobs: [],
    drafts: [],
    followUps: [],
    interviewPrep: null,
    interviewChecklist: createDefaultInterviewChecklist(loadLanguage()),
    postInterviewDebriefs: [],
    jobAlerts: createDefaultJobAlerts(emptyProfile),
    scheduledCalendarEvents: [],
    careerGrowthInsights: null,
  };
}

export function saveWorkspace(state: WorkspaceState) {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function createInitialChat(lang: UiLanguage): ChatMessage[] {
  return [
    {
      id: 'nigar_welcome',
      role: 'assistant',
      text: NIGAR_FIRST_MESSAGE[lang],
      timestamp: new Date().toISOString(),
    },
  ];
}

export function loadChat(lang: UiLanguage): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatMessage[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return createInitialChat(lang);
}

export function saveChat(messages: ChatMessage[]) {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
  } catch {
    // ignore
  }
}

export function createEmptyWorkspace(lang: UiLanguage = 'az'): WorkspaceState {
  const emptyProfile = createEmptyProfile();
  return {
    profile: emptyProfile,
    documents: [],
    savedJobs: [],
    drafts: [],
    followUps: [],
    interviewPrep: null,
    interviewChecklist: createDefaultInterviewChecklist(lang),
    postInterviewDebriefs: [],
    jobAlerts: createDefaultJobAlerts(emptyProfile),
    scheduledCalendarEvents: [],
  };
}

export function clearAllUserData(lang: UiLanguage): {
  workspace: WorkspaceState;
  messages: ChatMessage[];
} {
  try {
    localStorage.removeItem(WORKSPACE_KEY);
    localStorage.removeItem(CHAT_KEY);
    clearFollowUpAlertStorage();
    clearActivityStreak();
  } catch {
    // ignore
  }
  const freshWorkspace = createEmptyWorkspace(lang);
  const freshMessages = createInitialChat(lang);
  saveWorkspace(freshWorkspace);
  saveChat(freshMessages);
  return { workspace: freshWorkspace, messages: freshMessages };
}

export const WORKSPACE_BACKUP_SCHEMA_VERSION = 1;
const VALID_JOB_STATUSES = new Set<SavedJobApplicationStatus>([
  'saved',
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
]);
const VALID_FIT_LEVELS = new Set<JobListing['fitLevel']>([
  'strong',
  'good',
  'stretch',
]);
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export interface WorkspaceBackupEnvelope {
  app: 'nigar-career-agent';
  schemaVersion: number;
  exportedAt: string;
  uiLang?: UiLanguage;
  theme?: ThemeMode;
  workspace: WorkspaceState;
  messages: ChatMessage[];
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeBackupJob(raw: unknown, idx: number): JobListing | null {
  if (!isPlainRecord(raw)) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 240) : '';
  const company =
    typeof raw.company === 'string' ? raw.company.trim().slice(0, 200) : '';
  if (!title || !company) return null;

  const rawStatus =
    typeof raw.applicationStatus === 'string'
      ? (raw.applicationStatus as SavedJobApplicationStatus)
      : 'saved';
  const applicationStatus: SavedJobApplicationStatus = VALID_JOB_STATUSES.has(
    rawStatus
  )
    ? rawStatus
    : 'saved';

  const rawFit =
    typeof raw.fitLevel === 'string'
      ? (raw.fitLevel as JobListing['fitLevel'])
      : 'good';
  const fitLevel: JobListing['fitLevel'] = VALID_FIT_LEVELS.has(rawFit)
    ? rawFit
    : 'good';

  const safeUrl = sanitizeHttpUrl(raw.sourceUrl);
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 200)
      : `restored_job_${idx}`;

  return {
    id,
    title,
    company,
    location:
      typeof raw.location === 'string' ? raw.location.slice(0, 200) : '',
    workMode:
      typeof raw.workMode === 'string' ? raw.workMode.slice(0, 60) : undefined,
    salary:
      typeof raw.salary === 'string' ? raw.salary.slice(0, 160) : undefined,
    sourceName:
      typeof raw.sourceName === 'string' ? raw.sourceName.slice(0, 120) : 'Saved',
    sourceUrl: safeUrl || `https://restored.local/job/${encodeURIComponent(id)}`,
    postedAt:
      typeof raw.postedAt === 'string' ? raw.postedAt.slice(0, 80) : undefined,
    fitLevel,
    whyItFits:
      typeof raw.whyItFits === 'string' ? raw.whyItFits.slice(0, 2000) : '',
    missingGaps: Array.isArray(raw.missingGaps)
      ? raw.missingGaps
          .filter((g): g is string => typeof g === 'string')
          .slice(0, 20)
          .map((g) => g.slice(0, 300))
      : [],
    requirements: Array.isArray(raw.requirements)
      ? raw.requirements
          .filter((r): r is string => typeof r === 'string')
          .slice(0, 25)
          .map((r) => r.slice(0, 400))
      : undefined,
    scamWarning:
      typeof raw.scamWarning === 'string'
        ? raw.scamWarning.slice(0, 1000)
        : undefined,
    saved: true,
    applicationStatus,
    savedAt:
      typeof raw.savedAt === 'string' ? raw.savedAt.slice(0, 64) : undefined,
    statusUpdatedAt:
      typeof raw.statusUpdatedAt === 'string'
        ? raw.statusUpdatedAt.slice(0, 64)
        : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 4000) : undefined,
    linkedDocId:
      typeof raw.linkedDocId === 'string' && raw.linkedDocId.trim()
        ? raw.linkedDocId.trim().slice(0, 200)
        : undefined,
    linkedVersionId:
      typeof raw.linkedVersionId === 'string' && raw.linkedVersionId.trim()
        ? raw.linkedVersionId.trim().slice(0, 200)
        : undefined,
    linkedVersionLabel:
      typeof raw.linkedVersionLabel === 'string' && raw.linkedVersionLabel.trim()
        ? raw.linkedVersionLabel.trim().slice(0, 240)
        : undefined,
    activityLog: Array.isArray(raw.activityLog)
      ? raw.activityLog
          .filter(
            (entry): entry is NonNullable<JobListing['activityLog']>[number] =>
              isPlainRecord(entry) &&
              typeof entry.id === 'string' &&
              typeof entry.timestamp === 'string' &&
              typeof entry.kind === 'string' &&
              typeof entry.summary === 'string'
          )
          .slice(0, 100)
      : undefined,
  };
}

export function exportWorkspaceBackupJson(
  workspace: WorkspaceState,
  messages: ChatMessage[],
  uiLang: UiLanguage,
  theme: ThemeMode
): string {
  const envelope: WorkspaceBackupEnvelope = {
    app: 'nigar-career-agent',
    schemaVersion: WORKSPACE_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    uiLang,
    theme,
    workspace,
    messages,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseAndValidateBackupJson(
  rawText: string,
  fallbackLang: UiLanguage
): {
  workspace: WorkspaceState;
  messages: ChatMessage[];
  uiLang?: UiLanguage;
  theme?: ThemeMode;
} {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('EMPTY_FILE');
  }
  if (rawText.length > MAX_BACKUP_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('INVALID_JSON');
  }

  if (!isPlainRecord(parsed)) {
    throw new Error('INVALID_STRUCTURE');
  }

  const rawWorkspace = isPlainRecord(parsed.workspace)
    ? parsed.workspace
    : isPlainRecord(parsed.profile)
    ? parsed
    : null;

  if (!rawWorkspace || !isPlainRecord(rawWorkspace.profile)) {
    throw new Error('MISSING_WORKSPACE');
  }

  const baseProfile = createEmptyProfile();
  const profileObj = rawWorkspace.profile;
  const profile: CandidateProfile = {
    ...baseProfile,
    ...(profileObj as Partial<CandidateProfile>),
    skills: Array.isArray(profileObj.skills)
      ? profileObj.skills.filter((s): s is string => typeof s === 'string').slice(0, 200)
      : baseProfile.skills,
    languages: Array.isArray(profileObj.languages)
      ? profileObj.languages.filter((s): s is string => typeof s === 'string').slice(0, 50)
      : baseProfile.languages,
    certifications: Array.isArray(profileObj.certifications)
      ? profileObj.certifications
          .filter((s): s is string => typeof s === 'string')
          .slice(0, 100)
      : baseProfile.certifications,
    experience: Array.isArray(profileObj.experience)
      ? (profileObj.experience.filter(isPlainRecord) as unknown as CandidateProfile['experience']).slice(
          0,
          100
        )
      : [],
    education: Array.isArray(profileObj.education)
      ? (profileObj.education.filter(isPlainRecord) as unknown as CandidateProfile['education']).slice(
          0,
          50
        )
      : [],
  };

  const rawDocs = Array.isArray(rawWorkspace.documents)
    ? rawWorkspace.documents
    : [];
  const documents = rawDocs
    .filter(
      (d): d is WorkspaceState['documents'][number] =>
        isPlainRecord(d) &&
        typeof d.id === 'string' &&
        typeof d.title === 'string' &&
        typeof d.content === 'string' &&
        (d.type === 'cv' || d.type === 'cover_letter')
    )
    .slice(0, 200)
    .map(ensureDocumentVersions);

  const rawJobs = Array.isArray(rawWorkspace.savedJobs)
    ? rawWorkspace.savedJobs
    : [];
  const savedJobs = rawJobs
    .slice(0, 1000)
    .map((j, idx) => normalizeBackupJob(j, idx))
    .filter((j): j is JobListing => j !== null);

  const drafts = Array.isArray(rawWorkspace.drafts)
    ? (rawWorkspace.drafts.filter(
        (d) => isPlainRecord(d) && typeof d.id === 'string' && typeof d.subject === 'string'
      ) as unknown as WorkspaceState['drafts']).slice(0, 500)
    : [];

  const followUps = Array.isArray(rawWorkspace.followUps)
    ? (rawWorkspace.followUps.filter(
        (f) => isPlainRecord(f) && typeof f.id === 'string' && typeof f.company === 'string'
      ) as unknown as WorkspaceState['followUps']).slice(0, 500)
    : [];

  const interviewChecklist =
    Array.isArray(rawWorkspace.interviewChecklist) &&
    rawWorkspace.interviewChecklist.length > 0
      ? (rawWorkspace.interviewChecklist.filter(
          (c) => isPlainRecord(c) && typeof c.id === 'string' && typeof c.title === 'string'
        ) as unknown as InterviewChecklistItem[]).slice(0, 100)
      : createDefaultInterviewChecklist(fallbackLang);

  const postInterviewDebriefs = Array.isArray(rawWorkspace.postInterviewDebriefs)
    ? (rawWorkspace.postInterviewDebriefs
        .filter(
          (entry) =>
            isPlainRecord(entry) &&
            typeof entry.id === 'string' &&
            typeof entry.company === 'string'
        )
        .map((entry) => {
          const typed = entry as unknown as PostInterviewDebriefEntry;
          return {
            ...typed,
            performanceRating: getDebriefRating(typed),
          };
        })
        .slice(0, 200))
    : [];

  const scheduledCalendarEvents = Array.isArray(rawWorkspace.scheduledCalendarEvents)
    ? (rawWorkspace.scheduledCalendarEvents.filter(
        (ev) => isPlainRecord(ev) && typeof ev.id === 'string' && typeof ev.title === 'string'
      ) as unknown as NonNullable<WorkspaceState['scheduledCalendarEvents']>).slice(0, 500)
    : [];

  const baseAlerts = createDefaultJobAlerts(profile)!;
  const rawAlerts = isPlainRecord(rawWorkspace.jobAlerts)
    ? (rawWorkspace.jobAlerts as Partial<typeof baseAlerts>)
    : {};
  const jobAlerts = {
    ...baseAlerts,
    ...rawAlerts,
    enabled:
      typeof rawAlerts.enabled === 'boolean'
        ? rawAlerts.enabled
        : baseAlerts.enabled,
    email:
      typeof rawAlerts.email === 'string' ? rawAlerts.email : baseAlerts.email,
    targetRole:
      typeof rawAlerts.targetRole === 'string'
        ? rawAlerts.targetRole
        : baseAlerts.targetRole,
    location:
      typeof rawAlerts.location === 'string'
        ? rawAlerts.location
        : baseAlerts.location,
    salaryCurrency:
      rawAlerts.salaryCurrency === 'USD' || rawAlerts.salaryCurrency === 'AZN'
        ? rawAlerts.salaryCurrency
        : baseAlerts.salaryCurrency,
    frequency:
      rawAlerts.frequency === 'instant' || rawAlerts.frequency === 'daily'
        ? rawAlerts.frequency
        : baseAlerts.frequency,
    notifiedUrls: Array.isArray(rawAlerts.notifiedUrls)
      ? rawAlerts.notifiedUrls
          .filter((u): u is string => typeof u === 'string')
          .slice(-500)
      : baseAlerts.notifiedUrls,
  };

  const rawMessages = Array.isArray(parsed.messages) ? parsed.messages : [];
  const validMessages = rawMessages
    .filter(
      (m): m is ChatMessage =>
        isPlainRecord(m) &&
        typeof m.id === 'string' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string'
    )
    .slice(0, 500);

  const uiLang: UiLanguage | undefined =
    parsed.uiLang === 'az' || parsed.uiLang === 'ru' || parsed.uiLang === 'en'
      ? parsed.uiLang
      : undefined;
  const theme: ThemeMode | undefined =
    parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : undefined;

  const workspace: WorkspaceState = {
    profile,
    documents,
    savedJobs,
    drafts,
    followUps,
    interviewPrep: isPlainRecord(rawWorkspace.interviewPrep)
      ? (rawWorkspace.interviewPrep as unknown as WorkspaceState['interviewPrep'])
      : null,
    interviewChecklist,
    postInterviewDebriefs,
    jobAlerts,
    scheduledCalendarEvents,
    careerGrowthInsights: isPlainRecord(rawWorkspace.careerGrowthInsights)
      ? (rawWorkspace.careerGrowthInsights as unknown as WorkspaceState['careerGrowthInsights'])
      : null,
  };

  return {
    workspace,
    messages: validMessages.length > 0 ? validMessages : createInitialChat(uiLang || fallbackLang),
    uiLang,
    theme,
  };
}
