import type { PriceType } from "@/types";

export const SATANG_PER_BAHT = 100;

/**
 * แปลงบาท (string/number ที่ผู้ใช้กรอก) เป็น integer สตางค์
 * คืน NaN เมื่อค่าไม่ใช่ตัวเลข เพื่อให้ validation จับ error ต่อ
 */
export function bahtToSatang(value: string | number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return Number.NaN;
    return Math.round(value * SATANG_PER_BAHT);
  }
  const cleaned = value.replace(/,/g, "").trim();
  if (cleaned === "" || !/^-?\d*(\.\d*)?$/.test(cleaned)) return Number.NaN;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return Number.NaN;
  return Math.round(parsed * SATANG_PER_BAHT);
}

export function satangToBaht(satang: number): number {
  return satang / SATANG_PER_BAHT;
}

/** แสดงจำนวนเงินแบบมี comma และทศนิยมเฉพาะเมื่อจำเป็น (หน่วยบาท) */
export function formatBaht(satang: number, withSymbol = true): string {
  const safe = Number.isFinite(satang) ? satang : 0;
  const baht = safe / SATANG_PER_BAHT;
  const hasFraction = Math.round(safe) % SATANG_PER_BAHT !== 0;
  const formatted = baht.toLocaleString("th-TH", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return withSymbol ? `฿${formatted}` : formatted;
}

/** แสดงจำนวนเงินสำหรับ input (ไม่มี comma, ไม่มีสัญลักษณ์) */
export function satangToBahtInput(satang: number): string {
  if (!Number.isFinite(satang)) return "";
  return (satang / SATANG_PER_BAHT).toFixed(2).replace(/\.00$/, "");
}

/**
 * รายได้ของตารางเดียว
 * - per_hour: ราคาต่อชั่วโมง × ชั่วโมงจริง (ปัดเศษครั้งเดียว)
 * - per_session / package: จำนวนเงินที่ถูกกำหนดไว้ต่อ occurrence
 */
export function calcScheduleRevenueSatang(
  priceType: PriceType,
  priceAmountSatang: number,
  minutes: number,
): number {
  if (!Number.isFinite(priceAmountSatang) || !Number.isFinite(minutes)) return 0;
  if (priceType === "per_hour") {
    if (minutes <= 0) return 0;
    return Math.round((priceAmountSatang * minutes) / 60);
  }
  return Math.round(priceAmountSatang);
}
