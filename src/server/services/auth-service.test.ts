import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { getLatestEmailOtp } from "@/server/repositories/email-otp-repository";
import {
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  generateOtpCode,
  requestEmailOtp,
  verifyEmailOtp,
} from "@/server/services/auth-service";
import { makeDb, makeUser } from "@/test/helpers";
import type { OtpEmailMessage, SendOtpEmail } from "@/server/email/otp-mailer";
import type { RequestOtpInput } from "@/lib/validation/auth";

const BASE = new Date("2026-12-02T10:00:00.000Z");

function at(seconds: number): Date {
  return new Date(BASE.getTime() + seconds * 1000);
}

function okSender() {
  return vi.fn(async (_message: OtpEmailMessage) => {});
}

async function errorCodeOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "UNKNOWN";
  }
}

function signupInput(overrides: Partial<RequestOtpInput> = {}): RequestOtpInput {
  return {
    email: "new@example.com",
    purpose: "signup",
    displayName: "ครูใหม่",
    ...overrides,
  };
}

describe("requestEmailOtp", () => {
  it("ส่งรหัส 6 หลักและเก็บเฉพาะ hash ไม่เก็บ plaintext", async () => {
    const db = makeDb();
    const sendEmail = okSender();

    const result = await requestEmailOtp(
      signupInput({ email: " New@Example.com " }),
      { db, now: BASE, generateCode: () => "123456", sendEmail },
    );

    expect(result.email).toBe("new@example.com");
    expect(result.expiresAt).toBe(
      new Date(BASE.getTime() + OTP_TTL_MINUTES * 60 * 1000).toISOString(),
    );
    expect(sendEmail).toHaveBeenCalledWith({
      to: "new@example.com",
      code: "123456",
      purpose: "signup",
      expiresMinutes: OTP_TTL_MINUTES,
    });

    const otp = await getLatestEmailOtp("new@example.com", "signup", db);
    expect(otp).not.toBeNull();
    expect(otp?.codeHash).not.toContain("123456");
    expect(otp?.displayName).toBe("ครูใหม่");
  });

  it("ปฏิเสธอีเมลที่สมัครแล้ว", async () => {
    const db = makeDb();
    await makeUser(db, { email: "used@example.com", emailVerifiedAt: BASE.toISOString() });

    expect(
      await errorCodeOf(
        requestEmailOtp(
          signupInput({ email: "used@example.com" }),
          { db, now: BASE, sendEmail: okSender() },
        ),
      ),
    ).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("ปฏิเสธการเข้าสู่ระบบด้วยอีเมลที่ยังไม่มีบัญชี", async () => {
    const db = makeDb();

    expect(
      await errorCodeOf(
        requestEmailOtp(
          { email: "missing@example.com", purpose: "login" },
          { db, now: BASE, sendEmail: okSender() },
        ),
      ),
    ).toBe("EMAIL_NOT_REGISTERED");
  });

  it("ต้องมีชื่อที่ใช้แสดงตอนสมัคร", async () => {
    const db = makeDb();

    expect(
      await errorCodeOf(
        requestEmailOtp(
          { email: "noname@example.com", purpose: "signup" },
          { db, now: BASE, sendEmail: okSender() },
        ),
      ),
    ).toBe("VALIDATION_ERROR");
  });

  it("จำกัดการขอรหัสใหม่ภายใน 60 วินาที", async () => {
    const db = makeDb();
    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      sendEmail: okSender(),
    });

    const cooldown = OTP_RESEND_COOLDOWN_SECONDS - 1;
    expect(
      await errorCodeOf(
        requestEmailOtp(signupInput(), {
          db,
          now: at(cooldown),
          sendEmail: okSender(),
        }),
      ),
    ).toBe("OTP_RATE_LIMITED");
  });

  it("จำกัดจำนวนครั้งต่อชั่วโมง", async () => {
    const db = makeDb();
    for (let i = 0; i < 5; i += 1) {
      await requestEmailOtp(signupInput(), {
        db,
        now: at(i * (OTP_RESEND_COOLDOWN_SECONDS + 1)),
        sendEmail: okSender(),
      });
    }

    expect(
      await errorCodeOf(
        requestEmailOtp(signupInput(), {
          db,
          now: at(5 * (OTP_RESEND_COOLDOWN_SECONDS + 1)),
          sendEmail: okSender(),
        }),
      ),
    ).toBe("OTP_RATE_LIMITED");
  });

  it("ลบรหัสที่สร้างไว้เมื่อส่งอีเมลไม่สำเร็จ", async () => {
    const db = makeDb();
    const sendEmail = vi.fn(async () => {
      throw new AppError("EMAIL_SEND_FAILED", "ส่งไม่สำเร็จ");
    }) as unknown as SendOtpEmail;

    expect(
      await errorCodeOf(
        requestEmailOtp(signupInput(), { db, now: BASE, sendEmail }),
      ),
    ).toBe("EMAIL_SEND_FAILED");
    expect(await getLatestEmailOtp("new@example.com", "signup", db)).toBeNull();
  });

  it("รหัสใหม่ทำให้รหัสเก่าใช้ไม่ได้", async () => {
    const db = makeDb();
    const generateCode = vi
      .fn<() => string>()
      .mockReturnValueOnce("111111")
      .mockReturnValueOnce("222222");

    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      generateCode,
      sendEmail: okSender(),
    });
    await requestEmailOtp(signupInput(), {
      db,
      now: at(OTP_RESEND_COOLDOWN_SECONDS + 1),
      generateCode,
      sendEmail: okSender(),
    });

    expect(
      await errorCodeOf(
        verifyEmailOtp(
          { email: "new@example.com", purpose: "signup", code: "111111" },
          { db, now: at(OTP_RESEND_COOLDOWN_SECONDS + 2) },
        ),
      ),
    ).toBe("OTP_INVALID");

    const result = await verifyEmailOtp(
      { email: "new@example.com", purpose: "signup", code: "222222" },
      { db, now: at(OTP_RESEND_COOLDOWN_SECONDS + 2) },
    );
    expect(result.isNewUser).toBe(true);
  });
});

