import React, { useEffect, useState } from 'react';
import { Check, Copy, FileText, Plus } from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  EmailDraft,
  JobListing,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

export type FollowUpTemplateScenario =
  | 'post_application'
  | 'post_interview'
  | 'gentle_nudge'
  | 'offer_clarification';

interface FollowUpTemplatesCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
  onAddDraft: (draft: EmailDraft) => void;
  onDraftAdded?: () => void;
}

function generateTemplate(params: {
  scenario: FollowUpTemplateScenario;
  lang: DocLanguage;
  company: string;
  role: string;
  candidateName: string;
}): { subject: string; body: string } {
  const company =
    params.company.trim() ||
    (params.lang === 'az'
      ? '[Şirkət]'
      : params.lang === 'ru'
      ? '[Компания]'
      : '[Company]');
  const role =
    params.role.trim() ||
    (params.lang === 'az'
      ? '[Vəzifə]'
      : params.lang === 'ru'
      ? '[Должность]'
      : '[Role]');
  const name =
    params.candidateName.trim() ||
    (params.lang === 'az'
      ? '[Adınız]'
      : params.lang === 'ru'
      ? '[Ваше имя]'
      : '[Your Name]');

  if (params.lang === 'az') {
    switch (params.scenario) {
      case 'post_application':
        return {
          subject: `${role} müraciəti ilə bağlı izləmə — ${name}`,
          body: `Hörmətli ${company} işə qəbul komandası,\n\nKeçən həftə ${role} vakansiyası üzrə müraciətimi və CV-mi göndərmişdim. Komandanıza qoşulmağa böyük marağım var və təcrübəmin bu vəzifəyə uyğunluğunu məmnuniyyətlə qısa müsahibədə bölüşərdim.\n\nƏlavə məlumat və ya sənəd lazım olarsa, mənə yazmağınız kifayətdir.\n\nHörmətlə,\n${name}`,
        };
      case 'post_interview':
        return {
          subject: `Müsahibəyə görə təşəkkür edirəm — ${role} (${company})`,
          body: `Hörmətli ${company} komandası,\n\n${role} vəzifəsi üzrə bu günkü müsahibə və vaxtınız üçün təşəkkür edirəm. Görüş zamanı müzakirə etdiyimiz layihələr və komanda məqsədləri mənim marağımı daha da artırdı.\n\nNövbəti mərhələlər barədə xəbərlərinizi gözləyirəm.\n\nHörmətlə,\n${name}`,
        };
      case 'gentle_nudge':
        return {
          subject: `Yenidən əlaqə: ${role} vakansiyası — ${name}`,
          body: `Hörmətli ${company} komandası,\n\n${role} vakansiyası üzrə əvvəlki müraciətimlə bağlı qısa xatırlatma etmək istədim. Hazırda seçimin hansı mərhələdə olduğunu və növbəti addımları paylaşa bilsəniz, çox minnətdar olaram.\n\nVaxtınız üçün təşəkkür edirəm.\n\nHörmətlə,\n${name}`,
        };
      case 'offer_clarification':
        return {
          subject: `${role} təklifi ilə bağlı dəqiqləşdirmə — ${name}`,
          body: `Hörmətli ${company} komandası,\n\n${role} vəzifəsi üzrə iş təklifinizə görə təşəkkür edirəm — komandaya qoşulmaq perspektivi məni çox sevindirir.\n\nQərarımı təsdiqləməzdən əvvəl əsas əmək haqqı, bonus strukturu və sınaq müddəti üzrə şərtləri qısa zəng və ya e-poçtla dəqiqləşdirmək istərdim. Uyğun vaxtınızı bildirə bilərsinizmi?\n\nHörmətlə,\n${name}`,
        };
    }
  }

  if (params.lang === 'ru') {
    switch (params.scenario) {
      case 'post_application':
        return {
          subject: `Follow-up по отклику на позицию ${role} — ${name}`,
          body: `Здравствуйте, команда ${company},\n\nНеделю назад я отправил(а) резюме на вакансию «${role}». Позиция мне очень интересна, и я буду рад(а) кратко обсудить, как мой опыт поможет в решении задач вашей команды.\n\nЕсли потребуются дополнительные детали или портфолио, с удовольствием поделюсь.\n\nС уважением,\n${name}`,
        };
      case 'post_interview':
        return {
          subject: `Спасибо за интервью — ${role} (${company})`,
          body: `Здравствуйте, команда ${company},\n\nБлагодарю за уделённое время и содержательное интервью на позицию «${role}». Задачи, которые мы обсудили, ещё сильнее укрепили мой интерес к роли.\n\nБуду рад(а) оставаться на связи и узнать о следующих шагах.\n\nС уважением,\n${name}`,
        };
      case 'gentle_nudge':
        return {
          subject: `Короткое уточнение: вакансия ${role} — ${name}`,
          body: `Здравствуйте, команда ${company},\n\nХотелось бы аккуратно напомнить о своём отклике на позицию «${role}». Подскажите, пожалуйста, на каком этапе сейчас находится подбор и актуальны ли сроки по обратной связи?\n\nЗаранее спасибо за время.\n\nС уважением,\n${name}`,
        };
      case 'offer_clarification':
        return {
          subject: `Уточнение условий оффера: ${role} — ${name}`,
          body: `Здравствуйте, команда ${company},\n\nСпасибо за предложение на позицию «${role}» — я рад(а) возможности присоединиться к вашей команде.\n\nПеред финальным подтверждением хотел(а) бы коротко обсудить детали компенсационного пакета (базовый оклад, бонусную часть и формат пересмотра). Подскажите, когда будет удобно созвониться?\n\nС уважением,\n${name}`,
        };
    }
  }

  switch (params.scenario) {
    case 'post_application':
      return {
        subject: `Following up on my ${role} application — ${name}`,
        body: `Dear ${company} Hiring Team,\n\nI applied for the ${role} position last week and wanted to reiterate my strong interest. I would welcome the opportunity to briefly discuss how my background aligns with your team's goals.\n\nPlease let me know if there is any additional information I can share.\n\nBest regards,\n${name}`,
      };
    case 'post_interview':
      return {
        subject: `Thank you for the interview — ${role} at ${company}`,
        body: `Dear ${company} Team,\n\nThank you for taking the time to speak with me today about the ${role} role. Our conversation about your upcoming priorities made me even more excited about the opportunity to contribute.\n\nI look forward to hearing about the next steps.\n\nBest regards,\n${name}`,
      };
    case 'gentle_nudge':
      return {
        subject: `Checking in: ${role} role at ${company} — ${name}`,
        body: `Dear ${company} Team,\n\nI hope your week is going well. I wanted to send a brief follow-up regarding my application for the ${role} position and ask if there are any updates on the timeline.\n\nThank you again for your time and consideration.\n\nBest regards,\n${name}`,
      };
    case 'offer_clarification':
      return {
        subject: `Questions regarding the ${role} offer — ${name}`,
        body: `Dear ${company} Team,\n\nThank you very much for extending the offer for the ${role} position—I am excited about the prospect of joining the team.\n\nBefore finalizing my decision, I would appreciate a brief conversation to clarify base compensation, bonus structure, and review timelines. Please let me know what time works best for you.\n\nBest regards,\n${name}`,
      };
  }
}

