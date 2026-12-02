import { BottomNav } from "@/components/bottom-nav";
import { AppHeader } from "@/components/app-header";
import { requirePageUser } from "@/server/auth/page-auth";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requirePageUser();
  return (
    <div className="min-h-dvh">
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pb-12">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
