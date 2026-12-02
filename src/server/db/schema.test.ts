import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { migrateSchema } from "@/server/db/schema";

function oldDatabase(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      line_user_id TEXT UNIQUE,
      display_name TEXT NOT NULL,
      template TEXT NOT NULL DEFAULT 'tutor',
      timezone TEXT NOT NULL DEFAULT 'Asia/Bangkok',
      default_price_type TEXT,
      default_price_amount_satang INTEGER,
      created_at TEXT NOT NULL
    );
  `);
  db.prepare(
    `INSERT INTO users (id, display_name, created_at) VALUES (?, ?, ?)`,
  ).run("old-user", "ครูเดิม", "2026-12-01T00:00:00.000Z");
  return db;
}

function columnNames(db: DatabaseSync): string[] {
  return (
    db.prepare("PRAGMA table_info(users)").all() as unknown as {
      name: string;
    }[]
  ).map((column) => column.name);
}

describe("migrateSchema", () => {
  it("เพิ่มคอลัมน์อีเมลให้ DB เดิมโดยข้อมูลไม่หาย", () => {
    const db = oldDatabase();
    migrateSchema(db);

    expect(columnNames(db)).toContain("email");
    expect(columnNames(db)).toContain("email_verified_at");
    const rows = db.prepare("SELECT * FROM users").all() as unknown as {
      id: string;
      display_name: string;
      email: string | null;
    }[];
    expect(rows).toHaveLength(1);
    expect(rows[0].display_name).toBe("ครูเดิม");
    expect(rows[0].email).toBeNull();
  });

  it("รันซ้ำได้โดยไม่ error", () => {
    const db = oldDatabase();
    migrateSchema(db);
    expect(() => migrateSchema(db)).not.toThrow();
  });

  it("กันอีเมลซ้ำแบบไม่สนตัวพิมพ์เล็กใหญ่", () => {
    const db = oldDatabase();
    migrateSchema(db);
    db.prepare(
      "INSERT INTO users (id, display_name, email, created_at) VALUES (?, ?, ?, ?)",
    ).run("user-a", "A", "Tutor@Example.com", "2026-12-02T00:00:00.000Z");

    expect(() =>
      db
        .prepare(
          "INSERT INTO users (id, display_name, email, created_at) VALUES (?, ?, ?, ?)",
        )
        .run("user-b", "B", "tutor@example.com", "2026-12-02T00:00:00.000Z"),
    ).toThrow();
  });
});