export const FollowUpTemplatesCard: React.FC<FollowUpTemplatesCardProps> = ({
  uiLang,
  profile,
  savedJobs,
  onAddDraft,
  onDraftAdded,
}) => {
  const copy = UI_COPY[uiLang].outreach.templates;

  const [selectedJobUrl, setSelectedJobUrl] = useState('');
  const [scenario, setScenario] =
    useState<FollowUpTemplateScenario>('post_application');
  const [templateLang, setTemplateLang] = useState<DocLanguage>(uiLang);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState(profile.targetRole || '');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [addedNotice, setAddedNotice] = useState(false);

  useEffect(() => {
    const generated = generateTemplate({
      scenario,
      lang: templateLang,
      company,
      role,
      candidateName: profile.fullName || '',
    });
    setSubject(generated.subject);
    setBody(generated.body);
  }, [scenario, templateLang, company, role, profile.fullName]);

  const handleSelectSavedJob = (url: string) => {
    setSelectedJobUrl(url);
    const job = savedJobs.find((j) => j.sourceUrl === url);
    if (!job) return;
    setCompany(job.company || '');
    setRole(job.title || '');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddToDrafts = () => {
    if (!subject.trim() || !body.trim()) return;
    const draft: EmailDraft = {
      id: `draft_tpl_${Date.now()}`,
      to: recipientEmail.trim(),
      subject: subject.trim(),
      body: body.trim(),
      company: company.trim() || undefined,
      role: role.trim() || undefined,
      status: 'pending_confirmation',
      createdAt: new Date().toISOString(),
    };
    onAddDraft(draft);
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2500);
    onDraftAdded?.();
  };

  return (
    <section
      id="followup-templates-section"
      aria-labelledby="followup-templates-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-md bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300 shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="followup-templates-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {/* Language Switcher */}
        <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto shrink-0">
          {(['az', 'ru', 'en'] as DocLanguage[]).map((opt) => (
            <button
              key={opt}
              type="button"
              data-testid={`followup-tpl-lang-${opt}`}
              onClick={() => setTemplateLang(opt)}
              className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                templateLang === opt
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {opt.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        {savedJobs.length > 0 && (
          <div className="lg:col-span-4">
            <label
              htmlFor="tpl-saved-job"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.savedJobLabel}
            </label>
            <select
              id="tpl-saved-job"
              value={selectedJobUrl}
              onChange={(e) => handleSelectSavedJob(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            >
              <option value="">{copy.savedJobPlaceholder}</option>
              {savedJobs.map((job) => (
                <option key={job.sourceUrl} value={job.sourceUrl}>
                  {job.company} — {job.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={savedJobs.length > 0 ? 'lg:col-span-4' : 'lg:col-span-6'}>
          <label
            htmlFor="tpl-scenario"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.scenarioLabel}
          </label>
          <select
            id="tpl-scenario"
            value={scenario}
            onChange={(e) =>
              setScenario(e.target.value as FollowUpTemplateScenario)
            }
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="post_application">
              {copy.scenarios.post_application}
            </option>
            <option value="post_interview">
              {copy.scenarios.post_interview}
            </option>
            <option value="gentle_nudge">{copy.scenarios.gentle_nudge}</option>
            <option value="offer_clarification">
              {copy.scenarios.offer_clarification}
            </option>
          </select>
        </div>

        <div className={savedJobs.length > 0 ? 'lg:col-span-4' : 'lg:col-span-6'}>
          <label
            htmlFor="tpl-email"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.emailLabel}
          </label>
          <input
            id="tpl-email"
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder={copy.emailPlaceholder}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-6">
          <label
            htmlFor="tpl-company"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.companyLabel}
          </label>
          <input
            id="tpl-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder={copy.companyPlaceholder}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div className="lg:col-span-6">
          <label
            htmlFor="tpl-role"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.roleLabel}
          </label>
          <input
            id="tpl-role"
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>
      </div>

      {/* Live Editable Subject & Body */}
      <div className="space-y-2.5">
        <div>
          <label
            htmlFor="tpl-subject"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.subjectLabel}
          </label>
          <input
            id="tpl-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-slate-50/70 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>

        <div>
          <label
            htmlFor="tpl-body"
            className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.bodyLabel}
          </label>
          <textarea
            id="tpl-body"
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed bg-slate-50/70 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="text-xs font-medium text-teal-700 dark:text-teal-300">
          {addedNotice ? (
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{copy.addedNotice}</span>
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? copy.copiedBtn : copy.copyBtn}</span>
          </button>
          <button
            id="tpl-add-draft-btn"
            type="button"
            onClick={handleAddToDrafts}
            disabled={!subject.trim() || !body.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{copy.addToDraftsBtn}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
