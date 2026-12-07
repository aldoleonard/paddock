export const WIB_TIMEZONE = "Asia/Jakarta";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface WibParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dayOfWeek: number; // 0 = Minggu, 6 = Sabtu
}

/**
 * Konversi Date (UTC) ke komponen kalender WIB (UTC+7 tanpa DST).
 */
export function getWibParts(date: Date): WibParts {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const MONTH_NAMES_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

/**
 * Format tanggal WIB sebagai YYYY-MM-DD (untuk ISO/input/storage).
 */
export function formatWibDate(date: Date): string {
  const p = getWibParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Format tanggal WIB ramah baca panjang (contoh: "5 Desember 2026").
 */
export function formatWibDateLong(date: Date): string {
  const p = getWibParts(date);
  return `${p.day} ${MONTH_NAMES_ID[p.month - 1]} ${p.year}`;
}

/**
 * Format tanggal WIB ramah baca ringkas agar tidak meluap 2 baris di card/tabel (contoh: "5 Des 2026").
 */
export function formatWibDateShort(date: Date): string {
  const p = getWibParts(date);
  return `${p.day} ${MONTH_NAMES_SHORT_ID[p.month - 1]} ${p.year}`;
}

/**
 * Format jam WIB sebagai HH:mm.
 */
export function formatWibTime(date: Date): string {
  const p = getWibParts(date);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

export function formatWibDateTime(date: Date): string {
  return `${formatWibDate(date)} ${formatWibTime(date)} WIB`;
}

export function formatWibDateTimeLong(date: Date): string {
  return `${formatWibDateLong(date)}, ${formatWibTime(date)} WIB`;
}

export function formatWibDateTimeShort(date: Date): string {
  return `${formatWibDateShort(date)}, ${formatWibTime(date)} WIB`;
}

/**
 * Bangun Date UTC dari tanggal YYYY-MM-DD dan jam HH:mm dalam WIB.
 * Mendukung "24:00" sebagai 00:00 hari berikutnya.
 */
export function wibDateAt(dateStr: string, timeStr: string): Date {
  const [yStr, mStr, dStr] = dateStr.split("-");
  const [hStr, minStr] = timeStr.split(":");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute)
  ) {
    throw new Error(`Invalid WIB date/time: ${dateStr} ${timeStr}`);
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) - WIB_OFFSET_MS;
  return new Date(utcMs);
}

/**
 * Sabtu (6) & Minggu (0) = WEEKEND, selain itu WEEKDAY (berdasarkan waktu WIB).
 */
export function dayTypeOf(date: Date): "WEEKDAY" | "WEEKEND" {
  const { dayOfWeek } = getWibParts(date);
  return dayOfWeek === 0 || dayOfWeek === 6 ? "WEEKEND" : "WEEKDAY";
}

export function operatingWindow(
  dateStr: string,
  openTime = "10:00",
  closeTime = "24:00",
): { openAt: Date; closeAt: Date } {
  const openAt = wibDateAt(dateStr, openTime);
  const closeAt = wibDateAt(dateStr, closeTime);
  return { openAt, closeAt };
}

export function floorToSlot(date: Date, granularityMinutes = 30): Date {
  const stepMs = granularityMinutes * 60_000;
  const wibMs = date.getTime() + WIB_OFFSET_MS;
  const floored = Math.floor(wibMs / stepMs) * stepMs;
  return new Date(floored - WIB_OFFSET_MS);
}

export function ceilToSlot(date: Date, granularityMinutes = 30): Date {
  const stepMs = granularityMinutes * 60_000;
  const wibMs = date.getTime() + WIB_OFFSET_MS;
  const ceiled = Math.ceil(wibMs / stepMs) * stepMs;
  return new Date(ceiled - WIB_OFFSET_MS);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}
