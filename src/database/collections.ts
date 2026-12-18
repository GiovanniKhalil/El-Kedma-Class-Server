import {
  Announcement,
  CustomScheduleSection,
  DataChangeRequest,
  MonthlySchedule,
  MonthlyVisitationSchedule,
  PointPreset,
  SCHEDULE_SEGMENT_DEFINITIONS,
  ScheduleSegmentAssignment,
  ScheduleSegmentKey,
  Servant,
  ServantChangeLog,
  Student,
  UserAccount,
  WeeklyScheduleItem,
} from '../types';
import { hashPasswordSync } from '../utils/cryptoHelper';

export const COLLECTIONS = {
  ADMINS: 'admins',
  MEMBERS: 'members',
  STUDENTS: 'students',
  SERVANTS: 'servants',
  ACCOUNTS: 'accounts',
  SCHEDULES: 'schedules',
  VISITATION_SCHEDULES: 'visitationSchedules',
  ANNOUNCEMENTS: 'announcements',
  CHANGE_REQUESTS: 'changeRequests',
  SERVANT_LOGS: 'servantLogs',
  POINT_PRESETS: 'pointPresets',
} as const;

const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._\-]+$/;

export function sanitizeId(rawId: string, fallbackPrefix = 'doc'): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  if (!cleaned || !ID_REGEX.test(cleaned)) {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  return cleaned;
}

export function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

export function sanitizeUsername(raw: string, fallbackId: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._\-]/g, '.').slice(0, 80);
  if (cleaned.length >= 2 && USERNAME_REGEX.test(cleaned)) return cleaned;
  return `user.${sanitizeId(fallbackId, 'u').slice(0, 20)}`;
}

function sanitizeRequiredPhone(raw: unknown, fallback = '01000000000'): string {
  const cleaned = clampStr(raw, 25, fallback);
  return cleaned.length >= 6 ? cleaned : fallback;
}

