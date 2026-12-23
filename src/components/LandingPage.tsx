import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Check,
  FileText,
  Globe,
  Mic,
  Moon,
  Sun,
} from 'lucide-react';
import type { ThemeMode, UiLanguage } from '../types.ts';
import bakuSkylineImg from '../assets/images/baku_career_skyline_1796256060710.jpg';
import nigarPortraitImg from '../assets/images/nigar_headhunter_portrait_1796256061080.jpg';
import bakuDeskImg from '../assets/images/baku_executive_desk_1797989210627.jpg';

interface LandingPageProps {
  uiLang: UiLanguage;
  theme: ThemeMode;
  isSignedIn: boolean;
  guestRemaining: number;
  guestLimit: number;
  onChangeLang: (lang: UiLanguage) => void;
  onToggleTheme: () => void;
  onOpenApp: () => void;
  onStartDemo: () => void;
  onStartVoiceTrial: () => void;
  onGoogleSignIn: () => void;
}

const COPY: Record<
  UiLanguage,
  {
    navCapabilities: string;
    navMarket: string;
    navWorkflow: string;
    navAccess: string;
    openApp: string;
    heroKicker: string;
    heroTitle: string;
    heroSubtitle: string;
    heroPrimary: string;
    heroSecondary: string;
    heroSignInNote: string;
    heroSignInBtn: string;
    stats: { value: string; label: string }[];
    capTitle: string;
    capSubtitle: string;
    caps: { num: string; title: string; desc: string }[];
    marketTitle: string;
    marketSubtitle: string;
    sectors: { name: string; roles: string; band: string; cities: string }[];
    workflowTitle: string;
    steps: { num: string; title: string; desc: string }[];
    accessTitle: string;
    accessSubtitle: string;
    guestPlanTitle: string;
    guestPlanMeta: string;
    guestItems: string[];
    guestBtn: string;
    accountPlanTitle: string;
    accountPlanMeta: string;
    accountItems: string[];
    accountBtn: string;
    footerNote: string;
    backToTop: string;
  }
