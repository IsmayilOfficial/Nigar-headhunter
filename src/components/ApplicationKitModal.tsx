import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Mail,
  MessageSquareText,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  EmailDraft,
  GeneratedDocument,
  JobListing,
  UiLanguage,
} from '../types.ts';
import { apiJson } from '../lib/apiClient.ts';
import { consumeGuestTrial, getGuestTrialState } from '../lib/guestTrial.ts';

interface ApplicationKitModalProps {
  open: boolean;
  uiLang: UiLanguage;
  job: JobListing | null;
  profile: CandidateProfile;
  isSignedIn: boolean;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onSaveDocument: (doc: GeneratedDocument) => void;
  onSaveDraft: (draft: EmailDraft) => void;
  onCompleteApplyLoop?: (payload: {
    job: JobListing;
    cvDocId: string;
    cvVersionId: string;
    cvVersionLabel: string;
    markApplied: boolean;
    startFollowUp: boolean;
    emailSubject: string;
    emailTo: string;
  }) => void;
}

interface KitOutput {
  cvTitle: string;
  cvContent: string;
  coverLetterTitle: string;
  coverLetterContent: string;
  emailSubject: string;
  emailBody: string;
  emailTo: string;
  linkedinConnectionNote: string;
  linkedinDm: string;
  linkedinFollowUp: string;
  generatedBy: 'ai' | 'guest_trial';
}

