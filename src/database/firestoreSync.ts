import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { hashPasswordSync } from '../utils/cryptoHelper';
import {
  Announcement,
  DataChangeRequest,
  MonthlySchedule,
  MonthlyVisitationSchedule,
  Servant,
  ServantChangeLog,
  Student,
  UserAccount,
} from '../types';
import {
  COLLECTIONS,
  sanitizeId,
  toFirestoreAccount,
  toFirestoreAnnouncement,
  toFirestoreChangeRequest,
  toFirestoreSchedule,
  toFirestoreServant,
  toFirestoreServantLog,
  toFirestoreStudent,
  toFirestoreVisitationSchedule,
} from './collections';

const BOOTSTRAPPED_ADMIN_EMAIL = 'giovanni.khalil.12@gmail.com';

export interface CloudSyncPayload {
  students: Student[];
  servants: Servant[];
  accounts: UserAccount[];
  schedules: MonthlySchedule[];
  visitationSchedules: MonthlyVisitationSchedule[];
  announcements: Announcement[];
  changeRequests: DataChangeRequest[];
  servantLogs: ServantChangeLog[];
}

export function isCloudReady(): boolean {
  return Boolean(auth.currentUser);
}

export function getActiveOwnerUid(): string | null {
  return auth.currentUser?.uid || null;
}

