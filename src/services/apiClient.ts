import {
  Announcement,
  DataChangeRequest,
  MonthlySchedule,
  MonthlyVisitationSchedule,
  Servant,
  ServantChangeLog,
  ServantVisitationAssignment,
  Student,
  UserAccount,
  UserRole,
  VisitationStatus,
  WeeklyScheduleItem,
} from '../types';
import { auth, ensureFirebaseSession } from '../firebase';

async function resolveFirebaseIdToken(explicitToken?: string): Promise<string | undefined> {
  if (explicitToken) return explicitToken;
  try {
    const user = auth.currentUser || (await ensureFirebaseSession());
    if (!user) return undefined;
    return await user.getIdToken();
  } catch {
    return undefined;
  }
}

const TOKEN_STORAGE_KEY = 'ss_session_token_v1';

export interface ServerProjectedState {
  revision: number;
  updatedAt: string;
  cleanResetAt?: string;
  currentAccount: UserAccount;
  students: Student[];
  servants: Servant[];
  accounts: UserAccount[];
  announcements: Announcement[];
  changeRequests: DataChangeRequest[];
  servantLogs: ServantChangeLog[];
  schedules: MonthlySchedule[];
  visitationSchedules: MonthlyVisitationSchedule[];
}

export interface LookupRecoveryResult {
  found: boolean;
  username?: string;
  name?: string;
  userType?: 'servant' | 'student';
  role?: UserRole;
  isTemporaryPassword?: boolean;
  phoneLast4?: string;
}

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string) {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSessionToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredSessionToken();
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (token && !headers.has('x-session-token')) {
    headers.set('x-session-token', token);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const errMsg =
      (typeof parsed.error === 'string' && parsed.error) ||
      `تعذر تنفيذ الطلب (${res.status})`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return parsed as T;
}

export function subscribeServerEvents(
  onStateUpdated: (info: { revision: number; updatedAt: string }) => void,
  onConnected?: (info: { revision: number; updatedAt: string }) => void
): () => void {
  const token = getStoredSessionToken();
  if (!token || typeof EventSource === 'undefined') {
    return () => {};
  }

  let closedByClient = false;
  let consecutiveErrors = 0;
  let es: EventSource | null = null;

  try {
    const url = `/api/events?token=${encodeURIComponent(token)}`;
    es = new EventSource(url, { withCredentials: true });

    es.addEventListener('open', () => {
      consecutiveErrors = 0;
    });

    es.addEventListener('connected', (event) => {
      consecutiveErrors = 0;
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          revision: number;
          updatedAt: string;
        };
        onConnected?.(data);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('state_updated', (event) => {
      consecutiveErrors = 0;
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          revision: number;
          updatedAt: string;
        };
        onStateUpdated(data);
      } catch {
        // ignore malformed event
      }
    });

    es.onerror = () => {
      consecutiveErrors += 1;
      if (closedByClient || !es) return;
      // On serverless environments (e.g. Vercel), SSE streams close on function timeout;
      // close cleanly after repeated disconnects so the browser avoids noisy error loops.
      if (es.readyState === EventSource.CLOSED || consecutiveErrors >= 2) {
        try {
          es.close();
        } catch {
          // ignore close errors
        }
      }
    };
  } catch {
    return () => {};
  }

  return () => {
    closedByClient = true;
    try {
      es?.close();
    } catch {
      // ignore close errors
    }
  };
}

