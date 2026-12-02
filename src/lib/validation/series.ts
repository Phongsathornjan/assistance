import { z } from "zod";
import { isDateString, isTimeString, minutesBetweenTimes } from "@/lib/datetime";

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

const createBase = z.object({
  studentId: z.string().min(1, "กรุณาเลือกนักเรียน"),
  title: z.string().trim().max(200).optional(),
  weekday: z.number().int().min(0).max(6),
  startDate: dateField,
  endDate: dateField,
  startTime: timeField,
  endTime: timeField,
  priceType: z.enum(["per_hour", "package"]),
  priceAmountSatang: priceField,
});

const updateBase = createBase.partial();

export const createSeriesSchema = createBase
  .refine((value) => value.startDate <= value.endDate, {
    message: "วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด",
    path: ["endDate"],
  })
  .refine((value) => minutesBetweenTimes(value.startTime, value.endTime) > 0, {
    message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม",
    path: ["endTime"],
  })
  .refine(
    (value) => value.priceType !== "package" || value.priceAmountSatang > 0,
    { message: "ราคาเหมาต้องมากกว่า 0", path: ["priceAmountSatang"] },
  );

export const updateSeriesSchema = updateBase
  .refine(
    (value) =>
      value.startDate === undefined ||
      value.endDate === undefined ||
      value.startDate <= value.endDate,
    { message: "วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด", path: ["endDate"] },
  )
  .refine(
    (value) =>
      value.startTime === undefined ||
      value.endTime === undefined ||
      minutesBetweenTimes(value.startTime, value.endTime) > 0,
    { message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม", path: ["endTime"] },
  )
  .refine(
    (value) =>
      value.priceType === undefined ||
      value.priceType !== "package" ||
      value.priceAmountSatang === undefined ||
      value.priceAmountSatang > 0,
    { message: "ราคาเหมาต้องมากกว่า 0", path: ["priceAmountSatang"] },
  );

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;
export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;
