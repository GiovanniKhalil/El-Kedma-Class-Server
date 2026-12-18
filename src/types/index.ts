export type UserRole = 'student' | 'servant' | 'assistant_head' | 'head_servant';

export type GradeLevel = 'first_primary' | 'second_primary';
export type Gender = 'boy' | 'girl';

export interface PointsEntry {
  id: string;
  date: string;
  title: string;
  points: number;
  type: 'bonus' | 'penalty';
  reason?: string;
}

export interface PointPreset {
  id: string;
  label: string;
  points: number;
  type: 'bonus' | 'penalty';
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AttendanceSessionType = 'mass' | 'sunday_school';

export interface AttendanceRecord {
  date: string;
  status: 'present' | 'absent' | 'excused';
  sessionType?: AttendanceSessionType;
  notes?: string;
}

export interface StudentGrades {
  memoryVerse: number;    // حفظ الآية من 100
  bibleQuiz: number;      // مسابقة الكتاب من 100
  behavior: number;       // السلوك والالتزام من 100
  activities: number;     // الأنشطة والوسائل من 100
  attendanceRate: number; // نسبة الحضور %
}

export interface Student {
  id: string;
  name: string;
  grade: GradeLevel;
  academicYear: 'السنة الأولى (أولى ابتدائي)' | 'السنة الثانية (ثانية ابتدائي)';
  gender: Gender;
  className: string;      // مثل "فصل أولى أ - الملاك ميخائيل"
  birthDate: string;      // "2018-03-12"
  age: number;
  avatarUrl: string;
  parentPhone: string;    // هاتف الأب
  motherPhone: string;    // هاتف الأم
  address: string;
  deaconOrChoir: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
  baptismDate: string;
  servantInCharge: string; // الخادم المسؤول عن الافتقاد
  healthNotes: string;    // ملاحظات صحية وحساسية
  spiritualNotes: string; // ملاحظات روحية
  totalPoints: number;
  grades: StudentGrades;
  pointsHistory: PointsEntry[];
  recentAttendance: AttendanceRecord[];
}

export interface Servant {
  id: string;
  name: string;
  role: UserRole;
  title: string;          // "أمين الفصل", "مساعد أمين الفصل", إلخ
  assignedGrade: GradeLevel | 'both';
  phone: string;
  email?: string;
  avatarUrl: string;
  jobOrCollege: string;   // الوظيفة أو الكلية
  confessionFather: string; // أب الاعتراف
  address: string;
  serviceYears?: number;
}

export type TargetAudience = 'all' | 'students_only' | 'servants_only';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  date: string;
  authorName: string;
  authorRole: string;
  targetAudience: TargetAudience;
  isImportant?: boolean;
  tag?: string;
}

