import { describe, expect, it } from "vitest";
import { zonedDateTimeToUtc } from "@/lib/datetime";
import { insertSchedule } from "@/server/repositories/schedule-repository";
import {
  getRevenueSummary,
  studentStats,
  summarizeSchedules,
  withRevenue,
} from "@/server/services/revenue-service";
import { makeDb, makeStudent, makeUser } from "@/test/helpers";
import type { Queryable } from "@/server/db/schema";

const TZ = "Asia/Bangkok";

async function setup() {
  const db = makeDb();
  const user = await makeUser(db);
  const student = await makeStudent(db, user.id);
  return { db, user, student };
}

function addSchedule(
  db: Queryable,
  userId: string,
  studentId: string,
  date: string,
  startTime: string,
  endTime: string,
  priceType: "per_hour" | "per_session" | "package",
  priceAmountSatang: number,
  status: "scheduled" | "cancelled" = "scheduled",
) {
  return insertSchedule(
    {
      userId,
      studentId,
      title: "ทดสอบ",
      startAt: zonedDateTimeToUtc(date, startTime, TZ).toISOString(),
      endAt: zonedDateTimeToUtc(date, endTime, TZ).toISOString(),
      priceType,
      priceAmountSatang,
      status,
    },
    db,
  );
}

describe("withRevenue / summarizeSchedules", () => {
  it("คำนวณรายได้ตามประเภทและตัด cancelled ออก", async () => {
    const { db, user, student } = await setup();
    const hourly = await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-02",
      "17:00",
      "18:30",
      "per_hour",
      50000,
    );
    const session = await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-03",
      "10:00",
      "11:00",
      "per_session",
      80000,
    );
    const cancelled = await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-04",
      "10:00",
      "11:00",
      "per_hour",
      50000,
      "cancelled",
    );

    expect(withRevenue(hourly).revenueSatang).toBe(75000);
    expect(withRevenue(hourly).minutes).toBe(90);

    const summary = summarizeSchedules([hourly, session, cancelled]);
    expect(summary.revenueSatang).toBe(155000);
    expect(summary.minutes).toBe(150);
    expect(summary.sessionCount).toBe(2);
    expect(summary.scheduledCount).toBe(2);
    expect(summary.cancelledCount).toBe(1);
  });
});

describe("getRevenueSummary", () => {
  it("กรองตามช่วงวันที่ใน timezone และแยกตามวัน/นักเรียน", async () => {
    const { db, user, student } = await setup();
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-01",
      "09:00",
      "10:30",
      "per_hour",
      50000,
    );
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-01",
      "13:00",
      "14:00",
      "per_session",
      50000,
      "cancelled",
    );
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-11-30",
      "23:00",
      "23:30",
      "per_hour",
      50000,
    );
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-31",
      "23:00",
      "23:30",
      "per_hour",
      60000,
    );

    const summary = await getRevenueSummary(
      user.id,
      { from: "2026-12-01", to: "2026-12-31" },
      TZ,
      db,
    );

    expect(summary.revenueSatang).toBe(105000);
    expect(summary.sessionCount).toBe(2);
    expect(summary.cancelledCount).toBe(1);
    expect(summary.minutes).toBe(120);
    expect(summary.byDay.map((day) => day.date)).toEqual([
      "2026-12-01",
      "2026-12-31",
    ]);
    expect(summary.byStudent).toHaveLength(1);
    expect(summary.byStudent[0].revenueSatang).toBe(105000);
  });

  it("กรองตามนักเรียน", async () => {
    const { db, user, student } = await setup();
    const other = await makeStudent(db, user.id, "น้องฟ้า");
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-02",
      "09:00",
      "10:00",
      "per_session",
      50000,
    );
    await addSchedule(
      db,
      user.id,
      other.id,
      "2026-12-02",
      "11:00",
      "12:00",
      "per_session",
      70000,
    );

    const summary = await getRevenueSummary(
      user.id,
      { from: "2026-12-02", to: "2026-12-02", studentId: student.id },
      TZ,
      db,
    );
    expect(summary.revenueSatang).toBe(50000);
    expect(summary.byStudent[0].studentId).toBe(student.id);
  });

  it("studentStats รวมเฉพาะ scheduled", async () => {
    const { db, user, student } = await setup();
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-02",
      "09:00",
      "10:00",
      "per_hour",
      50000,
    );
    await addSchedule(
      db,
      user.id,
      student.id,
      "2026-12-03",
      "09:00",
      "10:00",
      "per_hour",
      50000,
      "cancelled",
    );
    const stats = await studentStats(user.id, db);
    expect(stats.get(student.id)?.sessionCount).toBe(1);
    expect(stats.get(student.id)?.revenueSatang).toBe(50000);
  });
});
