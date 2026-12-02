import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { QueryResult, Queryable } from "./types";

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  line_user_id TEXT UNIQUE,
  email TEXT,
  email_verified_at TEXT,
  display_name TEXT NOT NULL,
  template TEXT NOT NULL DEFAULT 'tutor',
  timezone TEXT NOT NULL DEFAULT 'Asia/Bangkok',
  default_price_type TEXT,
  default_price_amount_satang INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_otps (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  display_name TEXT,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schedule_series (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id),
  title TEXT NOT NULL,
  weekday INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  price_type TEXT NOT NULL,
  price_amount_satang INTEGER NOT NULL,
  hours_per_session REAL NOT NULL,
  occurrence_count INTEGER NOT NULL,
  price_per_hour_satang INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id),
  series_id TEXT REFERENCES schedule_series(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  price_type TEXT NOT NULL,
  price_amount_satang INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  cancelled_at TEXT,
  cancel_reason TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_user ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_schedules_user_start ON schedules(user_id, start_at);
CREATE INDEX IF NOT EXISTS idx_schedules_series ON schedules(series_id);
CREATE INDEX IF NOT EXISTS idx_series_user ON schedule_series(user_id);
CREATE INDEX IF NOT EXISTS idx_email_otps_lookup ON email_otps(email, created_at);
`;

/**
 * เติมคอลัมน์ที่เพิ่มภายหลังให้ DB เดิม (idempotent)
 * SQLite ไม่รองรับ `ALTER TABLE ... ADD COLUMN` พร้อม UNIQUE จึงแยกสร้าง index
 */
export function migrateSchema(db: DatabaseSync): void {
  const userColumns = db.prepare("PRAGMA table_info(users)").all() as unknown as {
    name: string;
  }[];
  const hasColumn = (name: string) =>
    userColumns.some((column) => column.name === name);

  if (!hasColumn("email")) {
    db.exec("ALTER TABLE users ADD COLUMN email TEXT");
  }
  if (!hasColumn("email_verified_at")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified_at TEXT");
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email
      ON users (email COLLATE NOCASE)
      WHERE email IS NOT NULL;
  `);
}

/** เปิด SQLite ดิบ (ใช้ใน unit test ของ schema) */
export function openSqliteDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec(SCHEMA_SQL);
  migrateSchema(db);
  return db;
}

/**
 * SQLite ใช้ `?` เป็น placeholder — แปลง `$1, $2, ...` ให้อัตโนมัติ
 * พร้อมเรียงค่า params ตามลำดับที่ปรากฏใน SQL
 */
function bindPlaceholders(
  sql: string,
  params: readonly unknown[],
): { text: string; values: unknown[] } {
  const values: unknown[] = [];
  const text = sql.replace(/\$(\d+)/g, (_match, index: string) => {
    values.push(params[Number(index) - 1]);
    return "?";
  });
  return { text, values };
}

const READ_STATEMENT = /^(select|with|pragma)\b/;

/** สร้าง adapter SQLite (ใช้ใน unit test ด้วย `:memory:`) */
export function createSqliteDatabase(dbPath: string): Queryable {
  const raw = openSqliteDatabase(dbPath);

  const api: Queryable = {
    dialect: "sqlite",
    async query<Row extends Record<string, unknown>>(
      text: string,
      params: readonly unknown[] = [],
    ): Promise<QueryResult<Row>> {
      const { text: sql, values } = bindPlaceholders(text, params);
      const statement = raw.prepare(sql);
      if (READ_STATEMENT.test(sql.trimStart().toLowerCase())) {
        const rows = statement.all(...(values as never[])) as Row[];
        return { rows, rowCount: rows.length };
      }
      const result = statement.run(...(values as never[]));
      return { rows: [], rowCount: Number(result.changes) };
    },
    async transaction<T>(run: (db: Queryable) => Promise<T>): Promise<T> {
      raw.exec("BEGIN");
      try {
        const result = await run(api);
        raw.exec("COMMIT");
        return result;
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };

  return api;
}
