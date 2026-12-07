"use client";

import {
  ArrowUpRight,
  ChevronDown,
  Gamepad2,
  GitBranch,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import type { HeaderActiveSession } from "@/components/shared/site-header";
import { TournamentBracketBoard } from "@/components/tournaments/tournament-bracket-board";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HeaderLiveTournament } from "@/server/services/notification.service";

interface NavbarLiveActivityMenuProps {
  activeSession?: HeaderActiveSession | null;
  liveTournaments?: HeaderLiveTournament[];
  serverNowIso?: string;
  compactMobile?: boolean;
}

export function NavbarLiveActivityMenu({
  activeSession,
  liveTournaments = [],
  serverNowIso,
  compactMobile = false,
}: NavbarLiveActivityMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bracketTournamentId, setBracketTournamentId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const hasSession = Boolean(activeSession);
  const hasTournaments = liveTournaments.length > 0;
  const totalCount = (hasSession ? 1 : 0) + liveTournaments.length;

  useEffect(() => {
    if (!hasTournaments) return;
    const id = setInterval(() => {
      router.refresh();
    }, 15_000);
    return () => clearInterval(id);
  }, [hasTournaments, router]);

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

  if (totalCount === 0) return null;

  const primaryTournament =
    liveTournaments.find((t) => t.myLiveStatus === "MY_TURN") ?? liveTournaments[0] ?? null;
  const isMyTurn = primaryTournament?.myLiveStatus === "MY_TURN";
  const activeBracket = liveTournaments.find((t) => t.id === bracketTournamentId) ?? null;

  // Pill selalu ringkas & pendek agar navbar lega di semua lebar layar
  const toneClass = isMyTurn
    ? open
      ? "border-[#F5B800] bg-[#1F1A0B] text-[#F5B800]"
      : "border-[#F5B800]/75 bg-[#181409] text-[#F5B800] hover:border-[#F5B800]"
    : hasSession
      ? open
        ? "border-[#38B764] bg-[#0F2418] text-[#38B764]"
        : "border-[#38B764]/65 bg-[#0D1E14] text-[#38B764] hover:border-[#38B764]"
      : open
        ? "border-[#F5B800] bg-[#1F1A0B] text-[#F5B800]"
        : "border-[#F5B800]/70 bg-[#181409] text-[#F5B800] hover:border-[#F5B800]";

  const dotColor = isMyTurn ? "bg-[#F5B800]" : hasSession ? "bg-[#38B764]" : "bg-[#F5B800]";
  const triggerLabel = isMyTurn
    ? "GILIRAN"
    : hasSession && activeSession
      ? activeSession.unitCode
      : "AKTIF";

  return (
    <>
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Aktivitas sedang berlangsung"
          className={cn(
            "inline-flex items-center justify-center h-9 border font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer shrink-0",
            compactMobile ? "px-2.5 gap-1.5" : "px-3 gap-2",
            toneClass,
          )}
        >
          <span
            className={cn("h-2 w-2 shrink-0 animate-pulse", dotColor)}
            aria-hidden="true"
          />

          <span>{triggerLabel}</span>

          {totalCount > 1 && (
            <span className="min-w-[18px] h-[18px] px-1 bg-[#F5B800] text-[#090A0D] font-mono text-[11px] font-bold leading-none inline-flex items-center justify-center tabular-nums">
              {totalCount}
            </span>
          )}

          {!compactMobile && (
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 opacity-75 transition-transform",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          )}
        </button>

        {open && (
          <div
            role="menu"
            className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full mt-2 w-[calc(100vw-2rem)] sm:w-80 max-h-[80dvh] overflow-y-auto z-50 bg-[#12141A] border border-[#262A36] ring-4 ring-[#090A0D]/80 divide-y divide-[#1F232E]"
          >
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Sedang Berlangsung ({totalCount})
              </span>
            </div>

            {/* Turnamen Berlangsung — Ringkas, 1 baris info + 1 baris aksi */}
            {liveTournaments.map((item) => {
              const turn = item.myLiveStatus === "MY_TURN";
              const waiting = item.myLiveStatus === "WAITING_OPPONENT";
              const champion = item.myLiveStatus === "CHAMPION";

              return (
                <div key={item.id} className="px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Trophy
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          turn || champion ? "text-[#F5B800]" : "text-[#DDD6FE]",
                        )}
                        aria-hidden="true"
                      />
                      <p className="font-display text-xs font-bold uppercase text-[#F3F4F6] truncate">
                        {item.title}
                      </p>
                    </div>
                    {turn && item.scheduledAtIso ? (
                      <CountdownTimer
                        targetIso={item.scheduledAtIso}
                        serverNowIso={serverNowIso}
                        mode="prep"
                        className="text-xs tracking-normal shrink-0"
                      />
                    ) : (
                      <span
                        className={cn(
                          "font-display text-xs font-bold uppercase shrink-0",
                          turn || champion
                            ? "text-[#F5B800]"
                            : waiting
                              ? "text-[#DDD6FE]"
                              : "text-[#9CA3AF]",
                        )}
                      >
                        {turn ? "GILIRAN" : waiting ? "MENUNGGU" : champion ? "JUARA 1" : "GUGUR"}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#9CA3AF] truncate">
                    {turn
                      ? `${item.roundLabel} · vs ${item.opponentName}`
                      : waiting
                        ? `Lolos ke ${item.roundLabel ?? "babak berikutnya"}`
                        : champion
                          ? "Juara 1 Turnamen"
                          : `Terhenti di ${item.roundLabel ?? "babak sebelumnya"}`}
                  </p>

                  <div className="flex items-center gap-2 pt-0.5">
                    <Button
                      type="button"
                      variant={turn ? "primary" : "secondary"}
                      size="sm"
                      className="h-8 flex-1"
                      onClick={() => {
                        setOpen(false);
                        setBracketTournamentId(item.id);
                      }}
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bracket</span>
                    </Button>
                    <Link
                      href={`/tournaments/${item.id}`}
                      onClick={() => setOpen(false)}
                      className="flex-1"
                    >
                      <Button variant="secondary" size="sm" className="h-8 w-full">
                        <span>Detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}

            {/* Sesi Sedang Berjalan — Ringkas & Langsung Klik */}
            {activeSession && (
              <Link
                href={`/bookings/${activeSession.bookingId}`}
                onClick={() => setOpen(false)}
                className="block px-4 py-3 hover:bg-[#191C24] transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gamepad2 className="h-3.5 w-3.5 text-[#38B764] shrink-0" aria-hidden="true" />
                    <span className="font-display text-xs font-bold uppercase text-[#F3F4F6]">
                      Sesi {activeSession.unitCode}
                    </span>
                  </div>
                  <CountdownTimer
                    targetIso={activeSession.endAtIso}
                    serverNowIso={activeSession.serverNowIso}
                    mode="remaining"
                    className="text-xs tracking-normal text-[#38B764]"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>Perpanjang waktu &amp; pesan F&amp;B</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                </div>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* 1-Click Live Bracket Modal */}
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

            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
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
