import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Student,
  Servant,
  Announcement,
  DataChangeRequest,
  ServantChangeLog,
  MonthlySchedule,
  WeeklyScheduleItem,
  UserRole,
  MonthlyVisitationSchedule,
  WeeklyVisitationItem,
  ServantVisitationAssignment,
  VisitationStatus,
  UserAccount,
  AttendanceSessionType,
  GradeLevel,
  Gender,
} from '../types';
import {
  calculateAttendanceRate,
  isSameAttendanceEntry,
  normalizeSessionType,
} from '../utils/attendanceHelper';
import { auth, googleProvider } from '../firebase';
import {
  COLLECTIONS,
  toFirestoreAccount,
  toFirestoreAnnouncement,
  toFirestoreChangeRequest,
  toFirestoreSchedule,
  toFirestoreServant,
  toFirestoreServantLog,
  toFirestoreStudent,
  toFirestoreVisitationSchedule,
} from '../database/collections';
import {
  deleteCloudDoc,
  inspectCloudSnapshotMeta,
  isBootstrappedAdminUser,
  isCloudReady,
  replaceCloudDatabase,
  seedCloudDatabaseIfEmpty,
  subscribeCollection,
  upsertCloudDoc,
} from '../database/firestoreSync';
import {
  formatArabicDateLabel,
  formatArabicMonthLabel,
  getTodayLocalIsoDate,
  parseArabicDateToIso,
  pruneExpiredMonthlySchedules,
} from '../utils/dateHelper';
import { hashPasswordSync } from '../utils/cryptoHelper';
import {
  apiClient,
  clearStoredSessionToken,
  getStoredSessionToken,
  ServerProjectedState,
  setStoredSessionToken,
  subscribeServerEvents,
} from '../services/apiClient';

interface LoginResult {
  success: boolean;
  error?: string;
  requirePasswordChange?: boolean;
  account?: UserAccount;
}

interface AppContextType {
  currentUser: Student | Servant;
  currentRole: UserRole;
  isHeadOrAssistant: boolean;
  isServant: boolean;
  isStudent: boolean;
  activeTab: 'home' | 'students' | 'servants' | 'schedules' | 'profile';
  setActiveTab: (tab: 'home' | 'students' | 'servants' | 'schedules' | 'profile') => void;

