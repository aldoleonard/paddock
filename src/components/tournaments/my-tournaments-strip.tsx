"use client";

import { ArrowUpRight, Check, ChevronDown, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { formatWibDateShort, formatWibTime } from "@/lib/time";

export interface MyTournamentItem {
  id: string;
  title: string;
  gameTitle: string;
  gameCoverUrl: string | null;
  startAt: string;
  registrationStatus: "CONFIRMED" | "PENDING_PAYMENT";
}

interface MyTournamentsStripProps {
  items: MyTournamentItem[];
  showAllLink?: boolean;
  /**
   * "compact": bar 1 baris + tombol buka dialog (ideal untuk /tournaments agar katalog tidak terdorong ke bawah).
   * "inline": kartu langsung + collapse jika > 1 (ideal untuk /dashboard).
   */
  variant?: "inline" | "compact";
}

export function MyTournamentsStrip({
  items,
  showAllLink = false,
  variant = "inline",
}: MyTournamentsStripProps) {
  const [expanded, setExpanded] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (items.length === 0) return null;

  const sorted = [...items].sort((a, b) => {
    if (a.registrationStatus === b.registrationStatus) return 0;
    return a.registrationStatus === "PENDING_PAYMENT" ? -1 : 1;
  });

  const pendingCount = sorted.filter((i) => i.registrationStatus === "PENDING_PAYMENT").length;

  function renderItemRow(mt: MyTournamentItem, onNavigate?: () => void) {
    return (
      <Link
        key={mt.id}
        href={`/tournaments/${mt.id}`}
        onClick={onNavigate}
        className="group hover:bg-[#191C24] transition-colors p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-16 w-28 shrink-0 bg-[#090A0D] border border-[#262A36] overflow-hidden">
            {mt.gameCoverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mt.gameCoverUrl}
                alt={mt.gameTitle}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Trophy className="h-6 w-6 text-[#3A4052]" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] ${
                  mt.registrationStatus === "CONFIRMED"
                    ? "bg-[#F5B800] text-[#090A0D]"
                    : "border border-[#F5B800] text-[#F5B800]"
                }`}
              >
                {mt.registrationStatus === "CONFIRMED" ? "Terdaftar" : "Menunggu Bayar"}
              </span>
              <span className="text-xs text-[#9CA3AF] truncate">{mt.gameTitle}</span>
            </div>
            <p className="font-display text-sm sm:text-base font-bold uppercase text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors truncate">
              {mt.title.replace(/\s*—\s*/g, " - ")}
            </p>
            <p className="font-mono text-xs text-[#D1D5DB] tabular-nums">
              {formatWibDateShort(new Date(mt.startAt))}, {formatWibTime(new Date(mt.startAt))} WIB
            </p>
          </div>
        </div>

        <span className="h-10 px-4 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.06em] group-hover:bg-[#FFD026] transition-colors shrink-0">
          <span>
            {mt.registrationStatus === "CONFIRMED" ? "Lihat Slot & Bracket" : "Bayar Sekarang"}
          </span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </Link>
    );
  }

  if (variant === "compact") {
    return (
      <>
        <div className="border border-[#F5B800]/50 bg-[#12141A] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm text-[#F3F4F6]">
              <span className="font-display font-bold uppercase tracking-[0.04em] text-[#F5B800]">
                Turnamen Kamu ({items.length})
              </span>
              <span className="hidden sm:inline text-[#9CA3AF]">
                {" "}
                {pendingCount > 0
                  ? `${pendingCount} menunggu pembayaran.`
                  : "Hadir 15 menit sebelum jadwal mulai."}
              </span>
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setDialogOpen(true)}
            className="w-full sm:w-auto shrink-0"
          >
            <span>Lihat Turnamen Saya</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <AnimatedOverlay
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          ariaLabel="Turnamen yang Kamu Ikuti"
          variant="responsive"
          panelClassName="w-full sm:max-w-2xl max-h-[85dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#0E1015] border-b border-[#262A36] shrink-0">
            <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
              Turnamen yang Kamu Ikuti ({items.length})
            </h2>
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              aria-label="Tutup dialog"
              className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-[#262A36] overflow-y-auto flex-1">
            {sorted.map((mt) => renderItemRow(mt, () => setDialogOpen(false)))}
          </div>

          <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
            <p className="text-xs text-[#9CA3AF]">
              Hadir minimal 15 menit sebelum jadwal mulai untuk verifikasi bracket.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="default"
              className="w-full sm:w-auto"
              onClick={() => setDialogOpen(false)}
            >
              Tutup
            </Button>
          </div>
        </AnimatedOverlay>
      </>
    );
  }

  const visibleItems = expanded ? sorted : sorted.slice(0, 1);
  const hiddenCount = Math.max(0, sorted.length - 1);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800] flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Turnamen yang Kamu Ikuti ({items.length})</span>
        </h2>
        {showAllLink ? (
          <Link
            href="/tournaments"
            className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors whitespace-nowrap"
          >
            Semua Turnamen
          </Link>
        ) : (
          <span className="hidden sm:inline font-mono text-xs text-[#9CA3AF]">
            Hadir 15 menit sebelum jadwal mulai
          </span>
        )}
      </div>

      <div className="border border-[#F5B800]/50 bg-[#12141A] divide-y divide-[#262A36]">
        {visibleItems.map((mt) => renderItemRow(mt))}

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full px-4 py-2.5 bg-[#0E1015] hover:bg-[#191C24] text-xs font-display font-bold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>
              {expanded ? "Tampilkan Lebih Sedikit" : `Lihat ${hiddenCount} Turnamen Lainnya`}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </section>
  );
}
