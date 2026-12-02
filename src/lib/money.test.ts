import { describe, expect, it } from "vitest";
import {
  bahtToSatang,
  calcScheduleRevenueSatang,
  formatBaht,
  satangToBaht,
  satangToBahtInput,
} from "@/lib/money";

describe("bahtToSatang", () => {
  it("แปลงบาทเป็นสตางค์ด้วย integer", () => {
    expect(bahtToSatang(500)).toBe(50000);
    expect(bahtToSatang("500")).toBe(50000);
    expect(bahtToSatang("1,250.50")).toBe(125050);
    expect(bahtToSatang("0.01")).toBe(1);
    expect(bahtToSatang("")).toBeNaN();
    expect(bahtToSatang("abc")).toBeNaN();
    expect(bahtToSatang(Number.NaN)).toBeNaN();
  });

  it("ปัดเศษทศนิยมเกินสองตำแหน่ง", () => {
    expect(bahtToSatang("10.005")).toBe(1001);
    expect(bahtToSatang(10.004)).toBe(1000);
  });
});

describe("formatBaht", () => {
  it("แสดงเงินบาทพร้อมสัญลักษณ์", () => {
    expect(formatBaht(0)).toBe("฿0");
    expect(formatBaht(50000)).toBe("฿500");
    expect(formatBaht(125050)).toBe("฿1,250.50");
    expect(formatBaht(50000, false)).toBe("500");
  });

  it("แสดง input โดยไม่มี comma", () => {
    expect(satangToBahtInput(50000)).toBe("500");
    expect(satangToBahtInput(125050)).toBe("1250.50");
    expect(satangToBaht(50000)).toBe(500);
  });
});

describe("calcScheduleRevenueSatang", () => {
  it("per_hour 1.5 ชม. ราคา 500 → 750", () => {
    expect(calcScheduleRevenueSatang("per_hour", 50000, 90)).toBe(75000);
  });

  it("per_session ไม่ขึ้นกับเวลา", () => {
    expect(calcScheduleRevenueSatang("per_session", 80000, 30)).toBe(80000);
  });

  it("package ใช้ยอดต่อ occurrence ตรง ๆ", () => {
    expect(calcScheduleRevenueSatang("package", 100000, 120)).toBe(100000);
  });

  it("คืน 0 เมื่อข้อมูลไม่ถูกต้อง", () => {
    expect(calcScheduleRevenueSatang("per_hour", 50000, 0)).toBe(0);
    expect(calcScheduleRevenueSatang("per_hour", Number.NaN, 60)).toBe(0);
  });
});
