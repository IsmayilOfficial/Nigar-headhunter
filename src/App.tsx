import { useState, useEffect } from 'react';
import {
  MessageSquare,
  User,
  FileText,
  Briefcase,
  Award,
  Mail,
  LogOut,
  Menu,
  Trash2,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  CandidateProfile,
  ChatMessage,
  ChatToolEvent,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobListing,
  SavedJobApplicationStatus,
  UiLanguage,
  WorkspaceState,
  WorkspaceTab,
} from './types.ts';
import { NIGAR_FIRST_MESSAGE, UI_COPY } from './lib/i18n.ts';
import {
  clearAllUserData,
  createDefaultInterviewChecklist,
  createDefaultJobAlerts,
  createInitialChat,
  loadChat,
  loadLanguage,
  loadWorkspace,
  saveChat,
  saveLanguage,
  saveWorkspace,
} from './lib/storage.ts';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebaseAuth.ts';
import { GoogleSignInButton } from './components/GoogleSignInButton.tsx';
import { EmailConfirmModal } from './components/EmailConfirmModal.tsx';
import { DeleteUserDataModal } from './components/DeleteUserDataModal.tsx';
import { ChatView } from './components/ChatView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { DocumentsView } from './components/DocumentsView.tsx';
import { JobsView } from './components/JobsView.tsx';
import { InterviewPrepView } from './components/InterviewPrepView.tsx';
import { OutreachView } from './components/OutreachView.tsx';

