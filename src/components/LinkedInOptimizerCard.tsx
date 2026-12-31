import React, { useState } from 'react';
import { Check, Copy, Download, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  LinkedInOptimizationResult,
  UiLanguage,
} from '../types.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface LinkedInOptimizerCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  activeCvContent?: string;
  isSignedIn: boolean;
  onGoogleSignIn: () => void;
}

const LINKEDIN_HEADLINE_LIMIT = 220;

export const LinkedInOptimizerCard: React.FC<LinkedInOptimizerCardProps> = ({
  uiLang,
  profile,
  activeCvContent,
  isSignedIn,
  onGoogleSignIn,
}) => {
  const [roleInput, setRoleInput] = useState(profile.targetRole || '');
  const [lang, setLang] = useState<DocLanguage>(uiLang);
  const [result, setResult] = useState<LinkedInOptimizationResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    const targetRole = roleInput.trim() || profile.targetRole?.trim() || '';
    if (!targetRole || generating) return;
    setError('');

    if (!isSignedIn) {
      setError(
        uiLang === 'ru'
          ? 'Войдите через Google, чтобы оптимизировать профиль с помощью ИИ.'
          : uiLang === 'az'
            ? 'AI ilə profili optimallaşdırmaq üçün Google ilə daxil olun.'
            : 'Sign in with Google to optimize your LinkedIn profile with AI.'
      );
      return;
    }

    setGenerating(true);
    try {
      const data = await apiJson<{
        optimization?: LinkedInOptimizationResult;
        error?: string;
      }>('/api/linkedin/optimize', {
        method: 'POST',
        uiLang,
        body: {
          language: lang,
          targetRole,
          profile: {
            fullName: profile.fullName,
            industry: profile.industry,
            location: profile.location,
            yearsOfExperience: profile.yearsOfExperience,
            workMode: profile.workMode,
            email: profile.email,
            linkedin: profile.linkedin,
            summary: profile.summary,
            skills: profile.skills.slice(0, 25),
            languages: profile.languages.slice(0, 10),
            certifications: profile.certifications.slice(0, 10),
            experience: profile.experience.slice(0, 4),
          },
          cvContent: activeCvContent ? activeCvContent.slice(0, 10000) : undefined,
          uiLang,
        },
      });
      if (!data.optimization) {
        throw new Error(data.error || 'Failed to optimize LinkedIn profile');
      }
      setResult(data.optimization);
      recordDailyActivity('document');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setGenerating(false);
    }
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

  const copyLabel =
    uiLang === 'ru' ? 'Копировать' : uiLang === 'az' ? 'Kopyala' : 'Copy';
  const copiedLabel =
    uiLang === 'ru' ? 'Скопировано' : uiLang === 'az' ? 'Kopyalandı' : 'Copied';

  const buildOptimizationMarkdown = (): string => {
    if (!result) return '';
    const targetRole = roleInput.trim() || profile.targetRole || 'Target Role';
    const lines: string[] = [
      `# LinkedIn Optimization Kit: ${targetRole}`,
      `**Readiness Score:** ${result.score}% | **Language:** ${lang.toUpperCase()}`,
      '',
      `## Recommended Headlines`,
      ...result.headlines.map((hl, i) => `${i + 1}. ${hl}`),
      '',
      `## About`,
      result.about,
    ];
    if (result.quickWins && result.quickWins.length > 0) {
      lines.push('', `## High-Impact Quick Wins`, ...result.quickWins.map((w) => `- ${w}`));
    }
    if (result.keywords && result.keywords.length > 0) {
      lines.push('', `## Search Keywords`, result.keywords.join(', '));
    }
    if (result.checklist && result.checklist.length > 0) {
      lines.push(
        '',
        `## Readiness Checklist`,
        ...result.checklist.map((item) => `- [${item.done ? 'x' : ' '}] ${item.label}`)
      );
    }
    return lines.join('\n');
  };

  const handleDownloadMd = () => {
    const md = buildOptimizationMarkdown();
    if (!md) return;
    const safeRole = (roleInput.trim() || profile.targetRole || 'linkedin')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `linkedin_profile_${safeRole || 'kit'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="linkedin-optimizer-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-4 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white">
            {uiLang === 'ru'
              ? 'ИИ-оптимизатор LinkedIn и заголовков'
              : uiLang === 'az'
                ? 'AI LinkedIn başlığı və profil optimizatoru'
                : 'AI LinkedIn Profile & Headline Optimizer'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {uiLang === 'ru'
              ? 'Создаёт персональные заголовки, раздел About, ключевые слова и быстрые улучшения на основе вашего профиля и CV.'
              : uiLang === 'az'
                ? 'Profil və CV-nizə əsaslanaraq başlıqlar, About mətni, açar sözlər və praktiki tövsiyələr hazırlayır.'
                : 'Generates tailored headlines, About summary, recruiter keywords, and quick wins from your profile and active CV.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto shrink-0">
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

      {!isSignedIn && (
        <div className="p-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            {uiLang === 'ru'
              ? 'Войдите через Google для персонализированной оптимизации с ИИ.'
              : uiLang === 'az'
                ? 'AI ilə fərdi optimallaşdırma üçün Google ilə daxil olun.'
                : 'Sign in with Google to generate AI-tailored headlines and About copy.'}
          </span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="px-3 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            {uiLang === 'ru'
              ? 'Войти через Google'
              : uiLang === 'az'
                ? 'Google ilə daxil ol'
                : 'Sign in with Google'}
          </button>
        </div>
      )}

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
          disabled={generating || !isSignedIn || !(roleInput.trim() || profile.targetRole?.trim())}
          onClick={() => void handleGenerate()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {generating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>
                {uiLang === 'ru' ? 'Анализируем…' : uiLang === 'az' ? 'Hazırlanır…' : 'Optimizing…'}
              </span>
            </>
          ) : result ? (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {uiLang === 'ru' ? 'Обновить' : uiLang === 'az' ? 'Yenilə' : 'Regenerate'}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {uiLang === 'ru' ? 'Оптимизировать' : uiLang === 'az' ? 'Optimallaşdır' : 'Optimize Profile'}
              </span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">{error}</p>
      )}

      {result && (
        <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {uiLang === 'ru'
                  ? 'Варианты заголовков LinkedIn'
                  : uiLang === 'az'
                    ? 'LinkedIn başlıq variantları'
                    : 'Recommended Headlines'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                {result.score}%{' '}
                {uiLang === 'ru' ? 'готовность профиля' : uiLang === 'az' ? 'hazırlıq' : 'profile readiness'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="linkedin-optimizer-copy-all-btn"
                type="button"
                onClick={() => void handleCopy('all', buildOptimizationMarkdown())}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {copiedId === 'all' ? (
                  <Check className="w-3 h-3 text-teal-700 dark:text-teal-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>
                  {copiedId === 'all'
                    ? copiedLabel
                    : uiLang === 'ru'
                    ? 'Копировать всё'
                    : uiLang === 'az'
                    ? 'Hamısını kopyala'
                    : 'Copy All'}
                </span>
              </button>
              <button
                id="linkedin-optimizer-download-md-btn"
                type="button"
                onClick={handleDownloadMd}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                <span>
                  {uiLang === 'ru'
                    ? 'Скачать .md'
                    : uiLang === 'az'
                    ? '.md yüklə'
                    : 'Download .md'}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {result.headlines.map((hl, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
              >
                <div className="space-y-1 min-w-0">
                  <span className="block leading-relaxed">{hl}</span>
                  <span className="block font-mono tabular-nums text-[10px] text-slate-400">
                    {hl.length}/{LINKEDIN_HEADLINE_LIMIT}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(`hl_${idx}`, hl)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 whitespace-nowrap shrink-0"
                >
                  {copiedId === `hl_${idx}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === `hl_${idx}` ? copiedLabel : copyLabel}</span>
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
                <span>{copiedId === 'about' ? copiedLabel : copyLabel}</span>
              </button>
            </div>
            <pre className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs font-sans text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {result.about}
            </pre>
          </div>

          {result.quickWins && result.quickWins.length > 0 && (
            <div className="p-3.5 rounded-md bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/70 space-y-1.5 text-xs">
              <div className="font-semibold text-teal-950 dark:text-teal-200">
                {uiLang === 'ru'
                  ? 'Быстрые улучшения для видимости'
                  : uiLang === 'az'
                    ? 'Görünürlük üçün sürətli addımlar'
                    : 'High-Impact Quick Wins'}
              </div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc pl-4">
                {result.quickWins.map((win, idx) => (
                  <li key={idx}>{win}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                {uiLang === 'ru' ? 'Ключевые слова для поиска' : uiLang === 'az' ? 'Axtarış açar sözləri' : 'Search Keywords'}
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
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
