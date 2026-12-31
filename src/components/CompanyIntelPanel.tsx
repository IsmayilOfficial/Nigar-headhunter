import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  ListChecks,
  Loader2,
  MessageSquareQuote,
  Newspaper,
  RefreshCw,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobCompanyIntel,
  JobListing,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

interface CompanyIntelPanelProps {
  uiLang: UiLanguage;
  job: JobListing;
  profile?: CandidateProfile;
  onSaveIntel: (sourceUrl: string, intel: JobCompanyIntel) => void;
  onPracticeInterviewWithIntel?: (job: JobListing) => void;
}

function safeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatShortTimestamp(iso: string, uiLang: UiLanguage): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = uiLang === 'ru' ? 'ru-RU' : uiLang === 'en' ? 'en-US' : 'az-Latn-AZ';
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export const CompanyIntelPanel: React.FC<CompanyIntelPanelProps> = ({
  uiLang,
  job,
  profile,
  onSaveIntel,
  onPracticeInterviewWithIntel,
}) => {
  const copy = UI_COPY[uiLang].jobs.companyIntel;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedBrief, setCopiedBrief] = useState(false);

  const intel = job.companyIntel;

  const buildIntelMarkdown = (): string => {
    if (!intel) return '';
    const lines: string[] = [
      `# ${job.company} — ${job.title}`,
      `${copy.updatedAtPrefix}: ${formatShortTimestamp(intel.generatedAt, uiLang)}`,
    ];
    if (intel.companyOverview) {
      lines.push('', `## ${copy.overviewLabel}`, intel.companyOverview);
    }
    if (intel.cultureAndWorkStyle) {
      lines.push('', `## ${copy.cultureLabel}`, intel.cultureAndWorkStyle);
    }
    if (intel.recentSignals?.length) {
      lines.push(
        '',
        `## ${copy.signalsLabel}`,
        ...intel.recentSignals.map((s) => `- ${s}`)
      );
    }
    if (intel.interviewProcessStages?.length) {
      lines.push(
        '',
        `## ${copy.processLabel}`,
        ...intel.interviewProcessStages.map((s, i) => `${i + 1}. ${s}`)
      );
    }
    if (intel.likelyQuestions?.length) {
      lines.push(
        '',
        `## ${copy.questionsLabel}`,
        ...intel.likelyQuestions.map((q) => `- ${q}`)
      );
    }
    if (intel.smartQuestionsToAsk?.length) {
      lines.push(
        '',
        `## ${copy.askQuestionsLabel}`,
        ...intel.smartQuestionsToAsk.map((q) => `- ${q}`)
      );
    }
    if (intel.watchoutsAndRedFlags?.length) {
      lines.push(
        '',
        `## ${copy.watchoutsLabel}`,
        ...intel.watchoutsAndRedFlags.map((w) => `- ${w}`)
      );
    }
    if (intel.compensationNotes) {
      lines.push('', `## ${copy.compNotesLabel}`, intel.compensationNotes);
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n');
  };

  const handleCopyIntel = async () => {
    const md = buildIntelMarkdown();
    if (!md) return;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadIntelMd = () => {
    const md = buildIntelMarkdown();
    if (!md) return;
    const safeSlug = (job.company || 'company')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `company_intel_${safeSlug || 'brief'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResearch = async () => {
    if (loading || !job.company.trim()) return;
    recordDailyActivity('job');
    setLoading(true);
    setError('');
    try {
      const profileSummary = profile
        ? [
            profile.targetRole,
            profile.industry,
            profile.yearsOfExperience,
            profile.skills.slice(0, 8).join(', '),
          ]
            .filter(Boolean)
            .join(' · ')
        : '';

      const data = await apiJson<{
        intel?: JobCompanyIntel;
        error?: string;
      }>('/api/jobs/company-intel', {
        method: 'POST',
        uiLang,
        body: {
          company: job.company,
          role: job.title,
          location: job.location || '',
          jobUrl: job.sourceUrl || '',
          profileSummary,
          uiLang,
        },
      });
      if (!data.intel) {
        throw new Error(data.error || 'Failed to generate company intel');
      }
      onSaveIntel(job.sourceUrl, data.intel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to research company');
    } finally {
      setLoading(false);
    }
  };

  if (!intel) {
    return (
      <div
        data-testid="company-intel-empty"
        className="border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center space-y-4 bg-slate-50/60 dark:bg-slate-950/40"
      >
        <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800 flex items-center justify-center mx-auto">
          {loading ? (
            <Loader2 className="w-5 h-5 text-teal-700 dark:text-teal-300 animate-spin" />
          ) : (
            <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-300" />
          )}
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {loading ? copy.loading : copy.emptyDesc}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 text-left text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          id="company-intel-generate-btn"
          type="button"
          disabled={loading}
          onClick={() => void handleResearch()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{loading ? copy.loading : copy.generateBtn}</span>
        </button>
      </div>
    );
  }

  return (
    <div data-testid="company-intel-panel" className="space-y-5">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
          {copy.updatedAtPrefix}: {formatShortTimestamp(intel.generatedAt, uiLang)}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="company-intel-copy-btn"
            type="button"
            onClick={() => void handleCopyIntel()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {copiedBrief ? (
              <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedBrief
                ? uiLang === 'az'
                  ? 'Kopyalandı'
                  : uiLang === 'ru'
                  ? 'Скопировано'
                  : 'Copied'
                : uiLang === 'az'
                ? 'Xülasəni kopyala'
                : uiLang === 'ru'
                ? 'Копировать бриф'
                : 'Copy Brief'}
            </span>
          </button>

          <button
            id="company-intel-download-md-btn"
            type="button"
            onClick={handleDownloadIntelMd}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {uiLang === 'az'
                ? '.md yüklə'
                : uiLang === 'ru'
                ? 'Скачать .md'
                : 'Download .md'}
            </span>
          </button>

          <button
            id="company-intel-refresh-btn"
            type="button"
            disabled={loading}
            onClick={() => void handleResearch()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{loading ? copy.loading : copy.refreshBtn}</span>
          </button>

          {onPracticeInterviewWithIntel && (
            <button
              id="company-intel-practice-btn"
              type="button"
              onClick={() => onPracticeInterviewWithIntel(job)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{copy.practiceBtn}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Company Overview & Culture */}
      {intel.companyOverview && (
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.overviewLabel}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-md p-3">
            {intel.companyOverview}
          </p>
        </section>
      )}

      {intel.cultureAndWorkStyle && (
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Users className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.cultureLabel}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-md p-3">
            {intel.cultureAndWorkStyle}
          </p>
        </section>
      )}

      {/* Signals & Interview Process */}
      {intel.recentSignals && intel.recentSignals.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Newspaper className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.signalsLabel}</span>
          </div>
          <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {intel.recentSignals.map((item: string, idx: number) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {intel.interviewProcessStages && intel.interviewProcessStages.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ListChecks className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.processLabel}</span>
          </div>
          <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {intel.interviewProcessStages.map((step: string, idx: number) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      {/* Likely Interview Questions */}
      {intel.likelyQuestions && intel.likelyQuestions.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <MessageSquareQuote className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.questionsLabel}</span>
          </div>
          <ul className="space-y-1.5">
            {intel.likelyQuestions.map((q: string, idx: number) => (
              <li
                key={idx}
                className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-teal-50/50 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/60 rounded-md px-3 py-2"
              >
                {q}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Smart Questions & Watchouts */}
      {intel.smartQuestionsToAsk && intel.smartQuestionsToAsk.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <HelpCircle className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.askQuestionsLabel}</span>
          </div>
          <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {intel.smartQuestionsToAsk.map((q: string, idx: number) => (
              <li key={idx}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      {intel.watchoutsAndRedFlags && intel.watchoutsAndRedFlags.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.watchoutsLabel}</span>
          </div>
          <ul className="space-y-1.5 bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 rounded-md p-3 list-disc list-inside text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
            {intel.watchoutsAndRedFlags.map((w: string, idx: number) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {intel.compensationNotes && (
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Wallet className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{copy.compNotesLabel}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-md p-3">
            {intel.compensationNotes}
          </p>
        </section>
      )}

      {/* Grounded Sources */}
      {intel.sources && intel.sources.length > 0 && (
        <section className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.sourcesLabel}
          </div>
          <div className="flex flex-wrap gap-2">
            {intel.sources.map((src, idx) => {
              const safeHref = safeHttpUrl(src.uri);
              if (!safeHref) return null;
              return (
                <a
                  key={idx}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded hover:border-teal-600 dark:hover:border-teal-500 transition-colors"
                >
                  <span className="truncate max-w-[180px]">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
