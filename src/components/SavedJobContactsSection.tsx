import React, { useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageSquarePlus,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  JobListing,
  SavedJobActivityEntry,
  SavedJobContact,
  SavedJobContactChannel,
  SavedJobContactStatus,
  UiLanguage,
} from '../types.ts';

interface SavedJobContactsSectionProps {
  uiLang: UiLanguage;
  job: JobListing;
  onUpdateContacts: (
    nextContacts: SavedJobContact[],
    activity?: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => void;
  onDraftEmailForContact?: (contact: SavedJobContact) => void;
}

function addDaysDateKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayDateKey(): string {
  return addDaysDateKey(0);
}

const COPY: Record<
  UiLanguage,
  {
    title: string;
    addBtn: string;
    cancelBtn: string;
    saveBtn: string;
    empty: string;
    namePlaceholder: string;
    rolePlaceholder: string;
    handlePlaceholder: string;
    nextBumpLabel: string;
    bumpBtn: string;
    markRepliedBtn: string;
    removeAria: string;
    dueNow: string;
    bumpsLabel: string;
    channels: Record<SavedJobContactChannel, string>;
    statuses: Record<SavedJobContactStatus, string>;
  }
> = {
  az: {
    title: 'Rekruter və referal əlaqələri',
    addBtn: 'Əlaqə əlavə et',
    cancelBtn: 'Ləğv et',
    saveBtn: 'Əlavə et',
    empty:
      'Hələ rekruter və ya referal əlaqəsi əlavə edilməyib. İlk DM pinqinizi izləmək üçün əlaqə əlavə edin.',
    namePlaceholder: 'Ad Soyad (məs. Aysel Əliyeva)',
    rolePlaceholder: 'Vəzifə (Tech Recruiter / Hiring Manager)',
    handlePlaceholder: 'LinkedIn URL / e-poçt / @istifadəçi',
    nextBumpLabel: 'Növbəti DM pinq',
    bumpBtn: 'DM pinq qeyd et',
    markRepliedBtn: 'Cavab verdi',
    removeAria: 'Əlaqəni sil',
    dueNow: 'Pinq vaxtıdır',
    bumpsLabel: 'pinq',
    channels: {
      linkedin: 'LinkedIn',
      email: 'Email',
      phone: 'Telefon',
      other: 'Digər',
    },
    statuses: {
      to_reach_out: 'Yazılacaq',
      reached_out: 'İlk mesaj göndərilib',
      bumped: 'DM pinq göndərilib',
      replied: 'Cavab verdi',
      referred: 'Referal etdi',
    },
  },
  ru: {
    title: 'Рекрутеры и рефералы',
    addBtn: 'Добавить контакт',
    cancelBtn: 'Отмена',
    saveBtn: 'Сохранить',
    empty:
      'Контакты по этой вакансии пока не добавлены. Добавьте рекрутера или нанимающего менеджера, чтобы отслеживать DM-пинги.',
    namePlaceholder: 'Имя и фамилия (напр. Айсель Алиева)',
    rolePlaceholder: 'Роль (Tech Recruiter / Hiring Manager)',
    handlePlaceholder: 'LinkedIn URL / email / @username',
    nextBumpLabel: 'Следующий DM-пинг',
    bumpBtn: 'Записать пинг',
    markRepliedBtn: 'Ответил(а)',
    removeAria: 'Удалить контакт',
    dueNow: 'Пора напомнить',
    bumpsLabel: 'пинг.',
    channels: {
      linkedin: 'LinkedIn',
      email: 'Email',
      phone: 'Телефон',
      other: 'Другое',
    },
    statuses: {
      to_reach_out: 'Написать',
      reached_out: 'Написал(а)',
      bumped: 'Отправлен пинг',
      replied: 'Ответил(а)',
      referred: 'Дал(а) реферал',
    },
  },
  en: {
    title: 'Recruiter & Referral Contacts',
    addBtn: 'Add Contact',
    cancelBtn: 'Cancel',
    saveBtn: 'Add',
    empty:
      'No recruiter or hiring manager contacts tracked for this job yet. Add a contact to schedule DM bumps.',
    namePlaceholder: 'Full name (e.g. Aysel Aliyeva)',
    rolePlaceholder: 'Role (Tech Recruiter / Hiring Manager)',
    handlePlaceholder: 'LinkedIn URL / email / @handle',
    nextBumpLabel: 'Next DM bump',
    bumpBtn: 'Log DM Bump',
    markRepliedBtn: 'Mark Replied',
    removeAria: 'Remove contact',
    dueNow: 'Bump due',
    bumpsLabel: 'bumps',
    channels: {
      linkedin: 'LinkedIn',
      email: 'Email',
      phone: 'Phone',
      other: 'Other',
    },
    statuses: {
      to_reach_out: 'To reach out',
      reached_out: 'Reached out',
      bumped: 'Bumped',
      replied: 'Replied',
      referred: 'Referred',
    },
  },
};

export const SavedJobContactsSection: React.FC<SavedJobContactsSectionProps> = ({
  uiLang,
  job,
  onUpdateContacts,
  onDraftEmailForContact,
}) => {
  const c = COPY[uiLang];
  const contacts = Array.isArray(job.contacts) ? job.contacts : [];
  const todayKey = getTodayDateKey();

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [channel, setChannel] = useState<SavedJobContactChannel>('linkedin');
  const [handleOrEmail, setHandleOrEmail] = useState('');
  const [nextBumpAt, setNextBumpAt] = useState(() => addDaysDateKey(4));
  const [copiedContactId, setCopiedContactId] = useState<string | null>(null);

  const handleCopyContact = async (contact: SavedJobContact) => {
    const raw = contact.handleOrEmail?.trim();
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedContactId(contact.id);
      window.setTimeout(
        () => setCopiedContactId((prev) => (prev === contact.id ? null : prev)),
        1800
      );
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const newContact: SavedJobContact = {
      id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName.slice(0, 120),
      roleTitle: roleTitle.trim().slice(0, 120) || undefined,
      channel,
      handleOrEmail: handleOrEmail.trim().slice(0, 200) || undefined,
      status: 'reached_out',
      lastContactedAt: new Date().toISOString(),
      nextBumpAt: nextBumpAt || addDaysDateKey(4),
      bumpCount: 0,
    };

    onUpdateContacts([newContact, ...contacts], {
      kind: 'action',
      summary: `${c.addBtn}: ${newContact.name} (${c.channels[channel]})`,
    });

    setName('');
    setRoleTitle('');
    setHandleOrEmail('');
    setNextBumpAt(addDaysDateKey(4));
    setAdding(false);
  };

  const handleLogBump = (contact: SavedJobContact) => {
    const nowIso = new Date().toISOString();
    const nextBump = addDaysDateKey(5);
    const nextCount = (contact.bumpCount || 0) + 1;
    const updated = contacts.map((item) =>
      item.id === contact.id
        ? {
            ...item,
            bumpCount: nextCount,
            status: 'bumped' as const,
            lastContactedAt: nowIso,
            nextBumpAt: nextBump,
          }
        : item
    );
    onUpdateContacts(updated, {
      kind: 'action',
      summary: `${c.bumpBtn} #${nextCount} — ${contact.name} (${c.channels[contact.channel]})`,
    });
  };

  const handleMarkReplied = (contact: SavedJobContact) => {
    const updated = contacts.map((item) =>
      item.id === contact.id
        ? {
            ...item,
            status: 'replied' as const,
            nextBumpAt: undefined,
            lastContactedAt: new Date().toISOString(),
          }
        : item
    );
    onUpdateContacts(updated, {
      kind: 'action',
      summary: `${c.markRepliedBtn} — ${contact.name}`,
    });
  };

  const handleStatusChange = (
    contactId: string,
    nextStatus: SavedJobContactStatus
  ) => {
    const updated = contacts.map((item) =>
      item.id === contactId
        ? {
            ...item,
            status: nextStatus,
            nextBumpAt:
              nextStatus === 'replied' || nextStatus === 'referred'
                ? undefined
                : item.nextBumpAt || addDaysDateKey(4),
          }
        : item
    );
    onUpdateContacts(updated);
  };

  const handleRemoveContact = (contactId: string) => {
    onUpdateContacts(contacts.filter((item) => item.id !== contactId));
  };

  return (
    <div
      data-testid="saved-job-contacts-section"
      className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          <Users className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
          <span>{c.title}</span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({contacts.length})
          </span>
        </div>
        <button
          id="drawer-add-contact-toggle-btn"
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
        >
          <Plus className="w-3 h-3" />
          <span>{adding ? c.cancelBtn : c.addBtn}</span>
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAddContact}
          className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              id="contact-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={c.namePlaceholder}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700"
            />
            <input
              id="contact-role-input"
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder={c.rolePlaceholder}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              aria-label="Channel"
              value={channel}
              onChange={(e) =>
                setChannel(e.target.value as SavedJobContactChannel)
              }
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700"
            >
              <option value="linkedin">{c.channels.linkedin}</option>
              <option value="email">{c.channels.email}</option>
              <option value="phone">{c.channels.phone}</option>
              <option value="other">{c.channels.other}</option>
            </select>
            <input
              id="contact-handle-input"
              type="text"
              value={handleOrEmail}
              onChange={(e) => setHandleOrEmail(e.target.value)}
              placeholder={c.handlePlaceholder}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700"
            />
            <input
              id="contact-next-bump-input"
              type="date"
              aria-label={c.nextBumpLabel}
              value={nextBumpAt}
              onChange={(e) => setNextBumpAt(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="flex justify-end">
            <button
              id="contact-submit-btn"
              type="submit"
              disabled={!name.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>{c.saveBtn}</span>
            </button>
          </div>
        </form>
      )}

      {contacts.length === 0 ? (
        <div className="py-4 px-3 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
          {c.empty}
        </div>
      ) : (
        <div className="space-y-2">
          {contacts.map((contact) => {
            const isDue =
              contact.status !== 'replied' &&
              contact.status !== 'referred' &&
              Boolean(contact.nextBumpAt) &&
              contact.nextBumpAt!.slice(0, 10) <= todayKey;

            return (
              <div
                key={contact.id}
                data-testid="saved-job-contact-item"
                className={`p-3 rounded-md border space-y-2 ${
                  isDue
                    ? 'border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {contact.name}
                      </span>
                      {contact.roleTitle && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {contact.roleTitle}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-mono text-[10px] uppercase text-slate-600 dark:text-slate-400">
                        {c.channels[contact.channel]}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {contact.handleOrEmail && (
                        <span className="truncate max-w-[220px]">
                          {contact.handleOrEmail}
                        </span>
                      )}
                      <span className="font-mono tabular-nums">
                        {contact.bumpCount} {c.bumpsLabel}
                      </span>
                      {contact.nextBumpAt && (
                        <span
                          className={`font-mono tabular-nums ${
                            isDue
                              ? 'font-semibold text-amber-800 dark:text-amber-300'
                              : ''
                          }`}
                        >
                          {isDue ? c.dueNow : c.nextBumpLabel}:{' '}
                          {contact.nextBumpAt.slice(0, 10)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveContact(contact.id)}
                    aria-label={c.removeAria}
                    className="p-1 text-slate-400 hover:text-rose-700 dark:text-slate-500 dark:hover:text-rose-400 rounded shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <select
                    aria-label="Contact status"
                    value={contact.status}
                    onChange={(e) =>
                      handleStatusChange(
                        contact.id,
                        e.target.value as SavedJobContactStatus
                      )
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    <option value="to_reach_out">{c.statuses.to_reach_out}</option>
                    <option value="reached_out">{c.statuses.reached_out}</option>
                    <option value="bumped">{c.statuses.bumped}</option>
                    <option value="replied">{c.statuses.replied}</option>
                    <option value="referred">{c.statuses.referred}</option>
                  </select>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {contact.handleOrEmail?.trim() && (
                      <button
                        type="button"
                        onClick={() => void handleCopyContact(contact)}
                        title={
                          uiLang === 'az'
                            ? 'E-poçt/əlaqəni kopyala'
                            : uiLang === 'ru'
                            ? 'Копировать email/контакт'
                            : 'Copy email/contact'
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {copiedContactId === contact.id ? (
                          <Check className="w-3 h-3 text-teal-700 dark:text-teal-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedContactId === contact.id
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
                    )}
                    {onDraftEmailForContact && (
                      <button
                        id={`contact-draft-email-btn-${contact.id}`}
                        type="button"
                        onClick={() => onDraftEmailForContact(contact)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap"
                      >
                        <Mail className="w-3 h-3" />
                        <span>
                          {uiLang === 'az'
                            ? 'Məktub yaz'
                            : uiLang === 'ru'
                            ? 'Написать'
                            : 'Draft Email'}
                        </span>
                      </button>
                    )}
                    {contact.status !== 'replied' &&
                      contact.status !== 'referred' && (
                        <>
                          <button
                            id={`contact-bump-btn-${contact.id}`}
                            type="button"
                            onClick={() => handleLogBump(contact)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" />
                            <span>{c.bumpBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkReplied(contact)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Check className="w-3 h-3" />
                            <span>{c.markRepliedBtn}</span>
                          </button>
                        </>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
