import { randomUUID } from "node:crypto";
import { getDb, toIso, toNullableIso } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import type { PriceType, Schedule, ScheduleStatus } from "@/types";

interface ScheduleRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  student_id: string;
  student_name: string;
  series_id: string | null;
  series_title: string | null;
  title: string;
  start_at: string;
  end_at: string;
  price_type: string;
  price_amount_satang: number;
  status: string;
  cancelled_at: string | null;
  cancel_reason: string | null;
  note: string;
  created_at: string;
  updated_at: string;
}

const SELECT_SCHEDULE = `
  SELECT s.*, st.name AS student_name, se.title AS series_title
  FROM schedules s
  JOIN students st ON st.id = s.student_id
  LEFT JOIN schedule_series se ON se.id = s.series_id
`;

function mapSchedule(row: ScheduleRow): Schedule {
  return {
    id: row.id,
    userId: row.user_id,
    studentId: row.student_id,
    studentName: row.student_name,
    seriesId: row.series_id,
    seriesTitle: row.series_title,
    title: row.title,
    startAt: toIso(row.start_at),
    endAt: toIso(row.end_at),
    priceType: row.price_type as PriceType,
    priceAmountSatang: Number(row.price_amount_satang),
    status: row.status as ScheduleStatus,
    cancelledAt: toNullableIso(row.cancelled_at),
    cancelReason: row.cancel_reason,
    note: row.note,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export interface NewSchedule {
  userId: string;
  studentId: string;
  seriesId?: string | null;
  title?: string;
  startAt: string;
  endAt: string;
  priceType: PriceType;
  priceAmountSatang: number;
  status?: ScheduleStatus;
  note?: string;
  cancelledAt?: string | null;
  cancelReason?: string | null;
}

export async function insertSchedule(
  input: NewSchedule,
  db: Queryable = getDb(),
): Promise<Schedule> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO schedules
      (id, user_id, student_id, series_id, title, start_at, end_at, price_type,
       price_amount_satang, status, cancelled_at, cancel_reason, note, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      id,
      input.userId,
      input.studentId,
      input.seriesId ?? null,
      input.title ?? "",
      input.startAt,
      input.endAt,
      input.priceType,
      input.priceAmountSatang,
      input.status ?? "scheduled",
      input.cancelledAt ?? null,
      input.cancelReason ?? null,
      input.note ?? "",
      now,
      now,
    ],
  );
  const schedule = await getSchedule(input.userId, id, db);
  if (!schedule) throw new Error("สร้างตารางสอนไม่สำเร็จ");
  return schedule;
}

export async function getSchedule(
  userId: string,
  scheduleId: string,
  db: Queryable = getDb(),
): Promise<Schedule | null> {
  const { rows } = await db.query<ScheduleRow>(
    `${SELECT_SCHEDULE} WHERE s.id = $1 AND s.user_id = $2`,
    [scheduleId, userId],
  );
  return rows[0] ? mapSchedule(rows[0]) : null;
}

export interface ScheduleFilter {
  fromIso?: string;
  toIsoExclusive?: string;
  studentId?: string;
  status?: ScheduleStatus;
  seriesId?: string;
}

export async function listSchedules(
  userId: string,
  filter: ScheduleFilter = {},
  db: Queryable = getDb(),
): Promise<Schedule[]> {
  const conditions = ["s.user_id = $1"];
  const params: (string | number)[] = [userId];
  const addParam = (value: string) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (filter.fromIso) {
    conditions.push(`s.start_at >= ${addParam(filter.fromIso)}`);
  }
  if (filter.toIsoExclusive) {
    conditions.push(`s.start_at < ${addParam(filter.toIsoExclusive)}`);
  }
  if (filter.studentId) {
    conditions.push(`s.student_id = ${addParam(filter.studentId)}`);
  }
  if (filter.status) {
    conditions.push(`s.status = ${addParam(filter.status)}`);
  }
  if (filter.seriesId) {
    conditions.push(`s.series_id = ${addParam(filter.seriesId)}`);
  }
  const { rows } = await db.query<ScheduleRow>(
    `${SELECT_SCHEDULE} WHERE ${conditions.join(" AND ")} ORDER BY s.start_at ASC`,
    params,
  );
  return rows.map(mapSchedule);
}

