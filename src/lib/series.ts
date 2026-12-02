import { addDays, minutesBetweenTimes, weekdayOf } from "@/lib/datetime";
import type { PriceType } from "@/types";

export interface SeriesSpec {
  weekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  priceType: PriceType;
  priceAmountSatang: number;
}

export interface SeriesPricing {
  dates: string[];
  occurrenceCount: number;
  minutesPerSession: number;
  hoursPerSession: number;
  pricePerHourSatang: number;
  perOccurrenceSatang: number[];
  totalSatang: number;
}

/** รายการวันที่ของทุก occurrence ตาม weekday + ช่วงวันที่ (รวมหัวท้าย) */
export function listOccurrenceDates(spec: {
  weekday: number;
  startDate: string;
  endDate: string;
}): string[] {
  const { weekday, startDate, endDate } = spec;
  if (!startDate || !endDate || startDate > endDate) return [];
  const dates: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= endDate && guard < 1000) {
    if (weekdayOf(cursor) === weekday) dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

/**
 * กระจายราคาเหมาให้ occurrence ทุกตัว โดยผลรวมเท่ากับราคาเหมาเป๊ะ
 * base = floor(total / count) แล้วแจกเศษ 1 สตางค์ให้ occurrence แรก ๆ
 */
export function allocatePackage(
  totalSatang: number,
  occurrenceCount: number,
): number[] {
  if (occurrenceCount <= 0) return [];
  const total = Math.max(0, Math.round(totalSatang));
  const base = Math.floor(total / occurrenceCount);
  const remainder = total - base * occurrenceCount;
  return Array.from({ length: occurrenceCount }, (_, index) =>
    index < remainder ? base + 1 : base,
  );
}

/** คำนวณจำนวนครั้ง ราคาต่อชั่วโมง และราคาต่อ occurrence ของ series */
export function computeSeriesPricing(spec: SeriesSpec): SeriesPricing {
  const dates = listOccurrenceDates(spec);
  const minutesPerSession = minutesBetweenTimes(spec.startTime, spec.endTime);
  const occurrenceCount = dates.length;
  const totalSatang = Math.max(0, Math.round(spec.priceAmountSatang));

  if (occurrenceCount === 0 || minutesPerSession <= 0) {
    return {
      dates,
      occurrenceCount,
      minutesPerSession: Math.max(0, minutesPerSession),
      hoursPerSession: Math.max(0, minutesPerSession) / 60,
      pricePerHourSatang: 0,
      perOccurrenceSatang: [],
      totalSatang: 0,
    };
  }

  const hoursPerSession = minutesPerSession / 60;

  if (spec.priceType === "package") {
    const perOccurrenceSatang = allocatePackage(totalSatang, occurrenceCount);
    const pricePerHourSatang = Math.round(
      totalSatang / (occurrenceCount * hoursPerSession),
    );
    return {
      dates,
      occurrenceCount,
      minutesPerSession,
      hoursPerSession,
      pricePerHourSatang,
      perOccurrenceSatang,
      totalSatang,
    };
  }

  const perSession = Math.round((totalSatang * minutesPerSession) / 60);
  return {
    dates,
    occurrenceCount,
    minutesPerSession,
    hoursPerSession,
    pricePerHourSatang: totalSatang,
    perOccurrenceSatang: Array.from(
      { length: occurrenceCount },
      () => perSession,
    ),
    totalSatang: perSession * occurrenceCount,
  };
}
