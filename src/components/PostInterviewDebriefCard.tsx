import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  DocLanguage,
  EmailDraft,
  InterviewPerformanceOutcome,
  InterviewPerformanceRating,
  JobListing,
  PostInterviewDebriefEntry,
  PostInterviewLessonsSummary,
  SavedJobActivityEntry,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { getDebriefRating } from '../lib/storage.ts';

interface PostInterviewDebriefCardProps {
  uiLang: UiLanguage;
  defaultRole: string;
  candidateName?: string;
  language: DocLanguage;
  debriefs: PostInterviewDebriefEntry[];
  savedJobs?: JobListing[];
  activeId?: string | null;
  onActiveIdChange?: (id: string | null) => void;
  onUpdateDebriefs: (next: PostInterviewDebriefEntry[]) => void;
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
  onCreateThankYouDraft?: (draft: EmailDraft) => void;
}

function getTodayDateInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function ratingToOutcome(
  rating: InterviewPerformanceRating
): InterviewPerformanceOutcome {
  if (rating >= 4) return 'strong';
  if (rating === 3) return 'mixed';
  return 'challenging';
}

const RATING_VALUES: InterviewPerformanceRating[] = [1, 2, 3, 4, 5];

export const PostInterviewDebriefCard: React.FC<
  PostInterviewDebriefCardProps
