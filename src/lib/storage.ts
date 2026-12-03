import type {
  CandidateProfile,
  ChatMessage,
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

export function loadWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      const profile = { ...createEmptyProfile(), ...parsed.profile };
      return {
        profile,
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        savedJobs: Array.isArray(parsed.savedJobs) ? parsed.savedJobs : [],
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
        followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
        interviewPrep: parsed.interviewPrep || null,
        jobAlerts: parsed.jobAlerts
          ? { ...createDefaultJobAlerts(profile), ...parsed.jobAlerts }
          : createDefaultJobAlerts(profile),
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
    jobAlerts: createDefaultJobAlerts(emptyProfile),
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
