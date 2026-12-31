import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  Copy,
  Download,
  MessageSquareText,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import type {
  DocLanguage,
  InterviewSimulatorFeedback,
  InterviewSimulatorTurn,
  JobListing,
  SavedJobActivityEntry,
  SimulatorFocusArea,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { buildJobDerivedQuestions } from '../lib/jobInterviewQuestions.ts';
import {
  downloadVoiceCoachingMarkdown,
  downloadVoiceCoachingPrintableHtml,
} from '../lib/voiceCoachingReport.ts';
import { LiveVoiceInterviewPanel } from './LiveVoiceInterviewPanel.tsx';

interface InterviewSimulatorCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  defaultIndustry: string;
  defaultLanguage: DocLanguage;
  initialVoiceMode?: boolean;
  savedJobs?: JobListing[];
  prefillJobId?: string;
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
}

const COMMON_QUESTIONS: Record<
  DocLanguage,
  Record<SimulatorFocusArea, string[]>
> = {
  az: {
    common: [
      'Özünüz haqqında qısa danışın və niyə məhz bu vəzifəyə müraciət edirsiniz?',
      'Ən böyük peşəkar nailiyyətiniz və ölçülə bilən nəticəniz nə olub?',
      'İnkişaf etdirməyə çalışdığınız əsas zəif tərəfiniz nədir və üzərində necə işləyirsiniz?',
      'Niyə hazırkı və ya əvvəlki iş yerinizdən ayrılırsınız və növbəti rolda nə axtarırsınız?',
      'Növbəti 1–2 ildə bu vəzifədə hansı konkret nəticələri yaratmaq istəyirsiniz?',
    ],
    behavioral: [
      'Çətin son tarix altında yüksək keyfiyyətli nəticə verməli olduğunuz bir vəziyyəti danışın.',
      'İşdə buraxdığınız bir səhv və ondan sonra prosesi necə düzəltdiyiniz barədə misal gətirin.',
      'Qeyri-müəyyən tələblərlə üzləşdiyiniz bir layihəni necə irəli aparmısınız?',
    ],
    leadership: [
      'Həmkarınız və ya maraqlı tərəflə ciddi fikir ayrılığı yaşadığınız vəziyyəti necə həll etmisiniz?',
      'Birbaşa səlahiyyətiniz olmadan komandanı və ya rəhbərliyi qərarınıza necə razı salmısınız?',
      'Komanda üzvünə çətin, lakin konstruktiv rəy verdiyiniz bir nümunəni paylaşın.',
    ],
    technical: [
      'Bu vəzifədə ilk 90 gündə əsas prioritetlərinizi və uğur metriklərinizi necə qurardınız?',
      'Mürəkkəb bir problemi mərhələlərə bölüb həll etdiyiniz real iş keysi paylaşın.',
      'İki vacib tələb arasında resurs çatışmazlığı olduqda prioritetləşdirməni necə aparırsınız?',
    ],
  },
  ru: {
    common: [
      'Расскажите коротко о себе и почему вас заинтересовала именно эта должность?',
      'Каким своим профессиональным достижением и измеримым результатом вы гордитесь больше всего?',
      'Над какой слабой стороной или зоной роста вы сейчас работаете и как именно?',
      'Почему вы рассматриваете смену работы и что для вас важно в следующей команде?',
      'Каких результатов вы хотели бы добиться на этой позиции в первые 6–12 месяцев?',
    ],
    behavioral: [
      'Опишите ситуацию, когда вам пришлось уложиться в жёсткий дедлайн без потери качества.',
      'Расскажите о профессиональной ошибке, которую вы допустили, и как вы исправили ситуацию.',
      'Как вы действовали в проекте с высокой неопределённостью и меняющимися требованиями?',
    ],
    leadership: [
      'Расскажите о серьёзном разногласии с коллегой или заказчиком — как вы пришли к решению?',
      'Как вам удавалось убедить руководство или смежную команду поддержать вашу инициативу?',
      'Приведите пример, когда вам пришлось дать сложную обратную связь и сохранить рабочие отношения.',
    ],
    technical: [
      'Как бы вы выстроили приоритеты и ключевые метрики успеха в первые 90 дней на этой роли?',
      'Разберите реальный рабочий кейс: как вы разбили сложную задачу и нашли решение?',
      'Как вы расставляете приоритеты, когда критичных задач больше, чем доступных ресурсов?',
    ],
  },
  en: {
    common: [
      'Tell me about yourself and why you are excited about this role.',
      'What is your proudest professional accomplishment and its measurable impact?',
      'What is an area of growth you are actively working to improve right now?',
      'Why are you looking for a new opportunity at this stage in your career?',
      'What impact do you want to make in your first 6 to 12 months in this role?',
    ],
    behavioral: [
      'Describe a time you delivered high-quality work under an unexpectedly tight deadline.',
      'Tell me about a mistake you made at work and how you handled the aftermath.',
      'Share an example of navigating an ambiguous project where requirements shifted mid-way.',
    ],
    leadership: [
      'Tell me about a disagreement with a stakeholder or teammate and how you resolved it.',
      'Describe a time you had to influence a decision without formal authority.',
      'Share an example of giving difficult, constructive feedback that led to improvement.',
    ],
    technical: [
      'How would you structure your first 90 days and success metrics in this role?',
      'Walk me through a complex problem you solved recently from diagnosis to outcome.',
      'How do you prioritize competing high-impact initiatives with limited resources?',
    ],
  },
};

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

