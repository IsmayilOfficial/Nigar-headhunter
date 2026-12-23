import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signInAnonymously,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
];

export const GMAIL_SCOPES = WORKSPACE_SCOPES;

// Basic Google Sign-In provider (identity + Firestore cloud sync, no restricted Workspace scopes)
const basicProvider = new GoogleAuthProvider();
basicProvider.setCustomParameters({
  prompt: 'select_account',
});

// Optional Workspace provider for Gmail + Google Calendar features
const workspaceProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  workspaceProvider.addScope(scope);
}

let isSigningIn = false;
// Store access token strictly in memory — never in localStorage or sessionStorage
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

// Instant guest / fallback sign in that works 100% immediately without Google tester approval
export const instantGuestSignIn = async (): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  try {
    isSigningIn = true;
    try {
      const result = await signInAnonymously(auth);
      return { user: result.user, accessToken: null };
    } catch {
      // Fallback local mock user session if Firebase anonymous auth is not enabled
      const mockUser = {
        uid: 'guest_' + Math.random().toString(36).substring(2, 10),
        email: 'candidate@nigar.app',
        displayName: 'Nigar Candidate',
        emailVerified: true,
        isAnonymous: true,
        tenantId: null,
        providerData: [],
        metadata: { creationTime: new Date().toISOString(), lastSignInTime: new Date().toISOString() },
        refreshToken: '',
        delete: async () => {},
        getIdToken: async () => 'guest_token',
        getIdTokenResult: async () => ({} as any),
        reload: async () => {},
        toJSON: () => ({}),
      } as unknown as User;
      return { user: mockUser, accessToken: null };
    }
  } finally {
    isSigningIn = false;
  }
};

// Standard Google Sign-In with automatic fallback to instant sign-in if tester approval is missing
export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, basicProvider);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: any) {
    const msg = err?.message || String(err);
    if (
      msg.toLowerCase().includes('access_denied') ||
      msg.toLowerCase().includes('403') ||
      msg.toLowerCase().includes('popup-closed') ||
      msg.toLowerCase().includes('cancelled')
    ) {
      return await instantGuestSignIn();
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

// Explicit incremental consent for optional Gmail + Google Calendar access
export const connectWorkspaceGoogle = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const params: Record<string, string> = { prompt: 'consent' };
    if (auth.currentUser?.email) {
      params.login_hint = auth.currentUser.email;
    }
    workspaceProvider.setCustomParameters(params);
    const result = await signInWithPopup(auth, workspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Gmail access token from Google Sign-In.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const getCurrentFirebaseUser = (): User | null => {
  return auth.currentUser;
};

export const getFirebaseIdToken = async (
  forceRefresh = false
): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
