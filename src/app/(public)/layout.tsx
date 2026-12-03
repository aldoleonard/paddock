import { Clock, MapPin, Phone, User } from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { PublicMobileNav } from "@/components/shared/public-mobile-nav";
import { auth, getHomeRouteForRole } from "@/lib/auth";
import { getLoungeFooterInfo } from "@/server/services/floor-plan.service";

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, lounge] = await Promise.all([auth(), getLoungeFooterInfo()]);
  const user = session?.user;
  const isCustomer = user?.role === "CUSTOMER";

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0D] overflow-x-clip">
      <header className="sticky top-0 z-40 h-16 bg-[#0E1015] border-b border-[#262A36]">
        <div className="mx-auto max-w-7xl h-full px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 h-full">
            <Link href="/" className="focus-visible:outline-2 focus-visible:outline-[#F5B800]">
              <PadDockLogo size={26} />
            </Link>
            <nav className="hidden md:flex items-center h-full gap-1">
              {isCustomer ? (
                <>
                  <Link
                    href="/dashboard"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/floor-plan"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Denah Unit
                  </Link>
                  <Link
                    href="/bookings"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Booking Saya
                  </Link>
                  <Link
                    href="/packages"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Paket Jam
                  </Link>
                  <Link
                    href="/tournaments"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Turnamen
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Beranda
                  </Link>
                  <Link
                    href="/floor-plan"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Denah Unit
                  </Link>
                  <Link
                    href="/tournaments"
                    className="h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] border-b-2 border-transparent hover:border-[#3A4052]"
                  >
                    Turnamen
                  </Link>
                </>
              )}
            </nav>
          </div>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-3">
            {isCustomer ? (
              <>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 h-9 px-3 bg-[#12141A] border border-[#262A36] text-xs text-[#F3F4F6] hover:border-[#3A4052]"
                >
                  <User className="h-3.5 w-3.5 text-[#F5B800]" />
                  <span>{user.name}</span>
                </Link>
                <LogoutButton compact />
              </>
            ) : user ? (
              <>
                <Link
                  href={getHomeRouteForRole(user.role)}
                  className="h-9 px-3.5 inline-flex items-center rounded-none bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026]"
                >
                  {user.role === "OPERATOR" ? "Meja Kasir" : "Panel Admin"}
                </Link>
                <LogoutButton compact />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="h-9 px-3.5 inline-flex items-center rounded-none border border-[#3A4052] text-[#F3F4F6] font-display text-xs font-semibold uppercase tracking-[0.05em] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800]"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="h-9 px-3.5 inline-flex items-center rounded-none bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026]"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger Drawer */}
          <PublicMobileNav
            user={
              user
                ? {
                    role: user.role,
                    homeRoute: getHomeRouteForRole(user.role),
                    dashboardLabel:
                      user.role === "CUSTOMER"
                        ? "Profil Saya"
                        : user.role === "OPERATOR"
                          ? "Meja Kasir"
                          : "Panel Admin",
                  }
                : null
            }
          />
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#1F232E] bg-[#090A0D] py-12">
        <div className="mx-auto max-w-7xl px-4 space-y-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <PadDockLogo size={24} />
              <p className="text-sm text-[#9CA3AF]">
                Console Gaming Lounge · PS4, PS5 &amp; Ruang VIP Privat
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-6 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Link href="/" className="hover:text-[#F5B800]">
                Beranda
              </Link>
              <Link href="/floor-plan" className="hover:text-[#F5B800]">
                Denah Unit
              </Link>
              <Link href="/packages" className="hover:text-[#F5B800]">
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
    </div>
  );
}
