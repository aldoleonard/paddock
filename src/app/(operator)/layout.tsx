import { CalendarCheck, Clock, MonitorPlay, ShieldCheck, Trophy } from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { auth } from "@/lib/auth";

export default async function OperatorLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="h-screen overflow-hidden flex bg-[#090A0D] print:h-auto print:overflow-visible">
      <aside className="h-screen w-16 lg:w-60 shrink-0 bg-[#0E1015] border-r border-[#262A36] flex flex-col print:hidden">
        <div className="h-14 shrink-0 px-4 border-b border-[#262A36] flex items-center">
          <Link href="/operator" className="hidden lg:inline-flex">
            <PadDockLogo size={24} />
          </Link>
          <Link href="/operator" className="lg:hidden inline-flex mx-auto">
            <PadDockLogo variant="symbol" size={24} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 space-y-0.5">
          <Link
            href="/operator"
            className="h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#F3F4F6] bg-[#191C24] border-l-2 border-l-[#F5B800]"
          >
            <MonitorPlay className="h-4 w-4 text-[#F5B800] shrink-0" />
            <span className="hidden lg:inline">Control Board</span>
          </Link>
          <Link
            href="/operator/bookings"
            className="h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6]"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Reservasi Hari Ini</span>
          </Link>
          <Link
            href="/operator/tournaments"
            className="h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6]"
          >
            <Trophy className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Meja Skor Turnamen</span>
          </Link>
          <Link
            href="/operator/shift"
            className="h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6]"
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Shift Kasir</span>
          </Link>
        </nav>

        <div className="p-3 border-t border-[#262A36] space-y-2">
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="h-10 px-3 flex items-center gap-2 bg-[#12141A] border border-[#262A36] text-xs font-display uppercase text-[#F5B800] hover:border-[#F5B800]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">Ke Panel Admin</span>
            </Link>
          )}
          <div className="hidden lg:block text-xs text-[#9CA3AF] truncate">{user?.name}</div>
          <LogoutButton compact />
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden print:h-auto print:overflow-visible">
        <header className="h-14 shrink-0 bg-[#0E1015] border-b border-[#262A36] px-4 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
              OPERATOR CONSOLE
            </span>
          </div>
          <span className="font-mono tabular-nums text-xs text-[#9CA3AF]">WIB (UTC+7)</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
