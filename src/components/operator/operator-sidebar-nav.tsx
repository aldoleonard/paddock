"use client";

import { CalendarCheck, Clock, MonitorPlay, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface OperatorSidebarNavProps {
  pendingFnbCount: number;
}

const ITEMS = [
  { href: "/operator", label: "Control Board", icon: MonitorPlay, exact: true },
  { href: "/operator/bookings", label: "Reservasi Hari Ini", icon: CalendarCheck, exact: false },
  { href: "/operator/tournaments", label: "Meja Skor Turnamen", icon: Trophy, exact: false },
  { href: "/operator/shift", label: "Shift Kasir", icon: Clock, exact: false },
] as const;

export function OperatorSidebarNav({ pendingFnbCount }: OperatorSidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 overflow-y-auto py-3 space-y-0.5" aria-label="Menu operator">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
        const showFnbBadge = href === "/operator" && pendingFnbCount > 0;

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "relative h-11 px-3.5 flex items-center justify-between gap-2 text-[13px] font-medium transition-colors",
              active
                ? "text-[#F3F4F6] bg-[#191C24] border-l-2 border-l-[#F5B800]"
                : "text-[#9CA3AF] hover:bg-[#12141A] hover:text-[#F3F4F6] border-l-2 border-l-transparent",
            )}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon
                className={cn("h-4 w-4 shrink-0", active ? "text-[#F5B800]" : "")}
                aria-hidden="true"
              />
              <span className="hidden lg:inline truncate">{label}</span>
            </span>

            {showFnbBadge && (
              <span
                title={`${pendingFnbCount} pesanan F&B mandiri menunggu diantar`}
                className="min-w-[20px] h-5 px-1.5 bg-[#F5B800] text-[#090A0D] font-mono text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0"
              >
                {pendingFnbCount > 9 ? "9+" : pendingFnbCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
