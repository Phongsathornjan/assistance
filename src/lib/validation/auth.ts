import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "กรุณากรอกอีเมล")
  .max(254, "อีเมลยาวเกินไป")
  .pipe(z.email("รูปแบบอีเมลไม่ถูกต้อง"));

export const otpPurposeSchema = z.enum(["signup", "login"]);

export const requestOtpSchema = z
  .object({
    email: emailSchema,
    purpose: otpPurposeSchema,
    displayName: z.string().trim().max(100, "ชื่อยาวเกินไป").optional(),
  })
  .superRefine((value, ctx) => {
    if (value.purpose === "signup" && !value.displayName) {
      ctx.addIssue({
        code: "custom",
        path: ["displayName"],
        message: "กรุณากรอกชื่อที่ใช้แสดง",
      });
    }
  });

export const resendOtpSchema = z.object({
  email: emailSchema,
  purpose: otpPurposeSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  purpose: otpPurposeSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "รหัส OTP ต้องเป็นตัวเลข 6 หลัก"),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
