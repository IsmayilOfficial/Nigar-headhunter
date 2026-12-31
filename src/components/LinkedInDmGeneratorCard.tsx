import React, { useState } from 'react';
import {
  Check,
  Copy,
  History,
  Loader2,
  MessageSquare,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  JobListing,
  LinkedInDmDraft,
  LinkedInDmGoal,
  SavedJobActivityEntry,
  SavedJobContact,
  UiLanguage,
} from '../types.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface LinkedInDmGeneratorCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
  isSignedIn: boolean;
  onGoogleSignIn: () => void;
  onSaveContactToJob?: (sourceUrl: string, contact: SavedJobContact) => void;
  onLogActivityToJob?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
}

const LINKEDIN_NOTE_LIMIT = 300;

const COPY: Record<
  UiLanguage,
  {
    title: string;
    subtitle: string;
    goalLabel: string;
    savedJobPlaceholder: string;
    recipientLabel: string;
    recipientPlaceholder: string;
    companyLabel: string;
    companyPlaceholder: string;
    roleLabel: string;
    rolePlaceholder: string;
    contextLabel: string;
    contextPlaceholder: string;
    generateBtn: string;
    generatingBtn: string;
    signInNotice: string;
    signInBtn: string;
    connectionNoteHeading: string;
    dmHeading: string;
    followUpHeading: string;
    copy: string;
    copied: string;
    goals: Record<LinkedInDmGoal, string>;
  }
> = {
  en: {
    title: 'LinkedIn DM & Referral Message Generator',
    subtitle:
      'Generate a connection invite note (under 300 chars), opening DM, and polite follow-up tailored to any saved role.',
    goalLabel: 'Message Goal',
    savedJobPlaceholder: 'Autofill from a saved job…',
    recipientLabel: 'Recipient Name (optional)',
    recipientPlaceholder: 'e.g. Leyla Mammadova',
    companyLabel: 'Company',
    companyPlaceholder: 'e.g. PASHA Bank',
    roleLabel: 'Role',
    rolePlaceholder: 'e.g. Senior Product Manager',
    contextLabel: 'Shared Context (optional)',
    contextPlaceholder: 'e.g. Saw your post on mobile onboarding / both alumni of ADA',
    generateBtn: 'Generate Outreach Pack',
    generatingBtn: 'Writing messages…',
    signInNotice: 'Sign in with Google to generate personalized LinkedIn DMs with AI.',
    signInBtn: 'Sign in with Google',
    connectionNoteHeading: 'Connection Request Note',
    dmHeading: 'First Direct Message',
    followUpHeading: 'Day 5–7 Follow-Up DM',
    copy: 'Copy',
    copied: 'Copied',
    goals: {
      hiring_manager: 'Hiring Manager',
      recruiter: 'Recruiter / HR',
      referral: 'Referral Request',
      follow_up: 'Post-Apply Follow-Up',
      informational: 'Informational Chat',
    },
  },
  ru: {
    title: 'Генератор сообщений и рефералов в LinkedIn',
    subtitle:
      'Создаёт заметку к инвайту (до 300 симв.), первое сообщение и мягкий follow-up под любую вакансию.',
    goalLabel: 'Цель сообщения',
    savedJobPlaceholder: 'Подставить из сохранённой вакансии…',
    recipientLabel: 'Имя получателя (необязательно)',
    recipientPlaceholder: 'напр. Лейла Мамедова',
    companyLabel: 'Компания',
    companyPlaceholder: 'напр. PASHA Bank',
    roleLabel: 'Роль',
    rolePlaceholder: 'напр. Senior Product Manager',
    contextLabel: 'Общий контекст (необязательно)',
    contextPlaceholder: 'напр. Видел ваш пост об онбординге / оба выпускники ADA',
    generateBtn: 'Создать пакет сообщений',
    generatingBtn: 'Пишем сообщения…',
    signInNotice: 'Войдите через Google, чтобы генерировать персонализированные LinkedIn-сообщения.',
    signInBtn: 'Войти через Google',
    connectionNoteHeading: 'Заметка при добавлении в контакты',
    dmHeading: 'Первое личное сообщение',
    followUpHeading: 'Follow-up через 5–7 дней',
    copy: 'Копировать',
    copied: 'Скопировано',
    goals: {
      hiring_manager: 'Нанимающий менеджер',
      recruiter: 'Рекрутер / HR',
      referral: 'Запрос реферала',
      follow_up: 'Напоминание после отклика',
      informational: 'Короткий вопрос о команде',
    },
  },
  az: {
    title: 'LinkedIn DM və tövsiyə (referral) mesaj generatoru',
    subtitle:
      'İstənilən vakansiya üçün bağlantı qeydi (300 simvoldan az), ilk DM və 5–7 günlük izləmə mesajı hazırlayır.',
    goalLabel: 'Mesajın məqsədi',
    savedJobPlaceholder: 'Saxlanmış vakansiyadan doldur…',
    recipientLabel: 'Alıcının adı (istəyə bağlı)',
    recipientPlaceholder: 'məs. Leyla Məmmədova',
    companyLabel: 'Şirkət',
    companyPlaceholder: 'məs. PASHA Bank',
    roleLabel: 'Vəzifə',
    rolePlaceholder: 'məs. Senior Product Manager',
    contextLabel: 'Ortaq kontekst (istəyə bağlı)',
    contextPlaceholder: 'məs. Mobil onboarding paylaşımınızı gördüm / eyni universitet',
    generateBtn: 'Mesaj paketini hazırla',
    generatingBtn: 'Mesajlar hazırlanır…',
    signInNotice: 'AI ilə LinkedIn mesajları yaratmaq üçün Google ilə daxil olun.',
    signInBtn: 'Google ilə daxil ol',
    connectionNoteHeading: 'Bağlantı sorğusu qeydi',
    dmHeading: 'İlk şəxsi mesaj (DM)',
    followUpHeading: '5–7 gün sonra izləmə mesajı',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    goals: {
      hiring_manager: 'İşə götürən rəhbər',
      recruiter: 'Rekruter / HR',
      referral: 'Tövsiyə (referral) sorğusu',
      follow_up: 'Müraciət sonrası izləmə',
      informational: 'Qısa tanışlıq söhbəti',
    },
  },
};