function buildLocalKit(
  job: JobListing,
  profile: CandidateProfile,
  lang: DocLanguage
): KitOutput {
  const fullName = profile.fullName?.trim() || (lang === 'ru' ? 'Кандидат' : lang === 'az' ? 'Namizəd' : 'Candidate');
  const role = job.title || profile.targetRole || 'Specialist';
  const company = job.company || 'Company';
  const location = job.location || profile.location || 'Baku';
  const skills = (profile.skills.length > 0 ? profile.skills : (job.requirements || []).slice(0, 6)).slice(0, 10);
  const topSkills = skills.slice(0, 5).join(', ');
  const reqBullets = (job.requirements || []).slice(0, 4);
  const expYears = profile.yearsOfExperience || '3+';

  if (lang === 'ru') {
    const cvContent = [
      `# ${fullName}`,
      `${role} | ${location}${profile.email ? ` | ${profile.email}` : ''}${profile.phone ? ` | ${profile.phone}` : ''}`,
      '',
      '## Профессиональное резюме',
      `Специалист с опытом ${expYears} лет, нацеленный на позицию **${role}** в **${company}**. Сильная база в: ${topSkills || 'управлении проектами и аналитике'}. Ориентация на измеримый результат и быстрый запуск инициатив на рынке Баку и СНГ.`,
      '',
      '## Ключевые компетенции',
      skills.map((s) => `- ${s}`).join('\n') || '- Аналитика и планирование\n- Кросс-функциональное взаимодействие',
      '',
      '## Соответствие требованиям вакансии',
      reqBullets.length > 0
        ? reqBullets.map((r) => `- Подтверждённый опыт по направлению: ${r}`).join('\n')
        : `- Готовность закрыть ключевые задачи роли ${role} в первые 90 дней.`,
      '',
      '## Опыт работы',
      profile.experience.length > 0
        ? profile.experience
            .slice(0, 3)
            .map(
              (exp) =>
                `### ${exp.role} — ${exp.company} (${exp.startDate} – ${exp.endDate || 'наст. время'})\n${(exp.highlights || []).slice(0, 3).map((a) => `- ${a}`).join('\n') || '- Выполнение ключевых KPI направления.'}`
            )
            .join('\n\n')
        : `### ${profile.targetRole || role}\n- Повышение ключевых метрик продукта/процесса за счёт системного подхода и приоритизации.`,
    ].join('\n');

    const coverLetterContent = [
      `# Сопроводительное письмо — ${company}`,
      '',
      `Здравствуйте, команда найма ${company}!`,
      '',
      `Меня заинтересовала позиция **${role}** (${location}). За ${expYears} лет опыта я выстраивал(а) решения с фокусом на ${topSkills || 'рост и эффективность бизнес-процессов'}.`,
      '',
      reqBullets.length > 0
        ? `В требованиях роли особенно откликаются задачи: ${reqBullets.slice(0, 2).join('; ')}. Я уже решал(а) схожие кейсы и готов(а) принести измеримый результат в первые месяцы работы.`
        : `Буду рад(а) применить свой практический опыт для развития проектов ${company}.`,
      '',
      `С уважением,`,
      `${fullName}`,
      profile.email || '',
    ].join('\n');

    return {
      cvTitle: `${company} — ${role} (CV)`,
      cvContent,
      coverLetterTitle: `${company} — ${role} (Сопроводительное)`,
      coverLetterContent,
      emailTo: '',
      emailSubject: `Отклик на вакансию: ${role} — ${fullName}`,
      emailBody: `Здравствуйте!\n\nНаправляю отклик и адаптированное резюме на позицию ${role} в ${company}.\n\nКлючевой опыт: ${expYears} лет (${topSkills || 'профильная экспертиза'}). Буду рад(а) обсудить, как смогу усилить команду на коротком звонке.\n\nС уважением,\n${fullName}\n${profile.phone || ''}`,
      linkedinConnectionNote: `Здравствуйте! Подался(ась) на роль ${role} в ${company} (${expYears} лет опыта в ${topSkills || 'профильной сфере'}). Буду рад(а) контакту!`.slice(0, 290),
      linkedinDm: `Здравствуйте!\n\nОткликнулся(ась) на вакансию ${role} в ${company}. За ${expYears} лет опыта я фокусировался(ась) на ${topSkills || 'решении бизнес-задач и росте метрик'}.\n\nБуду рад(а) поделиться деталями моего опыта и обсудить, чем смогу помочь команде на коротком 10-минутном созвоне.`,
      linkedinFollowUp: `Здравствуйте! Хотел(а) аккуратно напомнить о своём отклике на позицию ${role} в ${company}. Подскажите, пожалуйста, актуальны ли ещё следующие этапы по вакансии?`,
      generatedBy: 'guest_trial',
    };
  }

  if (lang === 'az') {
    const cvContent = [
      `# ${fullName}`,
      `${role} | ${location}${profile.email ? ` | ${profile.email}` : ''}${profile.phone ? ` | ${profile.phone}` : ''}`,
      '',
      '## Peşəkar xülasə',
      `**${company}** şirkətində **${role}** vəzifəsi üçün uyğunlaşdırılmış profil. ${expYears} il təcrübə və əsas bacarıqlar: ${topSkills || 'layihə idarəetməsi və analitika'}. Ölçülə bilən nəticəyə və effektiv komanda işinə yönəlmişəm.`,
      '',
      '## Əsas bacarıqlar',
      skills.map((s) => `- ${s}`).join('\n') || '- Analitika və planlaşdırma\n- Çoxfunksiyalı əməkdaşlıq',
      '',
      '## Vakansiya tələblərinə uyğunluq',
      reqBullets.length > 0
        ? reqBullets.map((r) => `- Təsdiqlənmiş təcrübə: ${r}`).join('\n')
        : `- İlk 90 gündə ${role} vəzifəsinin əsas hədəflərinə çatmağa hazıram.`,
      '',
      '## İş təcrübəsi',
      profile.experience.length > 0
        ? profile.experience
            .slice(0, 3)
            .map(
              (exp) =>
                `### ${exp.role} — ${exp.company} (${exp.startDate} – ${exp.endDate || 'hazırda'})\n${(exp.highlights || []).slice(0, 3).map((a) => `- ${a}`).join('\n') || '- Əsas KPI göstəricilərinin icrası.'}`
            )
            .join('\n\n')
        : `### ${profile.targetRole || role}\n- Proses və məhsul göstəricilərinin ardıcıl optimizasiyası.`,
    ].join('\n');

    const coverLetterContent = [
      `# Müşayiət məktubu — ${company}`,
      '',
      `Hörmətli ${company} komandası,`,
      '',
      `**${role}** (${location}) vakansiyası ilə yaxından maraqlanıram. ${expYears} illik təcrübəmdə ${topSkills || 'strateji planlaşdırma və icra'} istiqamətində praktik nəticələr əldə etmişəm.`,
      '',
      reqBullets.length > 0
        ? `Xüsusilə bu tələblər təcrübəmə uyğundur: ${reqBullets.slice(0, 2).join('; ')}.`
        : `Təcrübəmi ${company} layihələrinin inkişafına yönəltməkdən məmnun olaram.`,
      '',
      `Hörmətlə,`,
      `${fullName}`,
      profile.email || '',
    ].join('\n');

    return {
      cvTitle: `${company} — ${role} (CV)`,
      cvContent,
      coverLetterTitle: `${company} — ${role} (Müşayiət məktubu)`,
      coverLetterContent,
      emailTo: '',
      emailSubject: `Müraciət: ${role} — ${fullName}`,
      emailBody: `Salam!\n\n${company} şirkətindəki ${role} vakansiyasına müraciətimi və uyğunlaşdırılmış CV-ni təqdim edirəm.\n\nƏsas təcrübə: ${expYears} il (${topSkills || 'sahə üzrə ekspertiza'}). Uyğun vaxtda qısa tanışlıq zənginə hazıram.\n\nHörmətlə,\n${fullName}\n${profile.phone || ''}`,
      linkedinConnectionNote: `Salam! ${company} şirkətində ${role} vakansiyası üzrə müraciət etmişəm (${expYears} il təcrübə: ${topSkills || 'sahə üzrə'}). Əlaqə qurmaqdan məmnun olaram.`.slice(0, 290),
      linkedinDm: `Salam!\n\n${company} şirkətindəki ${role} rolu üzrə müraciət etdim. ${expYears} illik təcrübəmdə əsasən ${topSkills || 'layihələrin icrası və ölçülə bilən nəticələr'} üzərində işləmişəm.\n\nUyğun olsa, komandanıza necə töhfə verə biləcəyimi 10 dəqiqəlik qısa zəngdə müzakirə etməkdən məmnun olaram.`,
      linkedinFollowUp: `Salam! ${company} şirkətindəki ${role} vakansiyası üzrə müraciətimlə bağlı qısa olaraq xatırlatma etmək istədim. Seçim mərhələsi ilə bağlı yenilik varsa paylaşa bilərsinizmi?`,
      generatedBy: 'guest_trial',
    };
  }

  const cvContent = [
    `# ${fullName}`,
    `${role} | ${location}${profile.email ? ` | ${profile.email}` : ''}${profile.phone ? ` | ${profile.phone}` : ''}`,
    '',
    '## Tailored Summary',
    `Results-driven candidate with ${expYears} years of experience targeting **${role}** at **${company}**. Core strengths include ${topSkills || 'cross-functional execution and analytics'}. Focused on measurable impact and fast ramp-up across Baku & CIS markets.`,
    '',
    '## Core Skills',
    skills.map((s) => `- ${s}`).join('\n') || '- Strategy & Execution\n- Stakeholder Management',
    '',
    '## Role Requirement Alignment',
    reqBullets.length > 0
      ? reqBullets.map((r) => `- Demonstrated capability: ${r}`).join('\n')
      : `- Prepared to deliver core ${role} milestones within the first 90 days.`,
    '',
    '## Experience Highlights',
    profile.experience.length > 0
      ? profile.experience
          .slice(0, 3)
          .map(
            (exp) =>
              `### ${exp.role} — ${exp.company} (${exp.startDate} – ${exp.endDate || 'Present'})\n${(exp.highlights || []).slice(0, 3).map((a) => `- ${a}`).join('\n') || '- Delivered key KPI targets on schedule.'}`
          )
          .join('\n\n')
      : `### ${profile.targetRole || role}\n- Improved team efficiency and business metrics through structured prioritization.`,
  ].join('\n');

  const coverLetterContent = [
    `# Cover Letter — ${company}`,
    '',
    `Dear ${company} Hiring Team,`,
    '',
    `I am excited to apply for the **${role}** position (${location}). Over the past ${expYears} years, I have built hands-on experience in ${topSkills || 'delivering measurable business outcomes'}.`,
    '',
    reqBullets.length > 0
      ? `Your focus on ${reqBullets.slice(0, 2).join(' and ')} strongly matches my recent work. I would welcome the chance to contribute immediately.`
      : `I would love to bring my execution focus to ${company} and contribute to your upcoming roadmap.`,
    '',
    `Best regards,`,
    `${fullName}`,
    profile.email || '',
  ].join('\n');

  return {
    cvTitle: `${company} — ${role} (CV)`,
    cvContent,
    coverLetterTitle: `${company} — ${role} (Cover Letter)`,
    coverLetterContent,
    emailTo: '',
    emailSubject: `Application for ${role} — ${fullName}`,
    emailBody: `Hello Hiring Team,\n\nI am sharing my tailored application for the ${role} opening at ${company}.\n\nHighlights: ${expYears} years of experience spanning ${topSkills || 'core role requirements'}. I would be glad to schedule a brief intro call at your convenience.\n\nBest regards,\n${fullName}\n${profile.email ? `${profile.email}\n` : ''}${profile.phone || ''}`,
    linkedinConnectionNote: `Hi! I just applied for ${role} at ${company} (${expYears} yrs in ${topSkills || 'this domain'}). Would love to connect here as well.`.slice(0, 290),
    linkedinDm: `Hi there,\n\nI recently applied for the ${role} opening at ${company}. Over ${expYears} years, I have focused on ${topSkills || 'delivering measurable product and operational outcomes'}.\n\nIf you're open to a brief 10-minute chat, I would welcome sharing how my experience aligns with your team's goals.`,
    linkedinFollowUp: `Hi again — just checking in briefly on my application for ${role} at ${company}. Happy to share any additional work samples or context that might help your review.`,
    generatedBy: 'guest_trial',
  };
}

