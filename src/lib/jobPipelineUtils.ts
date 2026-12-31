import type {
  CandidateProfile,
  JobListing,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';

export interface StaleJobInfo {
  daysSinceUpdate: number;
  isStale: boolean;
  severity: 'none' | 'warn' | 'urgent';
  label: string;
}

const STALE_THRESHOLDS: Partial<
  Record<SavedJobApplicationStatus, { warn: number; urgent: number }>
> = {
  applied: { warn: 5, urgent: 10 },
  interviewing: { warn: 7, urgent: 14 },
  saved: { warn: 10, urgent: 21 },
};

export function getJobStaleInfo(
  job: JobListing,
  uiLang: UiLanguage,
  nowMs: number = Date.now()
): StaleJobInfo {
  const status: SavedJobApplicationStatus = job.applicationStatus || 'saved';
  const threshold = STALE_THRESHOLDS[status];
  if (!threshold) {
    return { daysSinceUpdate: 0, isStale: false, severity: 'none', label: '' };
  }

  const refIso = job.statusUpdatedAt || job.savedAt;
  if (!refIso) {
    return { daysSinceUpdate: 0, isStale: false, severity: 'none', label: '' };
  }

  const refMs = Date.parse(refIso);
  if (Number.isNaN(refMs)) {
    return { daysSinceUpdate: 0, isStale: false, severity: 'none', label: '' };
  }

  const days = Math.max(0, Math.floor((nowMs - refMs) / 86_400_000));
  if (days < threshold.warn) {
    return { daysSinceUpdate: days, isStale: false, severity: 'none', label: '' };
  }

  const severity: 'warn' | 'urgent' = days >= threshold.urgent ? 'urgent' : 'warn';
  const label =
    uiLang === 'ru'
      ? `${days} дн. без ответа`
      : uiLang === 'az'
      ? `${days} gün yenilənməyib`
      : `${days}d follow-up`;

  return { daysSinceUpdate: days, isStale: true, severity, label };
}

function csvCell(raw: unknown): string {
  const text = String(raw ?? '').replace(/\r?\n/g, ' ').trim();
  // Neutralize spreadsheet formula injection (=, +, -, @, tab)
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportSavedJobsCsv(
  savedJobs: JobListing[],
  uiLang: UiLanguage
): string {
  const headers = [
    'Title',
    'Company',
    'Location',
    'Status',
    'Fit',
    'Salary',
    'Source',
    'URL',
    'Saved At',
    'Status Updated At',
    'Days Since Update',
    'Linked CV',
    'Contacts',
    'Company Intel',
    'Notes',
  ];

  const nowMs = Date.now();
  const rows = savedJobs.map((job) => {
    const stale = getJobStaleInfo(job, uiLang, nowMs);
    return [
      job.title,
      job.company,
      job.location || '',
      job.applicationStatus || 'saved',
      job.fitLevel || '',
      job.salary || '',
      job.sourceName || '',
      job.sourceUrl || '',
      job.savedAt ? job.savedAt.slice(0, 10) : '',
      job.statusUpdatedAt ? job.statusUpdatedAt.slice(0, 10) : '',
      stale.daysSinceUpdate,
      job.linkedVersionLabel || '',
      (job.contacts || []).length,
      job.companyIntel ? 'Yes' : 'No',
      job.notes || '',
    ]
      .map(csvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM so Excel displays Azerbaijani and Cyrillic cleanly
  const csvContent = `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `nigar_job_pipeline_${dateStamp}.csv`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

export interface StarStoryMatch {
  question: string;
  experienceAnchor: string;
  situationTask: string;
  actionTip: string;
  resultTip: string;
}

export interface InterviewCheatSheet {
  title: string;
  markdown: string;
  starMatches: StarStoryMatch[];
}

export function buildInterviewCheatSheet(
  job: JobListing,
  profile: CandidateProfile | undefined,
  uiLang: UiLanguage
): InterviewCheatSheet {
  const intel = job.companyIntel;
  const exps = profile?.experience || [];
  const skills = (profile?.skills || []).slice(0, 8);
  const fallbackQuestions =
    uiLang === 'ru'
      ? [
          `Расскажите о проекте, наиболее релевантном позиции ${job.title} в ${job.company}.`,
          'Как вы расставляете приоритеты при сжатых сроках и меняющихся требованиях?',
          'Опишите сложную проблему, которую вы решили с измеримым результатом.',
          `Почему вы хотите присоединиться именно к ${job.company}?`,
        ]
      : uiLang === 'az'
      ? [
          `${job.company} şirkətində ${job.title} vəzifəsinə ən uyğun layihənizdən danışın.`,
          'Dar vaxt və dəyişən tələblər zamanı prioritetləri necə müəyyən edirsiniz?',
          'Ölçülə bilən nəticə əldə etdiyiniz mürəkkəb bir problemi təsvir edin.',
          `Niyə məhz ${job.company} komandasına qoşulmaq istəyirsiniz?`,
        ]
      : [
          `Walk me through a project most relevant to ${job.title} at ${job.company}.`,
          'How do you prioritize when deadlines shift and multiple stakeholders compete?',
          'Tell me about a tough problem you solved with a measurable outcome.',
          `Why ${job.company}, and what drew you to this specific role?`,
        ];

  const questions = (
    intel?.likelyQuestions && intel.likelyQuestions.length > 0
      ? intel.likelyQuestions
      : fallbackQuestions
  ).slice(0, 5);

  const starMatches: StarStoryMatch[] = questions.map((question, idx) => {
    const exp = exps.length > 0 ? exps[idx % exps.length] : null;
    const highlight = exp?.highlights?.[0] || '';
    const anchor = exp
      ? `${exp.role} — ${exp.company}${exp.startDate ? ` (${exp.startDate}–${exp.endDate || 'Present'})` : ''}`
      : profile?.targetRole || (skills.length > 0 ? skills.slice(0, 3).join(', ') : job.title);

    if (uiLang === 'ru') {
      return {
        question,
        experienceAnchor: anchor,
        situationTask: highlight
          ? `Контекст из опыта: ${highlight}`
          : `Опишите масштаб задачи, роль команды и целевую метрику (${skills.slice(0, 2).join(', ') || job.title}).`,
        actionTip: `Сфокусируйтесь на 2–3 ваших личных действиях, решениях и компромиссах.`,
        resultTip: `Завершите конкретной цифрой (рост, экономия времени/бюджета, SLA) и выводом для ${job.company}.`,
      };
    }

    if (uiLang === 'az') {
      return {
        question,
        experienceAnchor: anchor,
        situationTask: highlight
          ? `Təcrübədən istinad: ${highlight}`
          : `Problemin miqyasını, komanda rolunuzu və hədəf göstəricini qeyd edin (${skills.slice(0, 2).join(', ') || job.title}).`,
        actionTip: `Şəxsən atdığınız 2–3 konkret addımı və qəbul etdiyiniz qərarları vurğulayın.`,
        resultTip: `Rəqəmlərlə ölçülən nəticə (artım, qənaət, sürət) və ${job.company} üçün dəyər ilə bitirin.`,
      };
    }

    return {
      question,
      experienceAnchor: anchor,
      situationTask: highlight
        ? `Anchor from profile: ${highlight}`
        : `Set the context, team scope, and target KPI (${skills.slice(0, 2).join(', ') || job.title}).`,
      actionTip: 'Highlight 2–3 concrete decisions and actions you personally owned.',
      resultTip: `Close with a quantified outcome and connect it to ${job.company}'s priorities.`,
    };
  });

  const sections: string[] = [
    `# ${job.company} — ${job.title}`,
    uiLang === 'ru'
      ? `Шпаргалка к интервью (${new Date().toISOString().slice(0, 10)})`
      : uiLang === 'az'
      ? `Müsahibə hazırlıq vərəqi (${new Date().toISOString().slice(0, 10)})`
      : `Interview Prep Cheat Sheet (${new Date().toISOString().slice(0, 10)})`,
    '',
  ];

  if (intel?.companyOverview) {
    sections.push(
      uiLang === 'ru' ? '## О компании' : uiLang === 'az' ? '## Şirkət haqqında' : '## Company Overview',
      intel.companyOverview,
      ''
    );
  }
  if (intel?.cultureAndWorkStyle) {
    sections.push(
      uiLang === 'ru' ? '## Культура и стиль работы' : uiLang === 'az' ? '## Mədəniyyət və iş stili' : '## Culture & Work Style',
      intel.cultureAndWorkStyle,
      ''
    );
  }
  if (intel?.watchoutsAndRedFlags?.length) {
    sections.push(
      uiLang === 'ru' ? '## На что обратить внимание' : uiLang === 'az' ? '## Diqqət edilməli məqamlar' : '## Watchouts',
      ...intel.watchoutsAndRedFlags.map((w) => `- ${w}`),
      ''
    );
  }

  sections.push(
    uiLang === 'ru' ? '## STAR-истории под вопросы' : uiLang === 'az' ? '## Suallara uyğun STAR hekayələri' : '## STAR Story Prompts'
  );
  for (const m of starMatches) {
    sections.push(
      `### ${m.question}`,
      `- **Anchor:** ${m.experienceAnchor}`,
      `- **S/T:** ${m.situationTask}`,
      `- **A:** ${m.actionTip}`,
      `- **R:** ${m.resultTip}`,
      ''
    );
  }

  const askList = intel?.smartQuestionsToAsk?.length
    ? intel.smartQuestionsToAsk
    : uiLang === 'ru'
    ? [
        'Как будет выглядеть успех в этой роли через первые 90 дней?',
        'Какие ключевые вызовы сейчас стоят перед командой?',
      ]
    : uiLang === 'az'
    ? [
        'İlk 90 gündə bu vəzifədə uğur necə ölçüləcək?',
        'Hazırda komandanın qarşısında duran əsas prioritetlər nələrdir?',
      ]
    : [
        'What does success look like in this role over the first 90 days?',
        'What are the biggest priorities or bottlenecks the team is tackling right now?',
      ];

  sections.push(
    uiLang === 'ru' ? '## Сильные вопросы интервьюеру' : uiLang === 'az' ? '## Müsahibəçiyə güclü suallar' : '## Smart Questions to Ask',
    ...askList.map((q) => `- ${q}`),
    ''
  );

  return {
    title: `${job.company} — ${job.title}`,
    markdown: sections.join('\n'),
    starMatches,
  };
}
