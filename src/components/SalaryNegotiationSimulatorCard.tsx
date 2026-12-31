import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  Copy,
  Download,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Scale,
  Send,
  TrendingUp,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  JobListing,
  NegotiationScenario,
  NegotiationStance,
  SalaryNegotiationFeedback,
  SalaryNegotiationTurn,
  SavedJobActivityEntry,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import {
  parseSalaryRangeFromListing,
  type SalaryCurrency,
} from './SalaryRangeFilterSlider.tsx';

interface SalaryNegotiationSimulatorCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
  defaultRole: string;
  defaultLanguage: DocLanguage;
  prefillJobId?: string;
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
}

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function buildOpeningPrompt(params: {
  scenario: NegotiationScenario;
  language: DocLanguage;
  initialOffer: number;
  targetSalary: number;
  currency: SalaryCurrency;
  role: string;
}): string {
  const { scenario, language, initialOffer, targetSalary, currency, role } = params;
  const offerStr = `${initialOffer.toLocaleString()} ${currency}`;
  const targetStr = `${targetSalary.toLocaleString()} ${currency}`;
  const cleanRole = role.trim() || 'this role';

  if (language === 'az') {
    switch (scenario) {
      case 'budget_cap':
        return `${cleanRole} vəzifəsi üzrə sizi komandada görməkdən məmnun olarıq. Hazırkı büdcə çərçivəmiz ${offerStr} təşkil edir. ${targetStr} gözləntiniz hazırkı təsdiqlənmiş limitimizdən yüksəkdir — bu məbləğə yaxınlaşmağımız üçün sizi niyə bu aralıqdan yuxarı qiymətləndirməliyik?`;
      case 'competing_data':
        return `Daxili maaş cədvəlimiz və Bakı üzrə bazar məlumatlarımıza görə bu rol üçün orta təklif ${offerStr} ətrafındadır. ${targetStr} tələbiniz bazardan bir qədər yuxarı görünür — bunu necə əsaslandırırsınız?`;
      case 'experience_gap':
        return `Təcrübənizi bəyənirik, lakin rəhbərlik bu vəzifədə başlanğıc olaraq ${offerStr} təklif etməyi düşünür. ${targetStr} əvəzinə ilk 6–12 ayda nəticə göstərib sonradan baxmağa necə baxırsınız?`;
      case 'benefits_tradeoff':
        return `Əsas maaş hissəsini ${offerStr} səviyyəsindən yuxarı qaldırmaq çətindir, lakin performans bonusu və hibrid iş rejimi təklif edə bilərik. Bu paket ${targetStr} gözləntinizi qarşılayırmı?`;
    }
  }

  if (language === 'ru') {
    switch (scenario) {
      case 'budget_cap':
        return `Мы рады сделать вам предложение на позицию «${cleanRole}». Утверждённый бюджет этой роли — ${offerStr}. Ваше ожидание ${targetStr} выше текущего лимита. Почему нам стоит согласовать исключение?`;
      case 'competing_data':
        return `По нашим внутренним вилкам и данным рынка, средняя компенсация для такой роли держится около ${offerStr}. Запрос ${targetStr} кажется завышенным — на какие ориентиры вы опираетесь?`;
      case 'experience_gap':
        return `Вы нам очень подходите, но руководитель готов стартовать с ${offerStr}, а к ${targetStr} вернуться после пересмотра через 6–12 месяцев. Устроит ли вас такой вариант?`;
      case 'benefits_tradeoff':
        return `Базовый оклад выше ${offerStr} сейчас сложно согласовать, но мы можем компенсировать разницу до ${targetStr} квартальным бонусом и гибким графиком. Как вы оцениваете такой пакет?`;
    }
  }

  switch (scenario) {
    case 'budget_cap':
      return `We are excited to extend an offer for ${cleanRole} at ${offerStr}. Your target of ${targetStr} sits above our approved budget ceiling—what makes this exception the right investment for our team?`;
    case 'competing_data':
      return `Our internal bands and market benchmarks place this role closer to ${offerStr}. How are you arriving at your target of ${targetStr}?`;
    case 'experience_gap':
      return `We really like your profile, though the hiring manager prefers starting at ${offerStr} with a compensation review toward ${targetStr} after 6 to 12 months. How does that sound to you?`;
    case 'benefits_tradeoff':
      return `It is difficult to stretch base salary beyond ${offerStr}, though we can add performance bonus upside and hybrid flexibility instead of ${targetStr} in base. Would that bridge the gap?`;
  }
}

