import {
  addDays,
  formatDateKeyInTimezone,
  formatTimeInTimezone,
  zonedDateTimeToUtc,
} from "@/lib/datetime";
import { AppError } from "@/lib/errors";
import { calcScheduleRevenueSatang } from "@/lib/money";
import type { CreateScheduleInput, UpdateScheduleInput } from "@/lib/validation/schedule";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  deleteSchedule,
  findOverlappingSchedules,
  getSchedule,
  insertSchedule,
  listSchedules,
  setScheduleStatus,
  updateSchedule,
  type ScheduleFilter,
} from "@/server/repositories/schedule-repository";
import { getStudent } from "@/server/repositories/student-repository";
import {
  summarizeSchedules,
  withRevenue,
} from "@/server/services/revenue-service";
import { assertFeature } from "@/server/services/template-service";
import type {
  Schedule,
  ScheduleStatus,
  ScheduleSummary,
  ScheduleWithRevenue,
  User,
} from "@/types";

export interface ScheduleListQuery {
  from?: string;
  to?: string;
  studentId?: string;
  status?: ScheduleStatus;
}

export interface ScheduleListResult {
  schedules: ScheduleWithRevenue[];
  summary: ScheduleSummary;
}

export function buildRangeFilter(
  timezone: string,
  from?: string,
  to?: string,
): Pick<ScheduleFilter, "fromIso" | "toIsoExclusive"> {
  const filter: Pick<ScheduleFilter, "fromIso" | "toIsoExclusive"> = {};
  if (from) {
    filter.fromIso = zonedDateTimeToUtc(from, "00:00", timezone).toISOString();
  }
  if (to) {
    filter.toIsoExclusive = zonedDateTimeToUtc(
      addDays(to, 1),
      "00:00",
      timezone,
    ).toISOString();
  }
  return filter;
}

export async function listSchedulesForUser(
  user: User,
  query: ScheduleListQuery,
  db: Queryable = getDb(),
): Promise<ScheduleListResult> {
  assertFeature(user, "schedule.view");
  const schedules = await listSchedules(
    user.id,
    {
      ...buildRangeFilter(user.timezone, query.from, query.to),
      studentId: query.studentId,
      status: query.status,
    },
    db,
  );
  return {
    schedules: schedules.map(withRevenue),
    summary: summarizeSchedules(schedules),
  };
}

export async function getScheduleDetail(
  user: User,
  scheduleId: string,
  db: Queryable = getDb(),
): Promise<ScheduleWithRevenue> {
  assertFeature(user, "schedule.view");
  const schedule = await getSchedule(user.id, scheduleId, db);
  if (!schedule) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  return withRevenue(schedule);
}