export interface DataChangeRequest {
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

export interface ServantChangeLog {
  id: string;
  servantId: string;
  servantName: string;
  changedField: string;
  oldValue: string;
  newValue: string;
  timestamp: string;
  isReadByHead: boolean;
}

export type ScheduleSegmentKey =
  | 'openingPrayer'
  | 'hymns'
  | 'coptic'
  | 'rites'
  | 'behavior'
  | 'weeklyReadings'
  | 'visitationReview';

export interface ScheduleSegmentAssignment {
  enabled: boolean;
  primary: string;
  backup?: string;
}

export const SCHEDULE_SEGMENT_DEFINITIONS: Array<{
  key: ScheduleSegmentKey;
  label: string;
  modalTitle: string;
}> = [
  { key: 'openingPrayer', label: 'صلاة البداية', modalTitle: 'صلاة البداية الافتتاحية' },
  { key: 'hymns', label: 'الألحان', modalTitle: 'فقرة الألحان الكنسية' },
  { key: 'coptic', label: 'القبطي', modalTitle: 'فقرة اللغة القبطية' },
  { key: 'rites', label: 'الطقس', modalTitle: 'فقرة الطقس الكنسي' },
  { key: 'behavior', label: 'السلوك', modalTitle: 'فقرة السلوك والآداب المسيحية' },
  { key: 'weeklyReadings', label: 'مسئول قراءات الأسبوع', modalTitle: 'مسئول قراءات الأسبوع' },
  { key: 'visitationReview', label: 'مسئول عن مراجعة الافتقاد', modalTitle: 'مسئول عن مراجعة الافتقاد' },
];

export interface CustomScheduleSection {
  id: string;
  title: string;              // اسم الفقرة فقط (مثال: ترنيمة، مسابقة، تمثيلية...)
  enabled: boolean;
  primaryServantId?: string;
  backupServantId?: string;
}

export interface WeeklyScheduleItem {
  id: string;
  weekNumber: number;
  isoDate: string;        // "2026-11-20" - تاريخ التقويم الفعلي للحذف التلقائي بعد انتهائه
  date: string;           // مثل "الجمعة 20 نوفمبر 2026"
  weekTheme: string;      // عنوان اليوم الروحي / الدرس (للتوافق مع الجداول السابقة)
  bibleVerse: string;     // آية الأسبوع (للتوافق مع الجداول السابقة)
  lessonTopic?: string;   // حقل مرجعي اختياري للتوافق
  memoryVerse?: string;   // حقل مرجعي اختياري للتوافق
  firstPrimaryLessonTopic?: string;   // موضوع درس أولى ابتدائي
  firstPrimaryVerse?: string;         // آية أولى ابتدائي للحفظ
  secondPrimaryLessonTopic?: string;  // موضوع درس تانية ابتدائي
  secondPrimaryVerse?: string;        // آية تانية ابتدائي للحفظ
  lessonTeacher: string;  // خادم الدرس (الملخص المشترك)
  lessonTeacherFirst?: string;        // خادم الدرس من أولى (أساسي)
  lessonTeacherFirstBackup?: string;  // خادم درس أولى (احتياطي)
  lessonTeacherSecond?: string;       // خادم الدرس من ثانية (أساسي)
  lessonTeacherSecondBackup?: string; // خادم درس ثانية (احتياطي)
  segments: Record<ScheduleSegmentKey, ScheduleSegmentAssignment>;
  customSections?: CustomScheduleSection[];
  notes?: string;
}

export interface MonthlySchedule {
  id: string;
  monthName: string;      // مثل "نوفمبر 2026"
  targetGrade: GradeLevel | 'both';
  weeks: WeeklyScheduleItem[];
  updatedAt: string;
  updatedBy: string;
}

export type VisitationStatus = 'pending' | 'called' | 'visited' | 'no_answer' | 'special_care';

export interface ServantVisitationAssignment {
  servantId: string;
  servantName: string;
  studentIds: string[];
}

export interface StudentVisitationRecord {
  studentId: string;
  servantId: string;
  status: VisitationStatus;
  notes?: string;
  updatedAt?: string;
}

export interface WeeklyVisitationItem {
  id: string;
  weekNumber: number;
  isoDate?: string;
  date: string;
  notes?: string;
  assignments: ServantVisitationAssignment[];
  records: Record<string, StudentVisitationRecord>;
}

export interface MonthlyVisitationSchedule {
  id: string;
  monthName: string;
  weeks: WeeklyVisitationItem[];
  updatedAt: string;
  updatedBy: string;
}

export interface UserAccount {
  id: string; // matches Student.id or Servant.id
  userType: 'servant' | 'student';
  name: string;
  role: UserRole;
  username: string; // unique, e.g. "amir.farid", "kyrollos.mina"
  password: string; // local/session reference or masked once hashed
  passwordHash?: string; // SHA-256 salted hash stored safely in Firestore
  isTemporaryPassword: boolean; // true when temp password is in effect
  temporaryPasswordString?: string; // current/last temp password given by admin
  mustChangePassword: boolean; // prompts change password on first login
  registeredPhone: string; // servant phone or student parent phone
  createdAt: string;
  updatedAt: string;
}
