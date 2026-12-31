import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DocLanguage, UiLanguage } from '../types.ts';

interface LiveVoiceInterviewPanelProps {
  uiLang: UiLanguage;
  language: DocLanguage;
  currentQuestion: string;
  lastCoachingReaction?: string;
  loading: boolean;
  onSubmitTranscript: (transcript: string, elapsedSeconds: number) => Promise<void>;
}

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<{
          isFinal?: boolean;
          0?: { transcript: string };
        }>;
      }) => void)
    | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const FILLER_WORDS: Record<DocLanguage, string[]> = {
  en: ['um', 'uh', 'er', 'like', 'you know', 'actually', 'basically', 'literally'],
  ru: ['ээ', 'эм', 'ну', 'типа', 'как бы', 'значит', 'короче', 'вот'],
  az: ['şey', 'yəni', 'deməli', 'belə', 'eee', 'hmm'],
};

const TIMER_PRESETS = [60, 90, 120, 180] as const;
const WPM_MIN = 60;
const WPM_MAX = 220;
const WPM_IDEAL_LOW = 105;
const WPM_IDEAL_HIGH = 165;

const COPY: Record<
  UiLanguage,
  {
    headerBadge: string;
    speakQuestion: string;
    stopSpeaking: string;
    muteLabel: string;
    unmuteLabel: string;
    autoSpeak: string;
    startMic: string;
    stopMic: string;
    listeningLabel: string;
    readyLabel: string;
    speakingAiLabel: string;
    noMicWarning: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    submitBtn: string;
    evaluatingBtn: string;
    elapsedLabel: string;
    countdownLabel: string;
    targetLabel: string;
    timerStart: string;
    timerPause: string;
    timerReset: string;
    timerWarning: string;
    timerOvertime: string;
    timerReady: string;
    timerRunning: string;
    timerPaused: string;
    paceLabel: string;
    paceTargetHint: string;
    paceIdle: string;
    paceIdeal: string;
    paceFast: string;
    paceSlow: string;
    paceTipIdle: string;
    paceTipIdeal: string;
    paceTipFast: string;
    paceTipSlow: string;
    fillersLabel: string;
    wordsUnit: string;
    clearBtn: string;
  }
