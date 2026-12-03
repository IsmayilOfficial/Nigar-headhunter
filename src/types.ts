export type UiLanguage = 'az' | 'ru';
export type DocLanguage = 'az' | 'ru' | 'en';
export type WorkspaceTab = 'chat' | 'profile' | 'documents' | 'jobs' | 'interview' | 'outreach';

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  highlights: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
  field?: string;
}

export interface CandidateProfile {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  targetRole: string;
  industry: string;
  summary: string;
  yearsOfExperience: string;
  skills: string[];
  languages: string[];
  salaryExpectation: string;
  workMode: 'onsite' | 'hybrid' | 'remote' | 'any';
  relocationWilling: boolean;
  dealBreakers: string;
  experience: ExperienceItem[];
  education: EducationItem[];
  certifications: string[];
  rawCvText?: string;
  updatedAt: string;
}

export interface GeneratedDocument {
  id: string;
  type: 'cv' | 'cover_letter';
  title: string;
  targetRole: string;
  targetCompany?: string;
  language: DocLanguage;
  content: string;
  createdAt: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode?: string;
  salary?: string;
  sourceName: string;
  sourceUrl: string;
  postedAt?: string;
  fitLevel: 'strong' | 'good' | 'stretch';
  whyItFits: string;
  missingGaps: string[];
  scamWarning?: string;
  saved?: boolean;
}

export interface EmailDraft {
  id: string;
  to: string;
  subject: string;
  body: string;
  company?: string;
  role?: string;
  attachedDocId?: string;
  attachedDocTitle?: string;
  status: 'pending_confirmation' | 'sent' | 'cancelled';
  isFollowUp?: boolean;
  threadId?: string;
  createdAt: string;
  sentAt?: string;
}

export type EmailClassification =
  | 'interview_invite'
  | 'offer'
  | 'request_for_info'
  | 'rejection'
  | 'no_fit'
  | 'spam_or_scam';

export interface EmailAnalysis {
  classification: EmailClassification;
  summary: string;
  scamAlert?: string;
  nextAction: string;
  draftReplySubject: string;
  draftReplyBody: string;
}

export interface InboxEmail {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  body: string;
  isJobRelated: boolean;
  analysis?: EmailAnalysis;
}

export interface FollowUpRecord {
  id: string;
  company: string;
  role: string;
  recipientEmail: string;
  appliedAt: string;
  nextFollowUpDate: string;
  followUpsSent: number;
  status: 'waiting' | 'ready' | 'replied' | 'closed';
  notes?: string;
}

export interface ChatToolEvent {
  toolName: string;
  summary: string;
  payload?: unknown;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  toolEvents?: ChatToolEvent[];
}

export interface JobAlertSettings {
  enabled: boolean;
  email: string;
  targetRole: string;
  location: string;
  minSalary?: number;
  salaryCurrency: 'AZN' | 'USD';
  frequency: 'instant' | 'daily';
  notifiedUrls: string[];
  lastCheckedAt?: string;
  lastSentAt?: string;
  lastNewCount?: number;
}

export interface WorkspaceState {
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  savedJobs: JobListing[];
  drafts: EmailDraft[];
  followUps: FollowUpRecord[];
  interviewPrep?: InterviewPrepKit | null;
  jobAlerts?: JobAlertSettings;
}

export type InterviewEmployerType =
  | 'all'
  | 'holding_bank'
  | 'international'
  | 'tech_startup';

export type InterviewQuestionCategory =
  | 'behavioral_star'
  | 'technical_case'
  | 'hr_cultural';

export interface InterviewStarGuide {
  situationHint: string;
  taskHint: string;
  actionHint: string;
  resultHint: string;
}

export interface InterviewAnswerFeedback {
  feedback: string;
  strengths: string[];
  improvements: string[];
  polishedExample: string;
}

export interface InterviewQuestionItem {
  id: string;
  category: InterviewQuestionCategory;
  question: string;
  interviewerIntent: string;
  starFramework: InterviewStarGuide;
  avoidSaying: string;
  userDraftAnswer?: string;
  aiFeedback?: InterviewAnswerFeedback;
}

export interface InterviewStarTip {
  letter: 'S' | 'T' | 'A' | 'R';
  title: string;
  bakuTip: string;
  exampleMetric: string;
}

export interface InterviewPrepKit {
  role: string;
  industry: string;
  employerType: InterviewEmployerType;
  language: DocLanguage;
  bakuMarketContext: string;
  interviewStages: string[];
  keyCompetencies: string[];
  localPitfalls: string[];
  starTips: InterviewStarTip[];
  questions: InterviewQuestionItem[];
  generatedAt: string;
}

export interface SalaryTierRange {
  level: 'junior' | 'mid' | 'senior';
  label: string;
  rangeAzn: string;
  notes?: string;
}

export interface SalarySourceLink {
  title: string;
  uri: string;
}

export interface SalaryBenchmarkResult {
  role: string;
  industry: string;
  currency: string;
  period: string;
  demandLevel?: 'high' | 'moderate' | 'niche';
  demandSummary?: string;
  topPayingSectors?: string[];
  negotiationTip?: string;
  tiers: SalaryTierRange[];
  marketInsight: string;
  sources: SalarySourceLink[];
  updatedAt: string;
}

