"use client";

import { ArrowUpRight, BellRing, Clock, GitBranch, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import {
  type BracketMatchNode,
  TournamentBracketBoard,
} from "@/components/tournaments/tournament-bracket-board";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface LiveTournamentAlertItem {
  id: string;
  title: string;
  gameTitle: string;
  myRegistrationId: string;
  myLiveStatus: "MY_TURN" | "WAITING_OPPONENT" | "CHAMPION" | "ELIMINATED";
  roundLabel: string | null;
  opponentName: string | null;
  scheduledAtIso: string | null;
  blockedUnits: string[];
  championName: string | null;
  matches: BracketMatchNode[];
}

interface LiveTournamentAlertProps {
  items: LiveTournamentAlertItem[];
  serverNowIso: string;
}

export function LiveTournamentAlert({ items, serverNowIso }: LiveTournamentAlertProps) {
  const router = useRouter();
  const [openBracketId, setOpenBracketId] = useState<string | null>(null);

  // Auto-refresh setiap 15 detik selama turnamen berlangsung agar panggilan giliran main langsung muncul
  useEffect(() => {
    if (items.length === 0) return;
    const timer = setInterval(() => {
      router.refresh();
    }, 15_000);
    return () => clearInterval(timer);
  }, [items.length, router]);

  if (items.length === 0) return null;

  const activeBracket = items.find((i) => i.id === openBracketId) ?? null;

  return (
    <>
      <div className="space-y-4">
        {items.map((item) => {
          const isMyTurn = item.myLiveStatus === "MY_TURN";
          const isWaiting = item.myLiveStatus === "WAITING_OPPONENT";
          const isChampion = item.myLiveStatus === "CHAMPION";

          const borderClass =
            isMyTurn || isChampion
              ? "border-[#F5B800]"
              : isWaiting
                ? "border-[#8B5CF6]/70"
                : "border-[#262A36]";

          return (
            <section key={item.id} className={`bg-[#12141A] border ${borderClass}`}>
              {/* Top status strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-[#262A36] bg-[#0E1015]">
                <div className="flex items-center gap-2 min-w-0">
                  {isMyTurn ? (
                    <BellRing className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                  ) : (
                    <Trophy
                      className={`h-4 w-4 shrink-0 ${
                        isChampion ? "text-[#F5B800]" : "text-[#A78BFA]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
                    Turnamen Berlangsung · {item.gameTitle}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.blockedUnits.length > 0 && (
                    <span className="hidden sm:inline font-mono text-xs text-[#9CA3AF]">
                      Arena: {item.blockedUnits.join(", ")}
                    </span>
                  )}
                  {isMyTurn ? (
                    <Badge variant="warning">GILIRAN MAIN KAMU</Badge>
                  ) : isWaiting ? (
                    <Badge variant="tournament-subtle">MENUNGGU LAWAN</Badge>
                  ) : isChampion ? (
                    <Badge variant="warning">JUARA 1</Badge>
                  ) : (
                    <Badge variant="neutral">TERELIMINASI</Badge>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
                    {item.title}
                  </h2>

                  {isMyTurn && (
                    <p className="text-sm text-[#D1D5DB]">
                      Pertandingan{" "}
                      <strong className="text-[#F5B800] uppercase">{item.roundLabel}</strong> kamu
                      melawan <strong className="text-[#F3F4F6]">{item.opponentName}</strong> sudah
                      siap dimulai. Segera menuju meja operator / arena.
                    </p>
                  )}

                  {isWaiting && (
                    <p className="text-sm text-[#D1D5DB]">
                      Kamu sudah lolos ke{" "}
                      <strong className="text-[#A78BFA] uppercase">
                        {item.roundLabel ?? "babak berikutnya"}
                      </strong>
                      . Menunggu pemenang pertandingan lawan - pantau bracket live agar tidak
                      terlewat.
                    </p>
                  )}

                  {isChampion && (
                    <p className="text-sm text-[#D1D5DB]">
                      Selamat! Kamu keluar sebagai <strong className="text-[#F5B800]">Juara 1</strong>{" "}
                      pada turnamen ini.
                    </p>
                  )}

                  {item.myLiveStatus === "ELIMINATED" && (
                    <p className="text-sm text-[#9CA3AF]">
                      Perjalananmu berhenti di{" "}
                      <span className="text-[#D1D5DB]">{item.roundLabel ?? "babak sebelumnya"}</span>
                      . Kamu tetap bisa memantau sisa pertandingan di bracket live.
                    </p>
                  )}
                </div>

                {/* Countdown + CTAs */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                  {isMyTurn && item.scheduledAtIso && (
                    <div className="bg-[#090A0D] border border-[#F5B800]/60 px-4 py-2.5 flex items-center gap-3">
                      <Clock className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                          Batas Persiapan
                        </p>
                        <CountdownTimer
                          targetIso={item.scheduledAtIso}
                          serverNowIso={serverNowIso}
                          mode="toStart"
                          className="text-base"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <Button
                      type="button"
                      variant={isMyTurn ? "primary" : "tournament"}
                      size="default"
                      onClick={() => setOpenBracketId(item.id)}
                    >
                      <GitBranch className="h-4 w-4" aria-hidden="true" />
                      <span>Lihat Bracket Live</span>
                    </Button>
                    <Link href={`/tournaments/${item.id}`} className="w-full sm:w-auto">
                      <Button variant="secondary" size="default" className="w-full sm:w-auto">
                        <span>Detail</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* 1-Click Live Bracket Modal */}
      <AnimatedOverlay
        open={Boolean(activeBracket)}
        onClose={() => setOpenBracketId(null)}
        ariaLabel={activeBracket ? `Bracket ${activeBracket.title}` : "Bracket Turnamen"}
        variant="responsive"
        panelClassName="w-full sm:max-w-5xl max-h-[88dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {activeBracket && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Trophy className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                  Bracket {activeBracket.title}
                </h2>
                <Badge variant="warning" className="shrink-0">
                  LIVE
                </Badge>
              </div>
              <button
                type="button"
                onClick={() => setOpenBracketId(null)}
                aria-label="Tutup modal bracket"
                className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <TournamentBracketBoard
                matches={activeBracket.matches}
                championName={activeBracket.championName}
                highlightRegistrationId={activeBracket.myRegistrationId}
              />
            </div>

            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <p className="text-xs text-[#9CA3AF]">
                Skor &amp; panggilan giliran diperbarui otomatis setiap 15 detik selama turnamen
                berlangsung.
              </p>
              <div className="flex items-center gap-2.5">
                <Link href={`/tournaments/${activeBracket.id}`}>
                  <Button variant="secondary" size="default">
                    <span>Halaman Turnamen</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  onClick={() => setOpenBracketId(null)}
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