> = {
  az: {
    headerBadge: 'Canlı Səsli Müsahibə',
    speakQuestion: 'Sualı səsləndir',
    stopSpeaking: 'Səsi dayandır',
    muteLabel: 'Səssiz',
    unmuteLabel: 'Səsli',
    autoSpeak: 'Avtomatik oxu',
    startMic: 'Danışmağa başla',
    stopMic: 'Mikrofonu dayandır',
    listeningLabel: 'Sizi dinləyirəm…',
    readyLabel: 'Cavab verməyə hazırdır',
    speakingAiLabel: 'NİQAR sual verir…',
    noMicWarning:
      'Brauzeriniz canlı səs tanımını dəstəkləmir. Cavabı aşağıdakı qutuya yazıb temp və parazit söz analizini yoxlaya bilərsiniz.',
    transcriptLabel: 'Canlı transkript (düzəliş edə bilərsiniz)',
    transcriptPlaceholder:
      'Mikrofonu yandırın və danışın — mətn real vaxtda burada görünəcək…',
    submitBtn: 'Cavabı bitir və AI rəy al',
    evaluatingBtn: 'Qiymətləndirilir…',
    elapsedLabel: 'Vaxt',
    countdownLabel: 'Geri sayım',
    targetLabel: 'Hədəf',
    timerStart: 'Başlat',
    timerPause: 'Dayandır',
    timerReset: 'Sıfırla',
    timerWarning: 'Yekunlaşdırın',
    timerOvertime: 'Vaxt bitdi',
    timerReady: 'Hazırdır',
    timerRunning: 'Gedişdə',
    timerPaused: 'Fasilə',
    paceLabel: 'Nitq tempi',
    paceTargetHint: 'Hədəf: 105–165 WPM',
    paceIdle: 'Gözlənilir',
    paceIdeal: 'İdeal temp',
    paceFast: 'Çox sürətli',
    paceSlow: 'Bir qədər yavaş',
    paceTipIdle: 'Temp 4 saniyə danışdıqdan sonra hesablanır.',
    paceTipIdeal: 'Aydın və sakit temp — belə davam edin.',
    paceTipFast: 'Bir az yavaşlayın və nəfəs fasiləsi verin.',
    paceTipSlow: 'Fikrinizi bir qədər daha dinamik çatdırın.',
    fillersLabel: 'Parazit söz',
    wordsUnit: 'söz',
    clearBtn: 'Təmizlə',
  },
  ru: {
    headerBadge: 'Голосовое мок-интервью',
    speakQuestion: 'Озвучить вопрос',
    stopSpeaking: 'Стоп',
    muteLabel: 'Без звука',
    unmuteLabel: 'Со звуком',
    autoSpeak: 'Авто-озвучка',
    startMic: 'Начать ответ голосом',
    stopMic: 'Остановить микрофон',
    listeningLabel: 'Слушаю вас…',
    readyLabel: 'Готово к ответу',
    speakingAiLabel: 'НИГАР задаёт вопрос…',
    noMicWarning:
      'Ваш браузер не поддерживает распознавание речи. Введите ответ вручную, чтобы проверить темп и слова-паразиты.',
    transcriptLabel: 'Живой транскрипт (можно редактировать)',
    transcriptPlaceholder:
      'Включите микрофон и говорите — текст появится здесь в реальном времени…',
    submitBtn: 'Завершить ответ и получить оценку AI',
    evaluatingBtn: 'Оцениваю…',
    elapsedLabel: 'Время',
    countdownLabel: 'Таймер ответа',
    targetLabel: 'Лимит',
    timerStart: 'Старт',
    timerPause: 'Пауза',
    timerReset: 'Сброс',
    timerWarning: 'Пора завершать',
    timerOvertime: 'Сверх лимита',
    timerReady: 'Готов',
    timerRunning: 'Идёт отсчёт',
    timerPaused: 'Пауза',
    paceLabel: 'Темп речи',
    paceTargetHint: 'Норма: 105–165 WPM',
    paceIdle: 'Ожидание',
    paceIdeal: 'Идеальный темп',
    paceFast: 'Слишком быстро',
    paceSlow: 'Немного медленно',
    paceTipIdle: 'Темп рассчитается после 4 секунд речи.',
    paceTipIdeal: 'Уверенный и ровный ритм — продолжайте.',
    paceTipFast: 'Слегка сбавьте темп для лучшей дикции.',
    paceTipSlow: 'Чуть ускорьтесь, чтобы держать динамику.',
    fillersLabel: 'Слова-паразиты',
    wordsUnit: 'слов',
    clearBtn: 'Очистить',
  },
  en: {
    headerBadge: 'Live Voice Mock Interview',
    speakQuestion: 'Speak Question',
    stopSpeaking: 'Stop Voice',
    muteLabel: 'Muted',
    unmuteLabel: 'Voice On',
    autoSpeak: 'Auto-speak',
    startMic: 'Start Speaking',
    stopMic: 'Stop Mic',
    listeningLabel: 'Listening live…',
    readyLabel: 'Ready for your answer',
    speakingAiLabel: 'NIGAR is speaking…',
    noMicWarning:
      'Live speech recognition is unavailable in this browser. Type your answer below to still track pacing, filler words, and AI coaching.',
    transcriptLabel: 'Live transcript (editable before submitting)',
    transcriptPlaceholder:
      'Click Start Speaking and talk naturally — your transcript appears here in real time…',
    submitBtn: 'Finish Answer & Get AI Feedback',
    evaluatingBtn: 'Evaluating…',
    elapsedLabel: 'Elapsed',
    countdownLabel: 'Answer countdown',
    targetLabel: 'Target',
    timerStart: 'Start',
    timerPause: 'Pause',
    timerReset: 'Reset',
    timerWarning: 'Wrap up soon',
    timerOvertime: 'Overtime',
    timerReady: 'Ready',
    timerRunning: 'Running',
    timerPaused: 'Paused',
    paceLabel: 'Speech pace',
    paceTargetHint: 'Target: 105–165 WPM',
    paceIdle: 'Waiting',
    paceIdeal: 'Ideal pace',
    paceFast: 'Too fast',
    paceSlow: 'Too slow',
    paceTipIdle: 'Live pace activates after 4 seconds of speaking.',
    paceTipIdeal: 'Steady, confident rhythm — keep going.',
    paceTipFast: 'Slow down slightly and pause between points.',
    paceTipSlow: 'Pick up the energy slightly to stay crisp.',
    fillersLabel: 'Fillers',
    wordsUnit: 'words',
    clearBtn: 'Clear',
  },
};