export default function App() {
  const [uiLang, setUiLang] = useState<UiLanguage>(() => loadLanguage());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    loadWorkspace()
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadChat(loadLanguage())
  );
  const [chatLoading, setChatLoading] = useState(false);

  const [searchedJobs, setSearchedJobs] = useState<JobListing[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docPrefill, setDocPrefill] = useState<{
    role?: string;
    company?: string;
    jobDesc?: string;
  }>({});
  const [interviewPrefill, setInterviewPrefill] = useState<{
    role?: string;
    industry?: string;
  }>({});

  // Firebase / Gmail Auth state (access token cached in memory only)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(() =>
    getAccessToken()
  );
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState('');

  // Email Confirmation Modal state
  const [confirmDraft, setConfirmDraft] = useState<EmailDraft | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Delete User Data Modal state
  const [deleteDataModalOpen, setDeleteDataModalOpen] = useState(false);
  const [deletingUserData, setDeletingUserData] = useState(false);
  const [deleteDataNotice, setDeleteDataNotice] = useState('');

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setFirebaseUser(user);
        setGmailToken(token);
      },
      (user) => {
        setFirebaseUser(user);
        setGmailToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveChat(messages);
  }, [messages]);

  const handleLanguageChange = (lang: UiLanguage) => {
    setUiLang(lang);
    saveLanguage(lang);
    if (
      messages.length === 1 &&
      messages[0].id === 'nigar_welcome'
    ) {
      setMessages(createInitialChat(lang));
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice('');
    try {
      const res = await googleSignIn();
      if (res) {
        setFirebaseUser(res.user);
        setGmailToken(res.accessToken);
        if (!workspace.profile.email && res.user.email) {
          setWorkspace((prev) => ({
            ...prev,
            profile: { ...prev.profile, email: res.user.email || '' },
          }));
        }
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error ? err.message : 'Google Sign-In failed'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setFirebaseUser(null);
    setGmailToken(null);
  };

  const handleConfirmDeleteUserData = async () => {
    if (deletingUserData) return;
    setDeletingUserData(true);
    try {
      await logout().catch(() => undefined);
      const fresh = clearAllUserData(uiLang);
      setWorkspace(fresh.workspace);
      setMessages(fresh.messages);
      setSearchedJobs([]);
      setSelectedDocId(null);
      setDocPrefill({});
      setInterviewPrefill({});
      setConfirmDraft(null);
      setFirebaseUser(null);
      setGmailToken(null);
      setAuthNotice('');
      setDeleteDataModalOpen(false);
      setMobileMenuOpen(false);
      setActiveTab('chat');
      setDeleteDataNotice(UI_COPY[uiLang].deleteDataModal.successNotice);
    } finally {
      setDeletingUserData(false);
    }
  };

  const handleSendChat = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setChatLoading(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (gmailToken) {
        headers.Authorization = `Bearer ${gmailToken}`;
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          uiLang,
          profile: workspace.profile,
          drafts: workspace.drafts,
          followUps: workspace.followUps,
          userEmail: firebaseUser?.email || workspace.profile.email,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        toolEvents?: ChatToolEvent[];
        updatedProfile?: CandidateProfile;
        createdDocuments?: GeneratedDocument[];
        foundJobs?: JobListing[];
        createdDrafts?: EmailDraft[];
        sentDraftIds?: string[];
        createdFollowUps?: FollowUpRecord[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'NIGAR request failed');
      }

      setWorkspace((prev) => {
        const nextDocs = [
          ...(data.createdDocuments || []),
          ...prev.documents,
        ];
        const nextDrafts = [
          ...(data.createdDrafts || []),
          ...prev.drafts,
        ].map((d) =>
          data.sentDraftIds?.includes(d.id)
            ? { ...d, status: 'sent' as const, sentAt: new Date().toISOString() }
            : d
        );
        const nextFollowUps = [
          ...(data.createdFollowUps || []),
          ...prev.followUps,
        ];

        return {
          ...prev,
          profile: data.updatedProfile || prev.profile,
          documents: nextDocs,
          drafts: nextDrafts,
          followUps: nextFollowUps,
        };
      });

      if (data.foundJobs && data.foundJobs.length > 0) {
        setSearchedJobs(data.foundJobs);
      }

      const botMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        text: data.reply || '',
        timestamp: new Date().toISOString(),
        toolEvents: data.toolEvents,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `msg_${Date.now()}_err`,
        role: 'assistant',
        text:
          uiLang === 'az'
            ? `Xəta baş verdi: ${err instanceof Error ? err.message : 'Naməlum xəta'}`
            : `Произошла ошибка: ${err instanceof Error ? err.message : 'Неизвестная ошибка'}`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: 'nigar_welcome',
        role: 'assistant',
        text: NIGAR_FIRST_MESSAGE[uiLang],
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const handleConfirmSendEmail = async (editedDraft: EmailDraft) => {
    if (!gmailToken) {
      setAuthNotice(UI_COPY[uiLang].topbar.gmailNeedsReconnect);
      return;
    }
    setSendingEmail(true);
    try {
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmailToken}`,
        },
        body: JSON.stringify({
          to: editedDraft.to,
          subject: editedDraft.subject,
          body: editedDraft.body,
          threadId: editedDraft.threadId,
          confirmed: true,
        }),
      });
      const data = (await res.json()) as { sent?: boolean; error?: string };
      if (!res.ok || !data.sent) {
        throw new Error(data.error || 'Failed to send');
      }

      const now = new Date();
      const followDate = new Date();
      followDate.setDate(now.getDate() + 8); // ~6 working days

      setWorkspace((prev) => {
        const exists = prev.drafts.some((d) => d.id === editedDraft.id);
        const updatedDraft: EmailDraft = {
          ...editedDraft,
          status: 'sent',
          sentAt: now.toISOString(),
        };
        const drafts = exists
          ? prev.drafts.map((d) => (d.id === editedDraft.id ? updatedDraft : d))
          : [updatedDraft, ...prev.drafts];

        const companyName = editedDraft.company || editedDraft.to.split('@')[1] || 'Employer';
        const existingFuIndex = prev.followUps.findIndex(
          (f) => f.recipientEmail.toLowerCase() === editedDraft.to.toLowerCase()
        );

        let followUps = [...prev.followUps];
        if (editedDraft.isFollowUp && existingFuIndex >= 0) {
          const target = followUps[existingFuIndex];
          followUps[existingFuIndex] = {
            ...target,
            followUpsSent: Math.min(target.followUpsSent + 1, 2),
            nextFollowUpDate: followDate.toISOString(),
            status: target.followUpsSent + 1 >= 2 ? 'closed' : 'waiting',
          };
        } else if (existingFuIndex < 0) {
          followUps = [
            {
              id: `fu_${Date.now()}`,
              company: companyName,
              role: editedDraft.role || workspace.profile.targetRole || 'Position',
              recipientEmail: editedDraft.to,
              appliedAt: now.toISOString(),
              nextFollowUpDate: followDate.toISOString(),
              followUpsSent: 0,
              status: 'waiting',
            },
            ...followUps,
          ];
        }

        return { ...prev, drafts, followUps };
      });

      setConfirmDraft(null);
    } catch (err) {
      setAuthNotice(err instanceof Error ? err.message : 'Email send failed');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleToggleSaveJob = (job: JobListing) => {
    setWorkspace((prev) => {
      const exists = prev.savedJobs.some((s) => s.sourceUrl === job.sourceUrl);
      return {
        ...prev,
        savedJobs: exists
          ? prev.savedJobs.filter((s) => s.sourceUrl !== job.sourceUrl)
          : [
              {
                ...job,
                saved: true,
                applicationStatus: job.applicationStatus || 'saved',
              },
              ...prev.savedJobs,
            ],
      };
    });
  };

  const handleUpdateSavedJobStatus = (
    sourceUrl: string,
    status: SavedJobApplicationStatus
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) =>
        j.sourceUrl === sourceUrl ? { ...j, applicationStatus: status } : j
      ),
    }));
  };

  const handleTailorCvForJob = (job: JobListing) => {
    setDocPrefill({
      role: job.title,
      company: job.company,
      jobDesc: `${job.title} at ${job.company} (${job.location}). Key requirements/gaps: ${job.missingGaps.join(', ')}`,
    });
    setActiveTab('documents');
  };

  const handlePrepInterviewForJob = (job: JobListing) => {
    setInterviewPrefill({
      role: job.title,
      industry: workspace.profile.industry || '',
    });
    setActiveTab('interview');
  };

  const handleDraftEmailForJob = (job: JobListing) => {
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: '',
      subject: `${job.title} — ${workspace.profile.fullName || 'Application'}`,
      body:
        uiLang === 'az'
          ? `Hörmətli ${job.company} komandası,\n\n${job.title} vakansiyası ilə bağlı müraciət etmək istəyirəm. ${job.whyItFits}\n\nCV-mi nəzərdən keçirməyinizi xahiş edirəm.\n\nHörmətlə,\n${workspace.profile.fullName || ''}`
          : `Здравствуйте, команда ${job.company},\n\nОткликаюсь на позицию ${job.title}. ${job.whyItFits}\n\nБуду рад(а) обсудить мой опыт на собеседовании.\n\nС уважением,\n${workspace.profile.fullName || ''}`,
      company: job.company,
      role: job.title,
      status: 'pending_confirmation',
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, drafts: [draft, ...prev.drafts] }));
    setConfirmDraft(draft);
  };

  const handlePrepareFollowUpDraft = (record: FollowUpRecord) => {
    if (record.followUpsSent >= 2) return;
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: record.recipientEmail,
      subject: `Follow-up: ${record.role} — ${workspace.profile.fullName || ''}`,
      body:
        uiLang === 'az'
          ? `Hörmətli işə qəbul komandası,\n\n${new Date(record.appliedAt).toLocaleDateString()} tarixində ${record.company} şirkətindəki ${record.role} vəzifəsi üzrə göndərdiyim müraciətlə bağlı qısa olaraq maraqlanmaq istəyirdim. Vakansiya üzrə əlavə məlumat tələb olunarsa, məmnuniyyətlə təqdim edərəm.\n\nHörmətlə,\n${workspace.profile.fullName || ''}`
          : `Здравствуйте,\n\nХотелось бы вежливо уточнить статус моего отклика на позицию ${record.role} в компании ${record.company}, отправленного ${new Date(record.appliedAt).toLocaleDateString()}. Буду рад(а) предоставить любую дополнительную информацию.\n\nС уважением,\n${workspace.profile.fullName || ''}`,
      company: record.company,
      role: record.role,
      isFollowUp: true,
      status: 'pending_confirmation',
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, drafts: [draft, ...prev.drafts] }));
    setConfirmDraft(draft);
  };

  const copy = UI_COPY[uiLang];
  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof MessageSquare;
  }> = [
    { id: 'chat', label: copy.nav.chat, icon: MessageSquare },
    { id: 'profile', label: copy.nav.profile, icon: User },
    { id: 'documents', label: copy.nav.documents, icon: FileText },
    { id: 'jobs', label: copy.nav.jobs, icon: Briefcase },
    { id: 'interview', label: copy.nav.interview, icon: Award },
    { id: 'outreach', label: copy.nav.outreach, icon: Mail },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-5 flex items-center border-b border-slate-200">
          <div>
            <div className="font-display text-xl font-bold tracking-tight text-slate-900">
              {copy.brandTitle}
            </div>
            <div className="text-xs text-slate-500">{copy.brandSubtitle}</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Menu Utility Action + Quiet Profile Summary Footer inside Sidebar */}
        <div className="px-3 py-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setDeleteDataModalOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium text-red-700 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{copy.nav.deleteUserData}</span>
          </button>
        </div>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-slate-900 truncate">
            {workspace.profile.fullName ||
              (uiLang === 'az' ? 'Yeni Namizəd' : 'Новый кандидат')}
          </div>
          <div className="truncate text-slate-500">
            {workspace.profile.targetRole ||
              (uiLang === 'az' ? 'Hədəf seçilməyib' : 'Роль не задана')}
          </div>
          <div className="font-mono tabular-nums text-slate-500 pt-1">
            {workspace.documents.length} CV/Letter · {workspace.savedJobs.length}{' '}
            Jobs
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-xl font-bold text-slate-900">
                {copy.brandTitle}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDeleteDataModalOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium text-red-700 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>{copy.nav.deleteUserData}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar (3 clean zones per SaaS Dashboard contract) */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              <span>{copy.brandTitle}</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="text-slate-900 font-semibold">
                {copy.nav[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Bilingual Switcher AZ | RU */}
            <div
              className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                onClick={() => handleLanguageChange('az')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                  uiLang === 'az'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                AZ
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ru')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                  uiLang === 'ru'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                RU
              </button>
            </div>

            {/* Gmail / Google Auth Control */}
            {gmailToken && firebaseUser ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-slate-600 truncate max-w-[180px]">
                  {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{copy.topbar.signOut}</span>
                </button>
              </div>
            ) : (
              <GoogleSignInButton
                label={copy.topbar.signInGoogle}
                onClick={handleGoogleSignIn}
                disabled={isLoggingIn}
              />
            )}
          </div>
        </header>

        {authNotice && (
          <div className="px-6 py-2 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center justify-between no-print">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice('')}
              className="underline font-medium"
            >
              OK
            </button>
          </div>
        )}

        {deleteDataNotice && (
          <div className="px-6 py-2 bg-teal-50 border-b border-teal-200 text-xs text-teal-900 flex items-center justify-between no-print">
            <span>{deleteDataNotice}</span>
            <button
              type="button"
              onClick={() => setDeleteDataNotice('')}
              className="underline font-medium"
            >
              OK
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0">
          {activeTab === 'chat' && (
            <ChatView
              uiLang={uiLang}
              messages={messages}
              profile={workspace.profile}
              loading={chatLoading}
              onSendMessage={handleSendChat}
              onResetChat={handleResetChat}
              onNavigate={setActiveTab}
              onSelectDocument={(id) => setSelectedDocId(id)}
              onOpenDraftConfirm={(draft) => setConfirmDraft(draft)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              uiLang={uiLang}
              profile={workspace.profile}
              documents={workspace.documents}
              onSaveProfile={(updated) =>
                setWorkspace((prev) => ({ ...prev, profile: updated }))
              }
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsView
              uiLang={uiLang}
              profile={workspace.profile}
              documents={workspace.documents}
              selectedDocId={selectedDocId}
              prefillRole={docPrefill.role}
              prefillCompany={docPrefill.company}
              prefillJobDesc={docPrefill.jobDesc}
              onSelectDoc={setSelectedDocId}
              onDocumentCreated={(doc) =>
                setWorkspace((prev) => ({
                  ...prev,
                  documents: [doc, ...prev.documents],
                }))
              }
              onUpdateDocument={(updatedDoc) =>
                setWorkspace((prev) => ({
                  ...prev,
                  documents: prev.documents.map((d) =>
                    d.id === updatedDoc.id ? updatedDoc : d
                  ),
                }))
              }
              onDeleteDocument={(id) =>
                setWorkspace((prev) => ({
                  ...prev,
                  documents: prev.documents.filter((d) => d.id !== id),
                }))
              }
            />
          )}

          {activeTab === 'jobs' && (
            <JobsView
              uiLang={uiLang}
              profile={workspace.profile}
              jobs={searchedJobs}
              savedJobs={workspace.savedJobs}
              onJobsFound={setSearchedJobs}
              onToggleSaveJob={handleToggleSaveJob}
              onUpdateSavedJobStatus={handleUpdateSavedJobStatus}
              onTailorCvForJob={handleTailorCvForJob}
              onDraftEmailForJob={handleDraftEmailForJob}
              onPrepInterviewForJob={handlePrepInterviewForJob}
              jobAlerts={
                workspace.jobAlerts ||
                createDefaultJobAlerts(workspace.profile)!
              }
              gmailToken={gmailToken}
              gmailEmail={firebaseUser?.email || null}
              onGoogleSignIn={handleGoogleSignIn}
              onUpdateJobAlerts={(nextAlerts) =>
                setWorkspace((prev) => ({ ...prev, jobAlerts: nextAlerts }))
              }
              scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
              onAddScheduledEvents={(events) =>
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: [
                    ...events,
                    ...(prev.scheduledCalendarEvents || []),
                  ],
                }))
              }
              onRemoveScheduledEvent={(id) =>
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: (
                    prev.scheduledCalendarEvents || []
                  ).filter((ev) => ev.id !== id),
                }))
              }
            />
          )}

          {activeTab === 'interview' && (
            <InterviewPrepView
              uiLang={uiLang}
              profile={workspace.profile}
              interviewPrep={workspace.interviewPrep}
              checklist={
                workspace.interviewChecklist ||
                createDefaultInterviewChecklist(uiLang)
              }
              debriefs={workspace.postInterviewDebriefs || []}
              prefillRole={interviewPrefill.role}
              prefillIndustry={interviewPrefill.industry}
              gmailToken={gmailToken}
              scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
              onGoogleSignIn={handleGoogleSignIn}
              onAddScheduledEvents={(events) =>
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: [
                    ...events,
                    ...(prev.scheduledCalendarEvents || []),
                  ],
                }))
              }
              onRemoveScheduledEvent={(id) =>
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: (
                    prev.scheduledCalendarEvents || []
                  ).filter((ev) => ev.id !== id),
                }))
              }
              onSavePrepKit={(kit) =>
                setWorkspace((prev) => ({ ...prev, interviewPrep: kit }))
              }
              onUpdateChecklist={(nextChecklist) =>
                setWorkspace((prev) => ({
                  ...prev,
                  interviewChecklist: nextChecklist,
                }))
              }
              onUpdateDebriefs={(nextDebriefs) =>
                setWorkspace((prev) => ({
                  ...prev,
                  postInterviewDebriefs: nextDebriefs,
                }))
              }
              onClearPrefill={() => setInterviewPrefill({})}
            />
          )}

          {activeTab === 'outreach' && (
            <OutreachView
              uiLang={uiLang}
              profile={workspace.profile}
              gmailToken={gmailToken}
              gmailEmail={firebaseUser?.email || null}
              isLoggingIn={isLoggingIn}
              drafts={workspace.drafts}
              followUps={workspace.followUps}
              onGoogleSignIn={handleGoogleSignIn}
              onOpenConfirmModal={(draft) => setConfirmDraft(draft)}
              onAddDraft={(draft) =>
                setWorkspace((prev) => ({
                  ...prev,
                  drafts: [draft, ...prev.drafts],
                }))
              }
              onPrepareFollowUpDraft={handlePrepareFollowUpDraft}
            />
          )}
        </main>
      </div>

      {/* Explicit Email Confirmation Dialog */}
      <EmailConfirmModal
        draft={confirmDraft}
        uiLang={uiLang}
        sending={sendingEmail}
        onCancel={() => setConfirmDraft(null)}
        onConfirmSend={handleConfirmSendEmail}
      />

      {/* Explicit Delete User Data Confirmation Dialog */}
      <DeleteUserDataModal
        open={deleteDataModalOpen}
        uiLang={uiLang}
        deleting={deletingUserData}
        onCancel={() => setDeleteDataModalOpen(false)}
        onConfirm={handleConfirmDeleteUserData}
      />
    </div>
  );
}
