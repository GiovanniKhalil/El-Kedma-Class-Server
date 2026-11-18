import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type UserRole = 'student' | 'servant' | 'assistant_head' | 'head_servant';
export type GradeLevel = 'first_primary' | 'second_primary';
export type Gender = 'boy' | 'girl';
export type VisitationStatus = 'visited' | 'called' | 'excused' | 'absent' | 'pending';

export interface AccountRecord {
  id: string;
  userType: 'servant' | 'student';
  name: string;
  role: UserRole;
  username: string;
  password: string;
  passwordHash?: string;
  isTemporaryPassword: boolean;
  temporaryPasswordString?: string;
  mustChangePassword: boolean;
  registeredPhone: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  name: string;
  grade: GradeLevel;
  academicYear: string;
  gender: Gender;
  className: string;
  birthDate: string;
  age: number;
  avatarUrl: string;
  parentPhone: string;
  motherPhone: string;
  address: string;
  deaconOrChoir: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
  baptismDate: string;
  servantInCharge: string;
  healthNotes: string;
  spiritualNotes: string;
  totalPoints: number;
  grades: {
    memoryVerse: number;
    bibleQuiz: number;
    behavior: number;
    activities: number;
    attendanceRate: number;
  };
  pointsHistory: Array<{
    id: string;
    date: string;
    title: string;
    points: number;
    type: 'bonus' | 'penalty';
    reason?: string;
  }>;
  recentAttendance: Array<{
    date: string;
    status: 'present' | 'absent' | 'excused';
    notes?: string;
  }>;
}

export interface ServantRecord {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  assignedGrade: GradeLevel | 'both';
  phone: string;
  email?: string;
  avatarUrl: string;
  jobOrCollege: string;
  confessionFather: string;
  address: string;
  serviceYears?: number;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  content: string;
  date: string;
  authorName: string;
  authorRole: string;
  targetAudience: 'all' | 'students_only' | 'servants_only';
  isImportant: boolean;
  tag?: string;
}

export interface DataChangeRequestRecord {
  id: string;
  studentId: string;
  studentName: string;
  fieldToChange: string;
  oldValue: string;
  requestedValue: string;
  description: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface ServantChangeLogRecord {
  id: string;
  servantId: string;
  servantName: string;
  changedField: string;
  oldValue: string;
  newValue: string;
  timestamp: string;
  isReadByHead: boolean;
}

export interface WeeklyScheduleRecord {
  id: string;
  weekNumber: number;
  isoDate?: string;
  date: string;
  lessonTitle?: string;
  lessonServant?: string;
  lessonBackupServant?: string;
  segments?: Record<
    string,
    { enabled: boolean; primaryServant?: string; backupServant?: string }
  >;
  memoryVerse?: string;
  activities?: string;
  notes?: string;
  [key: string]: unknown;
}

export interface MonthlyScheduleRecord {
  id: string;
  monthName: string;
  targetGrade: GradeLevel | 'both';
  weeks: WeeklyScheduleRecord[];
  updatedAt: string;
  updatedBy: string;
}

export interface WeeklyVisitationRecord {
  id: string;
  weekNumber: number;
  isoDate?: string;
  date: string;
  notes?: string;
  assignments: Array<{
    servantId: string;
    servantName: string;
    studentIds: string[];
  }>;
  records: Record<
    string,
    {
      studentId: string;
      servantId: string;
      status: VisitationStatus;
      notes?: string;
      updatedAt?: string;
    }
  >;
}

export interface MonthlyVisitationScheduleRecord {
  id: string;
  monthName: string;
  weeks: WeeklyVisitationRecord[];
  updatedAt: string;
  updatedBy: string;
}

export interface ChurchDbState {
  revision: number;
  updatedAt: string;
  cleanResetAt?: string;
  students: StudentRecord[];
  servants: ServantRecord[];
  accounts: AccountRecord[];
  announcements: AnnouncementRecord[];
  changeRequests: DataChangeRequestRecord[];
  servantLogs: ServantChangeLogRecord[];
  schedules: MonthlyScheduleRecord[];
  visitationSchedules: MonthlyVisitationScheduleRecord[];
}

export interface SessionPayload {
  accountId: string;
  userType: 'servant' | 'student';
  role: UserRole;
  exp: number;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'church-data')
  : path.join(process.cwd(), 'data');const DB_FILE = path.join(DATA_DIR, 'church-db.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const SEED_FILE = new URL('./initialSeed.json', import.meta.url);

const ARABIC_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ARABIC_MONTH_NAMES = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];
const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1,
  فبراير: 2,
  مارس: 3,
  أبريل: 4,
  ابريل: 4,
  مايو: 5,
  يونيو: 6,
  يوليو: 7,
  أغسطس: 8,
  اغسطس: 8,
  سبتمبر: 9,
  أكتوبر: 10,
  اكتوبر: 10,
  نوفمبر: 11,
  ديسمبر: 12,
};

