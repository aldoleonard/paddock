"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  Gamepad2,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PaymentChannelLogo } from "@/components/shared/payment-channel-logo";
import { lockBodyScroll } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import type { MemberTier } from "@/lib/loyalty";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { purchasePackageAction } from "@/server/actions/package.actions";
import {
  simulatePaymentSuccessAction,
  syncPaymentStatusAction,
} from "@/server/actions/payment.actions";
import type { CoreChargeInstruction, CorePaymentChannel } from "@/server/services/midtrans.service";

interface PrepaidPkg {
  id: string;
  name: string;
  minutes: number;
  price: number;
}

interface PendingPurchase {
  id: string;
  packageName: string;
  minutes: number;
  price: number;
  paymentId: string;
  orderId: string;
  instruction: CoreChargeInstruction | null;
  expiresAtIso: string | null;
}

interface LedgerRow {
  id: string;
  type: string;
  minutes: number;
  balanceAfter: number;
  note: string | null;
  createdAtLabel: string;
}

interface PackagesClientProps {
  currentBalanceMinutes: number;
  packages: PrepaidPkg[];
  topUpBonusMinutes: number;
  memberTier: MemberTier;
  pendingPurchases: PendingPurchase[];
  ledgerRows: LedgerRow[];
  simulatorEnabled: boolean;
}

type LedgerFilter = "ALL" | "PURCHASE" | "USAGE" | "REFUND";

type ActivePaymentModal = {
  packageName: string;
  minutes: number;
  paymentId: string;
  orderId: string;
  amount: number;
  instruction: CoreChargeInstruction | null;
  expiresAtIso: string | null;
};

type SuccessReceipt = {
  packageName: string;
  orderId: string;
  amount: number;
  addedMinutes: number;
};

const LEDGER_META: Record<
  string,
  { label: string; variant: "in-session" | "critical" | "neutral" }
> = {
  PURCHASE: { label: "TOP-UP", variant: "in-session" },
  USAGE: { label: "PEMAKAIAN", variant: "critical" },
  REFUND: { label: "REFUND", variant: "neutral" },
};

const LEDGER_PAGE_SIZE = 10;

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
    "Konfirmasi nominal & PIN; saldo otomatis bertambah setelah terverifikasi.",
  ],
  BCA_VA: [
    "Buka m-BCA / myBCA, pilih menu m-Transfer lalu BCA Virtual Account.",
    "Tempel nomor VA di atas; nominal tagihan akan muncul otomatis.",
    "Konfirmasi PIN untuk menyelesaikan pembayaran tanpa perlu unggah bukti.",
  ],
  BNI_VA: [
    "Buka wondr / BNI Mobile Banking, pilih menu Transfer lalu Virtual Account Billing.",
    "Masukkan nomor VA di atas dan periksa kesesuaian nominal tagihan.",
    "Konfirmasi transaksi; saldo paket jam otomatis bertambah.",
  ],
  BRI_VA: [
    "Buka BRImo, pilih menu BRIVA lalu klik Tambah Transaksi Baru.",
    "Masukkan nomor BRIVA di atas; nominal tagihan akan tampil otomatis.",
    "Konfirmasi PIN; status pembayaran terverifikasi otomatis.",
  ],
};

