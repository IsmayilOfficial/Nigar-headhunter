import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Send,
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
    paceLabel: string;
    fillersLabel: string;
    paceIdeal: string;
    paceFast: string;
    paceSlow: string;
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
    paceLabel: 'Temp',
    fillersLabel: 'Parazit söz',
    paceIdeal: 'İdeal temp',
    paceFast: 'Çox sürətli',
    paceSlow: 'Sakit / yavaş',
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
    paceLabel: 'Темп',
    fillersLabel: 'Слова-паразиты',
    paceIdeal: 'Идеальный темп',
    paceFast: 'Слишком быстро',
    paceSlow: 'Спокойно / медленно',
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
    elapsedLabel: 'Timer',
    paceLabel: 'Pace',
    fillersLabel: 'Fillers',
    paceIdeal: 'Ideal pace',
    paceFast: 'Slightly fast',
    paceSlow: 'Measured / slow',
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
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const [audioLevels, setAudioLevels] = useState<number[]>(() =>
    Array.from({ length: 12 }, () => 18)
  );

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastSpokenQuestionRef = useRef<string>('');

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

  // Timer while listening
  useEffect(() => {
    if (!isListening) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isListening]);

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
      setInterimTranscript('');
      stopAudioMeter();
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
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

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleFinishAndSubmit = async () => {
    if (!fullText.trim() || loading) return;
    const duration = liveStats.effectiveSec;
    stopListening();
    stopSpeaking();
    await onSubmitTranscript(fullText.trim(), duration);
    setFinalTranscript('');
    setInterimTranscript('');
    setElapsedSeconds(0);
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

      {/* Live Speech Coaching Metrics */}
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="p-2.5 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {c.elapsedLabel}
          </div>
          <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatTimer(liveStats.effectiveSec)}
          </div>
        </div>

        <div className="p-2.5 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {c.paceLabel}
          </div>
          <div
            className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
              liveStats.paceStatus === 'ideal'
                ? 'text-teal-700 dark:text-teal-400'
                : liveStats.paceStatus === 'fast'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {liveStats.wpm > 0 ? `${liveStats.wpm} WPM` : '—'}
          </div>
          {liveStats.paceStatus !== 'idle' && (
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {liveStats.paceStatus === 'ideal'
                ? c.paceIdeal
                : liveStats.paceStatus === 'fast'
                ? c.paceFast
                : c.paceSlow}
            </div>
          )}
        </div>

        <div className="p-2.5 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {c.fillersLabel}
          </div>
          <div
            className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
              liveStats.totalFillers >= 3
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {liveStats.totalFillers}
          </div>
          {liveStats.detectedFillers.length > 0 && (
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {liveStats.detectedFillers
                .map((f) => `${f.word}×${f.count}`)
                .join(', ')}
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
                setElapsedSeconds(0);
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
