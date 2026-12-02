import pg from "pg";
import type { QueryResult, Queryable } from "./types";

const { Pool, types } = pg;

/**
 * ค่าเริ่มต้นของ `pg` จะแปลง date/timestamp เป็น JS Date
 * แต่แอปเก็บ/ส่งต่อเวลาเป็น ISO string และวันที่เป็น YYYY-MM-DD จึง fix type parser
 */
types.setTypeParser(1082, (value: string) => value); // date
types.setTypeParser(1083, (value: string) => value); // time
types.setTypeParser(1114, (value: string) => {
  // timestamp without time zone (เก็บเป็น UTC)
  return new Date(`${value.replace(" ", "T")}Z`).toISOString();
});
types.setTypeParser(1184, (value: string) => new Date(value).toISOString()); // timestamptz
types.setTypeParser(1700, (value: string) => Number(value)); // numeric
types.setTypeParser(20, (value: string) => Number(value)); // bigint (COUNT(*))

export const SCHEMA_NAME = "sindy";

/**
 * schema ของ Sindy แยกออกจาก `public` เพราะ Supabase project นี้อาจมีตารางของแอปอื่นอยู่แล้ว
 * (เช่น public.users) — ใช้ schema `sindy` เพื่อไม่ให้ชนกันและไม่ถูก expose ผ่าน PostgREST
 */
export const POSTGRES_SCHEMA_SQL = `
CREATE SCHEMA IF NOT EXISTS sindy;

CREATE TABLE IF NOT EXISTS sindy.users (
  id uuid PRIMARY KEY,
  line_user_id text UNIQUE,
  email text,
  email_verified_at timestamptz,
  display_name text NOT NULL,
  template text NOT NULL DEFAULT 'tutor' CHECK (template IN ('tutor')),
  timezone text NOT NULL DEFAULT 'Asia/Bangkok',
  default_price_type text CHECK (default_price_type IN ('per_hour', 'per_session', 'package')),
  default_price_amount_satang integer CHECK (default_price_amount_satang >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE sindy.users ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE sindy.users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email
  ON sindy.users (lower(email))
  WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS sindy.email_otps (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('signup', 'login')),
  display_name text,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_otps_lookup
  ON sindy.email_otps (email, purpose, created_at);

CREATE TABLE IF NOT EXISTS sindy.students (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES sindy.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sindy.schedule_series (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES sindy.users (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES sindy.students (id),
  title text NOT NULL,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_date date NOT NULL,
  end_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  price_type text NOT NULL CHECK (price_type IN ('per_hour', 'package')),
  price_amount_satang integer NOT NULL CHECK (price_amount_satang >= 0),
  hours_per_session numeric(6, 2) NOT NULL CHECK (hours_per_session > 0),
  occurrence_count integer NOT NULL CHECK (occurrence_count > 0),
  price_per_hour_satang integer NOT NULL CHECK (price_per_hour_satang >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT series_date_range CHECK (start_date <= end_date),
  CONSTRAINT series_time_range CHECK (end_time > start_time),
  CONSTRAINT series_package_price CHECK (price_type <> 'package' OR price_amount_satang > 0)
);

CREATE TABLE IF NOT EXISTS sindy.schedules (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES sindy.users (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES sindy.students (id),
  series_id uuid REFERENCES sindy.schedule_series (id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  price_type text NOT NULL CHECK (price_type IN ('per_hour', 'per_session', 'package')),
  price_amount_satang integer NOT NULL CHECK (price_amount_satang >= 0),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  cancelled_at timestamptz,
  cancel_reason text,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT schedule_time_range CHECK (end_at > start_at)
);

CREATE INDEX IF NOT EXISTS idx_students_user ON sindy.students (user_id);
CREATE INDEX IF NOT EXISTS idx_schedules_user_start ON sindy.schedules (user_id, start_at);
CREATE INDEX IF NOT EXISTS idx_schedules_series ON sindy.schedules (series_id);
CREATE INDEX IF NOT EXISTS idx_series_user ON sindy.schedule_series (user_id);

CREATE OR REPLACE FUNCTION sindy.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS schedules_set_updated_at ON sindy.schedules;
CREATE TRIGGER schedules_set_updated_at
BEFORE UPDATE ON sindy.schedules
FOR EACH ROW EXECUTE FUNCTION sindy.set_updated_at();
`;

function toResult<Row extends Record<string, unknown>>(result: {
  rows: unknown[];
  rowCount: number | null;
}): QueryResult<Row> {
  return {
    rows: result.rows as Row[],
    rowCount: result.rowCount ?? result.rows.length,
  };
}

export interface PostgresDatabaseOptions {
  /** จำนวน connection สูงสุดใน pool (session pooler ของ Supabase รองรับได้หลาย connection) */
  maxConnections?: number;
}

export function createPostgresDatabase(
  connectionString: string,
  options: PostgresDatabaseOptions = {},
): Queryable {
  const isLocal = /(^|@)(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const pool = new Pool({
    connectionString,
    max: options.maxConnections ?? Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  pool.on("error", (error) => {
    console.error("[db] idle postgres client error:", error.message);
  });

  // ทุก connection ใช้ schema `sindy` ก่อน `public`
  pool.on("connect", (client) => {
    client
      .query(`SET search_path TO ${SCHEMA_NAME}, public`)
      .catch((error: Error) => {
        console.error("[db] failed to set search_path:", error.message);
      });
  });

  let initPromise: Promise<void> | null = null;
  const ready = (): Promise<void> => {
    if (!initPromise) {
      initPromise = (async () => {
        const client = await pool.connect();
        try {
          await client.query(`SET search_path TO ${SCHEMA_NAME}, public`);
          await client.query(POSTGRES_SCHEMA_SQL);
        } finally {
          client.release();
        }
      })().catch((error) => {
        initPromise = null;
        throw error;
      });
    }
    return initPromise;
  };

  const query = async <Row extends Record<string, unknown>>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<Row>> => {
    await ready();
    const result = await pool.query(text, params as unknown[]);
    return toResult<Row>(result);
  };

  const api: Queryable = {
    dialect: "postgres",
    query,
    async transaction<T>(run: (db: Queryable) => Promise<T>): Promise<T> {
      await ready();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const tx: Queryable = {
          dialect: "postgres",
          async query<Row extends Record<string, unknown>>(
            text: string,
            params: readonly unknown[] = [],
          ): Promise<QueryResult<Row>> {
            const result = await client.query(text, params as unknown[]);
            return toResult<Row>(result);
          },
          transaction: (inner) => inner(tx),
        };
        const result = await run(tx);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };

  return api;
}