> = {
  az: {
    navCapabilities: 'İmkanlar',
    navMarket: 'Bakı və MDB',
    navWorkflow: 'Necə işləyir',
    navAccess: 'Başlanğıc',
    openApp: 'Tətbiqi aç',
    heroKicker: 'Bakı və MDB bazarı üçün AI karyera agenti',
    heroTitle: 'CV-dən müsahibə təklifinə qədər tək iş məkanı',
    heroSubtitle:
      'İstənilən vakansiyaya uyğun ATS CV, müşayiət məktubu və HR məktubu hazırlayın, LinkedIn profilinizi gücləndirin və səsli müsahibə məşqlərini yüklənə bilən hesabatla tamamlayın.',
    heroPrimary: 'Pulsuz sınağa başla',
    heroSecondary: 'Demo məkanı aç',
    heroSignInNote: 'Bulud sinxronizasiyası, Gmail və Calendar üçün',
    heroSignInBtn: 'Google ilə daxil ol',
    stats: [
      { value: 'AZ / RU / EN', label: 'Tam üçdilli iş mühiti' },
      { value: '1 Klik', label: 'CV + məktub + HR e-poçt dəsti' },
      { value: '4 Şəhər', label: 'Bakı, Tbilisi, Almatı, Uzaqdan' },
      { value: 'Səsli məşq', label: 'WPM, söz-parazit və hesabat' },
    ],
    capTitle: 'İş axtarışını sürətləndirən əsas alətlər',
    capSubtitle:
      'Hər bir bölmə Bakı və regional işəgötürənlərin real gözləntilərinə uyğun qurulub.',
    caps: [
      {
        num: '01.',
        title: 'Bir kliklə müraciət dəsti',
        desc: 'Vakansiya seçildikdə hədəflənmiş ATS CV xülasəsi, müşayiət məktubu və göndərməyə hazır HR e-poçt qaralaması birlikdə yaradılır.',
      },
      {
        num: '02.',
        title: 'LinkedIn başlığı və profil optimizasiyası',
        desc: 'Rekruter axtarışları üçün üçdilli başlıqlar, About mətni və təcrübə bəndləri hazırlanır və birbaşa kopyalanır.',
      },
      {
        num: '03.',
        title: 'Bakı və MDB bazar göstəriciləri',
        desc: 'Bank, telekom, enerji, e-ticarət və IT sektorları üzrə AZN net və USD maaş aralığı, işə qəbul mərhələləri və əsas bacarıqlar.',
      },
      {
        num: '04.',
        title: 'Səsli müsahibə və yüklənə bilən hesabat',
        desc: 'Sual-cavab zamanı temp və doldurucu sözlər izlənir, sonda isə PDF kimi çap edilə bilən və ya Markdown olaraq yüklənən məşq hesabatı verilir.',
      },
    ],
    marketTitle: 'Regional əmək bazarı üzrə bələdçi',
    marketSubtitle:
      'Cari gözləntiləri anlamaq üçün sektor və rol üzrə tipik aylıq maaş aralığı.',
    sectors: [
      { name: 'Fintech və Bankçılıq', roles: 'Product, Data, Backend', band: '2 800 – 6 500 AZN net', cities: 'Bakı · Almatı' },
      { name: 'Telekom və Rəqəmsal', roles: 'Analytics, PM, QA Lead', band: '2 400 – 5 400 AZN net', cities: 'Bakı · Tbilisi' },
      { name: 'Enerji və Sənaye', roles: 'Project, HSE, Engineering', band: '3 200 – 7 800 AZN net', cities: 'Bakı · Region' },
      { name: 'IT və Məhsul Şirkətləri', roles: 'Full-Stack, DevOps, Design', band: '$2 200 – $5 500', cities: 'Uzaqdan MDB / Aİ' },
    ],
    workflowTitle: 'İlk nəticəyə 3 sadə addımda çatın',
    steps: [
      { num: '01', title: 'Qonaq kimi sınaqdan keçirin', desc: 'Qeydiyyat olmadan demo məkanı açın və ya pulsuz sınaq haqqınızla ilk sənəd və hesabatınızı yaradın.' },
      { num: '02', title: 'Hədəf vakansiya əlavə edin', desc: 'Vakansiyanı yadda saxlayın və bir kliklə uyğunlaşdırılmış CV, məktub və HR yazışmasını hazırlayın.' },
      { num: '03', title: 'Məşq edin və göndərin', desc: 'Səsli müsahibə hesabatınızı yükləyin, sonra bulud sinxronu və Gmail üçün Google ilə daxil olun.' },
    ],
    accessTitle: 'İstədiyiniz kimi başlayın',
    accessSubtitle: 'Əvvəlcə alətləri pulsuz yoxlayın, hazır olduqda hesabınızı qoşun.',
    guestPlanTitle: 'Pulsuz qonaq sınağı',
    guestPlanMeta: 'Qeydiyyat tələb olunmur',
    guestItems: [
      'Tam nümunə demo iş məkanı',
      '3 pulsuz sınaq generasiyası (Müraciət dəsti, LinkedIn)',
      'Səsli müsahibə və yüklənə bilən hesabat',
      'Brauzerdə lokal yadda saxlama',
    ],
    guestBtn: 'Qonaq kimi başla',
    accountPlanTitle: 'Google hesabı ilə tam giriş',
    accountPlanMeta: 'Bulud sinxronu və inteqrasiyalar',
    accountItems: [
      'Bütün cihazlarda Firestore sinxronizasiyası',
      'Süni intellektlə limitsiz CV və müsahibə qiymətləndirməsi',
      'Gmail göndərişləri və Google Calendar planlayıcısı',
      'İstənilən vaxt bütün məlumatların tam silinməsi',
    ],
    accountBtn: 'Google ilə daxil ol',
    footerNote: 'NIGAR — Bakı və MDB bazarı üçün karyera məkanı.',
    backToTop: 'Yuxarı',
  },
  ru: {
    navCapabilities: 'Возможности',
    navMarket: 'Баку и СНГ',
    navWorkflow: 'Как это работает',
    navAccess: 'Доступ',
    openApp: 'Открыть приложение',
    heroKicker: 'AI-карьерный агент для рынка Баку и СНГ',
    heroTitle: 'От резюме до оффера в одном рабочем пространстве',
    heroSubtitle:
      'Готовьте ATS-резюме, сопроводительные письма и HR-сообщения под любую вакансию, усиливайте профиль LinkedIn и проходите голосовые интервью с выгрузкой отчёта.',
    heroPrimary: 'Начать бесплатный тест',
    heroSecondary: 'Открыть демо',
    heroSignInNote: 'Для облачной синхронизации, Gmail и Calendar',
    heroSignInBtn: 'Войти через Google',
    stats: [
      { value: 'AZ / RU / EN', label: 'Трёхъязычный интерфейс' },
      { value: '1 клик', label: 'CV + письмо + черновик HR' },
      { value: '4 города', label: 'Баку, Тбилиси, Алматы, Удалённо' },
      { value: 'Голос', label: 'Темп речи, филлеры и отчёт' },
    ],
    capTitle: 'Ключевые инструменты для поиска работы',
    capSubtitle:
      'Каждый модуль адаптирован под требования работодателей в Азербайджане и СНГ.',
    caps: [
      {
        num: '01.',
        title: 'Комплект отклика в один клик',
        desc: 'Из любой сохранённой или найденной вакансии собираются адаптированное резюме, сопроводительное письмо и готовый черновик письма рекрутеру.',
      },
      {
        num: '02.',
        title: 'Оптимизатор LinkedIn и заголовков',
        desc: 'Создаёт три варианта заголовка, текст About и сильные достижения для поиска рекрутеров с быстрым копированием.',
      },
      {
        num: '03.',
        title: 'Аналитика рынка Баку и СНГ',
        desc: 'Актуальные вилки в AZN net и USD, крупнейшие сектора, этапы интервью и востребованные навыки по городам.',
      },
      {
        num: '04.',
        title: 'Голосовые интервью и скачиваемый отчёт',
        desc: 'Тренажёр отслеживает темп (WPM) и слова-паразиты, а в конце формирует отчёт коуча в Markdown или для печати в PDF.',
      },
    ],
    marketTitle: 'Ориентиры регионального рынка',
    marketSubtitle:
      'Типичные ежемесячные вилки компенсаций по ключевым индустриям.',
    sectors: [
      { name: 'Финтех и банки', roles: 'Product, Data, Backend', band: '2 800 – 6 500 AZN net', cities: 'Баку · Алматы' },
      { name: 'Телеком и цифровые сервисы', roles: 'Analytics, PM, QA Lead', band: '2 400 – 5 400 AZN net', cities: 'Баку · Тбилиси' },
      { name: 'Энергетика и индустрия', roles: 'Project, HSE, Engineering', band: '3 200 – 7 800 AZN net', cities: 'Баку · Регион' },
      { name: 'IT и продуктовые компании', roles: 'Full-Stack, DevOps, Design', band: '$2 200 – $5 500', cities: 'Удалённо СНГ / ЕС' },
    ],
    workflowTitle: 'Три шага до первого результата',
    steps: [
      { num: '01', title: 'Попробуйте без регистрации', desc: 'Откройте демо-пространство или используйте бесплатный гостевой лимит на первые генерации.' },
      { num: '02', title: 'Добавьте целевую вакансию', desc: 'Сохраните роль и соберите полный комплект отклика в одном окне.' },
      { num: '03', title: 'Отрепетируйте и отправьте', desc: 'Скачайте отчёт по голосовой тренировке и войдите через Google для синхронизации и Gmail.' },
    ],
    accessTitle: 'Начните в удобном формате',
    accessSubtitle: 'Сначала проверьте инструменты бесплатно, затем подключите аккаунт.',
    guestPlanTitle: 'Бесплатный гостевой тест',
    guestPlanMeta: 'Без входа в аккаунт',
    guestItems: [
      'Полное демо-пространство с примерами',
      '3 бесплатные генерации (комплект отклика, LinkedIn)',
      'Голосовой тренажёр и экспорт отчёта',
      'Локальное сохранение в браузере',
    ],
    guestBtn: 'Начать как гость',
    accountPlanTitle: 'Полный доступ через Google',
    accountPlanMeta: 'Облако и интеграции',
    accountItems: [
      'Синхронизация профиля, резюме и чатов в Firestore',
      'Расширенный AI-разбор ответов и генерация CV',
      'Отправка писем через Gmail и слоты в Calendar',
      'Полное удаление данных в один клик',
    ],
    accountBtn: 'Войти через Google',
    footerNote: 'NIGAR — карьерная платформа для Баку и СНГ.',
    backToTop: 'Наверх',
  },
  en: {
    navCapabilities: 'Capabilities',
    navMarket: 'Baku & CIS',
    navWorkflow: 'How It Works',
    navAccess: 'Access',
    openApp: 'Open App',
    heroKicker: 'Career agent for Baku and CIS markets',
    heroTitle: 'One calm workspace from tailored CV to signed offer',
    heroSubtitle:
      'Build an ATS resume, cover letter, and HR email from any job in one click, sharpen your LinkedIn profile, and finish live voice mock interviews with a downloadable coaching report.',
    heroPrimary: 'Start Free Guest Trial',
    heroSecondary: 'Explore Sample Demo',
    heroSignInNote: 'For cloud sync, Gmail outreach, and Calendar',
    heroSignInBtn: 'Sign in with Google',
    stats: [
      { value: 'AZ / RU / EN', label: 'Full trilingual workspace' },
      { value: '1 Click', label: 'CV + cover letter + HR email' },
      { value: '4 Hubs', label: 'Baku, Tbilisi, Almaty, Remote' },
      { value: 'Voice Coach', label: 'WPM, fillers & exportable report' },
    ],
    capTitle: 'Built around real hiring workflows',
    capSubtitle:
      'Every tool reflects how employers across Azerbaijan and CIS screen, interview, and negotiate.',
    caps: [
      {
        num: '01.',
        title: 'One-click job application kit',
        desc: 'Pick any saved or searched listing to generate a role-tailored CV version, a concise cover letter, and a ready-to-review recruiter email draft together.',
      },
      {
        num: '02.',
        title: 'LinkedIn profile and headline optimizer',
        desc: 'Generate recruiter-searchable headlines, an About summary, and quantified experience bullets in Azerbaijani, Russian, or English.',
      },
      {
        num: '03.',
        title: 'Deeper Baku and CIS market intelligence',
        desc: 'Compare AZN net and USD salary bands, sector hiring peaks, interview loops, and top skills across Baku, Tbilisi, Almaty, and remote roles.',
      },
      {
        num: '04.',
        title: 'Voice mock interviews with coaching reports',
        desc: 'Practice spoken answers with live pace (WPM) and filler-word feedback, then download a structured Markdown report or print directly to PDF.',
      },
    ],
    marketTitle: 'Regional market benchmarks at a glance',
    marketSubtitle:
      'Typical monthly compensation bands across the highest-activity sectors.',
    sectors: [
      { name: 'Fintech & Banking', roles: 'Product, Data, Backend', band: '2,800 – 6,500 AZN net', cities: 'Baku · Almaty' },
      { name: 'Telecom & Digital', roles: 'Analytics, PM, QA Lead', band: '2,400 – 5,400 AZN net', cities: 'Baku · Tbilisi' },
      { name: 'Energy & Industrial', roles: 'Project, HSE, Engineering', band: '3,200 – 7,800 AZN net', cities: 'Baku · Regional' },
      { name: 'Tech & Product', roles: 'Full-Stack, DevOps, Design', band: '$2,200 – $5,500', cities: 'Remote CIS / EU' },
    ],
    workflowTitle: 'Go from blank page to ready application',
    steps: [
      { num: '01', title: 'Try as a guest first', desc: 'Open the populated sample workspace or spend your free guest trial runs before creating an account.' },
      { num: '02', title: 'Target a real vacancy', desc: 'Save a listing and produce a tailored CV, cover letter, and HR email draft in a single step.' },
      { num: '03', title: 'Rehearse and sync', desc: 'Download your voice coaching report, then sign in with Google for cloud sync, Gmail, and Calendar.' },
    ],
    accessTitle: 'Try first, sign in when ready',
    accessSubtitle: 'Test core tools locally without friction, then sync across devices.',
    guestPlanTitle: 'Free Guest Trial',
    guestPlanMeta: 'No sign-in required',
    guestItems: [
      'Full interactive sample workspace',
      '3 free trial runs (Application Kit & LinkedIn Optimizer)',
      'Voice mock interviews with downloadable report',
      'Local browser storage only',
    ],
    guestBtn: 'Continue as Guest',
    accountPlanTitle: 'Signed-In Workspace',
    accountPlanMeta: 'Cloud sync & integrations',
    accountItems: [
      'Automatic Firestore sync across devices',
      'Live Gemini coaching, CV tailoring, and search',
      'Direct Gmail outreach & Google Calendar scheduling',
      'One-click complete data deletion',
    ],
    accountBtn: 'Sign in with Google',
    footerNote: 'NIGAR — Career headquarters for Baku and CIS professionals.',
    backToTop: 'Back to top',
  },
};

