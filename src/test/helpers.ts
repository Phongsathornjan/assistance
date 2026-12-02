import { createDatabase } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import { createStudent } from "@/server/repositories/student-repository";
import { createUser } from "@/server/repositories/user-repository";
import type { CreateUserInput } from "@/server/repositories/user-repository";

export function makeDb(): Queryable {
  return createDatabase(":memory:");
}

export async function makeUser(db: Queryable, input?: Partial<CreateUserInput>) {
  return createUser(
    {
      displayName: "ครูทดสอบ",
      timezone: "Asia/Bangkok",
      template: "tutor",
      ...input,
    },
    db,
  );
}

export async function makeStudent(
  db: Queryable,
  userId: string,
  name = "น้องมิว",
) {
  return createStudent(userId, { name }, db);
}

export async function errorCode(
  fn: () => Promise<unknown>,
): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "UNKNOWN";
  }
}
