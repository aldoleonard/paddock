"use client";

import { ChevronDown, LogOut, MonitorPlay, ShieldCheck, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { PadDockLogo } from "@/components/brand/logo";
import { NavbarLiveActivityMenu } from "@/components/shared/navbar-live-activity-menu";
import { NotificationsBell } from "@/components/shared/notifications-bell";
import { PublicMobileNav } from "@/components/shared/public-mobile-nav";
import { cn } from "@/lib/utils";
import type {
  CustomerNotificationItem,
  HeaderLiveTournament,
} from "@/server/services/notification.service";

export interface SiteHeaderUser {
  id?: string;
  name: string;
  role: "CUSTOMER" | "OPERATOR" | "ADMIN";
  homeRoute: string;
}

export interface HeaderActiveSession {
  bookingId: string;
  unitCode: string;
  endAtIso: string;
  serverNowIso: string;
}

interface SiteHeaderProps {
  user: SiteHeaderUser | null;
  activeSession?: HeaderActiveSession | null;
  notifications?: CustomerNotificationItem[];
  liveTournaments?: HeaderLiveTournament[];
  serverNowIso?: string;
}

const PUBLIC_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/floor-plan", label: "Denah Unit" },
  { href: "/tournaments", label: "Turnamen" },
];

const CUSTOMER_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/floor-plan", label: "Denah Unit" },
  { href: "/bookings", label: "Booking Saya" },
  { href: "/packages", label: "Paket Jam" },
  { href: "/tournaments", label: "Turnamen" },
];

function CustomerAccountMenu({
  userName,
  pathname,
  compactMobile = false,
}: {
  userName: string;
  pathname: string;
  compactMobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isProfile = pathname.startsWith("/profile");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Menu akun"
        className={cn(
          "inline-flex items-center justify-center h-9 bg-[#12141A] border font-display text-xs font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer",
          compactMobile ? "w-9 px-0" : "gap-2 px-3",
          open || isProfile
            ? "border-[#F5B800] text-[#F5B800]"
            : "border-[#262A36] text-[#F3F4F6] hover:border-[#3A4052]",
        )}
      >
        <User className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
        {!compactMobile && (
          <>
            <span className="max-w-[125px] truncate">{userName}</span>
            <ChevronDown
              className={cn("h-3.5 w-3.5 text-[#9CA3AF] transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-48 z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#1F232E]"
        >
          <div className="px-4 py-3">
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
              {userName}
            </p>
            <p className="text-xs text-[#9CA3AF] mt-0.5">Member PadDock</p>
          </div>
          <div className="py-1">
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#D1D5DB] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Profil Saya</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                signOut({ callbackUrl: "/" });
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F43F5E] hover:bg-[#191C24] transition-colors cursor-pointer text-left"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SiteHeader({
  user,
  activeSession,
  notifications,
  liveTournaments,
  serverNowIso,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!isHome) {
      setScrolled(false);
      return;
    }
    function handleScroll() {
      setScrolled(window.scrollY > 24);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isHome]);

  const isTransparent = isHome && !scrolled;
  const isCustomer = user?.role === "CUSTOMER";
  const navLinks = isCustomer ? CUSTOMER_LINKS : PUBLIC_LINKS;
  const showActivePill = Boolean(
    isCustomer && activeSession && pathname !== `/bookings/${activeSession.bookingId}`,
  );

  function isLinkActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 border-b transition-colors duration-200",
        isTransparent
          ? "bg-transparent border-transparent"
          : "bg-[#0E1015] border-[#262A36]",
      )}
    >
      <div className="mx-auto max-w-7xl h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 h-full min-w-0">
          <Link
            href="/"
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-[#F5B800]"
          >
            <PadDockLogo size={26} />
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            {navLinks.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-3 py-2 inline-flex items-center font-display text-xs font-semibold uppercase tracking-[0.06em] transition-colors whitespace-nowrap",
                    active
                      ? "text-[#F5B800]"
                      : "text-[#9CA3AF] hover:text-[#F3F4F6]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Desktop Actions */}
        <div className="hidden xl:flex items-center gap-2 shrink-0">
          {isCustomer ? (
            <>
              <NavbarLiveActivityMenu
                activeSession={showActivePill ? activeSession : null}
                liveTournaments={liveTournaments}
                serverNowIso={serverNowIso}
              />
              {user.id && notifications && (
                <NotificationsBell userId={user.id} items={notifications} />
              )}
              <CustomerAccountMenu userName={user.name} pathname={pathname} />
            </>
          ) : user ? (
            <>
              <Link
                href={user.homeRoute}
                className="h-9 px-3.5 inline-flex items-center gap-2 rounded-none bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#FFD026] transition-colors"
              >
                {user.role === "OPERATOR" ? (
                  <MonitorPlay className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{user.role === "OPERATOR" ? "Meja Kasir" : "Panel Admin"}</span>
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="h-9 px-3 inline-flex items-center gap-1.5 border border-[#262A36] bg-[#12141A] text-[#9CA3AF] hover:border-[#F43F5E]/70 hover:bg-[#1B1114] hover:text-[#F87171] font-display text-xs font-semibold uppercase tracking-[0.05em] transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>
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

        {/* Mobile Actions: di Landing Page (/) selalu pakai Hamburger Menu; di halaman lain Customer pakai Bottom Bar */}
        <div className="flex xl:hidden items-center gap-2 shrink-0">
          {isCustomer && !isHome ? (
            <>
              <NavbarLiveActivityMenu
                activeSession={showActivePill ? activeSession : null}
                liveTournaments={liveTournaments}
                serverNowIso={serverNowIso}
                compactMobile
              />
              {user.id && notifications && (
                <NotificationsBell userId={user.id} items={notifications} />
              )}
              <CustomerAccountMenu userName={user.name} pathname={pathname} compactMobile />
            </>
          ) : (
            <>
              {isCustomer && user.id && notifications && (
                <NotificationsBell userId={user.id} items={notifications} />
              )}
              <PublicMobileNav
                user={
                  user
                    ? {
                        role: user.role,
                        homeRoute: user.homeRoute,
                        dashboardLabel:
                          user.role === "OPERATOR"
                            ? "Meja Kasir"
                            : user.role === "ADMIN"
                              ? "Panel Admin"
                              : "Dashboard Saya",
                      }
                    : null
                }
              />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
