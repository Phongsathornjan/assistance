export const DEFAULT_TIMEZONE = "Asia/Bangkok";

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  };
}

function getOffsetMs(timestamp: number, timeZone: string): number {
  const parts = getZonedParts(new Date(timestamp), timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - timestamp;
}

/** แปลงวันเวลา local (ตาม timezone ผู้ใช้) เป็น Date (UTC) */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_TIMEZONE,
): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstOffset = getOffsetMs(guess, timeZone);
  let timestamp = guess - firstOffset;
  const secondOffset = getOffsetMs(timestamp, timeZone);
  timestamp = guess - secondOffset;
  return new Date(timestamp);
}

export function isDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isTimeString(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hour, minute] = value.split(":").map(Number);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export function toDateString(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayInTimezone(timeZone: string = DEFAULT_TIMEZONE): string {
  const parts = getZonedParts(new Date(), timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

export function diffDays(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}

/** 0 = อาทิตย์, 1 = จันทร์ ... 6 = เสาร์ */
export function weekdayOf(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function startOfWeek(dateStr: string): string {
  const weekday = weekdayOf(dateStr);
  const offset = (weekday + 6) % 7; // จันทร์เป็นวันแรก
  return addDays(dateStr, -offset);
}

export function endOfWeek(dateStr: string): string {
  return addDays(startOfWeek(dateStr), 6);
}

export function startOfMonth(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

export function endOfMonth(dateStr: string): string {
  const [year, month] = dateStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${dateStr.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`;
}

export function addMonths(dateStr: string, months: number): string {
  const [year, month] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  return toDateString(date);
}

export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 400) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

/**
 * ช่วงวันสำหรับ grid ปฏิทินรายเดือน (เริ่มวันจันทร์)
 * คืนวันแรก–วันสุดท้ายของสัปดาห์หัว/ท้ายเดือน และรายการวันทั้งหมด (คูณ 7 เสมอ)
 */
export function calendarGrid(dateStr: string): {
  from: string;
  to: string;
  days: string[];
} {
  const from = startOfWeek(startOfMonth(dateStr));
  const to = endOfWeek(endOfMonth(dateStr));
  return { from, to, days: eachDay(from, to) };
}

export function timeToMinutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function minutesBetweenTimes(startTime: string, endTime: string): number {
  return timeToMinutes(endTime) - timeToMinutes(startTime);
}

export function formatDateKeyInTimezone(
  iso: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const parts = getZonedParts(new Date(iso), timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function formatTimeInTimezone(
  iso: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const parts = getZonedParts(new Date(iso), timeZone);
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

export function formatTimeRange(
  startIso: string,
  endIso: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return `${formatTimeInTimezone(startIso, timeZone)}–${formatTimeInTimezone(endIso, timeZone)}`;
}

/** แสดงเวลาแบบ 24 ชั่วโมงสไตล์ไทย เช่น 16:00 → "16.00" */
export function formatTimeThai(time: string): string {
  if (!isTimeString(time)) return "—";
  return time.replace(":", ".");
}

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_WEEKDAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const THAI_WEEKDAYS_FULL = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];

export function formatDateShort(dateStr: string): string {
  if (!isDateString(dateStr)) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  return `${day} ${THAI_MONTHS_SHORT[month - 1]} ${year + 543}`;
}

export function formatDateMedium(dateStr: string): string {
  if (!isDateString(dateStr)) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  return `${day} ${THAI_MONTHS_SHORT[month - 1]} ${String(year + 543).slice(-2)}`;
}

export function formatDateWeekday(dateStr: string): string {
  if (!isDateString(dateStr)) return "—";
  return `${THAI_WEEKDAYS_SHORT[weekdayOf(dateStr)]} ${formatDateShort(dateStr)}`;
}

export function weekdayShort(weekday: number): string {
  return THAI_WEEKDAYS_SHORT[weekday] ?? "";
}

export function weekdayFull(weekday: number): string {
  return THAI_WEEKDAYS_FULL[weekday] ?? "";
}

export function relativeDayLabel(
  dateStr: string,
  today: string,
): string | null {
  if (dateStr === today) return "วันนี้";
  if (dateStr === addDays(today, 1)) return "พรุ่งนี้";
  if (dateStr === addDays(today, -1)) return "เมื่อวาน";
  return null;
}

export function formatHours(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 ชม.";
  const hours = minutes / 60;
  const rounded = Math.round(hours * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)} ชม.`;
}

/** ใช้สำหรับแสดงวันที่แบบยาวบนหัวข้อหน้า */
export function formatDateHeading(dateStr: string): string {
  if (!isDateString(dateStr)) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  return `${THAI_WEEKDAYS_FULL[weekdayOf(dateStr)]}ที่ ${day} ${THAI_MONTHS_SHORT[month - 1]} ${year + 543}`;
}

export function formatMonthHeading(dateStr: string): string {
  if (!isDateString(dateStr)) return "—";
  const [year, month] = dateStr.split("-").map(Number);
  return `${THAI_MONTHS_FULL[month - 1]} ${year + 543}`;
}

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  return isTimeString(startTime) && isTimeString(endTime) && timeToMinutes(endTime) > timeToMinutes(startTime);
}
