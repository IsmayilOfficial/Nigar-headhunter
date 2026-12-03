import React, { useState } from 'react';
import {
  Mail,
  RefreshCw,
  Send,
  AlertTriangle,
  Clock,
  Sparkles,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import type {
  CandidateProfile,
  EmailAnalysis,
  EmailDraft,
  FollowUpRecord,
  InboxEmail,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';

interface OutreachViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  gmailToken: string | null;
  gmailEmail: string | null;
  isLoggingIn: boolean;
  drafts: EmailDraft[];
  followUps: FollowUpRecord[];
  onGoogleSignIn: () => void;
  onOpenConfirmModal: (draft: EmailDraft) => void;
  onAddDraft: (draft: EmailDraft) => void;
  onPrepareFollowUpDraft: (record: FollowUpRecord) => void;
}

export const OutreachView: React.FC<OutreachViewProps> = ({
  uiLang,
  profile,
  gmailToken,
  gmailEmail,
  isLoggingIn,
  drafts,
  followUps,
  onGoogleSignIn,
  onOpenConfirmModal,
  onAddDraft,
  onPrepareFollowUpDraft,
}) => {
  const copy = UI_COPY[uiLang].outreach;
  const [inbox, setInbox] = useState<InboxEmail[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [inboxError, setInboxError] = useState('');
  const [showNewDraft, setShowNewDraft] = useState(false);
  const [newTo, setNewTo] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCompany, setNewCompany] = useState('');

  const handleLoadInbox = async () => {
    if (!gmailToken || loadingInbox) return;
    setLoadingInbox(true);
    setInboxError('');
    try {
      const res = await fetch('/api/gmail/inbox', {
        headers: { Authorization: `Bearer ${gmailToken}` },
      });
      const data = (await res.json()) as {
        emails?: InboxEmail[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to read inbox');
      }
      setInbox(data.emails || []);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Inbox error');
    } finally {
      setLoadingInbox(false);
    }
  };

  const handleAnalyzeEmail = async (email: InboxEmail) => {
    if (analyzingId) return;
    setAnalyzingId(email.id);
    try {
      const res = await fetch('/api/gmail/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: {
            from: email.from,
            subject: email.subject,
            date: email.date,
            body: email.body,
          },
          uiLang,
          profile,
        }),
      });
      const data = (await res.json()) as {
        analysis?: EmailAnalysis;
        error?: string;
      };
      if (!res.ok || !data.analysis) {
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {copy.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{copy.pageSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewDraft(!showNewDraft)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>
            {uiLang === 'az' ? 'Yeni məktub qaralaması' : 'Новый черновик'}
          </span>
        </button>
      </div>

      {/* Gmail Connection Banner if Not Authenticated */}
      {!gmailToken && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              {copy.connectTitle}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">{copy.connectDesc}</p>
          </div>
          <GoogleSignInButton
            label={UI_COPY[uiLang].topbar.signInGoogle}
            onClick={onGoogleSignIn}
            disabled={isLoggingIn}
          />
        </section>
      )}

      {/* Manual Single-Recipient Composer */}
      {showNewDraft && (
        <form
          onSubmit={handleCreateManualDraft}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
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
                  : 'Email рекрутера (строго 1 получатель)'
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
            <input
              type="text"
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder={uiLang === 'az' ? 'Şirkət adı' : 'Название компании'}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>
          <input
            type="text"
            required
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder={copy.confirmModal.subject}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <textarea
            rows={5}
            required
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder={copy.confirmModal.body}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewDraft(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
            >
              {copy.confirmModal.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800"
            >
              {uiLang === 'az' ? 'Qaralamanı saxla' : 'Сохранить черновик'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Drafts Queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {copy.draftsTitle}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {drafts.length}
            </span>
          </div>

          {drafts.length > 0 ? (
            <div className="divide-y divide-slate-200">
              {drafts.map((draft) => (
                <div key={draft.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {draft.subject}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {draft.to}
                        {draft.company ? ` · ${draft.company}` : ''}
                      </div>
                    </div>
                    {draft.status === 'sent' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {copy.sentLabel}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!gmailToken}
                        onClick={() => onOpenConfirmModal(draft)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>{copy.reviewAndSend}</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{draft.body}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">{copy.noDrafts}</p>
          )}
        </section>

        {/* Employer Inbox Analyzer */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {copy.inboxTitle}
              </h2>
              {gmailEmail && (
                <p className="text-xs text-slate-500 mt-0.5">{gmailEmail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleLoadInbox}
              disabled={!gmailToken || loadingInbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`}
              />
              <span>{loadingInbox ? copy.loadingInbox : copy.refreshInbox}</span>
            </button>
          </div>

          {inboxError && (
            <p className="text-xs text-red-600">{inboxError}</p>
          )}

          {inbox.length > 0 ? (
            <div className="divide-y divide-slate-200">
              {inbox.map((email) => (
                <div key={email.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {email.subject}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {email.from} · {email.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={analyzingId === email.id}
                      onClick={() => handleAnalyzeEmail(email)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap shrink-0 self-start"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {analyzingId === email.id
                          ? copy.analyzing
                          : copy.analyzeBtn}
                      </span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {email.snippet}
                  </p>

                  {email.analysis && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {copy.classifications[email.analysis.classification]}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {email.analysis.summary}
                      </p>
                      {email.analysis.scamAlert && (
                        <div className="flex items-start gap-2 text-red-800 bg-red-50 border border-red-200 p-2 rounded">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{email.analysis.scamAlert}</span>
                        </div>
                      )}
                      <div className="text-slate-800">
                        <strong>
                          {uiLang === 'az' ? 'Növbəti addım: ' : 'Следующий шаг: '}
                        </strong>
                        {email.analysis.nextAction}
                      </div>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleUseReplyDraft(email)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded hover:bg-slate-800"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{copy.useReplyDraft}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">{copy.noInbox}</p>
          )}
        </section>
      </div>

      {/* Follow-up Tracker */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {copy.followUpsTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{copy.followUpRule}</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {followUps.length}
          </span>
        </div>

        {followUps.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4 font-semibold">
                    {uiLang === 'az' ? 'Şirkət' : 'Компания'}
                  </th>
                  <th className="py-2 pr-4 font-semibold">
                    {uiLang === 'az' ? 'Vəzifə' : 'Должность'}
                  </th>
                  <th className="py-2 pr-4 font-semibold">
                    {uiLang === 'az' ? 'Müraciət tarixi' : 'Дата отправки'}
                  </th>
                  <th className="py-2 pr-4 font-semibold">
                    {uiLang === 'az' ? 'Növbəti Follow-up' : 'Следующий Follow-up'}
                  </th>
                  <th className="py-2 pr-4 font-semibold text-right">
                    {uiLang === 'az' ? 'Say' : 'Кол-во'}
                  </th>
                  <th className="py-2 text-right font-semibold">
                    {uiLang === 'az' ? 'Əməliyyat' : 'Действие'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {followUps.map((fu) => (
                  <tr key={fu.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {fu.company}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{fu.role}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-500">
                      {new Date(fu.appliedAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(fu.nextFollowUpDate).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-right text-slate-700">
                      {fu.followUpsSent}/2
                    </td>
                    <td className="py-2.5 text-right">
                      {fu.followUpsSent >= 2 ? (
                        <span className="text-xs text-slate-500 font-mono">
                          {copy.maxReached}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPrepareFollowUpDraft(fu)}
                          className="px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100 whitespace-nowrap"
                        >
                          {copy.prepareFollowUp}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">{copy.noFollowUps}</p>
        )}
      </section>
    </div>
  );
};
