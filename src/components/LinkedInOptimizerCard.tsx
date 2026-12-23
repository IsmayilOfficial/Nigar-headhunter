import React, { useMemo, useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import type { CandidateProfile, DocLanguage, UiLanguage } from '../types.ts';
import { consumeGuestTrial, getGuestTrialState } from '../lib/guestTrial.ts';

interface LinkedInOptimizerCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  isSignedIn: boolean;
  onGoogleSignIn: () => void;
}

interface OptimizationResult {
  headlines: string[];
  about: string;
  keywords: string[];
  checklist: { label: string; done: boolean }[];
  score: number;
}

function buildLinkedInOptimization(
  profile: CandidateProfile,
  targetRole: string,
  lang: DocLanguage
): OptimizationResult {
  const role = targetRole.trim() || profile.targetRole || 'Product Manager';
  const industry = profile.industry?.trim() || 'Fintech & Digital';
  const years = profile.yearsOfExperience?.trim() || '4+';
  const location = profile.location?.trim() || 'Baku, Azerbaijan';
  const skills =
    profile.skills.length > 0
      ? profile.skills.slice(0, 8)
      : ['Strategy', 'SQL', 'Cross-functional Leadership', 'Analytics', 'Stakeholder Management'];
  const top3 = skills.slice(0, 3).join(' · ');

  const headlines =
    lang === 'ru'
      ? [
          `${role} | ${industry} | ${top3} | ${location}`,
          `Помогаю командам ${industry} расти через продукт и данные | ${role} (${years} лет опыта)`,
          `${role} — запуск цифровых продуктов и KPI-рост | ${skills.slice(0, 2).join(' & ')}`,
        ]
      : lang === 'az'
      ? [
          `${role} | ${industry} | ${top3} | ${location}`,
          `${industry} sahəsində ölçülə bilən nəticə yaradan ${role} | ${years} il təcrübə`,
          `${role} — Məhsul inkişafı, analitika və komanda liderliyi | ${skills.slice(0, 2).join(' & ')}`,
        ]
      : [
          `${role} | ${industry} | ${top3} | ${location}`,
          `${role} driving measurable growth in ${industry} (${years} yrs) | ${skills.slice(0, 2).join(' & ')}`,
          `Building scalable products across Baku & CIS | ${role} · ${top3}`,
        ];

  const about =
    lang === 'ru'
      ? `${role} с опытом ${years} лет в сегменте ${industry} (${location}).\n\nКлючевая специализация: ${skills.slice(0, 5).join(', ')}.\n\nЧем усиливаю команду:\n• Превращаю бизнес-цели в измеримую дорожную карту и понятные KPI\n• Выстраиваю работу между продуктом, разработкой и стейкхолдерами\n• Ориентируюсь на данные, быструю проверку гипотез и прозрачную коммуникацию\n\nОткрыт(а) к предложениям на уровне ${role} (гибрид, офис в Баку или удалённо по СНГ/ЕС).`
      : lang === 'az'
      ? `${industry} sahəsində ${years} il təcrübəyə malik ${role} (${location}).\n\nƏsas istiqamətlər: ${skills.slice(0, 5).join(', ')}.\n\nKomandaya verdiyim dəyər:\n• Biznes hədəflərini ölçülə bilən yol xəritəsinə və KPI-lara çevirirəm\n• Məhsul, texniki komanda və maraqlı tərəflər arasında effektiv koordinasiya qururam\n• Qərarları dataya əsaslanaraq sürətli test və nəticə yönümlü icra edirəm\n\n${role} üzrə yeni imkanlara (Bakı hibrid/ofis və ya uzaqdan MDB/Aİ) açığam.`
      : `${role} with ${years} years of experience in ${industry} (${location}).\n\nCore toolkit: ${skills.slice(0, 5).join(', ')}.\n\nWhat I bring:\n• Turning business goals into clear roadmaps and measurable KPIs\n• Aligning product, engineering, and executive stakeholders across complex launches\n• Shipping iteratively using data-backed prioritization and clear communication\n\nOpen to ${role} opportunities (Baku hybrid/onsite or remote across CIS/EU).`;

  const checklist = [
    { label: lang === 'ru' ? 'Указана целевая роль' : lang === 'az' ? 'Hədəf vəzifə əlavə edilib' : 'Target role defined', done: Boolean(role) },
    { label: lang === 'ru' ? 'Минимум 5 ключевых навыков' : lang === 'az' ? 'Ən azı 5 əsas bacarıq' : 'At least 5 searchable skills', done: profile.skills.length >= 5 },
    { label: lang === 'ru' ? 'Добавлен опыт с достижениями' : lang === 'az' ? 'Nailiyyətli təcrübə əlavə edilib' : 'Experience achievements present', done: profile.experience.length > 0 },
    { label: lang === 'ru' ? 'Указан город / формат работы' : lang === 'az' ? 'Şəhər və iş formatı qeyd olunub' : 'Location & work mode set', done: Boolean(profile.location) },
    { label: lang === 'ru' ? 'Есть контакты / LinkedIn URL' : lang === 'az' ? 'Əlaqə / LinkedIn linki var' : 'Contact email or LinkedIn URL', done: Boolean(profile.email || profile.linkedin) },
  ];

  const score = Math.round(
    (checklist.filter((c) => c.done).length / checklist.length) * 100
  );

  return { headlines, about, keywords: skills, checklist, score };
}

