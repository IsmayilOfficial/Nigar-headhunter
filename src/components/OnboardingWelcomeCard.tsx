import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Mic,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { CandidateProfile, UiLanguage, WorkspaceTab } from '../types.ts';

type WorkMode = CandidateProfile['workMode'];

interface OnboardingWelcomeCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  isSignedIn: boolean;
  demoActive: boolean;
  onLoadDemo: () => void;
  onExitDemo: () => void;
  onSaveProfile: (updated: CandidateProfile) => void;
  onGoogleSignIn: () => void;
  onStartVoiceInterview: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  externalWizardOpen?: boolean;
  onExternalWizardClose?: () => void;
  hideInlineBanner?: boolean;
}

const COPY: Record<
  UiLanguage,
  {
    badge: string;
    title: string;
    subtitle: string;
    setupBtn: string;
    demoBtn: string;
    voiceBtn: string;
    signInBtn: string;
    demoBannerTitle: string;
    demoBannerDesc: string;
    exitDemoBtn: string;
    wizardTitle: string;
    stepPrefix: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    roleLabel: string;
    rolePlaceholder: string;
    locationLabel: string;
    expLabel: string;
    skillsLabel: string;
    skillsPlaceholder: string;
    salaryLabel: string;
    salaryPlaceholder: string;
    workModeLabel: string;
    backBtn: string;
    nextBtn: string;
    finishBtn: string;
    workModes: Record<WorkMode, string>;
  }