export function isBootstrappedAdminUser(): boolean {
  return Boolean(
    auth.currentUser &&
      !auth.currentUser.isAnonymous &&
      auth.currentUser.emailVerified &&
      auth.currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
}

function extractTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

type DocEntry = { col: string; id: string; data: Record<string, unknown> };

function buildPreservedDocData(
  col: string,
  data: Record<string, unknown>,
  existingData?: Record<string, unknown>
): Record<string, unknown> {
  if (!existingData) {
    const newPayload: Record<string, unknown> = {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (col === COLLECTIONS.ACCOUNTS) {
      const docId = String(data.id || '').trim();
      const maskedHash = docId ? hashPasswordSync('••••••••', docId) : '';
      if (
        !newPayload.passwordHash ||
        typeof newPayload.passwordHash !== 'string' ||
        !newPayload.passwordHash.startsWith('sha256:') ||
        newPayload.passwordHash.length < 32 ||
        (maskedHash && newPayload.passwordHash === maskedHash)
      ) {
        newPayload.passwordHash = hashPasswordSync('Mikhail@2026', docId || 'acc');
      }
    }
    return newPayload;
  }

  const payload: Record<string, unknown> = {
    ...data,
    ownerUid: (typeof existingData.ownerUid === 'string' && existingData.ownerUid) || data.ownerUid,
    createdAt: existingData.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (col === COLLECTIONS.ACCOUNTS) {
    const docId = String(existingData.id || data.id || '').trim();
    const maskedHash = docId ? hashPasswordSync('••••••••', docId) : '';
    const incomingHash = typeof data.passwordHash === 'string' ? data.passwordHash : '';
    const isIncomingValid =
      incomingHash.startsWith('sha256:') &&
      incomingHash.length >= 32 &&
      (!maskedHash || incomingHash !== maskedHash);
    if (!isIncomingValid && typeof existingData.passwordHash === 'string' && existingData.passwordHash.length >= 32) {
      payload.passwordHash = existingData.passwordHash;
    }
  } else if (col === COLLECTIONS.ANNOUNCEMENTS) {
    if (existingData.date !== undefined) payload.date = existingData.date;
    if (existingData.authorName !== undefined) payload.authorName = existingData.authorName;
    if (existingData.authorRole !== undefined) payload.authorRole = existingData.authorRole;
  } else if (col === COLLECTIONS.SERVANT_LOGS) {
    if (existingData.servantId !== undefined) payload.servantId = existingData.servantId;
    if (existingData.servantName !== undefined) payload.servantName = existingData.servantName;
    if (existingData.changedField !== undefined) payload.changedField = existingData.changedField;
    if (existingData.oldValue !== undefined) payload.oldValue = existingData.oldValue;
    if (existingData.newValue !== undefined) payload.newValue = existingData.newValue;
    if (existingData.timestamp !== undefined) payload.timestamp = existingData.timestamp;
  } else if (col === COLLECTIONS.CHANGE_REQUESTS) {
    if (existingData.studentId !== undefined) payload.studentId = existingData.studentId;
  }

  return payload;
}

/**
 * Safely creates or updates a document while preserving immutable createdAt & ownerUid
 * and setting server-side updatedAt = serverTimestamp().
 */
export async function upsertCloudDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  if (!isCloudReady()) return;
  const uid = getActiveOwnerUid();
  if (!uid) return;

  const cleanId = sanitizeId(docId);
  const ref = doc(db, collectionName, cleanId);
  const path = `${collectionName}/${cleanId}`;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data() as Record<string, unknown>;
      await setDoc(
        ref,
        buildPreservedDocData(
          collectionName,
          { ...data, id: cleanId, ownerUid: uid },
          existingData
        )
      );
    } else {
      await setDoc(
        ref,
        buildPreservedDocData(collectionName, {
          ...data,
          id: cleanId,
          ownerUid: uid,
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudDoc(collectionName: string, docId: string): Promise<void> {
  if (!isCloudReady()) return;
  const cleanId = sanitizeId(docId);
  const path = `${collectionName}/${cleanId}`;
  try {
    await deleteDoc(doc(db, collectionName, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to a collection in real time for any active Firebase session (Google or anonymous).
 */
export function subscribeCollection<T>(
  collectionName: string,
  onItems: (items: T[], maxUpdatedMs: number) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const uid = getActiveOwnerUid();
  if (!uid || !isCloudReady()) {
    return () => {};
  }

  const colRef = collection(db, collectionName);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: T[] = [];
      let maxUpdatedMs = 0;
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as Record<string, unknown>;
        const tsMs = extractTimestampMs(raw.updatedAt);
        if (tsMs > maxUpdatedMs) maxUpdatedMs = tsMs;
        const createdMs = extractTimestampMs(raw.createdAt);
        items.push({
          ...raw,
          id: docSnap.id,
          ...(createdMs > 0 ? { createdAt: new Date(createdMs).toISOString() } : {}),
          ...(tsMs > 0 ? { updatedAt: new Date(tsMs).toISOString() } : {}),
        } as T);
      });
      onItems(items, maxUpdatedMs);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      }
    }
  );
}

/**
 * Inspects all domain collections in Firestore to determine the newest document timestamp (ms)
 * and whether any documents exist at all.
 */
export async function inspectCloudSnapshotMeta(): Promise<{ hasAnyDocs: boolean; maxUpdatedMs: number }> {
  if (!isCloudReady()) {
    return { hasAnyDocs: false, maxUpdatedMs: 0 };
  }

  const colNames = [
    COLLECTIONS.STUDENTS,
    COLLECTIONS.SERVANTS,
    COLLECTIONS.ACCOUNTS,
    COLLECTIONS.SCHEDULES,
    COLLECTIONS.VISITATION_SCHEDULES,
    COLLECTIONS.ANNOUNCEMENTS,
    COLLECTIONS.CHANGE_REQUESTS,
    COLLECTIONS.SERVANT_LOGS,
  ];

  let hasAnyDocs = false;
  let maxUpdatedMs = 0;

  for (const name of colNames) {
    const snap = await getDocs(collection(db, name));
    if (!snap.empty) {
      hasAnyDocs = true;
      snap.forEach((docSnap) => {
        const raw = docSnap.data() as Record<string, unknown>;
        const tsMs = extractTimestampMs(raw.updatedAt);
        if (tsMs > maxUpdatedMs) maxUpdatedMs = tsMs;
      });
    }
  }

  return { hasAnyDocs, maxUpdatedMs };
}

async function commitDocSets(
  entries: DocEntry[],
  existingDocsMap?: Map<string, Record<string, unknown>>
) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const slice = entries.slice(i, i + CHUNK_SIZE);
    const resolvedExisting = await Promise.all(
      slice.map(async (item) => {
        const key = `${item.col}/${item.id}`;
        if (existingDocsMap) {
          return existingDocsMap.get(key);
        }
        const snap = await getDoc(doc(db, item.col, item.id));
        return snap.exists() ? (snap.data() as Record<string, unknown>) : undefined;
      })
    );

    const batch = writeBatch(db);
    slice.forEach((item, idx) => {
      batch.set(
        doc(db, item.col, item.id),
        buildPreservedDocData(item.col, item.data, resolvedExisting[idx])
      );
    });
    await batch.commit();
  }
}

async function ensureAdminDoc(uid: string) {
  const adminRef = doc(db, COLLECTIONS.ADMINS, uid);
  const snap = await getDoc(adminRef);
  const email = auth.currentUser?.email || BOOTSTRAPPED_ADMIN_EMAIL;
  const name = auth.currentUser?.displayName || 'أمين الفصل';

  if (snap.exists()) {
    const existingData = snap.data() as Record<string, unknown>;
    await setDoc(adminRef, {
      uid: (typeof existingData.uid === 'string' && existingData.uid) || uid,
      email,
      name,
      ownerUid: (typeof existingData.ownerUid === 'string' && existingData.ownerUid) || uid,
      createdAt: existingData.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(adminRef, {
      uid,
      email,
      name,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

/**
 * Seeds Firestore on initial admin connection if the cloud database is completely empty.
 * Splits into two phases so referential exists() checks on changeRequests & servantLogs succeed.
 */
export async function seedCloudDatabaseIfEmpty(payload: CloudSyncPayload): Promise<boolean> {
  if (!isCloudReady() || !isBootstrappedAdminUser()) return false;
  const uid = getActiveOwnerUid();
  if (!uid) return false;

  try {
    const [existingServants, existingStudents, existingAccounts] = await Promise.all([
      getDocs(collection(db, COLLECTIONS.SERVANTS)),
      getDocs(collection(db, COLLECTIONS.STUDENTS)),
      getDocs(collection(db, COLLECTIONS.ACCOUNTS)),
    ]);
    if (!existingServants.empty || !existingStudents.empty || !existingAccounts.empty) {
      return false; // Already populated
    }

    await ensureAdminDoc(uid);

    const coreEntries = [
      ...payload.students.map((s) => {
        const clean = toFirestoreStudent(s, uid);
        return { col: COLLECTIONS.STUDENTS, id: clean.id, data: clean };
      }),
      ...payload.servants.map((srv) => {
        const clean = toFirestoreServant(srv, uid);
        return { col: COLLECTIONS.SERVANTS, id: clean.id, data: clean };
      }),
      ...payload.accounts.map((acc) => {
        const clean = toFirestoreAccount(acc, uid);
        return { col: COLLECTIONS.ACCOUNTS, id: clean.id, data: clean };
      }),
      ...payload.schedules.map((sch) => {
        const clean = toFirestoreSchedule(sch, uid);
        return { col: COLLECTIONS.SCHEDULES, id: clean.id, data: clean };
      }),
      ...payload.visitationSchedules.map((vis) => {
        const clean = toFirestoreVisitationSchedule(vis, uid);
        return { col: COLLECTIONS.VISITATION_SCHEDULES, id: clean.id, data: clean };
      }),
      ...payload.announcements.map((ann) => {
        const clean = toFirestoreAnnouncement(ann, uid);
        return { col: COLLECTIONS.ANNOUNCEMENTS, id: clean.id, data: clean };
      }),
    ];

    if (coreEntries.length > 0) {
      await commitDocSets(coreEntries);
    }

    const dependentEntries = [
      ...payload.changeRequests.map((req) => {
        const clean = toFirestoreChangeRequest(req, uid);
        return { col: COLLECTIONS.CHANGE_REQUESTS, id: clean.id, data: clean };
      }),
      ...payload.servantLogs.map((log) => {
        const clean = toFirestoreServantLog(log, uid);
        return { col: COLLECTIONS.SERVANT_LOGS, id: clean.id, data: clean };
      }),
    ];

    if (dependentEntries.length > 0) {
      await commitDocSets(dependentEntries);
    }

    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedCloudDatabaseIfEmpty');
  }
}

/**
 * Replaces the Firestore cloud collections to match the exact authoritative local snapshot
 * (removes stale/dummy documents and writes current local records while preserving existing createdAt & ownerUid).
 */
export async function replaceCloudDatabase(payload: CloudSyncPayload): Promise<void> {
  if (!isCloudReady()) return;
  const uid = getActiveOwnerUid();
  if (!uid) return;

  try {
    if (isBootstrappedAdminUser()) {
      await ensureAdminDoc(uid);
    }

    const collectionMap: Array<{ col: string; keepIds: Set<string> }> = [
      { col: COLLECTIONS.CHANGE_REQUESTS, keepIds: new Set(payload.changeRequests.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.SERVANT_LOGS, keepIds: new Set(payload.servantLogs.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.ANNOUNCEMENTS, keepIds: new Set(payload.announcements.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.SCHEDULES, keepIds: new Set(payload.schedules.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.VISITATION_SCHEDULES, keepIds: new Set(payload.visitationSchedules.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.STUDENTS, keepIds: new Set(payload.students.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.SERVANTS, keepIds: new Set(payload.servants.map((x) => sanitizeId(x.id))) },
      { col: COLLECTIONS.ACCOUNTS, keepIds: new Set(payload.accounts.map((x) => sanitizeId(x.id))) },
    ];

    // Delete stale documents first (dependent collections before core entities) and cache existing metadata
    const refsToDelete: Array<ReturnType<typeof doc>> = [];
    const existingDocsMap = new Map<string, Record<string, unknown>>();
    for (const entry of collectionMap) {
      const snap = await getDocs(collection(db, entry.col));
      snap.forEach((docSnap) => {
        if (!entry.keepIds.has(docSnap.id)) {
          refsToDelete.push(docSnap.ref);
        } else {
          existingDocsMap.set(`${entry.col}/${docSnap.id}`, docSnap.data() as Record<string, unknown>);
        }
      });
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + CHUNK_SIZE)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    const coreEntries = [
      ...payload.students.map((s) => {
        const clean = toFirestoreStudent(s, uid);
        return { col: COLLECTIONS.STUDENTS, id: clean.id, data: clean };
      }),
      ...payload.servants.map((srv) => {
        const clean = toFirestoreServant(srv, uid);
        return { col: COLLECTIONS.SERVANTS, id: clean.id, data: clean };
      }),
      ...payload.accounts.map((acc) => {
        const clean = toFirestoreAccount(acc, uid);
        return { col: COLLECTIONS.ACCOUNTS, id: clean.id, data: clean };
      }),
      ...payload.schedules.map((sch) => {
        const clean = toFirestoreSchedule(sch, uid);
        return { col: COLLECTIONS.SCHEDULES, id: clean.id, data: clean };
      }),
      ...payload.visitationSchedules.map((vis) => {
        const clean = toFirestoreVisitationSchedule(vis, uid);
        return { col: COLLECTIONS.VISITATION_SCHEDULES, id: clean.id, data: clean };
      }),
      ...payload.announcements.map((ann) => {
        const clean = toFirestoreAnnouncement(ann, uid);
        return { col: COLLECTIONS.ANNOUNCEMENTS, id: clean.id, data: clean };
      }),
    ];

    if (coreEntries.length > 0) {
      await commitDocSets(coreEntries, existingDocsMap);
    }

    const dependentEntries = [
      ...payload.changeRequests.map((req) => {
        const clean = toFirestoreChangeRequest(req, uid);
        return { col: COLLECTIONS.CHANGE_REQUESTS, id: clean.id, data: clean };
      }),
      ...payload.servantLogs.map((log) => {
        const clean = toFirestoreServantLog(log, uid);
        return { col: COLLECTIONS.SERVANT_LOGS, id: clean.id, data: clean };
      }),
    ];

    if (dependentEntries.length > 0) {
      await commitDocSets(dependentEntries, existingDocsMap);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'replaceCloudDatabase');
  }
}
