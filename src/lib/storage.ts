import type {
  CandidateProfile,
  ChatMessage,
  InterviewChecklistItem,
  UiLanguage,
  WorkspaceState,
} from '../types.ts';
import { NIGAR_FIRST_MESSAGE } from './i18n.ts';

const WORKSPACE_KEY = 'nigar_career_workspace_v1';
const CHAT_KEY = 'nigar_career_chat_v1';
const LANG_KEY = 'nigar_ui_lang_v1';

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
    if (saved === 'az' || saved === 'ru') return saved;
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
  };
}

export const BUILTIN_INTERVIEW_CHECKLIST_LABELS: Record<
  string,
  Record<UiLanguage, string>
> = {
  chk_research_values: {
    az: 'Şirkətin dəyərlərini, məhsullarını və son xəbərlərini araşdır',
    ru: 'Изучить ценности компании, продукты и последние новости',
  },
  chk_prepare_star: {
    az: 'Ölçülə bilən nəticələrlə 3–5 STAR hekayəsi hazırla',
    ru: 'Подготовить 3–5 историй по методу STAR с измеримыми результатами',
  },
  chk_draft_questions: {
    az: 'Müsahibə aparan şəxs üçün 3–4 düşünülmüş sual tərtib et',
    ru: 'Составить 3–4 продуманных вопроса для интервьюера',
  },
  chk_align_jd: {
    az: 'Təcrübə və əsas bacarıqları vakansiya tələbləri ilə uzlaşdır',
    ru: 'Сопоставить свой опыт и навыки с требованиями вакансии',
  },
  chk_salary_pitch: {
    az: '60 saniyəlik özünü təqdimatı və maaş gözləntisini məşq et',
    ru: 'Отрепетировать самопрезентацию (60 сек) и зарплатную позицию',
  },
  chk_logistics_check: {
    az: 'Görüş linkini/məkanı, sənədləri və texniki hazırlığı yoxla',
    ru: 'Проверить ссылку/локацию, камеру, звук и копии документов',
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
    return {
      ...doc,
      activeVersionId: doc.activeVersionId || doc.versions[0].id,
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
        label: 'v1',
        content: doc.content,
        targetRole: doc.targetRole,
        targetCompany: doc.targetCompany,
        language: doc.language,
        createdAt: doc.createdAt,
      },
    ],
  };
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
          ? parsed.postInterviewDebriefs
          : [],
        jobAlerts: parsed.jobAlerts
          ? { ...createDefaultJobAlerts(profile), ...parsed.jobAlerts }
          : createDefaultJobAlerts(profile),
        scheduledCalendarEvents: Array.isArray(parsed.scheduledCalendarEvents)
          ? parsed.scheduledCalendarEvents
          : [],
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
  } catch {
    // ignore
  }
  const freshWorkspace = createEmptyWorkspace(lang);
  const freshMessages = createInitialChat(lang);
  saveWorkspace(freshWorkspace);
  saveChat(freshMessages);
  return { workspace: freshWorkspace, messages: freshMessages };
}
