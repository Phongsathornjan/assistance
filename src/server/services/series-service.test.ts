import { describe, expect, it } from "vitest";
import { zonedDateTimeToUtc } from "@/lib/datetime";
import { insertSchedule } from "@/server/repositories/schedule-repository";
import {
  createSeriesForUser,
  getSeriesDetail,
  updateSeriesForUser,
} from "@/server/services/series-service";
import { cancelScheduleForUser } from "@/server/services/schedule-service";
import { errorCode, makeDb, makeStudent, makeUser } from "@/test/helpers";

const TZ = "Asia/Bangkok";

const seriesInput = (studentId: string) => ({
  studentId,
  title: "คลาสคณิต ม.3",
  weekday: 0,
  startDate: "2026-11-01",
  endDate: "2026-12-20",
  startTime: "10:00",
  endTime: "12:00",
  priceType: "package" as const,
  priceAmountSatang: 800000,
});

describe("createSeriesForUser", () => {
  it("สร้าง 8 occurrences และกระจายราคาเหมาเท่าเดิม", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);

    const detail = await createSeriesForUser(user, seriesInput(student.id), db);
    expect(detail.occurrences).toHaveLength(8);
    expect(detail.series.occurrenceCount).toBe(8);
    expect(detail.series.hoursPerSession).toBe(2);
    expect(detail.series.pricePerHourSatang).toBe(50000);
    expect(
      detail.occurrences.reduce((sum, item) => sum + item.revenueSatang, 0),
    ).toBe(800000);
    expect(
      detail.occurrences.every((item) => item.seriesId === detail.series.id),
    ).toBe(true);
  });

  it("สร้าง per_hour ตามเวลาจริง", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const detail = await createSeriesForUser(
      user,
      {
        ...seriesInput(student.id),
        startTime: "17:00",
        endTime: "18:30",
        priceType: "per_hour",
        priceAmountSatang: 50000,
      },
      db,
    );
    expect(detail.occurrences).toHaveLength(8);
    expect(detail.occurrences[0].revenueSatang).toBe(75000);
    expect(
      detail.occurrences.reduce((sum, item) => sum + item.revenueSatang, 0),
    ).toBe(600000);
  });

  it("ปฏิเสธทั้ง series เมื่อมี occurrence ทับซ้อน", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    await insertSchedule(
      {
        userId: user.id,
        studentId: student.id,
        title: "ตารางเดิม",
        startAt: zonedDateTimeToUtc("2026-11-08", "10:30", TZ).toISOString(),
        endAt: zonedDateTimeToUtc("2026-11-08", "11:00", TZ).toISOString(),
        priceType: "per_session",
        priceAmountSatang: 30000,
      },
      db,
    );

    expect(
      await errorCode(() =>
        createSeriesForUser(user, seriesInput(student.id), db),
      ),
    ).toBe("SCHEDULE_OVERLAP");
    const seriesCount = await db.query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM schedule_series",
    );
    expect(Number(seriesCount.rows[0].count)).toBe(0);
    const scheduleCount = await db.query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM schedules",
    );
    expect(Number(scheduleCount.rows[0].count)).toBe(1);
  });

  it("error SERIES_NO_OCCURRENCE เมื่อช่วงวันที่ไม่มีวันตรง", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    expect(
      await errorCode(() =>
        createSeriesForUser(
          user,
          {
            ...seriesInput(student.id),
            startDate: "2026-11-02",
            endDate: "2026-11-03",
          },
          db,
        ),
      ),
    ).toBe("SERIES_NO_OCCURRENCE");
  });

  it("ปฏิเสธราคาเหมา 0", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    expect(
      await errorCode(() =>
        createSeriesForUser(
          user,
          { ...seriesInput(student.id), priceAmountSatang: 0 },
          db,
        ),
      ),
    ).toBe("INVALID_PRICE");
  });
});

describe("cancel occurrence", () => {
  it("ไม่ reprice occurrence อื่น และรายได้รวมลดตามส่วนแบ่ง", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createSeriesForUser(user, seriesInput(student.id), db);
    const before = new Map(
      created.occurrences.map((item) => [item.id, item.priceAmountSatang]),
    );

    await cancelScheduleForUser(user, created.occurrences[0].id, "ป่วย", db);
    const after = await getSeriesDetail(user, created.series.id, db);

    expect(after.occurrences[0].status).toBe("cancelled");
    expect(after.occurrences[0].cancelReason).toBe("ป่วย");
    for (const occurrence of after.occurrences.slice(1)) {
      expect(occurrence.priceAmountSatang).toBe(before.get(occurrence.id));
    }
    expect(
      after.occurrences
        .filter((item) => item.status === "scheduled")
        .reduce((sum, item) => sum + item.revenueSatang, 0),
    ).toBe(700000);
  });
});

describe("updateSeriesForUser", () => {
  it("แก้ทั้งชุดและคงสถานะยกเลิกของครั้งที่เวลาเดิม", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createSeriesForUser(user, seriesInput(student.id), db);
    const cancelledStart = created.occurrences[2].startAt;
    await cancelScheduleForUser(user, created.occurrences[2].id, undefined, db);

    const updated = await updateSeriesForUser(
      user,
      created.series.id,
      { title: "คลาสใหม่", priceAmountSatang: 900000 },
      db,
    );

    expect(updated.series.title).toBe("คลาสใหม่");
    expect(updated.occurrences).toHaveLength(8);
    expect(
      updated.occurrences.filter((item) => item.status === "cancelled"),
    ).toHaveLength(1);
    const cancelled = updated.occurrences.find(
      (item) => item.startAt === cancelledStart,
    );
    expect(cancelled?.status).toBe("cancelled");
    expect(updated.occurrences[0].priceAmountSatang).toBe(112500);
    expect(
      updated.occurrences.reduce((sum, item) => sum + item.priceAmountSatang, 0),
    ).toBe(900000);
  });
});
