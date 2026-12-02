import Link from "next/link";
import { DesktopNav } from "@/components/bottom-nav";
import { Icon } from "@/components/icons";
import type { User } from "@/types";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-100/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
        <DesktopNav />

        <div className="flex items-center gap-1.5">
          <Link
            href="/settings"
            aria-label="ตั้งค่า"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-100"
          >
            <Icon name="settings" size={19} />
          </Link>
          <Link
            href="/settings"
            aria-label="โปรไฟล์"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700"
          >
            {user.displayName.slice(0, 1)}
          </Link>
        </div>
      </div>
    </header>
  );
}