const QUICK_STEMS: Record<DocLanguage, string[]> = {
  az: [
    'Təklifə görə təşəkkür edirəm. Rolun yaratdığı biznes təsirini nəzərə alaraq...',
    'Mənim əsas fokusum uzunmüddətli dəyərdir; bazar məlumatlarına əsasən...',
    'Əsas maaş limiti dəyişməzsə, konkret KPI-lara bağlı bonus və ya 6 aylıq yenidən baxışı müzakirə edə bilərikmi?',
  ],
  ru: [
    'Спасибо за предложение. С учётом масштаба задач и ожидаемого бизнес-эффекта...',
    'Я настроен(а) на долгосрочную работу; по моим ориентирам рынка эта роль...',
    'Если базовый оклад ограничен, можем ли мы закрепить измеримые KPI и пересмотр через 6 месяцев?',
  ],
  en: [
    'Thank you for the offer. Given the scope and measurable impact I can bring in the first 90 days...',
    'I am genuinely excited to join; based on market benchmarks for this scope...',
    'If base salary is tightly capped, could we explore a performance-based milestone or a 6-month review tied to clear KPIs?',
  ],
};

function getStanceClass(stance: NegotiationStance): string {
  switch (stance) {
    case 'agreed':
    case 'moving_closer':
      return 'text-teal-700 dark:text-teal-300';
    case 'warming_up':
      return 'text-sky-700 dark:text-sky-300';
    case 'pushing_back':
      return 'text-amber-700 dark:text-amber-300';
    case 'holding_firm':
    default:
      return 'text-slate-700 dark:text-slate-300';
  }
}

export const SalaryNegotiationSimulatorCard: React.FC<
  SalaryNegotiationSimulatorCardProps
