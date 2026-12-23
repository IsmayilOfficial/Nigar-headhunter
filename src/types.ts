export type UiLanguage = 'az' | 'ru' | 'en';
export type ThemeMode = 'light' | 'dark';
export type DocLanguage = 'az' | 'ru' | 'en';
export type WorkspaceTab = 'chat' | 'profile' | 'documents' | 'jobs' | 'interview' | 'outreach' | 'insights';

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

export type DocumentVersionSource =
  | 'initial'
  | 'manual'
  | 'ai_revision'
  | 'restore';

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  label?: string;
  content: string;
  targetRole: string;
  targetCompany?: string;
  language: DocLanguage;
  createdAt: string;
  updatedAt?: string;
  source?: DocumentVersionSource;
  changeSummary?: string;
  linesAdded?: number;
  linesRemoved?: number;
  changedSections?: string[];
  restoredFromVersion?: number;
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
  activeVersionId?: string;
  versions?: DocumentVersion[];
}

export type SavedJobApplicationStatus =
  | 'saved'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export type SavedJobActivityKind =
  | 'saved'
  | 'status_change'
  | 'note_updated'
  | 'cv_linked'
  | 'action'
  | 'custom';

export interface SavedJobActivityEntry {
  id: string;
  timestamp: string;
  kind: SavedJobActivityKind;
  summary: string;
  detail?: string;
  status?: SavedJobApplicationStatus;
}

export type SavedJobContactChannel = 'linkedin' | 'email' | 'phone' | 'other';

export type SavedJobContactStatus =
  | 'to_reach_out'
  | 'reached_out'
  | 'bumped'
  | 'replied'
  | 'referred';

export interface SavedJobContact {
  id: string;
  name: string;
  roleTitle?: string;
  channel: SavedJobContactChannel;
  handleOrEmail?: string;
  status: SavedJobContactStatus;
  lastContactedAt?: string;
  nextBumpAt?: string;
  bumpCount: number;
  notes?: string;
}

export interface JobCompanyIntelSource {
  title: string;
  uri: string;
}

export interface JobCompanyIntel {
  companyOverview: string;
  cultureAndWorkStyle: string;
  recentSignals: string[];
  interviewProcessStages: string[];
  likelyQuestions: string[];
  watchoutsAndRedFlags: string[];
  smartQuestionsToAsk: string[];
  compensationNotes?: string;
  sources: JobCompanyIntelSource[];
  generatedAt: string;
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
  requirements?: string[];
  scamWarning?: string;
  saved?: boolean;
  applicationStatus?: SavedJobApplicationStatus;
  savedAt?: string;
  statusUpdatedAt?: string;
  notes?: string;
  linkedDocId?: string;
  linkedVersionId?: string;
  linkedVersionLabel?: string;
  activityLog?: SavedJobActivityEntry[];
  contacts?: SavedJobContact[];
  companyIntel?: JobCompanyIntel;
}