describe("verifyEmailOtp", () => {
  it("ยืนยันสำเร็จแล้วสร้าง user พร้อมอีเมลที่ verified", async () => {
    const db = makeDb();
    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      generateCode: () => "123456",
      sendEmail: okSender(),
    });

    const verifyAt = at(60);
    const result = await verifyEmailOtp(
      { email: "NEW@example.com", purpose: "signup", code: "123456" },
      { db, now: verifyAt },
    );

    expect(result.isNewUser).toBe(true);
    expect(result.user.email).toBe("new@example.com");
    expect(result.user.emailVerifiedAt).toBe(verifyAt.toISOString());
    expect(result.user.displayName).toBe("ครูใหม่");
    expect(result.user.template).toBe("tutor");
  });

  it("ใช้รหัสซ้ำไม่ได้", async () => {
    const db = makeDb();
    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      generateCode: () => "123456",
      sendEmail: okSender(),
    });

    await verifyEmailOtp(
      { email: "new@example.com", purpose: "signup", code: "123456" },
      { db, now: at(10) },
    );

    expect(
      await errorCodeOf(
        verifyEmailOtp(
          { email: "new@example.com", purpose: "signup", code: "123456" },
          { db, now: at(20) },
        ),
      ),
    ).toBe("OTP_INVALID");
  });

  it("พิมพ์ผิดครบ 5 ครั้งแล้วรหัสถูกปิด", async () => {
    const db = makeDb();
    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      generateCode: () => "123456",
      sendEmail: okSender(),
    });

    for (let i = 0; i < 5; i += 1) {
      expect(
        await errorCodeOf(
          verifyEmailOtp(
            { email: "new@example.com", purpose: "signup", code: "000000" },
            { db, now: at(10) },
          ),
        ),
      ).toBe("OTP_INVALID");
    }

    expect(
      await errorCodeOf(
        verifyEmailOtp(
          { email: "new@example.com", purpose: "signup", code: "123456" },
          { db, now: at(20) },
        ),
      ),
    ).toBe("OTP_INVALID");
  });

  it("รหัสหมดอายุแล้วแจ้ง OTP_EXPIRED", async () => {
    const db = makeDb();
    await requestEmailOtp(signupInput(), {
      db,
      now: BASE,
      generateCode: () => "123456",
      sendEmail: okSender(),
    });

    expect(
      await errorCodeOf(
        verifyEmailOtp(
          { email: "new@example.com", purpose: "signup", code: "123456" },
          { db, now: at(OTP_TTL_MINUTES * 60 + 1) },
        ),
      ),
    ).toBe("OTP_EXPIRED");
  });

  it("เข้าสู่ระบบด้วยอีเมลที่มีบัญชีอยู่แล้ว", async () => {
    const db = makeDb();
    const existing = await makeUser(db, {
      email: "tutor@example.com",
      emailVerifiedAt: BASE.toISOString(),
    });

    await requestEmailOtp(
      { email: "tutor@example.com", purpose: "login" },
      { db, now: BASE, generateCode: () => "654321", sendEmail: okSender() },
    );

    const result = await verifyEmailOtp(
      { email: "tutor@example.com", purpose: "login", code: "654321" },
      { db, now: at(10) },
    );

    expect(result.isNewUser).toBe(false);
    expect(result.user.id).toBe(existing.id);
  });
});

describe("generateOtpCode", () => {
  it("สร้างรหัสตัวเลข 6 หลัก", () => {
    for (let i = 0; i < 20; i += 1) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/);
    }
  });
});
