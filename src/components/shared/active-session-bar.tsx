"use client";

import { ArrowUpRight, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CountdownTimer } from "@/components/shared/countdown-timer";

interface ActiveSessionBarProps {
  bookingId: string;
  bookingCode: string;
  unitCode: string;
  unitName: string;
  endAtIso: string;
  serverNowIso: string;
}

/**
 * Sticky floating session card (terpisah dari navbar, tidak menempel full-bleed).
 * 1 CTA langsung ("Buka Sesi & F&B") menuju halaman detail sesi aktif agar tidak redundan.
 */
export function ActiveSessionBar({
  bookingId,
  bookingCode,
  unitCode,
  unitName,
  endAtIso,
  serverNowIso,
}: ActiveSessionBarProps) {
  const pathname = usePathname();
  if (pathname === `/bookings/${bookingId}`) return null;

  return (
    <div className="sticky top-[76px] z-30 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-4 pointer-events-none">
      <div className="pointer-events-auto border border-[#F5B800]/70 bg-[#12141A] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ring-4 ring-[#090A0D]/80">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-2 bg-[#F5B800]/15 border border-[#F5B800]/50 px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
            <span className="h-1.5 w-1.5 bg-[#F5B800] animate-pulse" aria-hidden="true" />
            <span>Sedang Main</span>
          </span>

          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
              {unitCode}
            </span>
            <span className="text-xs text-[#9CA3AF] truncate">{unitName}</span>
            <span className="hidden md:inline font-mono text-xs text-[#6B7280]">
              {bookingCode}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 border border-[#262A36] bg-[#090A0D] px-2.5 py-1 font-mono text-xs text-[#F3F4F6] tabular-nums">
            <span className="text-[#9CA3AF]">Sisa</span>
            <CountdownTimer
              targetIso={endAtIso}
              serverNowIso={serverNowIso}
              mode="remaining"
              className="text-xs font-bold text-[#F5B800]"
            />
          </span>
        </div>

        <Link
          href={`/bookings/${bookingId}`}
          className="w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center gap-1.5 bg-[#F5B800] text-[#090A0D] hover:bg-[#FFD026] font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors shrink-0"
        >
          <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buka Sesi &amp; F&amp;B</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
