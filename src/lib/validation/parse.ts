import { z } from "zod";
import { AppError } from "@/lib/errors";

/** แปลง ZodError เป็น AppError VALIDATION_ERROR พร้อม details ราย field */
export function parseInput<T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    throw new AppError(
      "VALIDATION_ERROR",
      details[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
      { issues: details },
    );
  }
  return result.data;
}
