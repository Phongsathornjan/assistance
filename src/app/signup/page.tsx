import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { getSessionUser } from "@/server/auth/session";
import { requestSignupOtp } from "@/app/login/actions";

export const metadata: Metadata = { title: "สมัครใช้งาน" };
export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; email?: string; displayName?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const { error, email, displayName } = await searchParams;

  return (
    <AuthShell
      eyebrow="สมัครใช้งานด้วยอีเมล"
      title={
        <>
          เริ่มจัดตารางสอน
          <br />
          กับ Sindy
        </>
      }
      description="กรอกชื่อที่ใช้แสดงและอีเมล ระบบจะส่งรหัส OTP 6 หลักไปยืนยันก่อนสร้างบัญชี"
    >
      {error ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <section className="card p-4">
        <form action={requestSignupOtp} className="space-y-3">
          <div>
            <label className="label" htmlFor="displayName">
              ชื่อที่ใช้แสดง
            </label>
            <input
              id="displayName"
              name="displayName"
              className="input"
              placeholder="เช่น ครูมิ้นท์"
              autoComplete="name"
              defaultValue={displayName ?? ""}
              maxLength={100}
              required
            />
          </div>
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
        มีบัญชีแล้ว?{" "}
        <Link href="/login" className="font-bold text-brand-700 underline-offset-2 hover:underline">
          เข้าสู่ระบบ
        </Link>
      </p>
    </AuthShell>
  );
}
