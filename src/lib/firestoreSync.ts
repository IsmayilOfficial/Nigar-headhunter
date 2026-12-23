import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  ChatMessage,
  GeneratedDocument,
  JobListing,
  WorkspaceState,
} from '../types.ts';
import { auth, db } from './firebaseAuth.ts';
import {
  createDefaultInterviewChecklist,
  createDefaultJobAlerts,
  createEmptyProfile,
  ensureDocumentVersions,
  getDebriefRating,
} from './storage.ts';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore connectivity check (safe, non-blocking)
let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function sanitizeDocId(rawId: string, fallbackPrefix: string, index: number): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${index}`;
}

/**
 * Deeply strips `undefined` values so Firestore setDoc/writeBatch never throws
 * on optional TypeScript properties. Preserves null, booleans, numbers, arrays.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function isWorkspaceMeaningful(ws: WorkspaceState): boolean {
  const p = ws.profile;
  return Boolean(
    p.fullName?.trim() ||
      p.targetRole?.trim() ||
      p.summary?.trim() ||
      p.experience.length > 0 ||
      p.education.length > 0 ||
      p.skills.length > 0 ||
      ws.documents.length > 0 ||
      ws.savedJobs.length > 0 ||
      ws.drafts.length > 0 ||
      ws.followUps.length > 0 ||
      (ws.postInterviewDebriefs || []).length > 0 ||
      (ws.linkedinPosts || []).length > 0
  );
}

export interface CloudWorkspaceSnapshot {
  workspace: WorkspaceState | null;
  messages: ChatMessage[] | null;
}

export async function loadCloudWorkspace(uid: string): Promise<CloudWorkspaceSnapshot> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return { workspace: null, messages: null };
  }

  const wsPath = `users/${uid}/state/workspace`;
  const chatPath = `users/${uid}/state/chat`;
  const docsPath = `users/${uid}/documents`;
  const jobsPath = `users/${uid}/savedJobs`;

  try {
    const [wsSnap, chatSnap, docsSnap, jobsSnap] = await Promise.all([
      getDoc(doc(db, wsPath)),
      getDoc(doc(db, chatPath)),
      getDocs(
        query(collection(db, docsPath), where('ownerId', '==', uid), limit(100))
      ),
      getDocs(
        query(collection(db, jobsPath), where('ownerId', '==', uid), limit(250))
      ),
    ]);

    const loadedDocs: GeneratedDocument[] = docsSnap.docs
      .map((d) => (d.data() as { doc?: GeneratedDocument }).doc)
      .filter((d): d is GeneratedDocument => Boolean(d && d.id && d.content))
      .map(ensureDocumentVersions)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const loadedJobs: JobListing[] = jobsSnap.docs
      .map((d) => (d.data() as { job?: JobListing }).job)
      .filter((j): j is JobListing => Boolean(j && j.id && j.title && j.company))
      .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));

    let workspace: WorkspaceState | null = null;
    if (wsSnap.exists() || loadedDocs.length > 0 || loadedJobs.length > 0) {
      const data = wsSnap.exists()
        ? (wsSnap.data() as Partial<WorkspaceState>)
        : {};
      const profile = { ...createEmptyProfile(), ...(data.profile || {}) };
      workspace = {
        profile,
        documents: loadedDocs,
        savedJobs: loadedJobs,
        drafts: Array.isArray(data.drafts) ? data.drafts : [],
        followUps: Array.isArray(data.followUps) ? data.followUps : [],
        interviewPrep: data.interviewPrep || null,
        interviewChecklist:
          Array.isArray(data.interviewChecklist) && data.interviewChecklist.length > 0
            ? data.interviewChecklist
            : createDefaultInterviewChecklist('az'),
        postInterviewDebriefs: Array.isArray(data.postInterviewDebriefs)
          ? data.postInterviewDebriefs.map((entry) => ({
              ...entry,
              performanceRating: getDebriefRating(entry),
            }))
          : [],
        jobAlerts: data.jobAlerts
          ? { ...createDefaultJobAlerts(profile), ...data.jobAlerts }
          : createDefaultJobAlerts(profile),
        scheduledCalendarEvents: Array.isArray(data.scheduledCalendarEvents)
          ? data.scheduledCalendarEvents
          : [],
        careerGrowthInsights: data.careerGrowthInsights || null,
        linkedinPosts: Array.isArray(data.linkedinPosts)
          ? data.linkedinPosts.slice(0, 50)
          : [],
      };
    }

    const messages = chatSnap.exists()
      ? (((chatSnap.data() as { messages?: ChatMessage[] }).messages || []) as ChatMessage[])
      : null;

    return {
      workspace,
      messages: Array.isArray(messages) && messages.length > 0 ? messages : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }
}

export async function saveCloudWorkspace(
  uid: string,
  workspace: WorkspaceState,
  prevDocIds: Set<string>,
  prevJobIds: Set<string>
): Promise<{ docIds: Set<string>; jobIds: Set<string> }> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return { docIds: prevDocIds, jobIds: prevJobIds };
  }

  const wsPath = `users/${uid}/state/workspace`;
  try {
    const corePayload = {
      ownerId: uid,
      updatedAt: serverTimestamp(),
      ...stripUndefined({
        profile: workspace.profile,
        interviewChecklist: (workspace.interviewChecklist || []).slice(0, 100),
        postInterviewDebriefs: (workspace.postInterviewDebriefs || []).slice(0, 100),
        scheduledCalendarEvents: (workspace.scheduledCalendarEvents || []).slice(0, 200),
        drafts: (workspace.drafts || []).slice(0, 200),
        followUps: (workspace.followUps || []).slice(0, 200),
        jobAlerts: workspace.jobAlerts || createDefaultJobAlerts(workspace.profile),
        interviewPrep: workspace.interviewPrep || null,
        careerGrowthInsights: workspace.careerGrowthInsights || null,
        linkedinPosts: (workspace.linkedinPosts || []).slice(0, 50),
      }),
    };

    await setDoc(doc(db, wsPath), corePayload);

    const nextDocIds = new Set<string>();
    const nextJobIds = new Set<string>();
    const batch = writeBatch(db);
    let batchOps = 0;

    for (const [idx, item] of workspace.documents.slice(0, 100).entries()) {
      const safeId = sanitizeDocId(item.id, 'doc', idx);
      nextDocIds.add(safeId);
      const docPayload = {
        ownerId: uid,
        updatedAt: serverTimestamp(),
        doc: stripUndefined({
          ...item,
          id: safeId,
          title: String(item.title || '').slice(0, 300),
          content: String(item.content || '').slice(0, 250000),
        }),
      };
      batch.set(doc(db, `users/${uid}/documents/${safeId}`), docPayload);
      batchOps++;
    }

    for (const oldId of prevDocIds) {
      if (!nextDocIds.has(oldId)) {
        batch.delete(doc(db, `users/${uid}/documents/${oldId}`));
        batchOps++;
      }
    }

    for (const [idx, job] of workspace.savedJobs.slice(0, 250).entries()) {
      const safeId = sanitizeDocId(job.id, 'job', idx);
      nextJobIds.add(safeId);
      const jobPayload = {
        ownerId: uid,
        updatedAt: serverTimestamp(),
        job: stripUndefined({
          ...job,
          id: safeId,
          title: String(job.title || '').slice(0, 300),
          company: String(job.company || '').slice(0, 240),
          sourceUrl: String(job.sourceUrl || '').slice(0, 2000),
          ...(Array.isArray(job.contacts)
            ? { contacts: job.contacts.slice(0, 25) }
            : {}),
        }),
      };
      batch.set(doc(db, `users/${uid}/savedJobs/${safeId}`), jobPayload);
      batchOps++;
    }

    for (const oldId of prevJobIds) {
      if (!nextJobIds.has(oldId)) {
        batch.delete(doc(db, `users/${uid}/savedJobs/${oldId}`));
        batchOps++;
      }
    }

    if (batchOps > 0) {
      await batch.commit();
    }

    return { docIds: nextDocIds, jobIds: nextJobIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}

export async function saveCloudChat(
  uid: string,
  messages: ChatMessage[]
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const chatPath = `users/${uid}/state/chat`;
  try {
    const trimmed = messages.slice(-100).map((m, idx) => ({
      id: String(m.id || `msg_${idx}`),
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: String(m.text || '').slice(0, 12000),
      timestamp: String(m.timestamp || ''),
      ...(Array.isArray(m.toolEvents) && m.toolEvents.length > 0
        ? { toolEvents: m.toolEvents.slice(0, 12) }
        : {}),
    }));
    await setDoc(doc(db, chatPath), {
      ownerId: uid,
      updatedAt: serverTimestamp(),
      messages: stripUndefined(trimmed),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, chatPath);
  }
}

export async function deleteCloudUserData(uid: string): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const basePath = `users/${uid}`;
  try {
    const [docsSnap, jobsSnap] = await Promise.all([
      getDocs(
        query(collection(db, `${basePath}/documents`), where('ownerId', '==', uid), limit(200))
      ),
      getDocs(
        query(collection(db, `${basePath}/savedJobs`), where('ownerId', '==', uid), limit(300))
      ),
    ]);

    const batch = writeBatch(db);
    let ops = 0;
    for (const d of docsSnap.docs) {
      batch.delete(d.ref);
      ops++;
    }
    for (const j of jobsSnap.docs) {
      batch.delete(j.ref);
      ops++;
    }
    if (ops > 0) {
      await batch.commit();
    }

    await Promise.allSettled([
      deleteDoc(doc(db, `${basePath}/state/workspace`)),
      deleteDoc(doc(db, `${basePath}/state/chat`)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, basePath);
  }
}
