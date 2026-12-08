"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  GitBranch,
  List,
  Minus,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Trophy,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { PaddockDatePicker } from "@/components/booking/paddock-date-picker";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import {
  type BracketMatchNode,
  TournamentBracketBoard,
} from "@/components/tournaments/tournament-bracket-board";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import {
  adminRemoveTournamentParticipantAction,
  adminResetCancelCooldownAction,
  cancelTournamentAction,
  createTournamentAction,
  generateBracketAction,
  publishTournamentAction,
  recordMatchScoreAction,
  setMatchCallTimerAction,
} from "@/server/actions/tournament.actions";

interface AdminParticipantRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: string;
  paymentMethod: string;
}

interface AdminTournamentRow {
  id: string;
  title: string;
  gameTitle: string;
  gameCoverUrl: string | null;
  prizeInfo: string | null;
  status: string;
  startAtLabel: string;
  deadlineLabel: string;
  capacity: number;
  confirmedCount: number;
  entryFee: number;
  entryFeeMinutes: number | null;
  blockedUnits: string[];
  championName: string | null;
  participants: AdminParticipantRow[];
  matches: BracketMatchNode[];
}

type StatusFilter = "ALL" | "DRAFT" | "OPEN_REGISTRATION" | "ONGOING" | "COMPLETED" | "CANCELLED";
type DetailTab = "bracket" | "matches" | "participants";

const PAGE_SIZE = 6;

const START_TIME_OPTIONS = [
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
  "22:00",
] as const;

const DEFAULT_RULES_ITEMS = [
  "Format Single Elimination (sistem gugur).",
  "Durasi 10 menit per pertandingan.",
  "Peserta wajib hadir minimal 15 menit sebelum jadwal mulai.",
  "Keputusan wasit dan operator PadDock bersifat mutlak.",
];

const STATUS_BADGE_MAP: Record<
  string,
  {
    label: string;
    variant: "available" | "warning" | "tournament-subtle" | "neutral" | "critical";
    overlayClass: string;
  }
> = {
  DRAFT: {
    label: "DRAFT",
    variant: "neutral",
    overlayClass: "bg-[#191C24] text-[#D1D5DB] border border-[#3A4052]",
  },
  OPEN_REGISTRATION: {
    label: "BUKA DAFTAR",
    variant: "tournament-subtle",
    overlayClass: "bg-[#221933] text-[#DDD6FE] border border-[#8B5CF6]/60",
  },
  ONGOING: {
    label: "BERLANGSUNG",
    variant: "warning",
    overlayClass: "bg-[#F3F4F6] text-[#090A0D]",
  },
  COMPLETED: {
    label: "SELESAI",
    variant: "available",
    overlayClass: "bg-[#0F2418] text-[#38B764] border border-[#38B764]/50",
  },
  CANCELLED: {
    label: "DIBATALKAN",
    variant: "critical",
    overlayClass: "bg-[#241216] text-[#F87171] border border-[#F43F5E]/50",
  },
};