export interface QuickImportJobResult {
  title: string;
  company: string;
  location: string;
  workMode: string;
  salary: string;
  postedAt?: string;
  sourceName: string;
  sourceUrl: string;
  requirements: string[];
  whyItFits: string;
  missingGaps: string[];
  fitLevel: 'strong' | 'good' | 'stretch';
  extractionMethod: 'direct_crawl' | 'url_context';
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

export type ChatAttachmentKind = 'cv' | 'job_spec' | 'document';

export interface ChatAttachmentMeta {
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: ChatAttachmentKind;
}

export interface ChatAttachmentUpload extends ChatAttachmentMeta {
  dataBase64: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  toolEvents?: ChatToolEvent[];
  attachments?: ChatAttachmentMeta[];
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
  desktopMonitorEnabled?: boolean;
  pollIntervalMinutes?: 15 | 30 | 60;
  onlyStrongOrGoodFit?: boolean;
  desktopNotifiedUrls?: string[];
  recentMatchedJobs?: JobListing[];
}

export interface WorkspaceState {
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  savedJobs: JobListing[];
  drafts: EmailDraft[];
  followUps: FollowUpRecord[];
  interviewPrep?: InterviewPrepKit | null;
  interviewChecklist?: InterviewChecklistItem[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
  jobAlerts?: JobAlertSettings;
  scheduledCalendarEvents?: ScheduledJobEvent[];
  careerGrowthInsights?: CareerGrowthInsightsResult | null;
  linkedinPosts?: LinkedInPostDraft[];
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

export type SimulatorFocusArea =
  | 'common'
  | 'behavioral'
  | 'leadership'
  | 'technical';

export type SimulatorClarityRating = 'clear' | 'moderate' | 'needs_structure';

export interface InterviewSimulatorFeedback {
  clarityScore: number;
  clarityRating: SimulatorClarityRating;
  clarityFeedback: string;
  toneScore: number;
  toneLabel: string;
  toneFeedback: string;
  strengths: string[];
  improvements: string[];
  polishedVersion: string;
  interviewerReaction: string;
  nextQuestion: string;
}

export interface InterviewSimulatorTurn {
  id: string;
  question: string;
  answer: string;
  wordCount: number;
  estimatedSeconds: number;
  feedback: InterviewSimulatorFeedback;
  timestamp: string;
}

export type NegotiationScenario =
  | 'budget_cap'
  | 'competing_data'
  | 'experience_gap'
  | 'benefits_tradeoff';

export type NegotiationStance =
  | 'holding_firm'
  | 'warming_up'
  | 'moving_closer'
  | 'agreed'
  | 'pushing_back';

export type NegotiationRating = 'strong' | 'moderate' | 'needs_leverage';

export interface SalaryNegotiationFeedback {
  persuasivenessScore: number;
  persuasivenessRating: NegotiationRating;
  persuasivenessFeedback: string;
  composureScore: number;
  toneLabel: string;
  composureFeedback: string;
  tacticDetected: string;
  recruiterStance: NegotiationStance;
  offerMovement: number;
  updatedOffer: number;
  strengths: string[];
  improvements: string[];
  strongerCounterScript: string;
  recruiterResponse: string;
  nextPrompt: string;
}

export interface SalaryNegotiationTurn {
  id: string;
  prompt: string;
  userReply: string;
  wordCount: number;
  offerBefore: number;
  feedback: SalaryNegotiationFeedback;
  timestamp: string;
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

export type InterviewChecklistCategory =
  | 'research'
  | 'stories'
  | 'questions'
  | 'logistics'
  | 'custom';

export interface InterviewChecklistItem {
  id: string;
  title: string;
  category: InterviewChecklistCategory;
  completed: boolean;
  isCustom?: boolean;
  completedAt?: string;
}

export type InterviewPerformanceOutcome =
  | 'strong'
  | 'mixed'
  | 'challenging';

export type InterviewPerformanceRating = 1 | 2 | 3 | 4 | 5;

export interface PostInterviewLessonItem {
  lesson: string;
  actionStep: string;
}

export interface PostInterviewLessonsSummary {
  headline: string;
  strengthsObserved: string[];
  improvementAreas: string[];
  keyLessons: PostInterviewLessonItem[];
  nextInterviewFocus: string;
  generatedAt: string;
}

export interface PostInterviewDebriefEntry {
  id: string;
  company: string;
  role: string;
  interviewStage: string;
  interviewDate: string;
  outcome: InterviewPerformanceOutcome;
  performanceRating?: InterviewPerformanceRating;
  notes: string;
  lessonsSummary?: PostInterviewLessonsSummary;
  createdAt: string;
  updatedAt: string;
}

export interface SalaryTierRange {
  level: 'junior' | 'mid' | 'senior';
  label: string;
  rangeAzn: string;
  minAmount?: number;
  maxAmount?: number;
  notes?: string;
}

export interface SalarySourceLink {
  title: string;
  uri: string;
}

export interface SalaryBenchmarkResult {
  role: string;
  location?: string;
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

export interface LocationSalaryMarketResult {
  role: string;
  location: string;
  currency: string;
  payPeriod: 'monthly' | 'annual';
  averageSalary: number;
  medianSalary: number;
  minSalary: number;
  maxSalary: number;
  experienceAdjustedAverage?: number;
  marketSummary: string;
  offerEvaluationChecklist: string[];
  offerVerdict?: {
    offeredAmount: number;
    verdict: SalaryVerdict;
    percentDiffFromAverage: number;
    guidance: string;
  };
  searchQueries: string[];
  sources: SalarySourceLink[];
  updatedAt: string;
}

export type SalaryVerdict =
  | 'below_market'
  | 'competitive'
  | 'above_market'
  | 'premium';

export interface SalaryComparisonResult {
  jobId: string;
  jobTitle: string;
  company: string;
  location: string;
  expectedMin: number;
  expectedMax: number;
  currency: 'AZN' | 'USD';
  marketRangeSummary: string;
  marketMedianEstimate?: string;
  verdict: SalaryVerdict;
  alignmentNote: string;
  analysis: string;
  negotiationAdvice: string;
  factors: string[];
  sources: SalarySourceLink[];
  comparedAt: string;
}

export interface SalaryTrendPoint {
  period: string;
  minSalary: number;
  medianSalary: number;
  maxSalary: number;
}

export interface SalaryTrendsResult {
  role: string;
  industry: string;
  location: string;
  currency: 'AZN' | 'USD';
  yoyChangePercent?: string;
  trendSummary: string;
  points: SalaryTrendPoint[];
  sources: SalarySourceLink[];
  updatedAt: string;
}

export interface SalaryNegotiationTalkingPoint {
  anchorPoint: string;
  evidenceFromProfile: string;
}

export interface SalaryNegotiationObjection {
  employerPushback: string;
  recommendedResponse: string;
}

export interface SalaryNegotiationScriptResult {
  jobId: string;
  jobTitle: string;
  company: string;
  experienceLevelLabel: string;
  targetAskSummary: string;
  marketAnchorUsed: string;
  openingStatement: string;
  emailScript: string;
  liveCallScript: string;
  talkingPoints: SalaryNegotiationTalkingPoint[];
  objectionHandlers: SalaryNegotiationObjection[];
  walkAwayTip: string;
  usedMarketChart: boolean;
  generatedAt: string;
}

export interface SkillHeatmapCell {
  industry: string;
  role: string;
  postingCount: number;
  densityScore: number;
  topMatchedSkills: string[];
}

export interface SkillHeatmapResult {
  industries: string[];
  roles: string[];
  cells: SkillHeatmapCell[];
  totalAnalyzedPostings: number;
  topOpportunity: string;
  summary: string;
  sourcesUsed: string[];
  updatedAt: string;
}

export type CalendarSessionKind =
  | 'interview_prep'
  | 'application_followup'
  | 'mock_interview';

export interface ProposedCalendarBlock {
  tempId: string;
  jobUrl: string;
  jobTitle: string;
  company: string;
  location: string;
  kind: CalendarSessionKind;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  durationMinutes: number;
  selected: boolean;
}

export interface ScheduledJobEvent {
  id: string;
  calendarEventId: string;
  jobUrl: string;
  jobTitle: string;
  company: string;
  kind: CalendarSessionKind;
  summary: string;
  startIso: string;
  endIso: string;
  htmlLink?: string;
  createdAt: string;
}

export interface CareerAdviceCourse {
  title: string;
  platform: string;
  estimatedDuration: string;
  level: string;
  whyRecommended: string;
  searchUrl: string;
}

export interface CareerSkillGapItem {
  skillGap: string;
  priority: 'high' | 'medium';
  whyItMatters: string;
  currentEvidence: string;
  courses: CareerAdviceCourse[];
}

export interface CareerAdviceResult {
  targetRole: string;
  summary: string;
  gaps: CareerSkillGapItem[];
  analyzedCvSource: 'document' | 'raw_cv' | 'profile_fields';
  updatedAt: string;
}

export interface CareerGrowthSkillSuggestion {
  skill: string;
  trendDemand: 'rising' | 'high_demand' | 'foundational';
  priority: 'high' | 'medium';
  rationale: string;
  industryTrendNote: string;
  impactOnHealthScore: string;
  learningPath: string;
}

export interface CareerGrowthActionStep {
  title: string;
  targetMetric:
    | 'successRate'
    | 'interviewFrequency'
    | 'outreachConsistency'
    | 'pipelineMomentum';
  recommendation: string;
  timeframe: string;
}

export interface CareerGrowthInsightsResult {
  headline: string;
  scoreDiagnosis: string;
  industryFocus: string;
  targetRole: string;
  skillsToLearn: CareerGrowthSkillSuggestion[];
  actionPlan: CareerGrowthActionStep[];
  sources: SalarySourceLink[];
  generatedAt: string;
}

export type LinkedInPostTone =
  | 'insightful'
  | 'storytelling'
  | 'contrarian'
  | 'tactical';

export type LinkedInPostFormat =
  | 'post'
  | 'lessons_list'
  | 'case_study';

export interface LinkedInPostDraft {
  id: string;
  language: DocLanguage;
  targetRole: string;
  topic: string;
  tone: LinkedInPostTone;
  format: LinkedInPostFormat;
  hook: string;
  body: string;
  callToAction: string;
  hashtags: string[];
  sourceAchievement: string;
  createdAt: string;
}

export interface LinkedInOptimizationResult {
  headlines: string[];
  about: string;
  keywords: string[];
  quickWins: string[];
  checklist: { label: string; done: boolean }[];
  score: number;
  generatedAt: string;
}

export type LinkedInDmGoal =
  | 'hiring_manager'
  | 'recruiter'
  | 'referral'
  | 'follow_up'
  | 'informational';

export interface LinkedInDmDraft {
  id: string;
  language: DocLanguage;
  goal: LinkedInDmGoal;
  recipientName: string;
  company: string;
  role: string;
  connectionNote: string;
  message: string;
  followUpMessage: string;
  createdAt: string;
}
