import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { SettingsForm } from "@/components/settings-form";
import { logoutAction } from "@/app/login/actions";
import { requirePageUser } from "@/server/auth/page-auth";

export const metadata: Metadata = { title: "ตั้งค่า" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requirePageUser();

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="ตั้งค่า"
        title="โปรไฟล์และการใช้งาน"
        description="จัดการชื่อ ราคาเริ่มต้น และออกจากระบบ"
      />

      <section className="card mb-4 flex items-center gap-3 p-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-lg font-extrabold text-brand-700">
          {user.displayName.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{user.displayName}</p>
          <p className="truncate text-[11px] text-ink-400">
            {user.email ? `${user.email} · ` : ""}
            Template: Tutor · Timezone: {user.timezone}
          </p>
        </div>
        <span className="chip bg-brand-50 text-[10px] text-brand-700">
          <Icon name="check" size={11} /> พร้อมใช้งาน
        </span>
      </section>

      <SettingsForm
        displayName={user.displayName}
        defaultPriceType={user.defaultPriceType}
        defaultPriceAmountSatang={user.defaultPriceAmountSatang}
      />

      <form action={logoutAction} className="mt-4">
        <button type="submit" className="btn-secondary w-full text-ink-500">
          <Icon name="logout" size={17} /> ออกจากระบบ
        </button>
      </form>
    </div>
  );
}
