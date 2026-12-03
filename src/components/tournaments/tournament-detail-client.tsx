"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Check,
  Gamepad2,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { SandboxNotice } from "@/components/shared/sandbox-notice";
import { Button } from "@/components/ui/button";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  cancelMyTournamentRegistrationAction,
  registerTournamentAction,
} from "@/server/actions/tournament.actions";

interface BracketMatch {
  id: string;
  roundNumber: number;
  matchNumber: number;
  status: string;
  participantAName: string | null;
  participantBName: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  participantAId: string | null;
  participantBId: string | null;
  winReason: string | null;
}

interface ParticipantSlot {
  id: string;
  seed: number;
  name: string;
  status: string;
}

interface UnitSlot {
  id: string;
  code: string;
  consoleType: string;
}

interface TournamentDetailClientProps {
  tournamentId: string;
  tournamentTitle: string;
  status: string;
  entryFee: number;
  entryFeeMinutes: number | null;
  capacity: number;
  registeredCount: number;
  isLoggedIn: boolean;
  isCustomer: boolean;
  simulatorEnabled: boolean;
  myRegistration: {
    id: string;
    status: string;
    pendingPayment: {
      id: string;
      orderId: string;
      amount: number;
      expiresAtIso: string | null;
    } | null;
  } | null;
  participants: ParticipantSlot[];
  rules: string;
  units: UnitSlot[];
  initialMatches: BracketMatch[];
  championName: string | null;
  runnerUpName: string | null;
}

type ConfirmModalState =
  | { type: "REGISTER"; method: "FREE" | "MIDTRANS" | "BALANCE" }
  | { type: "CANCEL" }
  | null;