export const LandingPage: React.FC<LandingPageProps> = ({
  uiLang,
  theme,
  isSignedIn,
  guestRemaining,
  guestLimit,
  onChangeLang,
  onToggleTheme,
  onOpenApp,
  onStartDemo,
  onStartVoiceTrial,
  onGoogleSignIn,
}) => {
  const c = COPY[uiLang];
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  return (
    <div
      id="top"
      className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col"
    >
      {/* Top Bar Contract: Brand wordmark — 4 nav links — 1 primary action */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            NIGAR
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {c.navCapabilities}
            </a>
            <a
              href="#market"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {c.navMarket}
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {c.navWorkflow}
            </a>
            <a
              href="#access"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {c.navAccess}
            </a>
          </nav>

          <button
            id="landing-header-open-app-btn"
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <span>{c.openApp}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12 sm:pb-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-teal-800 dark:text-teal-300">
                {c.heroKicker}
              </div>

              <h1
                className="font-display font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] max-w-xl"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                {c.heroTitle}
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {c.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  id="landing-hero-start-trial-btn"
                  type="button"
                  onClick={onOpenApp}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{c.heroPrimary}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  id="landing-hero-demo-btn"
                  type="button"
                  onClick={onStartDemo}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-300 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{c.heroSecondary}</span>
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {isSignedIn
                    ? uiLang === 'ru'
                      ? 'Аккаунт подключён'
                      : uiLang === 'az'
                      ? 'Hesab qoşulub'
                      : 'Signed in'
                    : `${guestRemaining}/${guestLimit} ${
                        uiLang === 'ru'
                          ? 'гостевых попыток'
                          : uiLang === 'az'
                          ? 'qonaq sınağı'
                          : 'guest trial runs left'
                      }`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{c.heroSignInNote}</span>
                {!isSignedIn && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                    >
                      {c.heroSignInBtn}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[300px] lg:min-h-[420px]">
              {!heroImgFailed ? (
                <img
                  src={bakuSkylineImg}
                  alt="Baku modern business skyline overlooking the Caspian Sea"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950" />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
              />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-md overflow-hidden border border-white/25 bg-slate-800 shrink-0">
                    {!portraitFailed ? (
                      <img
                        src={nigarPortraitImg}
                        alt="Nigar career advisor portrait"
                        referrerPolicy="no-referrer"
                        onError={() => setPortraitFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-display font-bold text-teal-300">
                        N
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      Nigar
                    </div>
                    <div className="text-xs text-slate-300 truncate">
                      {uiLang === 'ru'
                        ? 'Резюме · Вакансии · Интервью · Переговоры'
                        : uiLang === 'az'
                        ? 'CV · Vakansiyalar · Müsahibə · Maaş'
                        : 'CV · Jobs · Voice Prep · Negotiation'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartVoiceTrial}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Mic className="w-3.5 h-3.5 text-teal-700" />
                  <span>
                    {uiLang === 'ru'
                      ? 'Голосовой тест'
                      : uiLang === 'az'
                      ? 'Səsli sınaq'
                      : 'Try Voice'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Full-width 4-column Strip below hero */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800">
            {c.stats.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                  {item.value}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Bento */}
        <section
          id="capabilities"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {c.capTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                {c.capSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[260px]">
                {!deskImgFailed ? (
                  <img
                    src={bakuDeskImg}
                    alt="Minimalist executive desk overlooking the Caspian Sea with tailored CV"
                    referrerPolicy="no-referrer"
                    onError={() => setDeskImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-center text-sm text-slate-500">
                    Baku Career Studio
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {c.caps.map((cap, idx) => {
                  const Icon =
                    idx === 0
                      ? Briefcase
                      : idx === 1
                      ? FileText
                      : idx === 2
                      ? Globe
                      : Mic;
                  return (
                    <div
                      key={cap.num}
                      className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>{cap.num}</span>
                        <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                          {cap.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {cap.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Baku & CIS Market Strip */}
        <section
          id="market"
          className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {c.marketTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                {c.marketSubtitle}
              </p>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
              {c.sectors.map((sec) => (
                <div
                  key={sec.name}
                  className="py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-baseline"
                >
                  <div className="md:col-span-4 text-sm font-semibold text-slate-950 dark:text-white">
                    {sec.name}
                  </div>
                  <div className="md:col-span-3 text-xs text-slate-600 dark:text-slate-400">
                    {sec.roles}
                  </div>
                  <div className="md:col-span-3 font-mono text-sm font-semibold tabular-nums text-teal-800 dark:text-teal-300">
                    {sec.band}
                  </div>
                  <div className="md:col-span-2 text-xs text-slate-500 dark:text-slate-400 md:text-right">
                    {sec.cities}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section
          id="workflow"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {c.workflowTitle}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {c.steps.map((s) => (
                <div key={s.num} className="space-y-2.5 pt-4 border-t border-slate-300 dark:border-slate-700">
                  <div className="font-mono text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                    {s.num}
                  </div>
                  <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                    {s.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Guest Trial vs Signed-In */}
        <section
          id="access"
          className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {c.accessTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                {c.accessSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <div className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-display font-bold text-slate-950 dark:text-white">
                      {c.guestPlanTitle}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {c.guestPlanMeta}
                    </p>
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {c.guestItems.map((it) => (
                      <li key={it} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={onOpenApp}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-md border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {c.guestBtn}
                </button>
              </div>

              <div className="p-6 rounded-lg border border-teal-700/40 dark:border-teal-500/40 bg-white dark:bg-slate-900 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-display font-bold text-slate-950 dark:text-white">
                      {c.accountPlanTitle}
                    </h3>
                    <p className="text-xs text-teal-800 dark:text-teal-300 mt-0.5">
                      {c.accountPlanMeta}
                    </p>
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {c.accountItems.map((it) => (
                      <li key={it} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={isSignedIn ? onOpenApp : onGoogleSignIn}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-md text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
                >
                  {isSignedIn ? c.openApp : c.accountBtn}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900 dark:text-white">
              NIGAR
            </span>
            <span aria-hidden="true">·</span>
            <span>{c.footerNote}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1 p-0.5 rounded bg-slate-100 dark:bg-slate-800">
              {(['az', 'ru', 'en'] as UiLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-2 py-1 text-[11px] font-semibold uppercase rounded transition-colors ${
                    uiLang === code
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            <a
              href="#top"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              {c.backToTop}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
