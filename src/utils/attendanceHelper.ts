import * as XLSX from 'xlsx';
import { AttendanceRecord, AttendanceSessionType, Gender, GradeLevel, Student } from '../types';

export function normalizeSessionType(sessionType?: AttendanceSessionType): AttendanceSessionType {
  return sessionType === 'mass' ? 'mass' : 'sunday_school';
}

export function getSessionLabel(sessionType?: AttendanceSessionType): string {
  return normalizeSessionType(sessionType) === 'mass' ? 'القداس' : 'مدارس الأحد';
}

export function normalizeAttendanceStatus(status?: string): 'present' | 'absent' {
  return status === 'present' ? 'present' : 'absent';
}

export function getAttendanceStatusLabel(status?: string): 'حاضر' | 'غائب' {
  return status === 'present' ? 'حاضر' : 'غائب';
}

export function isSameAttendanceEntry(
  rec: AttendanceRecord,
  date: string,
  sessionType: AttendanceSessionType
): boolean {
  return rec.date === date && normalizeSessionType(rec.sessionType) === normalizeSessionType(sessionType);
}

export function calculateAttendanceRate(records: AttendanceRecord[]): number {
  if (!Array.isArray(records) || records.length === 0) return 0;
  const presents = records.filter((r) => r.status === 'present').length;
  return Math.round((presents / records.length) * 100);
}

function formatIsoDateWithArabicDay(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  return `${dayNames[dt.getDay()]} ${isoDate}`;
}

function buildMatrixSheetData(students: Student[], sessionType: AttendanceSessionType) {
  const dateSet = new Set<string>();
  students.forEach((s) => {
    (s.recentAttendance || []).forEach((rec) => {
      if (normalizeSessionType(rec.sessionType) === sessionType && rec.date) {
        dateSet.add(rec.date);
      }
    });
  });

  const sortedDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  const dateHeaders = sortedDates.map((d) => formatIsoDateWithArabicDay(d));

  const headers = [
    'م',
    'اسم المخدوم',
    'المرحلة الدراسية',
    ...dateHeaders,
    'إجمالي الحضور',
    'إجمالي الغياب',
    'نسبة الحضور %',
  ];

  const rows = students.map((std, index) => {
    const sessionRecords = (std.recentAttendance || []).filter(
      (rec) => normalizeSessionType(rec.sessionType) === sessionType
    );
    const byDate = new Map<string, 'present' | 'absent'>();
    sessionRecords.forEach((rec) => {
      if (!byDate.has(rec.date)) {
        byDate.set(rec.date, normalizeAttendanceStatus(rec.status));
      }
    });

    let presentCount = 0;
    let absentCount = 0;
    const dayCells = sortedDates.map((d) => {
      const st = byDate.get(d);
      if (st === 'present') {
        presentCount += 1;
        return 'حاضر';
      }
      if (st === 'absent') {
        absentCount += 1;
        return 'غائب';
      }
      return '—';
    });

    const total = presentCount + absentCount;
    const rate = total > 0 ? `${Math.round((presentCount / total) * 100)}%` : '0%';

    return [
      index + 1,
      std.name,
      std.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي',
      ...dayCells,
      presentCount,
      absentCount,
      rate,
    ];
  });

  return { headers, rows, dateCount: sortedDates.length };
}

function buildDetailedLogRows(
  students: Student[],
  sessionFilter: 'both' | AttendanceSessionType
) {
  const headers = ['اليوم / التاريخ', 'اسم المخدوم', 'المرحلة الدراسية', 'الخدمة', 'الحالة'];
  const rows: Array<Array<string>> = [];

  students.forEach((std) => {
    const stageLabel = std.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي';
    (std.recentAttendance || []).forEach((rec) => {
      const sess = normalizeSessionType(rec.sessionType);
      if (sessionFilter !== 'both' && sess !== sessionFilter) return;
      rows.push([
        formatIsoDateWithArabicDay(rec.date),
        std.name,
        stageLabel,
        getSessionLabel(sess),
        getAttendanceStatusLabel(rec.status),
      ]);
    });
  });

  rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1], 'ar'));
  return { headers, rows };
}