export const ApplicationKitModal: React.FC<ApplicationKitModalProps> = ({
  open,
  uiLang,
  job,
  profile,
  isSignedIn,
  onClose,
  onGoogleSignIn,
  onSaveDocument,
  onSaveDraft,
  onCompleteApplyLoop,
}) => {
  const [kitLang, setKitLang] = useState<DocLanguage>(uiLang);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [output, setOutput] = useState<KitOutput | null>(null);
  const [activeTab, setActiveTab] = useState<'cv' | 'cover' | 'email' | 'linkedin'>('cv');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [markApplied, setMarkApplied] = useState(true);
  const [startFollowUp, setStartFollowUp] = useState(true);

  const trial = useMemo(() => getGuestTrialState(), [open, output]);

  useEffect(() => {
    setOutput(null);
    setError('');
    setSavedSuccess(false);
    setActiveTab('cv');
    setMarkApplied(true);
    setStartFollowUp(true);
  }, [job?.sourceUrl, open]);

  if (!open || !job) return null;

  const title =
    uiLang === 'ru'
      ? 'Комплект отклика в 1 клик'
      : uiLang === 'az'
      ? '1 kliklə müraciət dəsti'
      : 'One-Click Application Kit';

  const generateBtnLabel =
    uiLang === 'ru'
      ? 'Собрать CV + письмо + Email + LinkedIn DM'
      : uiLang === 'az'
      ? 'CV + məktub + Email + LinkedIn DM yarat'
      : 'Generate CV + Cover + Email + LinkedIn DM';

  const handleGenerate = async () => {
    setError('');
    setSavedSuccess(false);

    if (!isSignedIn) {
      const currentTrial = getGuestTrialState();
      if (currentTrial.exhausted) {
        setError(
          uiLang === 'ru'
            ? 'Гостевой лимит (3/3) исчерпан. Войдите через Google для продолжения с AI.'
            : uiLang === 'az'
            ? 'Pulsuz qonaq limiti (3/3) bitib. AI ilə davam etmək üçün Google ilə daxil olun.'
            : 'Free guest trial limit (3/3) reached. Sign in with Google to continue with live AI.'
        );
        return;
      }
      setGenerating(true);
      await new Promise((r) => window.setTimeout(r, 450));
      consumeGuestTrial();
      setOutput(buildLocalKit(job, profile, kitLang));
      setGenerating(false);
      return;
    }

    const intelContext = job.companyIntel
      ? [
          job.companyIntel.companyOverview
            ? `Company overview: ${job.companyIntel.companyOverview.slice(0, 260)}`
            : '',
          job.companyIntel.cultureAndWorkStyle
            ? `Culture: ${job.companyIntel.cultureAndWorkStyle.slice(0, 220)}`
            : '',
          job.companyIntel.recentSignals?.length
            ? `Recent signals: ${job.companyIntel.recentSignals.slice(0, 2).join('; ')}`
            : '',
        ]
          .filter(Boolean)
          .join(' | ')
      : '';

    setGenerating(true);
    try {
      const [cvRes, coverRes, dmRes] = await Promise.all([
        apiJson<{ document?: GeneratedDocument }>('/api/cv/generate', {
          method: 'POST',
          uiLang,
          body: {
            docType: 'cv',
            language: kitLang,
            profile,
            targetRole: job.title,
            targetCompany: job.company,
            revisionNote: [
              `Tailor specifically for these requirements: ${(job.requirements || []).slice(0, 6).join('; ')}`,
              intelContext,
            ]
              .filter(Boolean)
              .join('\n'),
          },
        }),
        apiJson<{ document?: GeneratedDocument }>('/api/cv/generate', {
          method: 'POST',
          uiLang,
          body: {
            docType: 'cover_letter',
            language: kitLang,
            profile,
            targetRole: job.title,
            targetCompany: job.company,
            revisionNote: [
              `Focus on why candidate fits ${job.company} (${job.location}).`,
              intelContext,
            ]
              .filter(Boolean)
              .join('\n'),
          },
        }),
        apiJson<{
          draft?: {
            connectionNote?: string;
            message?: string;
            followUpMessage?: string;
          };
        }>('/api/linkedin/dm', {
          method: 'POST',
          uiLang,
          body: {
            language: kitLang,
            goal: 'hiring_manager',
            company: job.company,
            role: job.title,
            sharedContext: [
              (job.requirements || []).slice(0, 3).join('; '),
              intelContext,
            ]
              .filter(Boolean)
              .join(' | '),
            profile,
            uiLang,
          },
        }).catch(() => null),
      ]);

      const fallback = buildLocalKit(job, profile, kitLang);
      setOutput({
        cvTitle: cvRes.document?.title || fallback.cvTitle,
        cvContent: cvRes.document?.content || fallback.cvContent,
        coverLetterTitle: coverRes.document?.title || fallback.coverLetterTitle,
        coverLetterContent: coverRes.document?.content || fallback.coverLetterContent,
        emailTo: '',
        emailSubject: fallback.emailSubject,
        emailBody: fallback.emailBody,
        linkedinConnectionNote:
          dmRes?.draft?.connectionNote?.trim() || fallback.linkedinConnectionNote,
        linkedinDm: dmRes?.draft?.message?.trim() || fallback.linkedinDm,
        linkedinFollowUp:
          dmRes?.draft?.followUpMessage?.trim() || fallback.linkedinFollowUp,
        generatedBy: 'ai',
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : uiLang === 'ru'
          ? 'Не удалось создать комплект.'
          : uiLang === 'az'
          ? 'Müraciət dəsti yaradıla bilmədi.'
          : 'Failed to generate application kit.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveAll = () => {
    if (!output || !job) return;
    const now = new Date().toISOString();
    const cvId = `kit_cv_${Date.now()}`;
    const cvVersionId = `${cvId}_v1`;
    const coverId = `kit_cover_${Date.now() + 1}`;
    const resolvedEmailTo =
      output.emailTo ||
      `hr@${job.company.toLowerCase().replace(/[^a-z0-9]/g, '') || 'company'}.az`;

    onSaveDocument({
      id: cvId,
      type: 'cv',
      language: kitLang,
      title: output.cvTitle,
      targetRole: job.title,
      targetCompany: job.company,
      content: output.cvContent,
      createdAt: now,
      activeVersionId: cvVersionId,
      versions: [
        {
          id: cvVersionId,
          versionNumber: 1,
          label: job.company ? `${job.company} · v1` : 'v1',
          content: output.cvContent,
          targetRole: job.title,
          targetCompany: job.company,
          language: kitLang,
          createdAt: now,
          source: output.generatedBy === 'ai' ? 'ai_revision' : 'initial',
        },
      ],
    });
    onSaveDocument({
      id: coverId,
      type: 'cover_letter',
      language: kitLang,
      title: output.coverLetterTitle,
      targetRole: job.title,
      targetCompany: job.company,
      content: output.coverLetterContent,
      createdAt: now,
    });
    onSaveDraft({
      id: `kit_draft_${Date.now()}`,
      to: resolvedEmailTo,
      subject: output.emailSubject,
      body: output.emailBody,
      company: job.company,
      role: job.title,
      attachedDocId: cvId,
      attachedDocTitle: output.cvTitle,
      status: 'pending_confirmation',
      createdAt: now,
    });
    onCompleteApplyLoop?.({
      job,
      cvDocId: cvId,
      cvVersionId,
      cvVersionLabel: `${output.cvTitle} · v1`,
      markApplied,
      startFollowUp,
      emailSubject: output.emailSubject,
      emailTo: resolvedEmailTo,
    });
    setSavedSuccess(true);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const activeContent =
    output == null
      ? ''
      : activeTab === 'cv'
      ? output.cvContent
      : activeTab === 'cover'
      ? output.coverLetterContent
      : activeTab === 'email'
      ? `Subject: ${output.emailSubject}\n\n${output.emailBody}`
      : `[Connection Note (${output.linkedinConnectionNote.length}/300)]\n${output.linkedinConnectionNote}\n\n[Direct Message]\n${output.linkedinDm}\n\n[Follow-Up DM]\n${output.linkedinFollowUp}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-kit-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="app-kit-modal-title"
              className="font-display text-lg font-bold text-slate-950 dark:text-white"
            >
              {title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
              {job.title} · {job.company} · {job.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {uiLang === 'ru' ? 'Язык:' : uiLang === 'az' ? 'Dil:' : 'Language:'}
              </span>
              <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                {(['az', 'ru', 'en'] as DocLanguage[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setKitLang(code)}
                    className={`px-2.5 py-1 text-xs font-semibold uppercase rounded ${
                      kitLang === code
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {!isSignedIn && (
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {trial.remaining}/{trial.limit}{' '}
                  {uiLang === 'ru' ? 'гостевых' : uiLang === 'az' ? 'qonaq sınağı' : 'guest runs'}
                </span>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Google Sign-In
                </button>
              </div>
            )}
          </div>

          {!output && (
            <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg space-y-3 px-4">
              <Sparkles className="w-6 h-6 text-teal-700 dark:text-teal-400 mx-auto" />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                {uiLang === 'ru'
                  ? 'Одним нажатием создадим адаптированное резюме, сопроводительное письмо, HR email и сообщения для LinkedIn.'
                  : uiLang === 'az'
                  ? 'Bir kliklə vakansiyaya uyğun CV, müşayiət məktubu, HR e-poçtu və LinkedIn DM mətnləri hazırlanacaq.'
                  : 'Generate a role-tailored CV, cover letter, HR email draft, and LinkedIn DM pack in one step.'}
              </p>
              {job.companyIntel && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {uiLang === 'ru'
                      ? 'Учтём собранную аналитику о компании и культуре'
                      : uiLang === 'az'
                      ? 'Toplanmış şirkət inteli və mədəniyyət məlumatları daxil ediləcək'
                      : 'Will incorporate saved Company Intel & culture insights'}
                  </span>
                </div>
              )}
              <button
                id="generate-application-kit-btn"
                type="button"
                disabled={generating}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{generating ? '...' : generateBtnLabel}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
              <span>{error}</span>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="px-3 py-1 rounded bg-teal-700 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Google Sign-In
                </button>
              )}
            </div>
          )}

          {output && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                  <button
                    type="button"
                    onClick={() => setActiveTab('cv')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded ${
                      activeTab === 'cv'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cover')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded ${
                      activeTab === 'cover'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{uiLang === 'ru' ? 'Письмо' : uiLang === 'az' ? 'Məktub' : 'Cover Letter'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('email')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded ${
                      activeTab === 'email'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>HR Email</span>
                  </button>
                  <button
                    id="kit-tab-linkedin-btn"
                    type="button"
                    onClick={() => setActiveTab('linkedin')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded ${
                      activeTab === 'linkedin'
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    <span>LinkedIn DM</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(activeTab, activeContent)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  {copiedKey === activeTab ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedKey === activeTab
                      ? uiLang === 'ru'
                        ? 'Скопировано'
                        : uiLang === 'az'
                        ? 'Kopyalandı'
                        : 'Copied'
                      : uiLang === 'ru'
                      ? 'Копировать всё'
                      : uiLang === 'az'
                      ? 'Hamısını kopyala'
                      : 'Copy'}
                  </span>
                </button>
              </div>

              {activeTab === 'linkedin' ? (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-0.5">
                  <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {uiLang === 'ru'
                          ? 'Заметка при добавлении в контакты'
                          : uiLang === 'az'
                          ? 'Əlaqə sorğusu qeydi'
                          : 'Connection Request Note'}{' '}
                        <span className="font-mono tabular-nums text-slate-500">
                          ({output.linkedinConnectionNote.length}/300)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy('li_note', output.linkedinConnectionNote)
                        }
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                      >
                        {copiedKey === 'li_note' ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedKey === 'li_note'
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
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {output.linkedinConnectionNote}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {uiLang === 'ru'
                          ? 'Сообщение нанимающему менеджеру'
                          : uiLang === 'az'
                          ? 'İşəgötürən menecerə DM'
                          : 'Hiring Manager Direct Message'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('li_dm', output.linkedinDm)}
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                      >
                        {copiedKey === 'li_dm' ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedKey === 'li_dm'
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
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {output.linkedinDm}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {uiLang === 'ru'
                          ? 'Повторный пинг (через 5–7 дней)'
                          : uiLang === 'az'
                          ? 'İzləmə mesajı (5–7 gün sonra)'
                          : 'Follow-Up DM (5–7 days later)'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy('li_followup', output.linkedinFollowUp)
                        }
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                      >
                        {copiedKey === 'li_followup' ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedKey === 'li_followup'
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
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {output.linkedinFollowUp}
                    </p>
                  </div>
                </div>
              ) : (
                <pre className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto">
                  {activeContent}
                </pre>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    id="appkit-mark-applied-checkbox"
                    type="checkbox"
                    checked={markApplied}
                    onChange={(e) => setMarkApplied(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-teal-700 focus:ring-teal-700"
                  />
                  <span>
                    {uiLang === 'ru'
                      ? 'Отметить «Отклик отправлен» и привязать CV'
                      : uiLang === 'az'
                      ? '«Müraciət edildi» et və CV-ni bağla'
                      : 'Mark job as Applied & link CV'}
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    id="appkit-start-followup-checkbox"
                    type="checkbox"
                    checked={startFollowUp}
                    onChange={(e) => setStartFollowUp(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-teal-700 focus:ring-teal-700"
                  />
                  <span>
                    {uiLang === 'ru'
                      ? 'Запустить трекер follow-up (3/7/14 дней)'
                      : uiLang === 'az'
                      ? '3/7/14 günlük izləmə cədvəlini başlat'
                      : 'Start Day 3/7/14 follow-up tracker'}
                  </span>
                </label>
              </div>

              {savedSuccess && (
                <div
                  data-testid="appkit-saved-success"
                  className="text-xs font-medium text-teal-800 dark:text-teal-300"
                >
                  {uiLang === 'ru'
                    ? 'Сохранено: документы, черновик, статус отклика и follow-up обновлены.'
                    : uiLang === 'az'
                    ? 'Yadda saxlandı: sənədlər, qaralama, müraciət statusu və izləmə yeniləndi.'
                    : 'Saved: documents, draft, job status, and follow-up loop updated.'}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
          >
            {uiLang === 'ru' ? 'Закрыть' : uiLang === 'az' ? 'Bağla' : 'Close'}
          </button>

          {output && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {uiLang === 'ru' ? 'Обновить' : uiLang === 'az' ? 'Yenilə' : 'Regenerate'}
              </button>
              <button
                type="button"
                onClick={handleSaveAll}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md"
              >
                {uiLang === 'ru'
                  ? 'Сохранить всё в рабочее пространство'
                  : uiLang === 'az'
                  ? 'Hamısını yadda saxla'
                  : 'Save All to Workspace'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