export const LinkedInOptimizerCard: React.FC<LinkedInOptimizerCardProps> = ({
  uiLang,
  profile,
  isSignedIn,
  onGoogleSignIn,
}) => {
  const [roleInput, setRoleInput] = useState(profile.targetRole || '');
  const [lang, setLang] = useState<DocLanguage>(uiLang);
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const trial = useMemo(() => getGuestTrialState(), [result]);

  const handleGenerate = () => {
    setNotice('');
    if (!isSignedIn) {
      const state = getGuestTrialState();
      if (state.exhausted) {
        setNotice(
          uiLang === 'ru'
            ? 'Гостевой лимит (3/3) исчерпан. Войдите через Google для дальнейших генераций.'
            : uiLang === 'az'
            ? 'Pulsuz qonaq limiti (3/3) bitib. Davam etmək üçün Google ilə daxil olun.'
            : 'Guest trial limit (3/3) reached. Sign in with Google to continue.'
        );
        return;
      }
      consumeGuestTrial();
    }
    setResult(buildLinkedInOptimization(profile, roleInput, lang));
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="linkedin-optimizer-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
            {uiLang === 'ru'
              ? 'Оптимизатор LinkedIn и заголовков'
              : uiLang === 'az'
              ? 'LinkedIn başlığı və profil optimizatoru'
              : 'LinkedIn Profile & Headline Optimizer'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {uiLang === 'ru'
              ? 'Генерирует заголовки, раздел About и ключевые слова для поиска рекрутеров в Баку и СНГ.'
              : uiLang === 'az'
              ? 'Bakı və MDB rekruter axtarışları üçün başlıqlar, About mətni və açar sözlər.'
              : 'Generate recruiter-searchable headlines, About summary, and skill keywords for Baku & CIS.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto">
          {(['az', 'ru', 'en'] as DocLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`px-2.5 py-1 text-xs font-semibold uppercase rounded ${
                lang === code
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={roleInput}
          onChange={(e) => setRoleInput(e.target.value)}
          placeholder={
            uiLang === 'ru'
              ? 'Целевая роль (напр. Senior Product Manager)'
              : uiLang === 'az'
              ? 'Hədəf vəzifə (məs. Senior Product Manager)'
              : 'Target role (e.g. Senior Product Manager)'
          }
          className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
        />
        <button
          id="linkedin-optimizer-generate-btn"
          type="button"
          onClick={handleGenerate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {uiLang === 'ru'
              ? 'Сформировать'
              : uiLang === 'az'
              ? 'Hazırla'
              : 'Optimize Profile'}
          </span>
        </button>
      </div>

      {!isSignedIn && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
          <span className="font-mono tabular-nums">
            {trial.remaining}/{trial.limit}{' '}
            {uiLang === 'ru' ? 'гостевых попыток' : uiLang === 'az' ? 'qonaq sınağı qalıb' : 'guest trial runs remaining'}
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

      {notice && (
        <div className="p-3 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="px-2.5 py-1 rounded bg-teal-700 text-white font-semibold whitespace-nowrap shrink-0"
          >
            Google Sign-In
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {uiLang === 'ru'
                ? 'Варианты заголовков LinkedIn'
                : uiLang === 'az'
                ? 'LinkedIn başlıq variantları'
                : 'Recommended Headlines'}
            </span>
            <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
              {result.score}% {uiLang === 'ru' ? 'готовность профиля' : uiLang === 'az' ? 'hazırlıq' : 'profile readiness'}
            </span>
          </div>

          <div className="space-y-2">
            {result.headlines.map((hl, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
              >
                <span>{hl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(`hl_${idx}`, hl)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 whitespace-nowrap shrink-0"
                >
                  {copiedId === `hl_${idx}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === `hl_${idx}` ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                About
              </span>
              <button
                type="button"
                onClick={() => void handleCopy('about', result.about)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300"
              >
                {copiedId === 'about' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId === 'about' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs font-sans text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {result.about}
            </pre>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                {uiLang === 'ru' ? 'Ключевые слова для поиска' : uiLang === 'az' ? 'Axtarış açar sözləri' : 'Search Keywords'}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {result.keywords.join(' · ')}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                {uiLang === 'ru' ? 'Чек-лист готовности' : uiLang === 'az' ? 'Hazırlıq yoxlaması' : 'Readiness Checklist'}
              </div>
              <ul className="space-y-1">
                {result.checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        item.done ? 'text-teal-700 dark:text-teal-400' : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                    <span className={item.done ? '' : 'opacity-70'}>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
