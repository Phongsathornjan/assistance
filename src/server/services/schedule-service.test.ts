import { describe, expect, it } from "vitest";
import {
  cancelScheduleForUser,
  createScheduleForUser,
  deleteScheduleForUser,
  getScheduleDetail,
  listSchedulesForUser,
  uncancelScheduleForUser,
  updateScheduleForUser,
} from "@/server/services/schedule-service";
import { errorCode, makeDb, makeStudent, makeUser } from "@/test/helpers";

const input = (studentId: string) => ({
  studentId,
  date: "2026-12-02",
  startTime: "17:00",
  endTime: "18:30",
  priceType: "per_hour" as const,
  priceAmountSatang: 50000,
  note: "บทที่ 3",
});

describe("createScheduleForUser", () => {
  it("สร้างตารางและคำนวณ 1.5 ชม. × 500 = 750", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);
    expect(created.revenueSatang).toBe(75000);
    expect(created.minutes).toBe(90);
    expect(created.title).toBe(student.name);
    expect(created.status).toBe("scheduled");
  });

  it("ปฏิเสธเมื่อเวลาทับซ้อน", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    await createScheduleForUser(user, input(student.id), db);
    expect(
      await errorCode(() =>
        createScheduleForUser(
          user,
          { ...input(student.id), startTime: "18:00", endTime: "19:00" },
          db,
        ),
      ),
    ).toBe("SCHEDULE_OVERLAP");
  });

  it("half-open: จบแล้วเริ่มต่อทันทีไม่ถือว่าชน", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    await createScheduleForUser(user, input(student.id), db);
    const next = await createScheduleForUser(
      user,
      { ...input(student.id), startTime: "18:30", endTime: "19:30" },
      db,
    );
    expect(next.revenueSatang).toBe(50000);
  });

  it("ไม่พบนักเรียนของผู้อื่น → NOT_FOUND", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const other = await makeUser(db, { displayName: "ครูอื่น" });
    const student = await makeStudent(db, other.id);
    expect(
      await errorCode(() => createScheduleForUser(user, input(student.id), db)),
    ).toBe("NOT_FOUND");
  });
});

describe("cancel / uncancel / revenue", () => {
  it("cancel ตัดรายได้และ uncancel คืนรายได้", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);

    await cancelScheduleForUser(user, created.id, "ป่วย", db);
    const afterCancel = await listSchedulesForUser(
      user,
      { from: "2026-12-02", to: "2026-12-02" },
      db,
    );
    expect(afterCancel.summary.revenueSatang).toBe(0);
    expect(afterCancel.summary.cancelledCount).toBe(1);
    expect(afterCancel.schedules).toHaveLength(1);
    expect(afterCancel.schedules[0].status).toBe("cancelled");

    await uncancelScheduleForUser(user, created.id, db);
    const afterUncancel = await getScheduleDetail(user, created.id, db);
    expect(afterUncancel.status).toBe("scheduled");
    expect(afterUncancel.revenueSatang).toBe(75000);
  });

  it("uncancel ถูกบล็อกเมื่อเวลาไปทับตารางใหม่", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const first = await createScheduleForUser(
      user,
      { ...input(student.id), startTime: "10:00", endTime: "11:00" },
      db,
    );
    await createScheduleForUser(
      user,
      { ...input(student.id), startTime: "12:00", endTime: "13:00" },
      db,
    );
    await cancelScheduleForUser(user, first.id, undefined, db);
    await createScheduleForUser(
      user,
      { ...input(student.id), startTime: "10:30", endTime: "11:30" },
      db,
    );
    expect(
      await errorCode(() => uncancelScheduleForUser(user, first.id, db)),
    ).toBe("SCHEDULE_OVERLAP");
  });

  it("cancel ซ้ำ → INVALID_STATUS", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);
    await cancelScheduleForUser(user, created.id, undefined, db);
    expect(
      await errorCode(() =>
        cancelScheduleForUser(user, created.id, undefined, db),
      ),
    ).toBe("INVALID_STATUS");
  });
});

describe("updateScheduleForUser", () => {
  it("แก้เวลาและราคาแล้วรายได้อัปเดต", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);
    const updated = await updateScheduleForUser(
      user,
      created.id,
      {
        startTime: "10:00",
        endTime: "12:00",
        priceAmountSatang: 60000,
      },
      db,
    );
    expect(updated.revenueSatang).toBe(120000);
    expect(updated.note).toBe("บทที่ 3");
  });

  it("ห้ามแก้เวลา/ราคาของตารางที่ cancel แต่แก้ note ได้", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);
    await cancelScheduleForUser(user, created.id, undefined, db);

    expect(
      await errorCode(() =>
        updateScheduleForUser(user, created.id, { startTime: "10:00" }, db),
      ),
    ).toBe("CANCELLED_SCHEDULE_LOCKED");

    expect(
      await errorCode(() =>
        updateScheduleForUser(user, created.id, { title: "ชื่อใหม่" }, db),
      ),
    ).toBe("CANCELLED_SCHEDULE_LOCKED");

    const noteOnly = await updateScheduleForUser(
      user,
      created.id,
      { note: "แก้หมายเหตุ" },
      db,
    );
    expect(noteOnly.note).toBe("แก้หมายเหตุ");
    expect(noteOnly.status).toBe("cancelled");
  });
});

describe("delete", () => {
  it("ลบตารางถาวร", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const student = await makeStudent(db, user.id);
    const created = await createScheduleForUser(user, input(student.id), db);
    await deleteScheduleForUser(user, created.id, db);
    expect(
      await errorCode(() => getScheduleDetail(user, created.id, db)),
    ).toBe("NOT_FOUND");
  });
});
