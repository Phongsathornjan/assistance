import { describe, expect, it } from "vitest";
import { getPricePrefill } from "@/server/services/prefill-service";
import { createScheduleForUser } from "@/server/services/schedule-service";
import { updateUser } from "@/server/repositories/user-repository";
import { errorCode, makeDb, makeStudent, makeUser } from "@/test/helpers";

describe("getPricePrefill", () => {
  it("ไม่มีประวัติและไม่มีค่า default → none", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const result = await getPricePrefill(user, student.id, db);
    expect(result.source).toBe("none");
    expect(result.priceType).toBeNull();
  });

  it("ใช้ราคาล่าสุดของนักเรียนก่อนค่า default", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    await updateUser(
      user.id,
      { defaultPriceType: "per_session", defaultPriceAmountSatang: 80000 },
      db,
    );
    const refreshed = {
      ...user,
      defaultPriceType: "per_session" as const,
      defaultPriceAmountSatang: 80000,
    };
    const student = await makeStudent(db, user.id);
    await createScheduleForUser(
      refreshed,
      {
        studentId: student.id,
        date: "2026-12-02",
        startTime: "17:00",
        endTime: "18:00",
        priceType: "per_hour",
        priceAmountSatang: 45000,
      },
      db,
    );

    const result = await getPricePrefill(refreshed, student.id, db);
    expect(result.source).toBe("student");
    expect(result.priceType).toBe("per_hour");
    expect(result.priceAmountSatang).toBe(45000);
  });

  it("ใช้ค่า default เมื่อยังไม่มีประวัติ", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const updated = (await updateUser(
      user.id,
      { defaultPriceType: "per_hour", defaultPriceAmountSatang: 60000 },
      db,
    ))!;
    const student = await makeStudent(db, updated.id);
    const result = await getPricePrefill(updated, student.id, db);
    expect(result.source).toBe("default");
    expect(result.priceAmountSatang).toBe(60000);
  });

  it("แปลง package ล่าสุดเป็นราคาต่อชั่วโมง", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    await createScheduleForUser(
      user,
      {
        studentId: student.id,
        date: "2026-12-01",
        startTime: "10:00",
        endTime: "12:00",
        priceType: "per_session",
        priceAmountSatang: 100000,
      },
      db,
    );
    // จำลอง occurrence ของ package ที่มีมูลค่า 1000 บาท / 2 ชม.
    await db.query(
      "UPDATE schedules SET price_type = 'package' WHERE student_id = $1",
      [student.id],
    );
    const result = await getPricePrefill(user, student.id, db);
    expect(result.priceType).toBe("per_hour");
    expect(result.priceAmountSatang).toBe(50000);
  });

  it("ไม่พบนักเรียนของผู้อื่น → NOT_FOUND", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const other = await makeUser(db, { displayName: "ครูอื่น" });
    const student = await makeStudent(db, other.id);
    expect(
      await errorCode(() => getPricePrefill(user, student.id, db)),
    ).toBe("NOT_FOUND");
  });
});