export const LinkedInDmGeneratorCard: React.FC<LinkedInDmGeneratorCardProps> = ({
  uiLang,
  profile,
  savedJobs,
  isSignedIn,
  onGoogleSignIn,
  onSaveContactToJob,
  onLogActivityToJob,
}) => {
  const t = COPY[uiLang];
  const [language, setLanguage] = useState<DocLanguage>(uiLang);
  const [goal, setGoal] = useState<LinkedInDmGoal>('hiring_manager');
  const [selectedJobUrl, setSelectedJobUrl] = useState(savedJobs[0]?.sourceUrl || '');
  const [recipientName, setRecipientName] = useState('');
  const [company, setCompany] = useState(savedJobs[0]?.company || '');
  const [role, setRole] = useState(savedJobs[0]?.title || profile.targetRole || '');
  const [sharedContext, setSharedContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LinkedInDmDraft | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedContactNotice, setSavedContactNotice] = useState(false);
  const [loggedTimelineNotice, setLoggedTimelineNotice] = useState(false);

  const selectedJob = savedJobs.find((j) => j.sourceUrl === selectedJobUrl) || null;

  const handleSaveAsContact = () => {
    if (!selectedJob || !onSaveContactToJob || !result) return;
    const d = new Date();
    d.setDate(d.getDate() + 5);
    const nextBumpAt = d.toISOString().slice(0, 10);
    const contactName =
      recipientName.trim() || `${company.trim() || selectedJob.company} (${t.goals[goal]})`;
    const newContact: SavedJobContact = {
      id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: contactName.slice(0, 120),
      roleTitle: t.goals[goal],
      channel: 'linkedin',
      status: 'to_reach_out',
      lastContactedAt: new Date().toISOString(),
      nextBumpAt,
      bumpCount: 0,
    };
    onSaveContactToJob(selectedJob.sourceUrl, newContact);
    setSavedContactNotice(true);
    window.setTimeout(() => setSavedContactNotice(false), 2200);
  };

  const handleLogToTimeline = () => {
    if (!selectedJob || !onLogActivityToJob || !result) return;
    const targetName = recipientName.trim() ? ` → ${recipientName.trim()}` : '';
    onLogActivityToJob(selectedJob.sourceUrl, {
      kind: 'action',
      summary: `LinkedIn DM (${t.goals[goal]})${targetName}`,
      detail: result.connectionNote,
    });
    setLoggedTimelineNotice(true);
    window.setTimeout(() => setLoggedTimelineNotice(false), 2200);
  };

  const handleSelectJob = (url: string) => {
    setSelectedJobUrl(url);
    const job = savedJobs.find((j) => j.sourceUrl === url);
    if (job) {
      setCompany(job.company);
      setRole(job.title);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating || !company.trim() || !role.trim()) return;
    if (!isSignedIn) {
      setError(t.signInNotice);
      return;
    }

    setGenerating(true);
    setError('');
    try {
      const data = await apiJson<{ draft?: LinkedInDmDraft; error?: string }>(
        '/api/linkedin/dm',
        {
          method: 'POST',
          uiLang,
          body: {
            language,
            goal,
            recipientName: recipientName.trim() || undefined,
            company: company.trim(),
            role: role.trim(),
            sharedContext: sharedContext.trim() || undefined,
            profile: {
              fullName: profile.fullName,
              targetRole: profile.targetRole,
              yearsOfExperience: profile.yearsOfExperience,
              skills: profile.skills.slice(0, 12),
              experience: profile.experience.slice(0, 3),
            },
            uiLang,
          },
        }
      );
      if (!data.draft) {
        throw new Error(data.error || 'Could not generate LinkedIn DM pack');
      }
      setResult(data.draft);
      recordDailyActivity('outreach');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="linkedin-dm-generator-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-4.5 h-4.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span>{t.title}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md self-start shrink-0">
          {(['az', 'ru', 'en'] as DocLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              className={`px-2.5 py-1 text-xs font-semibold uppercase rounded transition-colors ${
                language === code
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {!isSignedIn && (
        <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-700 dark:text-slate-300">
          <span>{t.signInNotice}</span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="px-3.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 text-white font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            {t.signInBtn}
          </button>
        </div>
      )}

      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {savedJobs.length > 0 && (
            <div className="sm:col-span-2 lg:col-span-3">
              <select
                value={selectedJobUrl}
                onChange={(e) => handleSelectJob(e.target.value)}
                aria-label={t.savedJobPlaceholder}
                className="w-full sm:w-auto min-w-[260px] px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
              >
                <option value="">{t.savedJobPlaceholder}</option>
                {savedJobs.map((j) => (
                  <option key={j.sourceUrl} value={j.sourceUrl}>
                    {j.company} — {j.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.goalLabel}
            </label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as LinkedInDmGoal)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
            >
              {(
                [
                  'hiring_manager',
                  'recruiter',
                  'referral',
                  'follow_up',
                  'informational',
                ] as LinkedInDmGoal[]
              ).map((g) => (
                <option key={g} value={g}>
                  {t.goals[g]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.companyLabel}
            </label>
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={t.companyPlaceholder}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.roleLabel}
            </label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={t.rolePlaceholder}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.recipientLabel}
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder={t.recipientPlaceholder}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.contextLabel}
            </label>
            <input
              type="text"
              value={sharedContext}
              onChange={(e) => setSharedContext(e.target.value)}
              placeholder={t.contextPlaceholder}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <button
          id="linkedin-dm-generate-btn"
          type="submit"
          disabled={generating || !company.trim() || !role.trim() || !isSignedIn}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md disabled:opacity-50 transition-colors"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t.generatingBtn}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{t.generateBtn}</span>
            </>
          )}
        </button>
      </form>

      {result && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          {selectedJob && (onSaveContactToJob || onLogActivityToJob) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-900">
              <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                {uiLang === 'az'
                  ? `Bağlı vakansiya: ${selectedJob.company} — ${selectedJob.title}`
                  : uiLang === 'ru'
                  ? `Связано с вакансией: ${selectedJob.company} — ${selectedJob.title}`
                  : `Linked job: ${selectedJob.company} — ${selectedJob.title}`}
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onSaveContactToJob && (
                  <button
                    id="linkedin-dm-save-contact-btn"
                    type="button"
                    onClick={handleSaveAsContact}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-200 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap"
                  >
                    {savedContactNotice ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {savedContactNotice
                        ? uiLang === 'az'
                          ? 'Əlaqəyə əlavə edildi'
                          : uiLang === 'ru'
                          ? 'Контакт сохранён'
                          : 'Saved as Contact'
                        : uiLang === 'az'
                        ? 'Əlaqə kimi saxla'
                        : uiLang === 'ru'
                        ? 'Сохранить контакт'
                        : 'Save as Contact'}
                    </span>
                  </button>
                )}
                {onLogActivityToJob && (
                  <button
                    id="linkedin-dm-log-timeline-btn"
                    type="button"
                    onClick={handleLogToTimeline}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded whitespace-nowrap"
                  >
                    {loggedTimelineNotice ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <History className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {loggedTimelineNotice
                        ? uiLang === 'az'
                          ? 'Qeyd edildi'
                          : uiLang === 'ru'
                          ? 'Записано в таймлайн'
                          : 'Logged'
                        : uiLang === 'az'
                        ? 'Tarixçəyə yaz'
                        : uiLang === 'ru'
                        ? 'В таймлайн вакансии'
                        : 'Log to Timeline'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                key: 'note',
                heading: t.connectionNoteHeading,
                text: result.connectionNote,
                meta: `${result.connectionNote.length}/${LINKEDIN_NOTE_LIMIT}`,
                warn: result.connectionNote.length > LINKEDIN_NOTE_LIMIT,
              },
              {
                key: 'dm',
                heading: t.dmHeading,
                text: result.message,
                meta: `${result.message.split(/\s+/).filter(Boolean).length}w`,
                warn: false,
              },
              {
                key: 'followup',
                heading: t.followUpHeading,
                text: result.followUpMessage,
                meta: `${result.followUpMessage.split(/\s+/).filter(Boolean).length}w`,
                warn: false,
              },
            ].map((block) => (
              <article
                key={block.key}
                className="border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {block.heading}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        block.warn
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {block.meta}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {block.text}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleCopy(block.key, block.text)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                  >
                    {copiedKey === block.key ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === block.key ? t.copied : t.copy}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
