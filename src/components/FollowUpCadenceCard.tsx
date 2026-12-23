import React, { useMemo, useState } from 'react';
import { CalendarPlus, Check, Copy, Mail } from 'lucide-react';
import type {
  CandidateProfile,
  EmailDraft,
  FollowUpRecord,
  JobListing,
  UiLanguage,
} from '../types.ts';

interface FollowUpCadenceCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
  onAddDraft: (draft: EmailDraft) => void;
  onAddFollowUp: (record: FollowUpRecord) => void;
}

interface CadenceStep {
  dayOffset: 3 | 7 | 14;
  label: Record<UiLanguage, string>;
  goal: Record<UiLanguage, string>;
  subject: (role: string, company: string, name: string) => string;
  body: (role: string, company: string, name: string, topSkills: string) => string;
}

const STEPS: Record<UiLanguage, CadenceStep[]> = {
  en: [
    {
      dayOffset: 3,
      label: { az: 'Gün 3', ru: 'День 3', en: 'Day 3' },
      goal: { az: 'Yumşaq xatırlatma', ru: 'Мягкое напоминание', en: 'Polite check-in' },
      subject: (role, company) => `Following up: ${role} at ${company}`,
      body: (role, company, name, topSkills) =>
        `Hello Hiring Team,\n\nI wanted to briefly follow up on my application for the ${role} role at ${company} sent a few days ago.\n\nWith hands-on experience in ${topSkills}, I remain very excited about contributing to your team. Please let me know if any additional context would help.\n\nBest regards,\n${name}`,
    },
    {
      dayOffset: 7,
      label: { az: 'Gün 7', ru: 'День 7', en: 'Day 7' },
      goal: { az: 'Dəyər əlavəsi', ru: 'Добавленная ценность', en: 'Value add' },
      subject: (role, company) => `Quick idea for ${company} — ${role}`,
      body: (role, company, name, topSkills) =>
        `Hello again,\n\nI know hiring pipelines get busy, so I wanted to share one quick note alongside my ${role} application at ${company}.\n\nIn my recent work using ${topSkills}, I focused on measurable execution and fast iteration—something I would love to bring into the first 90 days on your team. Happy to jump on a 15-minute intro call whenever convenient.\n\nBest regards,\n${name}`,
    },
    {
      dayOffset: 14,
      label: { az: 'Gün 14', ru: 'День 14', en: 'Day 14' },
      goal: { az: 'Zərif yekun', ru: 'Вежливое закрытие', en: 'Graceful close' },
      subject: (role, company) => `Checking in one last time — ${role} at ${company}`,
      body: (role, company, name) =>
        `Hello,\n\nI am reaching out one last time regarding the ${role} opening at ${company}. If priorities have shifted or the role has been filled, no worries at all—I would be glad to stay connected for future opportunities.\n\nWishing you and the team a great week ahead.\n\nWarm regards,\n${name}`,
    },
  ],
  ru: [
    {
      dayOffset: 3,
      label: { az: 'Gün 3', ru: 'День 3', en: 'Day 3' },
      goal: { az: 'Yumşaq xatırlatma', ru: 'Мягкое напоминание', en: 'Polite check-in' },
      subject: (role, company) => `По поводу отклика: ${role} в ${company}`,
      body: (role, company, name, topSkills) =>
        `Здравствуйте!\n\nКоротко уточняю статус моего отклика на позицию ${role} в ${company}, отправленного несколько дней назад.\n\nМой опыт охватывает ${topSkills}. Буду рад(а) ответить на вопросы и обсудить, как смогу усилить команду.\n\nС уважением,\n${name}`,
    },
    {
      dayOffset: 7,
      label: { az: 'Gün 7', ru: 'День 7', en: 'Day 7' },
      goal: { az: 'Dəyər əlavəsi', ru: 'Добавленная ценность', en: 'Value add' },
      subject: (role, company) => `Дополнение к отклику на ${role} — ${company}`,
      body: (role, company, name, topSkills) =>
        `Здравствуйте!\n\nПонимаю, что при отборе бывает много задач, поэтому коротко дополню свой отклик на позицию ${role} в ${company}.\n\nВ последних проектах (${topSkills}) я фокусировался(-ась) на измеримых результатах и быстром запуске решений. Готов(а) на короткий 15-минутный созвон в удобное для вас время.\n\nС уважением,\n${name}`,
    },
    {
      dayOffset: 14,
      label: { az: 'Gün 14', ru: 'День 14', en: 'Day 14' },
      goal: { az: 'Zərif yekun', ru: 'Вежливое закрытие', en: 'Graceful close' },
      subject: (role, company) => `Финальное уточнение по роли ${role} — ${company}`,
      body: (role, company, name) =>
        `Здравствуйте!\n\nНаправляю финальное сообщение по вакансии ${role} в ${company}. Если позиция уже закрыта или приоритеты изменились — ничего страшного, буду рад(а) оставаться на связи для будущих ролей.\n\nХорошей недели!\n\nС уважением,\n${name}`,
    },
  ],
  az: [
    {
      dayOffset: 3,
      label: { az: 'Gün 3', ru: 'День 3', en: 'Day 3' },
      goal: { az: 'Yumşaq xatırlatma', ru: 'Мягкое напоминание', en: 'Polite check-in' },
      subject: (role, company) => `Müraciət barədə xatırlatma: ${role} — ${company}`,
      body: (role, company, name, topSkills) =>
        `Salam!\n\nBir neçə gün əvvəl ${company} şirkətindəki ${role} vakansiyasına göndərdiyim müraciətlə bağlı qısa olaraq əlaqə saxlayıram.\n\n${topSkills} üzrə praktik təcrübəmə əsasən komandanıza dəyər qatmaqda maraqlıyam. Əlavə məlumat lazım olarsa, məmnuniyyətlə paylaşaram.\n\nHörmətlə,\n${name}`,
    },
    {
      dayOffset: 7,
      label: { az: 'Gün 7', ru: 'День 7', en: 'Day 7' },
      goal: { az: 'Dəyər əlavəsi', ru: 'Добавленная ценность', en: 'Value add' },
      subject: (role, company) => `${company} üçün qısa qeyd — ${role}`,
      body: (role, company, name, topSkills) =>
        `Yenidən salam!\n\nİşə qəbul prosesinin sıx olduğunu anlayıram. ${role} müraciətimə əlavə olaraq qeyd etmək istərdim ki, son layihələrimdə (${topSkills}) ölçülə bilən nəticələrə və sürətli icraya fokuslanmışam.\n\nUyğun vaxtınızda 15 dəqiqəlik qısa zəngə qoşulmağa hazıram.\n\nHörmətlə,\n${name}`,
    },
    {
      dayOffset: 14,
      label: { az: 'Gün 14', ru: 'День 14', en: 'Day 14' },
      goal: { az: 'Zərif yekun', ru: 'Вежливое закрытие', en: 'Graceful close' },
      subject: (role, company) => `Son dəqiqləşdirmə — ${role} (${company})`,
      body: (role, company, name) =>
        `Salam!\n\n${company} şirkətindəki ${role} vəzifəsi ilə bağlı son dəfə yazıram. Əgər vakansiya artıq bağlanıbsa və ya prioritetlər dəyişibsə, heç bir problem yoxdur — gələcək imkanlar üçün əlaqədə qalmaqdan məmnun olaram.\n\nUğurlu həftə arzulayıram!\n\nHörmətlə,\n${name}`,
    },
  ],
};

function datePlusDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export const FollowUpCadenceCard: React.FC<FollowUpCadenceCardProps> = ({
  uiLang,
  profile,
  savedJobs,
  onAddDraft,
  onAddFollowUp,
}) => {
  const [selectedJobUrl, setSelectedJobUrl] = useState(savedJobs[0]?.sourceUrl || '');
  const [company, setCompany] = useState(savedJobs[0]?.company || '');
  const [role, setRole] = useState(savedJobs[0]?.title || profile.targetRole || '');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [copiedDay, setCopiedDay] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const topSkills = useMemo(
    () =>
      profile.skills.length > 0
        ? profile.skills.slice(0, 3).join(', ')
        : uiLang === 'ru'
        ? 'аналитику и управление проектами'
        : uiLang === 'az'
        ? 'analitika və layihə idarəetməsi'
        : 'analytics and execution',
    [profile.skills, uiLang]
  );

  const candidateName =
    profile.fullName?.trim() ||
    (uiLang === 'ru' ? 'Кандидат' : uiLang === 'az' ? 'Namizəd' : 'Candidate');

  const handlePickJob = (url: string) => {
    setSelectedJobUrl(url);
    const job = savedJobs.find((j) => j.sourceUrl === url);
    if (job) {
      setCompany(job.company);
      setRole(job.title);
    }
  };

  const steps = STEPS[uiLang];
  const effectiveCompany = company.trim() || (uiLang === 'ru' ? 'Компания' : uiLang === 'az' ? 'Şirkət' : 'Company');
  const effectiveRole = role.trim() || (uiLang === 'ru' ? 'Вакансия' : uiLang === 'az' ? 'Vəzifə' : 'Role');

  const handleCopy = async (day: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDay(day);
      window.setTimeout(() => setCopiedDay(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleCreateDraft = (step: CadenceStep) => {
    const now = new Date().toISOString();
    onAddDraft({
      id: `cadence_draft_${step.dayOffset}_${Date.now()}`,
      to: recipientEmail.trim() || `hr@${effectiveCompany.toLowerCase().replace(/[^a-z0-9]/g, '') || 'company'}.az`,
      subject: step.subject(effectiveRole, effectiveCompany, candidateName),
      body: step.body(effectiveRole, effectiveCompany, candidateName, topSkills),
      status: 'pending_confirmation',
      createdAt: now,
    });
    setNotice(
      uiLang === 'ru'
        ? `Черновик (${step.label.ru}) добавлен во вкладку «Черновики».`
        : uiLang === 'az'
        ? `Qaralama (${step.label.az}) "Qaralamalar" bölməsinə əlavə edildi.`
        : `Draft (${step.label.en}) added to the Drafts tab.`
    );
  };

  const handleScheduleReminder = (step: CadenceStep) => {
    const today = new Date().toISOString().slice(0, 10);
    onAddFollowUp({
      id: `cadence_fu_${step.dayOffset}_${Date.now()}`,
      company: effectiveCompany,
      role: effectiveRole,
      recipientEmail: recipientEmail.trim() || `hr@${effectiveCompany.toLowerCase().replace(/[^a-z0-9]/g, '') || 'company'}.az`,
      appliedAt: today,
      nextFollowUpDate: datePlusDays(step.dayOffset),
      followUpsSent: 0,
      status: 'waiting',
      notes: `${step.label[uiLang]} — ${step.goal[uiLang]}`,
    });
    setNotice(
      uiLang === 'ru'
        ? `Напоминание запланировано на ${datePlusDays(step.dayOffset)}.`
        : uiLang === 'az'
        ? `Xatırlatma ${datePlusDays(step.dayOffset)} tarixinə əlavə edildi.`
        : `Reminder scheduled for ${datePlusDays(step.dayOffset)}.`
    );
  };

  return (
    <section
      id="followup-cadence-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <h3 className="font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white">
          {uiLang === 'ru'
            ? '3-шаговая цепочка follow-up (День 3 / 7 / 14)'
            : uiLang === 'az'
            ? '3 addımlı follow-up ardıcıllığı (Gün 3 / 7 / 14)'
            : '3-Step Follow-Up Cadence (Day 3 / 7 / 14)'}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {uiLang === 'ru'
            ? 'Создайте готовый черновик письма или запланируйте напоминание для любого этапа.'
            : uiLang === 'az'
            ? 'İstənilən mərhələ üçün hazır məktub qaralaması yaradın və ya xatırlatma əlavə edin.'
            : 'Generate a tailored email draft or schedule a reminder for each touchpoint.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {savedJobs.length > 0 && (
          <select
            value={selectedJobUrl}
            onChange={(e) => handlePickJob(e.target.value)}
            aria-label={uiLang === 'ru' ? 'Сохранённая вакансия' : uiLang === 'az' ? 'Saxlanmış vakansiya' : 'Saved job'}
            className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="">
              {uiLang === 'ru' ? 'Выбрать вакансию…' : uiLang === 'az' ? 'Vakansiya seç…' : 'Pick saved job…'}
            </option>
            {savedJobs.map((j) => (
              <option key={j.sourceUrl} value={j.sourceUrl}>
                {j.company} — {j.title}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder={uiLang === 'ru' ? 'Компания' : uiLang === 'az' ? 'Şirkət' : 'Company'}
          className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        />
        <input
          type="text"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder={uiLang === 'ru' ? 'Должность' : uiLang === 'az' ? 'Vəzifə' : 'Role'}
          className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        />
        <input
          type="email"
          value={recipientEmail}
          onChange={(e) => setRecipientEmail(e.target.value)}
          placeholder={uiLang === 'ru' ? 'Email рекрутера' : uiLang === 'az' ? 'HR e-poçtu' : 'Recruiter email'}
          className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        />
      </div>

      {notice && (
        <div className="text-xs font-medium text-teal-800 dark:text-teal-300">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
        {steps.map((step) => {
          const subject = step.subject(effectiveRole, effectiveCompany, candidateName);
          const body = step.body(effectiveRole, effectiveCompany, candidateName, topSkills);
          return (
            <article
              key={step.dayOffset}
              className="border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-bold tabular-nums text-teal-800 dark:text-teal-300">
                    {step.label[uiLang]}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {step.goal[uiLang]}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {subject}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line leading-relaxed line-clamp-6">
                  {body}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleCreateDraft(step)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded transition-colors whitespace-nowrap"
                >
                  <Mail className="w-3 h-3" />
                  <span>{uiLang === 'ru' ? 'В черновики' : uiLang === 'az' ? 'Qaralama' : 'Create Draft'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleScheduleReminder(step)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <CalendarPlus className="w-3 h-3" />
                  <span>+{step.dayOffset}d</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(step.dayOffset, `Subject: ${subject}\n\n${body}`)}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap ml-auto"
                >
                  {copiedDay === step.dayOffset ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>
                    {copiedDay === step.dayOffset
                      ? uiLang === 'ru'
                        ? 'Скопировано'
                        : uiLang === 'az'
                          ? 'Kopyalandı'
                          : 'Copied'
                      : uiLang === 'ru'
                        ? 'Копировать'
                        : uiLang === 'az'
                          ? 'Kopyala'
                          : 'Copy'}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
