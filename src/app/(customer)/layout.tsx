import { CalendarClock, Coins, Home, LayoutGrid, Trophy } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/shared/site-header";
import { auth, getHomeRouteForRole } from "@/lib/auth";

export default async function CustomerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0D] overflow-x-clip pb-16 md:pb-0">
      <SiteHeader
        user={
          user
            ? {
                name: user.name ?? "Pengguna",
                role: user.role,
                homeRoute: getHomeRouteForRole(user.role),
              }
            : null
        }
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6">{children}</main>

      {/* Mobile Bottom Navigation (360px ready, 0px strict) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-5">
        <Link
          href="/dashboard"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          href="/floor-plan"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Denah</span>
        </Link>
        <Link
          href="/bookings"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-display uppercase text-[#F5B800]"
        >
          <CalendarClock className="h-4 w-4" />
          <span>Booking</span>
        </Link>
        <Link
          href="/packages"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Coins className="h-4 w-4" />
          <span>Paket</span>
        </Link>
        <Link
          href="/tournaments"
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-display uppercase text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <Trophy className="h-4 w-4" />
          <span>Turnamen</span>
        </Link>
      </nav>
    </div>
  );
}
