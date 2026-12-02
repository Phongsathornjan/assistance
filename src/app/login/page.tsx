import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { getSessionUser } from "@/server/auth/session";
import { requestLoginOtp } from "./actions";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; email?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const { error, email } = await searchParams;

  return (
    <AuthShell
      eyebrow="เข้าสู่ระบบด้วยอีเมล"
      title={
        <>
          จัดตารางสอน
          <br />
          ให้เหลือเรื่องง่าย ๆ
        </>
      }
      description="กรอกอีเมลเพื่อรับรหัส OTP 6 หลัก แล้วเข้าสู่ระบบได้ทันที"
      footer={
        <>
          เปิดจากแชท LINE? ระบบจะเข้าสู่ระบบด้วยบัญชี LINE โดยไม่ต้องใช้อีเมล
          <br />
          (กำลังพัฒนา)
        </>
      }
    >
      {error ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <section className="card p-4">
        <form action={requestLoginOtp} className="space-y-3">
          <div>
            <label className="label" htmlFor="email">
              อีเมล
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              defaultValue={email ?? ""}
              maxLength={254}
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            รับรหัส OTP
            <Icon name="chevron-right" size={18} />
          </button>
        </form>
      </section>

      <p className="mt-4 text-center text-sm text-ink-500">
        ยังไม่มีบัญชี?{" "}
        <Link href="/signup" className="font-bold text-brand-700 underline-offset-2 hover:underline">
          สมัครด้วยอีเมล
        </Link>
      </p>
    </AuthShell>
  );
}