export async function createScheduleForUser(
  user: User,
  input: CreateScheduleInput,
  db: Queryable = getDb(),
): Promise<ScheduleWithRevenue> {
  assertFeature(user, "schedule.create");
  const student = await getStudent(user.id, input.studentId, db);
  if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");

  if (input.priceAmountSatang < 0) {
    throw new AppError("INVALID_PRICE", "ราคาต้องไม่ติดลบ");
  }

  const startAt = zonedDateTimeToUtc(input.date, input.startTime, user.timezone);
  const endAt = zonedDateTimeToUtc(input.date, input.endTime, user.timezone);
  if (endAt.getTime() <= startAt.getTime()) {
    throw new AppError("INVALID_TIME_RANGE", "เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
  }

  const conflicts = await findOverlappingSchedules(
    user.id,
    startAt.toISOString(),
    endAt.toISOString(),
    null,
    db,
  );
  if (conflicts.length > 0) {
    throw new AppError(
      "SCHEDULE_OVERLAP",
      "ช่วงเวลานี้ทับซ้อนกับตารางที่มีอยู่",
      {
        conflicts: conflicts.map((item) => ({
          id: item.id,
          title: item.title,
          studentName: item.studentName,
          startAt: item.startAt,
          endAt: item.endAt,
        })),
      },
    );
  }

  const schedule = await insertSchedule(
    {
      userId: user.id,
      studentId: input.studentId,
      title: input.title?.trim() || student.name,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      priceType: input.priceType,
      priceAmountSatang: input.priceAmountSatang,
      note: input.note,
    },
    db,
  );
  return withRevenue(schedule);
}

export async function updateScheduleForUser(
  user: User,
  scheduleId: string,
  input: UpdateScheduleInput,
  db: Queryable = getDb(),
): Promise<ScheduleWithRevenue> {
  assertFeature(user, "schedule.edit");
  const current = await getSchedule(user.id, scheduleId, db);
  if (!current) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");

  const timeChanged =
    input.date !== undefined ||
    input.startTime !== undefined ||
    input.endTime !== undefined;
  const moneyChanged =
    input.priceType !== undefined || input.priceAmountSatang !== undefined;
  const studentChanged = input.studentId !== undefined;
  const titleChanged = input.title !== undefined;

  if (
    current.status === "cancelled" &&
    (timeChanged || moneyChanged || studentChanged || titleChanged)
  ) {
    throw new AppError(
      "CANCELLED_SCHEDULE_LOCKED",
      "ตารางที่ถูกยกเลิกแล้วแก้ไขเวลา/ราคาไม่ได้ กรุณายกเลิกการ cancel ก่อน",
    );
  }

  if (input.priceAmountSatang !== undefined && input.priceAmountSatang < 0) {
    throw new AppError("INVALID_PRICE", "ราคาต้องไม่ติดลบ");
  }

  let studentName = current.studentName;
  if (input.studentId && input.studentId !== current.studentId) {
    const student = await getStudent(user.id, input.studentId, db);
    if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");
    studentName = student.name;
  }

  const date =
    input.date ?? formatDateKeyInTimezone(current.startAt, user.timezone);
  const startTime =
    input.startTime ?? formatTimeInTimezone(current.startAt, user.timezone);
  const endTime =
    input.endTime ?? formatTimeInTimezone(current.endAt, user.timezone);

  const startAt = zonedDateTimeToUtc(date, startTime, user.timezone);
  const endAt = zonedDateTimeToUtc(date, endTime, user.timezone);
  if (endAt.getTime() <= startAt.getTime()) {
    throw new AppError("INVALID_TIME_RANGE", "เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
  }

  const conflicts = await findOverlappingSchedules(
    user.id,
    startAt.toISOString(),
    endAt.toISOString(),
    scheduleId,
    db,
  );
  if (conflicts.length > 0) {
    throw new AppError(
      "SCHEDULE_OVERLAP",
      "ช่วงเวลานี้ทับซ้อนกับตารางที่มีอยู่",
      {
        conflicts: conflicts.map((item) => ({
          id: item.id,
          title: item.title,
          studentName: item.studentName,
          startAt: item.startAt,
          endAt: item.endAt,
        })),
      },
    );
  }

  const updated = await updateSchedule(
    user.id,
    scheduleId,
    {
      studentId: input.studentId,
      title:
        input.title ??
        (input.studentId && input.studentId !== current.studentId
          ? studentName
          : undefined),
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      priceType: input.priceType,
      priceAmountSatang: input.priceAmountSatang,
      note: input.note,
    },
    db,
  );
  if (!updated) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  return withRevenue(updated);
}

export async function cancelScheduleForUser(
  user: User,
  scheduleId: string,
  reason: string | undefined,
  db: Queryable = getDb(),
): Promise<ScheduleWithRevenue> {
  assertFeature(user, "schedule.cancel");
  const current = await getSchedule(user.id, scheduleId, db);
  if (!current) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  if (current.status === "cancelled") {
    throw new AppError("INVALID_STATUS", "ตารางนี้ถูกยกเลิกอยู่แล้ว");
  }
  const updated = await setScheduleStatus(
    user.id,
    scheduleId,
    "cancelled",
    new Date().toISOString(),
    reason?.trim() || null,
    db,
  );
  if (!updated) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  return withRevenue(updated);
}

export async function uncancelScheduleForUser(
  user: User,
  scheduleId: string,
  db: Queryable = getDb(),
): Promise<ScheduleWithRevenue> {
  assertFeature(user, "schedule.cancel");
  const current = await getSchedule(user.id, scheduleId, db);
  if (!current) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  if (current.status === "scheduled") {
    throw new AppError("INVALID_STATUS", "ตารางนี้ไม่ได้ถูกยกเลิก");
  }
  const conflicts = await findOverlappingSchedules(
    user.id,
    current.startAt,
    current.endAt,
    scheduleId,
    db,
  );
  if (conflicts.length > 0) {
    throw new AppError(
      "SCHEDULE_OVERLAP",
      "ช่วงเวลานี้ทับซ้อนกับตารางอื่น ไม่สามารถยกเลิกการ cancel ได้",
      {
        conflicts: conflicts.map((item) => ({
          id: item.id,
          title: item.title,
          studentName: item.studentName,
          startAt: item.startAt,
          endAt: item.endAt,
        })),
      },
    );
  }
  const updated = await setScheduleStatus(
    user.id,
    scheduleId,
    "scheduled",
    null,
    null,
    db,
  );
  if (!updated) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
  return withRevenue(updated);
}

export async function deleteScheduleForUser(
  user: User,
  scheduleId: string,
  db: Queryable = getDb(),
): Promise<void> {
  assertFeature(user, "schedule.edit");
  const deleted = await deleteSchedule(user.id, scheduleId, db);
  if (!deleted) throw new AppError("NOT_FOUND", "ไม่พบตารางสอนนี้");
}

export function previewScheduleRevenue(
  priceType: "per_hour" | "per_session",
  priceAmountSatang: number,
  minutes: number,
): number {
  return calcScheduleRevenueSatang(priceType, priceAmountSatang, minutes);
}

export function mapScheduleForClient(schedule: Schedule) {
  return withRevenue(schedule);
}