function styleRtlSheet(ws: XLSX.WorkSheet, headers: string[], rows: Array<Array<string | number>>) {
  ws['!views'] = [{ rightToLeft: true }];
  ws['!cols'] = headers.map((h, colIdx) => {
    let maxLen = h.length;
    rows.forEach((r) => {
      const val = String(r[colIdx] ?? '');
      if (val.length > maxLen) maxLen = val.length;
    });
    return { wch: Math.min(38, Math.max(12, maxLen + 4)) };
  });
}

export function exportAttendanceExcelWorkbook(options: {
  students: Student[];
  gradeFilter: 'all' | GradeLevel;
  sessionFilter: 'both' | AttendanceSessionType;
}): { rowCount: number; fileName: string } {
  const { students, gradeFilter, sessionFilter } = options;
  const filtered = students.filter((s) => gradeFilter === 'all' || s.grade === gradeFilter);

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const addMatrixSheet = (sheetTitle: string, sessionType: AttendanceSessionType) => {
    const { headers, rows } = buildMatrixSheetData(filtered, sessionType);
    const aoa: Array<Array<string | number>> = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    styleRtlSheet(ws, headers, rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  };

  if (sessionFilter === 'both' || sessionFilter === 'mass') {
    addMatrixSheet('حضور القداس', 'mass');
  }
  if (sessionFilter === 'both' || sessionFilter === 'sunday_school') {
    addMatrixSheet('حضور مدارس الأحد', 'sunday_school');
  }

  const detailed = buildDetailedLogRows(filtered, sessionFilter);
  const wsDetailed = XLSX.utils.aoa_to_sheet([detailed.headers, ...detailed.rows]);
  styleRtlSheet(wsDetailed, detailed.headers, detailed.rows);
  XLSX.utils.book_append_sheet(wb, wsDetailed, 'سجل الأيام التفصيلي');

  const todayStr = new Date().toISOString().split('T')[0];
  const gradeSlug =
    gradeFilter === 'first_primary'
      ? 'اولى_ابتدائي'
      : gradeFilter === 'second_primary'
      ? 'ثانية_ابتدائي'
      : 'اولى_وثانية';
  const sessionSlug =
    sessionFilter === 'mass'
      ? 'القداس'
      : sessionFilter === 'sunday_school'
      ? 'مدارس_الاحد'
      : 'القداس_ومدارس_الاحد';
  const fileName = `جدول_الحضور_${sessionSlug}_${gradeSlug}_${todayStr}.xlsx`;

  XLSX.writeFile(wb, fileName);
  return { rowCount: filtered.length, fileName };
}

// ==================== EXCEL / CSV STUDENT IMPORT PARSER ====================

export interface ParsedImportStudent {
  rowNumber: number;
  name: string;
  grade: GradeLevel;
  gender: Gender;
  className: string;
  birthDate: string;
  parentPhone: string;
  motherPhone: string;
  address: string;
  deaconOrChoir: 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد';
  healthNotes: string;
  spiritualNotes: string;
  isDuplicateWarning?: boolean;
}

const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1,
  فبراير: 2,
  مارس: 3,
  أبريل: 4,
  ابريل: 4,
  مايو: 5,
  يونيو: 6,
  يونيه: 6,
  يوليو: 7,
  يوليه: 7,
  أغسطس: 8,
  اغسطس: 8,
  سبتمبر: 9,
  أكتوبر: 10,
  اكتوبر: 10,
  نوفمبر: 11,
  ديسمبر: 12,
};

function normalizeHeaderText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/ـ+/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeArabicDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function normalizeEgyptianPhone(rawPhone: string): string {
  const digits = normalizeArabicDigits(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.length === 10 && /^1[0125]/.test(digits)) {
    return `0${digits}`;
  }
  return digits;
}

function extractPhones(rawCell: unknown): { parentPhone: string; motherPhone: string } {
  const normalized = normalizeArabicDigits(String(rawCell ?? ''));
  const parts = normalized
    .split(/[\n\r,،/;\\-]+/)
    .map((p) => normalizeEgyptianPhone(p))
    .filter((p) => p.length >= 8);

  return {
    parentPhone: parts[0] || '',
    motherPhone: parts[1] || '',
  };
}

