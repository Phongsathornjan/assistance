import { AppError } from "@/lib/errors";
import type { OtpPurpose } from "@/types";

export interface OtpEmailMessage {
  to: string;
  code: string;
  purpose: OtpPurpose;
  expiresMinutes: number;
}

export type SendOtpEmail = (message: OtpEmailMessage) => Promise<void>;

export type EmailProvider = "console" | "resend";

type EmailEnv = NodeJS.ProcessEnv | Record<string, string | undefined>;

export function resolveEmailProvider(env: EmailEnv = process.env): EmailProvider {
  const explicit = env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (explicit === "resend" || explicit === "console") return explicit;
  if (env.RESEND_API_KEY) return "resend";
  return "console";
}

export function buildOtpEmail(message: OtpEmailMessage): {
  subject: string;
  text: string;
  html: string;
} {
  const isSignup = message.purpose === "signup";
  const subject = isSignup
    ? "ยืนยันอีเมลเพื่อสร้างบัญชี Sindy"
    : "รหัส OTP สำหรับเข้าสู่ระบบ Sindy";
  const action = isSignup
    ? "ยืนยันอีเมลเพื่อสร้างบัญชี Sindy"
    : "เข้าสู่ระบบ Sindy";

  const text = [
    `รหัส OTP สำหรับ${action}`,
    "",
    message.code,
    "",
    `รหัสนี้จะหมดอายุใน ${message.expiresMinutes} นาที`,
    "หากคุณไม่ได้เป็นผู้ขอรหัสนี้ กรุณาเพิกเฉยต่ออีเมลฉบับนี้",
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#141d1b">
      <p style="margin:0 0 16px;font-size:15px">รหัส OTP สำหรับ${action}</p>
      <div style="background:#eefdf7;border:1px solid #aef0d7;border-radius:16px;padding:20px;text-align:center">
        <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0a7159">${message.code}</div>
      </div>
      <p style="margin:16px 0 0;font-size:13px;color:#5d6b66">รหัสนี้จะหมดอายุใน ${message.expiresMinutes} นาที</p>
      <p style="margin:8px 0 0;font-size:12px;color:#7f8c87">หากคุณไม่ได้เป็นผู้ขอรหัสนี้ กรุณาเพิกเฉยต่ออีเมลฉบับนี้</p>
    </div>
  `.trim();

  return { subject, text, html };
}

export async function sendOtpEmail(
  message: OtpEmailMessage,
  env: EmailEnv = process.env,
): Promise<void> {
  const provider = resolveEmailProvider(env);

  if (provider === "console") {
    if (env.NODE_ENV === "production") {
      throw new AppError(
        "EMAIL_SEND_FAILED",
        "ยังไม่ได้ตั้งค่าผู้ให้บริการอีเมล (EMAIL_PROVIDER/RESEND_API_KEY)",
      );
    }
    const [localPart, domain] = message.to.split("@");
    const maskedEmail = `${localPart?.slice(0, 1) ?? ""}***@${domain ?? ""}`;
    console.info(
      `[email:dev] OTP ${message.code} (${message.purpose}) -> ${maskedEmail}`,
    );
    return;
  }

  const apiKey = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new AppError(
      "EMAIL_SEND_FAILED",
      "ยังไม่ได้ตั้งค่า RESEND_API_KEY หรือ EMAIL_FROM",
    );
  }

  const content = buildOtpEmail(message);
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
    });
  } catch (error) {
    console.error("[email] resend request failed", error);
    throw new AppError(
      "EMAIL_SEND_FAILED",
      "ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
    );
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => "");
    let providerMessage = rawBody;
    try {
      const parsed = JSON.parse(rawBody) as { message?: string };
      providerMessage = parsed.message ?? rawBody;
    } catch {
      // ไม่ใช่ JSON — ใช้ข้อความดิบ
    }
    console.error(
      `[email] resend responded ${response.status}: ${providerMessage}`,
    );

    let hint = "ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
    if (/domain is not verified/i.test(providerMessage)) {
      hint =
        "โดเมนของอีเมลผู้ส่งยังไม่ได้รับการยืนยันใน Resend กรุณาตั้งค่า EMAIL_FROM เป็นโดเมนที่ verify แล้ว หรือใช้ onboarding@resend.dev สำหรับทดสอบ";
    } else if (/only send testing emails/i.test(providerMessage)) {
      hint =
        "บัญชี Resend ยังเป็นโหมดทดสอบ ส่งได้เฉพาะอีเมลเจ้าของบัญชี กรุณายืนยันโดเมนที่ resend.com/domains ก่อน";
    }

    throw new AppError("EMAIL_SEND_FAILED", hint, {
      provider: "resend",
      status: response.status,
      providerMessage,
    });
  }
}