export function getTodayLocalIsoDate(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatArabicDateLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const localDate = new Date(y, m - 1, d);
  if (isNaN(localDate.getTime())) return isoDate;
  return `${ARABIC_WEEKDAYS[localDate.getDay()]} ${d} ${ARABIC_MONTH_NAMES[m - 1] || ''} ${y}`;
}

export function formatArabicMonthLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const now = new Date();
    return `${ARABIC_MONTH_NAMES[now.getMonth()] || ''} ${now.getFullYear()}`;
  }
  const [y, m] = isoDate.split('-').map((n) => parseInt(n, 10));
  return `${ARABIC_MONTH_NAMES[m - 1] || ''} ${y}`;
}

export function parseArabicDateToIso(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const dayMatch = trimmed.match(/\b(\d{1,2})\b/);
  const yearMatch = trimmed.match(/\b(20\d{2})\b/);
  if (!dayMatch) return null;
  let foundMonth: number | null = null;
  for (const [mName, mNum] of Object.entries(ARABIC_MONTHS)) {
    if (trimmed.includes(mName)) {
      foundMonth = mNum;
      break;
    }
  }
  if (!foundMonth) return null;
  const day = parseInt(dayMatch[1], 10);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
  if (day < 1 || day > 31) return null;
  return `${year}-${String(foundMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isDateExpired(isoDate?: string, fallbackDateStr?: string): boolean {
  const resolved =
    (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : null) ||
    parseArabicDateToIso(fallbackDateStr);
  if (!resolved) return false;
  return resolved < getTodayLocalIsoDate();
}

export function hashPasswordNode(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(12).toString('hex');
  const digest = crypto
    .createHash('sha256')
    .update(`stjohn-sunday-school:${salt}:${password}`)
    .digest('hex');
  return `sha256:${salt}:${digest}`;
}

export function hashPasswordSyncCompat(password: string, accountId: string): string {
  const salt = `srv_${accountId.replace(/[^a-zA-Z0-9_-]/g, '') || 'init'}`;
  const input = `stjohn-sunday-school:${salt}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `sha256:${salt}:${(hex1 + hex2).repeat(4)}`;
}

export function verifyAccountPassword(password: string, account: AccountRecord): boolean {
  const storedHash = account.passwordHash || '';
  if (storedHash.startsWith('sha256:srv_')) {
    if (hashPasswordSyncCompat(password, account.id) === storedHash) return true;
    return Boolean(account.password && account.password !== '••••••••' && account.password === password);
  }
  if (storedHash.startsWith('sha256:')) {
    const parts = storedHash.split(':');
    if (parts.length === 3) {
      const [, salt, expected] = parts;
      const computed = crypto
        .createHash('sha256')
        .update(`stjohn-sunday-school:${salt}:${password}`)
        .digest('hex');
      if (computed.length === expected.length) {
        return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(expected));
      }
    }
  }
  return Boolean(account.password && account.password !== '••••••••' && account.password === password);
}

function getOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 24) {
    return process.env.SESSION_SECRET;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const SESSION_SECRET = getOrCreateSessionSecret();

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlDays = 14): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed.accountId || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeAccountForClient(
  acc: AccountRecord,
  includeTempString: boolean
): Omit<AccountRecord, 'passwordHash'> {
  return {
    id: acc.id,
    userType: acc.userType,
    name: acc.name,
    role: acc.role,
    username: acc.username,
    password: '••••••••',
    isTemporaryPassword: Boolean(acc.isTemporaryPassword),
    ...(includeTempString && acc.isTemporaryPassword && acc.temporaryPasswordString
      ? { temporaryPasswordString: acc.temporaryPasswordString }
      : {}),
    mustChangePassword: Boolean(acc.mustChangePassword),
    registeredPhone: acc.registeredPhone,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
  };
}

export function loadInitialSeed(): ChurchDbState {
  const raw = JSON.parse(fs.readFileSync(SEED_FILE, 'utf-8')) as Omit<
    ChurchDbState,
    'revision' | 'updatedAt'
  >;

  const accounts = (raw.accounts || []).map((acc) => {
    const plain = acc.password && acc.password !== '••••••••' ? acc.password : acc.temporaryPasswordString || 'Mikhail@2026';
    return {
      ...acc,
      password: '••••••••',
      passwordHash: acc.passwordHash && acc.passwordHash.startsWith('sha256:') ? acc.passwordHash : hashPasswordNode(plain),
    };
  });

  const nowIso = new Date().toISOString();
  return pruneExpiredInState({
    revision: 1,
    updatedAt: nowIso,
    cleanResetAt: nowIso,
    students: raw.students || [],
    servants: raw.servants || [],
    accounts,
    announcements: raw.announcements || [],
    changeRequests: raw.changeRequests || [],
    servantLogs: raw.servantLogs || [],
    schedules: raw.schedules || [],
    visitationSchedules: raw.visitationSchedules || [],
  });
}

