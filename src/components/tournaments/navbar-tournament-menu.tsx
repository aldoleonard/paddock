"use client";

import { ArrowUpRight, ChevronDown, Clock, GitBranch, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { TournamentBracketBoard } from "@/components/tournaments/tournament-bracket-board";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HeaderLiveTournament } from "@/server/services/notification.service";

interface NavbarTournamentMenuProps {
  items: HeaderLiveTournament[];
  serverNowIso?: string;
  compactMobile?: boolean;
}

export function NavbarTournamentMenu({
  items,
  serverNowIso,
  compactMobile = false,
}: NavbarTournamentMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bracketTournamentId, setBracketTournamentId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Auto-refresh setiap 15 detik selama ada turnamen live agar timer panggilan/giliran selalu sinkron
  useEffect(() => {
    if (items.length === 0) return;
    const id = setInterval(() => {
      router.refresh();
    }, 15_000);
    return () => clearInterval(id);
  }, [items.length, router]);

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

  if (items.length === 0) return null;

  // Prioritaskan turnamen yang sedang MY_TURN untuk tampilan pill utama di navbar
  const primary = items.find((i) => i.myLiveStatus === "MY_TURN") ?? items[0]!;
  const isMyTurn = primary.myLiveStatus === "MY_TURN";
  const activeBracket = items.find((i) => i.id === bracketTournamentId) ?? null;

  return (
    <>
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Turnamen berlangsung"
          title={
            isMyTurn
              ? `Giliran main: ${primary.title}`
              : `Turnamen berlangsung: ${primary.title}`
          }
          className={cn(
            "inline-flex items-center justify-center h-9 border font-display text-xs font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer",
            compactMobile ? "w-9 px-0" : "gap-2 px-3",
            isMyTurn
              ? open
                ? "border-[#F5B800] bg-[#1F1A0B] text-[#F5B800]"
                : "border-[#F5B800]/70 bg-[#181409] text-[#F5B800] hover:border-[#F5B800]"
              : open
                ? "border-[#8B5CF6] bg-[#181325] text-[#C4B5FD]"
                : "border-[#3B2E5C] bg-[#14111D] text-[#C4B5FD] hover:border-[#8B5CF6]",
          )}
        >
          <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!compactMobile && (
            <>
              <span>{isMyTurn ? "GILIRAN" : "LIVE"}</span>
              {isMyTurn && primary.scheduledAtIso && (
                <>
                  <span className="h-3 w-px bg-[#F5B800]/35" aria-hidden="true" />
                  <CountdownTimer
                    targetIso={primary.scheduledAtIso}
                    serverNowIso={serverNowIso}
                    mode="prep"
                    className="font-mono text-xs tracking-normal"
                  />
                </>
              )}
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 opacity-75 transition-transform",
                  open && "rotate-180",
                )}
                aria-hidden="true"
              />
            </>
          )}
        </button>

        {open && (
          <div
            role="menu"
            className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full mt-2 w-[calc(100vw-2rem)] sm:w-96 max-h-[80dvh] overflow-y-auto z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#262A36]"
          >
            <div className="px-4 py-3 bg-[#0E1015] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Turnamen Berlangsung ({items.length})
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#9CA3AF]">LIVE</span>
            </div>

            {items.map((item) => {
              const turn = item.myLiveStatus === "MY_TURN";
              const waiting = item.myLiveStatus === "WAITING_OPPONENT";
              const champion = item.myLiveStatus === "CHAMPION";

              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#9CA3AF] truncate">
                        {item.gameTitle}
                        {item.blockedUnits.length > 0
                          ? ` · Arena ${item.blockedUnits.join(", ")}`
                          : ""}
                      </p>
                      <p className="font-display text-sm font-bold uppercase text-[#F3F4F6] truncate mt-0.5">
                        {item.title}
                      </p>
                    </div>
                    {turn ? (
                      <Badge variant="warning" className="shrink-0">
                        GILIRAN KAMU
                      </Badge>
                    ) : waiting ? (
                      <Badge variant="tournament-subtle" className="shrink-0">
                        MENUNGGU
                      </Badge>
                    ) : champion ? (
                      <Badge variant="warning" className="shrink-0">
                        JUARA 1
                      </Badge>
                    ) : (
                      <Badge variant="neutral" className="shrink-0">
                        GUGUR
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    {turn ? (
                      <>
                        Babak <strong className="text-[#F5B800] uppercase">{item.roundLabel}</strong>{" "}
                        vs <strong className="text-[#F3F4F6]">{item.opponentName}</strong> siap
                        dimulai. Segera menuju meja operator.
                      </>
                    ) : waiting ? (
                      <>
                        Lolos ke{" "}
                        <strong className="text-[#C4B5FD] uppercase">
                          {item.roundLabel ?? "babak berikutnya"}
                        </strong>
                        . Menunggu pemenang pertandingan lawan.
                      </>
                    ) : champion ? (
                      <>Selamat! Kamu keluar sebagai Juara 1 pada turnamen ini.</>
                    ) : (
                      <>
                        Terhenti di {item.roundLabel ?? "babak sebelumnya"}. Pantau sisa bracket
                        secara live.
                      </>
                    )}
                  </p>

                  {turn && item.scheduledAtIso && (
                    <div className="bg-[#090A0D] border border-[#262A36] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <Clock className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                        <span>Batas Persiapan</span>
                      </span>
                      <CountdownTimer
                        targetIso={item.scheduledAtIso}
                        serverNowIso={serverNowIso}
                        mode="prep"
                        className="text-xs tracking-normal"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <Button
                      type="button"
                      variant={turn ? "primary" : "tournament"}
                      size="sm"
                      onClick={() => {
                        setOpen(false);
                        setBracketTournamentId(item.id);
                      }}
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Lihat Bracket</span>
                    </Button>
                    <Link href={`/tournaments/${item.id}`} onClick={() => setOpen(false)}>
                      <Button variant="secondary" size="sm" className="w-full">
                        <span>Detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 1-Click Live Bracket Modal (Identik dengan /tournaments/[id]) */}
      <AnimatedOverlay
        open={Boolean(activeBracket)}
        onClose={() => setBracketTournamentId(null)}
        ariaLabel={activeBracket ? `Bracket ${activeBracket.title}` : "Bracket Turnamen"}
        variant="responsive"
        panelClassName="w-full sm:max-w-6xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {activeBracket && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <GitBranch className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                  Bracket {activeBracket.title}
                </h2>
                <span className="hidden sm:inline border border-[#F5B800]/50 bg-[#F5B800]/10 px-2 py-0.5 font-mono text-xs font-bold uppercase text-[#F5B800] shrink-0">
                  LIVE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBracketTournamentId(null)}
                aria-label="Tutup bracket"
                className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-auto flex-1 bg-[#090A0D]">
              <TournamentBracketBoard
                matches={activeBracket.matches}
                championName={activeBracket.championName}
                highlightRegistrationId={activeBracket.myRegistrationId}
              />
            </div>

            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <p className="text-xs text-[#9CA3AF]">
                Skor diperbarui otomatis setiap 15 detik selama turnamen berlangsung.
              </p>
              <div className="flex items-center gap-2.5">
                <Link
                  href={`/tournaments/${activeBracket.id}`}
                  onClick={() => setBracketTournamentId(null)}
                >
                  <Button variant="secondary" size="default">
                    <span>Detail Turnamen</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  onClick={() => setBracketTournamentId(null)}
                >
                  Tutup
                </Button>
              </div>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </>
  );
}
