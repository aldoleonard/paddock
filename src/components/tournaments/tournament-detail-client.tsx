"use client";

import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Gamepad2,
  GitBranch,
  QrCode,
  RefreshCw,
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
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PaymentChannelLogo } from "@/components/shared/payment-channel-logo";
import { lockBodyScroll } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  simulatePaymentSuccessAction,
  syncPaymentStatusAction,
} from "@/server/actions/payment.actions";
import {
  cancelMyTournamentRegistrationAction,
  registerTournamentAction,
} from "@/server/actions/tournament.actions";
import type {
  CoreChargeInstruction,
  CorePaymentChannel,
} from "@/server/services/midtrans.service";

const PAYMENT_CHANNELS: Array<{
  id: CorePaymentChannel;
  label: string;
  desc: string;
}> = [
  { id: "QRIS", label: "QRIS", desc: "E-wallet & m-banking" },
  { id: "BCA_VA", label: "BCA Virtual Account", desc: "m-BCA & myBCA" },
  { id: "BNI_VA", label: "BNI Virtual Account", desc: "wondr & BNI Mobile" },
  { id: "BRI_VA", label: "BRI Virtual Account", desc: "BRImo & ATM BRI" },
];

const PAYMENT_STEPS: Record<CorePaymentChannel, readonly string[]> = {
  QRIS: [
    "Buka aplikasi e-wallet atau mobile banking (GoPay, OVO, Dana, BCA, dll).",
    "Pilih menu Scan QR / QRIS lalu arahkan ke kode QR di atas.",
    "Konfirmasi nominal & PIN; slot turnamen otomatis terkonfirmasi.",
  ],
  BCA_VA: [
    "Buka m-BCA / myBCA, pilih menu m-Transfer lalu BCA Virtual Account.",
    "Tempel nomor VA di atas; nominal tagihan akan muncul otomatis.",
    "Konfirmasi PIN untuk menyelesaikan pembayaran tanpa perlu unggah bukti.",
  ],
  BNI_VA: [
    "Buka wondr / BNI Mobile Banking, pilih menu Transfer lalu Virtual Account Billing.",
    "Masukkan nomor VA di atas dan periksa kesesuaian nominal tagihan.",
    "Konfirmasi transaksi; slot turnamen otomatis terkonfirmasi.",
  ],
  BRI_VA: [
    "Buka BRImo, pilih menu BRIVA lalu klik Tambah Transaksi Baru.",
    "Masukkan nomor BRIVA di atas; nominal tagihan akan tampil otomatis.",
    "Konfirmasi PIN; status pembayaran terverifikasi otomatis.",
  ],
};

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
  isRegistrationOpen: boolean;
  isSchedulePassed: boolean;
  deadlineLabel: string;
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
      instruction: CoreChargeInstruction | null;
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
  isRegistrationOpen,
  isSchedulePassed,
  deadlineLabel,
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
  const [bracketOpen, setBracketOpen] = useState(false);
  const [bracketVisible, setBracketVisible] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<CorePaymentChannel>("QRIS");
  const [paymentModal, setPaymentModal] = useState<{
    paymentId: string;
    orderId: string;
    amount: number;
    instruction: CoreChargeInstruction | null;
    expiresAt: string | null;
  } | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<{
    orderId: string;
    amount: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [simulating, setSimulating] = useState(false);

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
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) setConfirmModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unlock();
    };
  }, [renderedModal, isPending]);

  useEffect(() => {
    if (!bracketOpen) {
      setBracketVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setBracketVisible(true));
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBracketOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bracketOpen]);

  useEffect(() => {
    if (!paymentModal && !paymentSuccess) {
      setPaymentVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setPaymentVisible(true));
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !syncing && !simulating) {
        setPaymentModal(null);
        setPaymentSuccess(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [paymentModal, paymentSuccess, syncing, simulating]);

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
        paymentChannel: method === "MIDTRANS" ? selectedChannel : undefined,
      });
      setConfirmModal(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.payment) {
        toast.success("Slot turnamen dikunci 15 menit. Selesaikan pembayaran.");
        setPaymentModal({
          paymentId: res.data.payment.paymentId,
          orderId: res.data.payment.orderId,
          amount: res.data.payment.amount,
          instruction: res.data.payment.instruction,
          expiresAt: res.data.payment.expiresAt,
        });
        router.refresh();
      } else {
        toast.success("Pendaftaran turnamen terkonfirmasi!");
        router.refresh();
      }
    });
  }

  function handleCopyVa(text: string) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Nomor VA disalin ke clipboard");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSyncTournamentPayment() {
    if (!paymentModal) return;
    setSyncing(true);
    try {
      const res = await syncPaymentStatusAction({ paymentId: paymentModal.paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.paymentStatus === "SETTLED") {
        const receipt = { orderId: paymentModal.orderId, amount: paymentModal.amount };
        setPaymentModal(null);
        setPaymentSuccess(receipt);
        router.refresh();
      } else if (
        res.data.paymentStatus === "EXPIRED" ||
        res.data.paymentStatus === "FAILED" ||
        res.data.paymentStatus === "CANCELLED"
      ) {
        toast.error("Pembayaran telah kedaluwarsa atau gagal.");
        setPaymentModal(null);
        router.refresh();
      } else {
        toast.info("Pembayaran masih menunggu. Selesaikan transfer lalu cek kembali.");
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleSimulateTournamentPayment() {
    if (!paymentModal) return;
    setSimulating(true);
    try {
      const res = await simulatePaymentSuccessAction({ paymentId: paymentModal.paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const receipt = { orderId: paymentModal.orderId, amount: paymentModal.amount };
      setPaymentModal(null);
      setPaymentSuccess(receipt);
      router.refresh();
    } finally {
      setSimulating(false);
    }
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
      setPaymentModal(null);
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-lg font-bold uppercase text-[#F3F4F6] flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#F5B800]" />
                  <span>Daftar Slot Peserta</span>
                </h2>
                <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                  {registeredCount} / {capacity} terisi
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full sm:w-auto"
                onClick={() => setBracketOpen(true)}
              >
                <GitBranch className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                <span>
                  {matches.length === 0 ? "Preview Bracket" : "Buka Bagan Bracket"}
                </span>
              </Button>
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
                    <span className="text-xs font-semibold text-[#38B764] shrink-0">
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
              {status === "CANCELLED"
                ? "Turnamen ini dibatalkan oleh penyelenggara."
                : isSchedulePassed
                  ? "Jadwal turnamen telah terlewat tanpa dimulai."
                  : status === "OPEN_REGISTRATION"
                    ? "Kunci slot sekarang sebelum kuota penuh."
                    : status === "ONGOING"
                      ? "Turnamen sedang berlangsung di arena."
                      : "Turnamen ini telah selesai."}
            </p>
          </div>

          {status === "CANCELLED" ? (
            <div className="border border-[#F43F5E]/40 bg-[#0E1015] p-4 space-y-1.5">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F43F5E]">
                Turnamen Dibatalkan
              </p>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Biaya pendaftaran menggunakan Saldo Paket Jam otomatis dikembalikan ke akunmu.
                Pembayaran QRIS/VA berstatus lunas ditandai untuk proses refund oleh admin.
              </p>
            </div>
          ) : isSchedulePassed ? (
            <div className="border border-[#F43F5E]/40 bg-[#0E1015] p-4 space-y-1.5">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F43F5E]">
                Tidak Terlaksana
              </p>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Jadwal turnamen ini telah lewat tanpa dimulai. Jika kamu sudah membayar biaya
                pendaftaran, hubungi operator atau admin PadDock untuk konfirmasi refund.
              </p>
            </div>
          ) : status === "OPEN_REGISTRATION" && !isRegistrationOpen && !myRegistration ? (
            <div className="border border-[#262A36] bg-[#0E1015] p-4 space-y-1.5">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                Pendaftaran Ditutup
              </p>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Batas waktu pendaftaran ({deadlineLabel}) telah berakhir. Menunggu operator
                mengundi bracket pertandingan.
              </p>
            </div>
          ) : status === "OPEN_REGISTRATION" ? (
            myRegistration?.status === "PENDING_PAYMENT" && myRegistration.pendingPayment ? (
              <div className="space-y-3 border border-[#F5B800]/50 bg-[#0E1015] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    Menunggu Pembayaran
                  </span>
                  {myRegistration.pendingPayment.expiresAtIso && (
                    <span className="font-mono text-xs text-[#F3F4F6] tabular-nums">
                      <CountdownTimer targetIso={myRegistration.pendingPayment.expiresAtIso} mode="hold" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  Tagihan{" "}
                  <span className="font-mono font-bold text-[#F3F4F6] tabular-nums">
                    {formatRupiah(myRegistration.pendingPayment.amount)}
                  </span>{" "}
                  belum diselesaikan. Slot akan otomatis dilepas jika melewati batas waktu.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  className="w-full"
                  onClick={() => {
                    const p = myRegistration.pendingPayment;
                    if (!p) return;
                    setPaymentModal({
                      paymentId: p.id,
                      orderId: p.orderId,
                      amount: p.amount,
                      instruction: p.instruction,
                      expiresAt: p.expiresAtIso,
                    });
                  }}
                >
                  <span>Lanjutkan Bayar</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ) : myRegistration?.status === "CONFIRMED" ? (
              <div className="space-y-3">
                <div className="border border-[#38B764]/45 bg-[#0F1B14] h-10 px-3.5 flex items-center gap-2 text-xs font-semibold text-[#38B764]">
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Terdaftar sebagai peserta resmi.</span>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="default"
                  disabled={isPending}
                  onClick={() => setConfirmModal({ type: "CANCEL" })}
                  className="w-full"
                >
                  <Ban className="h-4 w-4" aria-hidden="true" />
                  <span>Batalkan Pendaftaran</span>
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
                    size="default"
                    disabled={isPending}
                    onClick={() => setConfirmModal({ type: "REGISTER", method: "FREE" })}
                    className="w-full"
                  >
                    Daftar Gratis Sekarang
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      disabled={isPending}
                      onClick={() => setConfirmModal({ type: "REGISTER", method: "MIDTRANS" })}
                      className="w-full"
                    >
                      Daftar &amp; Bayar ({formatRupiah(entryFee)})
                    </Button>
                    {entryFeeMinutes && entryFeeMinutes > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="default"
                        disabled={isPending}
                        onClick={() => setConfirmModal({ type: "REGISTER", method: "BALANCE" })}
                        className="w-full"
                      >
                        Daftar via Saldo ({entryFeeMinutes} mnt)
                      </Button>
                    )}
                  </>
                )}
              </div>
            )
          ) : (
            <p className="text-xs text-[#9CA3AF] border-t border-[#1F232E] pt-4 leading-relaxed">
              Pendaftaran ditutup. Pantau hasil pertandingan pada bagan bracket.
            </p>
          )}
        </aside>
      </div>

      {/* Modal Visual Bracket Esports Tree (Garis Konektor Menyatu Presisi + Kolom Juara) */}
      {bracketOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Visual Bracket Turnamen"
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/85 transition-opacity duration-150 ${
              bracketVisible ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => setBracketOpen(false)}
          >
            <div
              className={`w-full sm:max-w-6xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36] transition-all duration-150 ease-out ${
                bracketVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#0E1015] border-b border-[#262A36] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GitBranch className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                    Bracket {tournamentTitle.replace(/\s*—\s*/g, " - ")}
                  </h3>
                  <span className="hidden sm:inline border border-[#F5B800]/50 bg-[#F5B800]/10 px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800] shrink-0">
                    {matches.length === 0 ? "Preview" : status === "ONGOING" ? "Live" : "Final"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setBracketOpen(false)}
                  aria-label="Tutup bracket"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-auto flex-1 bg-[#090A0D]">
                <div className="w-max min-w-full p-5 sm:p-6">
                {(() => {
                  const totalCols =
                    matches.length > 0
                      ? totalRounds
                      : Math.max(1, Math.round(Math.log2(capacity)));
                  const colNumbers =
                    matches.length > 0
                      ? rounds
                      : Array.from({ length: totalCols }, (_, i) => i + 1);

                  return (
                    <div className="flex min-w-[820px] items-stretch">
                      {colNumbers.map((r, colIdx) => {
                        const isLastRound = colIdx === colNumbers.length - 1;
                        const label =
                          r === totalCols
                            ? "FINAL"
                            : r === totalCols - 1
                              ? "SEMIFINAL"
                              : `BABAK ${r}`;

                        const items =
                          matches.length > 0
                            ? matches
                                .filter((m) => m.roundNumber === r)
                                .map((m) => ({
                                  key: m.id,
                                  headerLeft: `M${m.matchNumber}`,
                                  headerRight:
                                    m.winReason === "WALKOVER"
                                      ? "WO"
                                      : m.status === "BYE"
                                        ? "BYE"
                                        : formatEnumLabel(m.status),
                                  seedA: null as number | null,
                                  seedB: null as number | null,
                                  nameA: m.participantAName ?? "TBD / BYE",
                                  nameB: m.participantBName ?? "TBD / BYE",
                                  scoreA: m.scoreA !== null ? String(m.scoreA) : "-",
                                  scoreB: m.scoreB !== null ? String(m.scoreB) : "-",
                                  aWon: Boolean(m.winnerId && m.winnerId === m.participantAId),
                                  bWon: Boolean(m.winnerId && m.winnerId === m.participantBId),
                                }))
                            : Array.from(
                                { length: Math.max(1, capacity / 2 ** r) },
                                (_, mIdx) => {
                                  const slotA = r === 1 ? participants[mIdx * 2] : null;
                                  const slotB = r === 1 ? participants[mIdx * 2 + 1] : null;
                                  return {
                                    key: `prev-${r}-${mIdx}`,
                                    headerLeft: `M${mIdx + 1}`,
                                    headerRight: r === 1 ? "SEED" : "TBD",
                                    seedA: r === 1 ? mIdx * 2 + 1 : null,
                                    seedB: r === 1 ? mIdx * 2 + 2 : null,
                                    nameA:
                                      slotA?.name ??
                                      (r === 1 ? "Slot Tersedia" : `Pemenang M${mIdx * 2 + 1}`),
                                    nameB:
                                      slotB?.name ??
                                      (r === 1 ? "Slot Tersedia" : `Pemenang M${mIdx * 2 + 2}`),
                                    scoreA: "-",
                                    scoreB: "-",
                                    aWon: false,
                                    bWon: false,
                                  };
                                },
                              );

                        // Kelompokkan per pasang (2 match) agar garis konektor menyatu 100% presisi
                        const pairs: Array<typeof items> = [];
                        for (let i = 0; i < items.length; i += 2) {
                          pairs.push(items.slice(i, i + 2));
                        }

                        return (
                          <div key={r} className="flex-1 flex flex-col min-w-[215px]">
                            <div className="mb-4 mr-8 border-b border-[#262A36] pb-2 flex items-center justify-between">
                              <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F5B800]">
                                {label}
                              </span>
                              <span className="font-mono text-xs text-[#9CA3AF]">
                                {items.length} Match
                              </span>
                            </div>

                            <div className="flex-1 flex flex-col">
                              {pairs.map((pair, pIdx) => (
                                <div
                                  key={`${r}-pair-${pIdx}`}
                                  className="relative flex-1 flex flex-col justify-around"
                                >
                                  {pair.map((item, idxInPair) => {
                                    const isTop = idxInPair === 0;
                                    const hasPair = pair.length === 2;
                                    return (
                                      <div
                                        key={item.key}
                                        className="relative flex-1 flex items-center py-2 pr-8"
                                      >
                                        <div className="w-full border border-[#262A36] bg-[#12141A] text-xs">
                                          <div className="flex items-center justify-between border-b border-[#1F232E] bg-[#0E1015] px-3 py-1 font-mono text-[#9CA3AF]">
                                            <span className="text-[#F5B800] font-bold">
                                              {item.headerLeft}
                                            </span>
                                            <span>{item.headerRight}</span>
                                          </div>
                                          <div
                                            className={`flex items-center justify-between border-b border-[#1F232E] ${
                                              item.aWon
                                                ? "bg-[#F5B800]/15 font-bold text-[#F5B800]"
                                                : "text-[#F3F4F6]"
                                            }`}
                                          >
                                            <div className="flex items-center gap-2 px-3 py-2 min-w-0">
                                              {item.seedA && (
                                                <span className="font-mono text-[#9CA3AF] shrink-0">
                                                  #{item.seedA}
                                                </span>
                                              )}
                                              <span className="truncate">{item.nameA}</span>
                                            </div>
                                            <span className="w-8 py-2 text-center font-mono tabular-nums border-l border-[#1F232E] bg-[#0E1015] shrink-0">
                                              {item.scoreA}
                                            </span>
                                          </div>
                                          <div
                                            className={`flex items-center justify-between ${
                                              item.bWon
                                                ? "bg-[#F5B800]/15 font-bold text-[#F5B800]"
                                                : "text-[#F3F4F6]"
                                            }`}
                                          >
                                            <div className="flex items-center gap-2 px-3 py-2 min-w-0">
                                              {item.seedB && (
                                                <span className="font-mono text-[#9CA3AF] shrink-0">
                                                  #{item.seedB}
                                                </span>
                                              )}
                                              <span className="truncate">{item.nameB}</span>
                                            </div>
                                            <span className="w-8 py-2 text-center font-mono tabular-nums border-l border-[#1F232E] bg-[#0E1015] shrink-0">
                                              {item.scoreB}
                                            </span>
                                          </div>
                                        </div>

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
                                <p className="font-mono text-xs font-bold uppercase text-[#F5B800]">
                                  Champion
                                </p>
                                <p className="font-display text-sm font-bold uppercase text-[#F3F4F6] truncate">
                                  {champion ?? "Menunggu Final"}
                                </p>
                              </div>
                            </div>
                            {runnerUp && (
                              <div className="border-t border-[#262A36] pt-2.5 text-xs">
                                <span className="text-[#9CA3AF]">Runner-Up: </span>
                                <span className="font-semibold text-[#F3F4F6]">{runnerUp}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                </div>
              </div>

              <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
                <p className="text-xs text-[#9CA3AF]">
                  {matches.length === 0
                    ? "Pasangan resmi diundi otomatis saat operator menekan Generate Bracket."
                    : "Skor diperbarui otomatis setiap 15 detik selama turnamen berlangsung."}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  className="w-full sm:w-auto"
                  onClick={() => setBracketOpen(false)}
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Konfirmasi Daftar / Batalkan Slot (Konsisten dengan Modal Paket Jam: Bottom Sheet Mobile + Full-Width Header/Footer Bar) */}
      {renderedModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div
              aria-hidden="true"
              onClick={() => !isPending && setConfirmModal(null)}
              style={{
                transition: modalVisible
                  ? "opacity 220ms cubic-bezier(0.16, 1, 0.3, 1)"
                  : "opacity 160ms cubic-bezier(0.4, 0, 1, 1)",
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
                transform: modalVisible ? "translate3d(0, 0, 0)" : "translate3d(0, 14px, 0)",
                opacity: modalVisible ? 1 : 0,
                transition: modalVisible
                  ? "opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), transform 200ms cubic-bezier(0.16, 1, 0.3, 1)"
                  : "opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1)",
              }}
              className="relative z-10 w-full sm:max-w-lg max-h-[90dvh] flex flex-col border-t sm:border border-[#262A36] bg-[#12141A] will-change-transform"
            >
              {/* Header Bar Full-Width */}
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#0E1015] border-b border-[#262A36] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {renderedModal.type === "REGISTER" ? (
                    <Trophy className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-[#F43F5E] shrink-0" aria-hidden="true" />
                  )}
                  <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                    {renderedModal.type === "REGISTER"
                      ? "Konfirmasi Pendaftaran"
                      : "Batalkan Slot Turnamen"}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setConfirmModal(null)}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Body Detail & Ringkas */}
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div className="bg-[#0E1015] border border-[#262A36] p-4 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                      {tournamentTitle.replace(/\s*—\s*/g, " - ")}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#F5B800] tabular-nums whitespace-nowrap shrink-0">
                      {renderedModal.type === "REGISTER"
                        ? renderedModal.method === "FREE"
                          ? "GRATIS"
                          : renderedModal.method === "BALANCE"
                            ? `${entryFeeMinutes} mnt Saldo`
                            : formatRupiah(entryFee)
                        : `${registeredCount}/${capacity} Slot`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#262A36] pt-2.5 text-xs">
                    <span className="text-[#9CA3AF]">
                      {renderedModal.type === "REGISTER" ? "Kuota Terisi" : "Cooldown Daftar Ulang"}
                    </span>
                    <span className="font-mono text-[#F3F4F6] tabular-nums">
                      {renderedModal.type === "REGISTER"
                        ? `${registeredCount} / ${capacity} peserta`
                        : "5 menit (maks. 2× batal)"}
                    </span>
                  </div>
                </div>

                {renderedModal.type === "REGISTER" && renderedModal.method === "MIDTRANS" && (
                  <div className="space-y-2.5">
                    <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      Pilih Metode Pembayaran
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {PAYMENT_CHANNELS.map(({ id, label, desc }) => {
                        const active = selectedChannel === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSelectedChannel(id)}
                            className={cn(
                              "flex items-center gap-3 border p-3 text-left transition-colors cursor-pointer",
                              active
                                ? "border-[#F5B800] bg-[#191C24]"
                                : "border-[#262A36] bg-[#0E1015] hover:border-[#3A4052]",
                            )}
                          >
                            <PaymentChannelLogo channel={id} />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F3F4F6] whitespace-nowrap">
                                {label}
                              </p>
                              <p className="text-xs text-[#9CA3AF] whitespace-nowrap mt-0.5">
                                {desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  {renderedModal.type === "REGISTER"
                    ? renderedModal.method === "MIDTRANS"
                      ? "Slot akan dikunci selama 15 menit. Selesaikan pembayaran sebelum batas waktu berakhir."
                      : "Pastikan hadir minimal 15 menit sebelum turnamen dimulai untuk verifikasi bracket bersama operator."
                    : "Slot kamu akan langsung dilepas untuk peserta lain. Kamu perlu menunggu cooldown 5 menit jika ingin mendaftar ulang."}
                </p>
              </div>

              {/* Footer Bar Full-Width (Tombol Tidak Full-Width di Desktop, Stacked Full-Width di Mobile) */}
              <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  disabled={isPending}
                  onClick={() => setConfirmModal(null)}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
                {renderedModal.type === "REGISTER" ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="default"
                    disabled={isPending}
                    onClick={() => executeRegister(renderedModal.method)}
                    className="w-full sm:w-auto"
                  >
                    {isPending
                      ? "Memproses..."
                      : renderedModal.method === "MIDTRANS"
                        ? "Buat Kode Pembayaran"
                        : "Ya, Daftar Sekarang"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    size="default"
                    disabled={isPending}
                    onClick={executeCancelReg}
                    className="w-full sm:w-auto"
                  >
                    {isPending ? "Membatalkan..." : "Ya, Batalkan Slot"}
                  </Button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
      {/* Modal Instruksi Pembayaran & Pembayaran Berhasil — Identik 100% dengan Modal Paket Jam */}
      {(paymentModal || paymentSuccess) &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={paymentSuccess ? "Pembayaran Berhasil" : "Instruksi Pembayaran"}
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/80 transition-opacity duration-150 ${
              paymentVisible ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => {
              if (!syncing && !simulating) {
                setPaymentModal(null);
                setPaymentSuccess(null);
              }
            }}
          >
            <div
              className={`w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36] transition-all duration-150 ease-out ${
                paymentVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-4 sm:translate-y-2"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                  {paymentSuccess ? "Pembayaran Berhasil" : "Instruksi Pembayaran"}
                </h2>
                <button
                  type="button"
                  disabled={syncing || simulating}
                  onClick={() => {
                    setPaymentModal(null);
                    setPaymentSuccess(null);
                  }}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {paymentSuccess ? (
                <>
                  <div className="p-6 sm:p-8 text-center space-y-5 overflow-y-auto flex-1">
                    <div className="mx-auto h-16 w-16 border-2 border-[#F5B800] bg-[#F5B800]/10 flex items-center justify-center animate-check-box">
                      <svg
                        width="32"
                        height="32"
                        viewBox="0 0 32 32"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M7 16.5L13.5 23L25 10"
                          stroke="#F5B800"
                          strokeWidth="3"
                          strokeLinecap="square"
                          strokeLinejoin="miter"
                          className="animate-check-stroke"
                        />
                      </svg>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-display text-xl font-bold uppercase text-[#F3F4F6]">
                        Slot Turnamen Terkonfirmasi
                      </p>
                      <p className="text-sm text-[#9CA3AF]">
                        Pendaftaran kamu di{" "}
                        <strong className="text-[#F3F4F6]">{tournamentTitle}</strong> sudah resmi
                        tercatat.
                      </p>
                    </div>

                    <dl className="bg-[#0E1015] border border-[#262A36] p-4 space-y-2 text-xs text-left">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Order ID</dt>
                        <dd className="font-mono text-[#F3F4F6] truncate">
                          {paymentSuccess.orderId}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Total Dibayar</dt>
                        <dd className="font-mono font-bold text-[#F5B800] tabular-nums">
                          {formatRupiah(paymentSuccess.amount)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      className="w-full sm:w-auto"
                      onClick={() => setPaymentSuccess(null)}
                    >
                      Selesai
                    </Button>
                  </div>
                </>
              ) : (
                paymentModal && (
                  <>
                    <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
                      <div className="bg-[#0E1015] border border-[#262A36] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                            {tournamentTitle}
                          </p>
                          {paymentModal.expiresAt && (
                            <div className="inline-flex items-center gap-1.5 border border-[#262A36] bg-[#12141A] px-2.5 py-1 shrink-0">
                              <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                                Batas
                              </span>
                              <CountdownTimer
                                targetIso={paymentModal.expiresAt}
                                mode="hold"
                                className="text-xs"
                              />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-[#262A36] pt-2.5">
                          {paymentModal.instruction ? (
                            <PaymentChannelLogo channel={paymentModal.instruction.channel} />
                          ) : (
                            <span className="font-mono text-xs text-[#9CA3AF]">
                              {paymentModal.orderId}
                            </span>
                          )}
                          <span className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                            {formatRupiah(paymentModal.amount)}
                          </span>
                        </div>
                      </div>

                      {paymentModal.instruction?.channel === "QRIS" ? (
                        <div className="bg-[#0E1015] border border-[#262A36] p-4 space-y-3.5">
                          <div className="flex flex-col items-center space-y-2.5">
                            {paymentModal.instruction.qrImageUrl ? (
                              <div className="bg-white p-1.5 overflow-hidden">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={paymentModal.instruction.qrImageUrl}
                                  alt={`QRIS ${paymentModal.orderId}`}
                                  className="h-36 w-36 object-cover scale-[1.12]"
                                />
                              </div>
                            ) : (
                              <div className="h-32 w-32 border border-dashed border-[#3A4052] bg-[#12141A] flex flex-col items-center justify-center gap-2 text-[#9CA3AF]">
                                <QrCode className="h-8 w-8 text-[#F5B800]" aria-hidden="true" />
                                <span className="font-mono text-xs">QRIS SANDBOX</span>
                              </div>
                            )}

                            {paymentModal.instruction.qrImageUrl && (
                              <a
                                href={paymentModal.instruction.qrImageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={`QRIS-${paymentModal.orderId}.png`}
                                className="inline-flex items-center justify-center gap-2 h-8 px-3 border border-[#262A36] bg-[#191C24] hover:border-[#F5B800] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F3F4F6] transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Unduh Kode QRIS</span>
                              </a>
                            )}
                          </div>

                          <ol className="space-y-1 border-t border-[#262A36] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                            {PAYMENT_STEPS.QRIS.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      ) : paymentModal.instruction?.vaNumber ? (
                        <div className="bg-[#0E1015] border border-[#262A36] p-4 space-y-3.5">
                          <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                            Nomor {paymentModal.instruction.channelLabel}
                          </p>

                          <div className="bg-[#12141A] border border-[#262A36] p-3 space-y-2.5">
                            <p className="font-mono text-sm sm:text-base font-bold text-[#F5B800] tracking-[0.06em] tabular-nums text-center break-all select-all">
                              {paymentModal.instruction.vaNumber}
                            </p>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="w-full"
                              onClick={() => handleCopyVa(paymentModal.instruction?.vaNumber ?? "")}
                            >
                              {copied ? (
                                <Check className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{copied ? "Nomor VA Tersalin" : "Salin Nomor VA"}</span>
                            </Button>
                          </div>

                          <ol className="space-y-1 border-t border-[#262A36] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                            {PAYMENT_STEPS[paymentModal.instruction.channel].map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      ) : (
                        <p className="text-xs text-[#9CA3AF]">
                          Order{" "}
                          <span className="font-mono text-[#F3F4F6]">{paymentModal.orderId}</span>{" "}
                          menunggu pembayaran. Klik Cek Status atau Simulasi Lunas untuk
                          melanjutkan.
                        </p>
                      )}
                    </div>

                    <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#262A36] bg-[#0E1015] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="default"
                        disabled={syncing || simulating}
                        onClick={handleSyncTournamentPayment}
                        className="w-full sm:w-auto"
                      >
                        <RefreshCw
                          className={cn("h-4 w-4", syncing && "animate-spin")}
                          aria-hidden="true"
                        />
                        <span>{syncing ? "Mengecek..." : "Cek Status"}</span>
                      </Button>
                      {simulatorEnabled && (
                        <Button
                          type="button"
                          variant="primary"
                          size="default"
                          disabled={syncing || simulating}
                          onClick={handleSimulateTournamentPayment}
                          className="w-full sm:w-auto"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{simulating ? "Memproses..." : "Simulasi Lunas (Demo)"}</span>
                        </Button>
                      )}
                    </div>
                  </>
                )
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