function parseFlexibleBirthDate(rawCell: unknown): string {
  if (typeof rawCell === 'number' && Number.isFinite(rawCell) && rawCell > 20000 && rawCell < 80000) {
    const parsed = XLSX.SSF.parse_date_code(rawCell);
    if (parsed && parsed.y >= 1995 && parsed.y <= new Date().getFullYear()) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  const text = normalizeArabicDigits(String(rawCell ?? '')).trim();
  if (!text) return '';

  // ISO format YYYY-MM-DD
  const isoMatch = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or D/M/YYYY
  const dmyMatch = text.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    if (year >= 1995 && year <= new Date().getFullYear() && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Arabic verbal date: "يوم 14 شهر مايو سنة 2020" or "يوم 18 شهر 7 سنة 21"
  const arabicVerbal = text.match(/يوم\s*(\d{1,2})\s*(?:شهر)?\s*([^\s]+)\s*سنه?\s*(\d{2,4})/i) ||
    text.replace(/سنة/g, 'سنه').match(/يوم\s*(\d{1,2})\s*(?:شهر)?\s*([^\s]+)\s*سنه?\s*(\d{2,4})/i);
  if (arabicVerbal) {
    const day = Number(arabicVerbal[1]);
    const rawMonth = arabicVerbal[2].trim();
    const numericMonth = Number(rawMonth);
    const month = Number.isFinite(numericMonth) && numericMonth >= 1 && numericMonth <= 12
      ? numericMonth
      : ARABIC_MONTHS[rawMonth] || 0;
    let year = Number(arabicVerbal[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && year >= 1995 && year <= new Date().getFullYear()) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return '';
}

function parseGradeValue(raw: unknown, fallbackGrade: GradeLevel): GradeLevel {
  const s = normalizeHeaderText(raw);
  if (!s) return fallbackGrade;
  if (s.includes('ثان') || s.includes('تان') || s === '2' || s.includes('second')) {
    return 'second_primary';
  }
  if (s.includes('اول') || s === '1' || s.includes('first')) {
    return 'first_primary';
  }
  return fallbackGrade;
}

function parseGenderValue(raw: unknown): Gender {
  const s = normalizeHeaderText(raw);
  if (
    s.includes('انث') ||
    s.includes('بنت') ||
    s.includes('بنات') ||
    s === 'f' ||
    s === 'female' ||
    s === 'girl'
  ) {
    return 'girl';
  }
  return 'boy';
}

function parseDeaconValue(raw: unknown): 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد' {
  const s = normalizeHeaderText(raw);
  if (s.includes('شماس') && s.includes('كورال')) return 'شماس وكورال';
  if (s.includes('شماس')) return 'شماس';
  if (s.includes('كورال')) return 'كورال';
  return 'لا يوجد';
}

export async function parseStudentImportFile(
  file: File,
  defaultGrade: GradeLevel,
  existingStudents: Student[]
): Promise<ParsedImportStudent[]> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const isZipXlsx = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b; // PK
  const isOleXls =
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;
  const lowerName = file.name.toLowerCase();
  const isBinarySpreadsheet = isZipXlsx || isOleXls || lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls');

  let workbook: XLSX.WorkBook;
  if (isBinarySpreadsheet) {
    workbook = XLSX.read(buffer, { type: 'array' });
  } else {
    let textContent = '';
    try {
      textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      try {
        textContent = new TextDecoder('windows-1256').decode(bytes);
      } catch {
        textContent = new TextDecoder('utf-8').decode(bytes);
      }
    }
    textContent = textContent.replace(/^\uFEFF/, '');
    workbook = XLSX.read(textContent, { type: 'string' });
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('الملف لا يحتوي على أي أوراق بيانات صالحة');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, { header: 1, defval: '' });
  if (rawRows.length === 0) {
    throw new Error('الملف فارغ ولا يحتوي على بيانات مخدومين');
  }

  // Locate header row (first row containing "اسم" or "name")
  let headerRowIndex = rawRows.findIndex((row) =>
    row.some((cell) => {
      const h = normalizeHeaderText(cell);
      return h.includes('اسم') || h === 'name' || h.includes('المخدوم');
    })
  );
  if (headerRowIndex === -1) headerRowIndex = 0;

  const headerRow = rawRows[headerRowIndex].map((cell) => normalizeHeaderText(cell));

  const findCol = (matchers: Array<(h: string) => boolean>): number => {
    for (const matcher of matchers) {
      const idx = headerRow.findIndex(matcher);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const nameCol = findCol([
    (h) => h.includes('اسم المخدوم'),
    (h) => h === 'الاسم' || h === 'اسم' || h === 'name',
    (h) => h.includes('اسم'),
  ]);
  const phoneCol = findCol([
    (h) => h.includes('تليفون الاب') || h.includes('هاتف الاب') || h.includes('ولي الامر'),
    (h) => h.includes('تليفون') || h.includes('هاتف') || h.includes('موبايل') || h.includes('phone'),
  ]);
  const motherPhoneCol = findCol([
    (h) =>
      h.includes('تليفون الام') ||
      h.includes('هاتف الام') ||
      h.includes('موبايل الام') ||
      h.includes('رقم الام') ||
      h === 'الام',
  ]);
  const birthCol = findCol([
    (h) => h.includes('ميلاد') || h.includes('birth'),
  ]);
  const addressCol = findCol([
    (h) => h.includes('عنوان') || h.includes('سكن') || h.includes('address'),
  ]);
  const gradeCol = findCol([
    (h) => h.includes('السنه') || h.includes('المرحله') || h.includes('الصف') || h.includes('grade'),
  ]);
  const genderCol = findCol([
    (h) => h.includes('النوع') || h.includes('ذكر') || h.includes('انث') || h.includes('gender'),
  ]);
  const classCol = findCol([
    (h) => h.includes('الفصل') || h.includes('class'),
  ]);
  const deaconCol = findCol([
    (h) => h.includes('رتبه') || h.includes('شماس') || h.includes('كورال'),
  ]);
  const healthCol = findCol([
    (h) => h.includes('صحي') || h.includes('حساسيه') || h.includes('health'),
  ]);
  const spiritualCol = findCol([
    (h) => h.includes('روحي') || h.includes('ملاحظات') || h.includes('notes'),
  ]);

  if (nameCol === -1) {
    throw new Error('لم يتم العثور على عمود الاسم داخل ملف Excel / CSV');
  }

  const existingKeys = new Set(
    existingStudents.map((s) => normalizeHeaderText(s.name))
  );

  const results: ParsedImportStudent[] = [];
  for (let i = headerRowIndex + 1; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    if (!Array.isArray(row)) continue;

    const rawName = String(row[nameCol] ?? '').replace(/\s+/g, ' ').trim();
    if (!rawName) continue;
    const normName = normalizeHeaderText(rawName);
    if (normName === 'الاسم' || normName === 'اسم المخدوم' || normName === 'name') continue;

    const { parentPhone: mainPhone, motherPhone: extraPhone } =
      phoneCol !== -1 ? extractPhones(row[phoneCol]) : { parentPhone: '', motherPhone: '' };
    const explicitMotherPhone =
      motherPhoneCol !== -1 ? extractPhones(row[motherPhoneCol]).parentPhone : '';

    const grade = gradeCol !== -1 ? parseGradeValue(row[gradeCol], defaultGrade) : defaultGrade;
    const gender = genderCol !== -1 ? parseGenderValue(row[genderCol]) : 'boy';
    const birthDate = birthCol !== -1 ? parseFlexibleBirthDate(row[birthCol]) : '';
    const address =
      addressCol !== -1 ? String(row[addressCol] ?? '').replace(/\s+/g, ' ').trim() : '';
    const customClass =
      classCol !== -1 ? String(row[classCol] ?? '').replace(/\s+/g, ' ').trim() : '';
    const defaultClassName =
      grade === 'first_primary' ? 'فصل أولى - الملاك ميخائيل' : 'فصل ثانية - الملاك ميخائيل';

    results.push({
      rowNumber: i + 1,
      name: rawName,
      grade,
      gender,
      className: customClass || defaultClassName,
      birthDate,
      parentPhone: mainPhone || '01000000000',
      motherPhone: explicitMotherPhone || extraPhone,
      address: address || 'المعراج - المعادي',
      deaconOrChoir: deaconCol !== -1 ? parseDeaconValue(row[deaconCol]) : 'لا يوجد',
      healthNotes: healthCol !== -1 ? String(row[healthCol] ?? '').trim() : '',
      spiritualNotes: spiritualCol !== -1 ? String(row[spiritualCol] ?? '').trim() : '',
      isDuplicateWarning: existingKeys.has(normName),
    });
  }

  return results;
}
