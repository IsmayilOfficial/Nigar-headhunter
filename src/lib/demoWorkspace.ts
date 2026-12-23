import type { ChatMessage, UiLanguage, WorkspaceState } from '../types.ts';
import {
  createDefaultInterviewChecklist,
  createDefaultJobAlerts,
} from './storage.ts';

const DEMO_FLAG_KEY = 'nigar_demo_mode_v1';

export function isDemoModeActive(): boolean {
  try {
    return localStorage.getItem(DEMO_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDemoModeActive(active: boolean) {
  try {
    if (active) {
      localStorage.setItem(DEMO_FLAG_KEY, '1');
    } else {
      localStorage.removeItem(DEMO_FLAG_KEY);
    }
  } catch {
    // ignore
  }
}

export function createDemoWorkspace(lang: UiLanguage): {
  workspace: WorkspaceState;
  messages: ChatMessage[];
} {
  const now = new Date();
  const daysAgo = (n: number) =>
    new Date(now.getTime() - n * 86_400_000).toISOString();
  const dateOnlyFromNow = (n: number) =>
    new Date(now.getTime() + n * 86_400_000).toISOString().slice(0, 10);

  const summary =
    lang === 'az'
      ? 'Rəqəmsal bankçılıq və SaaS məhsullarında 6 ildən çox təcrübəsi olan Senior Product Manager. Ödəniş axınlarında aktiv istifadəçi artımı (+38%) və müştəri axınının azaldılması (-24%) üzrə ölçülə bilən nəticələr.'
      : lang === 'ru'
      ? 'Senior Product Manager с 6+ годами опыта в цифровом банкинге и SaaS-продуктах. Измеримые результаты в росте активации (+38%) и снижении оттока клиентов (-24%).'
      : 'Senior Product Manager with 6+ years building digital banking and SaaS products. Proven track record driving onboarding activation (+38%) and reducing churn (-24%).';

  const profile: WorkspaceState['profile'] = {
    fullName: lang === 'ru' ? 'Лейла Мамедова' : 'Leyla Məmmədova',
    email: 'leyla.demo@example.com',
    phone: '+994 50 000 00 00',
    location: lang === 'ru' ? 'Баку, Азербайджан' : lang === 'az' ? 'Bakı, Azərbaycan' : 'Baku, Azerbaijan',
    linkedin: 'https://www.linkedin.com/in/leyla-mammadova-demo',
    targetRole: 'Senior Product Manager',
    industry: 'Fintech & Digital Banking',
    summary,
    yearsOfExperience: '6+',
    skills: [
      'Product Strategy',
      'SQL & Analytics',
      'A/B Testing',
      'Discovery Interviews',
      'Agile / Scrum',
      'Fintech Payments',
      'OKRs & Roadmapping',
      'Stakeholder Management',
    ],
    languages: ['Azərbaycan dili (Native)', 'Русский (Fluent)', 'English (C1)'],
    salaryExpectation: '4200–5200 AZN net',
    workMode: 'hybrid',
    relocationWilling: false,
    dealBreakers:
      lang === 'az'
        ? 'Qeyri-şəffaf KPI və ya tam ofis (hybrid üstünlük)'
        : lang === 'ru'
        ? 'Непрозрачные KPI или строгий офис без гибрида'
        : 'Unclear KPIs or strict 5-day onsite without flexibility',
    experience: [
      {
        id: 'demo_exp_1',
        role: 'Product Manager — Mobile Payments',
        company: 'Caspian Digital Bank (Sample)',
        location: 'Baku',
        startDate: '2023-02',
        endDate: 'Present',
        highlights: [
          'Launched instant P2P transfer redesign for 640K MAU, lifting completion rate from 79% to 92%.',
          'Cut onboarding drop-off by 24% through funnel instrumentation and bi-weekly A/B tests.',
          'Partnered with risk, compliance, and 2 engineering squads on quarterly OKR delivery.',
        ],
      },
      {
        id: 'demo_exp_2',
        role: 'Associate Product Manager',
        company: 'BakuPay Solutions (Sample)',
        location: 'Baku',
        startDate: '2020-05',
        endDate: '2023-01',
        highlights: [
          'Owned merchant checkout SDK adopted by 140+ local e-commerce businesses.',
          'Reduced support tickets on failed refunds by 38% via automated status notifications.',
        ],
      },
    ],
    education: [
      {
        id: 'demo_edu_1',
        degree: 'BSc in Business Administration',
        institution: 'ADA University',
        year: '2020',
        field: 'Information Systems & Management',
      },
    ],
    certifications: ['PSPO I (Scrum.org)', 'Product Analytics — Reforge'],
    updatedAt: now.toISOString(),
  };

  const cvV1 = `LEYLA MAMMADOVA
Senior Product Manager | Baku, Azerbaijan | leyla.demo@example.com

SUMMARY
Product Manager with 6+ years of experience across mobile banking and fintech payments.

EXPERIENCE
Product Manager — Mobile Payments | Caspian Digital Bank (2023 – Present)
- Launched P2P transfer redesign for 640K MAU.
- Cut onboarding drop-off by 24% with A/B testing.

Associate Product Manager | BakuPay Solutions (2020 – 2023)
- Managed merchant checkout SDK used by 140+ businesses.

SKILLS
Product Strategy, SQL, A/B Testing, Agile, OKRs, Fintech Payments`;

  const cvV2 = `LEYLA MAMMADOVA
Senior Product Manager — Fintech & Payments | Baku, Azerbaijan | leyla.demo@example.com

SUMMARY
Results-driven Senior Product Manager with 6+ years scaling digital banking and merchant payment products. Increased onboarding activation by 38% and lowered failed-payment support volume by 38% through data-led discovery and experimentation.

EXPERIENCE
Product Manager — Mobile Payments | Caspian Digital Bank | 2023 – Present
- Redesigned instant P2P transfer flow for 640K MAU, lifting completion rate from 79% to 92%.
- Cut onboarding drop-off by 24% using SQL funnel diagnostics and bi-weekly A/B tests.
- Aligned Risk, Compliance, and 2 cross-functional squads around quarterly OKR roadmaps.

Associate Product Manager | BakuPay Solutions | 2020 – 2023
- Scaled merchant checkout SDK across 140+ Azerbaijani e-commerce stores.
- Reduced refund-related support tickets by 38% via real-time automated notifications.

EDUCATION & CERTIFICATIONS
BSc in Business Administration — ADA University (2020)
PSPO I (Scrum.org) · Product Analytics (Reforge)

SKILLS
Product Strategy · SQL & Funnel Analytics · A/B Testing · Fintech Payments · OKRs · Agile / Scrum · Stakeholder Management`;

  const documents: WorkspaceState['documents'] = [
    {
      id: 'demo_doc_cv_1',
      type: 'cv',
      language: 'en',
      title: 'Senior Product Manager — Fintech ATS CV',
      targetRole: 'Senior Product Manager',
      targetCompany: 'Kapital Digital Lab (Sample)',
      content: cvV2,
      createdAt: daysAgo(4),
      activeVersionId: 'demo_doc_cv_1_v2',
      versions: [
        {
          id: 'demo_doc_cv_1_v2',
          versionNumber: 2,
          label: 'Tailored for Fintech Lead Role',
          content: cvV2,
          targetRole: 'Senior Product Manager',
          targetCompany: 'Kapital Digital Lab (Sample)',
          language: 'en',
          createdAt: daysAgo(1),
          source: 'ai_revision',
          linesAdded: 9,
          linesRemoved: 4,
          changedSections: ['SUMMARY', 'EXPERIENCE', 'EDUCATION & CERTIFICATIONS'],
        },
        {
          id: 'demo_doc_cv_1_v1',
          versionNumber: 1,
          label: 'Initial Base Draft',
          content: cvV1,
          targetRole: 'Senior Product Manager',
          targetCompany: '',
          language: 'en',
          createdAt: daysAgo(4),
          source: 'initial',
        },
      ],
    },
  ];

  const savedJobs: WorkspaceState['savedJobs'] = [
    {
      id: 'demo_job_1',
      title: 'Senior Product Manager — Digital Banking',
      company: 'Kapital Digital Lab (Sample)',
      location: 'Baku (Hybrid)',
      workMode: 'hybrid',
      salary: '4500 - 5500 AZN',
      sourceName: 'busy.az (demo)',
      sourceUrl: 'https://example.com/jobs/demo-digital-banking-pm',
      postedAt: daysAgo(2).slice(0, 10),
      fitLevel: 'strong',
      whyItFits: 'Direct match on P2P payments, mobile onboarding metrics, and SQL analytics.',
      missingGaps: ['Open Banking API compliance exposure'],
      requirements: ['5+ years PM experience', 'Fintech payments', 'SQL & experimentation', 'Fluent AZ/EN'],
      saved: true,
      applicationStatus: 'interviewing',
      savedAt: daysAgo(3),
      statusUpdatedAt: daysAgo(1),
      notes: 'Final panel interview scheduled for next week. Prep 90-day growth plan.',
      linkedDocId: 'demo_doc_cv_1',
      linkedVersionId: 'demo_doc_cv_1_v2',
      linkedVersionLabel: 'v2 · Tailored for Fintech Lead Role',
    },
    {
      id: 'demo_job_2',
      title: 'Lead Product Manager — B2B SaaS',
      company: 'NordicCloud Remote (Sample)',
      location: 'Remote (EU/AZ Timezone)',
      workMode: 'remote',
      salary: '$4,200 - $5,000 / mo',
      sourceName: 'remotive.com (demo)',
      sourceUrl: 'https://example.com/jobs/demo-b2b-saas-lead-pm',
      postedAt: daysAgo(5).slice(0, 10),
      fitLevel: 'strong',
      whyItFits: 'Strong B2B merchant SDK background and measurable activation wins.',
      missingGaps: ['Direct enterprise PLG pricing experience'],
      requirements: ['B2B SaaS', 'PLG metrics', 'Async English C1', 'Discovery interviews'],
      saved: true,
      applicationStatus: 'offer',
      savedAt: daysAgo(8),
      statusUpdatedAt: daysAgo(1),
      notes: 'Initial offer at $4,300/mo — run Negotiation Simulator before replying.',
    },
    {
      id: 'demo_job_3',
      title: 'Group Product Manager — Payments',
      company: 'AZPay Ventures (Sample)',
      location: 'Baku (Hybrid)',
      workMode: 'hybrid',
      salary: '4000 - 4800 AZN',
      sourceName: 'busy.az (demo)',
      sourceUrl: 'https://example.com/jobs/demo-group-pm-payments',
      postedAt: daysAgo(4).slice(0, 10),
      fitLevel: 'good',
      whyItFits: 'Matches local checkout ecosystem experience; slight stretch on people management.',
      missingGaps: ['Managing 3+ direct PM reports'],
      saved: true,
      applicationStatus: 'applied',
      savedAt: daysAgo(4),
      statusUpdatedAt: daysAgo(4),
    },
    {
      id: 'demo_job_4',
      title: 'Product Manager — Growth & Retention',
      company: 'Qafqaz Tech Hub (Sample)',
      location: 'Baku (Remote/Hybrid)',
      workMode: 'hybrid',
      salary: '3600 - 4400 AZN',
      sourceName: 'busy.az (demo)',
      sourceUrl: 'https://example.com/jobs/demo-growth-retention-pm',
      postedAt: daysAgo(6).slice(0, 10),
      fitLevel: 'good',
      whyItFits: 'Strong experimentation and retention analytics track record.',
      missingGaps: ['Paid acquisition attribution'],
      saved: true,
      applicationStatus: 'saved',
      savedAt: daysAgo(2),
      statusUpdatedAt: daysAgo(2),
    },
  ];

  const followUps: WorkspaceState['followUps'] = [
    {
      id: 'demo_fu_1',
      company: 'AZPay Ventures (Sample)',
      role: 'Group Product Manager — Payments',
      recipientEmail: 'hr@example.com',
      appliedAt: daysAgo(6).slice(0, 10),
      nextFollowUpDate: dateOnlyFromNow(0),
      followUpsSent: 0,
      status: 'ready',
      notes: 'Polite follow-up after submitting tailored CV.',
    },
  ];

  const postInterviewDebriefs: WorkspaceState['postInterviewDebriefs'] = [
    {
      id: 'demo_debrief_1',
      company: 'AZPay Ventures (Sample)',
      role: 'Group Product Manager',
      interviewStage: 'Hiring Manager Screen',
      interviewDate: daysAgo(12).slice(0, 10),
      outcome: 'mixed',
      performanceRating: 3,
      notes: 'Solid metrics on onboarding, wandered slightly on stakeholder conflict example.',
      lessonsSummary: {
        headline: 'Strong quantitative framing, needs tighter 90-second STAR endings.',
        strengthsObserved: ['Clear P2P MAU metrics', 'Structured funnel breakdown'],
        improvementAreas: ['Trim setup context under 20 seconds', 'Quantify team alignment outcomes'],
        keyLessons: [
          {
            lesson: 'Lead with the final result first on leadership questions.',
            actionStep: 'Open every STAR answer with the headline metric in 1 sentence.',
          },
        ],
        nextInterviewFocus: 'Prepare 2 concise conflict-resolution STAR stories.',
        generatedAt: daysAgo(12),
      },
      createdAt: daysAgo(12),
      updatedAt: daysAgo(12),
    },
    {
      id: 'demo_debrief_2',
      company: 'Kapital Digital Lab (Sample)',
      role: 'Senior Product Manager',
      interviewStage: 'Product Case Round',
      interviewDate: daysAgo(3).slice(0, 10),
      outcome: 'strong',
      performanceRating: 5,
      notes: 'Nailed prioritization matrix, clearly walked through activation funnel trade-offs.',
      lessonsSummary: {
        headline: 'Excellent structured product sense and calm executive delivery.',
        strengthsObserved: ['Crisp trade-off matrix', 'Realistic local banking compliance awareness'],
        improvementAreas: ['Mention revenue impact earlier in the pitch'],
        keyLessons: [
          {
            lesson: 'Pairing compliance constraints with growth metrics builds instant trust.',
            actionStep: 'Keep a 1-slide risk vs. growth summary ready for final rounds.',
          },
        ],
        nextInterviewFocus: 'Confirm compensation band & executive stakeholder expectations.',
        generatedAt: daysAgo(3),
      },
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
  ];

  const draftText =
    lang === 'az'
      ? 'Hörmətli komanda,\n\nSenior Product Manager vəzifəsinə müraciətimin statusunu nəzakətlə öyrənmək istərdim. Ödəniş axınlarında +38% aktivasiya artımı təcrübəmlə komandanıza dəyər qatmağa şad olaram.'
      : lang === 'ru'
      ? 'Здравствуйте!\n\nХочу вежливо уточнить статус моей заявки на позицию Senior Product Manager. Буду рада обсудить, как мой опыт роста активации (+38%) поможет вашей команде.'
      : 'Hello team,\n\nI wanted to briefly follow up on my application for the Senior Product Manager role. I would love to discuss how my fintech activation results (+38%) could support your roadmap.';

  const drafts: WorkspaceState['drafts'] = [
    {
      id: 'demo_draft_1',
      to: 'hr@example.com',
      subject: 'Follow-up: Senior Product Manager — Leyla Məmmədova',
      body: draftText,
      company: 'AZPay Ventures (Sample)',
      role: 'Group Product Manager — Payments',
      isFollowUp: true,
      status: 'pending_confirmation',
      createdAt: daysAgo(1),
    },
  ];

  const workspace: WorkspaceState = {
    profile,
    documents,
    savedJobs,
    drafts,
    followUps,
    interviewPrep: null,
    interviewChecklist: createDefaultInterviewChecklist(lang).map((item, idx) =>
      idx < 3 ? { ...item, completed: true } : item
    ),
    postInterviewDebriefs,
    jobAlerts: createDefaultJobAlerts(profile),
    scheduledCalendarEvents: [],
    careerGrowthInsights: null,
  };

  const welcomeMsg =
    lang === 'az'
      ? 'Demo məkan yükləndi! İndi bütün bölmələri sərbəst yoxlayın: **Sənədlər**də v1/v2 versiya fərqlərini, **Vakansiyalar**da Kanban və maaş analizini, **Müsahibə**də isə **Canlı Səsli Müsahibə** rejimini və irəliləyiş qrafikini sınaqdan keçirin. Öz məlumatlarınızı yadda saxlamaq və AI funksiyalarını açmaq üçün Google ilə daxil olun.'
      : lang === 'ru'
      ? 'Демо-пространство загружено! Исследуйте все разделы: сравнение версий резюме v1/v2 в **Документах**, Kanban и аналитику зарплат в **Вакансиях**, а также **Голосовое мок-интервью** и график прогресса в **Интервью**. Войдите через Google, чтобы сохранить свои данные в облако и включить AI-функции.'
      : 'Sample demo workspace loaded! Explore every tab freely: check the **v1/v2 CV diff** in Documents, the **Kanban board & offer comparator** in Jobs, and the **Live Voice Mock Interview** and debrief progress chart in Interview Prep. Sign in with Google anytime to unlock live AI features and Firestore cloud sync.';

  const messages: ChatMessage[] = [
    {
      id: 'demo_msg_1',
      role: 'assistant',
      text: welcomeMsg,
      timestamp: now.toISOString(),
    },
  ];

  return { workspace, messages };
}
