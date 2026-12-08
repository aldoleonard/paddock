import { Clock, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { CustomerMobileNav } from "@/components/shared/customer-mobile-nav";
import { SiteHeader } from "@/components/shared/site-header";
import { auth, getHomeRouteForRole } from "@/lib/auth";
import { getLoungeFooterInfo } from "@/server/services/floor-plan.service";
import { getHeaderCustomerContext } from "@/server/services/notification.service";

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, lounge] = await Promise.all([auth(), getLoungeFooterInfo()]);
  const user = session?.user;
  const isCustomer = user?.role === "CUSTOMER";
  const headerCtx = isCustomer && user ? await getHeaderCustomerContext(user.id) : null;

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#090A0D] overflow-x-clip ${
        isCustomer ? "pb-16 xl:pb-0" : ""
      }`}
    >
      <SiteHeader
        user={
          user
            ? {
                id: user.id,
                name: user.name ?? "Pengguna",
                role: user.role,
                homeRoute: getHomeRouteForRole(user.role),
              }
            : null
        }
        activeSession={headerCtx?.activeSession ?? null}
        notifications={headerCtx?.notifications ?? []}
        liveTournaments={headerCtx?.liveTournaments ?? []}
        serverNowIso={headerCtx?.serverNowIso}
      />

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#1F232E] bg-[#090A0D] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <PadDockLogo size={24} />
              <p className="text-sm text-[#9CA3AF]">
                Console Gaming Lounge · PS4, PS5 &amp; Ruang VIP Privat
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#9CA3AF] shrink-0">
              <Link href="/" className="hover:text-[#F5B800] whitespace-nowrap">
                Beranda
              </Link>
              <Link href="/floor-plan" className="hover:text-[#F5B800] whitespace-nowrap">
                Denah Unit
              </Link>
              <Link href="/packages" className="hover:text-[#F5B800] whitespace-nowrap">
                Paket Jam
              </Link>
              <Link href="/tournaments" className="hover:text-[#F5B800]">
                Turnamen
              </Link>
            </nav>
          </div>

          <div className="border-t border-[#1F232E] pt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between text-xs text-[#D1D5DB]">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                <span>{lounge.loungeAddress}</span>
              </span>
              <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                <span>Setiap Hari, {lounge.openHours}</span>
              </span>
              <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                <span>{lounge.loungePhone}</span>
              </span>
            </div>

            <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">
              © 2026 {lounge.loungeName}
            </p>
          </div>
        </div>
      </footer>

      {isCustomer && <CustomerMobileNav />}
    </div>
  );
}