export function pruneExpiredInState(state: ChurchDbState): ChurchDbState {
  let changed = false;
  const schedules = state.schedules.map((sch) => {
    const valid = sch.weeks.filter((w) => !isDateExpired(w.isoDate, w.date));
    if (valid.length !== sch.weeks.length) {
      changed = true;
      return { ...sch, weeks: valid };
    }
    return sch;
  });
  return changed ? { ...state, schedules } : state;
}

class ChurchDbStore {
  private state: ChurchDbState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): ChurchDbState {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as ChurchDbState;
        if (Array.isArray(parsed.accounts) && Array.isArray(parsed.students)) {
          return pruneExpiredInState(parsed);
        }
      } catch (err) {
        console.error('Failed to read existing church-db.json, falling back to seed:', err);
      }
    }
    const seeded = loadInitialSeed();
    this.writeToDisk(seeded);
    return seeded;
  }

  private writeToDisk(nextState: ChurchDbState) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextState, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  public getState(): ChurchDbState {
    const pruned = pruneExpiredInState(this.state);
    if (pruned !== this.state) {
      this.state = {
        ...pruned,
        revision: this.state.revision + 1,
        updatedAt: new Date().toISOString(),
      };
      this.writeToDisk(this.state);
    }
    return this.state;
  }

  public commit(updater: (prev: ChurchDbState) => ChurchDbState): ChurchDbState {
    const current = this.getState();
    const updated = pruneExpiredInState(updater(current));
    const committed: ChurchDbState = {
      ...updated,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    this.state = committed;
    this.writeToDisk(committed);
    return committed;
  }

  public getAccountById(id: string): AccountRecord | undefined {
    return this.getState().accounts.find((a) => a.id === id);
  }

  public getAccountByUsername(username: string): AccountRecord | undefined {
    const clean = username.trim().toLowerCase();
    return this.getState().accounts.find((a) => a.username.toLowerCase() === clean);
  }

  public getProjectedStateForAccount(account: AccountRecord) {
    const st = this.getState();
    const isHeadOrAssistant = account.role === 'head_servant' || account.role === 'assistant_head';
    const isServant = account.role === 'servant' || isHeadOrAssistant;

    if (account.userType === 'student' || account.role === 'student') {
      const ownStudent = st.students.find((s) => s.id === account.id);
      return {
        revision: st.revision,
        updatedAt: st.updatedAt,
        currentAccount: sanitizeAccountForClient(account, false),
        students: ownStudent ? [ownStudent] : [],
        servants: st.servants.map((srv) => ({
          id: srv.id,
          name: srv.name,
          role: srv.role,
          title: srv.title,
          assignedGrade: srv.assignedGrade,
          phone: srv.phone,
          email: '',
          avatarUrl: srv.avatarUrl,
          jobOrCollege: '',
          confessionFather: '',
          address: '',
        })),
        accounts: [sanitizeAccountForClient(account, false)],
        announcements: st.announcements.filter(
          (a) => a.targetAudience === 'all' || a.targetAudience === 'students_only'
        ),
        changeRequests: st.changeRequests.filter((r) => r.studentId === account.id),
        servantLogs: [],
        schedules: [],
        visitationSchedules: [],
      };
    }

    if (!isHeadOrAssistant && isServant) {
      return {
        revision: st.revision,
        updatedAt: st.updatedAt,
        currentAccount: sanitizeAccountForClient(account, false),
        students: st.students,
        servants: st.servants,
        accounts: [sanitizeAccountForClient(account, false)],
        announcements: st.announcements.filter(
          (a) => a.targetAudience === 'all' || a.targetAudience === 'servants_only'
        ),
        changeRequests: st.changeRequests,
        servantLogs: [],
        schedules: st.schedules,
        visitationSchedules: st.visitationSchedules,
      };
    }

    // Head servant & assistant head receive full management state
    return {
      revision: st.revision,
      updatedAt: st.updatedAt,
      ...(st.cleanResetAt ? { cleanResetAt: st.cleanResetAt } : {}),
      currentAccount: sanitizeAccountForClient(account, true),
      students: st.students,
      servants: st.servants,
      accounts: st.accounts.map((a) => sanitizeAccountForClient(a, true)),
      announcements: st.announcements,
      changeRequests: st.changeRequests,
      servantLogs: st.servantLogs,
      schedules: st.schedules,
      visitationSchedules: st.visitationSchedules,
    };
  }
}

export const dbStore = new ChurchDbStore();
