import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildOtpEmail,
  resolveEmailProvider,
  sendOtpEmail,
} from "@/server/email/otp-mailer";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const message = {
  to: "tutor@example.com",
  code: "123456",
  purpose: "signup" as const,
  expiresMinutes: 10,
};

describe("resolveEmailProvider", () => {
  it("ใช้ค่าที่ตั้งไว้เมื่อถูกต้อง", () => {
    expect(resolveEmailProvider({ EMAIL_PROVIDER: "resend" })).toBe("resend");
    expect(resolveEmailProvider({ EMAIL_PROVIDER: "console" })).toBe("console");
  });

  it("เลือก resend อัตโนมัติเมื่อมี API key", () => {
    expect(resolveEmailProvider({ RESEND_API_KEY: "key" })).toBe("resend");
  });

  it("ใช้ console เป็นค่าเริ่มต้นใน dev", () => {
    expect(resolveEmailProvider({})).toBe("console");
  });
});

describe("buildOtpEmail", () => {
  it("มีรหัส OTP และเวลาหมดอายุในข้อความ", () => {
    const content = buildOtpEmail(message);
    expect(content.subject).toContain("Sindy");
    expect(content.text).toContain("123456");
    expect(content.text).toContain("10 นาที");
    expect(content.html).toContain("123456");
  });
});

describe("sendOtpEmail", () => {
  it("console provider พิมพ์รหัสใน dev", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendOtpEmail(message, { NODE_ENV: "development" });
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("123456"),
    );
  });

  it("console provider ใช้ใน production ไม่ได้", async () => {
    await expect(
      sendOtpEmail(message, { NODE_ENV: "production" }),
    ).rejects.toMatchObject({ code: "EMAIL_SEND_FAILED" });
  });

  it("ต้องมี API key และผู้ส่งเมื่อใช้ resend", async () => {
    await expect(
      sendOtpEmail(message, { EMAIL_PROVIDER: "resend" }),
    ).rejects.toMatchObject({ code: "EMAIL_SEND_FAILED" });
  });

  it("ส่งผ่าน Resend ด้วย payload ที่ถูกต้อง", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendOtpEmail(message, {
      EMAIL_PROVIDER: "resend",
      RESEND_API_KEY: "key",
      EMAIL_FROM: "Sindy <no-reply@sindy.app>",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as {
      to: string[];
      subject: string;
      text: string;
    };
    expect(body.to).toEqual(["tutor@example.com"]);
    expect(body.subject).toContain("Sindy");
    expect(body.text).toContain("123456");
  });

  it("แปลง error จาก Resend เป็น EMAIL_SEND_FAILED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("rate limited", { status: 429 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendOtpEmail(message, {
        EMAIL_PROVIDER: "resend",
        RESEND_API_KEY: "key",
        EMAIL_FROM: "no-reply@sindy.app",
      }),
    ).rejects.toMatchObject({ code: "EMAIL_SEND_FAILED" });
  });

  it("แจ้งสาเหตุเมื่อโดเมนผู้ส่งยังไม่ verified", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              message:
                "The yourdomain.com domain is not verified. Please, add and verify your domain on https://resend.com/domains",
              name: "validation_error",
              statusCode: 403,
            }),
            { status: 403 },
          ),
      ),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendOtpEmail(message, {
        EMAIL_PROVIDER: "resend",
        RESEND_API_KEY: "key",
        EMAIL_FROM: "Sindy <no-reply@yourdomain.com>",
      }),
    ).rejects.toMatchObject({
      code: "EMAIL_SEND_FAILED",
      message: expect.stringContaining("โดเมน"),
      details: { provider: "resend", status: 403 },
    });
  });

  it("แปลง network error เป็น EMAIL_SEND_FAILED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendOtpEmail(message, {
        EMAIL_PROVIDER: "resend",
        RESEND_API_KEY: "key",
        EMAIL_FROM: "no-reply@sindy.app",
      }),
    ).rejects.toMatchObject({ code: "EMAIL_SEND_FAILED" });
  });
});
