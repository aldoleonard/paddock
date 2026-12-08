"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  ChevronRight,
  Clock,
  GitBranch,
  List,
  Minus,
  Plus,
  Search,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import {
  type BracketMatchNode,
  TournamentBracketBoard,
} from "@/components/tournaments/tournament-bracket-board";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import {
  recordMatchScoreAction,
  setMatchCallTimerAction,
} from "@/server/actions/tournament.actions";

interface OperatorTournamentItem {
  id: string;
  title: string;
  status: "ONGOING" | "COMPLETED";
  gameTitle: string;
  gameCoverUrl: string | null;
  startAtLabel: string;
  capacity: number;
  participantCount: number;
  championName: string | null;
  matches: BracketMatchNode[];
}

type TournamentFilter = "ALL" | "ONGOING" | "COMPLETED";

const TOURNAMENTS_PER_PAGE = 6;

export function OperatorTournamentsClient({
  tournaments,
}: {
  tournaments: OperatorTournamentItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TournamentFilter>("ALL");
  const [page, setPage] = useState(1);
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"bracket" | "list">("bracket");
  const [selectedMatch, setSelectedMatch] = useState<BracketMatchNode | null>(null);
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [confirmWo, setConfirmWo] = useState<{
    match: BracketMatchNode;
    winnerId: string;
    winnerName: string;
  } | null>(null);

  const counts = useMemo(() => {
    let ongoing = 0;
    let completed = 0;
    for (const t of tournaments) {
      if (t.status === "ONGOING") ongoing++;
      else completed++;
    }
    return { all: tournaments.length, ongoing, completed };
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.gameTitle.toLowerCase().includes(q);
    });
  }, [tournaments, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredTournaments.length / TOURNAMENTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedTournaments = useMemo(
    () =>
      filteredTournaments.slice(
        (safePage - 1) * TOURNAMENTS_PER_PAGE,
        safePage * TOURNAMENTS_PER_PAGE,
      ),
    [filteredTournaments, safePage],
  );

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId) ?? null,
    [tournaments, activeTournamentId],
  );

  function openMatchModal(m: BracketMatchNode) {
    setSelectedMatch(m);
    setScoreA(m.scoreA ?? 0);
    setScoreB(m.scoreB ?? 0);
  }

  function handleSaveScore() {
    if (!selectedMatch) return;
    startTransition(async () => {
      const res = await recordMatchScoreAction({
        matchId: selectedMatch.id,
        scoreA,
        scoreB,
        winReason: "NORMAL",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.data.isFinal ? "Final selesai! Juara turnamen ditetapkan." : "Skor match disimpan.",
      );
      setSelectedMatch(null);
      router.refresh();
    });
  }

  function handleCallPlayers(
    matchId: string,
    prepMinutes: number,
    mode: "set" | "extend" = "set",
  ) {
    startTransition(async () => {
      const res = await setMatchCallTimerAction({
        matchId,
        prepMinutes,
        mode,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        mode === "extend"
          ? `Waktu persiapan diperpanjang +${prepMinutes} menit.`
          : `Panggilan match +${prepMinutes} menit dikirim ke layar & notifikasi peserta.`,
      );
      router.refresh();
    });
  }

  function executeWo() {
    if (!confirmWo) return;
    const { match, winnerId } = confirmWo;
    startTransition(async () => {
      const res = await recordMatchScoreAction({
        matchId: match.id,
        scoreA: winnerId === match.participantAId ? 1 : 0,
        scoreB: winnerId === match.participantBId ? 1 : 0,
        winReason: "WALKOVER",
        walkoverWinnerId: winnerId,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Kemenangan Walkover (WO) dicatat.");
      setConfirmWo(null);
      setSelectedMatch(null);
      router.refresh();
    });
  }

  /* ── MODE 2: INTERACTIVE BRACKET WORKSPACE (Saat Turnamen Dipilih) ── */
  if (activeTournament) {
    const isOngoing = activeTournament.status === "ONGOING";
    const playable = activeTournament.matches.filter(
      (m) => m.status === "READY" || m.status === "COMPLETED",
    );
    const readyMatches = playable.filter((m) => m.status === "READY");
    const readyCount = readyMatches.length;
    const doneCount = playable.filter((m) => m.status === "COMPLETED").length;
    const maxRound =
      activeTournament.matches.length > 0
        ? Math.max(...activeTournament.matches.map((m) => m.roundNumber))
        : 1;
    const getRoundLabel = (round: number) =>
      round === maxRound
        ? "FINAL"
        : round === maxRound - 1
          ? "SEMIFINAL"
          : `BABAK ${round}`;

    return (
      <div className="space-y-5">
        {/* Breadcrumb + Mode Switcher Standar PadDock (Konsisten 1:1 dengan Admin Turnamen) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs min-w-0"
          >
            <button
              type="button"
              onClick={() => setActiveTournamentId(null)}
              className="inline-flex items-center gap-1.5 font-display font-bold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F5B800] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Meja Skor Turnamen</span>
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
            <span className="font-display font-bold uppercase tracking-[0.04em] text-[#F5B800] truncate">
              {activeTournament.title.replace(/\s*—\s*/g, " - ")}
            </span>
          </nav>

          <div
            className="grid grid-cols-2 sm:inline-flex gap-1.5 w-full sm:w-auto shrink-0"
            role="tablist"
            aria-label="Tampilan meja skor"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "bracket"}
              onClick={() => {
                setViewMode("bracket");
                requestAnimationFrame(() =>
                  document
                    .getElementById("operator-tournament-tab-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap ${
                viewMode === "bracket"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Bagan Bracket</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              onClick={() => {
                setViewMode("list");
                requestAnimationFrame(() =>
                  document
                    .getElementById("operator-tournament-tab-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap ${
                viewMode === "list"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Daftar Match</span>
            </button>
          </div>
        </div>

        {/* Antrean Match Siap — Hanya tampil saat turnamen masih ONGOING */}
        {isOngoing && readyMatches.length > 0 && (
          <section className="bg-[#12141A] border border-[#F5B800]/60">
            <div className="px-5 sm:px-6 py-3.5 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                  Match Siap ({readyMatches.length})
                </h2>
              </div>
              <span className="hidden sm:inline text-xs text-[#9CA3AF]">
                Panggil pemain atau catat skor langsung
              </span>
            </div>

            <div className="divide-y divide-[#1F232E]">
              {readyMatches.map((m) => {
                const hasTimer = Boolean(m.scheduledAtIso);
                const isExpired =
                  hasTimer && new Date(m.scheduledAtIso!).getTime() <= Date.now();
                return (
                  <div
                    key={m.id}
                    className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between lg:justify-start gap-2.5">
                        <div className="inline-flex items-center gap-2 shrink-0">
                          <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                            {getRoundLabel(m.roundNumber)}
                          </span>
                          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                            M{m.matchNumber}
                          </span>
                        </div>
                        {hasTimer && m.scheduledAtIso && (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-xs font-bold ${
                              isExpired
                                ? "bg-[#1B1114] text-[#F87171]"
                                : "bg-[#181409] text-[#F5B800]"
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <CountdownTimer
                              targetIso={m.scheduledAtIso}
                              mode="prep"
                              className="text-xs tracking-normal"
                            />
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                        {m.participantAName ?? "TBD"}{" "}
                        <span className="text-[#9CA3AF] font-normal mx-1">vs</span>{" "}
                        {m.participantBName ?? "TBD"}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto shrink-0">
                      {!hasTimer ? (
                        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto">
                          {[5, 10, 15].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              disabled={isPending}
                              onClick={() => handleCallPlayers(m.id, mins, "set")}
                              className="h-9 px-3 border border-[#262A36] bg-[#0E1015] font-mono text-xs font-semibold text-[#D1D5DB] hover:border-[#F5B800] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                            >
                              +{mins}m
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full sm:w-auto"
                            disabled={isPending}
                            onClick={() => handleCallPlayers(m.id, 5, "extend")}
                          >
                            +5m Perpanjang
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            className="w-full sm:w-auto"
                            onClick={() => openMatchModal(m)}
                          >
                            Input Skor
                          </Button>
                        </div>
                      )}

                      {!hasTimer && (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          className="w-full sm:w-auto"
                          onClick={() => openMatchModal(m)}
                        >
                          Input Skor
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Section Bracket / Daftar Match */}
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-12 w-20 shrink-0 bg-[#090A0D] border border-[#262A36] overflow-hidden flex items-center justify-center">
                {activeTournament.gameCoverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeTournament.gameCoverUrl}
                    alt={activeTournament.gameTitle}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Trophy className="h-4 w-4 text-[#3A4052]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#A78BFA] truncate">
                  {activeTournament.gameTitle}
                </p>
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                  {activeTournament.title.replace(/\s*—\s*/g, " - ")}
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
              <span className="text-[#9CA3AF]">
                <strong className="font-mono text-[#F5B800] tabular-nums">{readyCount}</strong> siap
              </span>
              <span className="text-[#9CA3AF]">
                <strong className="font-mono text-[#38B764] tabular-nums">{doneCount}</strong>{" "}
                selesai
              </span>
            </div>
          </div>

          <div id="operator-tournament-tab-panel" className="scroll-mt-4" />
          {viewMode === "bracket" ? (
            <div className="bg-[#090A0D] p-5 sm:p-6 overflow-x-auto">
              <TournamentBracketBoard
                matches={activeTournament.matches}
                championName={activeTournament.championName}
                onSelectMatch={isOngoing ? openMatchModal : undefined}
                selectedMatchId={selectedMatch?.id ?? null}
              />
            </div>
          ) : (
            <div className="divide-y divide-[#1F232E]">
              {playable.map((m) => {
                const isDone = m.status === "COMPLETED";
                return (
                  <div
                    key={m.id}
                    className="min-w-0 hover:bg-[#191C24] transition-colors px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between sm:justify-start gap-2">
                        <span className="font-display font-bold uppercase text-[#DDD6FE]">
                          Babak {m.roundNumber} M{m.matchNumber}
                        </span>
                        <Badge variant={isDone ? "available" : "in-session"}>
                          {isDone ? "SELESAI" : "SIAP MAIN"}
                        </Badge>
                      </div>
                      <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                        {m.participantAName ?? "TBD"}{" "}
                        <span className="font-mono text-[#F5B800] mx-1.5 tabular-nums">
                          {m.scoreA ?? "-"} : {m.scoreB ?? "-"}
                        </span>{" "}
                        {m.participantBName ?? "TBD"}
                      </p>
                    </div>
                    {isOngoing && (
                      <Button
                        type="button"
                        variant={isDone ? "secondary" : "primary"}
                        size="sm"
                        className="w-full sm:w-auto shrink-0 whitespace-nowrap"
                        onClick={() => openMatchModal(m)}
                      >
                        {isDone ? "Ubah Skor" : "Input Skor"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Modal Input / Ubah Skor & Walkover (0 nested cards) */}
        <AnimatedOverlay
          open={Boolean(selectedMatch) && !confirmWo}
          onClose={() => !isPending && setSelectedMatch(null)}
          ariaLabel="Kontrol Skor Pertandingan"
          variant="responsive"
          panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
        >
          {selectedMatch && (
            <>
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
                <div>
                  <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#DDD6FE]">
                    Babak {selectedMatch.roundNumber} - Match #{selectedMatch.matchNumber}
                  </span>
                  <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                    {selectedMatch.status === "COMPLETED" ? "Ubah Skor" : "Input Skor"} Pertandingan
                  </h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={() => setSelectedMatch(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="p-5 sm:p-6 space-y-5 text-xs">
                {/* Stepper Skor — recessed surface tanpa border luar */}
                <div className="bg-[#0E1015] divide-y divide-[#1F232E]">
                  <div className="p-4 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#F3F4F6] truncate">
                      {selectedMatch.participantAName ?? "TBD"}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isPending || scoreA <= 0}
                        onClick={() => setScoreA((v) => Math.max(0, v - 1))}
                        aria-label="Kurangi skor pemain A"
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono text-base font-bold text-[#F5B800] tabular-nums">
                        {scoreA}
                      </span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setScoreA((v) => v + 1)}
                        aria-label="Tambah skor pemain A"
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#F3F4F6] truncate">
                      {selectedMatch.participantBName ?? "TBD"}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isPending || scoreB <= 0}
                        onClick={() => setScoreB((v) => Math.max(0, v - 1))}
                        aria-label="Kurangi skor pemain B"
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono text-base font-bold text-[#F5B800] tabular-nums">
                        {scoreB}
                      </span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setScoreB((v) => v + 1)}
                        aria-label="Tambah skor pemain B"
                        className="h-8 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Opsi Walkover */}
                {(selectedMatch.participantAId || selectedMatch.participantBId) && (
                  <div className="space-y-2">
                    <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      Menang Walkover (WO) Jika Lawan Tidak Hadir
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedMatch.participantAId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            setConfirmWo({
                              match: selectedMatch,
                              winnerId: selectedMatch.participantAId!,
                              winnerName: selectedMatch.participantAName ?? "Peserta A",
                            })
                          }
                        >
                          WO: {selectedMatch.participantAName?.split(" ")[0]}
                        </Button>
                      )}
                      {selectedMatch.participantBId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            setConfirmWo({
                              match: selectedMatch,
                              winnerId: selectedMatch.participantBId!,
                              winnerName: selectedMatch.participantBName ?? "Peserta B",
                            })
                          }
                        >
                          WO: {selectedMatch.participantBName?.split(" ")[0]}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => setSelectedMatch(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isPending}
                  onClick={handleSaveScore}
                >
                  <Check className="h-4 w-4" />
                  <span>{isPending ? "Menyimpan..." : "Simpan Skor"}</span>
                </Button>
              </div>
            </>
          )}
        </AnimatedOverlay>

        {/* Dialog Konfirmasi Walkover (WO) */}
        <AnimatedOverlay
          open={Boolean(confirmWo)}
          onClose={() => !isPending && setConfirmWo(null)}
          ariaLabel="Konfirmasi Walkover"
          variant="dialog"
          panelClassName="w-full max-w-md flex flex-col bg-[#12141A] border border-[#262A36]"
        >
          {confirmWo && (
            <>
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Konfirmasi Walkover (WO)
                  </h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={() => setConfirmWo(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="p-5 sm:p-6 text-sm text-[#D1D5DB] leading-relaxed">
                Tetapkan <strong className="text-[#F5B800]">{confirmWo.winnerName}</strong> sebagai
                pemenang <strong className="text-[#F3F4F6]">Walkover (WO)</strong> pada Babak{" "}
                {confirmWo.match.roundNumber} - Match #{confirmWo.match.matchNumber}?
              </div>
              <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => setConfirmWo(null)}
                >
                  Batal
                </Button>
                <Button type="button" variant="primary" disabled={isPending} onClick={executeWo}>
                  {isPending ? "Menyimpan..." : "Ya, Tetapkan WO"}
                </Button>
              </div>
            </>
          )}
        </AnimatedOverlay>
      </div>
    );
  }

  /* ── MODE 1: KATALOG CARD TURNAMEN (Berlangsung & Selesai + Actionbar Standar PadDock) ── */
  const hasActiveFilter = statusFilter !== "ALL" || query.trim().length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Meja Skor Turnamen
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-lg">
            Buka bagan bracket, panggil pemain, catat skor atau WO, dan cek hasil turnamen selesai.
          </p>
        </div>

        <div className="h-9 px-3.5 border border-[#7C3AED]/70 bg-[#1E1630] inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#DDD6FE] shrink-0 w-fit whitespace-nowrap">
          <span className="font-mono tabular-nums">{counts.ongoing}</span>
          <span>Turnamen Berlangsung</span>
        </div>
      </div>

      {/* Actionbar Toolbar Card (Searchbar + Filter Tab Standar PadDock) */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 md:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari turnamen atau game..."
            aria-label="Cari turnamen atau game"
            className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              aria-label="Hapus pencarian"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:flex gap-1.5 w-full md:w-auto"
          role="group"
          aria-label="Filter status turnamen"
        >
          {(
            [
              { id: "ALL", label: `Semua (${counts.all})` },
              { id: "ONGOING", label: `Berlangsung (${counts.ongoing})` },
              { id: "COMPLETED", label: `Selesai (${counts.completed})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`${
                  tab.id === "ALL" ? "col-span-2 sm:col-span-1" : ""
                } h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                    : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredTournaments.length === 0 ? (
        <div className="border border-[#262A36] bg-[#12141A] px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Trophy className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {hasActiveFilter ? "Turnamen Tidak Ditemukan" : "Belum Ada Turnamen"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {hasActiveFilter
                ? "Tidak ada turnamen yang cocok dengan filter atau kata kunci pencarian."
                : "Turnamen yang sedang berlangsung atau baru selesai akan tampil otomatis di sini."}
            </p>
          </div>
          {hasActiveFilter && (
            <div className="pt-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("ALL");
                  setPage(1);
                }}
              >
                Reset Filter
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {paginatedTournaments.map((t) => {
            const isOngoing = t.status === "ONGOING";
            const readyCount = t.matches.filter((m) => m.status === "READY").length;
            const doneCount = t.matches.filter((m) => m.status === "COMPLETED").length;

            return (
              <article
                key={t.id}
                className="bg-[#12141A] border border-[#262A36] hover:border-[#3A4052] transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/9] bg-[#090A0D] overflow-hidden">
                    {t.gameCoverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.gameCoverUrl}
                        alt={t.gameTitle}
                        className="h-full w-full object-cover opacity-85"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Trophy className="h-10 w-10 text-[#262A36]" aria-hidden="true" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      {isOngoing ? (
                        <span className="bg-[#F3F4F6] text-[#090A0D] px-2.5 py-1 font-display text-xs font-bold uppercase tracking-[0.06em]">
                          Berlangsung
                        </span>
                      ) : (
                        <span className="bg-[#0F2418] text-[#38B764] border border-[#38B764]/50 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-[0.06em]">
                          Selesai
                        </span>
                      )}
                      {isOngoing && readyCount > 0 && (
                        <span className="bg-[#F5B800] text-[#090A0D] px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                          {readyCount} Match Siap
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#DDD6FE]">
                      {t.gameTitle}
                    </p>
                    <h2 className="font-display text-lg font-bold uppercase tracking-[0.02em] text-[#F3F4F6] line-clamp-2">
                      {t.title.replace(/\s*—\s*/g, " - ")}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF] pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                        <span className="font-mono text-[#D1D5DB] tabular-nums">
                          {t.participantCount}/{t.capacity}
                        </span>{" "}
                        Peserta
                      </span>
                      {!isOngoing && t.championName ? (
                        <span className="inline-flex items-center gap-1.5 text-[#F5B800] font-semibold">
                          <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Juara 1: {t.championName}</span>
                        </span>
                      ) : (
                        <span>
                          Progres:{" "}
                          <strong className="font-mono text-[#F3F4F6] tabular-nums">
                            {doneCount}/{t.matches.length}
                          </strong>{" "}
                          match
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#1F232E]">
                  <Button
                    type="button"
                    variant={isOngoing ? "primary" : "secondary"}
                    size="default"
                    className="w-full justify-between whitespace-nowrap"
                    onClick={() => setActiveTournamentId(t.id)}
                  >
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      <GitBranch className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isOngoing ? "Buka Meja Bracket" : "Lihat Hasil Bracket"}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PaginationBar
        variant="card"
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        summary={
          <span>
            Menampilkan{" "}
            <strong className="font-mono text-[#F3F4F6] tabular-nums">
              {paginatedTournaments.length}
            </strong>{" "}
            dari{" "}
            <strong className="font-mono text-[#F3F4F6] tabular-nums">
              {filteredTournaments.length}
            </strong>{" "}
            turnamen
          </span>
        }
      />
    </div>
  );
}
