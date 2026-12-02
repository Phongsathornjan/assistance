import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  calendarGrid,
  eachDay,
  endOfMonth,
  endOfWeek,
  formatDateKeyInTimezone,
  formatDateShort,
  formatHours,
  formatMonthHeading,
  formatTimeInTimezone,
  formatTimeRange,
  formatTimeThai,
  isDateString,
  isTimeString,
  minutesBetweenTimes,
  relativeDayLabel,
  startOfMonth,
  startOfWeek,
  todayInTimezone,
  weekdayOf,
  zonedDateTimeToUtc,
} from "@/lib/datetime";

const TZ = "Asia/Bangkok";

describe("timezone conversion", () => {
  it("แปลงเวลา Bangkok เป็น UTC", () => {
    const utc = zonedDateTimeToUtc("2026-12-02", "17:00", TZ);
    expect(utc.toISOString()).toBe("2026-12-02T10:00:00.000Z");
  });

  it("แปลงกลับเป็นเวลา local ได้", () => {
    const utc = zonedDateTimeToUtc("2026-12-31", "23:30", TZ);
    expect(formatTimeInTimezone(utc.toISOString(), TZ)).toBe("23:30");
    expect(formatDateKeyInTimezone(utc.toISOString(), TZ)).toBe("2026-12-31");
    expect(
      formatTimeRange(utc.toISOString(), utc.toISOString(), TZ),
    ).toBe("23:30–23:30");
  });

  it("today อยู่ในรูป YYYY-MM-DD", () => {
    expect(todayInTimezone(TZ)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("date helpers", () => {
  it("ตรวจรูปแบบวันที่และเวลา", () => {
    expect(isDateString("2026-02-28")).toBe(true);
    expect(isDateString("2026-02-30")).toBe(false);
    expect(isDateString("02/12/2026")).toBe(false);
    expect(isTimeString("09:05")).toBe(true);
    expect(isTimeString("24:00")).toBe(false);
  });

  it("คำนวณสัปดาห์โดยเริ่มวันจันทร์", () => {
    expect(weekdayOf("2026-12-02")).toBe(3);
    expect(startOfWeek("2026-12-02")).toBe("2026-11-30");
    expect(endOfWeek("2026-12-02")).toBe("2026-12-06");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("คำนวณเดือน", () => {
    expect(startOfMonth("2026-12-02")).toBe("2026-12-01");
    expect(endOfMonth("2026-02-10")).toBe("2026-02-28");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-01");
  });

  it("สร้าง grid ปฏิทินเริ่มวันจันทร์และครบสัปดาห์", () => {
    const december = calendarGrid("2026-12-15");
    expect(december.from).toBe("2026-11-30");
    expect(december.to).toBe("2027-01-03");
    expect(december.days).toHaveLength(35);
    expect(december.days[0]).toBe("2026-11-30");
    expect(december.days.at(-1)).toBe("2027-01-03");
    expect(weekdayOf(december.days[0])).toBe(1);
    expect(weekdayOf(december.days.at(-1) ?? "")).toBe(0);

    const february = calendarGrid("2027-02-10");
    expect(february.from).toBe("2027-02-01");
    expect(february.to).toBe("2027-02-28");
    expect(february.days).toHaveLength(28);
  });

  it("สร้างช่วงวันและคำนวณนาที", () => {
    expect(eachDay("2026-12-01", "2026-12-03")).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    expect(minutesBetweenTimes("17:00", "18:30")).toBe(90);
  });
});

describe("display helpers", () => {
  it("แสดงชื่อวันที่ภาษาไทย", () => {
    expect(formatDateShort("2026-12-02")).toContain("ธ.ค.");
    expect(formatMonthHeading("2026-12-02")).toBe("ธันวาคม 2569");
  });

  it("แสดงป้ายวันแบบสัมพัทธ์", () => {
    expect(relativeDayLabel("2026-12-02", "2026-12-02")).toBe("วันนี้");
    expect(relativeDayLabel("2026-12-03", "2026-12-02")).toBe("พรุ่งนี้");
    expect(relativeDayLabel("2026-12-01", "2026-12-02")).toBe("เมื่อวาน");
    expect(relativeDayLabel("2026-12-09", "2026-12-02")).toBeNull();
  });

  it("formatHours แสดงทศนิยมเมื่อไม่เต็มชั่วโมง", () => {
    expect(formatHours(90)).toBe("1.5 ชม.");
    expect(formatHours(120)).toBe("2 ชม.");
    expect(formatHours(0)).toBe("0 ชม.");
  });

  it("formatTimeThai แสดงเวลาแบบ 24 ชั่วโมง", () => {
    expect(formatTimeThai("16:00")).toBe("16.00");
    expect(formatTimeThai("09:05")).toBe("09.05");
    expect(formatTimeThai("24:00")).toBe("—");
  });
});
