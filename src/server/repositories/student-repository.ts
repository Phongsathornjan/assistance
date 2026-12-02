import { randomUUID } from "node:crypto";
import { getDb, toIso } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import type { Student } from "@/types";

interface StudentRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  name: string;
  note: string;
  created_at: string;
}

export interface StudentWithStats extends Student {
  sessionCount: number;
  revenueSatang: number;
}

function mapStudent(row: StudentRow): Student {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    note: row.note,
    createdAt: toIso(row.created_at),
  };
}

export async function listStudents(
  userId: string,
  db: Queryable = getDb(),
): Promise<Student[]> {
  const { rows } = await db.query<StudentRow>(
    "SELECT * FROM students WHERE user_id = $1 ORDER BY lower(name) ASC",
    [userId],
  );
  return rows.map(mapStudent);
}

export async function getStudent(
  userId: string,
  studentId: string,
  db: Queryable = getDb(),
): Promise<Student | null> {
  const { rows } = await db.query<StudentRow>(
    "SELECT * FROM students WHERE id = $1 AND user_id = $2",
    [studentId, userId],
  );
  return rows[0] ? mapStudent(rows[0]) : null;
}

export async function createStudent(
  userId: string,
  input: { name: string; note?: string },
  db: Queryable = getDb(),
): Promise<Student> {
  const id = randomUUID();
  await db.query(
    "INSERT INTO students (id, user_id, name, note, created_at) VALUES ($1, $2, $3, $4, $5)",
    [id, userId, input.name, input.note ?? "", new Date().toISOString()],
  );
  const student = await getStudent(userId, id, db);
  if (!student) throw new Error("สร้างนักเรียนไม่สำเร็จ");
  return student;
}

export async function updateStudent(
  userId: string,
  studentId: string,
  patch: { name?: string; note?: string },
  db: Queryable = getDb(),
): Promise<Student | null> {
  const current = await getStudent(userId, studentId, db);
  if (!current) return null;
  await db.query(
    "UPDATE students SET name = $1, note = $2 WHERE id = $3 AND user_id = $4",
    [patch.name ?? current.name, patch.note ?? current.note, studentId, userId],
  );
  return getStudent(userId, studentId, db);
}

export async function deleteStudent(
  userId: string,
  studentId: string,
  db: Queryable = getDb(),
): Promise<boolean> {
  const result = await db.query(
    "DELETE FROM students WHERE id = $1 AND user_id = $2",
    [studentId, userId],
  );
  return result.rowCount > 0;
}

export async function countSchedulesForStudent(
  userId: string,
  studentId: string,
  db: Queryable = getDb(),
): Promise<number> {
  const { rows } = await db.query<{ count: number }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE user_id = $1 AND student_id = $2",
    [userId, studentId],
  );
  return Number(rows[0]?.count ?? 0);
}