export function PackagesClient({
  currentBalanceMinutes,
  packages,
  topUpBonusMinutes,
  memberTier,
  pendingPurchases,
  ledgerRows,
  simulatorEnabled,
}: PackagesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyAction, setBusyAction] = useState<"create" | "sim" | "sync" | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>("ALL");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [showAllPending, setShowAllPending] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<CorePaymentChannel>("QRIS");
  const [copiedText, setCopiedText] = useState(false);

  const [confirmPkg, setConfirmPkg] = useState<PrepaidPkg | null>(null);
  const [activePayment, setActivePayment] = useState<ActivePaymentModal | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<SuccessReceipt | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const modalOpen = Boolean(confirmPkg || activePayment || successReceipt);

  useEffect(() => {
    if (!modalOpen) {
      setModalVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setModalVisible(true));
    const unlock = lockBodyScroll();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalOpen]);

  function closeModal() {
    setModalVisible(false);
    setTimeout(() => {
      setConfirmPkg(null);
      setActivePayment(null);
      setSuccessReceipt(null);
      setBusyAction(null);
      setCopiedText(false);
    }, 150);
  }

  function showPaymentSuccess(payment: ActivePaymentModal) {
    setActivePayment(null);
    setSuccessReceipt({
      packageName: payment.packageName,
      orderId: payment.orderId,
      amount: payment.amount,
      addedMinutes: payment.minutes + topUpBonusMinutes,
    });
    router.refresh();
  }

  async function handleCopyValue(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(true);
      toast.success(`${label} berhasil disalin.`);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  }

  const { bestValueId, baselinePerHour } = useMemo(() => {
    if (packages.length === 0) return { bestValueId: null as string | null, baselinePerHour: 0 };
    const rates = packages.map((p) => ({
      id: p.id,
      perHour: Math.round((p.price / p.minutes) * 60),
    }));
    const maxPerHour = Math.max(...rates.map((r) => r.perHour));
    const minRate = rates.reduce((a, b) => (b.perHour < a.perHour ? b : a), rates[0]);
    return {
      bestValueId: packages.length > 1 ? minRate.id : null,
      baselinePerHour: maxPerHour,
    };
  }, [packages]);

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === "ALL") return ledgerRows;
    return ledgerRows.filter((row) => row.type === ledgerFilter);
  }, [ledgerRows, ledgerFilter]);

  const totalLedgerPages = Math.max(1, Math.ceil(filteredLedger.length / LEDGER_PAGE_SIZE));
  const safeLedgerPage = Math.min(ledgerPage, totalLedgerPages);
  const paginatedLedger = useMemo(() => {
    const start = (safeLedgerPage - 1) * LEDGER_PAGE_SIZE;
    return filteredLedger.slice(start, start + LEDGER_PAGE_SIZE);
  }, [filteredLedger, safeLedgerPage]);

  const ledgerTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const r of ledgerRows) {
      if (r.minutes >= 0) totalIn += r.minutes;
      else totalOut += Math.abs(r.minutes);
    }
    return { totalIn, totalOut };
  }, [ledgerRows]);

  function handleConfirmPurchase() {
    if (!confirmPkg) return;
    const pkg = confirmPkg;
    setBusyAction("create");
    startTransition(async () => {
      const res = await purchasePackageAction({
        prepaidPackageId: pkg.id,
        paymentChannel: selectedChannel,
      });
      setBusyAction(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Kode pembayaran ${res.data.payment.instruction.channelLabel} siap.`);
      setConfirmPkg(null);
      setActivePayment({
        packageName: pkg.name,
        minutes: pkg.minutes,
        paymentId: res.data.payment.paymentId,
        orderId: res.data.payment.orderId,
        amount: res.data.payment.amount,
        instruction: res.data.payment.instruction,
        expiresAtIso: res.data.payment.expiresAt,
      });
      router.refresh();
    });
  }

  function handleSimulatePayment() {
    if (!activePayment) return;
    const payment = activePayment;
    setBusyAction("sim");
    startTransition(async () => {
      const res = await simulatePaymentSuccessAction({ paymentId: payment.paymentId });
      setBusyAction(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      showPaymentSuccess(payment);
    });
  }

  function handleSyncPayment() {
    if (!activePayment) return;
    const payment = activePayment;
    setBusyAction("sync");
    startTransition(async () => {
      const res = await syncPaymentStatusAction({ paymentId: payment.paymentId });
      setBusyAction(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.paymentStatus === "SETTLED") {
        showPaymentSuccess(payment);
      } else {
        toast.info(`Status saat ini: ${res.data.paymentStatus}`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-8">
      {/* Daftar Pesanan Menunggu Pembayaran: Tampil Ringkas (1 Terbaru + Expandable) */}
      {pendingPurchases.length > 0 && (
        <section className="bg-[#12141A] border border-[#F5B800]/60">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-3.5 border-b border-[#1F232E]">
            <div className="flex items-center gap-2 min-w-0">
              <CreditCard className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800] whitespace-nowrap">
                Menunggu Pembayaran ({pendingPurchases.length})
              </h2>
            </div>
            <span className="hidden sm:inline text-xs text-[#9CA3AF] whitespace-nowrap">
              Selesaikan sebelum kedaluwarsa
            </span>
          </div>

          <div className="divide-y divide-[#1F232E]">
            {(showAllPending ? pendingPurchases : pendingPurchases.slice(0, 1)).map((p) => (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-3.5"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold uppercase text-[#F3F4F6] truncate">
                    {p.packageName}{" "}
                    <span className="font-sans text-xs font-normal normal-case text-[#9CA3AF]">
                      ({p.instruction?.channelLabel ?? p.orderId})
                    </span>
                  </p>
                  <p className="font-mono text-xs text-[#F5B800] tabular-nums mt-0.5">
                    {formatRupiah(p.price)} ({formatDurationCompact(p.minutes)})
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 shrink-0">
                  {p.expiresAtIso && (
                    <div className="inline-flex items-center justify-center gap-1.5 bg-[#0E1015] px-2.5 py-1.5 shrink-0">
                      <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                        Batas
                      </span>
                      <CountdownTimer
                        targetIso={p.expiresAtIso}
                        mode="hold"
                        className="text-xs"
                      />
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full sm:w-auto shrink-0"
                    onClick={() =>
                      setActivePayment({
                        packageName: p.packageName,
                        minutes: p.minutes,
                        paymentId: p.paymentId,
                        orderId: p.orderId,
                        amount: p.price,
                        instruction: p.instruction,
                        expiresAtIso: p.expiresAtIso,
                      })
                    }
                  >
                    <span>Lanjutkan Bayar</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {pendingPurchases.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllPending((prev) => !prev)}
              className="w-full flex items-center justify-center gap-1.5 px-5 py-2.5 border-t border-[#1F232E] hover:bg-[#191C24] font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB] hover:text-[#F5B800] transition-colors cursor-pointer"
            >
              {showAllPending ? (
                <>
                  <span>Sembunyikan Pesanan Lain</span>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Lihat +{pendingPurchases.length - 1} Pesanan Pending Lainnya</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </section>
      )}

      {/* Katalog Top-Up Paket Jam */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold uppercase tracking-[0.02em] text-[#F3F4F6]">
          Pilih Paket Deposit Jam
        </h2>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
          {packages.map((pkg, idx) => {
            const perHour = Math.round((pkg.price / pkg.minutes) * 60);
            const savePercent =
              baselinePerHour > perHour
                ? Math.round(((baselinePerHour - perHour) / baselinePerHour) * 100)
                : 0;
            const isBestValue = pkg.id === bestValueId;
            const isThird = idx === 2;
            const totalMinutes = pkg.minutes + topUpBonusMinutes;

            return (
              <div
                key={pkg.id}
                className={`flex flex-col justify-between bg-[#12141A] border transition-colors ${
                  isBestValue ? "border-[#F5B800]" : "border-[#262A36] hover:border-[#3A4052]"
                }${isThird ? " sm:col-span-2 lg:col-span-1" : ""}`}
              >
                <div className="p-6 flex-1 flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-2 lg:min-h-[60px]">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6] leading-snug">
                        {pkg.name}
                      </h3>
                      <p className="mt-0.5 font-mono text-xs text-[#9CA3AF] tabular-nums">
                        {formatDurationCompact(pkg.minutes)} ({pkg.minutes.toLocaleString("id-ID")}{" "}
                        menit)
                      </p>
                    </div>
                    {isBestValue ? (
                      <span className="bg-[#F5B800] px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#090A0D] shrink-0 whitespace-nowrap">
                        Paling Hemat
                      </span>
                    ) : savePercent > 0 ? (
                      <Badge variant="neutral" className="shrink-0 whitespace-nowrap">
                        Hemat {savePercent}%
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <p className="font-mono text-3xl font-bold text-[#F5B800] tabular-nums">
                      {formatRupiah(pkg.price)}
                    </p>
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      Setara{" "}
                      <span className="font-mono tabular-nums text-[#D1D5DB]">
                        {formatRupiah(perHour)}/jam
                      </span>
                    </p>
                  </div>

                  <dl className="border-t border-[#1F232E] pt-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-[#9CA3AF]">Durasi Reguler (1×)</dt>
                      <dd className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                        {formatDurationCompact(totalMinutes)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#9CA3AF]">Durasi Ruang VIP (2×)</dt>
                      <dd className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                        {formatDurationCompact(Math.floor(totalMinutes / 2))}
                      </dd>
                    </div>
                    {topUpBonusMinutes > 0 && (
                      <div className="flex items-center justify-between">
                        <dt className="text-[#F5B800]">Bonus Tier {memberTier}</dt>
                        <dd className="font-mono font-bold text-[#F5B800] tabular-nums">
                          +{topUpBonusMinutes} mnt
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-[#1F232E]">
                  <Button
                    type="button"
                    variant={isBestValue ? "primary" : "secondary"}
                    size="default"
                    className="w-full"
                    disabled={isPending}
                    onClick={() => setConfirmPkg(pkg)}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>Beli Paket</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Riwayat Mutasi Saldo */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4 border-b border-[#262A36]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Riwayat Mutasi Saldo
              </h2>
            </div>
            <span className="text-xs text-[#9CA3AF]">
              (
              <span className="font-mono tabular-nums text-[#D1D5DB]">
                {filteredLedger.length}
              </span>{" "}
              dari{" "}
              <span className="font-mono tabular-nums text-[#D1D5DB]">{ledgerRows.length}</span>{" "}
              transaksi)
            </span>
          </div>

          <div
            className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full lg:w-auto"
            role="group"
            aria-label="Filter tipe mutasi"
          >
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "PURCHASE", label: "Top-Up" },
                { id: "USAGE", label: "Pemakaian" },
                { id: "REFUND", label: "Refund" },
              ] as const
            ).map((tab) => {
              const active = ledgerFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setLedgerFilter(tab.id);
                    setLedgerPage(1);
                  }}
                  className={`sm:flex-1 lg:flex-none h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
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

        {filteredLedger.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2.5">
            <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
              <Clock className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {ledgerFilter !== "ALL"
                  ? "Mutasi Saldo Tidak Ditemukan"
                  : "Belum Ada Mutasi Saldo"}
              </h3>
              <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                {ledgerFilter !== "ALL"
                  ? "Tidak ada transaksi saldo yang cocok dengan filter yang kamu pilih."
                  : "Pembelian paket jam, bonus loyalitas, dan pemakaian bookingmu akan tercatat otomatis di sini."}
              </p>
            </div>
            {ledgerFilter !== "ALL" && (
              <div className="pt-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setLedgerFilter("ALL");
                    setLedgerPage(1);
                  }}
                >
                  Reset Filter
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="hidden xl:block">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0E1015] border-b border-[#262A36] font-display text-xs uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="w-[195px] py-3 pl-6 pr-4">Waktu (WIB)</th>
                    <th className="w-[120px] py-3 px-4">Tipe</th>
                    <th className="py-3 px-4">Keterangan Transaksi</th>
                    <th className="w-[130px] py-3 px-4 text-right">Mutasi</th>
                    <th className="w-[195px] py-3 pl-4 pr-6 text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262A36]">
                  {paginatedLedger.map((row) => {
                    const meta = LEDGER_META[row.type] ?? {
                      label: row.type,
                      variant: "neutral" as const,
                    };
                    const isPositive = row.minutes >= 0;
                    const Icon =
                      row.type === "REFUND"
                        ? RotateCcw
                        : isPositive
                          ? ArrowDownLeft
                          : ArrowUpRight;

                    return (
                      <tr key={row.id} className="hover:bg-[#191C24] transition-colors">
                        <td className="py-3.5 pl-6 pr-4 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                          {row.createdAtLabel}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </td>
                        <td className="py-3.5 px-4 text-sm text-[#F3F4F6] truncate">
                          {row.note ?? "-"}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            isPositive ? "text-[#F5B800]" : "text-[#F43F5E]"
                          }`}
                        >
                          <span className="inline-flex items-center justify-end gap-1">
                            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {isPositive ? "+" : "-"}
                              {Math.abs(row.minutes).toLocaleString("id-ID")} mnt
                            </span>
                          </span>
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right font-mono font-semibold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                          {formatDurationCompact(row.balanceAfter)}
                          <span className="ml-1.5 font-normal text-[#9CA3AF]">
                            ({row.balanceAfter.toLocaleString("id-ID")}m)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="xl:hidden divide-y divide-[#262A36]">
              {paginatedLedger.map((row) => {
                const meta = LEDGER_META[row.type] ?? {
                  label: row.type,
                  variant: "neutral" as const,
                };
                const isPositive = row.minutes >= 0;
                return (
                  <div key={row.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isPositive ? "text-[#F5B800]" : "text-[#F43F5E]"
                        }`}
                      >
                        {isPositive ? "+" : "-"}
                        {Math.abs(row.minutes).toLocaleString("id-ID")} mnt
                      </span>
                    </div>
                    <p className="text-sm text-[#F3F4F6]">{row.note ?? "-"}</p>
                    <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF] tabular-nums">
                      <span>{row.createdAtLabel}</span>
                      <span>Saldo: {formatDurationCompact(row.balanceAfter)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <PaginationBar
              variant="footer"
              page={safeLedgerPage}
              totalPages={totalLedgerPages}
              onPageChange={setLedgerPage}
              summary={
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-1">
                  <span>
                    Total Masuk:{" "}
                    <strong className="font-mono text-[#F5B800] tabular-nums">
                      +{ledgerTotals.totalIn.toLocaleString("id-ID")} mnt
                    </strong>
                  </span>
                  <span>
                    Total Terpakai:{" "}
                    <strong className="font-mono text-[#F3F4F6] tabular-nums">
                      -{ledgerTotals.totalOut.toLocaleString("id-ID")} mnt
                    </strong>
                  </span>
                </div>
              }
            />
          </>
        )}
      </section>

      {/* Modal 3-Tahap: Bottom Sheet di Mobile Portrait, Centered Dialog di Desktop */}
      {modalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pkg-checkout-title"
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/80 transition-opacity duration-150 ${
              modalVisible ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeModal}
          >
            <div
              className={`w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36] transition-[opacity,transform] duration-150 ease-out ${
                modalVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-4 sm:translate-y-2"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
                <h2
                  id="pkg-checkout-title"
                  className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]"
                >
                  {successReceipt
                    ? "Pembayaran Berhasil"
                    : confirmPkg
                      ? "Konfirmasi & Metode Bayar"
                      : "Instruksi Pembayaran"}
                </h2>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {successReceipt ? (
                <>
                  <div className="p-5 sm:p-6 text-center space-y-5 overflow-y-auto flex-1">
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
                        Saldo Berhasil Ditambahkan
                      </p>
                      <p className="text-sm text-[#9CA3AF] max-w-sm mx-auto leading-relaxed">
                        <strong className="font-mono text-[#F5B800] tabular-nums">
                          +{formatDurationCompact(successReceipt.addedMinutes)}
                        </strong>{" "}
                        dari {successReceipt.packageName} sudah masuk ke Saldo Paket Jam.
                      </p>
                    </div>

                    <dl className="bg-[#0E1015] p-4 space-y-2 text-xs text-left">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Order ID</dt>
                        <dd className="font-mono text-[#F3F4F6] truncate">{successReceipt.orderId}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Total Dibayar</dt>
                        <dd className="font-mono font-bold text-[#F5B800] tabular-nums">
                          {formatRupiah(successReceipt.amount)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      className="w-full sm:w-auto"
                      onClick={closeModal}
                    >
                      Tutup
                    </Button>
                    <Link href="/booking/new" onClick={closeModal} className="w-full sm:w-auto">
                      <Button variant="primary" size="default" className="w-full sm:w-auto">
                        <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                        <span>Pakai Saldo Booking</span>
                      </Button>
                    </Link>
                  </div>
                </>
              ) : confirmPkg ? (
                <>
                  <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                    {/* Ringkasan Paket 2-Baris — permukaan recessed tanpa border luar */}
                    <div className="bg-[#0E1015] p-4 space-y-2.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          {confirmPkg.name}
                        </p>
                        <p className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap shrink-0">
                          {formatRupiah(confirmPkg.price)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#1F232E] pt-2.5 text-xs">
                        <span className="text-[#9CA3AF]">Estimasi Saldo</span>
                        <span className="font-mono tabular-nums text-[#9CA3AF] whitespace-nowrap">
                          {formatDurationCompact(currentBalanceMinutes)} →{" "}
                          <strong className="text-[#F3F4F6]">
                            {formatDurationCompact(
                              currentBalanceMinutes + confirmPkg.minutes + topUpBonusMinutes,
                            )}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Pilih Metode Pembayaran */}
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
                              className={`flex items-center gap-3 border p-3 text-left transition-colors cursor-pointer ${
                                active
                                  ? "border-[#F5B800] bg-[#F5B800]/10"
                                  : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052]"
                              }`}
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
                  </div>

                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      className="w-full sm:w-auto"
                      disabled={isPending}
                      onClick={closeModal}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      className="w-full sm:w-auto"
                      disabled={isPending}
                      onClick={handleConfirmPurchase}
                    >
                      <span>
                        {busyAction === "create" ? "Membuat Kode Bayar..." : "Buat Kode Pembayaran"}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </>
              ) : activePayment ? (
                <>
                  <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                    {/* Ringkasan Order — permukaan recessed tanpa nested border */}
                    <div className="bg-[#0E1015] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          {activePayment.packageName}
                        </p>
                        {activePayment.expiresAtIso && (
                          <div className="inline-flex items-center gap-1.5 bg-[#12141A] px-2.5 py-1 shrink-0">
                            <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                              Batas
                            </span>
                            <CountdownTimer
                              targetIso={activePayment.expiresAtIso}
                              mode="hold"
                              className="text-xs"
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#1F232E] pt-2.5">
                        {activePayment.instruction ? (
                          <PaymentChannelLogo channel={activePayment.instruction.channel} />
                        ) : (
                          <span className="font-mono text-xs text-[#9CA3AF]">
                            {activePayment.orderId}
                          </span>
                        )}
                        <span className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                          {formatRupiah(activePayment.amount)}
                        </span>
                      </div>
                    </div>

                    {/* Instruksi Bayar Native — permukaan recessed tanpa nested border */}
                    {activePayment.instruction?.channel === "QRIS" ? (
                      <div className="bg-[#0E1015] p-4 space-y-3.5">
                        <div className="flex flex-col items-center space-y-2.5">
                          {activePayment.instruction.qrImageUrl ? (
                            <div className="bg-white p-1.5 overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={activePayment.instruction.qrImageUrl}
                                alt={`QRIS ${activePayment.orderId}`}
                                className="h-36 w-36 object-cover scale-[1.12]"
                              />
                            </div>
                          ) : (
                            <div className="h-32 w-32 border border-dashed border-[#3A4052] bg-[#12141A] flex flex-col items-center justify-center gap-2 text-[#9CA3AF]">
                              <QrCode className="h-8 w-8 text-[#F5B800]" aria-hidden="true" />
                              <span className="font-mono text-xs">QRIS SANDBOX</span>
                            </div>
                          )}

                          {activePayment.instruction.qrImageUrl && (
                            <a
                              href={activePayment.instruction.qrImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={`QRIS-${activePayment.orderId}.png`}
                              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 border border-[#3A4052] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6] transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unduh Kode QRIS</span>
                            </a>
                          )}
                        </div>

                        <ol className="space-y-1 border-t border-[#1F232E] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                          {PAYMENT_STEPS.QRIS.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    ) : activePayment.instruction?.vaNumber ? (
                      <div className="bg-[#0E1015] p-4 space-y-3.5">
                        <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                          Nomor {activePayment.instruction.channelLabel}
                        </p>

                        <div className="bg-[#12141A] p-3 space-y-2.5">
                          <p className="font-mono text-sm sm:text-base font-bold text-[#F5B800] tracking-[0.06em] tabular-nums text-center break-all select-all">
                            {activePayment.instruction.vaNumber}
                          </p>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full"
                            onClick={() =>
                              handleCopyValue(activePayment.instruction!.vaNumber!, "Nomor VA")
                            }
                          >
                            {copiedText ? (
                              <Check className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedText ? "Nomor VA Tersalin" : "Salin Nomor VA"}</span>
                          </Button>
                        </div>

                        <ol className="space-y-1 border-t border-[#1F232E] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                          {PAYMENT_STEPS[activePayment.instruction.channel].map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <p className="text-xs text-[#9CA3AF]">
                        Order <span className="font-mono text-[#F3F4F6]">{activePayment.orderId}</span>{" "}
                        menunggu pembayaran. Klik Cek Status atau Simulasi Lunas untuk melanjutkan.
                      </p>
                    )}
                  </div>

                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      className="w-full sm:w-auto"
                      disabled={isPending}
                      onClick={handleSyncPayment}
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${busyAction === "sync" ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{busyAction === "sync" ? "Mengecek..." : "Cek Status"}</span>
                    </Button>

                    {simulatorEnabled && (
                      <Button
                        type="button"
                        variant="primary"
                        size="default"
                        className="w-full sm:w-auto"
                        disabled={isPending}
                        onClick={handleSimulatePayment}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {busyAction === "sim" ? "Memproses..." : "Simulasi Lunas (Demo)"}
                        </span>
                      </Button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