> = ({
  uiLang,
  profile,
  savedJobs,
  defaultRole,
  defaultLanguage,
  prefillJobId,
  onAddSavedJobActivity,
}) => {
  const copy = UI_COPY[uiLang].interview.negotiation;

  const initialCurrency: SalaryCurrency = /usd|\$/i.test(
    profile.salaryExpectation || ''
  )
    ? 'USD'
    : 'AZN';

  const parsedTarget = useMemo(
    () =>
      parseSalaryRangeFromListing(profile.salaryExpectation, initialCurrency),
    [profile.salaryExpectation, initialCurrency]
  );

  const defaultTargetVal = parsedTarget
    ? Math.round((parsedTarget.min + parsedTarget.max) / 2)
    : initialCurrency === 'USD'
    ? 2500
    : 3500;

  const defaultInitialOfferVal = Math.max(
    500,
    Math.round((defaultTargetVal * 0.8) / 50) * 50
  );

  const [selectedJobId, setSelectedJobId] = useState('');
  const [role, setRole] = useState(defaultRole || profile.targetRole || '');
  const [company, setCompany] = useState('');
  const [currency, setCurrency] = useState<SalaryCurrency>(initialCurrency);
  const [language, setLanguage] = useState<DocLanguage>(
    defaultLanguage || uiLang
  );
  const [scenario, setScenario] = useState<NegotiationScenario>('budget_cap');
  const [initialOffer, setInitialOffer] = useState<number>(defaultInitialOfferVal);
  const [targetSalary, setTargetSalary] = useState<number>(defaultTargetVal);
  const [walkAwaySalary, setWalkAwaySalary] = useState<number>(
    Math.max(0, Math.round((defaultTargetVal * 0.88) / 50) * 50)
  );
  const [currentRecruiterOffer, setCurrentRecruiterOffer] = useState<number>(
    defaultInitialOfferVal
  );

  const [currentPrompt, setCurrentPrompt] = useState<string>(() =>
    buildOpeningPrompt({
      scenario: 'budget_cap',
      language: defaultLanguage || uiLang,
      initialOffer: defaultInitialOfferVal,
      targetSalary: defaultTargetVal,
      currency: initialCurrency,
      role: defaultRole || profile.targetRole || '',
    })
  );

  const [userReply, setUserReply] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turns, setTurns] = useState<SalaryNegotiationTurn[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [logJobUrl, setLogJobUrl] = useState<string>('');
  const [loggedStamp, setLoggedStamp] = useState<string | null>(null);
  const [summaryCopied, setSummaryCopied] = useState(false);

  useEffect(() => {
    const matched = savedJobs.find((j) => j.id === selectedJobId);
    if (matched) {
      setLogJobUrl(matched.sourceUrl);
    } else if (!logJobUrl && savedJobs[0]?.sourceUrl) {
      setLogJobUrl(savedJobs[0].sourceUrl);
    }
  }, [selectedJobId, savedJobs, logJobUrl]);

  const buildNegotiationSummaryMd = () => {
    const delta = currentRecruiterOffer - initialOffer;
    const deltaSign = delta >= 0 ? '+' : '';
    const dateKey = new Date().toISOString().slice(0, 10);
    const title =
      uiLang === 'az'
        ? 'Maaş Danışıqları Xülasəsi'
        : uiLang === 'ru'
        ? 'Итоги симуляции переговоров о зарплате'
        : 'Salary Negotiation Summary';
    const lines = [
      `# ${title}`,
      '',
      `- **Date**: ${dateKey}`,
      role.trim() ? `- **Role**: ${role.trim()}` : '',
      company.trim() ? `- **Company**: ${company.trim()}` : '',
      `- **Initial offer**: ${initialOffer.toLocaleString()} ${currency}`,
      `- **Final / Current offer**: ${currentRecruiterOffer.toLocaleString()} ${currency} (${deltaSign}${delta.toLocaleString()} ${currency})`,
      `- **Target salary**: ${targetSalary.toLocaleString()} ${currency}`,
      `- **Walk-away floor**: ${walkAwaySalary.toLocaleString()} ${currency}`,
      `- **Rounds completed**: ${turns.length}`,
      '',
      '## Rounds',
      ...turns
        .slice()
        .reverse()
        .map(
          (t, i) =>
            `\n### Round ${i + 1}\n- **Tactic**: ${t.feedback.tacticDetected}\n- **Offer move**: ${t.feedback.offerMovement >= 0 ? '+' : ''}${t.feedback.offerMovement.toLocaleString()} ${currency}\n- **Reply**: ${t.userReply}\n- **Recruiter**: ${t.feedback.recruiterResponse || ''}`
        ),
    ].filter(Boolean);
    return lines.join('\n') + '\n';
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildNegotiationSummaryMd());
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadSummaryMd = () => {
    const md = buildNegotiationSummaryMd();
    const safeRole = (role.trim() || 'negotiation')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .slice(0, 32);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary_negotiation_${safeRole}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLogNegotiationToTimeline = () => {
    if (!onAddSavedJobActivity || !logJobUrl) return;
    const target = savedJobs.find((j) => j.sourceUrl === logJobUrl);
    if (!target) return;
    const delta = currentRecruiterOffer - initialOffer;
    const deltaStr = `${delta >= 0 ? '+' : ''}${delta.toLocaleString()} ${currency}`;
    const summary =
      uiLang === 'az'
        ? `Maaş danışıqları: ${initialOffer.toLocaleString()} → ${currentRecruiterOffer.toLocaleString()} ${currency} (${deltaStr})`
        : uiLang === 'ru'
        ? `Переговоры по офферу: ${initialOffer.toLocaleString()} → ${currentRecruiterOffer.toLocaleString()} ${currency} (${deltaStr})`
        : `Negotiation sim: ${initialOffer.toLocaleString()} → ${currentRecruiterOffer.toLocaleString()} ${currency} (${deltaStr})`;
    const detail = `${uiLang === 'ru' ? 'Цель' : uiLang === 'az' ? 'Hədəf' : 'Target'}: ${targetSalary.toLocaleString()} ${currency} · ${turns.length} ${uiLang === 'ru' ? 'раунд.' : uiLang === 'az' ? 'raund' : 'rounds'}`;
    onAddSavedJobActivity(target.sourceUrl, {
      kind: 'action',
      summary,
      detail,
    });
    const stamp = `${target.sourceUrl}:${currentRecruiterOffer}:${turns.length}`;
    setLoggedStamp(stamp);
    setTimeout(() => setLoggedStamp((curr) => (curr === stamp ? null : curr)), 3000);
  };

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (defaultRole && !role) {
      setRole(defaultRole);
    }
  }, [defaultRole, role]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const refreshOpeningIfFresh = (overrides?: {
    scenario?: NegotiationScenario;
    language?: DocLanguage;
    initialOffer?: number;
    targetSalary?: number;
    currency?: SalaryCurrency;
    role?: string;
  }) => {
    if (turns.length > 0) return;
    const nextOffer = overrides?.initialOffer ?? initialOffer;
    const nextTarget = overrides?.targetSalary ?? targetSalary;
    setCurrentRecruiterOffer(nextOffer);
    setCurrentPrompt(
      buildOpeningPrompt({
        scenario: overrides?.scenario ?? scenario,
        language: overrides?.language ?? language,
        initialOffer: nextOffer,
        targetSalary: nextTarget,
        currency: overrides?.currency ?? currency,
        role: overrides?.role ?? role,
      })
    );
  };

  const handleSelectSavedJob = (jobId: string) => {
    setSelectedJobId(jobId);
    const job = savedJobs.find((j) => j.id === jobId);
    if (!job) return;
    const nextRole = job.title || role;
    setRole(nextRole);
    setCompany(job.company || '');
    const parsedJob = parseSalaryRangeFromListing(job.salary, currency);
    let nextInitial = initialOffer;
    let nextTarget = targetSalary;
    if (parsedJob) {
      nextInitial = parsedJob.min;
      nextTarget =
        parsedJob.max > parsedJob.min
          ? parsedJob.max
          : Math.round((parsedJob.min * 1.2) / 50) * 50;
      setInitialOffer(nextInitial);
      setTargetSalary(nextTarget);
      setWalkAwaySalary(Math.round(((nextInitial + nextTarget) / 2) / 50) * 50);
    }
    setTurns([]);
    setError('');
    setCurrentRecruiterOffer(nextInitial);
    setCurrentPrompt(
      buildOpeningPrompt({
        scenario,
        language,
        initialOffer: nextInitial,
        targetSalary: nextTarget,
        currency,
        role: nextRole,
      })
    );
  };

  const lastPrefillJobIdRef = useRef<string>('');
  useEffect(() => {
    if (!prefillJobId) return;
    if (lastPrefillJobIdRef.current === prefillJobId) return;
    const match = savedJobs.find((j) => j.id === prefillJobId);
    if (!match) return;
    lastPrefillJobIdRef.current = prefillJobId;
    handleSelectSavedJob(prefillJobId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillJobId, savedJobs]);

  const handleReset = () => {
    setTurns([]);
    setUserReply('');
    setError('');
    setCurrentRecruiterOffer(initialOffer);
    setCurrentPrompt(
      buildOpeningPrompt({
        scenario,
        language,
        initialOffer,
        targetSalary,
        currency,
        role,
      })
    );
  };

  // Real-time client-side tactic signals while drafting reply
  const liveSignals = useMemo(() => {
    const trimmed = userReply.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const hasNumber = /\d{3,}/.test(trimmed.replace(/\s+/g, ''));
    const hasValueWords =
      /(impact|result|growth|revenue|metric|kpi|roi|deliver|lead|launch|market|benchmark|nəticə|dəyər|təsir|layihə|bazar|təcrübə|результат|ценност|эффект|проект|рынок|опыт|метрик|рост|%)/i.test(
        trimmed
      );
    const hasApologyCue =
      /(sorry|apologize|i guess|maybe i can accept|if it'?s too much|bağışlayın|üzr istəyirəm|olsa da olar|fərq etməz|извините|простите|ладно согласиться|если это много|не важно)/i.test(
        trimmed
      );
    return { words, hasNumber, hasValueWords, hasApologyCue };
  }, [userReply]);

  const sessionAverages = useMemo(() => {
    if (!turns.length) return null;
    const pSum = turns.reduce((acc, t) => acc + t.feedback.persuasivenessScore, 0);
    const cSum = turns.reduce((acc, t) => acc + t.feedback.composureScore, 0);
    return {
      rounds: turns.length,
      avgPersuasiveness: Math.round(pSum / turns.length),
      avgComposure: Math.round(cSum / turns.length),
    };
  }, [turns]);

  const validNumbers =
    Number.isFinite(initialOffer) &&
    initialOffer > 0 &&
    Number.isFinite(targetSalary) &&
    targetSalary > 0;

  // Gauge geometry math
  const gaugeMin = Math.min(
    initialOffer,
    walkAwaySalary > 0 ? walkAwaySalary : initialOffer,
    targetSalary
  );
  const gaugeMax = Math.max(initialOffer, currentRecruiterOffer, targetSalary);
  const gaugeSpan = Math.max(100, gaugeMax - gaugeMin);
  const toPct = (val: number) =>
    Math.min(100, Math.max(0, Math.round(((val - gaugeMin) / gaugeSpan) * 100)));

  const currentGap = Math.max(0, targetSalary - currentRecruiterOffer);
  const reachedTarget = validNumbers && currentRecruiterOffer >= targetSalary;

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang =
      language === 'az' ? 'az-AZ' : language === 'ru' ? 'ru-RU' : 'en-US';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const pieces: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const resItem = event.results[i];
        if (resItem?.[0]?.transcript) {
          pieces.push(resItem[0].transcript.trim());
        }
      }
      const dictated = pieces.join(' ').trim();
      if (dictated) {
        setUserReply((prev) =>
          prev.trim() ? `${prev.trim()} ${dictated}` : dictated
        );
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanReply = userReply.trim();
    const cleanPrompt = currentPrompt.trim();
    if (!cleanReply || !cleanPrompt || !validNumbers || loading) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    recordDailyActivity('interview');
    setLoading(true);
    setError('');

    try {
      const data = await apiJson<{
        evaluation?: SalaryNegotiationFeedback;
        error?: string;
      }>('/api/interview/salary-negotiation', {
        method: 'POST',
        uiLang,
        body: {
          role: role.trim() || undefined,
          company: company.trim() || undefined,
          currency,
          initialOffer,
          currentRecruiterOffer,
          targetSalary,
          walkAwaySalary: walkAwaySalary > 0 ? walkAwaySalary : undefined,
          scenario,
          language,
          currentPrompt: cleanPrompt,
          userReply: cleanReply,
          history: turns
            .slice(0, 5)
            .reverse()
            .map((t) => ({
              prompt: t.prompt,
              userReply: t.userReply,
              recruiterResponse: t.feedback.recruiterResponse,
            })),
          uiLang,
        },
      });

      if (!data.evaluation) {
        throw new Error(
          data.error || 'Failed to evaluate negotiation response'
        );
      }

      const ev = data.evaluation;
      const newTurn: SalaryNegotiationTurn = {
        id: `neg_${Date.now()}`,
        prompt: cleanPrompt,
        userReply: cleanReply,
        wordCount: liveSignals.words,
        offerBefore: currentRecruiterOffer,
        feedback: ev,
        timestamp: new Date().toISOString(),
      };

      setTurns((prev) => [newTurn, ...prev]);
      setCurrentRecruiterOffer(ev.updatedOffer);
      setUserReply('');
      if (ev.nextPrompt?.trim()) {
        setCurrentPrompt(ev.nextPrompt.trim());
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : UI_COPY[uiLang].apiErrors.genericError
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyScript = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="salary-negotiation-simulator-section"
      aria-labelledby="salary-negotiation-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      {/* Header & Session Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="salary-negotiation-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          {sessionAverages && (
            <>
              <span>
                {copy.turnsLabel}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sessionAverages.rounds}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {copy.avgPersuasivenessLabel}:{' '}
                <strong className="font-mono tabular-nums text-teal-800 dark:text-teal-300">
                  {sessionAverages.avgPersuasiveness}/100
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {copy.avgComposureLabel}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sessionAverages.avgComposure}/100
                </strong>
              </span>
            </>
          )}

          <button
            id="neg-reset-btn"
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetBtn}</span>
          </button>
        </div>
      </div>

      {/* Scenario & Context Setup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        {savedJobs.length > 0 && (
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="neg-saved-job-select"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.savedJobLabel}
            </label>
            <select
              id="neg-saved-job-select"
              value={selectedJobId}
              onChange={(e) => handleSelectSavedJob(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            >
              <option value="">{copy.savedJobPlaceholder}</option>
              {savedJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} — {job.company}
                  {job.salary ? ` (${job.salary})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={savedJobs.length > 0 ? 'lg:col-span-4' : 'lg:col-span-4'}>
          <label
            htmlFor="neg-role-input"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.roleLabel}
          </label>
          <input
            id="neg-role-input"
            type="text"
            value={role}
            onChange={(e) => {
              const next = e.target.value;
              setRole(next);
              refreshOpeningIfFresh({ role: next });
            }}
            placeholder={copy.rolePlaceholder}
            maxLength={200}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className={savedJobs.length > 0 ? 'lg:col-span-4' : 'lg:col-span-4'}>
          <label
            htmlFor="neg-company-input"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.companyLabel}
          </label>
          <input
            id="neg-company-input"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder={copy.companyPlaceholder}
            maxLength={200}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor="neg-scenario-select"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.scenarioLabel}
          </label>
          <select
            id="neg-scenario-select"
            value={scenario}
            onChange={(e) => {
              const next = e.target.value as NegotiationScenario;
              setScenario(next);
              refreshOpeningIfFresh({ scenario: next });
            }}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="budget_cap">{copy.scenarios.budget_cap}</option>
            <option value="competing_data">
              {copy.scenarios.competing_data}
            </option>
            <option value="experience_gap">
              {copy.scenarios.experience_gap}
            </option>
            <option value="benefits_tradeoff">
              {copy.scenarios.benefits_tradeoff}
            </option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="neg-currency-select"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.currencyLabel}
          </label>
          <select
            id="neg-currency-select"
            value={currency}
            onChange={(e) => {
              const next = e.target.value === 'USD' ? 'USD' : 'AZN';
              setCurrency(next);
              refreshOpeningIfFresh({ currency: next });
            }}
            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {copy.languageLabel}
          </span>
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
            {(['az', 'ru', 'en'] as DocLanguage[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setLanguage(opt);
                  refreshOpeningIfFresh({ language: opt });
                }}
                className={`flex-1 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  language === opt
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="neg-initial-offer"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.initialOfferLabel}
          </label>
          <input
            id="neg-initial-offer"
            type="number"
            min={1}
            step={50}
            value={initialOffer || ''}
            onChange={(e) => {
              const next = Math.max(0, Number(e.target.value) || 0);
              setInitialOffer(next);
              refreshOpeningIfFresh({ initialOffer: next });
            }}
            className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="neg-target-salary"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.targetSalaryLabel}
          </label>
          <input
            id="neg-target-salary"
            type="number"
            min={1}
            step={50}
            value={targetSalary || ''}
            onChange={(e) => {
              const next = Math.max(0, Number(e.target.value) || 0);
              setTargetSalary(next);
              refreshOpeningIfFresh({ targetSalary: next });
            }}
            className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="neg-walkaway-salary"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.walkAwayLabel}
          </label>
          <input
            id="neg-walkaway-salary"
            type="number"
            min={0}
            step={50}
            value={walkAwaySalary || ''}
            onChange={(e) =>
              setWalkAwaySalary(Math.max(0, Number(e.target.value) || 0))
            }
            className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>
      </div>

      {!validNumbers && (
        <p className="text-xs text-amber-800 dark:text-amber-300">
          {copy.invalidNumbersHint}
        </p>
      )}

      {/* Visual Offer-to-Target Anchor Gauge */}
      {validNumbers && (
        <div
          data-testid="negotiation-offer-gauge"
          className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>{copy.gaugeTitle}</span>
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                {copy.gaugeInitial}: {initialOffer.toLocaleString()} {currency}
              </span>
              <span className="font-semibold text-teal-800 dark:text-teal-300">
                {copy.gaugeCurrent}: {currentRecruiterOffer.toLocaleString()}{' '}
                {currency}
              </span>
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                {copy.gaugeTarget}: {targetSalary.toLocaleString()} {currency}
              </span>
              {currentGap > 0 && (
                <span className="text-slate-500 dark:text-slate-400">
                  {copy.gaugeGap}: {currentGap.toLocaleString()} {currency}
                </span>
              )}
            </div>
          </div>

          <div className="relative h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full">
            {/* Progress fill from Initial to Current */}
            <div
              className="absolute inset-y-0 left-0 bg-teal-700 dark:bg-teal-400 rounded-full transition-all duration-300"
              style={{
                left: `${Math.min(toPct(initialOffer), toPct(currentRecruiterOffer))}%`,
                width: `${Math.max(
                  2,
                  Math.abs(toPct(currentRecruiterOffer) - toPct(initialOffer))
                )}%`,
              }}
            />
            {/* Walk-away marker */}
            {walkAwaySalary > 0 && (
              <div
                title={`${copy.gaugeWalkAway}: ${walkAwaySalary.toLocaleString()} ${currency}`}
                className="absolute -top-1 h-4.5 w-0.5 bg-slate-500 dark:bg-slate-400"
                style={{ left: `${toPct(walkAwaySalary)}%` }}
              />
            )}
            {/* Target marker */}
            <div
              title={`${copy.gaugeTarget}: ${targetSalary.toLocaleString()} ${currency}`}
              className="absolute -top-1 h-4.5 w-0.5 bg-amber-700 dark:bg-amber-400"
              style={{ left: `${toPct(targetSalary)}%` }}
            />
          </div>

          {reachedTarget && (
            <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
              {copy.agreedBanner}
            </p>
          )}
        </div>
      )}

      {/* Active Recruiter Objection & Reply Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="p-4 rounded-md bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-teal-800 dark:text-teal-300">
              {copy.activePromptBadge}
            </span>
            <span className="font-mono tabular-nums">
              {copy.roundPrefix} {String(turns.length + 1).padStart(2, '0')}
            </span>
          </div>
          <p
            data-testid="negotiation-active-prompt"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug"
          >
            {currentPrompt}
          </p>
        </div>

        {/* Quick Reply Stems */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.quickStemsLabel}:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_STEMS[language].map((stem, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setUserReply((prev) =>
                    prev.trim() ? `${prev.trim()} ${stem}` : stem
                  )
                }
                className="text-left px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:border-teal-600 dark:hover:border-teal-500 transition-colors"
              >
                {stem}
              </button>
            ))}
          </div>
        </div>

        {/* Reply Textarea & Live Deterministic Signals */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="neg-reply-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {copy.replyLabel}
            </label>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {liveSignals.words} {copy.wordsLabel}
              </span>
              {liveSignals.words > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      liveSignals.hasNumber
                        ? 'text-teal-700 dark:text-teal-300 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {liveSignals.hasNumber
                      ? copy.signalAnchorYes
                      : copy.signalAnchorNo}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      liveSignals.hasValueWords
                        ? 'text-teal-700 dark:text-teal-300 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {liveSignals.hasValueWords
                      ? copy.signalValueYes
                      : copy.signalValueNo}
                  </span>
                  {liveSignals.hasApologyCue && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                        {copy.signalCautionApology}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <textarea
            id="neg-reply-input"
            rows={4}
            value={userReply}
            onChange={(e) => setUserReply(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={copy.replyPlaceholder}
            maxLength={8000}
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    isListening
                      ? 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                  <span>{isListening ? copy.micStopBtn : copy.micStartBtn}</span>
                </button>
              )}
            </div>

            <button
              id="neg-submit-btn"
              type="submit"
              disabled={loading || !userReply.trim() || !validNumbers}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{loading ? copy.evaluatingBtn : copy.submitBtn}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            className="px-3 py-1 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/60 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* Turn Transcript & Real-Time Coaching */}
      {turns.length === 0 && !loading && !error && (
        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          {copy.emptyTranscript}
        </p>
      )}

      {turns.length > 0 && (
        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div
            id="neg-outcome-sync-bar"
            data-testid="neg-outcome-sync-bar"
            className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 p-3 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              {onAddSavedJobActivity && savedJobs.length > 0 && (
                <>
                  <Briefcase className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <select
                    id="neg-log-job-select"
                    value={logJobUrl}
                    onChange={(e) => setLogJobUrl(e.target.value)}
                    className="min-w-0 flex-1 sm:max-w-xs px-2.5 py-1 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  >
                    {savedJobs.map((job) => (
                      <option key={job.sourceUrl} value={job.sourceUrl}>
                        {job.title} — {job.company}
                      </option>
                    ))}
                  </select>
                  <button
                    id="neg-log-timeline-btn"
                    type="button"
                    disabled={!logJobUrl}
                    onClick={handleLogNegotiationToTimeline}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
                  >
                    {loggedStamp ===
                    `${logJobUrl}:${currentRecruiterOffer}:${turns.length}` ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {uiLang === 'az'
                            ? 'Tarixçəyə yazıldı'
                            : uiLang === 'ru'
                            ? 'В таймлайне'
                            : 'Logged'}
                        </span>
                      </>
                    ) : (
                      <span>
                        {uiLang === 'az'
                          ? 'Nəticəni tarixçəyə yaz'
                          : uiLang === 'ru'
                          ? 'В таймлайн'
                          : 'Log Outcome'}
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                id="neg-copy-summary-btn"
                type="button"
                onClick={() => void handleCopySummary()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {summaryCopied ? (
                  <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {summaryCopied
                    ? uiLang === 'az'
                      ? 'Kopyalandı'
                      : uiLang === 'ru'
                      ? 'Скопировано'
                      : 'Copied'
                    : uiLang === 'az'
                    ? 'Xülasəni kopyala'
                    : uiLang === 'ru'
                    ? 'Копировать итоги'
                    : 'Copy Summary'}
                </span>
              </button>
              <button
                id="neg-download-md-btn"
                type="button"
                onClick={handleDownloadSummaryMd}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>
            </div>
          </div>

          {turns.map((turn, idx) => {
            const fb = turn.feedback;
            const roundNum = turns.length - idx;
            return (
              <article
                key={turn.id}
                data-testid="negotiation-turn-card"
                className="border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-4 bg-white dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                      {copy.roundPrefix} {String(roundNum).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {copy.tacticLabel}: {fb.tacticDetected}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span className={getStanceClass(fb.recruiterStance)}>
                      {copy.stances[fb.recruiterStance]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {copy.movementLabel}:{' '}
                      <strong
                        className={
                          fb.offerMovement > 0
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }
                      >
                        {fb.offerMovement > 0 ? '+' : ''}
                        {fb.offerMovement.toLocaleString()} {currency}
                      </strong>{' '}
                      → {fb.updatedOffer.toLocaleString()} {currency}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {turn.prompt}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50/70 dark:bg-slate-950/50 p-3 rounded border border-slate-100 dark:border-slate-800">
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">
                      {copy.yourReplyLabel}:{' '}
                    </strong>
                    {turn.userReply}
                  </p>
                </div>

                {/* Persuasiveness & Composure Score Bars */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.persuasivenessTitle}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                        {fb.persuasivenessScore}/100 ·{' '}
                        {copy.ratings[fb.persuasivenessRating]}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-teal-700 dark:bg-teal-400 rounded"
                        style={{ width: `${fb.persuasivenessScore}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.persuasivenessFeedback}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.composureTitle}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {fb.composureScore}/100 · {fb.toneLabel}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-slate-800 dark:bg-slate-200 rounded"
                        style={{ width: `${fb.composureScore}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.composureFeedback}
                    </p>
                  </div>
                </div>

                {/* Strengths & Improvements */}
                {(fb.strengths.length > 0 || fb.improvements.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                    {fb.strengths.length > 0 && (
                      <div>
                        <div className="font-semibold text-teal-800 dark:text-teal-300 mb-1">
                          {copy.strengthsLabel}
                        </div>
                        <ul className="list-disc list-inside space-y-1">
                          {fb.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {fb.improvements.length > 0 && (
                      <div>
                        <div className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
                          {copy.improvementsLabel}
                        </div>
                        <ul className="list-disc list-inside space-y-1">
                          {fb.improvements.map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Copyable Stronger Counter-Script */}
                {fb.strongerCounterScript && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.scriptLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyScript(
                            turn.id,
                            fb.strongerCounterScript
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline"
                      >
                        {copiedId === turn.id ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedId === turn.id ? copy.copiedBtn : copy.copyBtn}
                        </span>
                      </button>
                    </div>
                    <p className="p-3 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {fb.strongerCounterScript}
                    </p>
                  </div>
                )}

                {/* In-Character Recruiter Reply & Next Objection */}
                {(fb.recruiterResponse || fb.nextPrompt) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {copy.recruiterReplyLabel}
                    </div>
                    {fb.recruiterResponse && (
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {fb.recruiterResponse}
                      </p>
                    )}
                    {fb.nextPrompt && (
                      <p className="text-slate-900 dark:text-slate-100 font-medium pt-0.5">
                        <span className="text-teal-800 dark:text-teal-300 font-semibold">
                          {copy.nextPromptLabel}:{' '}
                        </span>
                        {fb.nextPrompt}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
