import { requireSession } from "@/lib/guildAccess";
import ThemeToggle from "@/components/ThemeToggle";
import LogoutButton from "@/components/LogoutButton";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[var(--border-color)] bg-[#11130F] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bot-logo.jpg"
            alt="شعار البوت"
            className="h-9 w-9 rounded-lg object-cover ring-1 ring-[#315C43]/40"
          />
          <span className="text-base font-semibold text-[var(--text-primary)]">لوحة التحكم</span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <div className="hidden sm:flex items-center gap-3 px-4 py-2 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)]">
            <span className="text-sm font-medium text-[var(--text-primary)]">{session.user?.name}</span>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main>{children}</main>
    </div>
  );
}