export const LiveVoiceInterviewPanel: React.FC<LiveVoiceInterviewPanelProps> = ({
  uiLang,
  language,
  currentQuestion,
  lastCoachingReaction,
  loading,
  onSubmitTranscript,
}) => {
  const c = COPY[uiLang];

  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeakingAi, setIsSpeakingAi] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [targetSeconds, setTargetSeconds] = useState<number>(120);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [micError, setMicError] = useState('');
  const [audioLevels, setAudioLevels] = useState<number[]>(() =>
    Array.from({ length: 12 }, () => 18)
  );

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastSpokenQuestionRef = useRef<string>('');
  const warnedCueRef = useRef<boolean>(false);
  const overtimeCueRef = useRef<boolean>(false);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const ttsSupported = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    []
  );

  const stopAudioMeter = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevels(Array.from({ length: 12 }, () => 18));
  };

  const stopSpeaking = () => {
    if (!ttsSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setIsSpeakingAi(false);
  };

  const speakText = (text: string) => {
    if (!ttsSupported || muted || !text.trim()) return;
    stopSpeaking();
    try {
      const utter = new SpeechSynthesisUtterance(text);
      const targetLocale =
        language === 'az' ? 'az-AZ' : language === 'ru' ? 'ru-RU' : 'en-US';
      utter.lang = targetLocale;
      utter.rate = speechRate;
      const voices = window.speechSynthesis.getVoices();
      const matched =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2))) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (matched) utter.voice = matched;
      utter.onstart = () => setIsSpeakingAi(true);
      utter.onend = () => setIsSpeakingAi(false);
      utter.onerror = () => setIsSpeakingAi(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeakingAi(false);
    }
  };

  // Auto-speak new question (prefixed with brief reaction if present)
  useEffect(() => {
    if (!autoSpeak || muted || !currentQuestion.trim()) return;
    if (lastSpokenQuestionRef.current === currentQuestion) return;
    lastSpokenQuestionRef.current = currentQuestion;
    const spoken = lastCoachingReaction
      ? `${lastCoachingReaction.slice(0, 200)} ${currentQuestion}`
      : currentQuestion;
    speakText(spoken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion, autoSpeak, muted, language, speechRate]);

  // Reset countdown whenever the active question changes
  useEffect(() => {
    setElapsedSeconds(0);
    setTimerRunning(false);
    warnedCueRef.current = false;
    overtimeCueRef.current = false;
  }, [currentQuestion]);

  const playCueTone = (frequency: number, durationMs = 160) => {
    if (muted || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + durationMs / 1000
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, durationMs + 80);
    } catch {
      // Ignore Web Audio errors when autoplay is blocked
    }
  };

  // Timer tick when mic is listening or countdown is manually running
  useEffect(() => {
    if (!timerRunning && !isListening) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, isListening]);

  // Subtle audio cues at 15s remaining and at 0s (if not muted)
  useEffect(() => {
    const remaining = targetSeconds - elapsedSeconds;
    if (remaining === 15 && targetSeconds > 30 && !warnedCueRef.current && (timerRunning || isListening)) {
      warnedCueRef.current = true;
      playCueTone(660, 120);
    }
    if (remaining === 0 && !overtimeCueRef.current && (timerRunning || isListening)) {
      overtimeCueRef.current = true;
      playCueTone(520, 240);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSeconds, targetSeconds, timerRunning, isListening, muted]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      stopSpeaking();
      stopAudioMeter();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startAudioMeter = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const bars: number[] = [];
        for (let i = 0; i < 12; i++) {
          const val = data[Math.min(i * 2, data.length - 1)] || 0;
          bars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
        }
        setAudioLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Fallback gracefully if analyser permission blocked
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
    setTimerRunning(false);
    setInterimTranscript('');
    stopAudioMeter();
  };

  const startListening = () => {
    setMicError('');
    stopSpeaking();

    if (!speechSupported) {
      setMicError(c.noMicWarning);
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
    rec.interimResults = true;

    const basePrefix = finalTranscript.trim();
    rec.onresult = (event) => {
      const finals: string[] = [];
      const interims: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res?.[0]?.transcript?.trim() || '';
        if (!text) continue;
        if (res.isFinal) {
          finals.push(text);
        } else {
          interims.push(text);
        }
      }
      const combinedFinal = [basePrefix, finals.join(' ')].filter(Boolean).join(' ');
      setFinalTranscript(combinedFinal);
      setInterimTranscript(interims.join(' '));
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      setTimerRunning(false);
      stopAudioMeter();
      if (ev?.error === 'not-allowed') {
        setMicError(
          uiLang === 'az'
            ? 'Mikrofon icazəsi verilmədi. Brauzer ayarlarından mikrofonu açın.'
            : uiLang === 'ru'
            ? 'Доступ к микрофону запрещён. Разрешите микрофон в браузере.'
            : 'Microphone permission denied. Allow microphone access in your browser settings.'
        );
      }
    };

    rec.onend = () => {
      setIsListening(false);
      setTimerRunning(false);
      setInterimTranscript('');
      stopAudioMeter();
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
      setTimerRunning(true);
      void startAudioMeter();
    } catch {
      setMicError(c.noMicWarning);
    }
  };

  const fullText = [finalTranscript.trim(), interimTranscript.trim()]
    .filter(Boolean)
    .join(' ');

  const liveStats = useMemo(() => {
    const words = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
    const effectiveSec =
      elapsedSeconds > 0 ? elapsedSeconds : words > 0 ? Math.max(1, Math.round((words / 130) * 60)) : 0;
    const wpm = effectiveSec >= 4 ? Math.round((words / effectiveSec) * 60) : 0;
    const paceStatus: 'idle' | 'ideal' | 'fast' | 'slow' =
      wpm === 0 ? 'idle' : wpm > 165 ? 'fast' : wpm < 105 ? 'slow' : 'ideal';

    const lower = fullText.toLowerCase();
    const detectedFillers: Array<{ word: string; count: number }> = [];
    let totalFillers = 0;
    for (const filler of FILLER_WORDS[language]) {
      const escaped = filler.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[\\s,.;!?])${escaped}(?=$|[\\s,.;!?])`, 'gi');
      const matches = lower.match(regex);
      if (matches && matches.length > 0) {
        detectedFillers.push({ word: filler, count: matches.length });
        totalFillers += matches.length;
      }
    }

    return { words, effectiveSec, wpm, paceStatus, detectedFillers, totalFillers };
  }, [fullText, elapsedSeconds, language]);

  const remainingSeconds = targetSeconds - elapsedSeconds;
  const isOvertime = remainingSeconds < 0;
  const isWarning = !isOvertime && remainingSeconds <= Math.min(20, Math.round(targetSeconds * 0.2));
  const progressRatio = Math.max(0, Math.min(1, elapsedSeconds / targetSeconds));
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);
  const pacePercent = liveStats.wpm
    ? Math.max(0, Math.min(100, ((liveStats.wpm - WPM_MIN) / (WPM_MAX - WPM_MIN)) * 100))
    : 0;
  const idealZoneLeft = ((WPM_IDEAL_LOW - WPM_MIN) / (WPM_MAX - WPM_MIN)) * 100;
  const idealZoneWidth = ((WPM_IDEAL_HIGH - WPM_IDEAL_LOW) / (WPM_MAX - WPM_MIN)) * 100;

  const formatTimer = (sec: number) => {
    const abs = Math.abs(sec);
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleResetTimer = (nextTarget = targetSeconds) => {
    setTargetSeconds(nextTarget);
    setElapsedSeconds(0);
    setTimerRunning(false);
    warnedCueRef.current = false;
    overtimeCueRef.current = false;
  };

  const handleFinishAndSubmit = async () => {
    if (!fullText.trim() || loading) return;
    const duration = liveStats.effectiveSec;
    stopListening();
    stopSpeaking();
    setTimerRunning(false);
    await onSubmitTranscript(fullText.trim(), duration);
    setFinalTranscript('');
    setInterimTranscript('');
    handleResetTimer(targetSeconds);
  };

  return (
    <div
      data-testid="live-voice-interview-panel"
      className="rounded-lg border border-teal-200 dark:border-teal-900 bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 p-4 sm:p-5 space-y-4"
    >
      {/* Top status & audio controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isListening
                ? 'bg-red-500 animate-pulse'
                : isSpeakingAi
                ? 'bg-teal-500 animate-pulse'
                : 'bg-slate-300 dark:bg-slate-600'
            }`}
          />
          <span>
            {isListening
              ? c.listeningLabel
              : isSpeakingAi
              ? c.speakingAiLabel
              : c.headerBadge}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ttsSupported && (
            <>
              <button
                type="button"
                onClick={() =>
                  isSpeakingAi ? stopSpeaking() : speakText(currentQuestion)
                }
                disabled={muted}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Play className="w-3 h-3" />
                <span>{isSpeakingAi ? c.stopSpeaking : c.speakQuestion}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!muted) stopSpeaking();
                  setMuted((m) => !m);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                title={muted ? c.unmuteLabel : c.muteLabel}
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                )}
              </button>

              <select
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                aria-label="Voice speed"
                className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
              >
                <option value={0.9}>0.9x</option>
                <option value={1.0}>1.0x</option>
                <option value={1.15}>1.15x</option>
              </select>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>{c.autoSpeak}</span>
              </label>
            </>
          )}
        </div>
      </div>

      {/* Active question & animated waveform */}
      <div className="p-4 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
          {currentQuestion}
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <button
            id="voice-mic-toggle-btn"
            type="button"
            onClick={isListening ? stopListening : startListening}
            className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
              isListening
                ? 'bg-red-600 hover:bg-red-700 text-white shadow-sm'
                : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-sm'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="w-4 h-4" />
                <span>{c.stopMic}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>{c.startMic}</span>
              </>
            )}
          </button>

          {/* Live 12-bar audio level meter */}
          <div
            className="flex-1 flex items-center justify-center sm:justify-start gap-1.5 h-10 px-3 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
            aria-hidden="true"
          >
            {audioLevels.map((lvl, idx) => (
              <div
                key={idx}
                className={`w-1.5 rounded-full transition-all duration-100 ${
                  isListening
                    ? 'bg-teal-600 dark:bg-teal-400'
                    : isSpeakingAi
                    ? 'bg-slate-500 dark:bg-slate-400 animate-pulse'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
                style={{
                  height: `${isListening ? Math.max(18, lvl) : isSpeakingAi ? 30 + ((idx * 17) % 45) : 18}%`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {micError && (
        <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-md px-3 py-2">
          {micError}
        </p>
      )}

      {/* Interactive Countdown Timer + Paced Speech Rate Meter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Interactive Countdown Timer */}
        <div
          data-testid="voice-countdown-timer"
          className={`lg:col-span-5 p-3.5 rounded-md bg-white dark:bg-slate-950 border transition-colors ${
            isOvertime
              ? 'border-red-300 dark:border-red-800'
              : isWarning
              ? 'border-amber-300 dark:border-amber-800'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Timer className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>{c.countdownLabel}</span>
            </div>

            {/* Duration Preset Selector */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md"
              role="group"
              aria-label={c.targetLabel}
            >
              {TIMER_PRESETS.map((sec) => {
                const active = targetSeconds === sec;
                return (
                  <button
                    key={sec}
                    id={`voice-timer-preset-${sec}`}
                    type="button"
                    onClick={() => handleResetTimer(sec)}
                    className={`px-2 py-0.5 text-[11px] font-mono tabular-nums font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-950 text-teal-800 dark:text-teal-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {/* Circular SVG Countdown Ring */}
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg
                className="w-16 h-16 -rotate-90"
                viewBox="0 0 64 64"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="4.5"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={isOvertime ? 0 : ringDashOffset}
                  className={`transition-all duration-300 ${
                    isOvertime
                      ? 'stroke-red-500 dark:stroke-red-400'
                      : isWarning
                      ? 'stroke-amber-500 dark:stroke-amber-400'
                      : 'stroke-teal-600 dark:stroke-teal-400'
                  }`}
                />
              </svg>
              <span
                data-testid="voice-countdown-display"
                className={`absolute font-mono tabular-nums text-[12px] font-bold tracking-tight ${
                  isOvertime
                    ? 'text-red-700 dark:text-red-400'
                    : isWarning
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {isOvertime ? `+${formatTimer(remainingSeconds)}` : formatTimer(remainingSeconds)}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span
                  className={`font-semibold ${
                    isOvertime
                      ? 'text-red-700 dark:text-red-400'
                      : isWarning
                      ? 'text-amber-700 dark:text-amber-400'
                      : timerRunning || isListening
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isOvertime
                    ? c.timerOvertime
                    : isWarning && (timerRunning || isListening)
                    ? c.timerWarning
                    : timerRunning || isListening
                    ? c.timerRunning
                    : elapsedSeconds > 0
                    ? c.timerPaused
                    : c.timerReady}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {c.elapsedLabel} {formatTimer(elapsedSeconds)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  id="voice-timer-toggle-btn"
                  type="button"
                  onClick={() => {
                    if (isListening) {
                      stopListening();
                    } else {
                      setTimerRunning((running) => !running);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {timerRunning || isListening ? (
                    <>
                      <Pause className="w-3 h-3" />
                      <span>{c.timerPause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      <span>{c.timerStart}</span>
                    </>
                  )}
                </button>
                <button
                  id="voice-timer-reset-btn"
                  type="button"
                  onClick={() => handleResetTimer(targetSeconds)}
                  disabled={elapsedSeconds === 0 && !timerRunning}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{c.timerReset}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Paced Speech Rate Gauge + Fillers & Words */}
        <div
          data-testid="voice-pace-indicator"
          className="lg:col-span-7 p-3.5 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {c.paceLabel}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {c.paceTargetHint}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span
                data-testid="voice-pace-wpm"
                className={`font-mono tabular-nums text-sm font-bold ${
                  liveStats.paceStatus === 'ideal'
                    ? 'text-teal-700 dark:text-teal-400'
                    : liveStats.paceStatus === 'fast'
                    ? 'text-amber-700 dark:text-amber-400'
                    : liveStats.paceStatus === 'slow'
                    ? 'text-sky-700 dark:text-sky-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {liveStats.wpm > 0 ? `${liveStats.wpm} WPM` : '— WPM'}
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {liveStats.paceStatus === 'ideal'
                  ? c.paceIdeal
                  : liveStats.paceStatus === 'fast'
                  ? c.paceFast
                  : liveStats.paceStatus === 'slow'
                  ? c.paceSlow
                  : c.paceIdle}
              </span>
            </div>
          </div>

          {/* Horizontal 3-Zone Pace Track */}
          <div className="space-y-1">
            <div
              role="meter"
              aria-label={c.paceLabel}
              aria-valuemin={WPM_MIN}
              aria-valuemax={WPM_MAX}
              aria-valuenow={liveStats.wpm || 0}
              className="relative h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
            >
              {/* Ideal Target Band (105–165 WPM) */}
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 bg-teal-200/80 dark:bg-teal-900/80 border-x border-teal-500/40 dark:border-teal-400/40"
                style={{
                  left: `${idealZoneLeft}%`,
                  width: `${idealZoneWidth}%`,
                }}
              />
              {/* Active WPM Indicator Marker */}
              {liveStats.wpm > 0 && (
                <div
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 w-1.5 -ml-[3px] rounded-full transition-all duration-300 ${
                    liveStats.paceStatus === 'ideal'
                      ? 'bg-teal-700 dark:bg-teal-300'
                      : liveStats.paceStatus === 'fast'
                      ? 'bg-amber-600 dark:bg-amber-400'
                      : 'bg-sky-600 dark:bg-sky-400'
                  }`}
                  style={{ left: `${pacePercent}%` }}
                />
              )}
            </div>

            <div className="relative h-3.5 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
              <span className="absolute left-0">{WPM_MIN}</span>
              <span
                className="absolute -translate-x-1/2 text-teal-700 dark:text-teal-400"
                style={{ left: `${idealZoneLeft}%` }}
              >
                {WPM_IDEAL_LOW}
              </span>
              <span
                className="absolute -translate-x-1/2 text-teal-700 dark:text-teal-400"
                style={{ left: `${idealZoneLeft + idealZoneWidth}%` }}
              >
                {WPM_IDEAL_HIGH}
              </span>
              <span className="absolute right-0">{WPM_MAX}+</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
            <span className="truncate">
              {liveStats.paceStatus === 'ideal'
                ? c.paceTipIdeal
                : liveStats.paceStatus === 'fast'
                ? c.paceTipFast
                : liveStats.paceStatus === 'slow'
                ? c.paceTipSlow
                : c.paceTipIdle}
            </span>

            <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
              <span>
                {liveStats.words} {c.wordsUnit}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                className={
                  liveStats.totalFillers >= 3
                    ? 'font-semibold text-amber-700 dark:text-amber-400'
                    : 'text-slate-700 dark:text-slate-300'
                }
              >
                {c.fillersLabel}: {liveStats.totalFillers}
              </span>
            </div>
          </div>

          {liveStats.detectedFillers.length > 0 && (
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {liveStats.detectedFillers
                .map((f) => `${f.word}×${f.count}`)
                .join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Editable live transcript */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label
            htmlFor="voice-transcript-textarea"
            className="font-semibold text-slate-700 dark:text-slate-300"
          >
            {c.transcriptLabel}
          </label>
          {fullText && (
            <button
              type="button"
              onClick={() => {
                setFinalTranscript('');
                setInterimTranscript('');
                handleResetTimer(targetSeconds);
              }}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {c.clearBtn}
            </button>
          )}
        </div>
        <textarea
          id="voice-transcript-textarea"
          rows={4}
          value={fullText}
          onChange={(e) => {
            setInterimTranscript('');
            setFinalTranscript(e.target.value);
          }}
          placeholder={c.transcriptPlaceholder}
          maxLength={10000}
          className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        />
      </div>

      <div className="flex justify-end">
        <button
          id="voice-submit-btn"
          type="button"
          disabled={loading || !fullText.trim()}
          onClick={() => void handleFinishAndSubmit()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md disabled:opacity-50"
        >
          {loading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>{loading ? c.evaluatingBtn : c.submitBtn}</span>
        </button>
      </div>
    </div>
  );
};
