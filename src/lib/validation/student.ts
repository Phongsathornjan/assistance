import { z } from "zod";

export const studentSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อนักเรียน").max(100),
  note: z.string().trim().max(500).optional(),
});

export const updateStudentSchema = studentSchema.partial();

export const meSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  defaultPriceType: z.enum(["per_hour", "per_session"]).nullable().optional(),
  defaultPriceAmountSatang: z
    .number()
    .int()
    .min(0)
    .max(100_000_000_00)
    .nullable()
    .optional(),
});

export type StudentInput = z.infer<typeof studentSchema>;
export type MeSettingsInput = z.infer<typeof meSettingsSchema>;
