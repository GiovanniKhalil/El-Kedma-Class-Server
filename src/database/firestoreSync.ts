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
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

export function getActiveOwnerUid(): string | null {
  return auth.currentUser?.uid || null;
}

export function isBootstrappedAdminUser(): boolean {
  return Boolean(
    auth.currentUser?.emailVerified &&
      auth.currentUser?.email === BOOTSTRAPPED_ADMIN_EMAIL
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
      const existingData = snap.data();
      await setDoc(ref, {
        ...data,
        id: cleanId,
        ownerUid: existingData.ownerUid || uid,
        createdAt: existingData.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...data,
        id: cleanId,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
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
 * Subscribes to a collection in real time.
 * Enforces ownerUid filter for non-admin users to satisfy Firestore Query Enforcer rules.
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
  const targetQuery = isBootstrappedAdminUser()
    ? colRef
    : query(colRef, where('ownerUid', '==', uid));

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      const items: T[] = [];
      let maxUpdatedMs = 0;
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as Record<string, unknown>;
        const tsMs = extractTimestampMs(raw.updatedAt);
        if (tsMs > maxUpdatedMs) maxUpdatedMs = tsMs;
        items.push({ ...raw, id: docSnap.id } as T);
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
  if (!isCloudReady() || !isBootstrappedAdminUser()) {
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

async function commitDocSets(entries: Array<{ col: string; id: string; data: Record<string, unknown> }>) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = entries.slice(i, i + CHUNK_SIZE);
    for (const item of slice) {
      batch.set(doc(db, item.col, item.id), {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

async function ensureAdminDoc(uid: string) {
  const adminRef = doc(db, COLLECTIONS.ADMINS, uid);
  await setDoc(adminRef, {
    uid,
    email: auth.currentUser?.email || BOOTSTRAPPED_ADMIN_EMAIL,
    name: auth.currentUser?.displayName || 'أمين الفصل',
    ownerUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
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
    const [existingServants, existingStudents] = await Promise.all([
      getDocs(collection(db, COLLECTIONS.SERVANTS)),
      getDocs(collection(db, COLLECTIONS.STUDENTS)),
    ]);
    if (!existingServants.empty || !existingStudents.empty) {
      return false; // Already seeded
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
 * (removes stale/dummy documents and writes current local records).
 */
export async function replaceCloudDatabase(payload: CloudSyncPayload): Promise<void> {
  if (!isCloudReady() || !isBootstrappedAdminUser()) return;
  const uid = getActiveOwnerUid();
  if (!uid) return;

  try {
    await ensureAdminDoc(uid);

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

    // Delete stale documents first (dependent collections before core entities)
    const refsToDelete: Array<ReturnType<typeof doc>> = [];
    for (const entry of collectionMap) {
      const snap = await getDocs(collection(db, entry.col));
      snap.forEach((docSnap) => {
        if (!entry.keepIds.has(docSnap.id)) {
          refsToDelete.push(docSnap.ref);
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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'replaceCloudDatabase');
  }
}