> = {
  az: {
    badge: 'Sürətli Başlanğıc',
    title: 'Karyera məkanınızı 60 saniyəyə qurun',
    subtitle:
      'Hazır demo nümunəsini dərhal araşdırın, 3 addımda profilinizi qurun və ya canlı səsli müsahibəni sınaqdan keçirin.',
    setupBtn: '3 addımda qur',
    demoBtn: 'Demo məkanı aç',
    voiceBtn: 'Səsli müsahibə',
    signInBtn: 'Bulud sinxronu üçün Google ilə daxil ol',
    demoBannerTitle: 'Demo rejimi aktivdir (nümunə namizəd)',
    demoBannerDesc:
      'Bütün qrafikləri, CV versiyalarını və səsli müsahibəni sərbəst yoxlayın.',
    exitDemoBtn: 'Demonu bağla və sıfırla',
    wizardTitle: 'Sürətli profil qurulması',
    stepPrefix: 'Addım',
    step1Title: 'Hədəf vəzifə və şəhər',
    step2Title: 'Təcrübə və əsas bacarıqlar',
    step3Title: 'Maaş gözləntisi və iş formatı',
    roleLabel: 'Hədəf vəzifə',
    rolePlaceholder: 'məs. Senior Product Manager, Backend Developer',
    locationLabel: 'Şəhər / Region',
    expLabel: 'İş təcrübəsi (il)',
    skillsLabel: 'Əsas bacarıqlar (vergüllə ayırın)',
    skillsPlaceholder: 'SQL, React, Product Strategy, Agile',
    salaryLabel: 'Aylıq maaş gözləntisi',
    salaryPlaceholder: 'məs. 3000 - 4000 AZN net',
    workModeLabel: 'İş formatı',
    backBtn: 'Geri',
    nextBtn: 'Növbəti',
    finishBtn: 'Profili yadda saxla',
    workModes: { any: 'Fərqi yoxdur', onsite: 'Ofis', hybrid: 'Hibrid', remote: 'Uzaqdan' },
  },
  ru: {
    badge: 'Быстрый старт',
    title: 'Настройте карьерный штаб за 60 секунд',
    subtitle:
      'Откройте готовое демо-пространство без регистрации, пройдите 3 шага настройки или попробуйте голосовое интервью.',
    setupBtn: 'Настроить за 3 шага',
    demoBtn: 'Открыть демо',
    voiceBtn: 'Голосовое интервью',
    signInBtn: 'Войти через Google для облачной синхронизации',
    demoBannerTitle: 'Активен демо-режим (тестовый профиль)',
    demoBannerDesc:
      'Свободно изучайте графики, версии резюме и тренажёр голосового интервью.',
    exitDemoBtn: 'Выйти из демо и очистить',
    wizardTitle: 'Быстрая настройка профиля',
    stepPrefix: 'Шаг',
    step1Title: 'Целевая роль и город',
    step2Title: 'Опыт и ключевые навыки',
    step3Title: 'Ожидания по зарплате и формат',
    roleLabel: 'Целевая должность',
    rolePlaceholder: 'напр. Senior Product Manager, Frontend Developer',
    locationLabel: 'Город / Регион',
    expLabel: 'Опыт работы (лет)',
    skillsLabel: 'Ключевые навыки (через запятую)',
    skillsPlaceholder: 'SQL, React, Product Strategy, Agile',
    salaryLabel: 'Ожидаемая зарплата в месяц',
    salaryPlaceholder: 'напр. 3000 - 4000 AZN net',
    workModeLabel: 'Формат работы',
    backBtn: 'Назад',
    nextBtn: 'Далее',
    finishBtn: 'Сохранить профиль',
    workModes: { any: 'Любой', onsite: 'Офис', hybrid: 'Гибрид', remote: 'Удалённо' },
  },
  en: {
    badge: 'Quick Start',
    title: 'Set up your career HQ in 60 seconds',
    subtitle:
      'Explore a realistic sample workspace right away, run a guided 3-step setup, or try a live voice mock interview.',
    setupBtn: '3-Step Guided Setup',
    demoBtn: 'Explore Sample Demo',
    voiceBtn: 'Live Voice Interview',
    signInBtn: 'Sign in with Google for Cloud Sync',
    demoBannerTitle: 'Demo Mode Active (Sample Candidate)',
    demoBannerDesc:
      'Explore every chart, CV version diff, Kanban pipeline, and voice interview freely.',
    exitDemoBtn: 'Exit Demo & Clear',
    wizardTitle: 'Guided Profile Setup',
    stepPrefix: 'Step',
    step1Title: 'Target role & location',
    step2Title: 'Experience & core skills',
    step3Title: 'Salary & work mode',
    roleLabel: 'Target Role',
    rolePlaceholder: 'e.g. Senior Product Manager, Software Engineer',
    locationLabel: 'City / Region',
    expLabel: 'Years of Experience',
    skillsLabel: 'Core Skills (comma-separated)',
    skillsPlaceholder: 'SQL, React, Product Strategy, Agile',
    salaryLabel: 'Monthly Salary Target',
    salaryPlaceholder: 'e.g. 3000 - 4500 AZN net or $3,500',
    workModeLabel: 'Preferred Work Mode',
    backBtn: 'Back',
    nextBtn: 'Next',
    finishBtn: 'Save & Start',
    workModes: { any: 'Any', onsite: 'Onsite', hybrid: 'Hybrid', remote: 'Remote' },
  },
};