export const apiClient = {
  // Auth & Empty-DB Bootstrap
  getBootstrapStatus: () =>
    apiRequest<{ needsBootstrap: boolean; totalAccounts: number }>('/api/auth/bootstrap-status'),

  bootstrapAdmin: (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
    jobOrCollege?: string;
    confessionFather?: string;
    address?: string;
  }) =>
    apiRequest<{
      success: boolean;
      token: string;
      requirePasswordChange: boolean;
      account: UserAccount;
      state: ServerProjectedState;
    }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Auth
  login: async (username: string, password: string, firebaseIdToken?: string) => {
    const resolvedToken = await resolveFirebaseIdToken(firebaseIdToken);
    return apiRequest<{
      success: boolean;
      token: string;
      requirePasswordChange: boolean;
      account: UserAccount;
      state: ServerProjectedState;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username,
        password,
        ...(resolvedToken ? { firebaseIdToken: resolvedToken } : {}),
      }),
    });
  },

  logout: () =>
    apiRequest<{ success: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  getMe: () =>
    apiRequest<{
      authenticated: boolean;
      account: UserAccount;
      state: ServerProjectedState;
    }>('/api/auth/me'),

  fetchState: () =>
    apiRequest<{ state: ServerProjectedState }>('/api/state'),

  lookupRecovery: async (username: string, firebaseIdToken?: string) => {
    const resolvedToken = await resolveFirebaseIdToken(firebaseIdToken);
    return apiRequest<LookupRecoveryResult>('/api/auth/lookup-recovery', {
      method: 'POST',
      body: JSON.stringify({
        username,
        ...(resolvedToken ? { firebaseIdToken: resolvedToken } : {}),
      }),
    });
  },

  changePassword: (newPassword: string) =>
    apiRequest<{ success: boolean; passwordHash?: string; state: ServerProjectedState }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }
    ),

  resetPasswordWithPhone: async (
    username: string,
    phone: string,
    newPassword: string,
    firebaseIdToken?: string
  ) => {
    const resolvedToken = await resolveFirebaseIdToken(firebaseIdToken);
    return apiRequest<{ success: boolean }>('/api/auth/reset-password-phone', {
      method: 'POST',
      body: JSON.stringify({
        username,
        phone,
        newPassword,
        ...(resolvedToken ? { firebaseIdToken: resolvedToken } : {}),
      }),
    });
  },

  // Accounts
  createAccount: (payload: Record<string, unknown>) =>
    apiRequest<{
      success: boolean;
      passwordHash?: string;
      account: UserAccount;
      state: ServerProjectedState;
    }>('/api/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAccountUsername: (accountId: string, username: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/accounts/${encodeURIComponent(accountId)}/username`,
      {
        method: 'PATCH',
        body: JSON.stringify({ username }),
      }
    ),

  generateTempPassword: (accountId: string) =>
    apiRequest<{
      success: boolean;
      tempPassword: string;
      passwordHash?: string;
      account: UserAccount;
      state: ServerProjectedState;
    }>(`/api/accounts/${encodeURIComponent(accountId)}/temp-password`, {
      method: 'POST',
    }),

  // Students
  createStudent: (payload: Record<string, unknown>) =>
    apiRequest<{
      success: boolean;
      student: Student;
      account?: UserAccount;
      state: ServerProjectedState;
    }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStudent: (student: Student, username?: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/students/${encodeURIComponent(student.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(username !== undefined ? { ...student, username } : student),
      }
    ),

  deleteStudent: (studentId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/students/${encodeURIComponent(studentId)}`,
      {
        method: 'DELETE',
      }
    ),

  addStudentPoints: (studentId: string, points: number, reason: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/students/${encodeURIComponent(studentId)}/points`,
      {
        method: 'POST',
        body: JSON.stringify({ points, reason }),
      }
    ),

  resetAllPoints: (confirmationWord: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      '/api/students/reset-points',
      {
        method: 'POST',
        body: JSON.stringify({ confirmationWord }),
      }
    ),

  updateAttendance: (date: string, recordMap: Record<string, 'present' | 'absent' | 'excused'>) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ date, recordMap }),
    }),

  updateSingleStudentAttendance: (studentId: string, date: string, status: 'present' | 'absent' | 'excused') =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/students/${encodeURIComponent(studentId)}/attendance`,
      {
        method: 'POST',
        body: JSON.stringify({ date, status }),
      }
    ),

  removeSingleStudentAttendance: (studentId: string, date: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/students/${encodeURIComponent(studentId)}/attendance`,
      {
        method: 'DELETE',
        body: JSON.stringify({ date }),
      }
    ),

  // Servants
  createServant: (payload: Record<string, unknown>) =>
    apiRequest<{
      success: boolean;
      servant: Servant;
      account?: UserAccount;
      state: ServerProjectedState;
    }>('/api/servants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateServant: (servant: Servant, username?: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/servants/${encodeURIComponent(servant.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(username !== undefined ? { ...servant, username } : servant),
      }
    ),

  updateMyServantProfile: (updatedData: Partial<Servant> & { username?: string }) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>('/api/servants/me', {
      method: 'PATCH',
      body: JSON.stringify(updatedData),
    }),

  deleteServant: (servantId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/servants/${encodeURIComponent(servantId)}`,
      {
        method: 'DELETE',
      }
    ),

  // Announcements
  createAnnouncement: (payload: Record<string, unknown>) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>('/api/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/announcements/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),

  // Change requests & logs
  createChangeRequest: (payload: {
    id?: string;
    fieldToChange: string;
    oldValue: string;
    requestedValue: string;
    description: string;
  }) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>('/api/change-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewChangeRequest: (
    requestId: string,
    status: 'approved' | 'rejected',
    reviewNotes?: string
  ) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/change-requests/${encodeURIComponent(requestId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ status, reviewNotes }),
      }
    ),

  deleteChangeRequest: (requestId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/change-requests/${encodeURIComponent(requestId)}`,
      {
        method: 'DELETE',
      }
    ),

  clearReviewedChangeRequests: () =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      '/api/change-requests/reviewed',
      {
        method: 'DELETE',
      }
    ),

  markServantLogRead: (logId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/servant-logs/${encodeURIComponent(logId)}/read`,
      {
        method: 'POST',
      }
    ),

  deleteServantLog: (logId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/servant-logs/${encodeURIComponent(logId)}`,
      {
        method: 'DELETE',
      }
    ),

  clearAllServantLogs: () =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>('/api/servant-logs', {
      method: 'DELETE',
    }),

  // Weekly service schedules
  addScheduleWeek: (scheduleId: string, week: Partial<WeeklyScheduleItem> & { id?: string }) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/schedules/${encodeURIComponent(scheduleId)}/weeks`,
      {
        method: 'POST',
        body: JSON.stringify(week),
      }
    ),

  updateScheduleWeek: (
    scheduleId: string,
    weekId: string,
    updatedWeek: Partial<WeeklyScheduleItem>
  ) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/schedules/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updatedWeek),
      }
    ),

  deleteScheduleWeek: (scheduleId: string, weekId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/schedules/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}`,
      {
        method: 'DELETE',
      }
    ),

  // Weekly visitation schedules
  addVisitationWeek: (scheduleId: string, isoDateOrLabel: string, notes?: string, id?: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/visitation/${encodeURIComponent(scheduleId)}/weeks`,
      {
        method: 'POST',
        body: JSON.stringify({ isoDateOrLabel, notes, id }),
      }
    ),

  updateVisitationRecord: (
    scheduleId: string,
    weekId: string,
    studentId: string,
    status: VisitationStatus,
    notes?: string
  ) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/visitation/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}/record`,
      {
        method: 'PUT',
        body: JSON.stringify({ studentId, status, notes }),
      }
    ),

  updateVisitationAssignments: (
    scheduleId: string,
    weekId: string,
    assignments: ServantVisitationAssignment[]
  ) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/visitation/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}/assignments`,
      {
        method: 'PUT',
        body: JSON.stringify({ assignments }),
      }
    ),

  autoDistributeVisitation: (scheduleId: string, weekId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/visitation/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}/auto-distribute`,
      {
        method: 'POST',
      }
    ),

  resetVisitationStatuses: (scheduleId: string, weekId: string) =>
    apiRequest<{ success: boolean; state: ServerProjectedState }>(
      `/api/visitation/${encodeURIComponent(scheduleId)}/weeks/${encodeURIComponent(weekId)}/reset-statuses`,
      {
        method: 'POST',
      }
    ),

  // Cloud bridge & Reset
  hydrateCloud: (payload: Partial<ServerProjectedState> & { cloudMaxUpdatedMs?: number }) =>
    apiRequest<{ success: boolean; state: ServerProjectedState; skippedStale?: boolean }>('/api/cloud/hydrate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDefault: () =>
    apiRequest<{ success: boolean; state: ServerProjectedState | null }>(
      '/api/admin/reset-default',
      {
        method: 'POST',
      }
    ),
};
