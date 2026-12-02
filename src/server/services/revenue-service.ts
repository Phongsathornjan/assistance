import { AppError } from "@/lib/errors";
import {
  addDays,
  formatDateKeyInTimezone,
  zonedDateTimeToUtc,
} from "@/lib/datetime";
import { calcScheduleRevenueSatang } from "@/lib/money";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  listSchedules,
  type ScheduleFilter,
} from "@/server/repositories/schedule-repository";
import { listStudents } from "@/server/repositories/student-repository";
import type {
  RevenueDay,
  RevenueStudent,
  RevenueSummary,
  Schedule,
  ScheduleSummary,
  ScheduleWithRevenue,
} from "@/types";

export function scheduleMinutes(schedule: Pick<Schedule, "startAt" | "endAt">): number {
  const diff = (Date.parse(schedule.endAt) - Date.parse(schedule.startAt)) / 60000;
  return Math.max(0, Math.round(diff));
}

export function withRevenue(schedule: Schedule): ScheduleWithRevenue {
  const minutes = scheduleMinutes(schedule);
  return {
    ...schedule,
    minutes,
    revenueSatang: calcScheduleRevenueSatang(
      schedule.priceType,
      schedule.priceAmountSatang,
      minutes,
    ),
  };
}

/** สรุปเฉพาะตารางที่ไม่ cancelled — ใช้ร่วมกันทุกหน้า/ทุก API */
export function summarizeSchedules(schedules: Schedule[]): ScheduleSummary {
  const active = schedules.filter((item) => item.status === "scheduled");
  return active.reduce<ScheduleSummary>(
    (acc, item) => {
      const enriched = withRevenue(item);
      return {
        revenueSatang: acc.revenueSatang + enriched.revenueSatang,
        minutes: acc.minutes + enriched.minutes,
        sessionCount: acc.sessionCount + 1,
        cancelledCount: acc.cancelledCount,
        scheduledCount: acc.scheduledCount + 1,
      };
    },
    {
      revenueSatang: 0,
      minutes: 0,
      sessionCount: 0,
      cancelledCount: schedules.filter((item) => item.status === "cancelled").length,
      scheduledCount: 0,
    },
  );
}

export interface RevenueQuery {
  from: string;
  to: string;
  studentId?: string;
}

export async function getRevenueSummary(
  userId: string,
  query: RevenueQuery,
  timezone: string,
  db: Queryable = getDb(),
): Promise<RevenueSummary> {
  const filter: ScheduleFilter = {
    fromIso: zonedDateTimeToUtc(query.from, "00:00", timezone).toISOString(),
    toIsoExclusive: zonedDateTimeToUtc(
      addDays(query.to, 1),
      "00:00",
      timezone,
    ).toISOString(),
    studentId: query.studentId,
  };
  const schedules = await listSchedules(userId, filter, db);
  const active = schedules.filter((item) => item.status === "scheduled");

  const byDayMap = new Map<string, RevenueDay>();
  const byStudentMap = new Map<string, RevenueStudent>();

  for (const schedule of active) {
    const enriched = withRevenue(schedule);
    const date = formatDateKeyInTimezone(schedule.startAt, timezone);
    const day = byDayMap.get(date) ?? {
      date,
      revenueSatang: 0,
      minutes: 0,
      sessionCount: 0,
    };
    day.revenueSatang += enriched.revenueSatang;
    day.minutes += enriched.minutes;
    day.sessionCount += 1;
    byDayMap.set(date, day);

    const student = byStudentMap.get(schedule.studentId) ?? {
      studentId: schedule.studentId,
      studentName: schedule.studentName,
      revenueSatang: 0,
      minutes: 0,
      sessionCount: 0,
    };
    student.revenueSatang += enriched.revenueSatang;
    student.minutes += enriched.minutes;
    student.sessionCount += 1;
    byStudentMap.set(schedule.studentId, student);
  }

  return {
    from: query.from,
    to: query.to,
    ...summarizeSchedules(schedules),
    byDay: [...byDayMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    byStudent: [...byStudentMap.values()].sort(
      (a, b) => b.revenueSatang - a.revenueSatang,
    ),
  };
}

export interface StudentStat {
  studentId: string;
  sessionCount: number;
  revenueSatang: number;
}

export async function studentStats(
  userId: string,
  db: Queryable = getDb(),
): Promise<Map<string, StudentStat>> {
  const schedules = await listSchedules(userId, {}, db);
  const map = new Map<string, StudentStat>();
  for (const student of await listStudents(userId, db)) {
    map.set(student.id, {
      studentId: student.id,
      sessionCount: 0,
      revenueSatang: 0,
    });
  }
  for (const schedule of schedules) {
    if (schedule.status !== "scheduled") continue;
    const stat = map.get(schedule.studentId);
    if (!stat) continue;
    stat.sessionCount += 1;
    stat.revenueSatang += withRevenue(schedule).revenueSatang;
  }
  return map;
}

export function assertRevenueRange(from: string, to: string): void {
  if (from > to) {
    throw new AppError("INVALID_DATE_RANGE", "ช่วงวันที่ไม่ถูกต้อง");
  }
}
