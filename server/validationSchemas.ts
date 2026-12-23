import type express from 'express';
import { z } from 'zod';
import { detectRequestLang } from './security.ts';

const UiLangSchema = z.enum(['az', 'ru', 'en']);
const DocLangSchema = z.enum(['az', 'ru', 'en']);
const CurrencyShortSchema = z.enum(['AZN', 'USD']);
const OfferCurrencySchema = z.enum(['AZN', 'USD', 'EUR', 'GBP']);

const ExperienceItemSchema = z
  .object({
    id: z.string().max(120),
    role: z.string().max(200),
    company: z.string().max(200),
    location: z.string().max(200),
    startDate: z.string().max(60),
    endDate: z.string().max(60),
    current: z.boolean().optional(),
    highlights: z.array(z.string().max(1000)).max(25),
  })
  .strict();

const EducationItemSchema = z
  .object({
    id: z.string().max(120),
    degree: z.string().max(200),
    institution: z.string().max(200),
    year: z.string().max(40),
    field: z.string().max(200).optional(),
  })
  .strict();

export const CandidateProfileSchema = z
  .object({
    fullName: z.string().max(200),
    email: z.string().max(320),
    phone: z.string().max(60),
    location: z.string().max(200),
    linkedin: z.string().max(400),
    targetRole: z.string().max(200),
    industry: z.string().max(200),
    summary: z.string().max(5000),
    yearsOfExperience: z.string().max(60),
    skills: z.array(z.string().max(120)).max(80),
    languages: z.array(z.string().max(120)).max(30),
    salaryExpectation: z.string().max(120),
    workMode: z.enum(['onsite', 'hybrid', 'remote', 'any']),
    relocationWilling: z.boolean(),
    dealBreakers: z.string().max(1000),
    experience: z.array(ExperienceItemSchema).max(40),
    education: z.array(EducationItemSchema).max(20),
    certifications: z.array(z.string().max(240)).max(40),
    rawCvText: z.string().max(50000).optional(),
    updatedAt: z.string().max(64),
  })
  .strict();

const PartialCandidateProfileSchema = CandidateProfileSchema.partial().strict();

const EmailDraftSchema = z
  .object({
    id: z.string().max(120),
    to: z.string().max(320),
    subject: z.string().max(300),
    body: z.string().max(20000),
    company: z.string().max(200).optional(),
    role: z.string().max(200).optional(),
    attachedDocId: z.string().max(120).optional(),
    attachedDocTitle: z.string().max(300).optional(),
    status: z.enum(['pending_confirmation', 'sent', 'cancelled']),
    isFollowUp: z.boolean().optional(),
    threadId: z.string().max(200).optional(),
    createdAt: z.string().max(64),
    sentAt: z.string().max(64).optional(),
  })
  .strict();

const FollowUpRecordSchema = z
  .object({
    id: z.string().max(120),
    company: z.string().max(200),
    role: z.string().max(200),
    recipientEmail: z.string().max(320),
    appliedAt: z.string().max(64),
    nextFollowUpDate: z.string().max(64),
    followUpsSent: z.number().int().min(0).max(10),
    status: z.enum(['waiting', 'ready', 'replied', 'closed']),
    notes: z.string().max(5000).optional(),
  })
  .strict();

const JobCompanyIntelSchema = z
  .object({
    companyOverview: z.string().max(4000),
    cultureAndWorkStyle: z.string().max(3000),
    recentSignals: z.array(z.string().max(600)).max(12),
    interviewProcessStages: z.array(z.string().max(400)).max(10),
    likelyQuestions: z.array(z.string().max(500)).max(12),
    watchoutsAndRedFlags: z.array(z.string().max(500)).max(10),
    smartQuestionsToAsk: z.array(z.string().max(500)).max(10),
    compensationNotes: z.string().max(2000).optional(),
    sources: z
      .array(
        z
          .object({
            title: z.string().max(300),
            uri: z.string().max(1500),
          })
          .strict()
      )
      .max(12),
    generatedAt: z.string().max(64),
  })
  .strict();

