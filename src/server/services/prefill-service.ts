import { calcScheduleRevenueSatang } from "@/lib/money";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  findLatestScheduleForStudent,
} from "@/server/repositories/schedule-repository";
import { getStudent } from "@/server/repositories/student-repository";
import { scheduleMinutes } from "@/server/services/revenue-service";
import { assertFeature } from "@/server/services/template-service";
import type { PriceType, User } from "@/types";
import { AppError } from "@/lib/errors";

export interface PrefillResult {
  priceType: PriceType | null;
  priceAmountSatang: number | null;
  source: "student" | "default" | "none";
}

export async function getPricePrefill(
  user: User,
  studentId: string | undefined,
  db: Queryable = getDb(),
): Promise<PrefillResult> {
  assertFeature(user, "schedule.create");
  if (studentId) {
    const student = await getStudent(user.id, studentId, db);
    if (!student) throw new AppError("NOT_FOUND", "ไม่พบนักเรียนคนนี้");
    const latest = await findLatestScheduleForStudent(user.id, studentId, db);
    if (latest) {
      if (latest.priceType === "package") {
        const minutes = scheduleMinutes(latest);
        const perHour =
          minutes > 0
            ? Math.round((latest.priceAmountSatang * 60) / minutes)
            : latest.priceAmountSatang;
        return {
          priceType: "per_hour",
          priceAmountSatang: perHour,
          source: "student",
        };
      }
      return {
        priceType: latest.priceType,
        priceAmountSatang: latest.priceAmountSatang,
        source: "student",
      };
    }
  }

  if (user.defaultPriceType && user.defaultPriceAmountSatang !== null) {
    return {
      priceType: user.defaultPriceType,
      priceAmountSatang: user.defaultPriceAmountSatang,
      source: "default",
    };
  }

  return { priceType: null, priceAmountSatang: null, source: "none" };
}

export function prefillHint(result: PrefillResult): string {
  if (result.source === "student") return "ใช้ราคาล่าสุดของนักเรียนคนนี้";
  if (result.source === "default") return "ใช้ราคาเริ่มต้นของคุณ";
  return "";
}

export function calculatePreview(
  priceType: "per_hour" | "per_session",
  priceAmountSatang: number,
  minutes: number,
): number {
  return calcScheduleRevenueSatang(priceType, priceAmountSatang, minutes);
}
