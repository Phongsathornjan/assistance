export interface QueryResult<Row = Record<string, unknown>> {
  rows: Row[];
  rowCount: number;
}

export type DatabaseDialect = "postgres" | "sqlite";

/** ชั้นเชื่อมต่อ DB แบบ async ใช้ร่วมกันทั้ง Postgres (Supabase) และ SQLite (test/local) */
export interface Queryable {
  readonly dialect: DatabaseDialect;
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<Row>>;
  transaction<T>(run: (db: Queryable) => Promise<T>): Promise<T>;
}

/** แปลงค่าจาก driver ให้เป็น ISO 8601 string (UTC) เสมอ */
export function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export function toNullableIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return toIso(value);
}

/** Postgres คืนค่า time เป็น HH:mm:ss — เก็บ/แสดงผลเป็น HH:mm */
export function toTime(value: unknown): string {
  return String(value).slice(0, 5);
}

export function toNumber(value: unknown): number {
  return Number(value);
}
