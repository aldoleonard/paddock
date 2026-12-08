"use client";

import { CalendarClock, Coins, LayoutDashboard, LayoutGrid, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: ["/dashboard"] },
  { href: "/floor-plan", label: "Denah", icon: LayoutGrid, match: ["/floor-plan"] },
  { href: "/bookings", label: "Booking", icon: CalendarClock, match: ["/bookings", "/booking"] },
  { href: "/packages", label: "Paket", icon: Coins, match: ["/packages"] },
  { href: "/tournaments", label: "Turnamen", icon: Trophy, match: ["/tournaments"] },
] as const;

export function CustomerMobileNav() {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <nav
      aria-label="Navigasi bawah pelanggan"
      className="xl:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-5"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
        const active = match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center justify-center gap-1 min-h-[44px] font-display text-[10px] sm:text-xs font-semibold uppercase tracking-[0.04em] transition-colors",
              active ? "text-[#F5B800]" : "text-[#9CA3AF] hover:text-[#F3F4F6]",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
