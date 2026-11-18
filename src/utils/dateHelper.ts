import { MonthlySchedule, MonthlyVisitationSchedule } from '../types';

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS: Record<string, number> = {
  'يناير': 1,
  'فبراير': 2,
  'مارس': 3,
  'أبريل': 4,
  'ابريل': 4,
  'مايو': 5,
  'يونيو': 6,
  'يوليو': 7,
  'أغسطس': 8,
  'اغسطس': 8,
  'سبتمبر': 9,
  'أكتوبر': 10,
  'اكتوبر': 10,
  'نوفمبر': 11,
  'ديسمبر': 12,
};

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

/**
 * Returns today's calendar date in local timezone formatted as YYYY-MM-DD.
 */
export function getTodayLocalIsoDate(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats an ISO date (YYYY-MM-DD) into a readable Arabic weekday + date string,
 * e.g. "2026-11-20" -> "الجمعة 20 نوفمبر 2026".
 */
export function formatArabicDateLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const localDate = new Date(y, m - 1, d);
  if (isNaN(localDate.getTime())) return isoDate;

  const weekday = ARABIC_WEEKDAYS[localDate.getDay()];
  const monthName = ARABIC_MONTH_NAMES[m - 1] || '';
  return `${weekday} ${d} ${monthName} ${y}`;
}

export function formatArabicMonthLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const now = new Date();
    return `${ARABIC_MONTH_NAMES[now.getMonth()] || ''} ${now.getFullYear()}`;
  }
  const [y, m] = isoDate.split('-').map((n) => parseInt(n, 10));
  return `${ARABIC_MONTH_NAMES[m - 1] || ''} ${y}`;
}

/**
 * Calculates the ISO date (YYYY-MM-DD) of an upcoming Friday.
 * offsetWeeks = 0 gives the nearest upcoming Friday (or today if today is Friday).
 */
export function getUpcomingFridayIso(offsetWeeks = 0, referenceDate: Date = new Date()): string {
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const currentDay = base.getDay(); // 5 = Friday
  const daysUntilFriday = (5 - currentDay + 7) % 7;
  base.setDate(base.getDate() + daysUntilFriday + offsetWeeks * 7);
  return getTodayLocalIsoDate(base);
}

/**
 * Parses either an ISO string ("2026-11-13") or an Arabic date string
 * ("الجمعة 13 نوفمبر 2026") into "YYYY-MM-DD".
 */
export function parseArabicDateToIso(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();

  // Direct ISO match YYYY-MM-DD
  const isoMatch = trimmed.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Arabic format e.g. "الجمعة 13 نوفمبر 2026"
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

/**
 * Returns true strictly when the schedule calendar date is earlier than today's local date.
 * Example: schedule date = "2026-11-13" (Friday), today = "2026-11-14" (Saturday) -> true (expired & deleted).
 * Example: schedule date = "2026-11-14", today = "2026-11-14" -> false (stays active all day).
 */
export function isDateExpired(
  isoDate?: string,
  fallbackDateStr?: string,
  referenceDate: Date = new Date()
): boolean {
  const resolved = (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : null) || parseArabicDateToIso(fallbackDateStr);
  if (!resolved) return false;
  const todayIso = getTodayLocalIsoDate(referenceDate);
  return resolved < todayIso;
}

/**
 * Automatically removes any weekly Sunday School schedules whose calendar date has passed.
 */
export function pruneExpiredMonthlySchedules(
  schedules: MonthlySchedule[],
  referenceDate: Date = new Date()
): { schedules: MonthlySchedule[]; removedCount: number } {
  let removedCount = 0;
  const next = schedules.map((sch) => {
    const validWeeks = sch.weeks.filter((w) => {
      const expired = isDateExpired(w.isoDate, w.date, referenceDate);
      if (expired) removedCount += 1;
      return !expired;
    });
    return validWeeks.length === sch.weeks.length
      ? sch
      : { ...sch, weeks: validWeeks };
  });

  return { schedules: next, removedCount };
}

/**
 * Visitation schedules are fixed/permanent; return unchanged without date pruning.
 */
export function pruneExpiredVisitationSchedules(
  schedules: MonthlyVisitationSchedule[]
): { schedules: MonthlyVisitationSchedule[]; removedCount: number } {
  return { schedules, removedCount: 0 };
}
