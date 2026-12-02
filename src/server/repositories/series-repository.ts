import { randomUUID } from "node:crypto";
import { getDb, toIso, toNumber, toTime } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import type { PriceType, ScheduleSeries } from "@/types";

interface SeriesRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  student_id: string;
  student_name: string;
  title: string;
  weekday: number;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  price_type: string;
  price_amount_satang: number;
  hours_per_session: number | string;
  occurrence_count: number;
  price_per_hour_satang: number;
  created_at: string;
}

const SELECT_SERIES = `
  SELECT se.*, st.name AS student_name
  FROM schedule_series se
  JOIN students st ON st.id = se.student_id
`;

function mapSeries(row: SeriesRow): ScheduleSeries {
  return {
    id: row.id,
    userId: row.user_id,
    studentId: row.student_id,
    studentName: row.student_name,
    title: row.title,
    weekday: toNumber(row.weekday),
    startDate: toIso(row.start_date),
    endDate: toIso(row.end_date),
    startTime: toTime(row.start_time),
    endTime: toTime(row.end_time),
    priceType: row.price_type as PriceType,
    priceAmountSatang: toNumber(row.price_amount_satang),
    hoursPerSession: toNumber(row.hours_per_session),
    occurrenceCount: toNumber(row.occurrence_count),
    pricePerHourSatang: toNumber(row.price_per_hour_satang),
    createdAt: toIso(row.created_at),
  };
}

export interface NewSeriesRow {
  userId: string;
  studentId: string;
  title: string;
  weekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  priceType: PriceType;
  priceAmountSatang: number;
  hoursPerSession: number;
  occurrenceCount: number;
  pricePerHourSatang: number;
}

export async function insertSeries(
  input: NewSeriesRow,
  db: Queryable = getDb(),
): Promise<ScheduleSeries> {
  const id = randomUUID();
  await db.query(
    `INSERT INTO schedule_series
      (id, user_id, student_id, title, weekday, start_date, end_date, start_time,
       end_time, price_type, price_amount_satang, hours_per_session,
       occurrence_count, price_per_hour_satang, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      id,
      input.userId,
      input.studentId,
      input.title,
      input.weekday,
      input.startDate,
      input.endDate,
      input.startTime,
      input.endTime,
      input.priceType,
      input.priceAmountSatang,
      input.hoursPerSession,
      input.occurrenceCount,
      input.pricePerHourSatang,
      new Date().toISOString(),
    ],
  );
  const series = await getSeries(input.userId, id, db);
  if (!series) throw new Error("สร้างคลาสไม่สำเร็จ");
  return series;
}

export async function getSeries(
  userId: string,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<ScheduleSeries | null> {
  const { rows } = await db.query<SeriesRow>(
    `${SELECT_SERIES} WHERE se.id = $1 AND se.user_id = $2`,
    [seriesId, userId],
  );
  return rows[0] ? mapSeries(rows[0]) : null;
}

export async function updateSeriesRow(
  userId: string,
  seriesId: string,
  input: Omit<NewSeriesRow, "userId">,
  db: Queryable = getDb(),
): Promise<ScheduleSeries | null> {
  await db.query(
    `UPDATE schedule_series
     SET student_id = $1, title = $2, weekday = $3, start_date = $4, end_date = $5,
         start_time = $6, end_time = $7, price_type = $8, price_amount_satang = $9,
         hours_per_session = $10, occurrence_count = $11, price_per_hour_satang = $12
     WHERE id = $13 AND user_id = $14`,
    [
      input.studentId,
      input.title,
      input.weekday,
      input.startDate,
      input.endDate,
      input.startTime,
      input.endTime,
      input.priceType,
      input.priceAmountSatang,
      input.hoursPerSession,
      input.occurrenceCount,
      input.pricePerHourSatang,
      seriesId,
      userId,
    ],
  );
  return getSeries(userId, seriesId, db);
}

export async function deleteSeries(
  userId: string,
  seriesId: string,
  db: Queryable = getDb(),
): Promise<boolean> {
  const result = await db.query(
    "DELETE FROM schedule_series WHERE id = $1 AND user_id = $2",
    [seriesId, userId],
  );
  return result.rowCount > 0;
}