export const InterviewSimulatorCard: React.FC<
  InterviewSimulatorCardProps
> = ({
  uiLang,
  defaultRole,
  defaultIndustry,
  defaultLanguage,
  initialVoiceMode = false,
  savedJobs = [],
  prefillJobId,
  onAddSavedJobActivity,
}) => {
  const copy = UI_COPY[uiLang].interview.simulator;

  const findJobKey = (jobs: JobListing[], idOrUrl?: string): string => {
    if (!idOrUrl) return '';
    const match = jobs.find(
      (j) => j.id === idOrUrl || j.sourceUrl === idOrUrl
    );
    return match ? match.id || match.sourceUrl : '';
  };

  const [selectedJobKey, setSelectedJobKey] = useState<string>(() =>
    findJobKey(savedJobs, prefillJobId)
  );
  const selectedJob = useMemo(
    () =>
      savedJobs.find(
        (j) => (j.id || j.sourceUrl) === selectedJobKey
      ) || null,
    [savedJobs, selectedJobKey]
  );

  const [role, setRole] = useState(
    () =>
      selectedJob
        ? `${selectedJob.title} — ${selectedJob.company}`.slice(0, 200)
        : defaultRole || ''
  );
  const [focusArea, setFocusArea] = useState<SimulatorFocusArea>('common');
  const [language, setLanguage] = useState<DocLanguage>(defaultLanguage || uiLang);
  const [mode, setMode] = useState<'text' | 'voice'>(initialVoiceMode ? 'voice' : 'text');

  const jobDerivedQuestions = useMemo(
    () => buildJobDerivedQuestions(selectedJob, language),
    [selectedJob, language]
  );

  const availableQuestions = useMemo(
    () => COMMON_QUESTIONS[language][focusArea],
    [language, focusArea]
  );

  const allSelectQuestions = useMemo(
    () => [
      ...jobDerivedQuestions.map((q) => q.question),
      ...availableQuestions,
    ],
    [jobDerivedQuestions, availableQuestions]
  );

  const [currentQuestion, setCurrentQuestion] = useState<string>(() => {
    if (selectedJob) {
      const derived = buildJobDerivedQuestions(selectedJob, defaultLanguage || uiLang);
      if (derived[0]?.question) return derived[0].question;
    }
    return COMMON_QUESTIONS[defaultLanguage || uiLang].common[0];
  });
  const [userAnswer, setUserAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turns, setTurns] = useState<InterviewSimulatorTurn[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [logTargetJobUrl, setLogTargetJobUrl] = useState<string>(
    () => selectedJob?.sourceUrl || savedJobs[0]?.sourceUrl || ''
  );
  const [loggedKey, setLoggedKey] = useState<string | null>(null);

  useEffect(() => {
    if (selectedJob?.sourceUrl) {
      setLogTargetJobUrl(selectedJob.sourceUrl);
    } else if (!logTargetJobUrl && savedJobs[0]?.sourceUrl) {
      setLogTargetJobUrl(savedJobs[0].sourceUrl);
    }
  }, [selectedJob?.sourceUrl, savedJobs, logTargetJobUrl]);

  const handleLogSessionToTimeline = () => {
    if (!onAddSavedJobActivity || !sessionAverages || !logTargetJobUrl) return;
    const target = savedJobs.find((j) => j.sourceUrl === logTargetJobUrl);
    if (!target) return;
    const summary =
      uiLang === 'az'
        ? `Sınaq müsahibə nəticəsi: Aydınlıq ${sessionAverages.avgClarity}/100 · Ton ${sessionAverages.avgTone}/100 (${sessionAverages.count} cavab)`
        : uiLang === 'ru'
        ? `Результат мок-интервью: Ясность ${sessionAverages.avgClarity}/100 · Тон ${sessionAverages.avgTone}/100 (${sessionAverages.count} отв.)`
        : `Mock interview score: Clarity ${sessionAverages.avgClarity}/100 · Tone ${sessionAverages.avgTone}/100 (${sessionAverages.count} turns)`;
    const detailParts = [
      role.trim() ? `${uiLang === 'ru' ? 'Роль' : uiLang === 'az' ? 'Vəzifə' : 'Role'}: ${role.trim()}` : '',
      focusArea ? `${uiLang === 'ru' ? 'Фокус' : uiLang === 'az' ? 'Fokus' : 'Focus'}: ${copy.focusAreas[focusArea]}` : '',
    ].filter(Boolean);

    onAddSavedJobActivity(target.sourceUrl, {
      kind: 'action',
      summary,
      detail: detailParts.join(' · ') || undefined,
    });
    const stamp = `${target.sourceUrl}:${sessionAverages.count}:${sessionAverages.avgClarity}:${sessionAverages.avgTone}`;
    setLoggedKey(stamp);
    setTimeout(() => {
      setLoggedKey((curr) => (curr === stamp ? null : curr));
    }, 3000);
  };

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (initialVoiceMode) {
      setMode('voice');
    }
  }, [initialVoiceMode]);

  useEffect(() => {
    if (!prefillJobId) return;
    const key = findJobKey(savedJobs, prefillJobId);
    if (key) {
      setSelectedJobKey(key);
      const match = savedJobs.find((j) => (j.id || j.sourceUrl) === key);
      if (match) {
        setRole(`${match.title} — ${match.company}`.slice(0, 200));
        const derived = buildJobDerivedQuestions(match, language);
        if (derived[0]?.question) {
          setCurrentQuestion(derived[0].question);
        }
      }
    }
  }, [prefillJobId, savedJobs]);

  useEffect(() => {
    if (defaultRole && !role && !selectedJob) {
      setRole(defaultRole);
    }
  }, [defaultRole, role, selectedJob]);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  // Client-side instant speech pacing calculation
  const liveMetrics = useMemo(() => {
    const trimmed = userAnswer.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const estimatedSeconds = words > 0 ? Math.max(1, Math.round((words / 130) * 60)) : 0;
    const pacingState: 'empty' | 'brief' | 'optimal' | 'long' =
      words === 0
        ? 'empty'
        : estimatedSeconds < 30
        ? 'brief'
        : estimatedSeconds <= 120
        ? 'optimal'
        : 'long';
    return { words, estimatedSeconds, pacingState };
  }, [userAnswer]);

  // Real session averages computed strictly from evaluated turns
  const sessionAverages = useMemo(() => {
    if (turns.length === 0) return null;
    const claritySum = turns.reduce((acc, t) => acc + t.feedback.clarityScore, 0);
    const toneSum = turns.reduce((acc, t) => acc + t.feedback.toneScore, 0);
    return {
      avgClarity: Math.round(claritySum / turns.length),
      avgTone: Math.round(toneSum / turns.length),
      count: turns.length,
    };
  }, [turns]);

  const handleFocusOrLangChange = (
    nextFocus: SimulatorFocusArea,
    nextLang: DocLanguage
  ) => {
    setFocusArea(nextFocus);
    setLanguage(nextLang);
    if (turns.length === 0) {
      if (selectedJob) {
        const derived = buildJobDerivedQuestions(selectedJob, nextLang);
        if (derived[0]?.question) {
          setCurrentQuestion(derived[0].question);
          return;
        }
      }
      const nextList = COMMON_QUESTIONS[nextLang][nextFocus];
      if (nextList.length > 0) {
        setCurrentQuestion(nextList[0]);
      }
    }
  };

  const handleSavedJobChange = (nextKey: string) => {
    setSelectedJobKey(nextKey);
    const job = savedJobs.find((j) => (j.id || j.sourceUrl) === nextKey) || null;
    if (!job) {
      setRole(defaultRole || '');
      if (turns.length === 0) {
        setCurrentQuestion(availableQuestions[0]);
      }
      return;
    }
    setRole(`${job.title} — ${job.company}`.slice(0, 200));
    const derived = buildJobDerivedQuestions(job, language);
    if (derived[0]?.question) {
      setCurrentQuestion(derived[0].question);
    }
  };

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
        setUserAnswer((prev) => (prev.trim() ? `${prev.trim()} ${dictated}` : dictated));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const evaluateAnswer = async (cleanAnswer: string, elapsedSec?: number) => {
    const cleanQuestion = currentQuestion.trim();
    if (!cleanAnswer || !cleanQuestion || loading) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    const words = cleanAnswer.split(/\s+/).filter(Boolean).length;
    const estSeconds =
      typeof elapsedSec === 'number' && elapsedSec > 0
        ? elapsedSec
        : Math.max(1, Math.round((words / 130) * 60));

    recordDailyActivity('interview');
    setLoading(true);
    setError('');

    try {
      const data = await apiJson<{
        evaluation?: InterviewSimulatorFeedback;
        error?: string;
      }>('/api/interview/simulator', {
        method: 'POST',
        uiLang,
        body: {
          role: role.trim() || undefined,
          industry: defaultIndustry.trim() || undefined,
          focusArea,
          language,
          currentQuestion: cleanQuestion,
          userAnswer: cleanAnswer,
          history: turns.slice(-5).map((t) => ({
            question: t.question,
            answer: t.answer,
          })),
          uiLang,
        },
      });

      if (!data.evaluation) {
        throw new Error(data.error || 'Failed to evaluate simulator answer');
      }

      const newTurn: InterviewSimulatorTurn = {
        id: `sim_${Date.now()}`,
        question: cleanQuestion,
        answer: cleanAnswer,
        wordCount: words,
        estimatedSeconds: estSeconds,
        feedback: data.evaluation,
        timestamp: new Date().toISOString(),
      };

      setTurns((prev) => [newTurn, ...prev]);
      setUserAnswer('');
      if (data.evaluation.nextQuestion?.trim()) {
        setCurrentQuestion(data.evaluation.nextQuestion.trim());
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to evaluate response'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await evaluateAnswer(userAnswer.trim());
  };

  const handleReset = () => {
    setTurns([]);
    setUserAnswer('');
    setError('');
    setCurrentQuestion(
      jobDerivedQuestions[0]?.question || availableQuestions[0]
    );
  };

  const handleCopyPolished = async (id: string, text: string) => {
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
      id="interview-simulator-section"
      aria-labelledby="interview-simulator-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      {/* Header & Session Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <MessageSquareText className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="interview-simulator-heading"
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
                {copy.turnsCompletedLabel}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sessionAverages.count}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {copy.avgClarityLabel}:{' '}
                <strong className="font-mono tabular-nums text-teal-800 dark:text-teal-300">
                  {sessionAverages.avgClarity}/100
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {copy.avgToneLabel}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sessionAverages.avgTone}/100
                </strong>
              </span>
            </>
          )}

          <div
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
            role="group"
            aria-label="Simulator mode"
          >
            <button
              id="sim-mode-text-btn"
              type="button"
              onClick={() => setMode('text')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                mode === 'text'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {uiLang === 'az' ? 'Mətn' : uiLang === 'ru' ? 'Текст' : 'Text'}
            </button>
            <button
              id="sim-mode-voice-btn"
              type="button"
              onClick={() => setMode('voice')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                mode === 'voice'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>
                {uiLang === 'az'
                  ? 'Canlı Səs'
                  : uiLang === 'ru'
                  ? 'Голос Live'
                  : 'Live Voice'}
              </span>
            </button>
          </div>

          {turns.length > 0 && (
            <>
              <button
                id="sim-download-md-btn"
                type="button"
                onClick={() => downloadVoiceCoachingMarkdown(turns, role, uiLang)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{uiLang === 'ru' ? 'Отчёт .md' : uiLang === 'az' ? 'Hesabat .md' : 'Report .md'}</span>
              </button>
              <button
                id="sim-download-html-btn"
                type="button"
                onClick={() => downloadVoiceCoachingPrintableHtml(turns, role, uiLang)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{uiLang === 'ru' ? 'Печать PDF' : uiLang === 'az' ? 'Çap PDF' : 'Print HTML'}</span>
              </button>
            </>
          )}

          <button
            id="sim-reset-btn"
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetBtn}</span>
          </button>
        </div>
      </div>

      {/* Saved Job Question Extractor */}
      {savedJobs.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Briefcase className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <label
              htmlFor="sim-saved-job-select"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
            >
              {uiLang === 'az'
                ? 'Saxlanmış vakansiyaya uyğunlaşdır:'
                : uiLang === 'ru'
                ? 'Вопросы по сохранённой вакансии:'
                : 'Extract Qs from Saved Job:'}
            </label>
            <select
              id="sim-saved-job-select"
              value={selectedJobKey}
              onChange={(e) => handleSavedJobChange(e.target.value)}
              className="min-w-0 flex-1 md:max-w-xs px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            >
              <option value="">
                {uiLang === 'az'
                  ? 'Ümumi suallar (vakansiya seçilməyib)'
                  : uiLang === 'ru'
                  ? 'Общие вопросы (без привязки к вакансии)'
                  : 'General questions (no job selected)'}
              </option>
              {savedJobs.map((job) => {
                const key = job.id || job.sourceUrl;
                return (
                  <option key={key} value={key}>
                    {job.title} — {job.company}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedJob && (
            <div
              data-testid="sim-job-derived-summary"
              className="text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums"
            >
              {uiLang === 'az'
                ? `${(selectedJob.missingGaps || []).length} boşluq · ${(selectedJob.requirements || []).length} tələb → ${jobDerivedQuestions.length} sual`
                : uiLang === 'ru'
                ? `${(selectedJob.missingGaps || []).length} пробел(ов) · ${(selectedJob.requirements || []).length} требов. → ${jobDerivedQuestions.length} вопр.`
                : `${(selectedJob.missingGaps || []).length} gaps · ${(selectedJob.requirements || []).length} requirements → ${jobDerivedQuestions.length} tailored Qs`}
            </div>
          )}
        </div>
      )}

      {/* Controls Strip: Role, Focus Area, Language, Common Question Picker */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="lg:col-span-3">
          <label
            htmlFor="sim-role-input"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.roleLabel}
          </label>
          <input
            id="sim-role-input"
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            maxLength={200}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="sim-focus-select"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.focusLabel}
          </label>
          <select
            id="sim-focus-select"
            value={focusArea}
            onChange={(e) =>
              handleFocusOrLangChange(
                e.target.value as SimulatorFocusArea,
                language
              )
            }
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="common">{copy.focusAreas.common}</option>
            <option value="behavioral">{copy.focusAreas.behavioral}</option>
            <option value="leadership">{copy.focusAreas.leadership}</option>
            <option value="technical">{copy.focusAreas.technical}</option>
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
                onClick={() => handleFocusOrLangChange(focusArea, opt)}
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

        <div className="sm:col-span-2 lg:col-span-4">
          <label
            htmlFor="sim-question-select"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.commonQuestionLabel}
          </label>
          <select
            id="sim-question-select"
            value={
              allSelectQuestions.includes(currentQuestion)
                ? currentQuestion
                : ''
            }
            onChange={(e) => {
              if (e.target.value) {
                setCurrentQuestion(e.target.value);
              }
            }}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            {!allSelectQuestions.includes(currentQuestion) && (
              <option value="">{currentQuestion}</option>
            )}
            {jobDerivedQuestions.length > 0 && (
              <optgroup
                label={
                  uiLang === 'az'
                    ? 'Vakansiya tələbləri və boşluqlar'
                    : uiLang === 'ru'
                    ? 'Требования и пробелы вакансии'
                    : 'Job Requirements & Gaps'
                }
              >
                {jobDerivedQuestions.map((jq, idx) => (
                  <option key={`jq_${idx}`} value={jq.question}>
                    [{jq.kind === 'gap' ? 'Gap' : jq.kind === 'requirement' ? 'Req' : 'Role'}] {jq.question}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup
              label={
                uiLang === 'az'
                  ? 'Standart müsahibə sualları'
                  : uiLang === 'ru'
                  ? 'Базовые вопросы'
                  : 'Standard Questions'
              }
            >
              {availableQuestions.map((q, idx) => (
                <option key={`std_${idx}`} value={q}>
                  {q}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Active AI Interviewer Prompt + Response Form (Text or Live Voice Mode) */}
      {mode === 'voice' ? (
        <LiveVoiceInterviewPanel
          uiLang={uiLang}
          language={language}
          currentQuestion={currentQuestion}
          lastCoachingReaction={turns[0]?.feedback?.interviewerReaction}
          loading={loading}
          onSubmitTranscript={(transcript, elapsedSec) =>
            evaluateAnswer(transcript, elapsedSec)
          }
        />
      ) : (
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="p-4 rounded-md bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-teal-800 dark:text-teal-300">
              {copy.currentQuestionBadge}
            </span>
            <span className="font-mono tabular-nums">
              {copy.roundPrefix} {String(turns.length + 1).padStart(2, '0')}
            </span>
          </div>
          <p
            data-testid="simulator-active-question"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug"
          >
            {currentQuestion}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="sim-answer-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {copy.answerLabel}
            </label>

            {/* Real-time client-side pacing & clarity metrics */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {liveMetrics.words} {copy.wordsLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {copy.estDurationLabel}: ~{liveMetrics.estimatedSeconds}{' '}
                {copy.secSuffix}
              </span>
              {liveMetrics.pacingState !== 'empty' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-medium ${
                      liveMetrics.pacingState === 'optimal'
                        ? 'text-teal-800 dark:text-teal-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {liveMetrics.pacingState === 'optimal'
                      ? copy.pacingOptimal
                      : liveMetrics.pacingState === 'brief'
                      ? copy.pacingBrief
                      : copy.pacingLong}
                  </span>
                </>
              )}
            </div>
          </div>

          <textarea
            id="sim-answer-input"
            rows={4}
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={copy.answerPlaceholder}
            maxLength={10000}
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
              id="sim-submit-btn"
              type="submit"
              disabled={loading || !userAnswer.trim() || !currentQuestion.trim()}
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
      )}

      {/* Error State */}
      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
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

      {/* Evaluated Turns Transcript & Real-Time Clarity / Tone Scorecards */}
      {turns.length === 0 && !loading && !error && (
        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          {copy.emptyTranscript}
        </p>
      )}

      {turns.length > 0 && (
        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          {onAddSavedJobActivity && savedJobs.length > 0 && sessionAverages && (
            <div
              id="sim-log-timeline-bar"
              data-testid="sim-log-timeline-bar"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <Briefcase className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {uiLang === 'az'
                    ? 'Nəticəni vakansiya tarixçəsinə yaz:'
                    : uiLang === 'ru'
                    ? 'Записать балл в таймлайн вакансии:'
                    : 'Log score to Job Timeline:'}
                </span>
                <select
                  id="sim-log-job-select"
                  value={logTargetJobUrl}
                  onChange={(e) => setLogTargetJobUrl(e.target.value)}
                  className="min-w-0 flex-1 sm:max-w-xs px-2.5 py-1 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  {savedJobs.map((job) => (
                    <option key={job.sourceUrl} value={job.sourceUrl}>
                      {job.title} — {job.company}
                    </option>
                  ))}
                </select>
              </div>
              <button
                id="sim-log-timeline-btn"
                type="button"
                disabled={!logTargetJobUrl}
                onClick={handleLogSessionToTimeline}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {loggedKey ===
                `${logTargetJobUrl}:${sessionAverages.count}:${sessionAverages.avgClarity}:${sessionAverages.avgTone}` ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {uiLang === 'az'
                        ? 'Tarixçəyə yazıldı'
                        : uiLang === 'ru'
                        ? 'Записано в таймлайн'
                        : 'Logged to timeline'}
                    </span>
                  </>
                ) : (
                  <span>
                    {uiLang === 'az'
                      ? 'Tarixçəyə əlavə et'
                      : uiLang === 'ru'
                      ? 'Сохранить результат'
                      : 'Log Score'}
                  </span>
                )}
              </button>
            </div>
          )}

          {turns.map((turn, idx) => {
            const fb = turn.feedback;
            const roundNum = turns.length - idx;
            return (
              <article
                key={turn.id}
                data-testid="simulator-turn-card"
                className="border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-4 bg-white dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                    {copy.roundPrefix} {String(roundNum).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span>
                      {turn.wordCount} {copy.wordsLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      ~{turn.estimatedSeconds} {copy.secSuffix}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {turn.question}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50/70 dark:bg-slate-950/50 p-3 rounded border border-slate-100 dark:border-slate-800">
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">
                      {copy.yourAnswerLabel}:{' '}
                    </strong>
                    {turn.answer}
                  </p>
                </div>

                {/* Real-Time Clarity & Tone Evaluation Side-by-Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.clarityTitle}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                        {fb.clarityScore}/100 · {copy.clarityRatings[fb.clarityRating]}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-teal-700 dark:bg-teal-400 rounded"
                        style={{ width: `${fb.clarityScore}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.clarityFeedback}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.toneTitle}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {fb.toneScore}/100 · {fb.toneLabel}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-slate-800 dark:bg-slate-200 rounded"
                        style={{ width: `${fb.toneScore}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.toneFeedback}
                    </p>
                  </div>
                </div>

                {/* Strengths & Actionable Improvements */}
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

                {/* Polished Version */}
                {fb.polishedVersion && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {copy.polishedLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyPolished(turn.id, fb.polishedVersion)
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
                      {fb.polishedVersion}
                    </p>
                  </div>
                )}

                {/* AI Interviewer Reaction + Next Question */}
                {(fb.interviewerReaction || fb.nextQuestion) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {copy.interviewerLabel}
                    </div>
                    {fb.interviewerReaction && (
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {fb.interviewerReaction}
                      </p>
                    )}
                    {fb.nextQuestion && (
                      <p className="text-slate-900 dark:text-slate-100 font-medium pt-0.5">
                        <span className="text-teal-800 dark:text-teal-300 font-semibold">
                          {copy.nextQuestionLabel}:{' '}
                        </span>
                        {fb.nextQuestion}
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
