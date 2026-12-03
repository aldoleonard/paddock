import { CalendarClock, Coins, Home, LayoutGrid, Trophy, User } from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { auth } from "@/lib/auth";

export default async function CustomerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0D] pb-16 md:pb-0">
      <header className="sticky top-0 z-40 h-16 bg-[#0E1015] border-b border-[#262A36]">
        <div className="mx-auto max-w-7xl h-full px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 h-full">
            <Link href="/" className="focus-visible:outline-2 focus-visible:outline-[#F5B800]">
              <PadDockLogo size={26} />
            </Link>
            <nav className="hidden md:flex items-center h-full gap-1">
              <Link
                href="/dashboard"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Dashboard
              </Link>
              <Link
                href="/floor-plan"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Denah Unit
              </Link>
              <Link
                href="/bookings"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Booking Saya
              </Link>
              <Link
                href="/packages"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Paket Jam
              </Link>
              <Link
                href="/tournaments"
                className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Turnamen
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <Link
                href="/profile"
                className="hidden sm:inline-flex items-center gap-2 h-9 px-3 bg-[#12141A] border border-[#262A36] text-xs text-[#F3F4F6] hover:border-[#3A4052]"
              >
                <User className="h-3.5 w-3.5 text-[#F5B800]" />
                <span>{user.name}</span>
              </Link>
            )}
            <LogoutButton compact />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6">{children}</main>

      {/* Mobile Bottom Navigation (360px ready, 0px strict) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-5">
        <Link
          href="/dashboard"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          href="/floor-plan"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Denah</span>
        </Link>
        <Link
          href="/bookings"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-display uppercase text-[#F5B800]"
        >
          <CalendarClock className="h-4 w-4" />
          <span>Booking</span>
        </Link>
        <Link
          href="/packages"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Coins className="h-4 w-4" />
          <span>Paket</span>
        </Link>
        <Link
          href="/tournaments"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Trophy className="h-4 w-4" />
          <span>Turnamen</span>
        </Link>
      </nav>
    </div>
  );
}
