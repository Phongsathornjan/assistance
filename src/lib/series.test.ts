import { describe, expect, it } from "vitest";
import {
  allocatePackage,
  computeSeriesPricing,
  listOccurrenceDates,
} from "@/lib/series";

const baseSpec = {
  weekday: 0,
  startDate: "2026-11-01",
  endDate: "2026-12-20",
  startTime: "10:00",
  endTime: "12:00",
  priceType: "package" as const,
  priceAmountSatang: 800000,
};

describe("listOccurrenceDates", () => {
  it("สร้าง occurrence ทุกวันอาทิตย์ 8 ครั้ง", () => {
    const dates = listOccurrenceDates(baseSpec);
    expect(dates).toHaveLength(8);
    expect(dates[0]).toBe("2026-11-01");
    expect(dates[7]).toBe("2026-12-20");
  });

  it("รองรับวันเริ่ม = วันสิ้นสุด", () => {
    expect(
      listOccurrenceDates({
        weekday: 0,
        startDate: "2026-11-01",
        endDate: "2026-11-01",
      }),
    ).toEqual(["2026-11-01"]);
  });

  it("คืน array ว่างเมื่อวันที่ไม่ตรงกับ weekday", () => {
    expect(
      listOccurrenceDates({
        weekday: 0,
        startDate: "2026-11-02",
        endDate: "2026-11-03",
      }),
    ).toEqual([]);
  });

  it("คืน array ว่างเมื่อช่วงวันที่กลับกัน", () => {
    expect(
      listOccurrenceDates({
        weekday: 0,
        startDate: "2026-12-20",
        endDate: "2026-11-01",
      }),
    ).toEqual([]);
  });
});

describe("allocatePackage", () => {
  it("หารลงตัว", () => {
    expect(allocatePackage(800000, 8)).toEqual(Array(8).fill(100000));
  });

  it("กระจายเศษให้ผลรวมเท่าเดิม", () => {
    const parts = allocatePackage(100000, 3);
    expect(parts).toEqual([33334, 33333, 33333]);
    expect(parts.reduce((sum, value) => sum + value, 0)).toBe(100000);
  });

  it("คืน array ว่างเมื่อจำนวนครั้งเป็น 0", () => {
    expect(allocatePackage(1000, 0)).toEqual([]);
  });
});

describe("computeSeriesPricing", () => {
  it("package 8000 / 8 ครั้ง / 2 ชม. → 500 ต่อชั่วโมง, 1000 ต่อครั้ง", () => {
    const pricing = computeSeriesPricing(baseSpec);
    expect(pricing.occurrenceCount).toBe(8);
    expect(pricing.hoursPerSession).toBe(2);
    expect(pricing.pricePerHourSatang).toBe(50000);
    expect(pricing.perOccurrenceSatang).toEqual(Array(8).fill(100000));
    expect(pricing.totalSatang).toBe(800000);
  });

  it("per_hour คำนวณตามเวลาจริงและรองรับเศษนาที", () => {
    const pricing = computeSeriesPricing({
      ...baseSpec,
      priceType: "per_hour",
      startTime: "17:00",
      endTime: "18:30",
      priceAmountSatang: 50000,
    });
    expect(pricing.perOccurrenceSatang[0]).toBe(75000);
    expect(pricing.totalSatang).toBe(600000);
    expect(pricing.pricePerHourSatang).toBe(50000);
  });

  it("คืนค่าศูนย์เมื่อช่วงวันที่ไม่มี occurrence", () => {
    const pricing = computeSeriesPricing({
      ...baseSpec,
      startDate: "2026-11-02",
      endDate: "2026-11-03",
    });
    expect(pricing.occurrenceCount).toBe(0);
    expect(pricing.totalSatang).toBe(0);
    expect(pricing.perOccurrenceSatang).toEqual([]);
  });

  it("คืนค่าศูนย์เมื่อเวลากลับกัน", () => {
    const pricing = computeSeriesPricing({
      ...baseSpec,
      startTime: "12:00",
      endTime: "10:00",
    });
    expect(pricing.minutesPerSession).toBe(0);
    expect(pricing.perOccurrenceSatang).toEqual([]);
  });
});