export async function findOverlappingSchedules(
  userId: string,
  startAtIso: string,
  endAtIso: string,
  excludeId: string | null = null,
  db: Queryable = getDb(),
): Promise<Schedule[]> {
  const params: string[] = [userId, endAtIso, startAtIso];
  let sql = `${SELECT_SCHEDULE}
    WHERE s.user_id = $1 AND s.status = 'scheduled'
      AND s.start_at < $2 AND s.end_at > $3`;
  if (excludeId) {
    params.push(excludeId);
    sql += ` AND s.id <> $${params.length}`;
  }
  sql += " ORDER BY s.start_at ASC";
  const { rows } = await db.query<ScheduleRow>(sql, params);
  return rows.map(mapSchedule);
}

export interface SchedulePatch {
  studentId?: string;
  title?: string;
  startAt?: string;
  endAt?: string;
  priceType?: PriceType;
  priceAmountSatang?: number;
  note?: string;
}

export async function updateSchedule(
  userId: string,
  scheduleId: string,
  patch: SchedulePatch,
  db: Queryable = getDb(),
): Promise<Schedule | null> {
  const current = await getSchedule(userId, scheduleId, db);
  if (!current) return null;
  await db.query(
    `UPDATE schedules
     SET student_id = $1, title = $2, start_at = $3, end_at = $4, price_type = $5,
         price_amount_satang = $6, note = $7, updated_at = $8
     WHERE id = $9 AND user_id = $10`,
    [
      patch.studentId ?? current.studentId,
      patch.title ?? current.title,
      patch.startAt ?? current.startAt,
      patch.endAt ?? current.endAt,
      patch.priceType ?? current.priceType,
      patch.priceAmountSatang ?? current.priceAmountSatang,
      patch.note ?? current.note,
      new Date().toISOString(),
      scheduleId,
      userId,
    ],
  );
  return getSchedule(userId, scheduleId, db);
}

export async function setScheduleStatus(
  userId: string,
  scheduleId: string,
  status: ScheduleStatus,
  cancelledAt: string | null,
  cancelReason: string | null,
  db: Queryable = getDb(),
): Promise<Schedule | null> {
  await db.query(
    `UPDATE schedules
     SET status = $1, cancelled_at = $2, cancel_reason = $3, updated_at = $4
     WHERE id = $5 AND user_id = $6`,
    [status, cancelledAt, cancelReason, new Date().toISOString(), scheduleId, userId],
  );
  return getSchedule(userId, scheduleId, db);
}

export async function deleteSchedule(
  userId: string,
  scheduleId: string,
  db: Queryable = getDb(),
): Promise<boolean> {
  const result = await db.query(
    "DELETE FROM schedules WHERE id = $1 AND user_id = $2",
    [scheduleId, userId],
  );
  return result.rowCount > 0;
}

export async function listSchedulesBySeries(
  userId: string,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<Schedule[]> {
  return listSchedules(userId, { seriesId }, db);
}

export async function deleteSchedulesBySeries(
  userId: string,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<number> {
  const result = await db.query(
    "DELETE FROM schedules WHERE series_id = $1 AND user_id = $2",
    [seriesId, userId],
  );
  return result.rowCount;
}

export async function findLatestScheduleForStudent(
  userId: string,
  studentId: string,
  db: Queryable = getDb(),
): Promise<Schedule | null> {
  const { rows } = await db.query<ScheduleRow>(
    `${SELECT_SCHEDULE}
     WHERE s.user_id = $1 AND s.student_id = $2
     ORDER BY s.created_at DESC, s.id DESC LIMIT 1`,
    [userId, studentId],
  );
  return rows[0] ? mapSchedule(rows[0]) : null;
}