export function toFirestoreStudent(student: Student, ownerUid: string) {
  return {
    id: sanitizeId(student.id, 'std'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    name: clampStr(student.name, 120, 'مخدوم'),
    grade: student.grade === 'second_primary' ? 'second_primary' : 'first_primary',
    academicYear: clampStr(student.academicYear, 80, 'السنة الأولى (أولى ابتدائي)'),
    gender: student.gender === 'girl' ? 'girl' : 'boy',
    className: clampStr(student.className, 120, 'فصل الملاك ميخائيل'),
    birthDate: clampStr(student.birthDate, 20, ''),
    age: Math.min(20, Math.max(3, Number(student.age) || 7)),
    avatarUrl: clampStr(student.avatarUrl, 50000, ''),
    parentPhone: sanitizeRequiredPhone(student.parentPhone),
    motherPhone: clampStr(student.motherPhone, 25, ''),
    address: clampStr(student.address, 250, ''),
    deaconOrChoir: ['شماس', 'كورال', 'شماس وكورال', 'لا يوجد'].includes(student.deaconOrChoir)
      ? student.deaconOrChoir
      : 'لا يوجد',
    baptismDate: clampStr(student.baptismDate, 120, ''),
    servantInCharge: clampStr(student.servantInCharge, 120, ''),
    healthNotes: clampStr(student.healthNotes, 500, ''),
    spiritualNotes: clampStr(student.spiritualNotes, 500, ''),
    totalPoints: Math.min(1000000, Math.max(0, Number(student.totalPoints) || 0)),
    grades: {
      memoryVerse: Number(student.grades?.memoryVerse ?? 0),
      bibleQuiz: Number(student.grades?.bibleQuiz ?? 0),
      behavior: Number(student.grades?.behavior ?? 0),
      activities: Number(student.grades?.activities ?? 0),
      attendanceRate: Number(student.grades?.attendanceRate ?? 0),
    },
    pointsHistory: Array.isArray(student.pointsHistory) ? student.pointsHistory.slice(0, 200) : [],
    recentAttendance: Array.isArray(student.recentAttendance) ? student.recentAttendance.slice(0, 200) : [],
  };
}

export function toFirestoreServant(servant: Servant, ownerUid: string) {
  return {
    id: sanitizeId(servant.id, 'srv'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    name: clampStr(servant.name, 120, 'خادم'),
    role: ['servant', 'assistant_head', 'head_servant'].includes(servant.role)
      ? servant.role
      : 'servant',
    title: clampStr(servant.title, 140, 'خادم بالأسرة'),
    assignedGrade: ['first_primary', 'second_primary', 'both'].includes(servant.assignedGrade)
      ? servant.assignedGrade
      : 'both',
    phone: sanitizeRequiredPhone(servant.phone),
    email: clampStr(servant.email || '', 150, ''),
    avatarUrl: clampStr(servant.avatarUrl, 50000, ''),
    jobOrCollege: clampStr(servant.jobOrCollege, 200, ''),
    confessionFather: clampStr(servant.confessionFather, 120, ''),
    address: clampStr(servant.address, 250, ''),
  };
}

export function isValidPasswordHash(hash: unknown, accountId: string): hash is string {
  if (typeof hash !== 'string' || !hash.startsWith('sha256:') || hash.length < 32) {
    return false;
  }
  const maskedHash = hashPasswordSync('••••••••', accountId);
  return hash !== maskedHash;
}

export function toFirestoreAccount(
  account: UserAccount,
  ownerUid: string,
  preservedPasswordHash?: string
) {
  const id = sanitizeId(account.id, 'acc');
  let passwordHash: string;
  if (isValidPasswordHash(account.passwordHash, id)) {
    passwordHash = clampStr(account.passwordHash, 200);
  } else if (isValidPasswordHash(preservedPasswordHash, id)) {
    passwordHash = clampStr(preservedPasswordHash, 200);
  } else if (account.password && account.password !== '••••••••') {
    passwordHash = hashPasswordSync(account.password, id);
  } else if (
    account.temporaryPasswordString &&
    account.temporaryPasswordString !== '••••••••'
  ) {
    passwordHash = hashPasswordSync(account.temporaryPasswordString, id);
  } else {
    // Masked sentinel so buildPreservedDocData preserves any existing Firestore hash
    passwordHash = hashPasswordSync('••••••••', id);
  }

  return {
    id,
    ownerUid: sanitizeId(ownerUid, 'uid'),
    userType: account.userType === 'servant' ? 'servant' : 'student',
    name: clampStr(account.name, 120, 'مستخدم'),
    role: ['student', 'servant', 'assistant_head', 'head_servant'].includes(account.role)
      ? account.role
      : 'student',
    username: sanitizeUsername(account.username, id),
    passwordHash,
    isTemporaryPassword: Boolean(account.isTemporaryPassword),
    mustChangePassword: Boolean(account.mustChangePassword),
    registeredPhone: clampStr(account.registeredPhone, 25, ''),
  };
}

function sanitizeScheduleSegments(
  rawSegments: unknown
): Record<ScheduleSegmentKey, ScheduleSegmentAssignment> {
  const source =
    rawSegments && typeof rawSegments === 'object'
      ? (rawSegments as Record<string, Partial<ScheduleSegmentAssignment>>)
      : {};
  const result = {} as Record<ScheduleSegmentKey, ScheduleSegmentAssignment>;
  for (const def of SCHEDULE_SEGMENT_DEFINITIONS) {
    const seg = source[def.key];
    result[def.key] = {
      enabled: Boolean(seg?.enabled),
      primary: clampStr(seg?.primary, 120, ''),
      backup: clampStr(seg?.backup, 120, ''),
    };
  }
  return result;
}

function sanitizeCustomScheduleSections(rawCustom: unknown): CustomScheduleSection[] {
  if (!Array.isArray(rawCustom)) return [];
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const result: CustomScheduleSection[] = [];

  for (let i = 0; i < Math.min(rawCustom.length, 30); i += 1) {
    const entry = rawCustom[i];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const title = clampStr(rec.title, 120, '');
    if (!title) continue;
    const normalizedTitle = title.toLocaleLowerCase('ar');
    if (seenTitles.has(normalizedTitle)) continue;

    let id = sanitizeId(typeof rec.id === 'string' ? rec.id : `csec-${i + 1}`, 'csec');
    if (seenIds.has(id)) {
      id = sanitizeId(`${id}-${i + 1}`, 'csec');
    }
    seenIds.add(id);
    seenTitles.add(normalizedTitle);

    const primaryServantId = clampStr(rec.primaryServantId, 120, '');
    const backupServantId = clampStr(rec.backupServantId, 120, '');

    result.push({
      id,
      title,
      enabled: Boolean(rec.enabled),
      ...(primaryServantId ? { primaryServantId } : {}),
      ...(backupServantId ? { backupServantId } : {}),
    });
  }

  return result;
}

export function normalizeWeeklyScheduleItem(
  rawWeek: Partial<WeeklyScheduleItem> & Record<string, unknown>,
  index = 0
): WeeklyScheduleItem {
  const legacyTheme = clampStr(
    rawWeek.weekTheme ?? rawWeek.lessonTopic,
    300,
    ''
  );
  const legacyVerse = clampStr(
    rawWeek.bibleVerse ?? rawWeek.memoryVerse,
    400,
    ''
  );
  const firstTopic = clampStr(rawWeek.firstPrimaryLessonTopic, 300, '');
  const firstVerse = clampStr(rawWeek.firstPrimaryVerse, 400, '');
  const secondTopic = clampStr(rawWeek.secondPrimaryLessonTopic, 300, '');
  const secondVerse = clampStr(rawWeek.secondPrimaryVerse, 400, '');
  const customSections = sanitizeCustomScheduleSections(rawWeek.customSections);

  const resolvedTheme =
    legacyTheme ||
    (firstTopic && secondTopic && firstTopic !== secondTopic
      ? `${firstTopic} (أولى) · ${secondTopic} (ثانية)`
      : firstTopic || secondTopic);
  const resolvedVerse =
    legacyVerse ||
    (firstVerse && secondVerse && firstVerse !== secondVerse
      ? `${firstVerse} | ${secondVerse}`
      : firstVerse || secondVerse);

  return {
    id: sanitizeId(typeof rawWeek.id === 'string' ? rawWeek.id : `w-${index + 1}`, 'w'),
    weekNumber: Math.max(1, Number(rawWeek.weekNumber) || index + 1),
    isoDate: clampStr(rawWeek.isoDate, 20, ''),
    date: clampStr(rawWeek.date, 80, ''),
    weekTheme: resolvedTheme,
    bibleVerse: resolvedVerse,
    ...(firstTopic ? { firstPrimaryLessonTopic: firstTopic } : {}),
    ...(firstVerse ? { firstPrimaryVerse: firstVerse } : {}),
    ...(secondTopic ? { secondPrimaryLessonTopic: secondTopic } : {}),
    ...(secondVerse ? { secondPrimaryVerse: secondVerse } : {}),
    lessonTeacher: clampStr(rawWeek.lessonTeacher, 240, ''),
    lessonTeacherFirst: clampStr(rawWeek.lessonTeacherFirst, 120, ''),
    lessonTeacherFirstBackup: clampStr(rawWeek.lessonTeacherFirstBackup, 120, ''),
    lessonTeacherSecond: clampStr(rawWeek.lessonTeacherSecond, 120, ''),
    lessonTeacherSecondBackup: clampStr(rawWeek.lessonTeacherSecondBackup, 120, ''),
    segments: sanitizeScheduleSegments(rawWeek.segments),
    ...(customSections.length > 0 ? { customSections } : {}),
    notes: clampStr(rawWeek.notes, 1000, ''),
  };
}

export function fromFirestoreSchedule(raw: MonthlySchedule): MonthlySchedule {
  return {
    ...raw,
    weeks: Array.isArray(raw.weeks)
      ? raw.weeks.map((w, idx) =>
          normalizeWeeklyScheduleItem(w as unknown as Record<string, unknown>, idx)
        )
      : [],
  };
}

export function toFirestoreSchedule(schedule: MonthlySchedule, ownerUid: string) {
  const sanitizedWeeks = Array.isArray(schedule.weeks)
    ? schedule.weeks
        .slice(0, 20)
        .map((w, idx) =>
          normalizeWeeklyScheduleItem(w as unknown as Record<string, unknown>, idx)
        )
    : [];

  return {
    id: sanitizeId(schedule.id, 'sch'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    monthName: clampStr(schedule.monthName, 80, 'الجدول الشهري'),
    targetGrade: ['first_primary', 'second_primary', 'both'].includes(schedule.targetGrade)
      ? schedule.targetGrade
      : 'both',
    weeks: sanitizedWeeks,
    updatedBy: clampStr(schedule.updatedBy, 120, 'أمين الفصل'),
  };
}

export function toFirestoreVisitationSchedule(schedule: MonthlyVisitationSchedule, ownerUid: string) {
  return {
    id: sanitizeId(schedule.id, 'vis'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    monthName: clampStr(schedule.monthName, 80, 'جدول الافتقاد'),
    weeks: Array.isArray(schedule.weeks) ? schedule.weeks.slice(0, 20) : [],
    updatedBy: clampStr(schedule.updatedBy, 120, 'أمين الفصل'),
  };
}

export function toFirestoreAnnouncement(announcement: Announcement, ownerUid: string) {
  return {
    id: sanitizeId(announcement.id, 'ann'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    title: clampStr(announcement.title, 200, 'إعلان'),
    content: clampStr(announcement.content, 2000, ''),
    date: clampStr(announcement.date, 30, new Date().toISOString().split('T')[0]),
    authorName: clampStr(announcement.authorName, 120, 'أمانة الخدمة'),
    authorRole: clampStr(announcement.authorRole, 80, 'خادم'),
    targetAudience: ['all', 'students_only', 'servants_only'].includes(announcement.targetAudience)
      ? announcement.targetAudience
      : 'all',
    isImportant: Boolean(announcement.isImportant),
    tag: clampStr(announcement.tag || '', 60, ''),
  };
}

export function toFirestoreChangeRequest(req: DataChangeRequest, ownerUid: string) {
  return {
    id: sanitizeId(req.id, 'req'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    studentId: sanitizeId(req.studentId, 'std'),
    studentName: clampStr(req.studentName, 120, 'مخدوم'),
    fieldToChange: clampStr(req.fieldToChange, 100, ''),
    oldValue: clampStr(req.oldValue, 300, ''),
    requestedValue: clampStr(req.requestedValue, 300, '-'),
    description: clampStr(req.description, 1000, '-'),
    requestedAt: clampStr(req.requestedAt, 40, ''),
    status: ['pending', 'approved', 'rejected'].includes(req.status) ? req.status : 'pending',
    reviewedBy: clampStr(req.reviewedBy || '', 120, ''),
    reviewedAt: clampStr(req.reviewedAt || '', 40, ''),
    reviewNotes: clampStr(req.reviewNotes || '', 500, ''),
  };
}

export function toFirestoreServantLog(log: ServantChangeLog, ownerUid: string) {
  return {
    id: sanitizeId(log.id, 'slog'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    servantId: sanitizeId(log.servantId, 'srv'),
    servantName: clampStr(log.servantName, 120, 'خادم'),
    changedField: clampStr(log.changedField, 100, ''),
    oldValue: clampStr(log.oldValue, 300, ''),
    newValue: clampStr(log.newValue, 300, ''),
    timestamp: clampStr(log.timestamp, 40, ''),
    isReadByHead: Boolean(log.isReadByHead),
  };
}

export function toFirestorePointPreset(preset: PointPreset, ownerUid: string) {
  return {
    id: sanitizeId(preset.id, 'preset'),
    ownerUid: sanitizeId(ownerUid, 'uid'),
    label: clampStr(preset.label, 120, 'مكافأة نقاط'),
    points: Math.min(1000, Math.max(1, Math.round(Number(preset.points) || 10))),
    type: preset.type === 'penalty' ? 'penalty' : 'bonus',
    createdBy: clampStr(preset.createdBy || '', 120, ''),
  };
}