export const OnboardingWelcomeCard: React.FC<OnboardingWelcomeCardProps> = ({
  uiLang,
  profile,
  isSignedIn,
  demoActive,
  onLoadDemo,
  onExitDemo,
  onSaveProfile,
  onGoogleSignIn,
  onStartVoiceInterview,
  onNavigate,
  externalWizardOpen = false,
  onExternalWizardClose,
  hideInlineBanner = false,
}) => {
  const c = COPY[uiLang];
  const [internalWizardOpen, setInternalWizardOpen] = useState(false);
  const wizardOpen = internalWizardOpen || externalWizardOpen;
  const closeWizard = () => {
    setInternalWizardOpen(false);
    onExternalWizardClose?.();
  };
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState(profile.targetRole || '');
  const [location, setLocation] = useState(
    profile.location || (uiLang === 'ru' ? 'Баку, Азербайджан' : uiLang === 'az' ? 'Bakı, Azərbaycan' : 'Baku, Azerbaijan')
  );
  const [experience, setExperience] = useState(profile.yearsOfExperience || '3+');
  const [skillsText, setSkillsText] = useState((profile.skills || []).join(', '));
  const [salary, setSalary] = useState(profile.salaryExpectation || '');
  const [workMode, setWorkMode] = useState<WorkMode>(profile.workMode || 'hybrid');

  const isEmpty =
    !profile.fullName?.trim() &&
    !profile.targetRole?.trim() &&
    profile.experience.length === 0 &&
    profile.skills.length === 0;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('nigar_welcome_bar_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });

  if (demoActive && !wizardOpen) {
    return (
      <div
        data-testid="demo-mode-banner"
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-teal-200 dark:border-teal-800/80 bg-teal-50/90 dark:bg-teal-950/50 text-xs shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
          <span className="font-semibold text-teal-950 dark:text-teal-100 truncate">
            {c.demoBannerTitle}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="px-2.5 py-1 rounded bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              Google Sign-In
            </button>
          )}
          <button
            type="button"
            onClick={onExitDemo}
            className="px-2.5 py-1 rounded border border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 font-medium hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap"
          >
            {c.exitDemoBtn}
          </button>
        </div>
      </div>
    );
  }

  if ((hideInlineBanner || !isEmpty || dismissed) && !wizardOpen) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem('nigar_welcome_bar_dismissed_v1', '1');
    } catch {
      // ignore
    }
  };

  const handleFinishWizard = () => {
    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    onSaveProfile({
      ...profile,
      targetRole: role.trim() || profile.targetRole,
      location: location.trim() || profile.location,
      yearsOfExperience: experience.trim() || profile.yearsOfExperience,
      skills: parsedSkills.length > 0 ? parsedSkills : profile.skills,
      salaryExpectation: salary.trim() || profile.salaryExpectation,
      workMode,
      updatedAt: new Date().toISOString(),
    });
    closeWizard();
    setStep(1);
    onNavigate('profile');
  };

  return (
    <>
      {!hideInlineBanner && !dismissed && isEmpty && !demoActive && (
        <section
          id="onboarding-welcome-card"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400 shrink-0">
              {c.badge}
            </span>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
              {c.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              id="onboarding-start-wizard-btn"
              type="button"
              onClick={() => {
                setStep(1);
                setInternalWizardOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-3 h-3" />
              <span>{c.setupBtn}</span>
            </button>

            <button
              id="onboarding-load-demo-btn"
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 rounded transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-teal-700 dark:text-teal-400" />
              <span>{c.demoBtn}</span>
            </button>

            <button
              id="onboarding-voice-interview-btn"
              type="button"
              onClick={onStartVoiceInterview}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded transition-colors whitespace-nowrap"
            >
              <Mic className="w-3 h-3 text-teal-700 dark:text-teal-400" />
              <span>{c.voiceBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss quick start"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {wizardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guided-onboarding-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3
                  id="guided-onboarding-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
                >
                  {c.wizardTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {c.stepPrefix} {step}/3 ·{' '}
                  {step === 1 ? c.step1Title : step === 2 ? c.step2Title : c.step3Title}
                </p>
              </div>
              <button
                type="button"
                onClick={closeWizard}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Progress bar */}
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 rounded-full transition-colors ${
                      n <= step
                        ? 'bg-teal-700 dark:bg-teal-500'
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>

              {step === 1 && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {c.roleLabel}
                    </label>
                    <input
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder={c.rolePlaceholder}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {c.locationLabel}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {c.expLabel}
                    </label>
                    <select
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700"
                    >
                      <option value="0–1">0–1</option>
                      <option value="1–3">1–3</option>
                      <option value="3–5">3–5</option>
                      <option value="5+">5+</option>
                      <option value="8+">8+</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {c.skillsLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder={c.skillsPlaceholder}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {c.salaryLabel}
                    </label>
                    <input
                      type="text"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      placeholder={c.salaryPlaceholder}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {c.workModeLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['hybrid', 'remote', 'onsite', 'any'] as WorkMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setWorkMode(m)}
                          className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors ${
                            workMode === m
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {c.workModes[m]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/60">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md"
                >
                  {c.backBtn}
                </button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                >
                  <span>{c.nextBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishWizard}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{c.finishBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
