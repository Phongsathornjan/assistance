import path from "node:path";
import { createPostgresDatabase } from "./postgres";
import { createSqliteDatabase } from "./sqlite";
import type { Queryable } from "./types";

function defaultSqlitePath(): string {
  return path.join(
    process.cwd(),
    ".data",
    process.env.NODE_ENV === "test" ? "test.db" : "sindy.db",
  );
}

const globalForDb = globalThis as unknown as { sindyDb?: Queryable };

/**
 * คืน connection ที่ใช้ทั้งแอป
 * - ถ้ามี `DB_URL` → ต่อ Postgres (Supabase session pooler)
 * - ถ้าไม่มี → fallback ไป SQLite local (`.data/sindy.db`)
 */
export function getDb(): Queryable {
  if (globalForDb.sindyDb) return globalForDb.sindyDb;

  const dbUrl = process.env.DB_URL?.trim();
  const db = dbUrl
    ? createPostgresDatabase(dbUrl)
    : createSqliteDatabase(process.env.SINDY_DB_PATH ?? defaultSqlitePath());

  globalForDb.sindyDb = db;
  return db;
}

/** ล้าง singleton (ใช้ใน test ที่ต้องการสลับ DB) */
export function resetDb(): void {
  globalForDb.sindyDb = undefined;
}

export function withTransaction<T>(
  db: Queryable,
  run: (tx: Queryable) => Promise<T>,
): Promise<T> {
  return db.transaction(run);
}
