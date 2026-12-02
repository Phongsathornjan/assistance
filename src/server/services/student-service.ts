import { AppError } from "@/lib/errors";
import type { StudentInput } from "@/lib/validation/student";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  countSchedulesForStudent,
  createStudent,
  deleteStudent,
  getStudent,
  listStudents,
  updateStudent,
  type StudentWithStats,
} from "@/server/repositories/student-repository";
import { studentStats } from "@/server/services/revenue-service";
import { assertFeature } from "@/server/services/template-service";
import type { Student, User } from "@/types";

export async function listStudentsWithStats(
  user: User,
  db: Queryable = getDb(),
): Promise<StudentWithStats[]> {
  assertFeature(user, "schedule.view");
  const students = await listStudents(user.id, db);
  const stats = await studentStats(user.id, db);
  return students.map((student) => ({
    ...student,
    sessionCount: stats.get(student.id)?.sessionCount ?? 0,
    revenueSatang: stats.get(student.id)?.revenueSatang ?? 0,
  }));
}

export async function createStudentForUser(
  user: User,
  input: StudentInput,
  db: Queryable = getDb(),
): Promise<Student> {
  assertFeature(user, "schedule.create");
  return createStudent(user.id, input, db);
}

export async function updateStudentForUser(
  user: User,
  studentId: string,
  input: Partial<StudentInput>,
  db: Queryable = getDb(),
): Promise<Student> {
  assertFeature(user, "schedule.edit");
  const updated = await updateStudent(user.id, studentId, input, db);
  if (!updated) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");
  return updated;
}

export async function deleteStudentForUser(
  user: User,
  studentId: string,
  db: Queryable = getDb(),
): Promise<void> {
  assertFeature(user, "schedule.edit");
  const student = await getStudent(user.id, studentId, db);
  if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");
  if ((await countSchedulesForStudent(user.id, studentId, db)) > 0) {
    throw new AppError(
      "STUDENT_IN_USE",
      "นักเรียนคนนี้มีตารางสอนอยู่ กรุณาลบตารางก่อน",
    );
  }
  await deleteStudent(user.id, studentId, db);
}
