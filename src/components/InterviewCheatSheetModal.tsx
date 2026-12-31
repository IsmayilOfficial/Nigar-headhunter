import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  Download,
  FileText,
  HelpCircle,
  MessageSquareQuote,
  X,
} from 'lucide-react';
import type { CandidateProfile, JobListing, UiLanguage } from '../types.ts';
import { buildInterviewCheatSheet } from '../lib/jobPipelineUtils.ts';

interface InterviewCheatSheetModalProps {
  open: boolean;
  uiLang: UiLanguage;
  job: JobListing | null;
  profile?: CandidateProfile;
  onClose: () => void;
}

export const InterviewCheatSheetModal: React.FC<InterviewCheatSheetModalProps> = ({
  open,
  uiLang,
  job,
  profile,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const sheet = useMemo(() => {
    if (!job) return null;
    return buildInterviewCheatSheet(job, profile, uiLang);
  }, [job, profile, uiLang]);

  if (!open || !job || !sheet) return null;

  const heading =
    uiLang === 'ru'
      ? 'Шпаргалка к интервью (STAR + компания)'
      : uiLang === 'az'
      ? 'Müsahibə vərəqi (STAR + şirkət)'
      : 'Interview Cheat Sheet (STAR + Intel)';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sheet.markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadMd = () => {
    const safeCompany = job.company
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40) || 'company';
    const blob = new Blob([sheet.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Interview_Cheat_Sheet_${safeCompany}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const intel = job.companyIntel;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cheat-sheet-modal-title"
      data-testid="interview-cheat-sheet-modal"
    >
      <div
        className="fixed inset-0 bg-slate-900/55 dark:bg-black/70"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <FileText className="w-3.5 h-3.5" />
              <span>{heading}</span>
            </div>
            <h2
              id="cheat-sheet-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              {job.company} — {job.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions Strip */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {intel
              ? uiLang === 'ru'
                ? 'Объединены данные Company Intel и ваш профиль'
                : uiLang === 'az'
                ? 'Şirkət inteli və profiliniz birləşdirilib'
                : 'Grounded in saved Company Intel & your profile'
              : uiLang === 'ru'
              ? 'Построено по вашему профилю (добавьте Company Intel для точности)'
              : uiLang === 'az'
              ? 'Profilinizə əsasən hazırlanıb (daha dərin analiz üçün Şirkət İnteli əlavə edin)'
              : 'Built from your profile (run Company Intel for deeper context)'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copied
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
            <button
              id="cheat-sheet-download-btn"
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {uiLang === 'ru'
                  ? 'Скачать .md'
                  : uiLang === 'az'
                  ? 'Yüklə (.md)'
                  : 'Download .md'}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
          {intel?.companyOverview && (
            <section className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>
                  {uiLang === 'ru'
                    ? 'О компании и культуре'
                    : uiLang === 'az'
                    ? 'Şirkət və mədəniyyət'
                    : 'Company & Culture'}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md p-3">
                {intel.companyOverview}
                {intel.cultureAndWorkStyle ? ` ${intel.cultureAndWorkStyle}` : ''}
              </p>
            </section>
          )}

          {intel?.watchoutsAndRedFlags && intel.watchoutsAndRedFlags.length > 0 && (
            <section className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {uiLang === 'ru'
                    ? 'На что обратить внимание'
                    : uiLang === 'az'
                    ? 'Diqqət edilməli məqamlar'
                    : 'Watchouts'}
                </span>
              </div>
              <ul className="space-y-1 list-disc list-inside bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 rounded-md p-3 text-amber-950 dark:text-amber-200 leading-relaxed">
                {intel.watchoutsAndRedFlags.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </section>
          )}

          {/* STAR Story Prompts */}
          <section className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
              <MessageSquareQuote className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>
                {uiLang === 'ru'
                  ? 'STAR-истории под вероятные вопросы'
                  : uiLang === 'az'
                  ? 'Ehtimal olunan suallara STAR hekayələri'
                  : 'STAR Story Prompts'}
              </span>
            </div>
            <div className="space-y-3">
              {sheet.starMatches.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 space-y-2"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {idx + 1}. {item.question}
                  </div>
                  <div className="text-[11px] font-medium text-teal-800 dark:text-teal-300">
                    {uiLang === 'ru' ? 'Опора:' : uiLang === 'az' ? 'İstinad:' : 'Anchor:'}{' '}
                    {item.experienceAnchor}
                  </div>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">S/T:</strong>{' '}
                      {item.situationTask}
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">A:</strong>{' '}
                      {item.actionTip}
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">R:</strong>{' '}
                      {item.resultTip}
                    </li>
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {intel?.smartQuestionsToAsk && intel.smartQuestionsToAsk.length > 0 && (
            <section className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <HelpCircle className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>
                  {uiLang === 'ru'
                    ? 'Сильные вопросы интервьюеру'
                    : uiLang === 'az'
                    ? 'Müsahibəçiyə verəcəyiniz suallar'
                    : 'Smart Questions to Ask'}
                </span>
              </div>
              <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md p-3">
                {intel.smartQuestionsToAsk.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
