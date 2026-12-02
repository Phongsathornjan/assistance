import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { DEFAULT_TIMEZONE } from "@/lib/datetime";
import { AppError } from "@/lib/errors";
import type { RequestOtpInput, VerifyOtpInput } from "@/lib/validation/auth";
import { getDb } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import {
  sendOtpEmail,
  type SendOtpEmail,
} from "@/server/email/otp-mailer";
import {
  consumeEmailOtp,
  consumeOpenEmailOtps,
  countEmailOtpsSince,
  createEmailOtp,
  deleteEmailOtp,
  deleteEmailOtpsOlderThan,
  getActiveEmailOtp,
  getLatestEmailOtp,
  incrementEmailOtpAttempts,
} from "@/server/repositories/email-otp-repository";
import {
  createUser,
  getUserByEmail,
  type CreateUserInput,
} from "@/server/repositories/user-repository";
import type { OtpPurpose, User } from "@/types";

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_REQUESTS_PER_HOUR = 5;

const HOUR_MS = 60 * 60 * 1000;
const OTP_RETENTION_MS = 7 * 24 * HOUR_MS;

export interface AuthServiceDeps {
  db?: Queryable;
  now?: Date;
  generateCode?: () => string;
  sendEmail?: SendOtpEmail;
}

export interface EmailOtpRequestResult {
  email: string;
  purpose: OtpPurpose;
  expiresAt: string;
}

export interface VerifyEmailOtpResult {
  user: User;
  isNewUser: boolean;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function otpSecret(): string {
  return (
    process.env.OTP_SECRET ??
    process.env.SESSION_SECRET ??
    "sindy-local-dev-secret"
  );
}

function hashOtp(
  id: string,
  email: string,
  purpose: OtpPurpose,
  code: string,
): string {
  return createHmac("sha256", otpSecret())
    .update(`${id}:${email}:${purpose}:${code}`)
    .digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export async function requestEmailOtp(
  input: RequestOtpInput,
  deps: AuthServiceDeps = {},
): Promise<EmailOtpRequestResult> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();
  const nowIso = now.toISOString();
  const email = normalizeEmail(input.email);
  const existing = await getUserByEmail(email, db);
  const latest = await getLatestEmailOtp(email, input.purpose, db);

  if (input.purpose === "signup" && existing) {
    throw new AppError(
      "EMAIL_ALREADY_REGISTERED",
      "อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ",
    );
  }
  if (input.purpose === "login" && !existing) {
    throw new AppError(
      "EMAIL_NOT_REGISTERED",
      "ไม่พบบัญชีที่ใช้อีเมลนี้ กรุณาสมัครก่อน",
    );
  }

  const displayName = (input.displayName ?? latest?.displayName ?? "").trim();
  if (input.purpose === "signup" && !displayName) {
    throw new AppError("VALIDATION_ERROR", "กรุณากรอกชื่อที่ใช้แสดง");
  }

  if (latest) {
    const elapsedMs = now.getTime() - Date.parse(latest.createdAt);
    const cooldownMs = OTP_RESEND_COOLDOWN_SECONDS * 1000;
    if (elapsedMs < cooldownMs) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((cooldownMs - elapsedMs) / 1000),
      );
      throw new AppError(
        "OTP_RATE_LIMITED",
        `กรุณารอ ${retryAfterSeconds} วินาทีก่อนขอรหัสใหม่`,
        { retryAfterSeconds },
      );
    }
  }

  const sinceIso = new Date(now.getTime() - HOUR_MS).toISOString();
  if ((await countEmailOtpsSince(email, sinceIso, db)) >= OTP_MAX_REQUESTS_PER_HOUR) {
    throw new AppError(
      "OTP_RATE_LIMITED",
      "ขอรหัส OTP บ่อยเกินไป กรุณาลองใหม่ภายหลัง",
    );
  }

  await deleteEmailOtpsOlderThan(
    new Date(now.getTime() - OTP_RETENTION_MS).toISOString(),
    db,
  );

  const id = randomUUID();
  const code = (deps.generateCode ?? generateOtpCode)();
  const expiresAt = new Date(
    now.getTime() + OTP_TTL_MINUTES * 60 * 1000,
  ).toISOString();

  await createEmailOtp(
    {
      id,
      email,
      purpose: input.purpose,
      displayName: input.purpose === "signup" ? displayName : null,
      codeHash: hashOtp(id, email, input.purpose, code),
      expiresAt,
      createdAt: nowIso,
    },
    db,
  );

  try {
    await (deps.sendEmail ?? sendOtpEmail)({
      to: email,
      code,
      purpose: input.purpose,
      expiresMinutes: OTP_TTL_MINUTES,
    });
  } catch (error) {
    await deleteEmailOtp(id, db);
    throw error;
  }

  await consumeOpenEmailOtps(email, input.purpose, nowIso, id, db);

  return { email, purpose: input.purpose, expiresAt };
}

export async function verifyEmailOtp(
  input: VerifyOtpInput,
  deps: AuthServiceDeps = {},
): Promise<VerifyEmailOtpResult> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();
  const nowIso = now.toISOString();
  const email = normalizeEmail(input.email);
  const otp = await getActiveEmailOtp(email, input.purpose, nowIso, db);

  if (!otp) {
    const latest = await getLatestEmailOtp(email, input.purpose, db);
    if (
      latest &&
      !latest.consumedAt &&
      Date.parse(latest.expiresAt) <= now.getTime()
    ) {
      throw new AppError(
        "OTP_EXPIRED",
        "รหัส OTP หมดอายุแล้ว กรุณาขอรหัสใหม่",
      );
    }
    throw new AppError("OTP_INVALID", "รหัส OTP ไม่ถูกต้องหรือถูกใช้ไปแล้ว");
  }

  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await consumeEmailOtp(otp.id, nowIso, db);
    throw new AppError(
      "OTP_INVALID",
      "พิมพ์รหัสผิดหลายครั้งเกินไป กรุณาขอรหัสใหม่",
    );
  }

  const expectedHash = hashOtp(otp.id, email, input.purpose, input.code);
  if (!safeEqual(expectedHash, otp.codeHash)) {
    const attempts = await incrementEmailOtpAttempts(otp.id, db);
    if (attempts >= OTP_MAX_ATTEMPTS) {
      await consumeEmailOtp(otp.id, nowIso, db);
    }
    throw new AppError("OTP_INVALID", "รหัส OTP ไม่ถูกต้อง");
  }

  await consumeEmailOtp(otp.id, nowIso, db);

  if (input.purpose === "login") {
    const user = await getUserByEmail(email, db);
    if (!user) {
      throw new AppError(
        "EMAIL_NOT_REGISTERED",
        "ไม่พบบัญชีที่ใช้อีเมลนี้ กรุณาสมัครก่อน",
      );
    }
    return { user, isNewUser: false };
  }

  if (await getUserByEmail(email, db)) {
    throw new AppError(
      "EMAIL_ALREADY_REGISTERED",
      "อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ",
    );
  }

  const createInput: CreateUserInput = {
    displayName: otp.displayName?.trim() || email.split("@")[0] || "ผู้ใช้ Sindy",
    email,
    emailVerifiedAt: nowIso,
    template: "tutor",
    timezone: process.env.APP_TIMEZONE ?? DEFAULT_TIMEZONE,
  };

  const user = await createUser(createInput, db);
  return { user, isNewUser: true };
}