function todayWibIso(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

interface AdminTournamentsClientProps {
  tournaments: AdminTournamentRow[];
  games: Array<{ id: string; title: string }>;
  units: Array<{ id: string; code: string; name: string; consoleType: string }>;
}

export function AdminTournamentsClient({
  tournaments,
  games,
  units,
}: AdminTournamentsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Mode 1 (List) vs Mode 2 (Detail Workspace)
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("bracket");

  // List filter, search & pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);

  // Dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [gameDropdownOpen, setGameDropdownOpen] = useState(false);
  const [timeDropdownOpen, setTimeDropdownOpen] = useState(false);
  const [publishTournamentId, setPublishTournamentId] = useState<string | null>(null);
  const [publishSelectedUnitIds, setPublishSelectedUnitIds] = useState<string[]>([]);
  const [generateConfirmId, setGenerateConfirmId] = useState<string | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [removeParticipantConfirm, setRemoveParticipantConfirm] = useState<{
    tournamentId: string;
    registrationId: string;
    userName: string;
  } | null>(null);

  // Match score modal & WO modal (identik 1:1 dengan Operator Meja Skor Turnamen)
  const [selectedMatch, setSelectedMatch] = useState<BracketMatchNode | null>(null);
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [confirmWo, setConfirmWo] = useState<{
    match: BracketMatchNode;
    winnerId: string;
    winnerName: string;
  } | null>(null);

  // Create form state (custom PaddockDatePicker + Jam + Durasi)
  const defaultStartDate = useMemo(() => addDaysIso(todayWibIso(), 1), []);
  const [title, setTitle] = useState("");
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [description, setDescription] = useState("Turnamen komunitas PadDock sistem gugur.");
  const [rulesList, setRulesList] = useState<string[]>([...DEFAULT_RULES_ITEMS]);
  const [prize1, setPrize1] = useState("Rp 250.000 + Voucher 3 Jam");
  const [prize2, setPrize2] = useState("Rp 100.000 + Voucher 1 Jam");
  const [prize3, setPrize3] = useState("");
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [startTime, setStartTime] = useState<string>("14:00");
  const [durationHours, setDurationHours] = useState<number>(4);
  const [useCustomDeadline, setUseCustomDeadline] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState(defaultStartDate);
  const [capacity, setCapacity] = useState<4 | 8 | 16>(8);
  const [entryFee, setEntryFee] = useState("0");
  const [entryFeeMinutes, setEntryFeeMinutes] = useState("");

  // Derived active records from fresh server props
  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId) ?? null,
    [tournaments, activeTournamentId],
  );
  const publishTournament = useMemo(
    () => tournaments.find((t) => t.id === publishTournamentId) ?? null,
    [tournaments, publishTournamentId],
  );
  const generateTournament = useMemo(
    () => tournaments.find((t) => t.id === generateConfirmId) ?? null,
    [tournaments, generateConfirmId],
  );
  const cancelTournamentTarget = useMemo(
    () => tournaments.find((t) => t.id === cancelConfirmId) ?? null,
    [tournaments, cancelConfirmId],
  );

  const counts = useMemo(() => {
    let draft = 0;
    let open = 0;
    let ongoing = 0;
    let completed = 0;
    let cancelled = 0;
    for (const t of tournaments) {
      if (t.status === "DRAFT") draft++;
      else if (t.status === "OPEN_REGISTRATION") open++;
      else if (t.status === "ONGOING") ongoing++;
      else if (t.status === "COMPLETED") completed++;
      else if (t.status === "CANCELLED") cancelled++;
    }
    return { all: tournaments.length, draft, open, ongoing, completed, cancelled };
  }, [tournaments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.gameTitle} ${t.blockedUnits.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tournaments, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );
  const hasActiveFilter = statusFilter !== "ALL" || search.trim().length > 0;

  function openTournamentDetail(t: AdminTournamentRow) {
    setActiveTournamentId(t.id);
    setDetailTab(t.matches.length > 0 ? "bracket" : "participants");
    setSelectedMatch(null);
    setConfirmWo(null);
  }

  function openMatchModal(match: BracketMatchNode) {
    setSelectedMatch(match);
    setScoreA(match.scoreA ?? 0);
    setScoreB(match.scoreB ?? 0);
    setConfirmWo(null);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const startDateObj = new Date(`${startDate}T${startTime}:00+07:00`);
      const endDateObj = new Date(startDateObj.getTime() + durationHours * 60 * 60 * 1000);
      const compiledPrize = [
        prize1.trim() ? `Juara 1: ${prize1.trim()}` : "",
        prize2.trim() ? `Juara 2: ${prize2.trim()}` : "",
        prize3.trim() ? `Juara 3: ${prize3.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" / ");

      const compiledRules = rulesList
        .map((r) => r.trim())
        .filter(Boolean)
        .join("\n");
      if (!compiledRules) {
        toast.error("Minimal 1 poin peraturan turnamen wajib diisi.");
        return;
      }

      const res = await createTournamentAction({
        title,
        gameId,
        description,
        rules: compiledRules,
        prizeInfo: compiledPrize || "Juara 1: Trophy + Saldo Bermain",
        startAt: startDateObj.toISOString(),
        endAt: endDateObj.toISOString(),
        registrationClosedAt:
          useCustomDeadline && deadlineDate
            ? (() => {
                const endOfDay = new Date(`${deadlineDate}T23:59:59+07:00`);
                return (endOfDay > startDateObj ? startDateObj : endOfDay).toISOString();
              })()
            : null,
        capacity,
        entryFee: Number(entryFee || "0"),
        entryFeeMinutes: entryFeeMinutes ? Number(entryFeeMinutes) : null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen DRAFT berhasil dibuat.");
      setTitle("");
      setCreateOpen(false);
      router.refresh();
    });
  }

  function handlePublish() {
    if (!publishTournament) return;
    if (publishSelectedUnitIds.length === 0) {
      toast.error("Pilih minimal 1 unit konsol untuk dikunci.");
      return;
    }
    startTransition(async () => {
      const res = await publishTournamentAction({
        tournamentId: publishTournament.id,
        unitIds: publishSelectedUnitIds,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen dipublikasikan & unit berhasil dikunci.");
      setPublishTournamentId(null);
      setPublishSelectedUnitIds([]);
      router.refresh();
    });
  }

  function handleGenerateBracket() {
    if (!generateTournament) return;
    startTransition(async () => {
      const res = await generateBracketAction({ tournamentId: generateTournament.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Bracket ${res.data.bracketSize} slot dibuat! Turnamen dimulai.`);
      setGenerateConfirmId(null);
      setDetailTab("bracket");
      router.refresh();
    });
  }

  function handleCancel() {
    if (!cancelTournamentTarget) return;
    startTransition(async () => {
      const res = await cancelTournamentAction({
        tournamentId: cancelTournamentTarget.id,
        reason: cancelReason.trim() || "Dibatalkan admin",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Turnamen dibatalkan & blokir unit dilepas.");
      setCancelConfirmId(null);
      setCancelReason("");
      router.refresh();
    });
  }

  function handleRemoveParticipant() {
    if (!removeParticipantConfirm) return;
    const { tournamentId, registrationId } = removeParticipantConfirm;
    startTransition(async () => {
      const res = await adminRemoveTournamentParticipantAction({ tournamentId, registrationId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Peserta dikeluarkan dari turnamen.");
      setRemoveParticipantConfirm(null);
      router.refresh();
    });
  }

  function handleResetCooldown(tournamentId: string, userId: string) {
    startTransition(async () => {
      const res = await adminResetCancelCooldownAction({ tournamentId, userId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Batas pembatalan & cooldown peserta berhasil direset.");
      router.refresh();
    });
  }

  function handleSaveScore() {
    if (!selectedMatch) return;
    if (scoreA === scoreB) {
      toast.error("Skor tidak boleh seri pada sistem gugur.");
      return;
    }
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
        res.data.isFinal
          ? "Final selesai! Juara 1 turnamen resmi ditetapkan."
          : "Skor match disimpan & pemenang otomatis maju ke babak berikutnya.",
      );
      setSelectedMatch(null);
      router.refresh();
    });
  }

  function executeWo() {
    if (!confirmWo) return;
    const { match, winnerId, winnerName } = confirmWo;
    startTransition(async () => {
      const res = await recordMatchScoreAction({
        matchId: match.id,
        scoreA: winnerId === match.participantAId ? 1 : 0,
        scoreB: winnerId === match.participantBId ? 1 : 0,
        walkoverWinnerId: winnerId,
        winReason: "WALKOVER",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Walkover (WO) ditetapkan untuk ${winnerName}.`);
      setConfirmWo(null);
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
          : `Panggilan match +${prepMinutes} menit dikirim ke peserta.`,
      );
      router.refresh();
    });
  }

  /* ── RENDER MODALS BERSAMA (Dipakai di Mode List maupun Mode Detail) ── */
  const sharedModals = (
    <>
      {/* MODAL 1: Buat Turnamen Baru (Custom PaddockDatePicker + 3 Section Jelas) */}
      <AnimatedOverlay
        open={createOpen}
        onClose={() => !isPending && setCreateOpen(false)}
        ariaLabel="Buat Turnamen Baru"
        variant="responsive"
        panelClassName="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E] shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Buat Turnamen Baru (Draft)
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCreateOpen(false)}
            aria-label="Tutup modal buat turnamen"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
            {/* SECTION 1: Info Dasar */}
            <div className="space-y-4">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                1. Informasi Dasar
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="t-title" className="mb-0">
                    Judul Turnamen
                  </Label>
                  <Input
                    id="t-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="PadDock Weekend Cup - EA FC 27"
                  />
                </div>

                <div className="flex flex-col gap-2 relative">
                  <Label className="mb-0">Game</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setGameDropdownOpen((prev) => !prev);
                      setTimeDropdownOpen(false);
                    }}
                    className="h-10 w-full flex items-center justify-between gap-2 border border-[#262A36] bg-[#0E1015] px-3 text-sm text-[#F3F4F6] hover:border-[#3A4052] focus-visible:outline-none focus-visible:border-[#F5B800] cursor-pointer"
                  >
                    <span className="truncate">
                      {games.find((g) => g.id === gameId)?.title ?? "Pilih game"}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#9CA3AF] shrink-0 transition-transform ${
                        gameDropdownOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {gameDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-[204px] overflow-y-auto border border-[#3A4052] bg-[#12141A] divide-y divide-[#1F232E]">
                      {games.map((g) => {
                        const active = g.id === gameId;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setGameId(g.id);
                              setGameDropdownOpen(false);
                            }}
                            className={`h-10 w-full px-3 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active
                                ? "bg-[#191C24] text-[#F5B800] font-semibold"
                                : "text-[#D1D5DB] hover:bg-[#191C24]"
                            }`}
                          >
                            <span className="truncate">{g.title}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="t-desc" className="mb-0">
                    Deskripsi Singkat
                  </Label>
                  <Input
                    id="t-desc"
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: Jadwal & Kapasitas (Custom PaddockDatePicker) */}
            <div className="border-t border-[#1F232E] pt-5 space-y-4">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                2. Jadwal &amp; Kapasitas Bracket
              </p>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Tanggal Mulai</Label>
                  <PaddockDatePicker
                    variant="compact"
                    value={startDate}
                    min={todayWibIso()}
                    onChange={(nextIso) => {
                      setStartDate(nextIso);
                      if (deadlineDate > nextIso) setDeadlineDate(nextIso);
                    }}
                  />
                </div>

                <div className="flex flex-col gap-2 relative">
                  <Label className="mb-0">Jam Mulai (WIB)</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setTimeDropdownOpen((prev) => !prev);
                      setGameDropdownOpen(false);
                    }}
                    className="h-10 w-full flex items-center justify-between gap-2 border border-[#262A36] bg-[#0E1015] px-3 font-mono text-sm font-semibold text-[#F3F4F6] hover:border-[#3A4052] focus-visible:outline-none focus-visible:border-[#F5B800] cursor-pointer"
                  >
                    <span>{startTime} WIB</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#9CA3AF] shrink-0 transition-transform ${
                        timeDropdownOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {timeDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-[204px] overflow-y-auto border border-[#3A4052] bg-[#12141A] divide-y divide-[#1F232E]">
                      {START_TIME_OPTIONS.map((tOpt) => {
                        const active = tOpt === startTime;
                        return (
                          <button
                            key={tOpt}
                            type="button"
                            onClick={() => {
                              setStartTime(tOpt);
                              setTimeDropdownOpen(false);
                            }}
                            className={`h-10 w-full px-3 text-left font-mono text-xs flex items-center justify-between cursor-pointer transition-colors ${
                              active
                                ? "bg-[#191C24] text-[#F5B800] font-bold"
                                : "text-[#D1D5DB] hover:bg-[#191C24]"
                            }`}
                          >
                            <span>{tOpt} WIB</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Estimasi Durasi</Label>
                  <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={durationHours <= 1}
                      onClick={() => setDurationHours((v) => Math.max(1, v - 1))}
                      aria-label="Kurangi durasi turnamen"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums select-none">
                      {durationHours} Jam
                    </span>
                    <button
                      type="button"
                      disabled={durationHours >= 12}
                      onClick={() => setDurationHours((v) => Math.min(12, v + 1))}
                      aria-label="Tambah durasi turnamen"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 items-start">
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Kapasitas Bracket</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([4, 8, 16] as const).map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setCapacity(cap)}
                        className={`h-10 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                          capacity === cap
                            ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                            : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {cap} Slot
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="mb-0">Batas Tanggal Daftar</Label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useCustomDeadline}
                        onChange={(e) => setUseCustomDeadline(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#F5B800]"
                      />
                      <span>Atur khusus</span>
                    </label>
                  </div>
                  {useCustomDeadline ? (
                    <PaddockDatePicker
                      variant="compact"
                      value={deadlineDate}
                      min={todayWibIso()}
                      max={startDate}
                      onChange={setDeadlineDate}
                    />
                  ) : (
                    <div className="h-10 border border-[#262A36] bg-[#0E1015] px-3 flex items-center text-xs text-[#9CA3AF]">
                      Otomatis tutup saat turnamen mulai
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* SECTION 3: Biaya, Hadiah & Peraturan */}
            <div className="border-t border-[#1F232E] pt-5 space-y-4">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                3. Biaya, Hadiah &amp; Peraturan
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="t-fee" className="mb-0">
                    Biaya Daftar (0 = Gratis)
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#9CA3AF]">
                      Rp
                    </span>
                    <Input
                      id="t-fee"
                      type="text"
                      inputMode="numeric"
                      value={
                        Number(entryFee || "0") > 0 ? Number(entryFee).toLocaleString("id-ID") : ""
                      }
                      placeholder="0 (Gratis)"
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "");
                        setEntryFee(digits || "0");
                      }}
                      className="h-10 pl-11 font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Opsi Bayar Saldo Paket Jam</Label>
                  <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const curr = Number(entryFeeMinutes || "0");
                        const next = Math.max(0, curr - 30);
                        setEntryFeeMinutes(next === 0 ? "" : String(next));
                      }}
                      disabled={Number(entryFeeMinutes || "0") <= 0}
                      aria-label="Kurangi menit saldo"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums select-none">
                      {Number(entryFeeMinutes || "0") > 0 ? `${entryFeeMinutes} mnt` : "Nonaktif"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const curr = Number(entryFeeMinutes || "0");
                        const next = Math.min(600, curr + 30);
                        setEntryFeeMinutes(String(next));
                      }}
                      disabled={Number(entryFeeMinutes || "0") >= 600}
                      aria-label="Tambah menit saldo"
                      className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Hadiah Pemenang — Baris penuh agar teks panjang tidak terpotong */}
              <div className="flex flex-col gap-2">
                <Label className="mb-0">Hadiah Pemenang</Label>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-[136px_1fr] items-center gap-1.5 sm:gap-3">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.05em] text-[#F5B800]">
                      Juara 1 (Utama)
                    </span>
                    <Input
                      id="t-prize-1"
                      required
                      placeholder="Rp 250.000 + Voucher 3 Jam"
                      value={prize1}
                      onChange={(e) => setPrize1(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[136px_1fr] items-center gap-1.5 sm:gap-3">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.05em] text-[#D1D5DB]">
                      Juara 2 (Opsional)
                    </span>
                    <Input
                      id="t-prize-2"
                      placeholder="Kosongkan jika hanya 1 juara"
                      value={prize2}
                      onChange={(e) => setPrize2(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[136px_1fr] items-center gap-1.5 sm:gap-3">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.05em] text-[#9CA3AF]">
                      Juara 3 (Opsional)
                    </span>
                    <Input
                      id="t-prize-3"
                      placeholder="Kosongkan jika tidak ada"
                      value={prize3}
                      onChange={(e) => setPrize3(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Peraturan Turnamen — Dynamic Rule List Builder (Sinkron 1:1 dengan Detail Publik) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="mb-0">Peraturan Turnamen</Label>
                  <button
                    type="button"
                    onClick={() => setRulesList([...DEFAULT_RULES_ITEMS])}
                    className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors cursor-pointer"
                  >
                    Template Standar
                  </button>
                </div>
                <div className="space-y-2">
                  {rulesList.map((ruleText, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                      <Input
                        value={ruleText}
                        onChange={(e) => {
                          const next = [...rulesList];
                          next[idx] = e.target.value;
                          setRulesList(next);
                        }}
                        placeholder={`Poin peraturan #${idx + 1}...`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={rulesList.length <= 1}
                        onClick={() => setRulesList((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Hapus poin peraturan ${idx + 1}`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRulesList((prev) => [...prev, ""])}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tambah Poin Peraturan</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="default"
              className="w-full sm:w-auto"
              onClick={() => setCreateOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="default"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Turnamen (Draft)"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* MODAL 2: Input / Ubah Skor & Walkover (Identik 1:1 dengan Operator Meja Skor Turnamen) */}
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
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 text-xs">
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
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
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
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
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
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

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
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{isPending ? "Menyimpan..." : "Simpan Skor"}</span>
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* MODAL 3: Konfirmasi Walkover (WO) */}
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
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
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

      {/* MODAL 4: Publikasikan & Kunci Unit */}
      <AnimatedOverlay
        open={Boolean(publishTournament)}
        onClose={() => !isPending && setPublishTournamentId(null)}
        ariaLabel="Publikasikan Turnamen & Pilih Unit"
        variant="responsive"
        panelClassName="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {publishTournament && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E] shrink-0">
              <div className="flex items-center gap-2">
                <Rocket className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Publikasikan &amp; Kunci Unit
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setPublishTournamentId(null)}
                aria-label="Tutup modal publikasi"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Pilih unit konsol yang akan dikunci selama jadwal{" "}
                <strong className="text-[#F3F4F6]">{publishTournament.title}</strong> (
                {publishTournament.startAtLabel}):
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {units.map((u) => {
                  const active = publishSelectedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setPublishSelectedUnitIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                        )
                      }
                      className={`border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                          : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                      }`}
                    >
                      <p className="font-mono text-xs font-bold">{u.code}</p>
                      <p className="text-xs truncate opacity-80">{u.consoleType}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => setPublishTournamentId(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                className="w-full sm:w-auto"
                disabled={isPending || publishSelectedUnitIds.length === 0}
                onClick={handlePublish}
              >
                Publikasikan ({publishSelectedUnitIds.length} Unit)
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* MODAL 5: Konfirmasi Generate Bracket */}
      <AnimatedOverlay
        open={Boolean(generateTournament)}
        onClose={() => !isPending && setGenerateConfirmId(null)}
        ariaLabel="Konfirmasi Generate Bracket"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {generateTournament && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
              <div className="flex items-center gap-2">
                <Play className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Generate Bracket &amp; Mulai
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setGenerateConfirmId(null)}
                aria-label="Tutup konfirmasi"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-3 text-xs text-[#D1D5DB] leading-relaxed">
              <p>
                Turnamen <strong className="text-[#F3F4F6]">{generateTournament.title}</strong> akan
                ditutup pendaftarannya dan langsung masuk status{" "}
                <strong className="text-[#F5B800]">BERLANGSUNG</strong>.
              </p>
              <div className="bg-[#0E1015] px-4 py-3 font-mono flex items-center justify-between">
                <span className="text-[#9CA3AF]">Peserta Terkonfirmasi</span>
                <strong className="text-[#F3F4F6] tabular-nums">
                  {generateTournament.confirmedCount}/{generateTournament.capacity}
                </strong>
              </div>
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setGenerateConfirmId(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="tournament"
                disabled={isPending}
                onClick={handleGenerateBracket}
              >
                Ya, Generate Bracket
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* MODAL 6: Konfirmasi Batalkan Turnamen */}
      <AnimatedOverlay
        open={Boolean(cancelTournamentTarget)}
        onClose={() => !isPending && setCancelConfirmId(null)}
        ariaLabel="Konfirmasi Batalkan Turnamen"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {cancelTournamentTarget && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Batalkan Turnamen
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setCancelConfirmId(null)}
                aria-label="Tutup konfirmasi batal"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Semua blokir unit untuk{" "}
                <strong className="text-[#F3F4F6]">{cancelTournamentTarget.title}</strong> akan
                dilepas, dan pendaftaran peserta berbayar akan ditandai refund.
              </p>
              <div className="flex flex-col gap-2">
                <Label htmlFor="cancel-reason" className="mb-0">
                  Alasan Pembatalan (Opsional)
                </Label>
                <Input
                  id="cancel-reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Misal: Peserta kurang dari kuota minimum"
                />
              </div>
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex items-center justify-end gap-2.5">
              <Button type="button" variant="secondary" onClick={() => setCancelConfirmId(null)}>
                Kembali
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={handleCancel}
              >
                Ya, Batalkan Turnamen
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* MODAL 7: Konfirmasi Keluarkan Peserta */}
      <AnimatedOverlay
        open={Boolean(removeParticipantConfirm)}
        onClose={() => !isPending && setRemoveParticipantConfirm(null)}
        ariaLabel="Konfirmasi Keluarkan Peserta"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {removeParticipantConfirm && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
              <div className="flex items-center gap-2">
                <UserMinus className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Keluarkan Peserta
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRemoveParticipantConfirm(null)}
                aria-label="Tutup konfirmasi"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              Yakin ingin mengeluarkan{" "}
              <strong className="text-[#F3F4F6]">{removeParticipantConfirm.userName}</strong> dari
              turnamen ini? Jika membayar dengan saldo, saldo akan dikembalikan otomatis.
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRemoveParticipantConfirm(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={handleRemoveParticipant}
              >
                Ya, Keluarkan
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </>
  );

  /* ════════════════════════════════════════════════════════════════════════
     MODE 2: DETAIL & MANAJEMEN TURNAMEN WORKSPACE (Konsisten 1:1 Operator)
  ════════════════════════════════════════════════════════════════════════ */
  if (activeTournament) {
    const badge = STATUS_BADGE_MAP[activeTournament.status] ?? {
      label: formatEnumLabel(activeTournament.status),
      variant: "neutral" as const,
      overlayClass: "bg-[#191C24] text-[#D1D5DB]",
    };
    const playable = activeTournament.matches.filter(
      (m) => m.status === "READY" || m.status === "COMPLETED",
    );
    const readyMatches = playable.filter((m) => m.status === "READY");
    const doneCount = playable.filter((m) => m.status === "COMPLETED").length;
    const hasBracket = activeTournament.matches.length > 0;
    const maxRound = hasBracket
      ? Math.max(...activeTournament.matches.map((m) => m.roundNumber))
      : 1;
    const getRoundLabel = (round: number) =>
      round === maxRound
        ? "FINAL"
        : round === maxRound - 1
          ? "SEMIFINAL"
          : `BABAK ${round}`;
    const prizeTiers = (activeTournament.prizeInfo ?? "")
      .split(/\s*\/\s*|\s*·\s*|\n|\s*\|\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry, idx) => {
        const match = entry.match(/^(Juara\s*\d+)\s*:\s*(.+)$/i);
        return {
          rank: match ? match[1].toUpperCase() : `JUARA ${idx + 1}`,
          reward: match ? match[2].trim() : entry,
        };
      });

    return (
      <div className="space-y-5">
        {/* Top Bar: Breadcrumb + Mode Switcher Standar PadDock */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              onClick={() => setActiveTournamentId(null)}
              className="inline-flex items-center gap-1.5 font-display font-bold uppercase tracking-[0.06em] text-[#9CA3AF] hover:text-[#F5B800] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Turnamen</span>
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
            <span className="font-display font-bold uppercase tracking-[0.04em] text-[#F5B800] truncate">
              {activeTournament.title.replace(/\s*—\s*/g, " - ")}
            </span>
          </nav>

          <div
            className="grid grid-cols-3 sm:inline-flex gap-1.5 w-full sm:w-auto shrink-0"
            role="tablist"
            aria-label="Tampilan detail turnamen"
          >
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "bracket"}
              onClick={() => {
                setDetailTab("bracket");
                requestAnimationFrame(() =>
                  document
                    .getElementById("admin-tournament-tab-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap ${
                detailTab === "bracket"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Bracket</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "matches"}
              onClick={() => {
                setDetailTab("matches");
                requestAnimationFrame(() =>
                  document
                    .getElementById("admin-tournament-tab-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap ${
                detailTab === "matches"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Match</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "participants"}
              onClick={() => {
                setDetailTab("participants");
                requestAnimationFrame(() =>
                  document
                    .getElementById("admin-tournament-tab-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors whitespace-nowrap ${
                detailTab === "participants"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Peserta ({activeTournament.participants.length})</span>
            </button>
          </div>
        </div>

        {/* Summary, Podium Hadiah & Action Header Card */}
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="p-4 sm:p-5 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-14 w-24 shrink-0 bg-[#090A0D] border border-[#262A36] overflow-hidden flex items-center justify-center">
                {activeTournament.gameCoverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeTournament.gameCoverUrl}
                    alt={activeTournament.gameTitle}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Trophy className="h-5 w-5 text-[#3A4052]" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#A78BFA] truncate">
                    {activeTournament.gameTitle}
                  </span>
                </div>
                <h1 className="font-display text-lg sm:text-2xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6] leading-tight truncate">
                  {activeTournament.title.replace(/\s*—\s*/g, " - ")}
                </h1>
              </div>
            </div>

            <Link
              href={`/tournaments/${activeTournament.id}`}
              className="h-9 px-3 border border-[#262A36] bg-[#0E1015] hover:border-[#3A4052] hover:bg-[#191C24] inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.05em] text-[#D1D5DB] hover:text-[#F5B800] transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
            >
              <span>Halaman Publik</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          {(activeTournament.status === "DRAFT" ||
            activeTournament.status === "OPEN_REGISTRATION" ||
            activeTournament.status === "ONGOING") && (
            <div className="px-4 sm:px-5 py-3 border-b border-[#1F232E] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <span className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Aksi Turnamen
              </span>
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                {activeTournament.status === "DRAFT" && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      setPublishTournamentId(activeTournament.id);
                      setPublishSelectedUnitIds([]);
                    }}
                  >
                    <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Publikasikan &amp; Kunci Unit</span>
                  </Button>
                )}

                {activeTournament.status === "OPEN_REGISTRATION" && (
                  <Button
                    type="button"
                    variant="tournament"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={isPending}
                    onClick={() => setGenerateConfirmId(activeTournament.id)}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Generate Bracket</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full sm:w-auto"
                  disabled={isPending}
                  onClick={() => {
                    setCancelConfirmId(activeTournament.id);
                    setCancelReason("");
                  }}
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batalkan Turnamen</span>
                </Button>
              </div>
            </div>
          )}

          {/* 4-Column Flat Telemetry Strip */}
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 sm:divide-x divide-[#1F232E]">
            <div className="p-4 space-y-1">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Jadwal Mulai
              </p>
              <p className="font-mono text-xs sm:text-sm font-bold text-[#F3F4F6] tabular-nums">
                {activeTournament.startAtLabel}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Batas Daftar
              </p>
              <p className="font-mono text-xs sm:text-sm font-bold text-[#D1D5DB] tabular-nums">
                {activeTournament.deadlineLabel}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Slot &amp; Biaya
              </p>
              <p className="font-mono text-xs sm:text-sm font-bold text-[#F5B800] tabular-nums">
                {activeTournament.confirmedCount}/{activeTournament.capacity} Slot -{" "}
                {activeTournament.entryFee === 0
                  ? "GRATIS"
                  : formatRupiah(activeTournament.entryFee)}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                {activeTournament.championName ? "Juara 1" : "Unit Terkunci"}
              </p>
              <p className="font-mono text-xs sm:text-sm font-bold text-[#F3F4F6] truncate">
                {activeTournament.championName
                  ? activeTournament.championName
                  : activeTournament.blockedUnits.length > 0
                    ? activeTournament.blockedUnits.join(", ")
                    : "Belum dikunci"}
              </p>
            </div>
          </div>

          {/* Podium Hadiah Visual (Sinkron dengan Detail Turnamen Publik, 0 Nested Cards) */}
          {prizeTiers.length > 0 && (
            <div
              className={`border-t border-[#1F232E] grid grid-cols-1 ${
                prizeTiers.length >= 3
                  ? "sm:grid-cols-3"
                  : prizeTiers.length === 2
                    ? "sm:grid-cols-2"
                    : ""
              } divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]`}
            >
              {prizeTiers.map((tier, idx) => (
                <div key={`${tier.rank}-${idx}`} className="px-4 sm:px-5 py-3.5 flex items-center gap-3">
                  <Trophy
                    className={`h-4 w-4 shrink-0 ${
                      idx === 0
                        ? "text-[#F5B800]"
                        : idx === 1
                          ? "text-[#D1D5DB]"
                          : "text-[#D97706]"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p
                      className={`font-display text-xs font-bold uppercase tracking-[0.06em] ${
                        idx === 0 ? "text-[#F5B800]" : "text-[#9CA3AF]"
                      }`}
                    >
                      {tier.rank}
                    </p>
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{tier.reward}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Match Siap Section (Identik 1:1 dengan Operator Meja Skor Turnamen) */}
        {activeTournament.status === "ONGOING" && readyMatches.length > 0 && (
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

        {/* Anchor scroll untuk tab konten */}
        <div id="admin-tournament-tab-panel" className="scroll-mt-4" />

        {/* TAB 1 & 2: Bagan Bracket / Daftar Match */}
        {(detailTab === "bracket" || detailTab === "matches") && (
          <section className="bg-[#12141A] border border-[#262A36]">
            <div className="px-5 py-4 border-b border-[#1F232E] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {detailTab === "bracket" ? "Bagan Bracket Turnamen" : "Daftar Pertandingan"}
              </h2>
              {hasBracket && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-[#9CA3AF]">
                    <strong className="font-mono text-[#F5B800] tabular-nums">
                      {readyMatches.length}
                    </strong>{" "}
                    siap
                  </span>
                  <span className="text-[#9CA3AF]">
                    <strong className="font-mono text-[#38B764] tabular-nums">{doneCount}</strong>{" "}
                    selesai
                  </span>
                </div>
              )}
            </div>

            {!hasBracket ? (
              <div className="px-6 py-12 text-center space-y-3">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <GitBranch className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Bracket Belum Dibuat
                  </h3>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    {activeTournament.status === "DRAFT"
                      ? "Publikasikan turnamen dan kunci unit arena terlebih dahulu agar peserta bisa mendaftar."
                      : activeTournament.status === "OPEN_REGISTRATION"
                        ? "Klik Generate Bracket untuk menutup pendaftaran dan memulai pertandingan."
                        : "Turnamen ini tidak memiliki data bracket."}
                  </p>
                </div>
                {activeTournament.status === "OPEN_REGISTRATION" && (
                  <Button
                    type="button"
                    variant="tournament"
                    size="sm"
                    disabled={isPending}
                    onClick={() => setGenerateConfirmId(activeTournament.id)}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Generate Bracket</span>
                  </Button>
                )}
              </div>
            ) : detailTab === "bracket" ? (
              <div className="bg-[#090A0D] p-5 sm:p-6 overflow-x-auto">
                <TournamentBracketBoard
                  matches={activeTournament.matches}
                  championName={activeTournament.championName}
                  onSelectMatch={
                    activeTournament.status === "ONGOING" ? openMatchModal : undefined
                  }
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
                      className="min-w-0 hover:bg-[#191C24] transition-colors px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                      {activeTournament.status === "ONGOING" && (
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
        )}

        {/* TAB 3: Peserta Turnamen (Desktop Table + Mobile List, 0 Nested Cards) */}
        {detailTab === "participants" && (
          <section className="bg-[#12141A] border border-[#262A36]">
            <div className="px-5 py-4 border-b border-[#1F232E] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Daftar Peserta ({activeTournament.participants.length})
              </h2>
              <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                Terkonfirmasi{" "}
                <strong className="text-[#F3F4F6]">
                  {activeTournament.confirmedCount}/{activeTournament.capacity}
                </strong>
              </span>
            </div>

            {activeTournament.participants.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <Users className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Belum Ada Peserta Terdaftar
                  </h3>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    Peserta yang mendaftar melalui situs publik akan muncul otomatis di sini.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="hidden xl:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="py-3 pl-5 pr-4">Peserta</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Metode</th>
                        <th className="py-3 pl-4 pr-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E]">
                      {activeTournament.participants.map((p) => (
                        <tr key={p.id} className="hover:bg-[#191C24] transition-colors">
                          <td className="py-3.5 pl-5 pr-4">
                            <p className="font-semibold text-[#F3F4F6]">{p.userName}</p>
                            <p className="font-mono text-xs text-[#9CA3AF]">{p.userEmail}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={
                                p.status === "CONFIRMED"
                                  ? "available"
                                  : p.status === "PENDING_PAYMENT"
                                    ? "warning"
                                    : "critical"
                              }
                            >
                              {formatEnumLabel(p.status)}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#D1D5DB]">
                            {formatEnumLabel(p.paymentMethod)}
                          </td>
                          <td className="py-3.5 pl-4 pr-5 text-right">
                            {p.status === "CANCELLED" ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleResetCooldown(activeTournament.id, p.userId)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reset Cooldown</span>
                              </Button>
                            ) : activeTournament.status === "OPEN_REGISTRATION" ? (
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={isPending}
                                onClick={() =>
                                  setRemoveParticipantConfirm({
                                    tournamentId: activeTournament.id,
                                    registrationId: p.id,
                                    userName: p.userName,
                                  })
                                }
                              >
                                <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Keluarkan</span>
                              </Button>
                            ) : (
                              <span className="font-mono text-xs text-[#6B7280]">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile List */}
                <div className="xl:hidden divide-y divide-[#1F232E]">
                  {activeTournament.participants.map((p) => (
                    <div key={p.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                            {p.userName}
                          </p>
                          <p className="font-mono text-xs text-[#9CA3AF] truncate">{p.userEmail}</p>
                        </div>
                        <Badge
                          variant={
                            p.status === "CONFIRMED"
                              ? "available"
                              : p.status === "PENDING_PAYMENT"
                                ? "warning"
                                : "critical"
                          }
                        >
                          {formatEnumLabel(p.status)}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[#9CA3AF]">
                          {formatEnumLabel(p.paymentMethod)}
                        </span>
                        {p.status === "CANCELLED" ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleResetCooldown(activeTournament.id, p.userId)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset Cooldown</span>
                          </Button>
                        ) : activeTournament.status === "OPEN_REGISTRATION" ? (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              setRemoveParticipantConfirm({
                                tournamentId: activeTournament.id,
                                registrationId: p.id,
                                userName: p.userName,
                              })
                            }
                          >
                            <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Keluarkan</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {sharedModals}
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════════════════════
     MODE 1: KATALOG LIST TURNAMEN (Konsisten dengan Operator & Situs Publik)
  ════════════════════════════════════════════════════════════════════════ */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Manajemen Turnamen
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pilih turnamen untuk mengelola peserta, kunci unit arena, dan input skor bracket live.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="default"
          onClick={() => setCreateOpen(true)}
          className="w-full sm:w-auto shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Buat Turnamen</span>
        </Button>
      </div>

      {/* Toolbar Card Pembungkus Searchbar + Filter Tab Standar PadDock */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="relative flex-1 xl:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul turnamen, game, atau unit..."
            aria-label="Cari judul turnamen, game, atau unit"
            className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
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
          className="grid grid-cols-2 sm:flex gap-1.5 w-full xl:w-auto"
          role="group"
          aria-label="Filter status turnamen"
        >
          {(
            [
              { key: "ALL", label: `Semua (${counts.all})` },
              { key: "ONGOING", label: `Live (${counts.ongoing})` },
              { key: "OPEN_REGISTRATION", label: `Buka (${counts.open})` },
              { key: "DRAFT", label: `Draft (${counts.draft})` },
              { key: "COMPLETED", label: `Selesai (${counts.completed})` },
              { key: "CANCELLED", label: `Batal (${counts.cancelled})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`sm:flex-1 xl:flex-none h-9 px-2.5 xl:px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer whitespace-nowrap ${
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

      {/* Katalog Card 3 Kolom Bersih (Identik dengan Operator Meja Skor & Situs Publik) */}
      {filtered.length === 0 ? (
        <div className="bg-[#12141A] border border-[#262A36] px-6 py-12 text-center space-y-3">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Trophy className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {tournaments.length === 0 ? "Belum Ada Turnamen" : "Turnamen Tidak Ditemukan"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {tournaments.length === 0
                ? "Klik tombol Buat Turnamen di kanan atas untuk membuat jadwal baru."
                : "Tidak ada turnamen yang cocok dengan filter atau kata kunci pencarian."}
            </p>
          </div>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
                setPage(1);
              }}
            >
              Reset Filter
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {paginated.map((t) => {
              const badge = STATUS_BADGE_MAP[t.status] ?? {
                label: formatEnumLabel(t.status),
                variant: "neutral" as const,
                overlayClass: "bg-[#191C24] text-[#D1D5DB]",
              };
              const readyCount = t.matches.filter((m) => m.status === "READY").length;

              return (
                <article
                  key={t.id}
                  className="bg-[#12141A] border border-[#262A36] hover:border-[#3A4052] transition-colors flex flex-col justify-between"
                >
                  <div>
                    {/* Cover Game (0 border-b agar bebas NESTED CARDS) */}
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
                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-1 font-display text-xs font-bold uppercase tracking-[0.06em] ${badge.overlayClass}`}
                        >
                          {badge.label}
                        </span>
                        {t.status === "ONGOING" && readyCount > 0 && (
                          <span className="bg-[#F5B800] text-[#090A0D] px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                            {readyCount} Match Siap
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Body Card Ringkas & Mudah Discan */}
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#DDD6FE] truncate">
                          {t.gameTitle}
                        </p>
                        <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums shrink-0">
                          {t.entryFee === 0 ? "GRATIS" : formatRupiah(t.entryFee)}
                        </span>
                      </div>

                      <h2 className="font-display text-lg font-bold uppercase tracking-[0.02em] text-[#F3F4F6] line-clamp-2">
                        {t.title.replace(/\s*—\s*/g, " - ")}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF] pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                          <span className="font-mono text-[#D1D5DB] tabular-nums">
                            {t.confirmedCount}/{t.capacity}
                          </span>{" "}
                          Peserta
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                          <span className="font-mono tabular-nums">{t.startAtLabel}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Full-width Hairline Footer dengan 1 CTA Utama */}
                  <div className="px-5 py-3.5 border-t border-[#1F232E]">
                    <Button
                      type="button"
                      variant={t.status === "ONGOING" ? "primary" : "secondary"}
                      size="default"
                      className="w-full justify-between"
                      onClick={() => openTournamentDetail(t)}
                    >
                      <span>
                        {t.status === "ONGOING" ? "Kelola Bracket Live" : "Kelola Turnamen"}
                      </span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationBar
            variant="card"
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={
              <>
                Menampilkan{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{paginated.length}</strong>{" "}
                dari{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{filtered.length}</strong>{" "}
                turnamen
              </>
            }
          />
        </div>
      )}

      {sharedModals}
    </div>
  );
}
