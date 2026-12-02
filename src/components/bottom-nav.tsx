"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";

const TABS: { label: string; href: string; icon: IconName }[] = [
  { label: "หน้าแรก", href: "/dashboard", icon: "home" },
  { label: "ตาราง", href: "/schedules", icon: "calendar" },
  { label: "รายได้", href: "/revenue", icon: "chart" },
  { label: "นักเรียน", href: "/students", icon: "users" },
];

export function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 backdrop-blur md:hidden">
      <div className="safe-bottom mx-auto flex max-w-lg items-end justify-around px-2 pt-1.5">
        {TABS.slice(0, 2).map((tab) => (
          <NavItem key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}

        <Link
          href="/schedules/new"
          aria-label="เพิ่มตารางสอน"
          className="-mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition active:scale-95"
        >
          <Icon name="plus" size={26} />
        </Link>

        {TABS.slice(2).map((tab) => (
          <NavItem key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}
      </div>
    </nav>
  );
}

function NavItem({
  tab,
  active,
}: {
  tab: { label: string; href: string; icon: IconName };
  active: boolean;
}) {
  return (
    <Link
      href={tab.href}
      className={`flex w-16 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
        active ? "text-brand-700" : "text-ink-400 hover:text-ink-600"
      }`}
    >
      <Icon name={tab.icon} size={22} />
      {tab.label}
    </Link>
  );
}

export function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {TABS.map((tab) => {
        const active =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              active
                ? "bg-brand-50 text-brand-700"
                : "text-ink-500 hover:bg-ink-50"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