  // Authentication & Accounts
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  accounts: UserAccount[];
  currentAccount: UserAccount | null;
  login: (username: string, password: string) => Promise<LoginResult>;
  bootstrapAdmin: (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
    jobOrCollege?: string;
    confessionFather?: string;
    address?: string;
  }) => Promise<LoginResult>;
  logout: () => void;
  changePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  resetPasswordWithPhone: (
    username: string,
    phone: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string }>;

  // Cloud Firestore & Live Multi-Device Sync
  firebaseUser: FirebaseUser | null;
  isCloudConnected: boolean;
  isCloudSyncing: boolean;
  cloudError: string | null;
  clearCloudError: () => void;
  connectCloudWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  disconnectCloud: () => Promise<void>;

  // Admin Account Management
  updateUserUsername: (accountId: string, newUsername: string) => { success: boolean; error?: string };
  generateTemporaryPassword: (accountId: string) => Promise<{ tempPassword: string; account: UserAccount }>;
  addNewUserAccount: (
    accountData: Omit<UserAccount, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; error?: string; account?: UserAccount }>;
  isAccountsModalOpen: boolean;
  setIsAccountsModalOpen: (open: boolean) => void;

  // Data lists
  students: Student[];
  servants: Servant[];
  announcements: Announcement[];
  changeRequests: DataChangeRequest[];
  servantLogs: ServantChangeLog[];
  schedules: MonthlySchedule[];
  visitationSchedules: MonthlyVisitationSchedule[];

  // Student actions
  addStudent: (studentData: {
    name: string;
    grade: 'first_primary' | 'second_primary';
    gender: 'boy' | 'girl';
    className: string;
    birthDate: string;
    parentPhone: string;
    motherPhone?: string;
    address?: string;
    deaconOrChoir?: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
    baptismDate?: string;
    servantInCharge?: string;
    healthNotes?: string;
    spiritualNotes?: string;
    avatarUrl?: string;
    username?: string;
    temporaryPassword?: string;
  }) => Student;
  deleteStudent: (studentId: string) => void;
  resetAllStudentsPoints: (confirmationWord: string) => { success: boolean; error?: string };
  updateStudent: (student: Student, newUsername?: string) => Promise<{ success: boolean; error?: string }>;
  addStudentPoints: (studentId: string, points: number, reason: string) => void;
  updateAttendance: (
    date: string,
    recordMap: Record<string, 'present' | 'absent'>,
    sessionType?: AttendanceSessionType
  ) => Promise<void>;
  updateSingleStudentAttendance: (
    studentId: string,
    date: string,
    status: 'present' | 'absent',
    sessionType?: AttendanceSessionType
  ) => Promise<void>;
  removeSingleStudentAttendance: (
    studentId: string,
    date: string,
    sessionType?: AttendanceSessionType
  ) => Promise<void>;
  importStudentsBatch: (
    items: Array<{
      name: string;
      grade: GradeLevel;
      gender: Gender;
      className: string;
      birthDate: string;
      parentPhone: string;
      motherPhone?: string;
      address?: string;
      deaconOrChoir?: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
      healthNotes?: string;
      spiritualNotes?: string;
    }>
  ) => Promise<{ successCount: number; failed: Array<{ name: string; error: string }> }>;
  deleteStudentsBatch: (
    targetGrade: GradeLevel,
    confirmationWord: string
  ) => Promise<{ success: boolean; deletedCount: number; error?: string }>;
  promoteStudentsBatch: (
    fromGrade: GradeLevel,
    toGrade: GradeLevel
  ) => Promise<{ success: boolean; promotedCount: number; error?: string }>;
  submitChangeRequest: (data: {
    fieldToChange: string;
    oldValue: string;
    requestedValue: string;
    description: string;
  }) => void;

  // Servant actions
  addServant: (servantData: {
    name: string;
    role: UserRole;
    title: string;
    assignedGrade: 'first_primary' | 'second_primary' | 'both';
    phone: string;
    email?: string;
    avatarUrl?: string;
    jobOrCollege: string;
    confessionFather: string;
    address: string;
    username?: string;
    temporaryPassword?: string;
  }) => Servant;
  deleteServant: (servantId: string) => { success: boolean; error?: string };
  updateServant: (servant: Servant, newUsername?: string) => Promise<{ success: boolean; error?: string }>;
  updateServantProfile: (
    updatedData: Partial<Servant> & { username?: string }
  ) => Promise<{ success: boolean; error?: string }>;

  // Head / Assistant actions
  addAnnouncement: (announcement: {
    title: string;
    content: string;
    targetAudience: 'all' | 'students_only' | 'servants_only';
    isImportant?: boolean;
    tag?: string;
  }) => void;
  deleteAnnouncement: (id: string) => void;
  reviewChangeRequest: (requestId: string, status: 'approved' | 'rejected', reviewNotes?: string) => void;
  deleteChangeRequest: (requestId: string) => void;
  clearReviewedChangeRequests: () => void;
  markServantLogAsRead: (logId: string) => void;
  deleteServantLog: (logId: string) => void;
  clearAllServantLogs: () => void;
  updateWeeklySchedule: (scheduleId: string, weekId: string, updatedWeek: Partial<WeeklyScheduleItem>) => void;
  addWeeklyScheduleItem: (scheduleId: string, week: Omit<WeeklyScheduleItem, 'id'>) => void;
  deleteWeeklyScheduleItem: (scheduleId: string, weekId: string) => void;

  // Weekly Visitation Schedule actions
  updateVisitationRecord: (
    scheduleId: string,
    weekId: string,
    studentId: string,
    status: VisitationStatus,
    notes?: string
  ) => void;
  updateServantAssignments: (
    scheduleId: string,
    weekId: string,
    assignments: ServantVisitationAssignment[]
  ) => void;
  autoDistributeStudents: (scheduleId: string, weekId: string) => void;
  resetVisitationStatuses: (scheduleId: string, weekId: string) => void;
  addWeeklyVisitationItem: (scheduleId: string, isoDateOrLabel: string, notes?: string) => void;

  // Birthday features
  todayBirthdays: Student[];
  monthBirthdays: Student[];
  getBirthdaysForMonth: (monthIndex: number) => Student[];
  isBirthdayModalOpen: boolean;
  setIsBirthdayModalOpen: (open: boolean) => void;

  // Reset
  resetToDefaultData: () => void;

  // Notifications count for Head/Assistant
  pendingRequestsCount: number;
  unreadServantLogsCount: number;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Core domain state (strictly hydrated from server after login — never exposes unauthenticated PII)
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [currentAccountId, setCurrentAccountId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isAccountsModalOpen, setIsAccountsModalOpen] = useState(false);

  // Cloud Firestore auth/sync state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const clearCloudError = useCallback(() => setCloudError(null), []);

  const [students, setStudents] = useState<Student[]>([]);
  const [servants, setServants] = useState<Servant[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [changeRequests, setChangeRequests] = useState<DataChangeRequest[]>([]);
  const [servantLogs, setServantLogs] = useState<ServantChangeLog[]>([]);
  const [schedules, setSchedules] = useState<MonthlySchedule[]>([]);
  const [visitationSchedules, setVisitationSchedules] = useState<MonthlyVisitationSchedule[]>([]);
  const [isBirthdayModalOpen, setIsBirthdayModalOpen] = useState(false);

  const [currentUserType, setCurrentUserType] = useState<'student' | 'servant'>('student');
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'home' | 'students' | 'servants' | 'schedules' | 'profile'>('home');

  const lastRevisionRef = useRef<number>(0);
  const lastLocalMutationAtRef = useRef<number>(0);
  const cleanResetAtRef = useRef<string | undefined>(undefined);

  const markLocalMutation = useCallback(() => {
    lastLocalMutationAtRef.current = Date.now();
  }, []);

  const applyServerState = useCallback(
    (projected: ServerProjectedState | null | undefined, force = false) => {
      if (!projected) return;
      if (!force && projected.revision < lastRevisionRef.current) {
        return;
      }
      lastRevisionRef.current = projected.revision;
      if (projected.cleanResetAt) {
        cleanResetAtRef.current = projected.cleanResetAt;
      }

      setStudents(Array.isArray(projected.students) ? projected.students : []);
      setServants(Array.isArray(projected.servants) ? projected.servants : []);
      setAccounts(Array.isArray(projected.accounts) ? projected.accounts : []);
      setAnnouncements(Array.isArray(projected.announcements) ? projected.announcements : []);
      setChangeRequests(Array.isArray(projected.changeRequests) ? projected.changeRequests : []);
      setServantLogs(Array.isArray(projected.servantLogs) ? projected.servantLogs : []);
      setSchedules(pruneExpiredMonthlySchedules(projected.schedules || []).schedules);
      setVisitationSchedules(
        Array.isArray(projected.visitationSchedules) ? projected.visitationSchedules : []
      );

      if (projected.currentAccount) {
        setCurrentAccountId(projected.currentAccount.id);
        setCurrentUserType(projected.currentAccount.userType);
        setCurrentUserId(projected.currentAccount.id);
        setIsAuthenticated(true);
      }
    },
    []
  );

  // Keep refs of latest datasets for Firestore seeding & async hydration
  const latestDataRef = useRef({
    students,
    servants,
    accounts,
    schedules,
    visitationSchedules,
    announcements,
    changeRequests,
    servantLogs,
    isAuthenticated,
    currentRole: 'student' as UserRole,
  });

  // Refresh state from server (used by SSE & fallback reconciliation)
  const refreshFromServer = useCallback(async () => {
    try {
      const res = await apiClient.fetchState();
      applyServerState(res.state);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearStoredSessionToken();
        setIsAuthenticated(false);
        setCurrentAccountId(null);
      }
    }
  }, [applyServerState]);

  // Verify active server session on mount
  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      const token = getStoredSessionToken();
      if (!token) {
        setIsAuthenticated(false);
        setIsAuthChecking(false);
        return;
      }
      try {
        const res = await apiClient.getMe();
        if (!cancelled && res.authenticated && res.state) {
          applyServerState(res.state, true);
        }
      } catch {
        clearStoredSessionToken();
        if (!cancelled) {
          setIsAuthenticated(false);
          setCurrentAccountId(null);
        }
      } finally {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      }
    };
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, [applyServerState]);

  // Real-time Server-Sent Events (SSE) subscription for multi-device instant sync
  useEffect(() => {
    if (!isAuthenticated) return;

    const unsubscribe = subscribeServerEvents(
      (info) => {
        if (info.revision > lastRevisionRef.current) {
          void refreshFromServer();
        }
      },
      (info) => {
        if (info.revision > lastRevisionRef.current) {
          void refreshFromServer();
        }
      }
    );

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshFromServer();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [isAuthenticated, refreshFromServer]);

  // Sync helper wrapper (Firestore Cloud Mirroring when Google Admin connected)
  const syncDocToCloud = useCallback((collectionName: string, docId: string, data: Record<string, unknown>) => {
    if (!isCloudReady()) return;
    upsertCloudDoc(collectionName, docId, data)
      .then(() => {
        setCloudError((prev) => (prev ? null : prev));
      })
      .catch((err) => {
        console.error(`Cloud sync error (${collectionName}/${docId}):`, err);
        setCloudError('تعذر مزامنة التعديل الأخير مع قاعدة البيانات السحابية.');
      });
  }, []);

  const removeDocFromCloud = useCallback((collectionName: string, docId: string) => {
    if (!isCloudReady()) return;
    deleteCloudDoc(collectionName, docId).catch((err) => {
      console.error(`Cloud delete error (${collectionName}/${docId}):`, err);
      setCloudError('تعذر حذف السجل من قاعدة البيانات السحابية.');
    });
  }, []);

  // Automatic local schedule expiry timer (server also prunes authoritatively)
  const runAutoPruneSchedules = useCallback(() => {
    const now = new Date();
    setSchedules((prev) => {
      const { schedules: pruned, removedCount } = pruneExpiredMonthlySchedules(prev, now);
      return removedCount > 0 ? pruned : prev;
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(runAutoPruneSchedules, 60_000);
    return () => window.clearInterval(timer);
  }, [runAutoPruneSchedules]);

  // Compute active user (least-privilege fallback so missing records never grant head_servant)
  const currentAccount = accounts.find((a) => a.id === (currentAccountId || currentUserId)) || null;
  const matchedStudent = students.find((s) => s.id === currentUserId);
  const matchedServant = servants.find((s) => s.id === currentUserId);

  const currentUser: Student | Servant =
    currentUserType === 'student'
      ? matchedStudent ||
        students[0] || {
          id: currentAccount?.id || currentUserId,
          name: currentAccount?.name || 'مخدوم',
          grade: 'first_primary',
          academicYear: 'السنة الأولى (أولى ابتدائي)',
          gender: 'boy',
          className: '',
          birthDate: '',
          age: 0,
          avatarUrl: '',
          parentPhone: currentAccount?.registeredPhone || '',
          motherPhone: '',
          address: '',
          deaconOrChoir: 'لا يوجد',
          baptismDate: '',
          servantInCharge: '',
          healthNotes: '',
          spiritualNotes: '',
          totalPoints: 0,
          grades: {
            memoryVerse: 0,
            bibleQuiz: 0,
            behavior: 0,
            activities: 0,
            attendanceRate: 0,
          },
          pointsHistory: [],
          recentAttendance: [],
        }
      : matchedServant || {
          id: currentAccount?.id || currentUserId,
          name: currentAccount?.name || 'خادم بالأسرة',
          role:
            currentAccount?.role === 'head_servant' ||
            currentAccount?.role === 'assistant_head' ||
            currentAccount?.role === 'servant'
              ? currentAccount.role
              : 'servant',
          title:
            currentAccount?.role === 'head_servant'
              ? 'أمين الفصل'
              : currentAccount?.role === 'assistant_head'
              ? 'مساعد أمين الفصل'
              : 'خادم بالأسرة',
          assignedGrade: 'both',
          phone: currentAccount?.registeredPhone || '',
          email: '',
          avatarUrl: '',
          jobOrCollege: '',
          confessionFather: '',
          address: '',
        };

  const currentRole: UserRole =
    currentUserType === 'student'
      ? 'student'
      : matchedServant?.role ||
        (currentAccount?.role && currentAccount.role !== 'student' ? currentAccount.role : 'servant');

  const isHeadOrAssistant = currentRole === 'head_servant' || currentRole === 'assistant_head';
  const isServant = currentRole === 'servant' || isHeadOrAssistant;
  const isStudent = currentRole === 'student';

  latestDataRef.current = {
    students,
    servants,
    accounts,
    schedules,
    visitationSchedules,
    announcements,
    changeRequests,
    servantLogs,
    isAuthenticated,
    currentRole,
  };

  // Track Firebase Google auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user || !user.emailVerified) {
        setIsCloudSyncing(false);
      }
    });
    return () => unsubAuth();
  }, []);

  // Firebase Cloud Firestore Bridge (runs only after both Google Admin auth and server session are active)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !isAuthenticated) {
      return;
    }

    let cancelled = false;
    let unsubscribers: Array<() => void> = [];
    let hydrateTimer: number | null = null;
    let pendingPatch: Partial<ServerProjectedState> = {};
    let pendingMaxUpdatedMs = 0;

    const flushPendingHydration = () => {
      if (cancelled) return;
      const cur = latestDataRef.current;
      const isAdminSession =
        cur.isAuthenticated &&
        (cur.currentRole === 'head_servant' || cur.currentRole === 'assistant_head');
      if (!isAdminSession || !isBootstrappedAdminUser()) return;
      if (Date.now() - lastLocalMutationAtRef.current < 2000) return;

      const patch = pendingPatch;
      const cloudMaxUpdatedMs = pendingMaxUpdatedMs;
      pendingPatch = {};
      pendingMaxUpdatedMs = 0;

      if (Object.keys(patch).length === 0) return;

      const resetMs = cleanResetAtRef.current ? Date.parse(cleanResetAtRef.current) : NaN;
      const effectiveCloudMs = !Number.isNaN(resetMs)
        ? Math.max(cloudMaxUpdatedMs, resetMs + 1)
        : cloudMaxUpdatedMs;

      apiClient
        .hydrateCloud({ ...patch, cloudMaxUpdatedMs: effectiveCloudMs })
        .then((res) => {
          if (cancelled) return;
          setCloudError((prev) => (prev ? null : prev));
          if (!res.skippedStale) {
            applyServerState(res.state);
          }
        })
        .catch(() => {
          // Ignore transient cloud hydrate errors
        });
    };

    const startSync = async () => {
      setIsCloudSyncing(true);
      setCloudError(null);

      try {
        const snapshot = latestDataRef.current;

        if (isHeadOrAssistant && isBootstrappedAdminUser()) {
          const meta = await inspectCloudSnapshotMeta();

          if (!meta.hasAnyDocs) {
            if (
              snapshot.servants.length > 0 ||
              snapshot.accounts.length > 0 ||
              snapshot.students.length > 0
            ) {
              await seedCloudDatabaseIfEmpty({
                students: snapshot.students,
                servants: snapshot.servants,
                accounts: snapshot.accounts,
                schedules: snapshot.schedules,
                visitationSchedules: snapshot.visitationSchedules,
                announcements: snapshot.announcements,
                changeRequests: snapshot.changeRequests,
                servantLogs: snapshot.servantLogs,
              });
              markLocalMutation();
            }
          }
        }

        if (cancelled) return;

        const hydrateIfAdminAndRemoteDiffers = (
          patch: Partial<ServerProjectedState>,
          cloudMaxUpdatedMs: number
        ) => {
          const cur = latestDataRef.current;
          const isAdminSession =
            cur.isAuthenticated &&
            (cur.currentRole === 'head_servant' || cur.currentRole === 'assistant_head');
          if (!isAdminSession || !isBootstrappedAdminUser()) return;
          // Guard against echoing our own recent local server mutation
          if (Date.now() - lastLocalMutationAtRef.current < 2000) return;

          pendingPatch = { ...pendingPatch, ...patch };
          if (cloudMaxUpdatedMs > pendingMaxUpdatedMs) {
            pendingMaxUpdatedMs = cloudMaxUpdatedMs;
          }
          if (hydrateTimer !== null) {
            window.clearTimeout(hydrateTimer);
          }
          hydrateTimer = window.setTimeout(() => {
            hydrateTimer = null;
            flushPendingHydration();
          }, 120);
        };

        unsubscribers = [
          subscribeCollection<Student>(
            COLLECTIONS.STUDENTS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ students: items }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة جدول المخدومين من السحابة.')
          ),
          subscribeCollection<Servant>(
            COLLECTIONS.SERVANTS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ servants: items }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة جدول الخدام من السحابة.')
          ),
          subscribeCollection<UserAccount>(
            COLLECTIONS.ACCOUNTS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ accounts: items }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة بيانات الحسابات من السحابة.')
          ),
          subscribeCollection<MonthlySchedule>(
            COLLECTIONS.SCHEDULES,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                const { schedules: pruned } = pruneExpiredMonthlySchedules(items);
                hydrateIfAdminAndRemoteDiffers({ schedules: pruned }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة جداول الخدمة من السحابة.')
          ),
          subscribeCollection<MonthlyVisitationSchedule>(
            COLLECTIONS.VISITATION_SCHEDULES,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ visitationSchedules: items }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة جداول الافتقاد من السحابة.')
          ),
          subscribeCollection<Announcement>(
            COLLECTIONS.ANNOUNCEMENTS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ announcements: items }, maxMs);
              }
            },
            () => setCloudError('تعذر مزامنة الإعلانات من السحابة.')
          ),
          subscribeCollection<DataChangeRequest>(
            COLLECTIONS.CHANGE_REQUESTS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ changeRequests: items }, maxMs);
              }
            }
          ),
          subscribeCollection<ServantChangeLog>(
            COLLECTIONS.SERVANT_LOGS,
            (items, maxMs) => {
              setCloudError((prev) => (prev ? null : prev));
              if (items.length > 0) {
                hydrateIfAdminAndRemoteDiffers({ servantLogs: items }, maxMs);
              }
            }
          ),
        ];

        setCloudError(null);
      } catch (err) {
        console.error('Firebase initialization sync failure:', err);
        setCloudError('تعذر الاتصال بقاعدة البيانات السحابية. تحقق من الصلاحيات أو الاتصال بالإنترنت.');
      } finally {
        if (!cancelled) {
          setIsCloudSyncing(false);
        }
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      if (hydrateTimer !== null) {
        window.clearTimeout(hydrateTimer);
      }
      unsubscribers.forEach((fn) => fn());
    };
  }, [firebaseUser, isAuthenticated, isHeadOrAssistant, applyServerState, markLocalMutation]);

  const connectCloudWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    if (isAuthenticated && currentRole !== 'head_servant') {
      const msg = 'ربط ومزامنة السحابة مخصص لحساب أمين الفصل فقط';
      setCloudError(msg);
      return { success: false, error: msg };
    }
    try {
      setCloudError(null);
      setIsCloudSyncing(true);
      await signInWithPopup(auth, googleProvider);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const friendly =
        message.includes('popup-closed-by-user') || message.includes('cancelled')
          ? 'تم إغلاق نافذة تسجيل الدخول بحساب جوجل قبل الاكتمال'
          : 'فشل الربط السحابي بحساب جوجل، يرجى المحاولة مرة أخرى';
      setCloudError(friendly);
      setIsCloudSyncing(false);
      return { success: false, error: friendly };
    }
  };

  const disconnectCloud = async (): Promise<void> => {
    try {
      await signOut(auth);
      setFirebaseUser(null);
      setCloudError(null);
    } catch (err) {
      console.error('Failed to sign out of Firebase:', err);
    }
  };

  const pendingRequestsCount = changeRequests.filter((r) => r.status === 'pending').length;
  const unreadServantLogsCount = servantLogs.filter((l) => !l.isReadByHead).length;

  // ==================== AUTH ACTIONS ====================
  const login = async (username: string, password: string): Promise<LoginResult> => {
    try {
      const res = await apiClient.login(username.trim().toLowerCase(), password.trim());
      if (res.token) {
        setStoredSessionToken(res.token);
      }
      lastRevisionRef.current = 0;
      applyServerState(res.state, true);
      setActiveTab('home');
      return {
        success: true,
        requirePasswordChange: res.requirePasswordChange,
        account: res.account,
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'فشل تسجيل الدخول، يرجى مراجعة البيانات',
      };
    }
  };

  const bootstrapAdmin = async (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
    jobOrCollege?: string;
    confessionFather?: string;
    address?: string;
  }): Promise<LoginResult> => {
    try {
      const res = await apiClient.bootstrapAdmin({
        ...payload,
        name: payload.name.trim(),
        username: payload.username.trim().toLowerCase(),
        phone: payload.phone.trim(),
        password: payload.password.trim(),
      });
      if (res.token) {
        setStoredSessionToken(res.token);
      }
      lastRevisionRef.current = 0;
      applyServerState(res.state, true);
      setActiveTab('home');
      return {
        success: true,
        requirePasswordChange: res.requirePasswordChange,
        account: res.account,
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر إنشاء حساب أمين الخدمة الأول',
      };
    }
  };

  const logout = () => {
    clearStoredSessionToken();
    lastRevisionRef.current = 0;
    setIsAuthenticated(false);
    setCurrentAccountId(null);
    setAccounts([]);
    setStudents([]);
    setServants([]);
    setAnnouncements([]);
    setChangeRequests([]);
    setServantLogs([]);
    setSchedules([]);
    setVisitationSchedules([]);
    setActiveTab('home');
    setIsAccountsModalOpen(false);
    apiClient.logout().catch(() => {
      // ignore offline logout
    });
  };

  const changePassword = async (newPassword: string) => {
    try {
      markLocalMutation();
      const res = await apiClient.changePassword(newPassword);
      applyServerState(res.state, true);
      const updated = res.state.currentAccount;
      if (updated && isCloudReady() && auth.currentUser?.uid) {
        syncDocToCloud(COLLECTIONS.ACCOUNTS, updated.id, toFirestoreAccount(updated, auth.currentUser.uid));
      }
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور',
      };
    }
  };

  const resetPasswordWithPhone = async (username: string, phone: string, newPassword: string) => {
    try {
      await apiClient.resetPasswordWithPhone(username, phone, newPassword);
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر إعادة تعيين كلمة المرور',
      };
    }
  };

  // ==================== ADMIN ACCOUNT ACTIONS ====================
  const updateUserUsername = (accountId: string, newUsername: string) => {
    const cleanUser = newUsername.trim().toLowerCase();
    if (!cleanUser) {
      return { success: false, error: 'اسم المستخدم لا يمكن أن يكون فارغاً' };
    }
    if (cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
      return {
        success: false,
        error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
      };
    }

    const targetAccount = accounts.find((a) => a.id === accountId);
    if (targetAccount?.role === 'head_servant' && currentRole !== 'head_servant') {
      return {
        success: false,
        error: 'غير مصرح: تعديل اسم المستخدم لحساب أمين الفصل متاح لأمين الفصل فقط',
      };
    }

    const exists = accounts.some((a) => a.id !== accountId && a.username.toLowerCase() === cleanUser);
    if (exists) {
      return { success: false, error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' };
    }

    markLocalMutation();
    setAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== accountId) return a;
        const nextAcc = { ...a, username: cleanUser, updatedAt: new Date().toISOString() };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.ACCOUNTS, nextAcc.id, toFirestoreAccount(nextAcc, auth.currentUser.uid));
        }
        return nextAcc;
      })
    );

    apiClient
      .updateAccountUsername(accountId, cleanUser)
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر حفظ اسم المستخدم');
        void refreshFromServer();
      });

    return { success: true };
  };

  const generateTemporaryPassword = async (accountId: string) => {
    markLocalMutation();
    const res = await apiClient.generateTempPassword(accountId);
    applyServerState(res.state, true);
    if (res.account && isCloudReady() && auth.currentUser?.uid) {
      syncDocToCloud(COLLECTIONS.ACCOUNTS, res.account.id, toFirestoreAccount(res.account, auth.currentUser.uid));
    }
    return { tempPassword: res.tempPassword, account: res.account };
  };

  const addNewUserAccount = async (
    accountData: Omit<UserAccount, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<{ success: boolean; error?: string; account?: UserAccount }> => {
    try {
      markLocalMutation();
      const res = await apiClient.createAccount({
        ...accountData,
      });
      applyServerState(res.state, true);

      if (isCloudReady() && auth.currentUser?.uid) {
        const uid = auth.currentUser.uid;
        syncDocToCloud(COLLECTIONS.ACCOUNTS, res.account.id, toFirestoreAccount(res.account, uid));
        const linkedStudent = res.state.students.find((s) => s.id === res.account.id);
        if (linkedStudent) {
          syncDocToCloud(COLLECTIONS.STUDENTS, linkedStudent.id, toFirestoreStudent(linkedStudent, uid));
        }
        const linkedServant = res.state.servants.find((s) => s.id === res.account.id);
        if (linkedServant) {
          syncDocToCloud(COLLECTIONS.SERVANTS, linkedServant.id, toFirestoreServant(linkedServant, uid));
        }
      }

      return { success: true, account: res.account };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر إنشاء الحساب، يرجى مراجعة البيانات',
      };
    }
  };

  // ==================== STUDENT ACTIONS ====================
  const addStudent = (studentData: {
    name: string;
    grade: 'first_primary' | 'second_primary';
    gender: 'boy' | 'girl';
    className: string;
    birthDate: string;
    parentPhone: string;
    motherPhone?: string;
    address?: string;
    deaconOrChoir?: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
    baptismDate?: string;
    servantInCharge?: string;
    healthNotes?: string;
    spiritualNotes?: string;
    avatarUrl?: string;
    username?: string;
    temporaryPassword?: string;
  }): Student => {
    const newId = `std-${Date.now()}`;
    let age = studentData.grade === 'second_primary' ? 8 : 7;
    if (studentData.birthDate) {
      const bYear = parseInt(studentData.birthDate.split('-')[0], 10);
      if (!isNaN(bYear) && bYear > 1990 && bYear <= new Date().getFullYear()) {
        age = Math.min(20, Math.max(3, new Date().getFullYear() - bYear));
      }
    }

    const avatarValue = studentData.avatarUrl?.trim() || '';

    const academicYear =
      studentData.grade === 'first_primary'
        ? 'السنة الأولى (أولى ابتدائي)'
        : 'السنة الثانية (ثانية ابتدائي)';

    const newStudent: Student = {
      id: newId,
      name: studentData.name.trim(),
      grade: studentData.grade,
      academicYear,
      gender: studentData.gender,
      className:
        studentData.className.trim() ||
        (studentData.grade === 'first_primary'
          ? 'فصل أولى - الملاك ميخائيل'
          : 'فصل ثانية - الملاك ميخائيل'),
      birthDate: studentData.birthDate ? studentData.birthDate.trim() : '',
      age,
      avatarUrl: avatarValue,
      parentPhone: studentData.parentPhone.trim(),
      motherPhone: studentData.motherPhone?.trim() || '',
      address: studentData.address?.trim() || 'المعراج العلوي - المعادي',
      deaconOrChoir: studentData.deaconOrChoir || 'لا يوجد',
      baptismDate: studentData.baptismDate?.trim() || '',
      servantInCharge: studentData.servantInCharge || servants[0]?.name || 'خادم الأسرة',
      healthNotes: studentData.healthNotes?.trim() || '',
      spiritualNotes: studentData.spiritualNotes?.trim() || '',
      totalPoints: 0,
      grades: {
        memoryVerse: 0,
        bibleQuiz: 0,
        behavior: 0,
        activities: 0,
        attendanceRate: 0,
      },
      pointsHistory: [],
      recentAttendance: [],
    };

    const now = new Date().toISOString();
    const baseUsername =
      studentData.username?.trim().toLowerCase() ||
      `std.${studentData.parentPhone.slice(-4) || Math.floor(1000 + Math.random() * 9000)}`;
    const cleanUsername = accounts.some((a) => a.username.toLowerCase() === baseUsername)
      ? `${baseUsername}.${String(Date.now()).slice(-4)}`
      : baseUsername;
    const tempPass = studentData.temporaryPassword?.trim() || 'Student@2026';

    const newAccount: UserAccount = {
      id: newId,
      userType: 'student',
      name: studentData.name.trim(),
      role: 'student',
      username: cleanUsername,
      password: '••••••••',
      passwordHash: hashPasswordSync(tempPass, newId),
      isTemporaryPassword: true,
      temporaryPasswordString: tempPass,
      mustChangePassword: true,
      registeredPhone: studentData.parentPhone.trim(),
      createdAt: now,
      updatedAt: now,
    };

    markLocalMutation();
    setStudents((prev) => [newStudent, ...prev]);
    setAccounts((prev) => [newAccount, ...prev]);

    apiClient
      .createStudent({
        ...studentData,
        id: newId,
        username: cleanUsername,
        temporaryPassword: tempPass,
      })
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر إضافة المخدوم على الخادم');
        void refreshFromServer();
      });

    if (isCloudReady() && auth.currentUser?.uid) {
      const uid = auth.currentUser.uid;
      syncDocToCloud(COLLECTIONS.STUDENTS, newStudent.id, toFirestoreStudent(newStudent, uid));
      syncDocToCloud(COLLECTIONS.ACCOUNTS, newAccount.id, toFirestoreAccount(newAccount, uid));
    }

    return newStudent;
  };

  const deleteStudent = (studentId: string) => {
    markLocalMutation();
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    setAccounts((prev) => prev.filter((a) => a.id !== studentId));

    apiClient
      .deleteStudent(studentId)
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر حذف المخدوم على الخادم');
        void refreshFromServer();
      });

    if (isCloudReady()) {
      removeDocFromCloud(COLLECTIONS.STUDENTS, studentId);
      removeDocFromCloud(COLLECTIONS.ACCOUNTS, studentId);
    }

    if (currentUserId === studentId) {
      logout();
    }
  };

  const resetAllStudentsPoints = (confirmationWord: string): { success: boolean; error?: string } => {
    if (!isHeadOrAssistant) {
      return { success: false, error: 'غير مصرح: تصفير النقاط متاح حصرياً لأمين ومساعد أمين الفصل' };
    }

    const trimmed = confirmationWord.trim();
    if (trimmed !== 'تصفير النقاط' && trimmed !== 'تأكيد' && trimmed !== 'تصفير') {
      return { success: false, error: 'الكلمة التأكيدية غير صحيحة. يرجى كتابة "تصفير النقاط" للمتابعة' };
    }

    const todayStr = getTodayLocalIsoDate();
    const operatorName = currentUser.name;

    markLocalMutation();
    setStudents((prev) =>
      prev.map((s) => {
        const resetLogEntry = {
          id: `rst-${Date.now()}-${s.id}`,
          date: todayStr,
          title: 'تصفير رسمي لكافة النقاط',
          points: 0,
          type: 'penalty' as const,
          reason: `تم تصفير النقاط رسمياً بواسطة ${operatorName} (إعادة ضبط سنوية/فصلية)`,
        };
        const updatedStd = {
          ...s,
          totalPoints: 0,
          pointsHistory: [resetLogEntry, ...s.pointsHistory],
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, auth.currentUser.uid));
        }
        return updatedStd;
      })
    );

    apiClient
      .resetAllPoints(trimmed)
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر تصفير النقاط على الخادم');
        void refreshFromServer();
      });

    return { success: true };
  };

  const updateStudent = async (
    updatedStudent: Student,
    newUsername?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isServant) {
      return { success: false, error: 'غير مصرح بتعديل بيانات المخدوم' };
    }
    if (!updatedStudent.name.trim()) {
      return { success: false, error: 'يرجى إدخال اسم المخدوم بالكامل' };
    }

    let nextUsername: string | undefined;
    if (typeof newUsername === 'string') {
      if (!isHeadOrAssistant) {
        return {
          success: false,
          error: 'غير مصرح: تعديل اسم المستخدم متاح لأمين ومساعد أمين الفصل فقط',
        };
      }
      const cleanUser = newUsername.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        return {
          success: false,
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        };
      }
      const conflict = accounts.some((a) => a.id !== updatedStudent.id && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        return { success: false, error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' };
      }
      nextUsername = cleanUser;
    }

    markLocalMutation();
    try {
      const res = await apiClient.updateStudent(updatedStudent, nextUsername);
      applyServerState(res.state, true);

      if (isCloudReady() && auth.currentUser?.uid) {
        const uid = auth.currentUser.uid;
        const freshStd = res.state.students.find((s) => s.id === updatedStudent.id) || updatedStudent;
        syncDocToCloud(COLLECTIONS.STUDENTS, freshStd.id, toFirestoreStudent(freshStd, uid));

        const freshAcc = res.state.accounts.find((a) => a.id === updatedStudent.id);
        if (freshAcc) {
          syncDocToCloud(COLLECTIONS.ACCOUNTS, freshAcc.id, toFirestoreAccount(freshAcc, uid));
        }
      }

      return { success: true };
    } catch (err: unknown) {
      void refreshFromServer();
      const message = err instanceof Error ? err.message : 'تعذر تحديث بيانات المخدوم';
      setCloudError(message);
      return { success: false, error: message };
    }
  };

  const addStudentPoints = (studentId: string, points: number, reason: string) => {
    markLocalMutation();
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        const newEntry = {
          id: `p-${Date.now()}`,
          date: getTodayLocalIsoDate(),
          title: reason,
          points,
          type: points < 0 ? ('penalty' as const) : ('bonus' as const),
        };
        const updatedStd = {
          ...s,
          totalPoints: Math.max(0, s.totalPoints + points),
          pointsHistory: [newEntry, ...s.pointsHistory],
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, auth.currentUser.uid));
        }
        return updatedStd;
      })
    );

    apiClient
      .addStudentPoints(studentId, points, reason)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const updateAttendance = async (
    date: string,
    recordMap: Record<string, 'present' | 'absent'>,
    sessionType: AttendanceSessionType = 'sunday_school'
  ): Promise<void> => {
    const normalizedSession = normalizeSessionType(sessionType);
    markLocalMutation();

    const updatedStudents: Student[] = [];
    setStudents((prev) =>
      prev.map((s) => {
        const status = recordMap[s.id];
        if (!status) return s;

        const filtered = s.recentAttendance.filter(
          (a) => !isSameAttendanceEntry(a, date, normalizedSession)
        );
        const updatedAttendance = [{ date, status, sessionType: normalizedSession }, ...filtered];
        const rate = calculateAttendanceRate(updatedAttendance);

        const updatedStd: Student = {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
        updatedStudents.push(updatedStd);
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, auth.currentUser.uid));
        }
        return updatedStd;
      })
    );

    if (updatedStudents.length === 0) return;

    try {
      let latestState: ServerProjectedState | null = null;
      const chunkSize = 5;
      for (let i = 0; i < updatedStudents.length; i += chunkSize) {
        const chunk = updatedStudents.slice(i, i + chunkSize);
        const responses = await Promise.all(chunk.map((std) => apiClient.updateStudent(std)));
        const last = responses[responses.length - 1];
        if (last?.state) latestState = last.state;
      }
      if (latestState) {
        applyServerState(latestState, true);
      }
    } catch {
      void refreshFromServer();
    }
  };

  const updateSingleStudentAttendance = async (
    studentId: string,
    date: string,
    status: 'present' | 'absent',
    sessionType: AttendanceSessionType = 'sunday_school'
  ): Promise<void> => {
    const normalizedSession = normalizeSessionType(sessionType);
    markLocalMutation();

    let updatedTarget: Student | null = null;
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        const filtered = s.recentAttendance.filter(
          (a) => !isSameAttendanceEntry(a, date, normalizedSession)
        );
        const updatedAttendance = [{ date, status, sessionType: normalizedSession }, ...filtered];
        const rate = calculateAttendanceRate(updatedAttendance);

        const updatedStd: Student = {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
        updatedTarget = updatedStd;
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, auth.currentUser.uid));
        }
        return updatedStd;
      })
    );

    if (!updatedTarget) return;
    try {
      const res = await apiClient.updateStudent(updatedTarget);
      applyServerState(res.state, true);
    } catch {
      void refreshFromServer();
    }
  };

  const removeSingleStudentAttendance = async (
    studentId: string,
    date: string,
    sessionType: AttendanceSessionType = 'sunday_school'
  ): Promise<void> => {
    const normalizedSession = normalizeSessionType(sessionType);
    markLocalMutation();

    let updatedTarget: Student | null = null;
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        const updatedAttendance = s.recentAttendance.filter(
          (a) => !isSameAttendanceEntry(a, date, normalizedSession)
        );
        const rate = calculateAttendanceRate(updatedAttendance);

        const updatedStd: Student = {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
        updatedTarget = updatedStd;
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, auth.currentUser.uid));
        }
        return updatedStd;
      })
    );

    if (!updatedTarget) return;
    try {
      const res = await apiClient.updateStudent(updatedTarget);
      applyServerState(res.state, true);
    } catch {
      void refreshFromServer();
    }
  };

  const importStudentsBatch = async (
    items: Array<{
      name: string;
      grade: GradeLevel;
      gender: Gender;
      className: string;
      birthDate: string;
      parentPhone: string;
      motherPhone?: string;
      address?: string;
      deaconOrChoir?: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
      healthNotes?: string;
      spiritualNotes?: string;
    }>
  ): Promise<{ successCount: number; failed: Array<{ name: string; error: string }> }> => {
    if (!isServant) {
      return {
        successCount: 0,
        failed: [{ name: 'الكل', error: 'غير مصرح بإضافة مخدومين' }],
      };
    }

    markLocalMutation();
    const usedUsernames = new Set(accounts.map((a) => a.username.toLowerCase()));
    const failed: Array<{ name: string; error: string }> = [];
    let successCount = 0;
    let latestState: ServerProjectedState | null = null;
    const baseTs = Date.now();

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const newId = `std-${baseTs}-${idx}`;
      const cleanPhoneDigits = item.parentPhone.replace(/\D/g, '');
      const baseUsername = `std.${cleanPhoneDigits.slice(-4) || `${1000 + idx}`}`;
      let cleanUsername = baseUsername;
      let suffix = idx + 1;
      while (usedUsernames.has(cleanUsername)) {
        cleanUsername = `${baseUsername}.${suffix}`;
        suffix += 1;
      }
      usedUsernames.add(cleanUsername);

      try {
        const res = await apiClient.createStudent({
          id: newId,
          name: item.name.trim(),
          grade: item.grade,
          gender: item.gender,
          className:
            item.className.trim() ||
            (item.grade === 'first_primary'
              ? 'فصل أولى - الملاك ميخائيل'
              : 'فصل ثانية - الملاك ميخائيل'),
          birthDate: item.birthDate || '',
          parentPhone: item.parentPhone || '01000000000',
          motherPhone: item.motherPhone || '',
          address: item.address || 'المعراج - المعادي',
          deaconOrChoir: item.deaconOrChoir || 'لا يوجد',
          servantInCharge: servants[0]?.name || 'خادم الأسرة',
          healthNotes: item.healthNotes || '',
          spiritualNotes: item.spiritualNotes || '',
          username: cleanUsername,
          temporaryPassword: 'Student@2026',
        });

        latestState = res.state;
        successCount += 1;

        if (isCloudReady() && auth.currentUser?.uid) {
          const uid = auth.currentUser.uid;
          const createdStd = res.state.students.find((s) => s.id === newId);
          const createdAcc = res.state.accounts.find((a) => a.id === newId);
          if (createdStd) {
            syncDocToCloud(COLLECTIONS.STUDENTS, createdStd.id, toFirestoreStudent(createdStd, uid));
          }
          if (createdAcc) {
            syncDocToCloud(COLLECTIONS.ACCOUNTS, createdAcc.id, toFirestoreAccount(createdAcc, uid));
          }
        }
      } catch (err: unknown) {
        failed.push({
          name: item.name,
          error: err instanceof Error ? err.message : 'تعذر تسجيل المخدوم',
        });
      }
    }

    if (latestState) {
      applyServerState(latestState, true);
    } else {
      await refreshFromServer();
    }

    return { successCount, failed };
  };

  const deleteStudentsBatch = async (
    targetGrade: GradeLevel,
    confirmationWord: string
  ): Promise<{ success: boolean; deletedCount: number; error?: string }> => {
    if (!isHeadOrAssistant) {
      return {
        success: false,
        deletedCount: 0,
        error: 'غير مصرح: حذف دفعة كاملة متاح لأمين ومساعد أمين الفصل فقط',
      };
    }

    const trimmed = confirmationWord.trim();
    if (trimmed !== 'حذف الدفعة' && trimmed !== 'تأكيد') {
      return {
        success: false,
        deletedCount: 0,
        error: 'يرجى كتابة عبارة التأكيد "حذف الدفعة" بشكل صحيح',
      };
    }

    const targets = latestDataRef.current.students.filter((s) => s.grade === targetGrade);
    if (targets.length === 0) {
      return {
        success: false,
        deletedCount: 0,
        error: 'لا يوجد مخدومون في هذه الدفعة حالياً',
      };
    }

    markLocalMutation();
    let deletedCount = 0;
    let latestState: ServerProjectedState | null = null;

    try {
      const chunkSize = 5;
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        const responses = await Promise.all(chunk.map((std) => apiClient.deleteStudent(std.id)));
        deletedCount += chunk.length;
        const last = responses[responses.length - 1];
        if (last?.state) latestState = last.state;

        if (isCloudReady()) {
          chunk.forEach((std) => {
            removeDocFromCloud(COLLECTIONS.STUDENTS, std.id);
            removeDocFromCloud(COLLECTIONS.ACCOUNTS, std.id);
          });
        }
      }

      if (latestState) {
        applyServerState(latestState, true);
      } else {
        await refreshFromServer();
      }
      return { success: true, deletedCount };
    } catch (err: unknown) {
      await refreshFromServer();
      return {
        success: false,
        deletedCount,
        error: err instanceof Error ? err.message : 'حدث خطأ أثناء حذف الدفعة',
      };
    }
  };

  const promoteStudentsBatch = async (
    fromGrade: GradeLevel,
    toGrade: GradeLevel
  ): Promise<{ success: boolean; promotedCount: number; error?: string }> => {
    if (!isHeadOrAssistant) {
      return {
        success: false,
        promotedCount: 0,
        error: 'غير مصرح: ترقية الدفعة متاح لأمين ومساعد أمين الفصل فقط',
      };
    }
    if (fromGrade === toGrade) {
      return {
        success: false,
        promotedCount: 0,
        error: 'يرجى اختيار مرحلة مختلفة للترقية إليها',
      };
    }

    const targets = latestDataRef.current.students.filter((s) => s.grade === fromGrade);
    if (targets.length === 0) {
      return {
        success: false,
        promotedCount: 0,
        error: 'لا يوجد مخدومون في المرحلة المختارة لترقيتهم',
      };
    }

    markLocalMutation();
    const targetAcademicYear: Student['academicYear'] =
      toGrade === 'second_primary'
        ? 'السنة الثانية (ثانية ابتدائي)'
        : 'السنة الأولى (أولى ابتدائي)';

    const mapClassName = (prevClass: string): string => {
      if (toGrade === 'second_primary') {
        const replaced = prevClass
          .replace(/الأولى|الاولى|أولى|اولى/g, 'ثانية')
          .trim();
        return replaced !== prevClass && replaced
          ? replaced
          : 'فصل ثانية - الملاك ميخائيل';
      }
      const replaced = prevClass
        .replace(/الثانية|التانية|ثانية|تانية/g, 'أولى')
        .trim();
      return replaced !== prevClass && replaced
        ? replaced
        : 'فصل أولى - الملاك ميخائيل';
    };

    let promotedCount = 0;
    let latestState: ServerProjectedState | null = null;

    try {
      const updatedList: Student[] = targets.map((std) => ({
        ...std,
        grade: toGrade,
        academicYear: targetAcademicYear,
        className: mapClassName(std.className),
      }));

      const chunkSize = 5;
      for (let i = 0; i < updatedList.length; i += chunkSize) {
        const chunk = updatedList.slice(i, i + chunkSize);
        const responses = await Promise.all(chunk.map((std) => apiClient.updateStudent(std)));
        promotedCount += chunk.length;
        const last = responses[responses.length - 1];
        if (last?.state) latestState = last.state;

        if (isCloudReady() && auth.currentUser?.uid) {
          const uid = auth.currentUser.uid;
          chunk.forEach((std) => {
            syncDocToCloud(COLLECTIONS.STUDENTS, std.id, toFirestoreStudent(std, uid));
          });
        }
      }

      if (latestState) {
        applyServerState(latestState, true);
      } else {
        await refreshFromServer();
      }

      return { success: true, promotedCount };
    } catch (err: unknown) {
      await refreshFromServer();
      return {
        success: false,
        promotedCount,
        error: err instanceof Error ? err.message : 'تعذر ترقية بيانات الدفعة',
      };
    }
  };

  const submitChangeRequest = (data: {
    fieldToChange: string;
    oldValue: string;
    requestedValue: string;
    description: string;
  }) => {
    if (!isStudent) return;
    const student = currentUser as Student;
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const reqId = `req-${Date.now()}`;
    const newReq: DataChangeRequest = {
      id: reqId,
      studentId: student.id,
      studentName: student.name,
      fieldToChange: data.fieldToChange,
      oldValue: data.oldValue,
      requestedValue: data.requestedValue,
      description: data.description,
      requestedAt: formattedDate,
      status: 'pending',
    };

    markLocalMutation();
    setChangeRequests((prev) => [newReq, ...prev]);

    apiClient
      .createChangeRequest({ ...data, id: reqId })
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady() && auth.currentUser?.uid) {
      syncDocToCloud(COLLECTIONS.CHANGE_REQUESTS, newReq.id, toFirestoreChangeRequest(newReq, auth.currentUser.uid));
    }
  };

  // ==================== SERVANT ACTIONS ====================
  const addServant = (servantData: {
    name: string;
    role: UserRole;
    title: string;
    assignedGrade: 'first_primary' | 'second_primary' | 'both';
    phone: string;
    email?: string;
    avatarUrl?: string;
    jobOrCollege: string;
    confessionFather: string;
    address: string;
    username?: string;
    temporaryPassword?: string;
  }): Servant => {
    const newId = `srv-${Date.now()}`;
    const avatarValue = servantData.avatarUrl?.trim() || '';

    const newServant: Servant = {
      id: newId,
      name: servantData.name.trim(),
      role: servantData.role,
      title:
        servantData.title.trim() ||
        (servantData.role === 'head_servant'
          ? 'أمين الفصل'
          : servantData.role === 'assistant_head'
          ? 'مساعد أمين الفصل'
          : 'خادم بالأسرة'),
      assignedGrade: servantData.assignedGrade,
      phone: servantData.phone.trim(),
      email: servantData.email?.trim() || '',
      avatarUrl: avatarValue,
      jobOrCollege: servantData.jobOrCollege.trim(),
      confessionFather: servantData.confessionFather.trim(),
      address: servantData.address.trim(),
    };

    const now = new Date().toISOString();
    const baseUsername =
      servantData.username?.trim().toLowerCase() ||
      `srv.${servantData.phone.slice(-4) || Math.floor(1000 + Math.random() * 9000)}`;
    const cleanUsername = accounts.some((a) => a.username.toLowerCase() === baseUsername)
      ? `${baseUsername}.${String(Date.now()).slice(-4)}`
      : baseUsername;
    const tempPass = servantData.temporaryPassword?.trim() || 'Servant@2026';

    const newAccount: UserAccount = {
      id: newId,
      userType: 'servant',
      name: servantData.name.trim(),
      role: servantData.role,
      username: cleanUsername,
      password: '••••••••',
      passwordHash: hashPasswordSync(tempPass, newId),
      isTemporaryPassword: true,
      temporaryPasswordString: tempPass,
      mustChangePassword: true,
      registeredPhone: servantData.phone.trim(),
      createdAt: now,
      updatedAt: now,
    };

    markLocalMutation();
    setServants((prev) => [...prev, newServant]);
    setAccounts((prev) => [newAccount, ...prev]);

    apiClient
      .createServant({
        ...servantData,
        id: newId,
        username: cleanUsername,
        temporaryPassword: tempPass,
      })
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر إضافة الخادم على الخادم');
        void refreshFromServer();
      });

    if (isCloudReady() && auth.currentUser?.uid) {
      const uid = auth.currentUser.uid;
      syncDocToCloud(COLLECTIONS.SERVANTS, newServant.id, toFirestoreServant(newServant, uid));
      syncDocToCloud(COLLECTIONS.ACCOUNTS, newAccount.id, toFirestoreAccount(newAccount, uid));
    }

    return newServant;
  };

  const deleteServant = (servantId: string): { success: boolean; error?: string } => {
    if (!isHeadOrAssistant) {
      return { success: false, error: 'غير مصرح: حذف الخدام متاح حصرياً لأمين ومساعد أمين الفصل' };
    }
    if (currentUserId === servantId || currentAccountId === servantId) {
      return { success: false, error: 'لا يمكن حذف حساب الخادم الذي تستخدمه حالياً في الجلسة النشطة' };
    }

    const target = servants.find((s) => s.id === servantId);
    if (!target) {
      return { success: false, error: 'الخادم غير موجود بالسجلات' };
    }
    if (target.role === 'head_servant') {
      const remainingHeads = servants.filter((s) => s.role === 'head_servant');
      if (remainingHeads.length <= 1) {
        return { success: false, error: 'لا يمكن حذف أمين الفصل الأساسي الوحيد' };
      }
    }

    markLocalMutation();
    setServants((prev) => prev.filter((s) => s.id !== servantId));
    setAccounts((prev) => prev.filter((a) => a.id !== servantId));

    apiClient
      .deleteServant(servantId)
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر حذف الخادم على الخادم');
        void refreshFromServer();
      });

    if (isCloudReady()) {
      removeDocFromCloud(COLLECTIONS.SERVANTS, servantId);
      removeDocFromCloud(COLLECTIONS.ACCOUNTS, servantId);
    }
    return { success: true };
  };

  const updateServant = async (
    updatedServant: Servant,
    newUsername?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isHeadOrAssistant) {
      return { success: false, error: 'غير مصرح: تعديل بيانات الخدام متاح لأمين ومساعد أمين الفصل فقط' };
    }
    if (!updatedServant.name.trim()) {
      return { success: false, error: 'يرجى إدخال اسم الخادم بالكامل' };
    }

    const existingServant = servants.find((s) => s.id === updatedServant.id);
    if (!existingServant) {
      return { success: false, error: 'الخادم غير موجود بالسجلات' };
    }

    if (currentRole !== 'head_servant') {
      if (existingServant.role === 'head_servant') {
        return {
          success: false,
          error: 'غير مصرح: تعديل بيانات أو حساب أمين الفصل متاح لأمين الفصل فقط',
        };
      }
      if (updatedServant.role === 'head_servant') {
        return {
          success: false,
          error: 'غير مصرح: ترقية حساب لرتبة أمين الفصل متاحة لأمين الفصل فقط',
        };
      }
    }

    if (existingServant.role === 'head_servant' && updatedServant.role !== 'head_servant') {
      const otherHeads = servants.filter((s) => s.id !== updatedServant.id && s.role === 'head_servant');
      if (otherHeads.length === 0) {
        return {
          success: false,
          error: 'لا يمكن تغيير رتبة أمين الفصل الوحيد قبل تعيين أمين فصل آخر بديلاً له',
        };
      }
    }

    let nextUsername: string | undefined;
    if (typeof newUsername === 'string') {
      const cleanUser = newUsername.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        return {
          success: false,
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        };
      }
      const conflict = accounts.some((a) => a.id !== updatedServant.id && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        return { success: false, error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' };
      }
      nextUsername = cleanUser;
    }

    markLocalMutation();
    try {
      const res = await apiClient.updateServant(updatedServant, nextUsername);
      applyServerState(res.state, true);

      if (isCloudReady() && auth.currentUser?.uid) {
        const uid = auth.currentUser.uid;
        const freshServant = res.state.servants.find((s) => s.id === updatedServant.id) || updatedServant;
        syncDocToCloud(COLLECTIONS.SERVANTS, freshServant.id, toFirestoreServant(freshServant, uid));

        const freshAccount = res.state.accounts.find((a) => a.id === updatedServant.id);
        if (freshAccount) {
          syncDocToCloud(COLLECTIONS.ACCOUNTS, freshAccount.id, toFirestoreAccount(freshAccount, uid));
        }

        if (existingServant.name !== freshServant.name) {
          res.state.students
            .filter((std) => std.servantInCharge === freshServant.name)
            .forEach((std) => {
              syncDocToCloud(COLLECTIONS.STUDENTS, std.id, toFirestoreStudent(std, uid));
            });
        }
      }

      return { success: true };
    } catch (err: unknown) {
      void refreshFromServer();
      const message = err instanceof Error ? err.message : 'تعذر حفظ تعديلات بيانات الخادم';
      setCloudError(message);
      return { success: false, error: message };
    }
  };

  const updateServantProfile = async (
    updatedData: Partial<Servant> & { username?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isServant) {
      return { success: false, error: 'غير مصرح بتعديل بيانات الخادم' };
    }

    const currentServant = currentUser as Servant;
    let nextUsername: string | undefined;

    if (typeof updatedData.username === 'string') {
      if (currentRole !== 'head_servant') {
        return {
          success: false,
          error: 'غير مصرح: تعديل اسم المستخدم من البيانات الشخصية متاح لأمين الفصل فقط',
        };
      }
      const cleanUser = updatedData.username.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        return {
          success: false,
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        };
      }
      const conflict = accounts.some((a) => a.id !== currentServant.id && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        return { success: false, error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' };
      }
      nextUsername = cleanUser;
    }

    const { username: _ignoredUsername, ...servantFields } = updatedData;
    const updated: Servant = { ...currentServant, ...servantFields };
    const previousLogIds = new Set(servantLogs.map((l) => l.id));

    markLocalMutation();
    try {
      const res = await apiClient.updateMyServantProfile({
        ...servantFields,
        ...(nextUsername !== undefined ? { username: nextUsername } : {}),
      });
      applyServerState(res.state, true);

      if (isCloudReady() && auth.currentUser?.uid) {
        const uid = auth.currentUser.uid;
        const freshServant = res.state.servants.find((s) => s.id === currentServant.id) || updated;
        syncDocToCloud(COLLECTIONS.SERVANTS, freshServant.id, toFirestoreServant(freshServant, uid));

        const freshAccount = res.state.accounts.find((a) => a.id === currentServant.id);
        if (freshAccount) {
          syncDocToCloud(COLLECTIONS.ACCOUNTS, freshAccount.id, toFirestoreAccount(freshAccount, uid));
        }

        if (currentServant.name !== freshServant.name) {
          res.state.students
            .filter((std) => std.servantInCharge === freshServant.name)
            .forEach((std) => {
              syncDocToCloud(COLLECTIONS.STUDENTS, std.id, toFirestoreStudent(std, uid));
            });
        }

        res.state.servantLogs
          .filter((l) => !previousLogIds.has(l.id))
          .forEach((l) => syncDocToCloud(COLLECTIONS.SERVANT_LOGS, l.id, toFirestoreServantLog(l, uid)));
      }

      return { success: true };
    } catch (err: unknown) {
      void refreshFromServer();
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر حفظ التعديلات، يرجى المحاولة مرة أخرى',
      };
    }
  };

  // ==================== ADMIN & SCHEDULE ACTIONS ====================
  const reviewChangeRequest = (
    requestId: string,
    status: 'approved' | 'rejected',
    reviewNotes?: string
  ) => {
    if (!isHeadOrAssistant) return;
    const reviewerName = currentUser.name;
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    markLocalMutation();
    setChangeRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status,
              reviewedBy: reviewerName,
              reviewedAt: timeStr,
              reviewNotes: reviewNotes || (status === 'approved' ? 'تمت الموافقة وتحديث البيانات' : 'تم الرفض'),
            }
          : req
      )
    );

    apiClient
      .reviewChangeRequest(requestId, status, reviewNotes)
      .then((res) => {
        applyServerState(res.state);
        if (isCloudReady() && auth.currentUser?.uid) {
          const uid = auth.currentUser.uid;
          const updatedReq = res.state.changeRequests.find((r) => r.id === requestId);
          if (updatedReq) {
            syncDocToCloud(COLLECTIONS.CHANGE_REQUESTS, updatedReq.id, toFirestoreChangeRequest(updatedReq, uid));
            const updatedStd = res.state.students.find((s) => s.id === updatedReq.studentId);
            if (updatedStd) {
              syncDocToCloud(COLLECTIONS.STUDENTS, updatedStd.id, toFirestoreStudent(updatedStd, uid));
            }
            const updatedAcc = res.state.accounts.find((a) => a.id === updatedReq.studentId);
            if (updatedAcc) {
              syncDocToCloud(COLLECTIONS.ACCOUNTS, updatedAcc.id, toFirestoreAccount(updatedAcc, uid));
            }
          }
        }
      })
      .catch(() => void refreshFromServer());
  };

  const markServantLogAsRead = (logId: string) => {
    markLocalMutation();
    setServantLogs((prev) =>
      prev.map((l) => {
        if (l.id !== logId) return l;
        const nextLog = { ...l, isReadByHead: true };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.SERVANT_LOGS, nextLog.id, toFirestoreServantLog(nextLog, auth.currentUser.uid));
        }
        return nextLog;
      })
    );

    apiClient
      .markServantLogRead(logId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const deleteServantLog = (logId: string) => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    setServantLogs((prev) => prev.filter((l) => l.id !== logId));

    apiClient
      .deleteServantLog(logId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady()) {
      removeDocFromCloud(COLLECTIONS.SERVANT_LOGS, logId);
    }
  };

  const clearAllServantLogs = () => {
    if (!isHeadOrAssistant) return;
    const idsToDelete = servantLogs.map((l) => l.id);
    markLocalMutation();
    setServantLogs([]);

    apiClient
      .clearAllServantLogs()
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady()) {
      idsToDelete.forEach((id) => removeDocFromCloud(COLLECTIONS.SERVANT_LOGS, id));
    }
  };

  const deleteChangeRequest = (requestId: string) => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    setChangeRequests((prev) => prev.filter((r) => r.id !== requestId));

    apiClient
      .deleteChangeRequest(requestId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady()) {
      removeDocFromCloud(COLLECTIONS.CHANGE_REQUESTS, requestId);
    }
  };

  const clearReviewedChangeRequests = () => {
    if (!isHeadOrAssistant) return;
    const idsToDelete = changeRequests.filter((r) => r.status !== 'pending').map((r) => r.id);
    markLocalMutation();
    setChangeRequests((prev) => prev.filter((r) => r.status === 'pending'));

    apiClient
      .clearReviewedChangeRequests()
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady()) {
      idsToDelete.forEach((id) => removeDocFromCloud(COLLECTIONS.CHANGE_REQUESTS, id));
    }
  };

  const addAnnouncement = (data: {
    title: string;
    content: string;
    targetAudience: 'all' | 'students_only' | 'servants_only';
    isImportant?: boolean;
    tag?: string;
  }) => {
    if (!isHeadOrAssistant) return;
    const annId = `ann-${Date.now()}`;
    const newAnn: Announcement = {
      id: annId,
      title: data.title,
      content: data.content,
      date: getTodayLocalIsoDate(),
      authorName: currentUser.name,
      authorRole: (currentUser as Servant).title || 'خادم',
      targetAudience: data.targetAudience,
      isImportant: !!data.isImportant,
      tag: data.tag || 'إعلان عام',
    };

    markLocalMutation();
    setAnnouncements((prev) => [newAnn, ...prev]);

    apiClient
      .createAnnouncement({ ...data, id: annId })
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady() && auth.currentUser?.uid) {
      syncDocToCloud(COLLECTIONS.ANNOUNCEMENTS, newAnn.id, toFirestoreAnnouncement(newAnn, auth.currentUser.uid));
    }
  };

  const deleteAnnouncement = (id: string) => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));

    apiClient
      .deleteAnnouncement(id)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());

    if (isCloudReady()) {
      removeDocFromCloud(COLLECTIONS.ANNOUNCEMENTS, id);
    }
  };

  const updateWeeklySchedule = (
    scheduleId: string,
    weekId: string,
    updatedWeek: Partial<WeeklyScheduleItem>
  ) => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    setSchedules((prev) => {
      const next = prev.map((sch) => {
        if (sch.id !== scheduleId) return sch;
        const updatedSch: MonthlySchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: currentUser.name,
          weeks: sch.weeks.map((w) => (w.id === weekId ? { ...w, ...updatedWeek } : w)),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.SCHEDULES, updatedSch.id, toFirestoreSchedule(updatedSch, auth.currentUser.uid));
        }
        return updatedSch;
      });
      return pruneExpiredMonthlySchedules(next).schedules;
    });

    apiClient
      .updateScheduleWeek(scheduleId, weekId, updatedWeek)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const addWeeklyScheduleItem = (scheduleId: string, week: Omit<WeeklyScheduleItem, 'id'>) => {
    if (!isHeadOrAssistant) return;
    const targetId = scheduleId || 'sch-current';
    const resolvedIso = week.isoDate || parseArabicDateToIso(week.date) || getTodayLocalIsoDate();
    const weekId = `w-${Date.now()}`;
    const newItem: WeeklyScheduleItem = {
      ...week,
      id: weekId,
      isoDate: resolvedIso,
      date: week.date || formatArabicDateLabel(resolvedIso),
    };

    markLocalMutation();
    setSchedules((prev) => {
      const exists = prev.some((sch) => sch.id === targetId);
      const next = exists
        ? prev.map((sch) => {
            if (sch.id !== targetId) return sch;
            const nextWeekNum =
              sch.weeks.length > 0 ? Math.max(...sch.weeks.map((w) => w.weekNumber)) + 1 : 1;
            const updatedSch: MonthlySchedule = {
              ...sch,
              monthName: sch.weeks.length === 0 ? formatArabicMonthLabel(resolvedIso) : sch.monthName,
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: currentUser.name,
              weeks: [...sch.weeks, { ...newItem, weekNumber: week.weekNumber || nextWeekNum }],
            };
            if (isCloudReady() && auth.currentUser?.uid) {
              syncDocToCloud(
                COLLECTIONS.SCHEDULES,
                updatedSch.id,
                toFirestoreSchedule(updatedSch, auth.currentUser.uid)
              );
            }
            return updatedSch;
          })
        : (() => {
            const createdSch: MonthlySchedule = {
              id: targetId,
              monthName: formatArabicMonthLabel(resolvedIso),
              targetGrade: 'both',
              weeks: [{ ...newItem, weekNumber: week.weekNumber || 1 }],
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: currentUser.name,
            };
            if (isCloudReady() && auth.currentUser?.uid) {
              syncDocToCloud(
                COLLECTIONS.SCHEDULES,
                createdSch.id,
                toFirestoreSchedule(createdSch, auth.currentUser.uid)
              );
            }
            return [...prev, createdSch];
          })();
      return pruneExpiredMonthlySchedules(next).schedules;
    });

    apiClient
      .addScheduleWeek(targetId, newItem)
      .then((res) => applyServerState(res.state))
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر حفظ الأسبوع الجديد في الجدول.');
        void refreshFromServer();
      });
  };

  const deleteWeeklyScheduleItem = (scheduleId: string, weekId: string) => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    setSchedules((prev) =>
      prev.map((sch) => {
        if (sch.id !== scheduleId) return sch;
        const updatedSch: MonthlySchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: currentUser.name,
          weeks: sch.weeks.filter((w) => w.id !== weekId),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(COLLECTIONS.SCHEDULES, updatedSch.id, toFirestoreSchedule(updatedSch, auth.currentUser.uid));
        }
        return updatedSch;
      })
    );

    apiClient
      .deleteScheduleWeek(scheduleId, weekId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  // Birthday logic
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  const todayBirthdays = students.filter((student) => {
    if (!student.birthDate) return false;
    const parts = student.birthDate.split('-');
    if (parts.length < 3) return false;
    return parseInt(parts[1], 10) === currentMonth && parseInt(parts[2], 10) === currentDay;
  });

  const monthBirthdays = students.filter((student) => {
    if (!student.birthDate) return false;
    const parts = student.birthDate.split('-');
    if (parts.length < 2) return false;
    return parseInt(parts[1], 10) === currentMonth;
  });

  const getBirthdaysForMonth = (monthIndex: number) => {
    const targetM = monthIndex + 1;
    return students.filter((student) => {
      if (!student.birthDate) return false;
      const parts = student.birthDate.split('-');
      if (parts.length < 2) return false;
      return parseInt(parts[1], 10) === targetM;
    });
  };

  // Fixed Visitation schedule actions
  const ensureFixedVisitationList = (
    prev: MonthlyVisitationSchedule[],
    scheduleId: string,
    weekId: string
  ): { list: MonthlyVisitationSchedule[]; targetScheduleId: string; targetWeekId: string } => {
    const targetScheduleId = scheduleId || 'vis-permanent';
    const targetWeekId = weekId || 'vw-permanent';
    const existingSch = prev.find((sch) => sch.id === targetScheduleId);
    if (existingSch && existingSch.weeks.some((w) => w.id === targetWeekId)) {
      return { list: prev, targetScheduleId, targetWeekId };
    }

    const defaultWeek: WeeklyVisitationItem = {
      id: targetWeekId,
      weekNumber: 1,
      isoDate: '',
      date: 'جدول الافتقاد الثابت',
      notes: 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
      assignments: servants.map((s) => ({
        servantId: s.id,
        servantName: s.name,
        studentIds: [] as string[],
      })),
      records: {},
    };

    if (!existingSch) {
      return {
        list: [
          ...prev,
          {
            id: targetScheduleId,
            monthName: 'جدول الافتقاد الثابت',
            weeks: [defaultWeek],
            updatedAt: getTodayLocalIsoDate(),
            updatedBy: currentUser.name,
          },
        ],
        targetScheduleId,
        targetWeekId,
      };
    }

    return {
      list: prev.map((sch) =>
        sch.id === targetScheduleId
          ? {
              ...sch,
              monthName: sch.monthName || 'جدول الافتقاد الثابت',
              weeks: [...sch.weeks, defaultWeek],
            }
          : sch
      ),
      targetScheduleId,
      targetWeekId,
    };
  };

  const updateVisitationRecord = (
    scheduleId: string,
    weekId: string,
    studentId: string,
    status: VisitationStatus,
    notes?: string
  ) => {
    const currentServantId = isServant ? currentUser.id : 'srv-1';
    const targetSchId = scheduleId || 'vis-permanent';
    const targetWkId = weekId || 'vw-permanent';
    markLocalMutation();
    setVisitationSchedules((prev) => {
      const { list } = ensureFixedVisitationList(prev, targetSchId, targetWkId);
      return list.map((sch) => {
        if (sch.id !== targetSchId) return sch;
        const updatedSch: MonthlyVisitationSchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: currentUser.name,
          weeks: sch.weeks.map((w) => {
            if (w.id !== targetWkId) return w;
            const existing = w.records[studentId] || { studentId, servantId: currentServantId, status: 'pending' };
            return {
              ...w,
              records: {
                ...w.records,
                [studentId]: {
                  ...existing,
                  status,
                  notes: notes !== undefined ? notes : existing.notes,
                  updatedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
                },
              },
            };
          }),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(
            COLLECTIONS.VISITATION_SCHEDULES,
            updatedSch.id,
            toFirestoreVisitationSchedule(updatedSch, auth.currentUser.uid)
          );
        }
        return updatedSch;
      });
    });

    apiClient
      .updateVisitationRecord(targetSchId, targetWkId, studentId, status, notes)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const updateServantAssignments = (
    scheduleId: string,
    weekId: string,
    assignments: ServantVisitationAssignment[]
  ) => {
    if (!isHeadOrAssistant) return;
    const targetSchId = scheduleId || 'vis-permanent';
    const targetWkId = weekId || 'vw-permanent';
    markLocalMutation();
    setVisitationSchedules((prev) => {
      const { list } = ensureFixedVisitationList(prev, targetSchId, targetWkId);
      return list.map((sch) => {
        if (sch.id !== targetSchId) return sch;
        const updatedSch: MonthlyVisitationSchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: currentUser.name,
          weeks: sch.weeks.map((w) => (w.id === targetWkId ? { ...w, assignments } : w)),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(
            COLLECTIONS.VISITATION_SCHEDULES,
            updatedSch.id,
            toFirestoreVisitationSchedule(updatedSch, auth.currentUser.uid)
          );
        }
        return updatedSch;
      });
    });

    apiClient
      .updateVisitationAssignments(targetSchId, targetWkId, assignments)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const autoDistributeStudents = (scheduleId: string, weekId: string) => {
    if (!isHeadOrAssistant) return;
    const servantCount = servants.length;
    if (servantCount === 0) return;

    const targetSchId = scheduleId || 'vis-permanent';
    const targetWkId = weekId || 'vw-permanent';

    const newAssignments: ServantVisitationAssignment[] = servants.map((s) => ({
      servantId: s.id,
      servantName: s.name,
      studentIds: [],
    }));
    students.forEach((student, idx) => {
      newAssignments[idx % servantCount].studentIds.push(student.id);
    });

    markLocalMutation();
    setVisitationSchedules((prev) => {
      const { list } = ensureFixedVisitationList(prev, targetSchId, targetWkId);
      return list.map((sch) => {
        if (sch.id !== targetSchId) return sch;
        const updatedSch: MonthlyVisitationSchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: `${currentUser.name} (توزيع تلقائي)`,
          weeks: sch.weeks.map((w) => {
            if (w.id !== targetWkId) return w;
            const newRecords: typeof w.records = {};
            newAssignments.forEach((asg) => {
              asg.studentIds.forEach((stId) => {
                const prevRec = w.records[stId];
                newRecords[stId] = prevRec
                  ? { ...prevRec, servantId: asg.servantId }
                  : { studentId: stId, servantId: asg.servantId, status: 'pending' };
              });
            });
            return { ...w, assignments: newAssignments, records: newRecords };
          }),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(
            COLLECTIONS.VISITATION_SCHEDULES,
            updatedSch.id,
            toFirestoreVisitationSchedule(updatedSch, auth.currentUser.uid)
          );
        }
        return updatedSch;
      });
    });

    apiClient
      .autoDistributeVisitation(targetSchId, targetWkId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const resetVisitationStatuses = (scheduleId: string, weekId: string) => {
    if (!isHeadOrAssistant) return;
    const targetSchId = scheduleId || 'vis-permanent';
    const targetWkId = weekId || 'vw-permanent';

    markLocalMutation();
    setVisitationSchedules((prev) => {
      const { list } = ensureFixedVisitationList(prev, targetSchId, targetWkId);
      return list.map((sch) => {
        if (sch.id !== targetSchId) return sch;
        const updatedSch: MonthlyVisitationSchedule = {
          ...sch,
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: `${currentUser.name} (تصفير الحالات)`,
          weeks: sch.weeks.map((w) => {
            if (w.id !== targetWkId) return w;
            const resetRecords: typeof w.records = {};
            w.assignments.forEach((asg) => {
              asg.studentIds.forEach((stId) => {
                resetRecords[stId] = {
                  studentId: stId,
                  servantId: asg.servantId,
                  status: 'pending',
                };
              });
            });
            return { ...w, records: resetRecords };
          }),
        };
        if (isCloudReady() && auth.currentUser?.uid) {
          syncDocToCloud(
            COLLECTIONS.VISITATION_SCHEDULES,
            updatedSch.id,
            toFirestoreVisitationSchedule(updatedSch, auth.currentUser.uid)
          );
        }
        return updatedSch;
      });
    });

    apiClient
      .resetVisitationStatuses(targetSchId, targetWkId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const addWeeklyVisitationItem = (scheduleId: string, isoDateOrLabel: string, notes?: string) => {
    if (!isHeadOrAssistant) return;
    const targetId = scheduleId || 'vis-permanent';
    const isIso = /^\d{4}-\d{2}-\d{2}$/.test(isoDateOrLabel.trim());
    const resolvedIso = isIso
      ? isoDateOrLabel.trim()
      : parseArabicDateToIso(isoDateOrLabel) || getTodayLocalIsoDate();
    const resolvedDateLabel = isIso ? formatArabicDateLabel(resolvedIso) : isoDateOrLabel.trim() || 'جدول الافتقاد الثابت';
    const weekId = `vw-${Date.now()}`;

    markLocalMutation();
    setVisitationSchedules((prev) => {
      const exists = prev.some((sch) => sch.id === targetId);
      const next = exists
        ? prev.map((sch) => {
            if (sch.id !== targetId) return sch;
            const weekNum = sch.weeks.length > 0 ? Math.max(...sch.weeks.map((w) => w.weekNumber)) + 1 : 1;
            const updatedSch: MonthlyVisitationSchedule = {
              ...sch,
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: currentUser.name,
              weeks: [
                ...sch.weeks,
                {
                  id: weekId,
                  weekNumber: weekNum,
                  isoDate: resolvedIso,
                  date: resolvedDateLabel,
                  notes: notes || 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
                  assignments: servants.map((s) => ({
                    servantId: s.id,
                    servantName: s.name,
                    studentIds: [],
                  })),
                  records: {},
                },
              ],
            };
            if (isCloudReady() && auth.currentUser?.uid) {
              syncDocToCloud(
                COLLECTIONS.VISITATION_SCHEDULES,
                updatedSch.id,
                toFirestoreVisitationSchedule(updatedSch, auth.currentUser.uid)
              );
            }
            return updatedSch;
          })
        : (() => {
            const createdSch: MonthlyVisitationSchedule = {
              id: targetId,
              monthName: 'جدول الافتقاد الثابت',
              weeks: [
                {
                  id: weekId,
                  weekNumber: 1,
                  isoDate: resolvedIso,
                  date: resolvedDateLabel,
                  notes: notes || 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
                  assignments: servants.map((s) => ({
                    servantId: s.id,
                    servantName: s.name,
                    studentIds: [],
                  })),
                  records: {},
                },
              ],
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: currentUser.name,
            };
            if (isCloudReady() && auth.currentUser?.uid) {
              syncDocToCloud(
                COLLECTIONS.VISITATION_SCHEDULES,
                createdSch.id,
                toFirestoreVisitationSchedule(createdSch, auth.currentUser.uid)
              );
            }
            return [...prev, createdSch];
          })();
      return next;
    });

    apiClient
      .addVisitationWeek(targetId, isoDateOrLabel, notes, weekId)
      .then((res) => applyServerState(res.state))
      .catch(() => void refreshFromServer());
  };

  const resetToDefaultData = () => {
    if (!isHeadOrAssistant) return;
    markLocalMutation();
    apiClient
      .resetDefault()
      .then(async (res) => {
        if (res.state && isCloudReady() && isBootstrappedAdminUser()) {
          await replaceCloudDatabase({
            students: res.state.students,
            servants: res.state.servants,
            accounts: res.state.accounts,
            schedules: res.state.schedules,
            visitationSchedules: res.state.visitationSchedules,
            announcements: res.state.announcements,
            changeRequests: res.state.changeRequests,
            servantLogs: res.state.servantLogs,
          });
        }
        logout();
      })
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'تعذر تصفير البيانات الافتراضية');
      });
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole,
        isHeadOrAssistant,
        isServant,
        isStudent,
        activeTab,
        setActiveTab,
        isAuthenticated,
        isAuthChecking,
        accounts,
        currentAccount,
        login,
        bootstrapAdmin,
        logout,
        changePassword,
        resetPasswordWithPhone,
        firebaseUser,
        isCloudConnected: Boolean(firebaseUser && firebaseUser.emailVerified),
        isCloudSyncing,
        cloudError,
        clearCloudError,
        connectCloudWithGoogle,
        disconnectCloud,
        updateUserUsername,
        generateTemporaryPassword,
        addNewUserAccount,
        isAccountsModalOpen,
        setIsAccountsModalOpen,
        students,
        servants,
        announcements,
        changeRequests,
        servantLogs,
        schedules,
        visitationSchedules,
        addStudent,
        deleteStudent,
        resetAllStudentsPoints,
        updateStudent,
        addStudentPoints,
        updateAttendance,
        updateSingleStudentAttendance,
        removeSingleStudentAttendance,
        importStudentsBatch,
        deleteStudentsBatch,
        promoteStudentsBatch,
        submitChangeRequest,
        addServant,
        deleteServant,
        updateServant,
        updateServantProfile,
        addAnnouncement,
        deleteAnnouncement,
        reviewChangeRequest,
        deleteChangeRequest,
        clearReviewedChangeRequests,
        markServantLogAsRead,
        deleteServantLog,
        clearAllServantLogs,
        updateWeeklySchedule,
        addWeeklyScheduleItem,
        deleteWeeklyScheduleItem,
        updateVisitationRecord,
        updateServantAssignments,
        autoDistributeStudents,
        resetVisitationStatuses,
        addWeeklyVisitationItem,
        todayBirthdays,
        monthBirthdays,
        getBirthdaysForMonth,
        isBirthdayModalOpen,
        setIsBirthdayModalOpen,
        resetToDefaultData,
        pendingRequestsCount,
        unreadServantLogsCount,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