const JobListingSchema = z
  .object({
    id: z.string().max(200),
    title: z.string().max(240),
    company: z.string().max(200),
    location: z.string().max(200),
    workMode: z.string().max(60).optional(),
    salary: z.string().max(160).optional(),
    sourceName: z.string().max(120),
    sourceUrl: z.string().max(1000),
    postedAt: z.string().max(80).optional(),
    fitLevel: z.enum(['strong', 'good', 'stretch']),
    whyItFits: z.string().max(2000),
    missingGaps: z.array(z.string().max(300)).max(20),
    requirements: z.array(z.string().max(400)).max(25).optional(),
    scamWarning: z.string().max(1000).optional(),
    saved: z.boolean().optional(),
    applicationStatus: z
      .enum([
        'saved',
        'applied',
        'interviewing',
        'offer',
        'rejected',
        'withdrawn',
      ])
      .optional(),
    savedAt: z.string().max(64).optional(),
    statusUpdatedAt: z.string().max(64).optional(),
    notes: z.string().max(4000).optional(),
    linkedDocId: z.string().max(200).optional(),
    linkedVersionId: z.string().max(200).optional(),
    linkedVersionLabel: z.string().max(240).optional(),
    activityLog: z
      .array(
        z
          .object({
            id: z.string().max(120),
            timestamp: z.string().max(64),
            kind: z.enum([
              'saved',
              'status_change',
              'note_updated',
              'cv_linked',
              'action',
              'custom',
            ]),
            summary: z.string().max(400),
            detail: z.string().max(2000).optional(),
            status: z
              .enum([
                'saved',
                'applied',
                'interviewing',
                'offer',
                'rejected',
                'withdrawn',
              ])
              .optional(),
          })
          .strict()
      )
      .max(100)
      .optional(),
    companyIntel: JobCompanyIntelSchema.optional(),
  })
  .strict();

const SalaryTrendPointSchema = z
  .object({
    period: z.string().max(40),
    minSalary: z.number().finite().nonnegative(),
    medianSalary: z.number().finite().nonnegative(),
    maxSalary: z.number().finite().nonnegative(),
  })
  .strict();

const SalarySourceLinkSchema = z
  .object({
    title: z.string().max(300),
    uri: z.string().max(1500),
  })
  .strict();

const SalaryTrendsResultSchema = z
  .object({
    role: z.string().max(200),
    industry: z.string().max(200),
    location: z.string().max(200),
    currency: CurrencyShortSchema,
    yoyChangePercent: z.string().max(60).optional(),
    trendSummary: z.string().max(3000),
    points: z.array(SalaryTrendPointSchema).max(24),
    sources: z.array(SalarySourceLinkSchema).max(20),
    updatedAt: z.string().max(64),
  })
  .strict();

const SalaryComparisonResultSchema = z
  .object({
    jobId: z.string().max(200),
    jobTitle: z.string().max(240),
    company: z.string().max(200),
    location: z.string().max(200),
    expectedMin: z.number().finite().nonnegative(),
    expectedMax: z.number().finite().nonnegative(),
    currency: CurrencyShortSchema,
    marketRangeSummary: z.string().max(600),
    marketMedianEstimate: z.string().max(200).optional(),
    verdict: z.enum(['below_market', 'competitive', 'above_market', 'premium']),
    alignmentNote: z.string().max(600),
    analysis: z.string().max(4000),
    negotiationAdvice: z.string().max(3000),
    factors: z.array(z.string().max(400)).max(15),
    sources: z.array(SalarySourceLinkSchema).max(20),
    comparedAt: z.string().max(64),
  })
  .strict();

