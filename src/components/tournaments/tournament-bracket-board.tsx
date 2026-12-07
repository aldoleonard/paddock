"use client";

import { Clock, Trophy } from "lucide-react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { formatEnumLabel } from "@/lib/labels";

export interface BracketMatchNode {
  id: string;
  roundNumber: number;
  matchNumber: number;
  status: string;
  participantAId: string | null;
  participantBId: string | null;
  participantAName: string | null;
  participantBName: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  winReason: string | null;
  scheduledAtIso?: string | null;
}

interface TournamentBracketBoardProps {
  matches: BracketMatchNode[];
  championName?: string | null;
  runnerUpName?: string | null;
  /** Highlight baris peserta milik user (untuk Customer) */
  highlightRegistrationId?: string | null;
  /** Jika diberikan, node match READY/COMPLETED bisa diklik (untuk Operator/Admin input skor) */
  onSelectMatch?: (match: BracketMatchNode) => void;
  selectedMatchId?: string | null;
}

function getRoundTitle(round: number, maxRound: number): string {
  if (round === maxRound) return "FINAL";
  if (round === maxRound - 1) return "SEMIFINAL";
  if (round === maxRound - 2) return "PEREMPAT FINAL";
  return `BABAK ${round}`;
}

export function TournamentBracketBoard({
  matches,
  championName,
  runnerUpName,
  highlightRegistrationId,
  onSelectMatch,
  selectedMatchId,
}: TournamentBracketBoardProps) {
  if (matches.length === 0) {
    return (
      <div className="border border-[#262A36] bg-[#0E1015] py-10 px-6 text-center space-y-1.5">
        <Trophy className="mx-auto h-5 w-5 text-[#6B7280]" aria-hidden="true" />
        <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
          Bracket belum digenerate
        </p>
      </div>
    );
  }

  const maxRound = Math.max(...matches.map((m) => m.roundNumber));
  const rounds = Array.from({ length: maxRound }, (_, i) => i + 1);

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-[780px] items-stretch">
        {rounds.map((round, colIdx) => {
          const isLastRound = colIdx === rounds.length - 1;
          const roundMatches = matches
            .filter((m) => m.roundNumber === round)
            .sort((a, b) => a.matchNumber - b.matchNumber);

          // Kelompokkan per pasang (2 match) agar garis konektor elbow menyatu presisi
          const pairs: BracketMatchNode[][] = [];
          for (let i = 0; i < roundMatches.length; i += 2) {
            pairs.push(roundMatches.slice(i, i + 2));
          }

          return (
            <div key={round} className="flex-1 flex flex-col min-w-[215px]">
              <div className="mb-4 mr-8 border-b border-[#262A36] pb-2 flex items-center justify-between">
                <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F5B800]">
                  {getRoundTitle(round, maxRound)}
                </span>
                <span className="font-mono text-xs text-[#9CA3AF]">
                  {roundMatches.length} Match
                </span>
              </div>

              <div className="flex-1 flex flex-col">
                {pairs.map((pair, pIdx) => (
                  <div
                    key={`${round}-pair-${pIdx}`}
                    className="relative flex-1 flex flex-col justify-around"
                  >
                    {pair.map((m, idxInPair) => {
                      const isTop = idxInPair === 0;
                      const hasPair = pair.length === 2;
                      const isReady = m.status === "READY";
                      const isCompleted = m.status === "COMPLETED";
                      const clickable = Boolean(onSelectMatch && (isReady || isCompleted));
                      const isSelected = selectedMatchId === m.id;
                      const aWon = Boolean(m.winnerId && m.winnerId === m.participantAId);
                      const bWon = Boolean(m.winnerId && m.winnerId === m.participantBId);
                      const hasPrepTimer = isReady && Boolean(m.scheduledAtIso);

                      const statusLabel =
                        m.winReason === "WALKOVER"
                          ? "WO"
                          : m.status === "BYE"
                            ? "BYE"
                            : formatEnumLabel(m.status);

                      const NodeTag = clickable ? "button" : "div";

                      return (
                        <div key={m.id} className="relative flex-1 flex items-center py-2 pr-8">
                          <NodeTag
                            {...(clickable
                              ? {
                                  type: "button" as const,
                                  onClick: () => onSelectMatch?.(m),
                                }
                              : {})}
                            className={`w-full text-left border bg-[#12141A] text-xs transition-colors ${
                              isSelected
                                ? "border-[#F5B800]"
                                : clickable
                                  ? "border-[#262A36] hover:border-[#F5B800] cursor-pointer"
                                  : "border-[#262A36]"
                            }`}
                          >
                            {/* Match Header */}
                            <div className="flex items-center justify-between gap-2 border-b border-[#1F232E] bg-[#0E1015] px-3 py-1 font-mono text-[#9CA3AF]">
                              <span className="text-[#F5B800] font-bold">M{m.matchNumber}</span>
                              {hasPrepTimer && m.scheduledAtIso ? (
                                <span className="inline-flex items-center gap-1 text-[#F5B800]">
                                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <CountdownTimer
                                    targetIso={m.scheduledAtIso}
                                    mode="prep"
                                    className="text-[11px] font-bold tracking-normal"
                                  />
                                </span>
                              ) : (
                                <span>{statusLabel}</span>
                              )}
                            </div>

                            {/* Slot A */}
                            <div
                              className={`flex items-center justify-between border-b border-[#1F232E] ${
                                aWon
                                  ? "bg-[#F5B800]/15 font-bold text-[#F5B800]"
                                  : m.participantAName
                                    ? "text-[#F3F4F6]"
                                    : "text-[#6B7280]"
                              }`}
                            >
                              <div className="flex items-center gap-1.5 px-3 py-2 min-w-0">
                                <span className="truncate">
                                  {m.participantAName ?? "TBD / BYE"}
                                </span>
                                {highlightRegistrationId &&
                                  m.participantAId === highlightRegistrationId && (
                                    <span className="px-1 py-0.5 bg-[#F5B800] text-[#090A0D] font-display text-[9px] font-bold uppercase shrink-0">
                                      KAMU
                                    </span>
                                  )}
                              </div>
                              <span className="w-8 py-2 text-center font-mono tabular-nums border-l border-[#1F232E] bg-[#0E1015] shrink-0">
                                {m.scoreA !== null ? String(m.scoreA) : "-"}
                              </span>
                            </div>

                            {/* Slot B */}
                            <div
                              className={`flex items-center justify-between ${
                                bWon
                                  ? "bg-[#F5B800]/15 font-bold text-[#F5B800]"
                                  : m.participantBName
                                    ? "text-[#F3F4F6]"
                                    : "text-[#6B7280]"
                              }`}
                            >
                              <div className="flex items-center gap-1.5 px-3 py-2 min-w-0">
                                <span className="truncate">
                                  {m.participantBName ?? "TBD / BYE"}
                                </span>
                                {highlightRegistrationId &&
                                  m.participantBId === highlightRegistrationId && (
                                    <span className="px-1 py-0.5 bg-[#F5B800] text-[#090A0D] font-display text-[9px] font-bold uppercase shrink-0">
                                      KAMU
                                    </span>
                                  )}
                              </div>
                              <span className="w-8 py-2 text-center font-mono tabular-nums border-l border-[#1F232E] bg-[#0E1015] shrink-0">
                                {m.scoreB !== null ? String(m.scoreB) : "-"}
                              </span>
                            </div>
                          </NodeTag>

                          {/* Garis keluar horizontal + setengah vertikal menyatu tepat di tengah pasangan */}
                          {hasPair && !isLastRound && (
                            <>
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-px bg-[#3A4052]"
                              />
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute right-4 w-px bg-[#3A4052] ${
                                  isTop ? "top-1/2 bottom-0" : "top-0 bottom-1/2"
                                }`}
                              />
                            </>
                          )}

                          {/* Garis keluar dari FINAL langsung ke Kartu Juara */}
                          {isLastRound && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-8 h-px bg-[#F5B800]/70"
                            />
                          )}
                        </div>
                      );
                    })}

                    {/* Garis horizontal masuk ke babak berikutnya tepat di titik tengah pasangan */}
                    {pair.length === 2 && !isLastRound && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-4 h-px bg-[#3A4052]"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Kolom JUARA (Champion Node) */}
        <div className="w-[210px] shrink-0 flex flex-col">
          <div className="mb-4 border-b border-[#F5B800]/60 pb-2 flex items-center justify-between">
            <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F5B800]">
              Juara
            </span>
            <Trophy className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
          </div>

          <div className="flex-1 flex items-center">
            <div className="w-full border border-[#F5B800] bg-[#12141A] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 shrink-0 bg-[#F5B800] text-[#090A0D] flex items-center justify-center">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold uppercase text-[#F5B800]">Champion</p>
                  <p className="font-display text-sm font-bold uppercase text-[#F3F4F6] truncate">
                    {championName ?? "Menunggu Final"}
                  </p>
                </div>
              </div>
              {runnerUpName && (
                <div className="border-t border-[#262A36] pt-2.5 text-xs">
                  <span className="text-[#9CA3AF]">Runner-Up: </span>
                  <span className="font-semibold text-[#F3F4F6]">{runnerUpName}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
