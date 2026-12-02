import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { getSessionUser } from "@/server/auth/session";
import { resolveEmailProvider } from "@/server/email/otp-mailer";
import { resendOtpAction, verifyOtpAction } from "@/app/login/actions";
import type { OtpPurpose } from "@/types";

export const metadata: Metadata = { title: "ยืนยันรหัส OTP" };
export const dynamic = "force-dynamic";

function readPurpose(value: string | undefined): OtpPurpose | null {
  return value === "signup" || value === "login" ? value : null;
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string;
    purpose?: string;
    sent?: string;
    error?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const email = params.email?.trim().toLowerCase() ?? "";
  const purpose = readPurpose(params.purpose);
  if (!email || !purpose) {
    redirect(`/login?error=${encodeURIComponent("ลิงก์ยืนยันไม่ถูกต้อง")}`);
  }

  const isSignup = purpose === "signup";
  const showDevHint =
    process.env.NODE_ENV !== "production" &&
    resolveEmailProvider() === "console";
  const backHref = isSignup ? "/signup" : "/login";
  const backLabel = isSignup ? "กลับไปแก้ข้อมูลสมัคร" : "กลับไปหน้าเข้าสู่ระบบ";

  return (
    <AuthShell
      eyebrow="ยืนยันอีเมล"
      title={
        <>
          กรอกรหัส OTP
          <br />
          6 หลัก
        </>
      }
      description={`ส่งรหัสไปที่ ${email} แล้ว รหัสมีอายุ 10 นาที`}
      footer="หากไม่ได้รับอีเมล กรุณาตรวจสอบโฟลเดอร์ Spam หรือกดส่งรหัสอีกครั้ง"
    >
      {params.sent ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-3 text-sm text-brand-800">
          <Icon name="check" size={18} className="mt-0.5 shrink-0" />
          ส่งรหัส OTP ใหม่แล้ว กรุณาตรวจสอบอีเมล
        </div>
      ) : null}

      {params.error ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {params.error}
        </div>
      ) : null}

      <section className="card p-4">
        <form action={verifyOtpAction} className="space-y-3">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="purpose" value={purpose} />
          <div>
            <label className="label" htmlFor="code">
              รหัส OTP
            </label>
            <input
              id="code"
              name="code"
              className="input text-center text-2xl font-extrabold tracking-[0.5em]"
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            ยืนยันและเข้าสู่ระบบ
            <Icon name="chevron-right" size={18} />
          </button>
        </form>
      </section>

      <div className="mt-3 flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className="text-sm font-semibold text-ink-500 underline-offset-2 hover:underline"
        >
          {backLabel}
        </Link>
        <form action={resendOtpAction}>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="purpose" value={purpose} />
          <button type="submit" className="text-sm font-bold text-brand-700 underline-offset-2 hover:underline">
            ส่งรหัสอีกครั้ง
          </button>
        </form>
      </div>

      {showDevHint ? (
        <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-3 text-[11px] leading-relaxed text-amber-700">
          โหมดพัฒนา: ยังไม่ได้ตั้งค่าผู้ให้บริการอีเมล รหัส OTP จะแสดงใน terminal
          ที่รัน <span className="font-bold">pnpm dev</span>
        </p>
      ) : null}
    </AuthShell>
  );
}