const ChatAttachmentUploadSchema = z
  .object({
    name: z.string().trim().min(1).max(260),
    mimeType: z.string().max(160),
    sizeBytes: z.number().int().min(1).max(5_500_000),
    kind: z.enum(['cv', 'job_spec', 'document']).optional(),
    dataBase64: z.string().trim().min(1).max(7_500_000),
  })
  .strict();

export const ChatBodySchema = z
  .object({
    messages: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant']),
            text: z.string().trim().min(1).max(10000),
          })
          .strict()
      )
      .min(1)
      .max(60),
    uiLang: UiLangSchema.optional(),
    profile: CandidateProfileSchema,
    drafts: z.array(EmailDraftSchema).max(50).optional(),
    followUps: z.array(FollowUpRecordSchema).max(100).optional(),
    userEmail: z.string().max(320).optional(),
    attachments: z.array(ChatAttachmentUploadSchema).max(2).optional(),
  })
  .strict();

export const CvGenerateBodySchema = z
  .object({
    docType: z.enum(['cv', 'cover_letter']),
    language: DocLangSchema,
    profile: CandidateProfileSchema,
    targetRole: z.string().max(200),
    targetCompany: z.string().max(200).optional(),
    jobDescription: z.string().max(15000).optional(),
    baseContent: z.string().max(50000).optional(),
    revisionNote: z.string().max(1000).optional(),
  })
  .strict();

export const CvPdfBodySchema = z
  .object({
    content: z.string().trim().min(1).max(50000),
    title: z.string().max(300).optional(),
    targetRole: z.string().max(200).optional(),
    targetCompany: z.string().max(200).optional(),
    versionNumber: z.number().int().min(1).max(1000).optional(),
    docType: z.enum(['cv', 'cover_letter']).optional(),
    fullName: z.string().max(200).optional(),
    template: z.enum(['classic', 'modern', 'executive']).optional(),
  })
  .strict();

export const CvParseBodySchema = z
  .object({
    rawText: z.string().trim().min(1).max(50000),
    currentProfile: CandidateProfileSchema,
  })
  .strict();

