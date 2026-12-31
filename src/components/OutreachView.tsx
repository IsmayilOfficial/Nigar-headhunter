import React, { useMemo, useState } from 'react';
import {
  Mail,
  RefreshCw,
  Send,
  AlertTriangle,
  Clock,
  Sparkles,
  CheckCircle2,
  Plus,
  Bell,
  BellOff,
  BellRing,
  Check,
  ArrowRight,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import type {
  CandidateProfile,
  EmailAnalysis,
  EmailDraft,
  FollowUpRecord,
  InboxEmail,
  JobListing,
  SavedJobActivityEntry,
  SavedJobApplicationStatus,
  SavedJobContact,
  UiLanguage,
} from '../types.ts';
import type {
  DesktopNotificationPermission,
  DueFollowUpItem,
} from '../lib/followUpNotifications.ts';
import { getLocalDateKey } from '../lib/followUpNotifications.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { getJobStaleInfo } from '../lib/jobPipelineUtils.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import { FollowUpTemplatesCard } from './FollowUpTemplatesCard.tsx';
import { FollowUpCadenceCard } from './FollowUpCadenceCard.tsx';
import { LinkedInDmGeneratorCard } from './LinkedInDmGeneratorCard.tsx';

interface OutreachViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  gmailToken: string | null;
  gmailEmail: string | null;
  isLoggingIn: boolean;
  drafts: EmailDraft[];
  followUps: FollowUpRecord[];
  dueFollowUps: DueFollowUpItem[];
  notificationPermission: DesktopNotificationPermission;
  desktopNotificationsEnabled: boolean;
  onEnableDesktopNotifications: () => void;
  onToggleDesktopNotifications: (enabled: boolean) => void;
  onTestDesktopNotifications: () => void;
  onGoogleSignIn: () => void;
  onOpenConfirmModal: (draft: EmailDraft) => void;
  onAddDraft: (draft: EmailDraft) => void;
  onDeleteDraft?: (draftId: string) => void;
  onPrepareFollowUpDraft: (record: FollowUpRecord) => void;
  onSnoozeFollowUp: (record: FollowUpRecord) => void;
  onMarkFollowUpReplied: (record: FollowUpRecord) => void;
  onAddFollowUp: (record: FollowUpRecord) => void;
  onDeleteFollowUp?: (followUpId: string) => void;
  savedJobs?: JobListing[];
  isSignedIn?: boolean;
  onUpdateSavedJobStatus?: (
    sourceUrl: string,
    status: SavedJobApplicationStatus
  ) => void;
  onSaveContactToJob?: (sourceUrl: string, contact: SavedJobContact) => void;
  onAddSavedJobActivity?: (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
}

const CLASSIFICATION_TO_STATUS: Partial<
  Record<EmailAnalysis['classification'], SavedJobApplicationStatus>
> = {
  interview_invite: 'interviewing',
  offer: 'offer',
  rejection: 'rejected',
};

function findMatchingSavedJob(
  email: InboxEmail,
  savedJobs: JobListing[]
): JobListing | null {
  if (!savedJobs.length) return null;
  const haystack = [
    email.from,
    email.subject,
    email.snippet,
    email.analysis?.summary || '',
  ]
    .join(' ')
    .toLowerCase();

  let bestJob: JobListing | null = null;
  let bestScore = 0;

  for (const job of savedJobs) {
    const company = (job.company || '').trim().toLowerCase();
    const title = (job.title || '').trim().toLowerCase();
    let score = 0;
    if (company.length >= 3 && haystack.includes(company)) {
      score += 2;
    }
    if (title.length >= 3 && haystack.includes(title)) {
      score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestJob = job;
    }
  }

  return bestScore > 0 ? bestJob : null;
}

export const OutreachView: React.FC<OutreachViewProps> = ({
  uiLang,
  profile,
  gmailToken,
  gmailEmail,
  isLoggingIn,
  drafts,
  followUps,
  dueFollowUps,
  notificationPermission,
  desktopNotificationsEnabled,
  onEnableDesktopNotifications,
  onToggleDesktopNotifications,
  onTestDesktopNotifications,
  onGoogleSignIn,
  onOpenConfirmModal,
  onAddDraft,
  onDeleteDraft,
  onPrepareFollowUpDraft,
  onSnoozeFollowUp,
  onMarkFollowUpReplied,
  onAddFollowUp,
  onDeleteFollowUp,
  savedJobs = [],
  isSignedIn = false,
  onUpdateSavedJobStatus,
  onSaveContactToJob,
  onAddSavedJobActivity,
}) => {
  const copy = UI_COPY[uiLang].outreach;
  const alertCopy = copy.followUpAlerts;
  const syncCopy = copy.kanbanSync;
  const stageLabels = UI_COPY[uiLang].jobs.pipelineSummary.stages;
  const [outreachSubTab, setOutreachSubTab] = useState<
    'drafts' | 'inbox' | 'followups' | 'linkedin_dms'
  >('drafts');
  const [inbox, setInbox] = useState<InboxEmail[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [inboxError, setInboxError] = useState('');
  const [showNewDraft, setShowNewDraft] = useState(false);
  const [newTo, setNewTo] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [draftFilter, setDraftFilter] = useState<'all' | 'pending' | 'sent'>('all');
  const [followUpFilter, setFollowUpFilter] = useState<
    'all' | 'ready' | 'waiting' | 'replied'
  >('all');

  const [showAddFollowUp, setShowAddFollowUp] = useState(false);
  const [fuCompany, setFuCompany] = useState('');
  const [fuRole, setFuRole] = useState('');
  const [fuEmail, setFuEmail] = useState('');
  const [fuDate, setFuDate] = useState(() => getLocalDateKey());
  const [manualKanbanJobUrl, setManualKanbanJobUrl] = useState<
    Record<string, string>
  >({});
  const [kanbanUpdatedNotice, setKanbanUpdatedNotice] = useState<
    Record<string, string>
  >({});

  const dueMap = useMemo(() => {
    const map = new Map<string, DueFollowUpItem>();
    for (const item of dueFollowUps) {
      map.set(item.record.id, item);
    }
    return map;
  }, [dueFollowUps]);

  const staleJobs = useMemo(() => {
    return savedJobs
      .map((job) => ({
        job,
        stale: getJobStaleInfo(job, uiLang),
      }))
      .filter((item) => item.stale.isStale)
      .sort((a, b) => b.stale.daysSinceUpdate - a.stale.daysSinceUpdate);
  }, [savedJobs, uiLang]);

  const handleDraftBumpForStaleJob = (job: JobListing, daysSinceUpdate: number) => {
    const emailContact = (job.contacts || []).find(
      (c) => c.channel === 'email' && c.handleOrEmail && c.handleOrEmail.includes('@')
    );
    const contactName = emailContact?.name?.trim() || '';
    const candidateName = profile.fullName?.trim() || '';
    const to = emailContact?.handleOrEmail?.trim() || '';
    const company = job.company?.trim() || '';
    const roleTitle = job.title?.trim() || '';

    const subject =
      uiLang === 'az'
        ? `Təqib: ${roleTitle}${company ? ` — ${company}` : ''}`
        : uiLang === 'ru'
        ? `Follow-up: ${roleTitle}${company ? ` — ${company}` : ''}`
        : `Follow-up: ${roleTitle}${company ? ` — ${company}` : ''}`;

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
      : 'Hi hiring team,';

    const body =
      uiLang === 'az'
        ? `${greeting}\n\n${company} şirkətindəki "${roleTitle}" vakansiyası üzrə müraciətimi qısa xatırlatmaq istədim (son yenilənmədən ${daysSinceUpdate} gün keçib). Rol mənim üçün çox maraqlıdır və növbəti mərhələlər və ya qısa müsahibə üçün uyğun olduğunuz vaxtı eşitməyə şad olaram.\n\nƏlavə sualınız olarsa məmnuniyyətlə cavablandıraram.\n\nHörmətlə,\n${candidateName || '[Adınız]'}`
        : uiLang === 'ru'
        ? `${greeting}\n\nХотел(а) бы коротко уточнить статус моей заявки на позицию «${roleTitle}» в ${company} (прошло ${daysSinceUpdate} дн. с последнего обновления). Эта роль по-прежнему мне очень интересна, и буду рад(а) обсудить следующие шаги или ответить на дополнительные вопросы.\n\nС уважением,\n${candidateName || '[Ваше имя]'}`
        : `${greeting}\n\nI wanted to briefly follow up on my application for the ${roleTitle} role at ${company} (it has been ${daysSinceUpdate} days since the last update). I remain very interested in the team and would be glad to share any additional details or connect for a quick conversation about next steps.\n\nBest regards,\n${candidateName || '[Your Name]'}`;

    const draft: EmailDraft = {
      id: `draft_bump_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      to,
      subject,
      body,
      company: company || undefined,
      role: roleTitle || undefined,
      status: 'pending_confirmation',
      isFollowUp: true,
      createdAt: new Date().toISOString(),
    };

    onAddDraft(draft);
    setOutreachSubTab('drafts');
    onOpenConfirmModal(draft);
  };

  const handleLoadInbox = async () => {
    if (!gmailToken || loadingInbox) return;
    recordDailyActivity('outreach');
    setLoadingInbox(true);
    setInboxError('');
    try {
      const data = await apiJson<{
        emails?: InboxEmail[];
        error?: string;
      }>('/api/gmail/inbox', {
        uiLang,
        googleAccessToken: gmailToken,
      });
      setInbox(data.emails || []);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Inbox error');
    } finally {
      setLoadingInbox(false);
    }
  };

  const handleAnalyzeEmail = async (email: InboxEmail) => {
    if (analyzingId) return;
    recordDailyActivity('outreach');
    setAnalyzingId(email.id);
    try {
      const data = await apiJson<{
        analysis?: EmailAnalysis;
        error?: string;
      }>('/api/gmail/analyze', {
        method: 'POST',
        uiLang,
        body: {
          email: {
            from: email.from,
            subject: email.subject,
            date: email.date,
            body: email.body,
          },
          uiLang,
          profile,
        },
      });
      if (!data.analysis) {
        throw new Error(data.error || 'Analysis failed');
      }
      setInbox((prev) =>
        prev.map((m) =>
          m.id === email.id ? { ...m, analysis: data.analysis } : m
        )
      );
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Analysis error');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleCreateManualDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTo.trim() || !newSubject.trim() || !newBody.trim()) return;
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: newTo.trim(),
      subject: newSubject.trim(),
      body: newBody.trim(),
      company: newCompany.trim() || undefined,
      status: 'pending_confirmation',
      createdAt: new Date().toISOString(),
    };
    onAddDraft(draft);
    setNewTo('');
    setNewSubject('');
    setNewBody('');
    setNewCompany('');
    setShowNewDraft(false);
  };

  const handleUseReplyDraft = (email: InboxEmail) => {
    if (!email.analysis) return;
    const emailMatch = email.from.match(/<([^>]+)>/);
    const recipient = emailMatch ? emailMatch[1] : email.from;
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: recipient,
      subject: email.analysis.draftReplySubject,
      body: email.analysis.draftReplyBody,
      threadId: email.threadId,
      status: 'pending_confirmation',
      createdAt: new Date().toISOString(),
    };
    onAddDraft(draft);
    onOpenConfirmModal(draft);
  };

  const handleCreateManualFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fuCompany.trim() || !fuRole.trim() || !fuDate) return;
    const [year, month, day] = fuDate.split('-').map(Number);
    const scheduled = new Date(year, (month || 1) - 1, day || 1, 9, 0, 0);
    const nowIso = new Date().toISOString();
    const record: FollowUpRecord = {
      id: `fu_${Date.now()}`,
      company: fuCompany.trim(),
      role: fuRole.trim(),
      recipientEmail: fuEmail.trim(),
      appliedAt: nowIso,
      nextFollowUpDate: scheduled.toISOString(),
      followUpsSent: 0,
      status: 'waiting',
    };
    onAddFollowUp(record);
    setFuCompany('');
    setFuRole('');
    setFuEmail('');
    setFuDate(getLocalDateKey());
    setShowAddFollowUp(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{copy.pageSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setOutreachSubTab('drafts');
              setShowNewDraft((prev) => (outreachSubTab === 'drafts' ? !prev : true));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {uiLang === 'az'
                ? 'Yeni məktub qaralaması'
                : uiLang === 'ru'
                  ? 'Новый черновик'
                  : 'New Email Draft'}
            </span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label={copy.pageTitle}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
        >
          <button
            id="outreach-subtab-drafts"
            type="button"
            role="tab"
            aria-selected={outreachSubTab === 'drafts'}
            onClick={() => setOutreachSubTab('drafts')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              outreachSubTab === 'drafts'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{copy.subTabs.drafts}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 ml-0.5">
              {drafts.length}
            </span>
          </button>

          <button
            id="outreach-subtab-inbox"
            type="button"
            role="tab"
            aria-selected={outreachSubTab === 'inbox'}
            onClick={() => setOutreachSubTab('inbox')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              outreachSubTab === 'inbox'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{copy.subTabs.inbox}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 ml-0.5">
              {inbox.length}
            </span>
          </button>

          <button
            id="outreach-subtab-followups"
            type="button"
            role="tab"
            aria-selected={outreachSubTab === 'followups'}
            onClick={() => setOutreachSubTab('followups')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              outreachSubTab === 'followups'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{copy.subTabs.followups}</span>
            <span
              className={`font-mono tabular-nums text-[11px] ml-0.5 ${
                dueFollowUps.length > 0 || staleJobs.length > 0
                  ? 'text-amber-700 dark:text-amber-300 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {followUps.length + staleJobs.length}
            </span>
          </button>

          <button
            id="outreach-subtab-linkedin-dms"
            type="button"
            role="tab"
            aria-selected={outreachSubTab === 'linkedin_dms'}
            onClick={() => setOutreachSubTab('linkedin_dms')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              outreachSubTab === 'linkedin_dms'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              {uiLang === 'ru'
                ? 'LinkedIn DM'
                : uiLang === 'az'
                  ? 'LinkedIn DM'
                  : 'LinkedIn DMs'}
            </span>
          </button>
        </div>
      </div>

      {/* Gmail Connection Banner if Not Authenticated */}
      {!gmailToken && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.connectTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">{copy.connectDesc}</p>
          </div>
          <GoogleSignInButton
            label={UI_COPY[uiLang].topbar.connectWorkspace}
            onClick={onGoogleSignIn}
            disabled={isLoggingIn}
          />
        </section>
      )}

      {/* Drafts Sub-tab Panel */}
      {outreachSubTab === 'drafts' && (
        <div className="space-y-6">
      {/* Manual Single-Recipient Composer */}
      {showNewDraft && (
        <form
          onSubmit={handleCreateManualDraft}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="email"
              required
              value={newTo}
              onChange={(e) => setNewTo(e.target.value)}
              placeholder={
                uiLang === 'az'
                  ? 'HR e-poçt ünvanı (yalnız 1 alıcı)'
                  : uiLang === 'ru'
                    ? 'Email рекрутера (строго 1 получатель)'
                    : 'Recruiter email (1 recipient only)'
              }
              className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <input
              type="text"
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder={
                uiLang === 'az'
                  ? 'Şirkət adı'
                  : uiLang === 'ru'
                    ? 'Название компании'
                    : 'Company name'
              }
              className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
          <input
            type="text"
            required
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder={copy.confirmModal.subject}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <textarea
            rows={5}
            required
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder={copy.confirmModal.body}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewDraft(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copy.confirmModal.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
            >
              {uiLang === 'az'
                ? 'Qaralamanı saxla'
                : uiLang === 'ru'
                  ? 'Сохранить черновик'
                  : 'Save Draft'}
            </button>
          </div>
        </form>
      )}

        {/* Drafts Queue */}
        <section
          id="outreach-drafts-panel"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.draftsTitle}
            </h2>

            {drafts.length > 0 && (() => {
              const pendingCount = drafts.filter((d) => d.status !== 'sent').length;
              const sentCount = drafts.filter((d) => d.status === 'sent').length;
              const tabs: { key: 'all' | 'pending' | 'sent'; label: string; count: number }[] = [
                {
                  key: 'all',
                  label: uiLang === 'az' ? 'Hamısı' : uiLang === 'ru' ? 'Все' : 'All',
                  count: drafts.length,
                },
                {
                  key: 'pending',
                  label: uiLang === 'az' ? 'Gözləyir' : uiLang === 'ru' ? 'Черновики' : 'Pending',
                  count: pendingCount,
                },
                {
                  key: 'sent',
                  label: uiLang === 'az' ? 'Göndərilib' : uiLang === 'ru' ? 'Отправлено' : 'Sent',
                  count: sentCount,
                },
              ];
              return (
                <div
                  role="tablist"
                  aria-label={copy.draftsTitle}
                  className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
                >
                  {tabs.map((tab) => (
                    <button
                      key={tab.key}
                      id={`outreach-draft-filter-${tab.key}`}
                      type="button"
                      role="tab"
                      aria-selected={draftFilter === tab.key}
                      onClick={() => setDraftFilter(tab.key)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                        draftFilter === tab.key
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums text-[11px] opacity-75">
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>

          {(() => {
            const visibleDrafts = drafts.filter((d) => {
              if (draftFilter === 'pending') return d.status !== 'sent';
              if (draftFilter === 'sent') return d.status === 'sent';
              return true;
            });

            if (drafts.length === 0) {
              return <p className="text-sm text-slate-500 dark:text-slate-400">{copy.noDrafts}</p>;
            }

            if (visibleDrafts.length === 0) {
              return (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  {uiLang === 'az'
                    ? 'Bu filtr üzrə qaralama yoxdur.'
                    : uiLang === 'ru'
                    ? 'Нет писем по выбранному фильтру.'
                    : 'No drafts match this filter.'}
                </p>
              );
            }

            return (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleDrafts.map((draft) => (
                  <div key={draft.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {draft.subject}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {draft.to}
                          {draft.company ? ` · ${draft.company}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {draft.status === 'sent' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {copy.sentLabel}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!gmailToken}
                            onClick={() => onOpenConfirmModal(draft)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" />
                            <span>{copy.reviewAndSend}</span>
                          </button>
                        )}
                        {onDeleteDraft && (
                          <button
                            type="button"
                            onClick={() => onDeleteDraft(draft.id)}
                            aria-label={
                              uiLang === 'az'
                                ? 'Qaralamanı sil'
                                : uiLang === 'ru'
                                ? 'Удалить черновик'
                                : 'Delete draft'
                            }
                            title={
                              uiLang === 'az'
                                ? 'Qaralamanı sil'
                                : uiLang === 'ru'
                                ? 'Удалить черновик'
                                : 'Delete draft'
                            }
                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{draft.body}</p>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>
        </div>
      )}

      {/* Employer Inbox Analyzer Sub-tab Panel */}
      {outreachSubTab === 'inbox' && (
        <section
          id="outreach-inbox-panel"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.inboxTitle}
              </h2>
              {gmailEmail && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{gmailEmail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleLoadInbox}
              disabled={!gmailToken || loadingInbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`}
              />
              <span>{loadingInbox ? copy.loadingInbox : copy.refreshInbox}</span>
            </button>
          </div>

          {inboxError && (
            <p className="text-xs text-red-600 dark:text-red-400">{inboxError}</p>
          )}

          {inbox.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {inbox.map((email) => (
                <div key={email.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {email.subject}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {email.from} · {email.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={analyzingId === email.id}
                      onClick={() => handleAnalyzeEmail(email)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap shrink-0 self-start"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {analyzingId === email.id
                          ? copy.analyzing
                          : copy.analyzeBtn}
                      </span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {email.snippet}
                  </p>

                  {email.analysis && (
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {copy.classifications[email.analysis.classification]}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {email.analysis.summary}
                      </p>
                      {email.analysis.scamAlert && (
                        <div className="flex items-start gap-2 text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-2 rounded">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{email.analysis.scamAlert}</span>
                        </div>
                      )}
                      <div className="text-slate-800 dark:text-slate-200">
                        <strong>
                          {uiLang === 'az'
                            ? 'Növbəti addım: '
                            : uiLang === 'ru'
                              ? 'Следующий шаг: '
                              : 'Next step: '}
                        </strong>
                        {email.analysis.nextAction}
                      </div>
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleUseReplyDraft(email)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded hover:bg-slate-800 dark:hover:bg-white"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{copy.useReplyDraft}</span>
                        </button>
                      </div>

                      {onUpdateSavedJobStatus &&
                        (() => {
                          const suggestedStatus =
                            CLASSIFICATION_TO_STATUS[
                              email.analysis!.classification
                            ];
                          if (!suggestedStatus) return null;
                          const matchedJob = findMatchingSavedJob(
                            email,
                            savedJobs
                          );
                          const targetStageLabel = stageLabels[suggestedStatus];
                          const updatedLabel = kanbanUpdatedNotice[email.id];
                          const selectedUrl =
                            manualKanbanJobUrl[email.id] || '';

                          const handleApplyStatus = (sourceUrl: string) => {
                            onUpdateSavedJobStatus(sourceUrl, suggestedStatus);
                            setKanbanUpdatedNotice((prev) => ({
                              ...prev,
                              [email.id]: `${syncCopy.updatedNotice} · ${targetStageLabel}`,
                            }));
                          };

                          return (
                            <div
                              data-testid={`kanban-sync-prompt-${email.id}`}
                              className="pt-2.5 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  {syncCopy.label}
                                </span>
                                {updatedLabel && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                                    <Check className="w-3 h-3" />
                                    <span>{updatedLabel}</span>
                                  </span>
                                )}
                              </div>

                              {matchedJob ? (
                                matchedJob.applicationStatus ===
                                suggestedStatus ? (
                                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                                    <span>
                                      {matchedJob.company} — {matchedJob.title}{' '}
                                      · {syncCopy.alreadyAtStatus} (
                                      {targetStageLabel})
                                    </span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`kanban-sync-btn-${email.id}`}
                                    onClick={() =>
                                      handleApplyStatus(matchedJob.sourceUrl)
                                    }
                                    className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors text-left"
                                  >
                                    <span>
                                      {syncCopy.moveBtnPrefix} &ldquo;
                                      {matchedJob.company} — {matchedJob.title}
                                      &rdquo;
                                    </span>
                                    <ArrowRight className="w-3 h-3 shrink-0" />
                                    <span>{targetStageLabel}</span>
                                  </button>
                                )
                              ) : savedJobs.length > 0 ? (
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                  <select
                                    aria-label={syncCopy.manualSelectLabel}
                                    value={selectedUrl}
                                    onChange={(e) =>
                                      setManualKanbanJobUrl((prev) => ({
                                        ...prev,
                                        [email.id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                                  >
                                    <option value="">
                                      {syncCopy.manualSelectPlaceholder}
                                    </option>
                                    {savedJobs.map((job) => (
                                      <option
                                        key={job.sourceUrl}
                                        value={job.sourceUrl}
                                      >
                                        {job.company} — {job.title}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={!selectedUrl}
                                    onClick={() =>
                                      handleApplyStatus(selectedUrl)
                                    }
                                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    <span>
                                      {syncCopy.manualApplyBtn} (
                                      {targetStageLabel})
                                    </span>
                                  </button>
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {syncCopy.noSavedJobsHint}
                                </p>
                              )}
                            </div>
                          );
                        })()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">{copy.noInbox}</p>
          )}
        </section>
      )}

      {/* Follow-up Tracker & AZ/RU/EN Templates Sub-tab Panel */}
      {outreachSubTab === 'followups' && (
        <div className="space-y-6">
          {staleJobs.length > 0 && (
            <section
              id="outreach-stale-jobs-panel"
              data-testid="outreach-stale-jobs-panel"
              className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-lg p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {uiLang === 'az'
                      ? 'Təqib gözləyən sakit vakansiyalar'
                      : uiLang === 'ru'
                      ? 'Затихшие вакансии, требующие follow-up'
                      : 'Stale Applications Needing Follow-Up'}
                  </h2>
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-700 dark:text-amber-300">
                    · {staleJobs.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {uiLang === 'az'
                    ? 'Bir kliklə təqib məktubu qaralaması yaradın'
                    : uiLang === 'ru'
                    ? 'Создайте черновик follow-up письма в один клик'
                    : 'Create a follow-up bump draft in one click'}
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {staleJobs.map(({ job, stale }) => {
                  const statusKey = (job.applicationStatus || 'saved') as SavedJobApplicationStatus;
                  const statusLabel = stageLabels[statusKey] || statusKey;
                  const emailContact = (job.contacts || []).find(
                    (c) => c.channel === 'email' && c.handleOrEmail
                  );
                  return (
                    <div
                      key={job.sourceUrl}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {job.title}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            · {job.company}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400 font-medium">
                            {statusLabel}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              stale.severity === 'urgent'
                                ? 'text-red-700 dark:text-red-300'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {stale.label}
                          </span>
                          {emailContact?.handleOrEmail && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                {emailContact.handleOrEmail}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleDraftBumpForStaleJob(job, stale.daysSinceUpdate)
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {uiLang === 'az'
                            ? 'Təqib məktubu yaz'
                            : uiLang === 'ru'
                            ? 'Черновик Follow-Up'
                            : 'Draft Bump'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <FollowUpCadenceCard
            uiLang={uiLang}
            profile={profile}
            savedJobs={savedJobs}
            onAddDraft={onAddDraft}
            onAddFollowUp={onAddFollowUp}
          />

          <FollowUpTemplatesCard
            uiLang={uiLang}
            profile={profile}
            savedJobs={savedJobs}
            onAddDraft={onAddDraft}
            onDraftAdded={() => setOutreachSubTab('drafts')}
          />

      <section
        id="outreach-followups-panel"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.followUpsTitle}
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                · {followUps.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.followUpRule}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Desktop Notification Permission & Status Control */}
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onEnableDesktopNotifications}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{alertCopy.desktopEnableBtn}</span>
              </button>
            )}

            {notificationPermission === 'granted' && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md">
                {desktopNotificationsEnabled ? (
                  <BellRing className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                ) : (
                  <BellOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                )}
                <span className="text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {desktopNotificationsEnabled
                    ? alertCopy.desktopActiveLabel
                    : alertCopy.desktopPausedLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleDesktopNotifications(!desktopNotificationsEnabled)}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                >
                  {desktopNotificationsEnabled
                    ? alertCopy.desktopTogglePause
                    : alertCopy.desktopToggleResume}
                </button>
                {desktopNotificationsEnabled && dueFollowUps.length > 0 && (
                  <button
                    type="button"
                    onClick={onTestDesktopNotifications}
                    className="font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline whitespace-nowrap"
                  >
                    {alertCopy.desktopTestBtn}
                  </button>
                )}
              </div>
            )}

            {notificationPermission === 'denied' && (
              <span className="text-xs text-amber-800 dark:text-amber-300">
                {alertCopy.desktopBlockedNote}
              </span>
            )}

            {notificationPermission === 'unsupported' && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {alertCopy.desktopUnsupportedNote}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowAddFollowUp((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <span>{alertCopy.addReminderBtn}</span>
            </button>
          </div>
        </div>

        {showAddFollowUp && (
          <form
            onSubmit={handleCreateManualFollowUp}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md items-center"
          >
            <input
              type="text"
              value={fuCompany}
              onChange={(e) => setFuCompany(e.target.value)}
              placeholder={alertCopy.addCompanyPlaceholder}
              required
              className="lg:col-span-3 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <input
              type="text"
              value={fuRole}
              onChange={(e) => setFuRole(e.target.value)}
              placeholder={alertCopy.addRolePlaceholder}
              required
              className="lg:col-span-3 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <input
              type="email"
              value={fuEmail}
              onChange={(e) => setFuEmail(e.target.value)}
              placeholder={alertCopy.addEmailPlaceholder}
              className="lg:col-span-2 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <input
              type="date"
              value={fuDate}
              onChange={(e) => setFuDate(e.target.value)}
              aria-label={alertCopy.addDateLabel}
              required
              className="lg:col-span-2 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddFollowUp(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
              >
                {alertCopy.cancelReminderBtn}
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
              >
                {alertCopy.saveReminderBtn}
              </button>
            </div>
          </form>
        )}

        {followUps.length > 0 ? (() => {
          const readyCount = followUps.filter(
            (fu) =>
              fu.status !== 'replied' &&
              fu.status !== 'closed' &&
              (fu.status === 'ready' || dueMap.has(fu.id))
          ).length;
          const repliedCount = followUps.filter((fu) => fu.status === 'replied').length;
          const waitingCount = followUps.filter(
            (fu) =>
              fu.status !== 'replied' &&
              fu.status !== 'closed' &&
              fu.status !== 'ready' &&
              !dueMap.has(fu.id)
          ).length;
          const filteredFollowUps = followUps.filter((fu) => {
            if (followUpFilter === 'all') return true;
            if (followUpFilter === 'replied') return fu.status === 'replied';
            if (followUpFilter === 'ready') {
              return (
                fu.status !== 'replied' &&
                fu.status !== 'closed' &&
                (fu.status === 'ready' || dueMap.has(fu.id))
              );
            }
            return (
              fu.status !== 'replied' &&
              fu.status !== 'closed' &&
              fu.status !== 'ready' &&
              !dueMap.has(fu.id)
            );
          });
          const tabLabels = {
            all: uiLang === 'az' ? 'Hamısı' : uiLang === 'ru' ? 'Все' : 'All',
            ready: uiLang === 'az' ? 'Hazır' : uiLang === 'ru' ? 'Готово' : 'Ready',
            waiting: uiLang === 'az' ? 'Gözləmədə' : uiLang === 'ru' ? 'Ожидание' : 'Waiting',
            replied: uiLang === 'az' ? 'Cavablanıb' : uiLang === 'ru' ? 'Отвечено' : 'Replied',
          };
          const emptyTabText =
            uiLang === 'az'
              ? 'Bu statusda follow-up yoxdur.'
              : uiLang === 'ru'
              ? 'Нет follow-up в этом статусе.'
              : 'No follow-ups in this status.';
          const deleteLabel =
            uiLang === 'az'
              ? 'Follow-up sil'
              : uiLang === 'ru'
              ? 'Удалить follow-up'
              : 'Delete follow-up';

          return (
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Follow-up status filter"
                className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
              >
                {(
                  [
                    { id: 'all', count: followUps.length },
                    { id: 'ready', count: readyCount },
                    { id: 'waiting', count: waitingCount },
                    { id: 'replied', count: repliedCount },
                  ] as const
                ).map((tab) => {
                  const active = followUpFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFollowUpFilter(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span>{tabLabels[tab.id]}</span>
                      <span className="font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredFollowUps.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-4 font-semibold">
                          {uiLang === 'az' ? 'Şirkət' : uiLang === 'ru' ? 'Компания' : 'Company'}
                        </th>
                        <th className="py-2 pr-4 font-semibold">
                          {uiLang === 'az' ? 'Vəzifə' : uiLang === 'ru' ? 'Должность' : 'Role'}
                        </th>
                        <th className="py-2 pr-4 font-semibold">
                          {uiLang === 'az' ? 'Müraciət tarixi' : uiLang === 'ru' ? 'Дата отправки' : 'Applied'}
                        </th>
                        <th className="py-2 pr-4 font-semibold">
                          {uiLang === 'az' ? 'Növbəti Follow-up' : uiLang === 'ru' ? 'Следующий Follow-up' : 'Next Follow-up'}
                        </th>
                        <th className="py-2 pr-4 font-semibold text-right">
                          {uiLang === 'az' ? 'Say' : uiLang === 'ru' ? 'Кол-во' : 'Count'}
                        </th>
                        <th className="py-2 text-right font-semibold">
                          {uiLang === 'az' ? 'Əməliyyat' : uiLang === 'ru' ? 'Действие' : 'Action'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredFollowUps.map((fu) => {
                        const dueInfo = dueMap.get(fu.id);
                        return (
                          <tr
                            key={fu.id}
                            className={
                              dueInfo
                                ? 'bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }
                          >
                            <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                              {fu.company}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">{fu.role}</td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                              {new Date(fu.appliedAt).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums text-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {dueInfo ? (
                                  <BellRing className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                                )}
                                <span
                                  className={
                                    dueInfo
                                      ? 'font-semibold text-amber-900 dark:text-amber-200'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }
                                >
                                  {new Date(fu.nextFollowUpDate).toLocaleDateString()}
                                </span>
                                {dueInfo && (
                                  <span className="font-sans font-medium text-amber-800 dark:text-amber-300">
                                    ·{' '}
                                    {dueInfo.isToday
                                      ? alertCopy.dueTodayLabel
                                      : `${dueInfo.daysOverdue} ${alertCopy.overdueSuffix}`}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-right text-slate-700 dark:text-slate-300">
                              {fu.followUpsSent}/2
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {fu.status === 'replied' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 dark:text-teal-300">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{alertCopy.repliedStatusLabel}</span>
                                  </span>
                                ) : fu.followUpsSent >= 2 || fu.status === 'closed' ? (
                                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                    {copy.maxReached}
                                  </span>
                                ) : (
                                  <>
                                    {dueInfo && (
                                      <button
                                        type="button"
                                        onClick={() => onSnoozeFollowUp(fu)}
                                        className="px-2 py-1 text-xs font-medium text-amber-900 dark:text-amber-200 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded hover:bg-amber-100/70 dark:hover:bg-amber-900/40 whitespace-nowrap"
                                      >
                                        {alertCopy.snoozeBtn}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onMarkFollowUpReplied(fu)}
                                      className="px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                                    >
                                      {alertCopy.markRepliedBtn}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onPrepareFollowUpDraft(fu)}
                                      className="px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                                    >
                                      {copy.prepareFollowUp}
                                    </button>
                                  </>
                                )}
                                {onDeleteFollowUp && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteFollowUp(fu.id)}
                                    aria-label={deleteLabel}
                                    title={deleteLabel}
                                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">{emptyTabText}</p>
              )}
            </div>
          );
        })() : (
          <p className="text-sm text-slate-500 dark:text-slate-400">{copy.noFollowUps}</p>
        )}
      </section>
        </div>
      )}

      {/* LinkedIn DM & Referral Message Generator Sub-tab Panel */}
      {outreachSubTab === 'linkedin_dms' && (
        <div
          id="outreach-linkedin-dms-panel"
          role="tabpanel"
          aria-labelledby="outreach-subtab-linkedin-dms"
        >
          <LinkedInDmGeneratorCard
            uiLang={uiLang}
            profile={profile}
            savedJobs={savedJobs}
            isSignedIn={isSignedIn || Boolean(gmailToken)}
            onGoogleSignIn={onGoogleSignIn}
            onSaveContactToJob={onSaveContactToJob}
            onLogActivityToJob={onAddSavedJobActivity}
          />
        </div>
      )}
    </div>
  );
};
