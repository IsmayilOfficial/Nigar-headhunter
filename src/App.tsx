import { useState, useEffect, useMemo, useRef } from 'react';
import {
  MessageSquare,
  User,
  FileText,
  Briefcase,
  Award,
  Mail,
  Compass,
  Command,
  ChevronUp,
  Download,
  Home,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  CandidateProfile,
  ChatAttachmentMeta,
  ChatAttachmentUpload,
  ChatMessage,
  ChatToolEvent,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobListing,
  SavedJobActivityEntry,
  SavedJobApplicationStatus,
  ThemeMode,
  UiLanguage,
  WorkspaceState,
  WorkspaceTab,
} from './types.ts';
import { NIGAR_FIRST_MESSAGE, UI_COPY } from './lib/i18n.ts';
import {
  applyThemeClass,
  clearAllUserData,
  createDefaultInterviewChecklist,
  createDefaultJobAlerts,
  createInitialChat,
  ensureDocumentVersions,
  exportWorkspaceBackupJson,
  loadChat,
  loadLanguage,
  loadTheme,
  loadWorkspace,
  parseAndValidateBackupJson,
  saveChat,
  saveLanguage,
  saveTheme,
  saveWorkspace,
} from './lib/storage.ts';
import {
  dismissBannerItemsForToday,
  dispatchFollowUpDesktopNotifications,
  getDesktopNotificationPermission,
  getDueFollowUps,
  getLocalDateKey,
  getSnoozedFollowUpDate,
  isItemDismissedForToday,
  loadDesktopNotificationsEnabled,
  loadDismissedBannerKeys,
  requestDesktopNotificationPermission,
  saveDesktopNotificationsEnabled,
  type DesktopNotificationPermission,
} from './lib/followUpNotifications.ts';
import {
  dispatchJobMatchDesktopNotifications,
  filterRelevantNewJobs,
} from './lib/jobMatchMonitor.ts';
import {
  connectWorkspaceGoogle,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebaseAuth.ts';
import {
  deleteCloudUserData,
  isWorkspaceMeaningful,
  loadCloudWorkspace,
  saveCloudChat,
  saveCloudWorkspace,
  testFirestoreConnection,
} from './lib/firestoreSync.ts';
import {
  createDemoWorkspace,
  isDemoModeActive,
  setDemoModeActive,
} from './lib/demoWorkspace.ts';
import { apiJson, setGlobalApiErrorListener } from './lib/apiClient.ts';
import {
  getStreakSummary,
  loadActivityStreak,
  recordDailyActivity,
  subscribeActivityStreak,
  type ActivityStreakState,
} from './lib/activityStreak.ts';
import { GoogleSignInButton } from './components/GoogleSignInButton.tsx';
import { EmailConfirmModal } from './components/EmailConfirmModal.tsx';
import { DeleteUserDataModal } from './components/DeleteUserDataModal.tsx';
import { FollowUpAlertBanner } from './components/FollowUpAlertBanner.tsx';
import { SidebarStreakCard } from './components/SidebarStreakCard.tsx';
import { ChatView } from './components/ChatView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { DocumentsView } from './components/DocumentsView.tsx';
import { JobsView } from './components/JobsView.tsx';
import { InterviewPrepView } from './components/InterviewPrepView.tsx';
import { OutreachView } from './components/OutreachView.tsx';
import { InsightsView } from './components/InsightsView.tsx';
import { CommandPaletteModal } from './components/CommandPaletteModal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { ApplicationKitModal } from './components/ApplicationKitModal.tsx';
import { PWAInstallBanner } from './components/PWAInstallBanner.tsx';
import { getGuestTrialState } from './lib/guestTrial.ts';

export default function App() {
  const [uiLang, setUiLang] = useState<UiLanguage>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarToolsOpen, setSidebarToolsOpen] = useState(false);
  const sidebarDropdownRef = useRef<HTMLDivElement | null>(null);
  const mobileDropdownRef = useRef<HTMLDivElement | null>(null);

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
    initialSubTab?: 'create' | 'ats';
  }>({});
  const [interviewPrefill, setInterviewPrefill] = useState<{
    role?: string;
    industry?: string;
    initialSubTab?: 'prep' | 'simulator' | 'negotiation' | 'calendar';
    jobId?: string;
    voiceMode?: boolean;
  }>({});
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [initialDrawerJobUrl, setInitialDrawerJobUrl] = useState<string | null>(null);
  const [initialDrawerTab, setInitialDrawerTab] = useState<'overview' | 'intel' | 'timeline'>('overview');
  const [focusWeeklyReportVersion, setFocusWeeklyReportVersion] = useState(0);

  // Firebase / Gmail Auth state (access token cached in memory only)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(() =>
    getAccessToken()
  );
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState('');

  // Sample Demo Mode & Firestore Cloud Sync state
  const [demoMode, setDemoMode] = useState<boolean>(() => isDemoModeActive());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    'local' | 'loading' | 'syncing' | 'synced' | 'error'
  >('local');
  const cloudHydratedUidRef = useRef<string | null>(null);
  const cloudDocIdsRef = useRef<Set<string>>(new Set());
  const cloudJobIdsRef = useRef<Set<string>>(new Set());
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('nigar_landing_entered_v1') !== '1';
    } catch {
      return true;
    }
  });
  const [applicationKitJob, setApplicationKitJob] = useState<JobListing | null>(null);
  const lastSavedWsHashRef = useRef<string>('');
  const lastSavedChatHashRef = useRef<string>('');

  // Email Confirmation Modal state
  const [confirmDraft, setConfirmDraft] = useState<EmailDraft | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Delete User Data Modal state
  const [deleteDataModalOpen, setDeleteDataModalOpen] = useState(false);
  const [deletingUserData, setDeletingUserData] = useState(false);
  const [deleteDataNotice, setDeleteDataNotice] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [backupNoticeKind, setBackupNoticeKind] = useState<'success' | 'error'>('success');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  // Follow-up Arrival Alerts & Desktop Notifications state
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [dismissedBannerKeys, setDismissedBannerKeys] = useState<
    Record<string, boolean>
  >(() => loadDismissedBannerKeys());
  const [notificationPermission, setNotificationPermission] =
    useState<DesktopNotificationPermission>(() =>
      getDesktopNotificationPermission()
    );
  const [desktopNotificationsEnabled, setDesktopNotificationsEnabled] =
    useState<boolean>(() => loadDesktopNotificationsEnabled());

  // Daily Activity Streak state
  const [streakState, setStreakState] = useState<ActivityStreakState>(() =>
    loadActivityStreak()
  );

  // Automated Job Match Alerts Monitor state
  const [monitorChecking, setMonitorChecking] = useState(false);
  const [monitorStatusMessage, setMonitorStatusMessage] = useState('');
  const [monitorStatusKind, setMonitorStatusKind] = useState<
    'success' | 'info' | 'error'
  >('info');
  const monitorRunningRef = useRef(false);
  const monitorLatestStateRef = useRef({
    workspace,
    firebaseUser,
    uiLang,
  });
  monitorLatestStateRef.current = { workspace, firebaseUser, uiLang };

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
    setGlobalApiErrorListener((event) => {
      if (event.status === 401 || event.status === 429) {
        setAuthNotice(event.message);
      }
    });
    return () => setGlobalApiErrorListener(null);
  }, []);

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveChat(messages);
  }, [messages]);

  // Hydrate authenticated user's workspace & chat from Firestore once per sign-in
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) {
      cloudHydratedUidRef.current = null;
      cloudDocIdsRef.current = new Set();
      cloudJobIdsRef.current = new Set();
      setCloudSyncStatus('local');
      return;
    }
    if (demoMode) {
      setCloudSyncStatus('local');
      return;
    }
    if (cloudHydratedUidRef.current === uid) return;

    let cancelled = false;
    setCloudSyncStatus('loading');

    (async () => {
      try {
        const snapshot = await loadCloudWorkspace(uid);
        if (cancelled) return;

        if (snapshot.workspace) {
          cloudDocIdsRef.current = new Set(snapshot.workspace.documents.map((d) => d.id));
          cloudJobIdsRef.current = new Set(snapshot.workspace.savedJobs.map((j) => j.id));
          lastSavedWsHashRef.current = JSON.stringify(snapshot.workspace);
          setWorkspace(snapshot.workspace);
          if (snapshot.messages && snapshot.messages.length > 0) {
            lastSavedChatHashRef.current = JSON.stringify(snapshot.messages);
            setMessages(snapshot.messages);
          }
          setCloudSyncStatus('synced');
        } else if (isWorkspaceMeaningful(workspace)) {
          const savedIds = await saveCloudWorkspace(
            uid,
            workspace,
            cloudDocIdsRef.current,
            cloudJobIdsRef.current
          );
          if (cancelled) return;
          cloudDocIdsRef.current = savedIds.docIds;
          cloudJobIdsRef.current = savedIds.jobIds;
          lastSavedWsHashRef.current = JSON.stringify(workspace);
          await saveCloudChat(uid, messages);
          lastSavedChatHashRef.current = JSON.stringify(messages);
          setCloudSyncStatus('synced');
        } else {
          setCloudSyncStatus('synced');
        }
        cloudHydratedUidRef.current = uid;
      } catch {
        if (!cancelled) {
          setCloudSyncStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, demoMode]);

  // Debounced Firestore sync for workspace mutations (never writes on keystrokes)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid || demoMode || cloudHydratedUidRef.current !== uid) return;

    const hash = JSON.stringify(workspace);
    if (hash === lastSavedWsHashRef.current) return;

    const timer = window.setTimeout(() => {
      setCloudSyncStatus('syncing');
      saveCloudWorkspace(
        uid,
        workspace,
        cloudDocIdsRef.current,
        cloudJobIdsRef.current
      )
        .then((ids) => {
          cloudDocIdsRef.current = ids.docIds;
          cloudJobIdsRef.current = ids.jobIds;
          lastSavedWsHashRef.current = hash;
          setCloudSyncStatus('synced');
        })
        .catch(() => setCloudSyncStatus('error'));
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [workspace, firebaseUser?.uid, demoMode]);

  // Debounced Firestore sync for chat messages
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid || demoMode || cloudHydratedUidRef.current !== uid) return;

    const hash = JSON.stringify(messages);
    if (hash === lastSavedChatHashRef.current) return;

    const timer = window.setTimeout(() => {
      setCloudSyncStatus('syncing');
      saveCloudChat(uid, messages)
        .then(() => {
          lastSavedChatHashRef.current = hash;
          setCloudSyncStatus('synced');
        })
        .catch(() => setCloudSyncStatus('error'));
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [messages, firebaseUser?.uid, demoMode]);

  // Periodically check current date/time (every 60s + on tab visibility change)
  // so arrived follow-up dates trigger banners and notifications immediately.
  useEffect(() => {
    const refreshClock = () => {
      setClockTick(Date.now());
      setNotificationPermission(getDesktopNotificationPermission());
    };
    const interval = window.setInterval(refreshClock, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => subscribeActivityStreak(setStreakState), []);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!sidebarToolsOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop =
        sidebarDropdownRef.current && sidebarDropdownRef.current.contains(target);
      const insideMobile =
        mobileDropdownRef.current && mobileDropdownRef.current.contains(target);
      if (!insideDesktop && !insideMobile) {
        setSidebarToolsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarToolsOpen]);

  const streakSummary = useMemo(
    () => getStreakSummary(streakState, new Date(clockTick)),
    [streakState, clockTick]
  );

  const dueFollowUps = useMemo(
    () => getDueFollowUps(workspace.followUps, new Date(clockTick)),
    [workspace.followUps, clockTick]
  );

  const todayDateKey = getLocalDateKey(new Date(clockTick));
  const visibleDueFollowUps = useMemo(
    () =>
      dueFollowUps.filter(
        (item) =>
          !isItemDismissedForToday(item, dismissedBannerKeys, todayDateKey)
      ),
    [dueFollowUps, dismissedBannerKeys, todayDateKey]
  );

  useEffect(() => {
    if (
      dueFollowUps.length > 0 &&
      notificationPermission === 'granted' &&
      desktopNotificationsEnabled
    ) {
      dispatchFollowUpDesktopNotifications(dueFollowUps, uiLang, {
        onSelectRecord: () => setActiveTab('outreach'),
      });
    }
  }, [dueFollowUps, notificationPermission, desktopNotificationsEnabled, uiLang]);

  const runJobMatchCheck = async (source: 'auto' | 'manual') => {
    if (monitorRunningRef.current) return;
    const {
      workspace: currentWs,
      firebaseUser: currentUser,
      uiLang: currentLang,
    } = monitorLatestStateRef.current;

    const currentAlerts =
      currentWs.jobAlerts || createDefaultJobAlerts(currentWs.profile)!;
    const effectiveRole = (
      currentAlerts.targetRole ||
      currentWs.profile.targetRole ||
      ''
    ).trim();
    const effectiveLocation = (
      currentAlerts.location ||
      currentWs.profile.location ||
      'Bakı, Azərbaycan'
    ).trim();

    if (!effectiveRole) {
      if (source === 'manual') {
        setMonitorStatusKind('error');
        setMonitorStatusMessage(
          UI_COPY[currentLang].jobs.jobMatchMonitor.missingCriteriaNotice
        );
      }
      return;
    }

    if (source === 'auto' && !currentUser) {
      return;
    }

    const monitorCopy = UI_COPY[currentLang].jobs.jobMatchMonitor;
    monitorRunningRef.current = true;
    setMonitorChecking(true);
    if (source === 'manual') {
      setMonitorStatusMessage('');
    }

    try {
      const seenUrls = Array.from(
        new Set([
          ...(currentAlerts.desktopNotifiedUrls || []),
          ...(currentAlerts.notifiedUrls || []),
          ...currentWs.savedJobs.map((j) => j.sourceUrl),
        ])
      ).slice(-400);

      const data = await apiJson<{
        checkedAt?: string;
        newJobs?: JobListing[];
        allMatchedJobs?: JobListing[];
        error?: string;
      }>('/api/jobs/check-alerts', {
        method: 'POST',
        uiLang: currentLang,
        body: {
          targetRole: effectiveRole,
          location: effectiveLocation,
          minSalary: currentAlerts.minSalary,
          salaryCurrency: currentAlerts.salaryCurrency,
          notifiedUrls: seenUrls,
          sendEmail: false,
          profile: currentWs.profile,
          uiLang: currentLang,
        },
      });

      const onlyRelevant = currentAlerts.onlyStrongOrGoodFit !== false;
      const relevantNewJobs = filterRelevantNewJobs(
        data.newJobs || [],
        seenUrls,
        onlyRelevant
      );
      const checkedAt = data.checkedAt || new Date().toISOString();

      let desktopSentCount = 0;
      if (relevantNewJobs.length > 0) {
        desktopSentCount = dispatchJobMatchDesktopNotifications(
          relevantNewJobs,
          currentLang,
          { onSelectJobTab: () => setActiveTab('jobs') }
        );
      }

      if (data.allMatchedJobs && data.allMatchedJobs.length > 0) {
        setSearchedJobs((prev) => {
          const map = new Map<string, JobListing>();
          for (const item of [...data.allMatchedJobs!, ...prev]) {
            if (item.sourceUrl && !map.has(item.sourceUrl)) {
              map.set(item.sourceUrl, item);
            }
          }
          return Array.from(map.values());
        });
      }

      setWorkspace((prev) => {
        const prevAlerts =
          prev.jobAlerts || createDefaultJobAlerts(prev.profile)!;
        const nextNotifiedUrls = Array.from(
          new Set([
            ...(prevAlerts.desktopNotifiedUrls || []),
            ...relevantNewJobs.map((j) => j.sourceUrl),
          ])
        ).slice(-150);

        const nextRecentMap = new Map<string, JobListing>();
        for (const item of [
          ...relevantNewJobs,
          ...(prevAlerts.recentMatchedJobs || []),
        ]) {
          if (item.sourceUrl && !nextRecentMap.has(item.sourceUrl)) {
            nextRecentMap.set(item.sourceUrl, item);
          }
        }

        return {
          ...prev,
          jobAlerts: {
            ...prevAlerts,
            lastCheckedAt: checkedAt,
            lastNewCount: relevantNewJobs.length,
            desktopNotifiedUrls: nextNotifiedUrls,
            recentMatchedJobs: Array.from(nextRecentMap.values()).slice(0, 8),
          },
        };
      });

      if (relevantNewJobs.length > 0) {
        setMonitorStatusKind('success');
        setMonitorStatusMessage(
          desktopSentCount > 0
            ? `${relevantNewJobs.length} ${monitorCopy.newMatchesFound} · ${monitorCopy.desktopSentSuffix}.`
            : `${relevantNewJobs.length} ${monitorCopy.newMatchesFound}.`
        );
      } else {
        setMonitorStatusKind('info');
        setMonitorStatusMessage(monitorCopy.noNewMatches);
      }
    } catch (err) {
      if (source === 'manual') {
        setMonitorStatusKind('error');
        setMonitorStatusMessage(
          err instanceof Error ? err.message : 'Job match monitor check failed'
        );
      }
    } finally {
      monitorRunningRef.current = false;
      setMonitorChecking(false);
    }
  };

  const activeJobAlerts = workspace.jobAlerts;
  const monitorRoleReady = Boolean(
    (activeJobAlerts?.targetRole || workspace.profile.targetRole || '').trim()
  );
  const monitorEnabled = Boolean(activeJobAlerts?.desktopMonitorEnabled);
  const monitorIntervalMinutes = activeJobAlerts?.pollIntervalMinutes || 30;
  const isUserAuthenticated = Boolean(firebaseUser);

  useEffect(() => {
    if (!monitorEnabled || !isUserAuthenticated || !monitorRoleReady) return;

    const intervalMs = monitorIntervalMinutes * 60_000;
    const lastCheckedIso = monitorLatestStateRef.current.workspace.jobAlerts?.lastCheckedAt;
    const lastCheckedMs = lastCheckedIso ? new Date(lastCheckedIso).getTime() : 0;
    const elapsedMs =
      lastCheckedMs && !Number.isNaN(lastCheckedMs)
        ? Date.now() - lastCheckedMs
        : intervalMs;
    const initialDelayMs =
      elapsedMs >= intervalMs
        ? 5_000
        : Math.max(5_000, intervalMs - elapsedMs);

    let repeatTimer: number | undefined;
    const initialTimer = window.setTimeout(() => {
      void runJobMatchCheck('auto');
      repeatTimer = window.setInterval(() => {
        void runJobMatchCheck('auto');
      }, intervalMs);
    }, initialDelayMs);

    return () => {
      window.clearTimeout(initialTimer);
      if (repeatTimer !== undefined) {
        window.clearInterval(repeatTimer);
      }
    };
  }, [monitorEnabled, monitorIntervalMinutes, isUserAuthenticated, monitorRoleReady]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveTheme(next);
  };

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

  const handleGoogleSignIn = async (): Promise<boolean> => {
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
        return true;
      }
      return false;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return false;
      }
      setAuthNotice(
        err instanceof Error ? err.message : 'Google Sign-In failed'
      );
      return false;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleConnectWorkspace = async () => {
    setIsLoggingIn(true);
    setAuthNotice('');
    try {
      const res = await connectWorkspaceGoogle();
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
      const msg = err instanceof Error ? err.message : 'Workspace connection failed';
      const lower = msg.toLowerCase();
      if (
        lower.includes('access_denied') ||
        lower.includes('popup-closed') ||
        lower.includes('cancelled') ||
        lower.includes('failed to retrieve gmail access token')
      ) {
        setAuthNotice(UI_COPY[uiLang].topbar.workspaceTesterNotice);
      } else {
        setAuthNotice(msg);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setFirebaseUser(null);
    setGmailToken(null);
  };

  const handleLoadDemo = () => {
    const demo = createDemoWorkspace(uiLang);
    setDemoModeActive(true);
    setDemoMode(true);
    setWorkspace(demo.workspace);
    setMessages(demo.messages);
    setSelectedDocId(demo.workspace.documents[0]?.id || null);
  };

  const handleExitDemo = () => {
    setDemoModeActive(false);
    setDemoMode(false);
    const fresh = clearAllUserData(uiLang);
    setWorkspace(fresh.workspace);
    setMessages(fresh.messages);
    setSearchedJobs([]);
    setSelectedDocId(null);
    setDocPrefill({});
    setInterviewPrefill({});
    setActiveTab('chat');
  };

  const handleConfirmDeleteUserData = async () => {
    if (deletingUserData) return;
    setDeletingUserData(true);
    try {
      if (firebaseUser?.uid) {
        await deleteCloudUserData(firebaseUser.uid).catch(() => undefined);
      }
      await logout().catch(() => undefined);
      setDemoModeActive(false);
      setDemoMode(false);
      cloudHydratedUidRef.current = null;
      cloudDocIdsRef.current = new Set();
      cloudJobIdsRef.current = new Set();
      lastSavedWsHashRef.current = '';
      lastSavedChatHashRef.current = '';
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
      setDismissedBannerKeys({});
      setDesktopNotificationsEnabled(true);
      setAuthNotice('');
      setCloudSyncStatus('local');
      setDeleteDataModalOpen(false);
      setMobileMenuOpen(false);
      setActiveTab('chat');
      setDeleteDataNotice(UI_COPY[uiLang].deleteDataModal.successNotice);
    } finally {
      setDeletingUserData(false);
    }
  };

  const handleExportBackupJson = () => {
    try {
      const json = exportWorkspaceBackupJson(workspace, messages, uiLang, theme);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `nigar-career-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupNoticeKind('success');
      setBackupNotice(UI_COPY[uiLang].backup.exportSuccess);
    } catch {
      setBackupNoticeKind('error');
      setBackupNotice(UI_COPY[uiLang].backup.restoreErrorInvalid);
    }
  };

  const handleRestoreBackupFile = async (file: File | null) => {
    if (!file) return;
    const backupCopy = UI_COPY[uiLang].backup;
    try {
      const rawText = await file.text();
      const restored = parseAndValidateBackupJson(rawText, uiLang);
      setWorkspace(restored.workspace);
      setMessages(restored.messages);
      if (restored.uiLang) {
        setUiLang(restored.uiLang);
        saveLanguage(restored.uiLang);
      }
      if (restored.theme) {
        setTheme(restored.theme);
        saveTheme(restored.theme);
      }
      saveWorkspace(restored.workspace);
      saveChat(restored.messages);
      setSelectedDocId(restored.workspace.documents[0]?.id || null);
      setBackupNoticeKind('success');
      setBackupNotice(
        backupCopy.restoreSuccess
          .replace('{jobs}', String(restored.workspace.savedJobs.length))
          .replace('{docs}', String(restored.workspace.documents.length))
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : 'INVALID_JSON';
      setBackupNoticeKind('error');
      if (code === 'EMPTY_FILE') {
        setBackupNotice(backupCopy.restoreErrorEmpty);
      } else if (code === 'FILE_TOO_LARGE') {
        setBackupNotice(backupCopy.restoreErrorTooLarge);
      } else if (code === 'MISSING_WORKSPACE' || code === 'INVALID_STRUCTURE') {
        setBackupNotice(backupCopy.restoreErrorMissing);
      } else {
        setBackupNotice(backupCopy.restoreErrorInvalid);
      }
    } finally {
      if (backupFileInputRef.current) {
        backupFileInputRef.current.value = '';
      }
    }
  };

  const handleEnableDesktopNotifications = async () => {
    const perm = await requestDesktopNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      saveDesktopNotificationsEnabled(true);
      setDesktopNotificationsEnabled(true);
    }
  };

  const handleToggleDesktopNotifications = (enabled: boolean) => {
    setDesktopNotificationsEnabled(enabled);
    saveDesktopNotificationsEnabled(enabled);
  };

  const handleTestDesktopNotifications = () => {
    if (notificationPermission === 'granted' && dueFollowUps.length > 0) {
      dispatchFollowUpDesktopNotifications(dueFollowUps, uiLang, {
        forceAll: true,
        onSelectRecord: () => setActiveTab('outreach'),
      });
    }
  };

  const handleSnoozeFollowUp = (record: FollowUpRecord) => {
    recordDailyActivity('outreach');
    const snoozedDate = getSnoozedFollowUpDate(3, new Date());
    setWorkspace((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === record.id
          ? { ...f, nextFollowUpDate: snoozedDate, status: 'waiting' }
          : f
      ),
    }));
  };

  const handleMarkFollowUpReplied = (record: FollowUpRecord) => {
    recordDailyActivity('outreach');
    setWorkspace((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === record.id ? { ...f, status: 'replied' } : f
      ),
    }));
  };

  const handleAddFollowUp = (record: FollowUpRecord) => {
    recordDailyActivity('outreach');
    setWorkspace((prev) => ({
      ...prev,
      followUps: [record, ...prev.followUps],
    }));
  };

  const handleDismissFollowUpBannerToday = () => {
    const next = dismissBannerItemsForToday(visibleDueFollowUps, todayDateKey);
    setDismissedBannerKeys(next);
  };

  const handleSendChat = async (text: string, attachments?: ChatAttachmentUpload[]) => {
    recordDailyActivity('chat');
    const attachmentMeta: ChatAttachmentMeta[] = (attachments || []).map((a) => ({
      name: a.name,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      kind: a.kind || 'document',
    }));
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
      attachments: attachmentMeta.length > 0 ? attachmentMeta : undefined,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setChatLoading(true);

    try {
      const data = await apiJson<{
        reply?: string;
        toolEvents?: ChatToolEvent[];
        updatedProfile?: CandidateProfile;
        createdDocuments?: GeneratedDocument[];
        foundJobs?: JobListing[];
        createdDrafts?: EmailDraft[];
        sentDraftIds?: string[];
        createdFollowUps?: FollowUpRecord[];
        error?: string;
      }>('/api/chat', {
        method: 'POST',
        uiLang,
        googleAccessToken: gmailToken,
        body: {
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          uiLang,
          profile: workspace.profile,
          drafts: workspace.drafts,
          followUps: workspace.followUps,
          userEmail: firebaseUser?.email || workspace.profile.email || undefined,
          attachments: attachments && attachments.length > 0 ? attachments : undefined,
        },
      });

      setWorkspace((prev) => {
        const nextDocs = [
          ...(data.createdDocuments || []).map(ensureDocumentVersions),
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
            : uiLang === 'ru'
              ? `Произошла ошибка: ${err instanceof Error ? err.message : 'Неизвестная ошибка'}`
              : `An error occurred: ${err instanceof Error ? err.message : 'Unknown error'}`,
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
    recordDailyActivity('outreach');
    setSendingEmail(true);
    try {
      const data = await apiJson<{ sent?: boolean; error?: string }>(
        '/api/gmail/send',
        {
          method: 'POST',
          uiLang,
          googleAccessToken: gmailToken,
          body: {
            to: editedDraft.to,
            subject: editedDraft.subject,
            body: editedDraft.body,
            threadId: editedDraft.threadId,
            confirmed: true,
          },
        }
      );
      if (!data.sent) {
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

  const appendJobActivity = (
    job: JobListing,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>,
    timestamp: string = new Date().toISOString()
  ): SavedJobActivityEntry[] => {
    const newEntry: SavedJobActivityEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp,
      ...entry,
    };
    return [newEntry, ...(job.activityLog || [])].slice(0, 100);
  };

  const handleAddSavedJobActivity = (
    sourceUrl: string,
    entry: Omit<SavedJobActivityEntry, 'id' | 'timestamp'>
  ) => {
    recordDailyActivity('job');
    const nowIso = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) =>
        j.sourceUrl === sourceUrl
          ? {
              ...j,
              activityLog: appendJobActivity(j, entry, nowIso),
            }
          : j
      ),
    }));
  };

  const handleRemoveSavedJobActivity = (sourceUrl: string, entryId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) =>
        j.sourceUrl === sourceUrl
          ? {
              ...j,
              activityLog: (j.activityLog || []).filter((e) => e.id !== entryId),
            }
          : j
      ),
    }));
  };

  const handleToggleSaveJob = (job: JobListing) => {
    recordDailyActivity('job');
    const nowIso = new Date().toISOString();
    const drawerLabels = UI_COPY[uiLang].jobs.activityDrawer.kindLabels;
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
                savedAt: job.savedAt || nowIso,
                statusUpdatedAt: job.statusUpdatedAt || nowIso,
                activityLog:
                  job.activityLog && job.activityLog.length > 0
                    ? job.activityLog
                    : appendJobActivity(
                        job,
                        {
                          kind: 'saved',
                          summary: drawerLabels.saved,
                          status: job.applicationStatus || 'saved',
                        },
                        nowIso
                      ),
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
    recordDailyActivity('job');
    const nowIso = new Date().toISOString();
    const stageLabels = UI_COPY[uiLang].jobs.statusFilter;
    const statusLabel = stageLabels[status];
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) => {
        if (j.sourceUrl !== sourceUrl) return j;
        const prevStatus = j.applicationStatus || 'saved';
        const activityLog =
          prevStatus !== status
            ? appendJobActivity(
                j,
                {
                  kind: 'status_change',
                  summary: `${stageLabels[prevStatus]} → ${statusLabel}`,
                  status,
                },
                nowIso
              )
            : j.activityLog;
        return {
          ...j,
          applicationStatus: status,
          savedAt: j.savedAt || nowIso,
          statusUpdatedAt: nowIso,
          activityLog,
        };
      }),
    }));
  };

  const handleUpdateSavedJobDetails = (
    sourceUrl: string,
    patch: Partial<
      Pick<
        JobListing,
        | 'notes'
        | 'linkedDocId'
        | 'linkedVersionId'
        | 'linkedVersionLabel'
        | 'contacts'
        | 'companyIntel'
      >
    >
  ) => {
    recordDailyActivity('job');
    const nowIso = new Date().toISOString();
    const drawerLabels = UI_COPY[uiLang].jobs.activityDrawer.kindLabels;
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) => {
        if (j.sourceUrl !== sourceUrl) return j;
        let nextLog = j.activityLog;
        if (
          patch.notes !== undefined &&
          patch.notes.trim() &&
          patch.notes.trim() !== (j.notes || '').trim()
        ) {
          nextLog = appendJobActivity(
            { ...j, activityLog: nextLog },
            {
              kind: 'note_updated',
              summary: drawerLabels.note_updated,
              detail: patch.notes.trim().slice(0, 240),
            },
            nowIso
          );
        }
        if (
          patch.linkedVersionLabel !== undefined &&
          patch.linkedVersionLabel !== j.linkedVersionLabel &&
          patch.linkedVersionLabel
        ) {
          nextLog = appendJobActivity(
            { ...j, activityLog: nextLog },
            {
              kind: 'cv_linked',
              summary: `${drawerLabels.cv_linked}: ${patch.linkedVersionLabel}`,
            },
            nowIso
          );
        }
        return { ...j, ...patch, activityLog: nextLog };
      }),
    }));
  };

  const handleAddSavedJob = (job: JobListing) => {
    recordDailyActivity('job');
    const nowIso = new Date().toISOString();
    const drawerLabels = UI_COPY[uiLang].jobs.activityDrawer.kindLabels;
    const enriched: JobListing = {
      ...job,
      saved: true,
      applicationStatus: job.applicationStatus || 'saved',
      savedAt: job.savedAt || nowIso,
      statusUpdatedAt: job.statusUpdatedAt || nowIso,
      activityLog:
        job.activityLog && job.activityLog.length > 0
          ? job.activityLog
          : appendJobActivity(
              job,
              {
                kind: 'saved',
                summary: drawerLabels.saved,
                status: job.applicationStatus || 'saved',
              },
              nowIso
            ),
    };
    setWorkspace((prev) => {
      const existingIndex = prev.savedJobs.findIndex(
        (s) => s.sourceUrl === enriched.sourceUrl
      );
      if (existingIndex >= 0) {
        const updated = [...prev.savedJobs];
        updated[existingIndex] = { ...updated[existingIndex], ...enriched };
        return { ...prev, savedJobs: updated };
      }
      return {
        ...prev,
        savedJobs: [enriched, ...prev.savedJobs],
      };
    });
  };

  const logJobWorkflowAction = (sourceUrl: string, label: string) => {
    const nowIso = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      savedJobs: prev.savedJobs.map((j) =>
        j.sourceUrl === sourceUrl
          ? {
              ...j,
              activityLog: appendJobActivity(
                j,
                { kind: 'action', summary: label },
                nowIso
              ),
            }
          : j
      ),
    }));
  };

  const handleTailorCvForJob = (job: JobListing) => {
    recordDailyActivity('job');
    logJobWorkflowAction(job.sourceUrl, UI_COPY[uiLang].jobs.tailorCv);
    setDocPrefill({
      role: job.title,
      company: job.company,
      jobDesc: `${job.title} at ${job.company} (${job.location}). Key requirements/gaps: ${job.missingGaps.join(', ')}`,
      initialSubTab: 'create',
    });
    setActiveTab('documents');
  };

  const handleAtsMatchForJob = (job: JobListing) => {
    recordDailyActivity('job');
    logJobWorkflowAction(job.sourceUrl, UI_COPY[uiLang].jobs.kanban.atsMatchBtn);
    setDocPrefill({
      role: job.title,
      company: job.company,
      jobDesc: `${job.title} at ${job.company} (${job.location}). ${job.whyItFits} Key requirements/gaps: ${job.missingGaps.join(', ')}`,
      initialSubTab: 'ats',
    });
    setActiveTab('documents');
  };

  const handlePrepInterviewForJob = (job: JobListing) => {
    recordDailyActivity('job');
    logJobWorkflowAction(job.sourceUrl, UI_COPY[uiLang].jobs.prepInterview);
    setInterviewPrefill({
      role: job.title,
      industry: workspace.profile.industry || '',
      initialSubTab: 'prep',
      jobId: job.id || job.sourceUrl,
    });
    setActiveTab('interview');
  };

  const handleNegotiateSalaryForJob = (job: JobListing) => {
    recordDailyActivity('job');
    logJobWorkflowAction(
      job.sourceUrl,
      UI_COPY[uiLang].jobs.kanban.negotiateSalaryBtn
    );
    setInterviewPrefill({
      industry: workspace.profile.industry || '',
      initialSubTab: 'negotiation',
      jobId: job.id,
    });
    setActiveTab('interview');
  };

  const handleDraftEmailForJob = (
    job: JobListing,
    contact?: NonNullable<JobListing['contacts']>[number]
  ) => {
    recordDailyActivity('outreach');
    const contactEmail =
      contact?.handleOrEmail &&
      contact.handleOrEmail.includes('@') &&
      !contact.handleOrEmail.trim().startsWith('@')
        ? contact.handleOrEmail.trim()
        : '';
    logJobWorkflowAction(
      job.sourceUrl,
      contact
        ? `${UI_COPY[uiLang].jobs.draftEmail}: ${contact.name}`
        : UI_COPY[uiLang].jobs.draftEmail
    );
    const greetingAz = contact?.name
      ? `Hörmətli ${contact.name},`
      : `Hörmətli ${job.company} komandası,`;
    const greetingRu = contact?.name
      ? `Здравствуйте, ${contact.name},`
      : `Здравствуйте, команда ${job.company},`;
    const greetingEn = contact?.name
      ? `Dear ${contact.name},`
      : `Dear ${job.company} hiring team,`;
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: contactEmail,
      subject: `${job.title} — ${workspace.profile.fullName || 'Application'}`,
      body:
        uiLang === 'az'
          ? `${greetingAz}\n\n${job.title} vakansiyası ilə bağlı müraciət etmək istəyirəm. ${job.whyItFits}\n\nCV-mi nəzərdən keçirməyinizi xahiş edirəm.\n\nHörmətlə,\n${workspace.profile.fullName || ''}`
          : uiLang === 'ru'
            ? `${greetingRu}\n\nОткликаюсь на позицию ${job.title}. ${job.whyItFits}\n\nБуду рад(а) обсудить мой опыт на собеседовании.\n\nС уважением,\n${workspace.profile.fullName || ''}`
            : `${greetingEn}\n\nI am writing to apply for the ${job.title} position. ${job.whyItFits}\n\nPlease find my CV attached for your consideration.\n\nBest regards,\n${workspace.profile.fullName || ''}`,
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
    recordDailyActivity('outreach');
    const draft: EmailDraft = {
      id: `draft_${Date.now()}`,
      to: record.recipientEmail,
      subject: `Follow-up: ${record.role} — ${workspace.profile.fullName || ''}`,
      body:
        uiLang === 'az'
          ? `Hörmətli işə qəbul komandası,\n\n${new Date(record.appliedAt).toLocaleDateString()} tarixində ${record.company} şirkətindəki ${record.role} vəzifəsi üzrə göndərdiyim müraciətlə bağlı qısa olaraq maraqlanmaq istəyirdim. Vakansiya üzrə əlavə məlumat tələb olunarsa, məmnuniyyətlə təqdim edərəm.\n\nHörmətlə,\n${workspace.profile.fullName || ''}`
          : uiLang === 'ru'
            ? `Здравствуйте,\n\nХотелось бы вежливо уточнить статус моего отклика на позицию ${record.role} в компании ${record.company}, отправленного ${new Date(record.appliedAt).toLocaleDateString()}. Буду рад(а) предоставить любую дополнительную информацию.\n\nС уважением,\n${workspace.profile.fullName || ''}`
            : `Hello,\n\nI wanted to kindly follow up on my application for the ${record.role} role at ${record.company}, submitted on ${new Date(record.appliedAt).toLocaleDateString()}. Please let me know if any additional details would be helpful.\n\nBest regards,\n${workspace.profile.fullName || ''}`,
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
    { id: 'insights', label: copy.nav.insights, icon: Compass },
  ];

  const enterWorkspace = () => {
    setShowLanding(false);
    try {
      window.localStorage.setItem('nigar_landing_entered_v1', '1');
    } catch {
      // ignore
    }
  };

  if (showLanding && !firebaseUser) {
    const guestState = getGuestTrialState();
    return (
      <>
        <LandingPage
          uiLang={uiLang}
          theme={theme}
          isSignedIn={Boolean(firebaseUser)}
          guestRemaining={guestState.remaining}
          guestLimit={guestState.limit}
          onChangeLang={handleLanguageChange}
          onToggleTheme={handleToggleTheme}
          onOpenApp={enterWorkspace}
          onStartDemo={() => {
            handleLoadDemo();
            enterWorkspace();
          }}
          onStartVoiceTrial={() => {
            enterWorkspace();
            setInterviewPrefill({
              role: workspace.profile.targetRole || '',
              industry: workspace.profile.industry || '',
              initialSubTab: 'simulator',
              voiceMode: true,
            });
            setActiveTab('interview');
          }}
          onGoogleSignIn={() => {
            void handleGoogleSignIn().then((ok) => {
              if (ok) enterWorkspace();
            });
          }}
        />
        <PWAInstallBanner uiLang={uiLang} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 dark:bg-slate-900 dark:border-slate-800 no-print">
        <div className="h-16 px-4 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800">
          <img
            src="/app-icon.png"
            alt={copy.brandTitle}
            className="w-9 h-9 rounded-lg object-cover shrink-0 shadow-xs"
          />
          <div className="min-w-0">
            <div className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              {copy.brandTitle}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {copy.brandSubtitle}
            </div>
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
                    ? 'bg-slate-900 text-white dark:bg-teal-700 dark:text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Daily Activity Streak Counter (compact 1-line strip) */}
        <div className="px-3 pb-2.5">
          <SidebarStreakCard uiLang={uiLang} summary={streakSummary} />
        </div>

        {/* Hidden Backup File Input */}
        <input
          ref={backupFileInputRef}
          id="backup-restore-file-input"
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0] || null;
            void handleRestoreBackupFile(picked);
          }}
        />

        {/* Quiet Profile Footer + Clean Floating Dropdown for Workspace Utilities */}
        <div
          ref={sidebarDropdownRef}
          className="relative px-3.5 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400"
        >
          {sidebarToolsOpen && (
            <div
              role="menu"
              aria-label={
                uiLang === 'az'
                  ? 'İş sahəsi seçimləri'
                  : uiLang === 'ru'
                  ? 'Опции рабочего пространства'
                  : 'Workspace options'
              }
              className="absolute left-3 right-3 bottom-full mb-1.5 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSidebarToolsOpen(false);
                  setCommandPaletteOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Command className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate">{copy.commandPalette.triggerLabel}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400">⌘K</span>
              </button>
              <button
                id="backup-export-btn"
                type="button"
                role="menuitem"
                onClick={() => {
                  setSidebarToolsOpen(false);
                  handleExportBackupJson();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="truncate">{copy.backup.exportBtn}</span>
              </button>
              <button
                id="backup-restore-btn"
                type="button"
                role="menuitem"
                onClick={() => {
                  setSidebarToolsOpen(false);
                  backupFileInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="truncate">{copy.backup.restoreBtn}</span>
              </button>
              {firebaseUser && !gmailToken && (
                <button
                  id="sidebar-connect-workspace-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSidebarToolsOpen(false);
                    void handleConnectWorkspace();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.topbar.connectWorkspace}</span>
                </button>
              )}
              {!firebaseUser && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSidebarToolsOpen(false);
                    setShowLanding(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">
                    {uiLang === 'ru'
                      ? 'Обзор платформы'
                      : uiLang === 'az'
                        ? 'Əsas səhifə'
                        : 'Landing Overview'}
                  </span>
                </button>
              )}
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSidebarToolsOpen(false);
                  setDeleteDataModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{copy.nav.deleteUserData}</span>
              </button>
            </div>
          )}

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {workspace.profile.fullName ||
                  (uiLang === 'az'
                    ? 'Yeni Namizəd'
                    : uiLang === 'ru'
                      ? 'Новый кандидат'
                      : 'New Candidate')}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {workspace.profile.targetRole ||
                  (uiLang === 'az'
                    ? 'Hədəf seçilməyib'
                    : uiLang === 'ru'
                      ? 'Роль не задана'
                      : 'No target role set')}
              </div>
              <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                {workspace.documents.length} CV · {workspace.savedJobs.length} Jobs
              </div>
              <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {demoMode
                  ? uiLang === 'az'
                    ? 'Demo rejimi · lokal'
                    : uiLang === 'ru'
                      ? 'Демо-режим · локально'
                      : 'Demo mode · local'
                  : firebaseUser
                    ? cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
                      ? uiLang === 'az'
                        ? 'Bulud sinxronlanır…'
                        : uiLang === 'ru'
                          ? 'Синхронизация…'
                          : 'Syncing to cloud…'
                      : cloudSyncStatus === 'error'
                        ? uiLang === 'az'
                          ? 'Sinxron xətası (lokal)'
                          : uiLang === 'ru'
                            ? 'Ошибка синхронизации (локально)'
                            : 'Sync paused (local)'
                        : uiLang === 'az'
                          ? 'Firestore sinxronu aktiv'
                          : uiLang === 'ru'
                            ? 'Синхронизировано с Firestore'
                            : 'Synced with Firestore'
                    : uiLang === 'az'
                      ? 'Yalnız lokal yaddaş'
                      : uiLang === 'ru'
                        ? 'Локальное хранилище'
                        : 'Local storage only'}
              </div>
            </div>

            <button
              id="sidebar-tools-toggle-btn"
              type="button"
              onClick={() => setSidebarToolsOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={sidebarToolsOpen}
              title={
                uiLang === 'az'
                  ? 'Menyu və məlumatlar'
                  : uiLang === 'ru'
                  ? 'Меню и данные'
                  : 'Workspace Menu'
              }
              aria-label={
                uiLang === 'az'
                  ? 'Menyu və məlumatlar'
                  : uiLang === 'ru'
                  ? 'Меню и данные'
                  : 'Workspace Menu'
              }
              className={`p-1.5 rounded-md border transition-colors shrink-0 ${
                sidebarToolsOpen
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-700 dark:border-teal-700'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/app-icon.png"
                  alt={copy.brandTitle}
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
                <span className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                  {copy.brandTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 dark:text-slate-400"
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
                        ? 'bg-slate-900 text-white dark:bg-teal-700 dark:text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="px-3 pb-2.5">
              <SidebarStreakCard uiLang={uiLang} summary={streakSummary} />
            </div>
            <div
              ref={mobileDropdownRef}
              className="relative p-3 border-t border-slate-200 dark:border-slate-800"
            >
              {sidebarToolsOpen && (
                <div
                  role="menu"
                  className="absolute left-3 right-3 bottom-full mb-1.5 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSidebarToolsOpen(false);
                      setMobileMenuOpen(false);
                      handleExportBackupJson();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>{copy.backup.exportBtn}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSidebarToolsOpen(false);
                      setMobileMenuOpen(false);
                      backupFileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>{copy.backup.restoreBtn}</span>
                  </button>
                  {firebaseUser && !gmailToken && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSidebarToolsOpen(false);
                        setMobileMenuOpen(false);
                        void handleConnectWorkspace();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>{copy.topbar.connectWorkspace}</span>
                    </button>
                  )}
                  {!firebaseUser && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSidebarToolsOpen(false);
                        setMobileMenuOpen(false);
                        setShowLanding(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <Home className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>
                        {uiLang === 'ru'
                          ? 'Обзор платформы'
                          : uiLang === 'az'
                            ? 'Əsas səhifə'
                            : 'Landing Overview'}
                      </span>
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSidebarToolsOpen(false);
                      setMobileMenuOpen(false);
                      setDeleteDataModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.nav.deleteUserData}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setSidebarToolsOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={sidebarToolsOpen}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {uiLang === 'az'
                      ? 'Menyu və məlumatlar'
                      : uiLang === 'ru'
                      ? 'Меню и данные'
                      : 'Workspace Menu'}
                  </span>
                </span>
                <ChevronUp className={`w-3.5 h-3.5 shrink-0 transition-transform ${sidebarToolsOpen ? '' : 'rotate-180'}`} />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 print:pl-0 flex flex-col min-w-0">
        {/* Top Bar (3 clean zones per SaaS Dashboard contract) */}
        <header className="h-16 bg-white border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 -ml-1 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate min-w-0">
              <img
                src="/app-icon.png"
                alt=""
                aria-hidden="true"
                className="w-6 h-6 rounded-md object-cover shrink-0 md:hidden"
              />
              <span className="hidden sm:inline">{copy.brandTitle}</span>
              <span className="hidden sm:inline mx-1" aria-hidden="true">
                /
              </span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold truncate">
                {copy.nav[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Quick AI Command Palette Trigger */}
            <button
              id="command-palette-trigger"
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label={copy.commandPalette.triggerAria}
              title={copy.commandPalette.triggerAria}
              className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Command className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span className="hidden sm:inline">{copy.commandPalette.triggerLabel}</span>
              <span className="hidden md:inline font-mono text-[10px] text-slate-500 dark:text-slate-400">
                ⌘K
              </span>
            </button>

            {/* Dark / Light Theme Toggle */}
            <button
              id="theme-toggle-button"
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark'
                  ? copy.topbar.switchToLight
                  : copy.topbar.switchToDark
              }
              aria-pressed={theme === 'dark'}
              title={
                theme === 'dark'
                  ? copy.topbar.switchToLight
                  : copy.topbar.switchToDark
              }
              className="p-1.5 sm:p-2 rounded-md border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Language Switcher AZ | RU | EN */}
            <div
              className="flex items-center p-0.5 bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 rounded-md"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                onClick={() => handleLanguageChange('az')}
                className={`px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded transition-colors ${
                  uiLang === 'az'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                AZ
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ru')}
                className={`px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded transition-colors ${
                  uiLang === 'ru'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                RU
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded transition-colors ${
                  uiLang === 'en'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                EN
              </button>
            </div>

            {/* Google Auth Control */}
            {firebaseUser ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                  {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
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
          <div className="px-6 py-2 bg-red-50 border-b border-red-200 text-xs text-red-800 dark:bg-red-950/50 dark:border-red-900 dark:text-red-200 flex items-center justify-between no-print">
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
          <div className="px-6 py-2 bg-teal-50 border-b border-teal-200 text-xs text-teal-900 dark:bg-teal-950/50 dark:border-teal-900 dark:text-teal-200 flex items-center justify-between no-print">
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

        {backupNotice && (
          <div
            data-testid="backup-notice-banner"
            className={`px-6 py-2 border-b text-xs flex items-center justify-between no-print ${
              backupNoticeKind === 'error'
                ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/50 dark:border-red-900 dark:text-red-200'
                : 'bg-teal-50 border-teal-200 text-teal-900 dark:bg-teal-950/50 dark:border-teal-900 dark:text-teal-200'
            }`}
          >
            <span>{backupNotice}</span>
            <button
              type="button"
              onClick={() => setBackupNotice('')}
              className="underline font-medium"
            >
              OK
            </button>
          </div>
        )}

        <FollowUpAlertBanner
          uiLang={uiLang}
          dueItems={visibleDueFollowUps}
          showOpenTrackerAction={activeTab !== 'outreach'}
          notificationPermission={notificationPermission}
          onEnableDesktopNotifications={() =>
            void handleEnableDesktopNotifications()
          }
          onPrepareFollowUpDraft={handlePrepareFollowUpDraft}
          onSnoozeRecord={handleSnoozeFollowUp}
          onMarkReplied={handleMarkFollowUpReplied}
          onOpenTracker={() => setActiveTab('outreach')}
          onDismissToday={handleDismissFollowUpBannerToday}
        />

        <main className="flex-1 min-w-0 pb-16 md:pb-0">
          {activeTab === 'chat' && (
            <ChatView
              uiLang={uiLang}
              messages={messages}
              profile={workspace.profile}
              loading={chatLoading}
              documentsCount={workspace.documents.length}
              savedJobsCount={workspace.savedJobs.length}
              dueFollowUps={dueFollowUps}
              drafts={workspace.drafts}
              savedJobs={workspace.savedJobs}
              documents={workspace.documents}
              scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
              interviewingJobs={workspace.savedJobs.filter(
                (j) => j.applicationStatus === 'interviewing'
              )}
              hasPrepOrOutreach={
                Boolean(workspace.interviewPrep) ||
                (workspace.postInterviewDebriefs || []).length > 0 ||
                workspace.drafts.some((d) => d.status === 'sent') ||
                workspace.followUps.length > 0
              }
              onOpenOutreach={() => setActiveTab('outreach')}
              onOpenInterviewCalendar={() => {
                setInterviewPrefill({ initialSubTab: 'calendar' });
                setActiveTab('interview');
              }}
              onPrepJobInterview={(job) => {
                setInterviewPrefill({
                  role: job.title,
                  industry: workspace.profile.industry || '',
                  initialSubTab: 'simulator',
                  jobId: job.id || job.sourceUrl,
                });
                setActiveTab('interview');
              }}
              onOpenJobApplicationKit={(job) => setApplicationKitJob(job)}
              onRunJobAtsMatch={handleAtsMatchForJob}
              onOpenSavedJobDrawer={(job) => {
                setInitialDrawerJobUrl(job.sourceUrl);
                setActiveTab('jobs');
              }}
              onSendMessage={handleSendChat}
              onResetChat={handleResetChat}
              onNavigate={setActiveTab}
              onSelectDocument={(id) => setSelectedDocId(id)}
              onOpenDraftConfirm={(draft) => setConfirmDraft(draft)}
              isSignedIn={Boolean(firebaseUser)}
              demoActive={demoMode}
              onLoadDemo={handleLoadDemo}
              onExitDemo={handleExitDemo}
              onSaveProfile={(updated) => {
                recordDailyActivity('profile');
                setWorkspace((prev) => ({ ...prev, profile: updated }));
              }}
              onGoogleSignIn={handleGoogleSignIn}
              onStartVoiceInterview={() => {
                setInterviewPrefill({
                  initialSubTab: 'simulator',
                  voiceMode: true,
                });
                setActiveTab('interview');
              }}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              uiLang={uiLang}
              profile={workspace.profile}
              workspace={workspace}
              onSaveProfile={(updated) => {
                recordDailyActivity('profile');
                setWorkspace((prev) => ({ ...prev, profile: updated }));
              }}
              onRestoreWorkspace={(nextWorkspace) => {
                recordDailyActivity('profile');
                setWorkspace(nextWorkspace);
              }}
              onOpenInsights={() => setActiveTab('insights')}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsView
              uiLang={uiLang}
              profile={workspace.profile}
              documents={workspace.documents}
              savedJobs={workspace.savedJobs}
              selectedDocId={selectedDocId}
              prefillRole={docPrefill.role}
              prefillCompany={docPrefill.company}
              prefillJobDesc={docPrefill.jobDesc}
              initialSubTab={docPrefill.initialSubTab}
              onSelectDoc={setSelectedDocId}
              onDocumentCreated={(doc) => {
                recordDailyActivity('document');
                setWorkspace((prev) => ({
                  ...prev,
                  documents: [ensureDocumentVersions(doc), ...prev.documents],
                }));
              }}
              onUpdateDocument={(updatedDoc) => {
                recordDailyActivity('document');
                setWorkspace((prev) => ({
                  ...prev,
                  documents: prev.documents.map((d) =>
                    d.id === updatedDoc.id ? updatedDoc : d
                  ),
                }));
              }}
              onDeleteDocument={(id) => {
                recordDailyActivity('document');
                setWorkspace((prev) => ({
                  ...prev,
                  documents: prev.documents.filter((d) => d.id !== id),
                }));
              }}
              linkedinPosts={workspace.linkedinPosts || []}
              onChangeLinkedinPosts={(nextPosts) => {
                setWorkspace((prev) => ({
                  ...prev,
                  linkedinPosts: nextPosts.slice(0, 50),
                }));
              }}
              isSignedIn={Boolean(firebaseUser)}
              onGoogleSignIn={handleGoogleSignIn}
              onOpenApplicationKitForJob={(job) => setApplicationKitJob(job)}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsView
              uiLang={uiLang}
              profile={workspace.profile}
              documents={workspace.documents}
              jobs={searchedJobs}
              savedJobs={workspace.savedJobs}
              followUps={workspace.followUps}
              drafts={workspace.drafts}
              postInterviewDebriefs={workspace.postInterviewDebriefs || []}
              onJobsFound={(nextJobs) => {
                setSearchedJobs(nextJobs);
              }}
              onToggleSaveJob={handleToggleSaveJob}
              onAddSavedJob={handleAddSavedJob}
              onUpdateSavedJobStatus={handleUpdateSavedJobStatus}
              onUpdateSavedJobDetails={handleUpdateSavedJobDetails}
              onClearClosedSavedJobs={() => {
                setWorkspace((prev) => ({
                  ...prev,
                  savedJobs: prev.savedJobs.filter(
                    (j) =>
                      j.applicationStatus !== 'rejected' &&
                      j.applicationStatus !== 'withdrawn'
                  ),
                }));
              }}
              onCreateDraft={(draft) => {
                recordDailyActivity('outreach');
                setWorkspace((prev) => ({
                  ...prev,
                  drafts: [draft, ...prev.drafts],
                }));
                setConfirmDraft(draft);
              }}
              onTailorCvForJob={handleTailorCvForJob}
              onAtsMatchForJob={handleAtsMatchForJob}
              onDraftEmailForJob={handleDraftEmailForJob}
              onPrepInterviewForJob={handlePrepInterviewForJob}
              onNegotiateSalaryForJob={handleNegotiateSalaryForJob}
              jobAlerts={
                workspace.jobAlerts ||
                createDefaultJobAlerts(workspace.profile)!
              }
              gmailToken={gmailToken}
              gmailEmail={firebaseUser?.email || null}
              onGoogleSignIn={handleConnectWorkspace}
              onUpdateJobAlerts={(nextAlerts) => {
                recordDailyActivity('job');
                setWorkspace((prev) => ({ ...prev, jobAlerts: nextAlerts }));
              }}
              scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
              onAddScheduledEvents={(events) => {
                recordDailyActivity('job');
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: [
                    ...events,
                    ...(prev.scheduledCalendarEvents || []),
                  ],
                }));
              }}
              onRemoveScheduledEvent={(id) =>
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: (
                    prev.scheduledCalendarEvents || []
                  ).filter((ev) => ev.id !== id),
                }))
              }
              isSignedIn={Boolean(firebaseUser)}
              notificationPermission={notificationPermission}
              onRequestNotificationPermission={handleEnableDesktopNotifications}
              monitorChecking={monitorChecking}
              monitorStatusMessage={monitorStatusMessage}
              monitorStatusKind={monitorStatusKind}
              onCheckJobMatchesNow={() => runJobMatchCheck('manual')}
              onAddSavedJobActivity={handleAddSavedJobActivity}
              onRemoveSavedJobActivity={handleRemoveSavedJobActivity}
              initialDrawerJobUrl={initialDrawerJobUrl}
              initialDrawerTab={initialDrawerTab}
              onClearInitialDrawerJob={() => {
                setInitialDrawerJobUrl(null);
                setInitialDrawerTab('overview');
              }}
              onOpenApplicationKit={(job) => setApplicationKitJob(job)}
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
              savedJobs={workspace.savedJobs}
              followUps={workspace.followUps}
              prefillRole={interviewPrefill.role}
              prefillIndustry={interviewPrefill.industry}
              initialSubTab={interviewPrefill.initialSubTab}
              prefillJobId={interviewPrefill.jobId}
              initialVoiceMode={interviewPrefill.voiceMode}
              gmailToken={gmailToken}
              scheduledCalendarEvents={workspace.scheduledCalendarEvents || []}
              onGoogleSignIn={handleConnectWorkspace}
              onAddScheduledEvents={(events) => {
                recordDailyActivity('interview');
                setWorkspace((prev) => ({
                  ...prev,
                  scheduledCalendarEvents: [
                    ...events,
                    ...(prev.scheduledCalendarEvents || []),
                  ],
                }));
              }}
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
              onUpdateChecklist={(nextChecklist) => {
                recordDailyActivity('interview');
                setWorkspace((prev) => ({
                  ...prev,
                  interviewChecklist: nextChecklist,
                }));
              }}
              onUpdateDebriefs={(nextDebriefs) => {
                recordDailyActivity('interview');
                setWorkspace((prev) => ({
                  ...prev,
                  postInterviewDebriefs: nextDebriefs,
                }));
              }}
              onAddSavedJobActivity={handleAddSavedJobActivity}
              onCreateThankYouDraft={(draft) => {
                recordDailyActivity('outreach');
                setWorkspace((prev) => ({
                  ...prev,
                  drafts: [draft, ...prev.drafts],
                }));
                setConfirmDraft(draft);
              }}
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
              dueFollowUps={dueFollowUps}
              notificationPermission={notificationPermission}
              desktopNotificationsEnabled={desktopNotificationsEnabled}
              onEnableDesktopNotifications={() =>
                void handleEnableDesktopNotifications()
              }
              onToggleDesktopNotifications={handleToggleDesktopNotifications}
              onTestDesktopNotifications={handleTestDesktopNotifications}
              onGoogleSignIn={handleConnectWorkspace}
              onOpenConfirmModal={(draft) => setConfirmDraft(draft)}
              onAddDraft={(draft) => {
                recordDailyActivity('outreach');
                setWorkspace((prev) => ({
                  ...prev,
                  drafts: [draft, ...prev.drafts],
                }));
              }}
              onDeleteDraft={(draftId) => {
                setWorkspace((prev) => ({
                  ...prev,
                  drafts: prev.drafts.filter((d) => d.id !== draftId),
                }));
              }}
              onPrepareFollowUpDraft={handlePrepareFollowUpDraft}
              onSnoozeFollowUp={handleSnoozeFollowUp}
              onMarkFollowUpReplied={handleMarkFollowUpReplied}
              onAddFollowUp={handleAddFollowUp}
              onDeleteFollowUp={(followUpId) => {
                setWorkspace((prev) => ({
                  ...prev,
                  followUps: prev.followUps.filter((fu) => fu.id !== followUpId),
                }));
              }}
              savedJobs={workspace.savedJobs}
              isSignedIn={Boolean(firebaseUser)}
              onUpdateSavedJobStatus={handleUpdateSavedJobStatus}
              onSaveContactToJob={(sourceUrl, contact) => {
                const target = workspace.savedJobs.find(
                  (j) => j.sourceUrl === sourceUrl
                );
                const existingContacts = Array.isArray(target?.contacts)
                  ? target.contacts
                  : [];
                handleUpdateSavedJobDetails(sourceUrl, {
                  contacts: [contact, ...existingContacts],
                });
                handleAddSavedJobActivity(sourceUrl, {
                  kind: 'action',
                  summary: `Contact saved: ${contact.name} (LinkedIn)`,
                });
              }}
              onAddSavedJobActivity={handleAddSavedJobActivity}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsView
              uiLang={uiLang}
              workspace={workspace}
              onSaveGrowthInsights={(result) => {
                recordDailyActivity('profile');
                setWorkspace((prev) => ({
                  ...prev,
                  careerGrowthInsights: result,
                }));
              }}
              onNavigate={setActiveTab}
              focusWeeklyReportVersion={focusWeeklyReportVersion}
            />
          )}
        </main>
      </div>

      {/* Sticky Mobile Bottom Bar for Core PWA Tabs */}
      <nav
        id="mobile-pwa-bottom-bar"
        data-testid="mobile-pwa-bottom-bar"
        aria-label={
          uiLang === 'az'
            ? 'Mobil əsas naviqasiya'
            : uiLang === 'ru'
            ? 'Мобильная навигация'
            : 'Mobile core navigation'
        }
        className="md:hidden fixed bottom-0 inset-x-0 z-30 no-print bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14">
          {(
            [
              {
                id: 'chat',
                icon: MessageSquare,
                label:
                  uiLang === 'az' ? 'Çat' : uiLang === 'ru' ? 'Чат' : 'Chat',
              },
              {
                id: 'documents',
                icon: FileText,
                label:
                  uiLang === 'az'
                    ? 'Brend'
                    : uiLang === 'ru'
                    ? 'Бренд'
                    : 'Brand',
              },
              {
                id: 'jobs',
                icon: Briefcase,
                label:
                  uiLang === 'az'
                    ? 'İşlər'
                    : uiLang === 'ru'
                    ? 'Вакансии'
                    : 'Jobs',
              },
              {
                id: 'interview',
                icon: Award,
                label:
                  uiLang === 'az'
                    ? 'Müsahibə'
                    : uiLang === 'ru'
                    ? 'Интервью'
                    : 'Prep',
              },
              {
                id: 'outreach',
                icon: Mail,
                label:
                  uiLang === 'az'
                    ? 'Əlaqə'
                    : uiLang === 'ru'
                    ? 'Отклики'
                    : 'Outreach',
                badgeCount: dueFollowUps.length,
              },
            ] as Array<{
              id: WorkspaceTab;
              icon: typeof MessageSquare;
              label: string;
              badgeCount?: number;
            }>
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`mobile-nav-${item.id}`}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveTab(item.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-600 text-white font-mono text-[9px] font-bold flex items-center justify-center"
                    >
                      {item.badgeCount > 9 ? '9+' : item.badgeCount}
                    </span>
                  ) : null}
                </div>
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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

      {/* Quick AI Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        uiLang={uiLang}
        theme={theme}
        savedJobs={workspace.savedJobs}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={setActiveTab}
        onToggleTheme={handleToggleTheme}
        onChangeLanguage={handleLanguageChange}
        onTriggerDraftEmail={(job) => {
          if (job) {
            handleDraftEmailForJob(job);
          } else {
            setActiveTab('outreach');
          }
        }}
        onTriggerAtsMatch={(job) => {
          if (job) {
            handleAtsMatchForJob(job);
          } else {
            setDocPrefill({ initialSubTab: 'ats' });
            setActiveTab('documents');
          }
        }}
        onTriggerTailorCv={(job) => {
          if (job) {
            handleTailorCvForJob(job);
          } else {
            setDocPrefill({ initialSubTab: 'create' });
            setActiveTab('documents');
          }
        }}
        onTriggerInterviewPrep={(job) => {
          if (job) {
            handlePrepInterviewForJob(job);
          } else {
            setInterviewPrefill({
              role: workspace.profile.targetRole || '',
              industry: workspace.profile.industry || '',
              initialSubTab: 'prep',
            });
            setActiveTab('interview');
          }
        }}
        onTriggerNegotiateSalary={(job) => {
          if (job) {
            handleNegotiateSalaryForJob(job);
          } else {
            setInterviewPrefill({
              industry: workspace.profile.industry || '',
              initialSubTab: 'negotiation',
            });
            setActiveTab('interview');
          }
        }}
        onOpenWeeklyReport={() => {
          setActiveTab('insights');
          setFocusWeeklyReportVersion((v) => v + 1);
        }}
        onOpenJobTimeline={(job) => {
          setInitialDrawerTab('overview');
          setInitialDrawerJobUrl(job.sourceUrl);
          setActiveTab('jobs');
        }}
        onOpenJobIntel={(job) => {
          setInitialDrawerTab('intel');
          setInitialDrawerJobUrl(job.sourceUrl);
          setActiveTab('jobs');
        }}
        onOpenJobApplyKit={(job) => {
          setApplicationKitJob(job);
        }}
      />

      <ApplicationKitModal
        open={Boolean(applicationKitJob)}
        uiLang={uiLang}
        job={applicationKitJob}
        profile={workspace.profile}
        isSignedIn={Boolean(firebaseUser)}
        onClose={() => setApplicationKitJob(null)}
        onGoogleSignIn={handleGoogleSignIn}
        onSaveDocument={(doc) => {
          recordDailyActivity('document');
          setWorkspace((prev) => ({
            ...prev,
            documents: [ensureDocumentVersions(doc), ...prev.documents],
          }));
        }}
        onSaveDraft={(draft) => {
          recordDailyActivity('outreach');
          setWorkspace((prev) => ({
            ...prev,
            drafts: [draft, ...prev.drafts],
          }));
        }}
        onCompleteApplyLoop={({
          job,
          cvDocId,
          cvVersionId,
          cvVersionLabel,
          markApplied,
          startFollowUp,
          emailTo,
        }) => {
          recordDailyActivity('job');
          const nowIso = new Date().toISOString();
          const day3Date = new Date();
          day3Date.setDate(day3Date.getDate() + 3);
          const stageLabels = UI_COPY[uiLang].jobs.statusFilter;
          const drawerLabels = UI_COPY[uiLang].jobs.activityDrawer.kindLabels;

          setWorkspace((prev) => {
            const existsIdx = prev.savedJobs.findIndex(
              (j) => j.sourceUrl === job.sourceUrl
            );
            const targetJob = existsIdx >= 0 ? prev.savedJobs[existsIdx] : { ...job, saved: true };
            const prevStatus = targetJob.applicationStatus || 'saved';
            const nextStatus: SavedJobApplicationStatus =
              markApplied && prevStatus === 'saved' ? 'applied' : prevStatus;

            let nextLog = appendJobActivity(
              targetJob,
              {
                kind: 'cv_linked',
                summary: `${drawerLabels.cv_linked}: ${cvVersionLabel}`,
              },
              nowIso
            );
            if (nextStatus !== prevStatus) {
              nextLog = appendJobActivity(
                { ...targetJob, activityLog: nextLog },
                {
                  kind: 'status_change',
                  summary: `${stageLabels[prevStatus]} → ${stageLabels[nextStatus]}`,
                  status: nextStatus,
                },
                nowIso
              );
            }

            const updatedJob: JobListing = {
              ...targetJob,
              saved: true,
              linkedDocId: cvDocId,
              linkedVersionId: cvVersionId,
              linkedVersionLabel: cvVersionLabel,
              applicationStatus: nextStatus,
              savedAt: targetJob.savedAt || nowIso,
              statusUpdatedAt:
                nextStatus !== prevStatus ? nowIso : targetJob.statusUpdatedAt,
              activityLog: nextLog,
            };

            const nextSavedJobs =
              existsIdx >= 0
                ? prev.savedJobs.map((j, i) => (i === existsIdx ? updatedJob : j))
                : [updatedJob, ...prev.savedJobs];

            let nextFollowUps = prev.followUps;
            if (startFollowUp) {
              const alreadyTracked = prev.followUps.some(
                (f) =>
                  f.company.toLowerCase() === job.company.toLowerCase() &&
                  f.role.toLowerCase() === job.title.toLowerCase()
              );
              if (!alreadyTracked) {
                nextFollowUps = [
                  {
                    id: `fu_${Date.now()}`,
                    company: job.company,
                    role: job.title,
                    recipientEmail: emailTo,
                    appliedAt: nowIso,
                    nextFollowUpDate: day3Date.toISOString(),
                    followUpsSent: 0,
                    status: 'waiting',
                  },
                  ...prev.followUps,
                ];
              }
            }

            return {
              ...prev,
              savedJobs: nextSavedJobs,
              followUps: nextFollowUps,
            };
          });
        }}
      />
      <PWAInstallBanner uiLang={uiLang} />
    </div>
  );
}
