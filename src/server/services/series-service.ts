import { zonedDateTimeToUtc } from "@/lib/datetime";
import { AppError } from "@/lib/errors";
import { computeSeriesPricing } from "@/lib/series";
import type { CreateSeriesInput, UpdateSeriesInput } from "@/lib/validation/series";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  deleteSchedulesBySeries,
  findOverlappingSchedules,
  insertSchedule,
  listSchedulesBySeries,
  type NewSchedule,
} from "@/server/repositories/schedule-repository";
import {
  deleteSeries,
  getSeries,
  insertSeries,
  updateSeriesRow,
} from "@/server/repositories/series-repository";
import { getStudent } from "@/server/repositories/student-repository";
import { withRevenue } from "@/server/services/revenue-service";
import { assertFeature } from "@/server/services/template-service";
import type {
  PriceType,
  Schedule,
  ScheduleSeries,
  ScheduleWithRevenue,
  User,
} from "@/types";

export interface SeriesDetail {
  series: ScheduleSeries;
  occurrences: ScheduleWithRevenue[];
}

interface ConflictDetail {
  id: string;
  title: string;
  studentName: string;
  startAt: string;
  endAt: string;
  occurrenceDate?: string;
}

function assertTimeRange(startTime: string, endTime: string) {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (eh * 60 + em <= sh * 60 + sm) {
    throw new AppError("INVALID_TIME_RANGE", "เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
  }
}

export function assertSeriesPrice(priceType: PriceType, priceAmountSatang: number) {
  if (priceAmountSatang < 0) {
    throw new AppError("INVALID_PRICE", "ราคาต้องไม่ติดลบ");
  }
  if (priceType === "package" && priceAmountSatang <= 0) {
    throw new AppError("INVALID_PRICE", "ราคาเหมาต้องมากกว่า 0");
  }
}

function seriesOccurrenceInputs(
  series: {
    userId: string;
    studentId: string;
    title: string;
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
    priceType: PriceType;
    priceAmountSatang: number;
    weekday: number;
  },
  timezone: string,
) {
  const pricing = computeSeriesPricing({
    weekday: series.weekday,
    startDate: series.startDate,
    endDate: series.endDate,
    startTime: series.startTime,
    endTime: series.endTime,
    priceType: series.priceType,
    priceAmountSatang: series.priceAmountSatang,
  });
  if (pricing.occurrenceCount === 0) {
    throw new AppError(
      "SERIES_NO_OCCURRENCE",
      "ช่วงวันที่ที่เลือกไม่มีวันตรงกับวันที่ระบุ",
    );
  }
  return {
    pricing,
    occurrences: pricing.dates.map((date, index) => {
      const startAt = zonedDateTimeToUtc(date, series.startTime, timezone);
      const endAt = zonedDateTimeToUtc(date, series.endTime, timezone);
      return {
        date,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        priceType: (series.priceType === "package" ? "package" : "per_hour") as PriceType,
        priceAmountSatang:
          series.priceType === "package"
            ? (pricing.perOccurrenceSatang[index] ?? 0)
            : series.priceAmountSatang,
      };
    }),
  };
}

async function collectConflicts(
  userId: string,
  occurrences: { date: string; startAt: string; endAt: string }[],
  excludedSeriesId: string | null,
  db: Queryable,
): Promise<ConflictDetail[]> {
  const found = new Map<string, ConflictDetail>();
  for (const occurrence of occurrences) {
    const overlaps = await findOverlappingSchedules(
      userId,
      occurrence.startAt,
      occurrence.endAt,
      null,
      db,
    );
    for (const conflict of overlaps) {
      if (excludedSeriesId && conflict.seriesId === excludedSeriesId) continue;
      if (!found.has(conflict.id)) {
        found.set(conflict.id, {
          id: conflict.id,
          title: conflict.title,
          studentName: conflict.studentName,
          startAt: conflict.startAt,
          endAt: conflict.endAt,
          occurrenceDate: occurrence.date,
        });
      }
    }
  }
  return [...found.values()];
}

function throwIfConflicts(conflicts: ConflictDetail[]) {
  if (conflicts.length > 0) {
    throw new AppError(
      "SCHEDULE_OVERLAP",
      "มีบางครั้งของคลาสทับซ้อนกับตารางที่มีอยู่ จึงยังไม่สร้างทั้งชุด",
      { conflicts },
    );
  }
}

export async function getSeriesDetail(
  user: User,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<SeriesDetail> {
  assertFeature(user, "schedule.view");
  const series = await getSeries(user.id, seriesId, db);
  if (!series) throw new AppError("NOT_FOUND", "ไม่พบคลาสนี้");
  const occurrences = await listSchedulesBySeries(user.id, seriesId, db);
  return {
    series,
    occurrences: occurrences.map(withRevenue),
  };
}

export async function createSeriesForUser(
  user: User,
  input: CreateSeriesInput,
  db: Queryable = getDb(),
): Promise<SeriesDetail> {
  assertFeature(user, "schedule.series");
  const student = await getStudent(user.id, input.studentId, db);
  if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");
  assertTimeRange(input.startTime, input.endTime);
  assertSeriesPrice(input.priceType, input.priceAmountSatang);

  const title = input.title?.trim() || student.name;
  const { pricing, occurrences } = seriesOccurrenceInputs(
    {
      userId: user.id,
      studentId: input.studentId,
      title,
      startDate: input.startDate,
      endDate: input.endDate,
      startTime: input.startTime,
      endTime: input.endTime,
      priceType: input.priceType,
      priceAmountSatang: input.priceAmountSatang,
      weekday: input.weekday,
    },
    user.timezone,
  );

  throwIfConflicts(await collectConflicts(user.id, occurrences, null, db));

  const series = await db.transaction(async (tx) => {
    const created = await insertSeries(
      {
        userId: user.id,
        studentId: input.studentId,
        title,
        weekday: input.weekday,
        startDate: input.startDate,
        endDate: input.endDate,
        startTime: input.startTime,
        endTime: input.endTime,
        priceType: input.priceType,
        priceAmountSatang: input.priceAmountSatang,
        hoursPerSession: pricing.hoursPerSession,
        occurrenceCount: pricing.occurrenceCount,
        pricePerHourSatang: pricing.pricePerHourSatang,
      },
      tx,
    );
    for (const occurrence of occurrences) {
      await insertSchedule(
        {
          userId: user.id,
          studentId: input.studentId,
          seriesId: created.id,
          title,
          startAt: occurrence.startAt,
          endAt: occurrence.endAt,
          priceType: occurrence.priceType,
          priceAmountSatang: occurrence.priceAmountSatang,
        },
        tx,
      );
    }
    return created;
  });

  return getSeriesDetail(user, series.id, db);
}

export async function updateSeriesForUser(
  user: User,
  seriesId: string,
  input: UpdateSeriesInput,
  db: Queryable = getDb(),
): Promise<SeriesDetail> {
  assertFeature(user, "schedule.series");
  const current = await getSeries(user.id, seriesId, db);
  if (!current) throw new AppError("NOT_FOUND", "ไม่พบคลาสนี้");

  const studentId = input.studentId ?? current.studentId;
  const student = await getStudent(user.id, studentId, db);
  if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");

  const merged = {
    studentId,
    title: input.title?.trim() || (input.studentId ? student.name : current.title),
    weekday: input.weekday ?? current.weekday,
    startDate: input.startDate ?? current.startDate,
    endDate: input.endDate ?? current.endDate,
    startTime: input.startTime ?? current.startTime,
    endTime: input.endTime ?? current.endTime,
    priceType: input.priceType ?? current.priceType,
    priceAmountSatang:
      input.priceAmountSatang ?? current.priceAmountSatang,
  };

  if (merged.startDate > merged.endDate) {
    throw new AppError("INVALID_DATE_RANGE", "วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด");
  }
  assertTimeRange(merged.startTime, merged.endTime);
  assertSeriesPrice(merged.priceType, merged.priceAmountSatang);

  const { pricing, occurrences } = seriesOccurrenceInputs(
    { ...merged, userId: user.id },
    user.timezone,
  );
  throwIfConflicts(await collectConflicts(user.id, occurrences, seriesId, db));

  const existing = await listSchedulesBySeries(user.id, seriesId, db);
  const cancelledByStart = new Map<string, Schedule>();
  for (const schedule of existing) {
    if (schedule.status === "cancelled") {
      cancelledByStart.set(schedule.startAt, schedule);
    }
  }

  await db.transaction(async (tx) => {
    await updateSeriesRow(
      user.id,
      seriesId,
      {
        studentId: merged.studentId,
        title: merged.title,
        weekday: merged.weekday,
        startDate: merged.startDate,
        endDate: merged.endDate,
        startTime: merged.startTime,
        endTime: merged.endTime,
        priceType: merged.priceType,
        priceAmountSatang: merged.priceAmountSatang,
        hoursPerSession: pricing.hoursPerSession,
        occurrenceCount: pricing.occurrenceCount,
        pricePerHourSatang: pricing.pricePerHourSatang,
      },
      tx,
    );
    await deleteSchedulesBySeries(user.id, seriesId, tx);

    for (const occurrence of occurrences) {
      const previous = cancelledByStart.get(occurrence.startAt);
      const row: NewSchedule = {
        userId: user.id,
        studentId: merged.studentId,
        seriesId,
        title: merged.title,
        startAt: occurrence.startAt,
        endAt: occurrence.endAt,
        priceType: occurrence.priceType,
        priceAmountSatang: occurrence.priceAmountSatang,
        status: previous ? "cancelled" : "scheduled",
        cancelledAt: previous?.cancelledAt ?? null,
        cancelReason: previous?.cancelReason ?? null,
      };
      await insertSchedule(row, tx);
    }
  });

  return getSeriesDetail(user, seriesId, db);
}

export async function deleteSeriesForUser(
  user: User,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<void> {
  assertFeature(user, "schedule.series");
  const series = await getSeries(user.id, seriesId, db);
  if (!series) throw new AppError("NOT_FOUND", "ไม่พบคลาสนี้");
  await db.transaction(async (tx) => {
    await deleteSchedulesBySeries(user.id, seriesId, tx);
    await deleteSeries(user.id, seriesId, tx);
  });
}
