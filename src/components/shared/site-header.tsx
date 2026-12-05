"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PadDockLogo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/shared/logout-button";
import { PublicMobileNav } from "@/components/shared/public-mobile-nav";
import { cn } from "@/lib/utils";

export interface SiteHeaderUser {
  name: string;
  role: "CUSTOMER" | "OPERATOR" | "ADMIN";
  homeRoute: string;
}

interface SiteHeaderProps {
  user: SiteHeaderUser | null;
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

export function SiteHeader({ user }: SiteHeaderProps) {
  const pathname = usePathname();
  const isCustomer = user?.role === "CUSTOMER";
  const navLinks = isCustomer ? CUSTOMER_LINKS : PUBLIC_LINKS;

  function isLinkActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0E1015] border-b border-[#262A36]">
      <div className="mx-auto max-w-7xl h-full px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 h-full min-w-0">
          <Link
            href="/"
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-[#F5B800]"
          >
            <PadDockLogo size={26} />
          </Link>

          <nav className="hidden md:flex items-center h-full gap-1">
            {navLinks.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "h-full px-3 inline-flex items-center font-display text-[13px] font-semibold uppercase tracking-[0.06em] border-b-2 transition-colors whitespace-nowrap",
                    active
                      ? "text-[#F5B800] border-[#F5B800]"
                      : "text-[#9CA3AF] border-transparent hover:text-[#F3F4F6] hover:border-[#3A4052]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isCustomer ? (
            <>
              <Link
                href="/profile"
                className={cn(
                  "inline-flex items-center gap-2 h-9 px-3 bg-[#12141A] border text-xs transition-colors",
                  pathname.startsWith("/profile")
                    ? "border-[#F5B800] text-[#F5B800]"
                    : "border-[#262A36] text-[#F3F4F6] hover:border-[#3A4052]",
                )}
              >
                <User className="h-3.5 w-3.5 text-[#F5B800]" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </Link>
              <LogoutButton compact />
            </>
          ) : user ? (
            <>
              <Link
                href={user.homeRoute}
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

        {/* Mobile Drawer */}
        <PublicMobileNav
          user={
            user
              ? {
                  role: user.role,
                  homeRoute: user.role === "CUSTOMER" ? "/profile" : user.homeRoute,
                  dashboardLabel:
                    user.role === "CUSTOMER"
                      ? `Profil (${user.name})`
                      : user.role === "OPERATOR"
                        ? "Meja Kasir"
                        : "Panel Admin",
                }
              : null
          }
        />
      </div>
    </header>
  );
}