export function TournamentDetailClient({
  tournamentId,
  tournamentTitle,
  status,
  entryFee,
  entryFeeMinutes,
  capacity,
  registeredCount,
  isLoggedIn,
  isCustomer,
  simulatorEnabled,
  myRegistration,
  participants,
  rules,
  units,
  initialMatches,
  championName,
  runnerUpName,
}: TournamentDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [matches, setMatches] = useState(initialMatches);
  const [champion, setChampion] = useState(championName);
  const [runnerUp, setRunnerUp] = useState(runnerUpName);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [renderedModal, setRenderedModal] = useState<ConfirmModalState>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [freshPending, setFreshPending] = useState<{
    paymentId: string;
    orderId: string;
    amount: number;
    expiresAt: string;
  } | null>(null);

  // Smooth modal open/close animation
  useEffect(() => {
    if (confirmModal) {
      setRenderedModal(confirmModal);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setModalVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setModalVisible(false);
    const timer = window.setTimeout(() => setRenderedModal(null), 240);
    return () => window.clearTimeout(timer);
  }, [confirmModal]);

  // Lock body scroll for the full lifetime of the rendered modal (including exit animation)
  useEffect(() => {
    if (!renderedModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) setConfirmModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [renderedModal, isPending]);

  // Live polling bracket saat ONGOING
  useEffect(() => {
    if (status !== "ONGOING") return;
    const id = setInterval(async () => {
      const res = await fetch(`/api/tournaments/${tournamentId}/bracket`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        championName: string | null;
        runnerUpName: string | null;
        matches: BracketMatch[];
      };
      setMatches(json.matches);
      setChampion(json.championName);
      setRunnerUp(json.runnerUpName);
    }, 15_000);
    return () => clearInterval(id);
  }, [status, tournamentId]);

  function executeRegister(method: "FREE" | "MIDTRANS" | "BALANCE") {
    startTransition(async () => {
      const res = await registerTournamentAction({
        tournamentId,
        paymentMethod: method,
      });
      setConfirmModal(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.payment) {
        toast.success("Slot turnamen dikunci 15 menit. Selesaikan pembayaran.");
        setFreshPending(res.data.payment);
      } else {
        toast.success("Pendaftaran turnamen terkonfirmasi!");
        router.refresh();
      }
    });
  }

  function executeCancelReg() {
    startTransition(async () => {
      const res = await cancelMyTournamentRegistrationAction({ tournamentId });
      setConfirmModal(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Pendaftaran turnamen dibatalkan.");
      setFreshPending(null);
      router.refresh();
    });
  }

  const rounds = Array.from(new Set(matches.map((m) => m.roundNumber))).sort((a, b) => a - b);
  const totalRounds = rounds.length;

  function roundLabel(r: number) {
    if (r === totalRounds) return "FINAL";
    if (r === totalRounds - 1) return "SEMIFINAL";
    return `BABAK ${r}`;
  }

  const slots = Array.from({ length: capacity }, (_, i) => ({
    slotNumber: i + 1,
    participant: participants[i] ?? null,
  }));

  const ruleItems = rules
    .split(/\n|,\s+/)
    .map((line) => line.replace(/^(?:[-•*]\s+|\d+[.)]\s+)/, "").trim())
    .filter(Boolean);

  return (
    <div className="space-y-8">
      {/* Banner Juara */}
      {champion && (
        <div className="border border-[#F5B800]/60 bg-[#12141A] p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Trophy className="h-8 w-8 text-[#F5B800] shrink-0" />
            <div>
              <p className="font-mono text-xs font-bold uppercase text-[#F5B800]">
                Juara Turnamen
              </p>
              <p className="font-display text-2xl font-bold uppercase text-[#F3F4F6]">{champion}</p>
            </div>
          </div>
          {runnerUp && (
            <div className="sm:text-right">
              <p className="font-mono text-xs uppercase text-[#9CA3AF]">Runner-Up</p>
              <p className="font-display text-lg font-bold uppercase text-[#F3F4F6]">{runnerUp}</p>
            </div>
          )}
        </div>
      )}

      {/* 2-Kolom Esports Hub: Roster + Peraturan/Unit (Kiri) & Panel Pendaftaran (Kanan) */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-8">
          {/* Slot Peserta Terdaftar */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold uppercase text-[#F3F4F6] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#F5B800]" />
                <span>Daftar Slot Peserta</span>
              </h2>
              <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                {registeredCount} / {capacity} terisi
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {slots.map(({ slotNumber, participant }) => (
                <div
                  key={slotNumber}
                  className={
                    participant
                      ? "border border-[#262A36] bg-[#12141A] px-4 py-3 flex items-center justify-between gap-3"
                      : "border border-dashed border-[#1F232E] bg-[#0E1015] px-4 py-3 flex items-center justify-between gap-3"
                  }
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums w-6">
                      #{slotNumber}
                    </span>
                    <span
                      className={
                        participant
                          ? "text-sm font-semibold text-[#F3F4F6] truncate"
                          : "text-sm text-[#6B7280]"
                      }
                    >
                      {participant ? participant.name : "Slot tersedia"}
                    </span>
                  </div>
                  {participant && (
                    <span className="font-mono text-xs text-[#10B981] shrink-0">
                      {participant.status === "CONFIRMED" ? "Terkonfirmasi" : "Menunggu"}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Peraturan Turnamen (Single-Column Checklist Rapi Tanpa Lubang Kanan) */}
          <div className="border border-[#262A36] bg-[#12141A] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#1F232E] pb-3">
              <ShieldCheck className="h-4 w-4 text-[#F5B800]" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Peraturan Turnamen
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#D1D5DB]">
              {ruleItems.map((rule) => (
                <li key={rule} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B800]" />
                  <span className="leading-relaxed">{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Unit Arena Turnamen (Grid Adaptif Sesuai Jumlah Unit — Nol Space Kosong) */}
          <div className="border border-[#262A36] bg-[#12141A] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#1F232E] pb-3">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-[#F5B800]" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Unit Arena Turnamen
                </h2>
              </div>
              <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                {units.length} Unit
              </span>
            </div>
            {units.length === 0 ? (
              <p className="text-sm text-[#9CA3AF]">Belum ada unit khusus ditentukan.</p>
            ) : (
              <div
                className={cn(
                  "grid gap-2.5",
                  units.length === 1
                    ? "grid-cols-1"
                    : units.length === 2
                      ? "grid-cols-1 sm:grid-cols-2"
                      : units.length === 3
                        ? "grid-cols-1 sm:grid-cols-3"
                        : "grid-cols-2 md:grid-cols-4",
                )}
              >
                {units.map((u) => (
                  <Link
                    key={u.id}
                    href={`/floor-plan?unit=${encodeURIComponent(u.code)}`}
                    className="group border border-[#262A36] bg-[#090A0D] hover:border-[#F5B800] transition-colors px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors">
                        {u.code}
                      </p>
                      <p className="font-mono text-xs text-[#9CA3AF]">{u.consoleType}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[#9CA3AF] group-hover:text-[#F5B800] transition-colors shrink-0">
                      <span>Denah</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Kanan: Panel Pendaftaran Peserta Sticky */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-[#262A36] bg-[#12141A] p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
              Pendaftaran Peserta
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              {status === "OPEN_REGISTRATION"
                ? "Kunci slot sekarang sebelum kuota penuh."
                : status === "ONGOING"
                  ? "Turnamen sedang berlangsung di arena."
                  : "Turnamen ini telah selesai."}
            </p>
          </div>

          {status === "OPEN_REGISTRATION" ? (
            freshPending ? (
              <SandboxNotice
                paymentId={freshPending.paymentId}
                orderId={freshPending.orderId}
                amount={freshPending.amount}
                expiresAtIso={freshPending.expiresAt}
                simulatorEnabled={simulatorEnabled}
                onSettled={() => {
                  setFreshPending(null);
                  router.refresh();
                }}
              />
            ) : myRegistration?.status === "PENDING_PAYMENT" && myRegistration.pendingPayment ? (
              <SandboxNotice
                paymentId={myRegistration.pendingPayment.id}
                orderId={myRegistration.pendingPayment.orderId}
                amount={myRegistration.pendingPayment.amount}
                expiresAtIso={myRegistration.pendingPayment.expiresAtIso}
                simulatorEnabled={simulatorEnabled}
                onSettled={() => router.refresh()}
              />
            ) : myRegistration?.status === "CONFIRMED" ? (
              <div className="space-y-4">
                <div className="border border-[#10B981]/40 bg-[#090A0D] p-3.5 flex items-center gap-2.5 text-sm font-semibold text-[#10B981]">
                  <UserCheck className="h-4 w-4 shrink-0" />
                  <span>Terdaftar sebagai peserta resmi.</span>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setConfirmModal({ type: "CANCEL" })}
                  className="w-full h-11"
                >
                  <Ban className="mr-1.5 h-4 w-4" />
                  Batalkan Pendaftaran
                </Button>
              </div>
            ) : !isLoggedIn ? (
              <div className="space-y-3">
                <p className="text-sm text-[#9CA3AF]">
                  Login dengan akun Customer untuk mengamankan slot turnamen.
                </p>
                <Link
                  href={`/login?callbackUrl=/tournaments/${tournamentId}`}
                  className="h-11 w-full inline-flex items-center justify-center bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#FFD026] transition-colors"
                >
                  Login untuk Daftar
                </Link>
              </div>
            ) : !isCustomer ? (
              <p className="text-sm text-[#9CA3AF]">
                Pendaftaran peserta hanya tersedia untuk akun Customer.
              </p>
            ) : registeredCount >= capacity ? (
              <p className="font-mono text-sm font-bold uppercase text-[#F43F5E]">
                Kuota penuh ({registeredCount}/{capacity})
              </p>
            ) : (
              <div className="space-y-2.5">
                {entryFee === 0 ? (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={isPending}
                    onClick={() => setConfirmModal({ type: "REGISTER", method: "FREE" })}
                    className="h-12 w-full"
                  >
                    Daftar Gratis Sekarang
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={isPending}
                      onClick={() => setConfirmModal({ type: "REGISTER", method: "MIDTRANS" })}
                      className="h-12 w-full"
                    >
                      Daftar via Midtrans ({formatRupiah(entryFee)})
                    </Button>
                    {entryFeeMinutes && entryFeeMinutes > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => setConfirmModal({ type: "REGISTER", method: "BALANCE" })}
                        className="h-11 w-full"
                      >
                        Daftar via Saldo ({entryFeeMinutes} mnt)
                      </Button>
                    )}
                  </>
                )}
              </div>
            )
          ) : (
            <p className="font-mono text-xs text-[#9CA3AF] border-t border-[#1F232E] pt-4">
              Pendaftaran ditutup · Pantau hasil pertandingan pada bracket di bawah.
            </p>
          )}
        </aside>
      </div>

      {/* Bracket Tree */}
      {matches.length > 0 && (
        <div className="border-t border-[#1F232E] pt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold uppercase text-[#F3F4F6]">
              Bracket Single Elimination
            </h2>
            {status === "ONGOING" && (
              <span className="bg-[#F5B800] px-2.5 py-1 font-mono text-xs font-bold uppercase text-[#090A0D]">
                Live Update
              </span>
            )}
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-[640px] gap-6">
              {rounds.map((r) => {
                const roundMatches = matches.filter((m) => m.roundNumber === r);
                return (
                  <div key={r} className="flex-1 space-y-4">
                    <p className="border-b border-[#262A36] pb-2 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F5B800]">
                      {roundLabel(r)}
                    </p>
                    <div className="flex flex-col justify-around gap-4">
                      {roundMatches.map((m) => {
                        const aWon = Boolean(m.winnerId && m.winnerId === m.participantAId);
                        const bWon = Boolean(m.winnerId && m.winnerId === m.participantBId);
                        const statusLabel =
                          m.winReason === "WALKOVER"
                            ? "WO"
                            : m.status === "BYE"
                              ? "BYE"
                              : formatEnumLabel(m.status);
                        return (
                          <div
                            key={m.id}
                            className="border border-[#262A36] bg-[#12141A] text-sm"
                          >
                            <div className="flex items-center justify-between border-b border-[#1F232E] bg-[#0E1015] px-3 py-1.5 text-xs font-mono text-[#9CA3AF]">
                              <span>Match {m.matchNumber}</span>
                              <span>{statusLabel}</span>
                            </div>
                            <div
                              className={`flex items-center justify-between border-b border-[#1F232E] px-3 py-2.5 ${
                                aWon
                                  ? "bg-[#F5B800]/10 font-bold text-[#F5B800]"
                                  : "text-[#F3F4F6]"
                              }`}
                            >
                              <span className="truncate">{m.participantAName ?? "TBD / BYE"}</span>
                              <span className="font-mono tabular-nums">{m.scoreA ?? "-"}</span>
                            </div>
                            <div
                              className={`flex items-center justify-between px-3 py-2.5 ${
                                bWon
                                  ? "bg-[#F5B800]/10 font-bold text-[#F5B800]"
                                  : "text-[#F3F4F6]"
                              }`}
                            >
                              <span className="truncate">{m.participantBName ?? "TBD / BYE"}</span>
                              <span className="font-mono tabular-nums">{m.scoreB ?? "-"}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi di-Portal ke document.body (Tactical Shutter Clip-Path + Lift) */}
      {renderedModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              aria-hidden="true"
              onClick={() => !isPending && setConfirmModal(null)}
              style={{
                transition: modalVisible
                  ? "opacity 280ms cubic-bezier(0.16, 1, 0.3, 1)"
                  : "opacity 220ms cubic-bezier(0.4, 0, 1, 1)",
              }}
              className={cn(
                "fixed inset-0 bg-[#090A0D]/80",
                modalVisible ? "opacity-100" : "opacity-0 pointer-events-none",
              )}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                renderedModal.type === "REGISTER"
                  ? "Konfirmasi Pendaftaran Turnamen"
                  : "Konfirmasi Pembatalan Turnamen"
              }
              style={{
                clipPath: modalVisible ? "inset(0 0 0% 0)" : "inset(0 0 12% 0)",
                transform: modalVisible ? "translate3d(0, 0, 0)" : "translate3d(0, 12px, 0)",
                opacity: modalVisible ? 1 : 0,
                transition: modalVisible
                  ? "opacity 280ms cubic-bezier(0.16, 1, 0.3, 1), transform 280ms cubic-bezier(0.16, 1, 0.3, 1), clip-path 280ms cubic-bezier(0.16, 1, 0.3, 1)"
                  : "opacity 210ms cubic-bezier(0.4, 0, 1, 1), transform 210ms cubic-bezier(0.4, 0, 1, 1), clip-path 210ms cubic-bezier(0.4, 0, 1, 1)",
              }}
              className="relative z-10 w-full max-w-md border border-[#3A4052] bg-[#12141A] p-6 space-y-5 will-change-transform"
            >
              {/* Header Visual */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className={cn(
                      "h-11 w-11 shrink-0 border flex items-center justify-center",
                      renderedModal.type === "REGISTER"
                        ? "border-[#F5B800]/50 bg-[#090A0D] text-[#F5B800]"
                        : "border-[#F43F5E]/50 bg-[#090A0D] text-[#F43F5E]",
                    )}
                  >
                    {renderedModal.type === "REGISTER" ? (
                      <Trophy className="h-5 w-5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
                      {renderedModal.type === "REGISTER" ? "Konfirmasi Daftar" : "Batalkan Slot?"}
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      {renderedModal.type === "REGISTER"
                        ? "Pastikan hadir sesuai jadwal."
                        : "Slot akan dilepas ke peserta lain."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setConfirmModal(null)}
                  aria-label="Tutup dialog"
                  className="text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Ringkasan Key-Value Mudah Dipindai */}
              <div className="border-y border-[#1F232E] py-3.5 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#9CA3AF]">Turnamen</span>
                  <span className="font-display font-bold uppercase text-[#F3F4F6] text-right truncate">
                    {tournamentTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#9CA3AF]">
                    {renderedModal.type === "REGISTER" ? "Biaya" : "Batas Ulang"}
                  </span>
                  <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                    {renderedModal.type === "REGISTER"
                      ? renderedModal.method === "FREE"
                        ? "GRATIS"
                        : renderedModal.method === "BALANCE"
                          ? `Saldo ${entryFeeMinutes} mnt`
                          : formatRupiah(entryFee)
                      : "Cooldown 5 menit"}
                  </span>
                </div>
              </div>

              {/* Tombol 50/50 Full-Width */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setConfirmModal(null)}
                  className="h-11 w-full"
                >
                  Kembali
                </Button>
                {renderedModal.type === "REGISTER" ? (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={isPending}
                    onClick={() => executeRegister(renderedModal.method)}
                    className="h-11 w-full"
                  >
                    {isPending ? "Memproses..." : "Ya, Daftar"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isPending}
                    onClick={executeCancelReg}
                    className="h-11 w-full"
                  >
                    {isPending ? "Membatalkan..." : "Ya, Batalkan"}
                  </Button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