export const CvParseFileBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(260),
    mimeType: z.string().max(160).optional(),
    dataBase64: z.string().trim().min(1).max(7_500_000),
    currentProfile: CandidateProfileSchema,
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const CompanyIntelBodySchema = z
  .object({
    jobTitle: z.string().trim().min(1).max(240),
    company: z.string().trim().min(1).max(200),
    location: z.string().max(200).optional(),
    sourceUrl: z.string().max(1500).optional(),
    requirements: z.array(z.string().max(400)).max(25).optional(),
    whyItFits: z.string().max(2000).optional(),
    profile: PartialCandidateProfileSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const ImportLinkedInBodySchema = z
  .object({
    linkedinUrl: z.string().trim().min(1).max(400),
    currentProfile: CandidateProfileSchema,
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const LinkedInPostBodySchema = z
  .object({
    language: DocLangSchema,
    targetRole: z.string().trim().min(1).max(200),
    topic: z.string().max(400).optional(),
    tone: z.enum(['insightful', 'storytelling', 'contrarian', 'tactical']),
    format: z.enum(['post', 'lessons_list', 'case_study']),
    selectedAchievements: z.array(z.string().trim().min(1).max(1000)).max(10).optional(),
    profile: PartialCandidateProfileSchema.optional(),
    cvContent: z.string().max(30000).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const LinkedInOptimizeBodySchema = z
  .object({
    language: DocLangSchema,
    targetRole: z.string().trim().min(1).max(200),
    profile: PartialCandidateProfileSchema,
    cvContent: z.string().max(30000).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const LinkedInDmBodySchema = z
  .object({
    language: DocLangSchema,
    goal: z.enum([
      'hiring_manager',
      'recruiter',
      'referral',
      'follow_up',
      'informational',
    ]),
    recipientName: z.string().max(160).optional(),
    company: z.string().trim().min(1).max(200),
    role: z.string().trim().min(1).max(200),
    sharedContext: z.string().max(600).optional(),
    profile: PartialCandidateProfileSchema,
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const SkillHeatmapBodySchema = z
  .object({
    skills: z.array(z.string().max(120)).max(80).optional(),
    targetRole: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    location: z.string().max(200).optional(),
    experience: z
      .array(
        z
          .object({
            id: z.string().max(120).optional(),
            role: z.string().max(200).optional(),
            company: z.string().max(200).optional(),
            location: z.string().max(200).optional(),
            startDate: z.string().max(60).optional(),
            endDate: z.string().max(60).optional(),
            current: z.boolean().optional(),
            highlights: z.array(z.string().max(1000)).max(25).optional(),
          })
          .strict()
      )
      .max(40)
      .optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const CareerAdviceBodySchema = z
  .object({
    profile: PartialCandidateProfileSchema.optional(),
    cvDocumentContent: z.string().max(50000).optional(),
    cvDocumentTitle: z.string().max(300).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const CareerGrowthInsightsBodySchema = z
  .object({
    healthSummary: z
      .object({
        overallScore: z.number().finite().min(0).max(100),
        tier: z.enum(['empty', 'starting', 'building', 'healthy', 'strong']),
        totalSavedJobs: z.number().int().min(0).max(5000).optional(),
        totalApplications: z.number().int().min(0).max(5000),
        interviewInvitesTotal: z.number().int().min(0).max(5000),
        offersTotal: z.number().int().min(0).max(1000),
        repliedCount: z.number().int().min(0).max(5000).optional(),
        applicationSuccessRate: z.number().finite().min(0).max(100),
        interviewInviteRate: z.number().finite().min(0).max(100),
        invitesPerActiveWeek: z.number().finite().min(0).max(500),
        followUpComplianceRate: z.number().finite().min(0).max(100),
        trendDeltaSuccessRate: z.number().finite().min(-100).max(100).nullable().optional(),
        trendDeltaInvites: z.number().finite().min(-500).max(500).nullable().optional(),
        components: z
          .array(
            z
              .object({
                key: z.enum([
                  'successRate',
                  'interviewFrequency',
                  'outreachConsistency',
                  'pipelineMomentum',
                ]),
                score: z.number().finite().min(0).max(100),
                maxScore: z.number().finite().min(1).max(100),
                percent: z.number().finite().min(0).max(100),
              })
              .strict()
          )
          .max(6),
      })
      .strict(),
    profile: PartialCandidateProfileSchema.optional(),
    savedJobsSummary: z
      .array(
        z
          .object({
            title: z.string().max(240),
            company: z.string().max(200),
            location: z.string().max(200).optional(),
            applicationStatus: z
              .enum([
                'saved',
                'applied',
                'interviewing',
                'offer',
                'rejected',
                'withdrawn',
              ])
              .optional(),
            requirements: z.array(z.string().max(400)).max(15).optional(),
            missingGaps: z.array(z.string().max(300)).max(10).optional(),
          })
          .strict()
      )
      .max(20)
      .optional(),
    focusIndustry: z.string().max(200).optional(),
    targetRole: z.string().max(200).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const JobsSearchBodySchema = z
  .object({
    query: z.string().max(240),
    location: z.string().max(200),
    profile: CandidateProfileSchema,
    uiLang: UiLangSchema.optional(),
    minSalary: z.number().finite().nonnegative().max(1_000_000).optional(),
    salaryCurrency: CurrencyShortSchema.optional(),
  })
  .strict();

export const QuickImportJobBodySchema = z
  .object({
    url: z.string().trim().min(1).max(1500),
    profile: PartialCandidateProfileSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const CheckJobAlertsBodySchema = z
  .object({
    targetRole: z.string().max(200).optional(),
    location: z.string().max(200).optional(),
    minSalary: z.number().finite().nonnegative().max(1_000_000).optional(),
    salaryCurrency: CurrencyShortSchema.optional(),
    recipientEmail: z.string().max(320).optional(),
    notifiedUrls: z.array(z.string().max(1000)).max(500).optional(),
    sendEmail: z.boolean().optional(),
    profile: CandidateProfileSchema,
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const SalaryBenchmarkBodySchema = z
  .object({
    role: z.string().trim().min(1).max(200),
    location: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    currency: z.enum(['AZN', 'USD', 'EUR']).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const LocationSalaryAverageBodySchema = z
  .object({
    role: z.string().trim().min(1).max(200),
    location: z.string().trim().min(1).max(200),
    currency: OfferCurrencySchema.optional(),
    payPeriod: z.enum(['monthly', 'annual']).optional(),
    offerAmount: z.number().finite().positive().max(10_000_000).optional(),
    yearsOfExperience: z.string().max(60).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const SalaryCompareBodySchema = z
  .object({
    jobId: z.string().max(200).optional(),
    jobTitle: z.string().trim().min(1).max(240),
    company: z.string().max(200).optional(),
    location: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    listedSalary: z.string().max(200).optional(),
    expectedMin: z.number().finite().nonnegative().max(10_000_000).optional(),
    expectedMax: z.number().finite().nonnegative().max(10_000_000).optional(),
    currency: CurrencyShortSchema.optional(),
    profile: PartialCandidateProfileSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const SalaryTrendsBodySchema = z
  .object({
    role: z.string().max(200).optional(),
    selectedJobTitle: z.string().max(240).optional(),
    company: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    location: z.string().max(200).optional(),
    currency: CurrencyShortSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const NegotiationScriptBodySchema = z
  .object({
    job: JobListingSchema,
    profile: PartialCandidateProfileSchema.optional(),
    marketChartData: SalaryTrendsResultSchema.nullable().optional(),
    salaryComparison: SalaryComparisonResultSchema.nullable().optional(),
    currency: CurrencyShortSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const GmailAnalyzeBodySchema = z
  .object({
    email: z
      .object({
        from: z.string().max(320),
        subject: z.string().max(500),
        date: z.string().max(120),
        body: z.string().max(30000),
      })
      .strict(),
    uiLang: UiLangSchema.optional(),
    profile: CandidateProfileSchema,
  })
  .strict();

export const GmailSendBodySchema = z
  .object({
    to: z.string().trim().email().max(320),
    subject: z.string().trim().min(1).max(300),
    body: z.string().trim().min(1).max(30000),
    threadId: z.string().max(200).optional(),
    confirmed: z.boolean(),
  })
  .strict();

export const CalendarPlanBodySchema = z
  .object({
    savedJobs: z.array(JobListingSchema).min(1).max(30),
    includePrep: z.boolean().optional(),
    includeFollowUp: z.boolean().optional(),
    timeZone: z.string().max(100).optional(),
    tzOffsetMinutes: z.number().finite().min(-840).max(840).optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const CalendarMockSlotsBodySchema = z
  .object({
    durationMinutes: z.number().int().min(15).max(180).optional(),
    tzOffsetMinutes: z.number().finite().min(-840).max(840).optional(),
  })
  .strict();

export const CalendarScheduleBodySchema = z
  .object({
    blocks: z
      .array(
        z
          .object({
            tempId: z.string().max(120).optional(),
            jobUrl: z.string().max(1000).optional(),
            jobTitle: z.string().max(240).optional(),
            company: z.string().max(200).optional(),
            location: z.string().max(200).optional(),
            kind: z
              .enum(['interview_prep', 'application_followup', 'mock_interview'])
              .optional(),
            summary: z.string().trim().min(1).max(300),
            description: z.string().max(5000).optional(),
            startIso: z.string().trim().min(1).max(64),
            endIso: z.string().trim().min(1).max(64),
            durationMinutes: z.number().int().min(15).max(240).optional(),
            selected: z.boolean().optional(),
          })
          .strict()
      )
      .min(1)
      .max(16),
    timeZone: z.string().max(100).optional(),
    confirmed: z.boolean(),
  })
  .strict();

export const CalendarDeleteBodySchema = z
  .object({
    confirmed: z.boolean(),
  })
  .strict();

export const InterviewPrepBodySchema = z
  .object({
    role: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    employerType: z
      .enum(['all', 'holding_bank', 'international', 'tech_startup'])
      .optional(),
    language: DocLangSchema.optional(),
    profile: CandidateProfileSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const InterviewFeedbackBodySchema = z
  .object({
    role: z.string().max(200).optional(),
    question: z.string().trim().min(1).max(2000),
    draftAnswer: z.string().trim().min(1).max(10000),
    language: DocLangSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const InterviewDebriefBodySchema = z
  .object({
    company: z.string().max(200).optional(),
    role: z.string().max(200).optional(),
    interviewStage: z.string().max(200).optional(),
    outcome: z.enum(['strong', 'mixed', 'challenging']).optional(),
    performanceRating: z.number().int().min(1).max(5).optional(),
    notes: z.string().trim().min(1).max(10000),
    language: DocLangSchema.optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const InterviewSimulatorBodySchema = z
  .object({
    role: z.string().max(200).optional(),
    industry: z.string().max(200).optional(),
    focusArea: z
      .enum(['common', 'behavioral', 'leadership', 'technical'])
      .optional(),
    language: DocLangSchema.optional(),
    currentQuestion: z.string().trim().min(1).max(2000),
    userAnswer: z.string().trim().min(1).max(10000),
    history: z
      .array(
        z
          .object({
            question: z.string().max(1000),
            answer: z.string().max(4000),
          })
          .strict()
      )
      .max(10)
      .optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export const SalaryNegotiationBodySchema = z
  .object({
    role: z.string().max(200).optional(),
    company: z.string().max(200).optional(),
    currency: z.enum(['AZN', 'USD']).default('AZN'),
    initialOffer: z.number().finite().positive().max(1_000_000),
    currentRecruiterOffer: z.number().finite().positive().max(1_000_000),
    targetSalary: z.number().finite().positive().max(1_000_000),
    walkAwaySalary: z.number().finite().min(0).max(1_000_000).optional(),
    scenario: z
      .enum(['budget_cap', 'competing_data', 'experience_gap', 'benefits_tradeoff'])
      .optional(),
    language: DocLangSchema.optional(),
    currentPrompt: z.string().trim().min(1).max(2000),
    userReply: z.string().trim().min(1).max(8000),
    history: z
      .array(
        z
          .object({
            prompt: z.string().max(1000),
            userReply: z.string().max(3000),
            recruiterResponse: z.string().max(1500).optional(),
          })
          .strict()
      )
      .max(10)
      .optional(),
    uiLang: UiLangSchema.optional(),
  })
  .strict();

export function validateBody<T>(schema: z.ZodType<T>) {
  return (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const lang = detectRequestLang(req);
      const firstIssue = parsed.error.issues[0];
      const pathHint = firstIssue?.path?.length
        ? ` (${firstIssue.path.join('.')})`
        : '';
      const isUnknownKey = firstIssue?.code === 'unrecognized_keys';
      const detail = isUnknownKey
        ? lang === 'ru'
          ? `Запрос содержит недопустимые поля: ${firstIssue.keys.join(', ')}.`
          : lang === 'en'
          ? `Request contains unsupported fields: ${firstIssue.keys.join(', ')}.`
          : `Sorğuda icazə verilməyən sahələr var: ${firstIssue.keys.join(', ')}.`
        : lang === 'ru'
        ? `Некорректные данные запроса${pathHint}: ${firstIssue?.message || 'проверьте поля'}`
        : lang === 'en'
        ? `Invalid request data${pathHint}: ${firstIssue?.message || 'please check the fields'}`
        : `Sorğu məlumatları yanlışdır${pathHint}: ${firstIssue?.message || 'sahələri yoxlayın'}`;

      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: detail,
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
