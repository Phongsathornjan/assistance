import { z } from "zod";
import { isDateString, isTimeString, minutesBetweenTimes } from "@/lib/datetime";

export const priceTypeSchema = z.enum(["per_hour", "per_session", "package"]);
export const scheduleStatusSchema = z.enum(["scheduled", "cancelled"]);

const dateField = z
  .string()
  .refine((value) => isDateString(value), { message: "วันที่ไม่ถูกต้อง" });

const timeField = z
  .string()
  .refine((value) => isTimeString(value), { message: "เวลาไม่ถูกต้อง (HH:MM)" });

const priceField = z
  .number()
  .int("ราคาต้องเป็นจำนวนเต็มสตางค์")
  .min(0, "ราคาต้องไม่ติดลบ")
  .max(100_000_000_00, "ราคาสูงเกินไป");

export const createScheduleSchema = z
  .object({
    studentId: z.string().min(1, "กรุณาเลือกนักเรียน"),
    title: z.string().trim().max(200).optional(),
    date: dateField,
    startTime: timeField,
    endTime: timeField,
    priceType: z.enum(["per_hour", "per_session"]),
    priceAmountSatang: priceField,
    note: z.string().trim().max(1000).optional(),
  })
  .refine((value) => minutesBetweenTimes(value.startTime, value.endTime) > 0, {
    message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม",
    path: ["endTime"],
  });

export const updateScheduleSchema = z
  .object({
    studentId: z.string().min(1).optional(),
    title: z.string().trim().max(200).optional(),
    date: dateField.optional(),
    startTime: timeField.optional(),
    endTime: timeField.optional(),
    priceType: z.enum(["per_hour", "per_session"]).optional(),
    priceAmountSatang: priceField.optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine(
    (value) =>
      value.startTime === undefined ||
      value.endTime === undefined ||
      minutesBetweenTimes(value.startTime, value.endTime) > 0,
    { message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม", path: ["endTime"] },
  );

export const cancelScheduleSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const scheduleListQuerySchema = z.object({
  from: dateField.optional(),
  to: dateField.optional(),
  studentId: z.string().optional(),
  status: scheduleStatusSchema.optional(),
});

export const revenueQuerySchema = z.object({
  from: dateField.optional(),
  to: dateField.optional(),
  studentId: z.string().optional(),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
export type ScheduleListQuery = z.infer<typeof scheduleListQuerySchema>;