> = ({
  uiLang,
  defaultRole,
  candidateName = '',
  language,
  debriefs,
  savedJobs = [],
  activeId: controlledActiveId,
  onActiveIdChange,
  onUpdateDebriefs,
  onAddSavedJobActivity,
  onCreateThankYouDraft,
}) => {
  const copy = UI_COPY[uiLang].interview.debrief;

  const [internalActiveId, setInternalActiveId] = useState<string | null>(
    debriefs[0]?.id || null
  );
  const activeId =
    controlledActiveId !== undefined ? controlledActiveId : internalActiveId;

  const setActiveId = (nextId: string | null) => {
    if (onActiveIdChange) {
      onActiveIdChange(nextId);
    } else {
      setInternalActiveId(nextId);
    }
  };

  const initialEntry = activeId
    ? debriefs.find((d) => d.id === activeId) || debriefs[0]
    : debriefs[0];

  const [company, setCompany] = useState(initialEntry?.company || '');
  const [role, setRole] = useState(initialEntry?.role || defaultRole || '');
  const [interviewStage, setInterviewStage] = useState(
    initialEntry?.interviewStage || ''
  );
  const [interviewDate, setInterviewDate] = useState(
    initialEntry?.interviewDate || getTodayDateInput()
  );
  const [performanceRating, setPerformanceRating] =
    useState<InterviewPerformanceRating>(
      initialEntry ? getDebriefRating(initialEntry) : 3
    );
  const [notes, setNotes] = useState(initialEntry?.notes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [linkedJobUrl, setLinkedJobUrl] = useState<string>('');
  const [loggedStamp, setLoggedStamp] = useState<string | null>(null);
  const [thankYouCreated, setThankYouCreated] = useState(false);
  const [copiedDebrief, setCopiedDebrief] = useState(false);

  // Auto-match a saved job by company/role when user hasn't picked one manually
  useEffect(() => {
    if (!savedJobs.length) return;
    if (linkedJobUrl && savedJobs.some((j) => j.sourceUrl === linkedJobUrl)) {
      return;
    }
    const comp = company.trim().toLowerCase();
    const roleVal = role.trim().toLowerCase();
    if (!comp && !roleVal) {
      setLinkedJobUrl(savedJobs[0].sourceUrl);
      return;
    }
    const match = savedJobs.find(
      (j) =>
        (comp && j.company.toLowerCase().includes(comp)) ||
        (roleVal && j.title.toLowerCase().includes(roleVal))
    );
    if (match) {
      setLinkedJobUrl(match.sourceUrl);
    } else if (!linkedJobUrl) {
      setLinkedJobUrl(savedJobs[0].sourceUrl);
    }
  }, [savedJobs, company, role, linkedJobUrl]);

  const handleLogDebriefToTimeline = () => {
    if (!onAddSavedJobActivity || !linkedJobUrl) return;
    const target = savedJobs.find((j) => j.sourceUrl === linkedJobUrl);
    if (!target) return;
    const stagePart = interviewStage.trim() ? ` (${interviewStage.trim()})` : '';
    const summary =
      uiLang === 'az'
        ? `Müsahibə debrief${stagePart}: ${performanceRating}/5`
        : uiLang === 'ru'
        ? `Дебриф интервью${stagePart}: ${performanceRating}/5`
        : `Interview debrief${stagePart}: ${performanceRating}/5`;
    const detail =
      activeEntry?.lessonsSummary?.headline?.trim() ||
      notes.trim().slice(0, 220) ||
      undefined;
    onAddSavedJobActivity(target.sourceUrl, {
      kind: 'action',
      summary,
      detail,
    });
    const stamp = `${target.sourceUrl}:${performanceRating}:${interviewDate}`;
    setLoggedStamp(stamp);
    setTimeout(() => setLoggedStamp((curr) => (curr === stamp ? null : curr)), 3000);
  };

  const handleDraftThankYou = () => {
    if (!onCreateThankYouDraft) return;
    const target = savedJobs.find((j) => j.sourceUrl === linkedJobUrl);
    const emailContact = (target?.contacts || []).find(
      (c) => c.channel === 'email' && c.handleOrEmail && c.handleOrEmail.includes('@')
    );
    const to = emailContact?.handleOrEmail?.trim() || '';
    const contactName = emailContact?.name?.trim() || '';
    const targetCompany = company.trim() || target?.company || '';
    const targetRole = role.trim() || target?.title || defaultRole.trim();
    const stageText = interviewStage.trim();
    const sigName = candidateName.trim();

    const greeting = contactName
      ? uiLang === 'az'
        ? `Salam ${contactName},`
        : uiLang === 'ru'
        ? `Здравствуйте, ${contactName},`
        : `Hi ${contactName},`
      : uiLang === 'az'
      ? 'Salam,'
      : uiLang === 'ru'
      ? 'Здравствуйте,'
      : 'Hi team,';

    const subject =
      uiLang === 'az'
        ? `Təşəkkür edirəm — ${targetRole}${targetCompany ? ` (${targetCompany})` : ''}`
        : uiLang === 'ru'
        ? `Спасибо за интервью — ${targetRole}${targetCompany ? ` (${targetCompany})` : ''}`
        : `Thank you for the interview — ${targetRole}${targetCompany ? ` (${targetCompany})` : ''}`;

    const lessonLine = activeEntry?.lessonsSummary?.strengthsObserved?.[0]
      ? uiLang === 'az'
        ? `\n\nXüsusilə ${stageText || 'müsahibə'} zamanı müzakirə etdiyimiz mövzular və komandanızın yanaşması mənim üçün çox maraqlı oldu.`
        : uiLang === 'ru'
        ? `\n\nМне особенно понравился разговор${stageText ? ` (${stageText})` : ''} и задачи, которые стоят перед командой.`
        : `\n\nI especially enjoyed our conversation${stageText ? ` (${stageText})` : ''} and learning more about the team's priorities.`
      : '';

    const body =
      uiLang === 'az'
        ? `${greeting}\n\n${targetCompany} şirkətində "${targetRole}" vəzifəsi üzrə vaxt ayırıb müsahibə apardığınız üçün səmimi təşəkkür edirəm.${lessonLine}\n\nRol üzrə marağım daha da artdı və komandaya dəyər qatmaq imkanını səbirsizliklə gözləyirəm. Əlavə sualınız olarsa məmnuniyyətlə cavablandıraram.\n\nHörmətlə,\n${sigName || '[Adınız]'}`
        : uiLang === 'ru'
        ? `${greeting}\n\nБлагодарю вас за уделённое время и содержательное интервью на позицию «${targetRole}»${targetCompany ? ` в ${targetCompany}` : ''}.${lessonLine}\n\nМоя заинтересованность в роли стала ещё выше, и буду рад(а) обсудить следующие шаги. Если потребуются дополнительные материалы, с удовольствием поделюсь.\n\nС уважением,\n${sigName || '[Ваше имя]'}`
        : `${greeting}\n\nThank you so much for taking the time to speak with me about the ${targetRole} role${targetCompany ? ` at ${targetCompany}` : ''}.${lessonLine}\n\nOur conversation made me even more excited about the opportunity to contribute to the team. Please let me know if there is anything else I can share as you consider next steps.\n\nBest regards,\n${sigName || '[Your Name]'}`;

    const draft: EmailDraft = {
      id: `draft_thanks_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      to,
      subject,
      body,
      company: targetCompany || undefined,
      role: targetRole || undefined,
      status: 'pending_confirmation',
      isFollowUp: true,
      createdAt: new Date().toISOString(),
    };

    onCreateThankYouDraft(draft);
    setThankYouCreated(true);
    setTimeout(() => setThankYouCreated(false), 3000);
  };

  // Sync form fields when user clicks a different debrief entry (including from chart)
  useEffect(() => {
    if (!activeId) return;
    const found = debriefs.find((d) => d.id === activeId);
    if (!found) return;
    setCompany(found.company);
    setRole(found.role);
    setInterviewStage(found.interviewStage);
    setInterviewDate(found.interviewDate);
    setPerformanceRating(getDebriefRating(found));
    setNotes(found.notes);
    setError('');
  }, [activeId, debriefs]);

  // Keep default role synced for blank new drafts
  useEffect(() => {
    if (!activeId && !role.trim() && defaultRole.trim()) {
      setRole(defaultRole.trim());
    }
  }, [activeId, defaultRole, role]);

  const activeEntry = activeId
    ? debriefs.find((d) => d.id === activeId) || null
    : null;

  const handleSelectEntry = (entry: PostInterviewDebriefEntry) => {
    setActiveId(entry.id);
    setCompany(entry.company);
    setRole(entry.role);
    setInterviewStage(entry.interviewStage);
    setInterviewDate(entry.interviewDate);
    setPerformanceRating(getDebriefRating(entry));
    setNotes(entry.notes);
    setError('');
    setSavedNotice(false);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setCompany('');
    setRole(defaultRole || '');
    setInterviewStage('');
    setInterviewDate(getTodayDateInput());
    setPerformanceRating(3);
    setNotes('');
    setError('');
    setSavedNotice(false);
  };

  const handleDeleteEntry = (id: string) => {
    const next = debriefs.filter((d) => d.id !== id);
    onUpdateDebriefs(next);
    if (activeId === id) {
      if (next[0]) {
        handleSelectEntry(next[0]);
      } else {
        handleStartNew();
      }
    }
  };

  const upsertEntry = (lessonsSummary?: PostInterviewLessonsSummary) => {
    const nowIso = new Date().toISOString();
    const targetId = activeEntry?.id || `debrief_${Date.now()}`;
    const outcome = ratingToOutcome(performanceRating);
    const updatedEntry: PostInterviewDebriefEntry = {
      id: targetId,
      company: company.trim(),
      role: role.trim() || defaultRole.trim(),
      interviewStage: interviewStage.trim(),
      interviewDate: interviewDate || getTodayDateInput(),
      outcome,
      performanceRating,
      notes: notes.trim(),
      lessonsSummary: lessonsSummary ?? activeEntry?.lessonsSummary,
      createdAt: activeEntry?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const exists = debriefs.some((d) => d.id === targetId);
    const next = exists
      ? debriefs.map((d) => (d.id === targetId ? updatedEntry : d))
      : [updatedEntry, ...debriefs];

    onUpdateDebriefs(next);
    setActiveId(targetId);
  };

  const handleSaveRatingOnly = () => {
    if (
      loading ||
      (!company.trim() && !role.trim() && !notes.trim() && !activeEntry)
    ) {
      return;
    }
    setError('');
    upsertEntry();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleGenerateLessons = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanNotes = notes.trim();
    if (cleanNotes.length < 5 || loading) return;

    setLoading(true);
    setError('');
    setSavedNotice(false);
    const outcome = ratingToOutcome(performanceRating);

    try {
      const data = await apiJson<{
        lessonsSummary?: PostInterviewLessonsSummary;
        error?: string;
      }>('/api/interview/debrief', {
        method: 'POST',
        uiLang,
        body: {
          company: company.trim(),
          role: role.trim() || defaultRole.trim(),
          interviewStage: interviewStage.trim(),
          outcome,
          performanceRating,
          notes: cleanNotes,
          language,
          uiLang,
        },
      });

      if (!data.lessonsSummary) {
        throw new Error(
          data.error || 'Failed to generate Key Lessons Learned summary'
        );
      }

      upsertEntry(data.lessonsSummary);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to analyze interview notes'
      );
    } finally {
      setLoading(false);
    }
  };

  const canSaveDirectly = Boolean(
    company.trim() || role.trim() || notes.trim() || activeEntry
  );

  const buildDebriefMarkdown = (): string => {
    const heading = [company.trim(), role.trim()].filter(Boolean).join(' — ') || copy.title;
    const lines: string[] = [
      `# ${copy.title}: ${heading}`,
      interviewDate ? `**${copy.dateLabel}:** ${interviewDate}` : '',
      interviewStage.trim() ? `**${copy.stageLabel}:** ${interviewStage.trim()}` : '',
      `**${copy.ratingLabel}:** ${performanceRating}/5 (${copy.ratingScale[performanceRating]})`,
    ];
    if (notes.trim()) {
      lines.push('', `## Notes`, notes.trim());
    }
    const summary = activeEntry?.lessonsSummary;
    if (summary) {
      lines.push('', `## Lessons Summary`, `**${summary.headline}**`);
      if (summary.strengthsObserved.length > 0) {
        lines.push(
          '',
          `### Strengths Observed`,
          ...summary.strengthsObserved.map((s) => `- ${s}`)
        );
      }
      if (summary.improvementAreas.length > 0) {
        lines.push(
          '',
          `### Improvement Areas`,
          ...summary.improvementAreas.map((a) => `- ${a}`)
        );
      }
      if (summary.keyLessons.length > 0) {
        lines.push(
          '',
          `### Key Lessons`,
          ...summary.keyLessons.map(
            (item) => `- **${item.lesson}** — ${item.actionStep}`
          )
        );
      }
      if (summary.nextInterviewFocus) {
        lines.push('', `### Next Interview Focus`, summary.nextInterviewFocus);
      }
    }
    return lines.filter((line) => line !== undefined).join('\n').replace(/\n{3,}/g, '\n\n');
  };

  const handleCopyDebrief = async () => {
    try {
      await navigator.clipboard.writeText(buildDebriefMarkdown());
      setCopiedDebrief(true);
      window.setTimeout(() => setCopiedDebrief(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleDownloadDebriefMd = () => {
    const safeSlug = (company.trim() || role.trim() || 'debrief')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([buildDebriefMarkdown()], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `debrief_${safeSlug || 'entry'}_${interviewDate || getTodayDateInput()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="post-interview-debrief-section"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
              </h2>
              {debriefs.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {debriefs.length}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {(activeEntry || notes.trim() || company.trim()) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            <button
              id="debrief-copy-summary-btn"
              type="button"
              onClick={() => void handleCopyDebrief()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copiedDebrief ? (
                <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedDebrief
                  ? uiLang === 'az'
                    ? 'Kopyalandı'
                    : uiLang === 'ru'
                    ? 'Скопировано'
                    : 'Copied'
                  : uiLang === 'az'
                  ? 'Kopyala'
                  : uiLang === 'ru'
                  ? 'Копировать'
                  : 'Copy'}
              </span>
            </button>
            <button
              id="debrief-download-md-btn"
              type="button"
              onClick={handleDownloadDebriefMd}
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
              type="button"
              onClick={handleStartNew}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.newEntryBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* Saved debrief history strip */}
      {debriefs.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {copy.savedHistoryTitle}
          </div>
          <div className="flex flex-wrap gap-2">
            {debriefs.map((entry) => {
              const isActive = entry.id === activeId;
              const entryRating = getDebriefRating(entry);
              const label =
                [entry.company, entry.role].filter(Boolean).join(' — ') ||
                entry.interviewDate;
              return (
                <div
                  key={entry.id}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs transition-colors ${
                    isActive
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-400 dark:border-teal-600 text-slate-900 dark:text-slate-100 font-semibold'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectEntry(entry)}
                    className="text-left truncate max-w-[300px] inline-flex items-center gap-2"
                  >
                    <span className="truncate">{label}</span>
                    <span className="font-mono tabular-nums text-teal-800 dark:text-teal-300 shrink-0">
                      {entryRating}/5
                    </span>
                    {entry.interviewDate && (
                      <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {entry.interviewDate}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    aria-label={copy.deleteBtn}
                    className="text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-interview notes & 1-5 rating form */}
      <form
        onSubmit={handleGenerateLessons}
        className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="debrief-company"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.companyLabel}
            </label>
            <input
              id="debrief-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={copy.companyPlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-role"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.roleLabel}
            </label>
            <input
              id="debrief-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={copy.rolePlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-stage"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.stageLabel}
            </label>
            <input
              id="debrief-stage"
              type="text"
              value={interviewStage}
              onChange={(e) => setInterviewStage(e.target.value)}
              placeholder={copy.stagePlaceholder}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="debrief-date"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {copy.dateLabel}
            </label>
            <input
              id="debrief-date"
              type="date"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
        </div>

        {/* 1-5 Performance Rating Scale */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.ratingLabel}
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              {copy.ratingScale[performanceRating]}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={copy.ratingLabel}
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-auto"
          >
            {RATING_VALUES.map((val) => {
              const selected = performanceRating === val;
              const filled = val <= performanceRating;
              return (
                <button
                  key={val}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={copy.ratingScale[val]}
                  onClick={() => setPerformanceRating(val)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono tabular-nums font-semibold rounded transition-colors ${
                    selected
                      ? 'bg-white dark:bg-slate-950 text-teal-800 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      filled
                        ? 'fill-teal-700 dark:fill-teal-400 text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{val}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="debrief-notes"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
          >
            {copy.notesLabel}
          </label>
          <textarea
            id="debrief-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={copy.notesPlaceholder}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                <Check className="w-3.5 h-3.5" />
                <span>{copy.savedNotice}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canSaveDirectly || loading}
              onClick={handleSaveRatingOnly}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{copy.saveEntryBtn}</span>
            </button>

            <button
              type="submit"
              disabled={loading || notes.trim().length < 5}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span>
                {loading
                  ? copy.generatingBtn
                  : activeEntry?.lessonsSummary
                  ? copy.regenerateBtn
                  : copy.generateBtn}
              </span>
            </button>
          </div>
        </div>

        {(onAddSavedJobActivity || onCreateThankYouDraft) && (
          <div
            data-testid="debrief-pipeline-sync-bar"
            className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-3 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <Briefcase className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                {uiLang === 'az'
                  ? 'Əlaqəli vakansiya:'
                  : uiLang === 'ru'
                  ? 'Связанная вакансия:'
                  : 'Link to saved job:'}
              </span>
              {savedJobs.length > 0 ? (
                <select
                  id="debrief-job-select"
                  value={linkedJobUrl}
                  onChange={(e) => setLinkedJobUrl(e.target.value)}
                  className="min-w-0 flex-1 md:max-w-xs px-2.5 py-1 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  {savedJobs.map((job) => (
                    <option key={job.sourceUrl} value={job.sourceUrl}>
                      {job.title} — {job.company}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {uiLang === 'az'
                    ? 'Saxlanılmış vakansiya yoxdur'
                    : uiLang === 'ru'
                    ? 'Нет сохранённых вакансий'
                    : 'No saved jobs yet'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onCreateThankYouDraft && (
                <button
                  id="debrief-thank-you-btn"
                  type="button"
                  disabled={!company.trim() && !role.trim() && !linkedJobUrl}
                  onClick={handleDraftThankYou}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-700 rounded-md hover:bg-slate-800 dark:hover:bg-teal-600 disabled:opacity-50 whitespace-nowrap"
                >
                  {thankYouCreated ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {thankYouCreated
                      ? uiLang === 'az'
                        ? 'Qaralama yaradıldı'
                        : uiLang === 'ru'
                        ? 'Черновик создан'
                        : 'Draft Created'
                      : uiLang === 'az'
                      ? 'Təşəkkür məktubu yaz'
                      : uiLang === 'ru'
                      ? 'Письмо благодарности'
                      : 'Draft Thank-You'}
                  </span>
                </button>
              )}

              {onAddSavedJobActivity && savedJobs.length > 0 && (
                <button
                  id="debrief-log-timeline-btn"
                  type="button"
                  disabled={!linkedJobUrl}
                  onClick={handleLogDebriefToTimeline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap"
                >
                  {loggedStamp ===
                  `${linkedJobUrl}:${performanceRating}:${interviewDate}` ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {uiLang === 'az'
                          ? 'Tarixçəyə yazıldı'
                          : uiLang === 'ru'
                          ? 'В таймлайне'
                          : 'Logged to timeline'}
                      </span>
                    </>
                  ) : (
                    <span>
                      {uiLang === 'az'
                        ? 'Tarixçəyə yaz'
                        : uiLang === 'ru'
                        ? 'В таймлайн'
                        : 'Log to Timeline'}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </form>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateLessons()}
            className="px-3 py-1 text-xs font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-300 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-950/70 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}

      {/* AI-Generated Key Lessons Learned Summary */}
      {activeEntry?.lessonsSummary && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-teal-800 dark:text-teal-300 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.keyLessonsTitle}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-teal-800 dark:text-teal-300">
                {getDebriefRating(activeEntry)}/5
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                {new Date(
                  activeEntry.lessonsSummary.generatedAt
                ).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Performance headline */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-md space-y-1">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {copy.headlineLabel}
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {activeEntry.lessonsSummary.headline}
            </p>
          </div>

          {/* Strengths vs Improvement areas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-teal-800 dark:text-teal-300">
                {copy.strengthsLabel}
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                {activeEntry.lessonsSummary.strengthsObserved.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                {copy.improvementsLabel}
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                {activeEntry.lessonsSummary.improvementAreas.map((area, i) => (
                  <li key={i}>{area}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Numbered Key Lessons Learned + Action Steps */}
          {activeEntry.lessonsSummary.keyLessons.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {activeEntry.lessonsSummary.keyLessons.map((item, idx) => (
                <div key={idx} className="py-3 space-y-1">
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.lesson}
                    </span>
                  </div>
                  {item.actionStep && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 pl-6 leading-relaxed">
                      <strong className="font-semibold text-slate-700 dark:text-slate-300">
                        {copy.actionStepPrefix}:{' '}
                      </strong>
                      <span>{item.actionStep}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Priority focus for next interview */}
          {activeEntry.lessonsSummary.nextInterviewFocus && (
            <div className="p-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-950 dark:text-teal-200">
              <strong className="font-semibold text-teal-900 dark:text-teal-100">
                {copy.nextFocusLabel}:{' '}
              </strong>
              <span>{activeEntry.lessonsSummary.nextInterviewFocus}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
