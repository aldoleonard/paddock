"use client";

import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Plus,
  QrCode,
  RefreshCw,
  Wallet,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PaymentChannelLogo } from "@/components/shared/payment-channel-logo";
import { QrPass } from "@/components/shared/qr-pass";
import { AnimatedOverlay, lockBodyScroll } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { cancelMyBookingAction, extendMyBookingAction } from "@/server/actions/booking.actions";
import {
  simulatePaymentSuccessAction,
  syncPaymentStatusAction,
} from "@/server/actions/payment.actions";
import type {
  CoreChargeInstruction,
  CorePaymentChannel,
} from "@/server/services/midtrans.service";

const BOOKING_PAYMENT_STEPS: Record<CorePaymentChannel, readonly string[]> = {
  QRIS: [
    "Buka aplikasi e-wallet atau mobile banking (GoPay, OVO, Dana, BCA, dll).",
    "Pilih menu Scan QR / QRIS lalu arahkan ke kode QR di atas.",
    "Konfirmasi nominal & PIN; Digital Pass QR otomatis aktif.",
  ],
  BCA_VA: [
    "Buka m-BCA / myBCA, pilih menu m-Transfer lalu BCA Virtual Account.",
    "Tempel nomor VA di atas; nominal tagihan akan muncul otomatis.",
    "Konfirmasi PIN untuk menyelesaikan pembayaran tanpa perlu unggah bukti.",
  ],
  BNI_VA: [
    "Buka wondr / BNI Mobile Banking, pilih menu Transfer lalu Virtual Account Billing.",
    "Masukkan nomor VA di atas dan periksa kesesuaian nominal tagihan.",
    "Konfirmasi transaksi; Digital Pass QR otomatis aktif.",
  ],
  BRI_VA: [
    "Buka BRImo, pilih menu BRIVA lalu klik Tambah Transaksi Baru.",
    "Masukkan nomor BRIVA di atas; nominal tagihan akan tampil otomatis.",
    "Konfirmasi PIN; status pembayaran terverifikasi otomatis.",
  ],
};

interface PendingBookingPaymentCardProps {
  bookingCode: string;
  paymentId: string;
  orderId: string;
  amount: number;
  instruction: CoreChargeInstruction | null;
  expiresAtIso: string | null;
  simulatorEnabled: boolean;
}

export function BookingDetailScrollReset() {
  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);
  return null;
}

export function PendingBookingPaymentCard({
  bookingCode,
  paymentId,
  orderId,
  amount,
  instruction,
  expiresAtIso,
  simulatorEnabled,
}: PendingBookingPaymentCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [success, setSuccess] = useState(false);
  const [copiedVa, setCopiedVa] = useState(false);
  const [busy, setBusy] = useState<"sync" | "sim" | null>(null);

  const modalActive = open || success;

  useEffect(() => {
    if (!modalActive) {
      setVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setVisible(true));
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setOpen(false);
        setSuccess(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalActive, busy]);

  function handleCopyVa(va: string) {
    navigator.clipboard.writeText(va);
    setCopiedVa(true);
    toast.success("Nomor VA disalin ke clipboard");
    setTimeout(() => setCopiedVa(false), 2000);
  }

  async function handleSync() {
    setBusy("sync");
    try {
      const res = await syncPaymentStatusAction({ paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.paymentStatus === "SETTLED") {
        setOpen(false);
        setSuccess(true);
        router.refresh();
      } else if (
        res.data.paymentStatus === "EXPIRED" ||
        res.data.paymentStatus === "FAILED" ||
        res.data.paymentStatus === "CANCELLED"
      ) {
        toast.error("Pembayaran telah kedaluwarsa atau gagal.");
        setOpen(false);
        router.refresh();
      } else {
        toast.info("Pembayaran masih menunggu. Selesaikan transfer lalu cek kembali.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleSim() {
    setBusy("sim");
    try {
      const res = await simulatePaymentSuccessAction({ paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setOpen(false);
      setSuccess(true);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <section className="border border-[#F5B800]/60 bg-[#12141A]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5 border-b border-[#1F232E]">
          <span className="inline-flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Menunggu Pembayaran</span>
          </span>
          <span className="hidden sm:inline text-xs text-[#9CA3AF]">
            Selesaikan sebelum kedaluwarsa
          </span>
        </div>

        <div className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-sm font-bold uppercase text-[#F3F4F6] truncate">
              Booking {bookingCode}{" "}
              <span className="font-sans text-xs font-normal normal-case text-[#9CA3AF]">
                ({instruction?.channelLabel ?? orderId})
              </span>
            </p>
            <p className="font-mono text-xs text-[#F5B800] tabular-nums mt-0.5">
              {formatRupiah(amount)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 shrink-0">
            {expiresAtIso && (
              <div className="inline-flex items-center justify-center gap-1.5 bg-[#0E1015] px-2.5 py-1.5 shrink-0">
                <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                  Batas
                </span>
                <CountdownTimer targetIso={expiresAtIso} mode="hold" className="text-xs" />
              </div>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto shrink-0"
              onClick={() => setOpen(true)}
            >
              <span>Lanjutkan Bayar</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </section>

      {modalActive &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={success ? "Pembayaran Berhasil" : "Instruksi Pembayaran"}
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/80 transition-opacity duration-150 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => {
              if (!busy) {
                setOpen(false);
                setSuccess(false);
              }
            }}
          >
            <div
              className={`w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36] transition-[opacity,transform] duration-150 ease-out ${
                visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 sm:translate-y-2"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                  {success ? "Pembayaran Berhasil" : "Instruksi Pembayaran"}
                </h2>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setOpen(false);
                    setSuccess(false);
                  }}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {success ? (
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
                        Booking Terkonfirmasi
                      </p>
                      <p className="text-sm text-[#9CA3AF]">
                        Digital Pass QR untuk{" "}
                        <strong className="font-mono text-[#F5B800]">{bookingCode}</strong> sudah
                        aktif.
                      </p>
                    </div>
                    <dl className="bg-[#0E1015] p-4 space-y-2 text-xs text-left">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Order ID</dt>
                        <dd className="font-mono text-[#F3F4F6] truncate">{orderId}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Total Dibayar</dt>
                        <dd className="font-mono font-bold text-[#F5B800] tabular-nums">
                          {formatRupiah(amount)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex justify-end shrink-0">
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      className="w-full sm:w-auto"
                      onClick={() => setSuccess(false)}
                    >
                      Selesai
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                    <div className="bg-[#0E1015] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          Booking {bookingCode}
                        </p>
                        {expiresAtIso && (
                          <div className="inline-flex items-center gap-1.5 bg-[#12141A] px-2.5 py-1 shrink-0">
                            <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                              Batas
                            </span>
                            <CountdownTimer
                              targetIso={expiresAtIso}
                              mode="hold"
                              className="text-xs"
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#1F232E] pt-2.5">
                        {instruction ? (
                          <PaymentChannelLogo channel={instruction.channel} />
                        ) : (
                          <span className="font-mono text-xs text-[#9CA3AF]">{orderId}</span>
                        )}
                        <span className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                          {formatRupiah(amount)}
                        </span>
                      </div>
                    </div>

                    {instruction?.channel === "QRIS" ? (
                      <div className="bg-[#0E1015] p-4 space-y-3.5">
                        <div className="flex flex-col items-center space-y-2.5">
                          {instruction.qrImageUrl ? (
                            <div className="bg-white p-1.5 overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={instruction.qrImageUrl}
                                alt={`QRIS ${orderId}`}
                                className="h-36 w-36 object-cover scale-[1.12]"
                              />
                            </div>
                          ) : (
                            <div className="h-32 w-32 border border-dashed border-[#3A4052] bg-[#12141A] flex flex-col items-center justify-center gap-2 text-[#9CA3AF]">
                              <QrCode className="h-8 w-8 text-[#F5B800]" aria-hidden="true" />
                              <span className="font-mono text-xs">QRIS SANDBOX</span>
                            </div>
                          )}
                          {instruction.qrImageUrl && (
                            <a
                              href={instruction.qrImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={`QRIS-${orderId}.png`}
                              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 border border-[#3A4052] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6] transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unduh Kode QRIS</span>
                            </a>
                          )}
                        </div>
                        <ol className="space-y-1 border-t border-[#1F232E] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                          {BOOKING_PAYMENT_STEPS.QRIS.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    ) : instruction?.vaNumber ? (
                      <div className="bg-[#0E1015] p-4 space-y-3.5">
                        <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                          Nomor {instruction.channelLabel}
                        </p>
                        <div className="bg-[#12141A] p-3 space-y-2.5">
                          <p className="font-mono text-sm sm:text-base font-bold text-[#F5B800] tracking-[0.06em] tabular-nums text-center break-all select-all">
                            {instruction.vaNumber}
                          </p>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full"
                            onClick={() => handleCopyVa(instruction.vaNumber ?? "")}
                          >
                            {copiedVa ? (
                              <Check className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedVa ? "Nomor VA Tersalin" : "Salin Nomor VA"}</span>
                          </Button>
                        </div>
                        <ol className="space-y-1 border-t border-[#1F232E] pt-3 text-xs text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                          {BOOKING_PAYMENT_STEPS[instruction.channel].map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <p className="text-xs text-[#9CA3AF]">
                        Order <span className="font-mono text-[#F3F4F6]">{orderId}</span> menunggu
                        pembayaran. Klik Cek Status atau Simulasi Lunas untuk melanjutkan.
                      </p>
                    )}
                  </div>

                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      disabled={Boolean(busy)}
                      onClick={handleSync}
                      className="w-full sm:w-auto"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${busy === "sync" ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{busy === "sync" ? "Mengecek..." : "Cek Status"}</span>
                    </Button>
                    {simulatorEnabled && (
                      <Button
                        type="button"
                        variant="primary"
                        size="default"
                        disabled={Boolean(busy)}
                        onClick={handleSim}
                        className="w-full sm:w-auto"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>{busy === "sim" ? "Memproses..." : "Simulasi Lunas (Demo)"}</span>
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

interface ExtendSessionModalButtonProps {
  bookingId: string;
  unitCode: string;
  hourlyRate: number;
  balanceMultiplier: number;
  userBalanceMinutes: number;
}

const EXTEND_OPTIONS = [
  { minutes: 30, label: "+30 Menit" },
  { minutes: 60, label: "+1 Jam" },
  { minutes: 120, label: "+2 Jam" },
] as const;

export function ExtendSessionModalButton({
  bookingId,
  unitCode,
  hourlyRate,
  balanceMultiplier,
  userBalanceMinutes,
}: ExtendSessionModalButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [addMinutes, setAddMinutes] = useState<30 | 60 | 120>(60);
  const [useBalance, setUseBalance] = useState(false);
  const [isPending, startTransition] = useTransition();

  const estimatedPrice = Math.round((hourlyRate * addMinutes) / 60);
  const minutesNeeded = addMinutes * balanceMultiplier;
  const canUseBalance = userBalanceMinutes >= minutesNeeded;

  useEffect(() => {
    if (!canUseBalance && useBalance) setUseBalance(false);
  }, [canUseBalance, useBalance]);

  useEffect(() => {
    if (!open) {
      setVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setVisible(true));
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, isPending]);

  function handleExtend() {
    startTransition(async () => {
      const res = await extendMyBookingAction({ bookingId, addMinutes, useBalance });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.data.usedBalance
          ? `Waktu main ${unitCode} diperpanjang +${addMinutes} menit via Saldo Paket Jam.`
          : `Waktu main ${unitCode} diperpanjang +${addMinutes} menit (masuk Open-Tab).`,
      );
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="default"
        className="w-full lg:w-auto whitespace-nowrap"
        onClick={() => setOpen(true)}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Perpanjang Waktu</span>
      </Button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Perpanjang Waktu Bermain"
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/80 transition-opacity duration-150 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => !isPending && setOpen(false)}
          >
            <div
              className={`w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36] transition-[opacity,transform] duration-150 ease-out ${
                visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 sm:translate-y-2"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
                  <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                    Perpanjang Waktu ({unitCode})
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setOpen(false)}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div className="space-y-2">
                  <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Pilih Tambahan Durasi
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {EXTEND_OPTIONS.map((opt) => {
                      const active = addMinutes === opt.minutes;
                      return (
                        <button
                          key={opt.minutes}
                          type="button"
                          onClick={() => setAddMinutes(opt.minutes)}
                          className={`h-9 border font-mono text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                              : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Cara Pembayaran
                  </p>
                  <button
                    type="button"
                    onClick={() => setUseBalance(false)}
                    className={`w-full border p-3 text-left transition-colors cursor-pointer ${
                      !useBalance
                        ? "border-[#F5B800] bg-[#F5B800]/10"
                        : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#F3F4F6]">
                      <span>Open-Tab (Bayar saat Checkout)</span>
                      <span className="font-mono text-[#F5B800] tabular-nums">
                        {formatRupiah(estimatedPrice)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      Ditambahkan ke tagihan sesi ini dan dibayar di kasir.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!canUseBalance}
                    onClick={() => setUseBalance(true)}
                    className={`w-full border p-3 text-left transition-colors ${
                      useBalance
                        ? "border-[#F5B800] bg-[#F5B800]/10 cursor-pointer"
                        : !canUseBalance
                          ? "border-[#262A36] bg-[#090A0D] opacity-55 cursor-not-allowed"
                          : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052] cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#F3F4F6]">
                      <span className="inline-flex items-center gap-1.5">
                        <Wallet className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                        <span>Potong Saldo Paket Jam</span>
                      </span>
                      <span className="font-mono text-[#F5B800] tabular-nums">
                        {minutesNeeded} mnt
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      Saldomu: {formatDurationCompact(userBalanceMinutes)}
                      {balanceMultiplier > 1 ? ` (VIP ×${balanceMultiplier})` : ""}
                    </p>
                  </button>
                </div>

                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Sistem otomatis memeriksa ketersediaan unit setelah jam selesai saat ini agar tidak
                  bertabrakan dengan jadwal pelanggan berikutnya.
                </p>
              </div>

              <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  disabled={isPending}
                  onClick={() => setOpen(false)}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  disabled={isPending}
                  onClick={handleExtend}
                  className="w-full sm:w-auto"
                >
                  {isPending ? "Memproses..." : `Perpanjang +${addMinutes} Menit`}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

interface QrPassModalButtonProps {
  code: string;
  unitCode: string;
}

export function QrPassModalButton({ code, unitCode }: QrPassModalButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="default"
        className="w-full lg:w-auto whitespace-nowrap"
        onClick={() => setOpen(true)}
      >
        <QrCode className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Digital Pass QR</span>
      </Button>

      <AnimatedOverlay
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Digital Pass QR"
        variant="responsive"
        panelClassName="w-full sm:max-w-sm flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#262A36]">
          <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
            Digital Pass QR
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup dialog"
            className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5">
          <QrPass code={code} subtitle={`Kode sesi aktif unit ${unitCode}`} />
        </div>
        <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex justify-end">
          <Button
            type="button"
            variant="secondary"
            size="default"
            className="w-full sm:w-auto"
            onClick={() => setOpen(false)}
          >
            Tutup
          </Button>
        </div>
      </AnimatedOverlay>
    </>
  );
}

interface CancelBookingButtonProps {
  bookingId: string;
  bookingCode: string;
  canCancel: boolean;
  cutoffReason?: string;
}

export function CancelBookingButton({
  bookingId,
  bookingCode,
  canCancel,
  cutoffReason,
}: CancelBookingButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    startTransition(async () => {
      const res = await cancelMyBookingAction({ bookingId });
      if (!res.success) {
        toast.error(res.error);
        setOpen(false);
        return;
      }
      if (res.data.refundType === "BALANCE") {
        toast.success(
          `Booking ${bookingCode} dibatalkan. Saldo ${res.data.minutes} menit dikembalikan.`,
        );
      } else if (res.data.refundType === "REFUND_DUE") {
        toast.success(
          `Booking ${bookingCode} dibatalkan. Permintaan pengembalian dana dicatat untuk diproses admin.`,
        );
      } else {
        toast.success(`Booking ${bookingCode} berhasil dibatalkan.`);
      }
      setOpen(false);
      router.refresh();
    });
  }

  if (!canCancel) {
    return cutoffReason ? <p className="text-xs text-[#9CA3AF]">{cutoffReason}</p> : null;
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="default"
        className="w-full"
        onClick={() => setOpen(true)}
      >
        <Ban className="h-4 w-4" aria-hidden="true" />
        <span>Batalkan Booking</span>
      </Button>

      <AnimatedOverlay
        open={open}
        onClose={() => !isPending && setOpen(false)}
        ariaLabel="Konfirmasi Pembatalan Booking"
        variant="responsive"
        panelClassName="w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#F43F5E]" aria-hidden="true" />
            <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
              Batalkan Booking
            </h2>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={() => setOpen(false)}
            aria-label="Tutup dialog"
            className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-3 text-sm text-[#9CA3AF]">
          <p>
            Yakin ingin membatalkan jadwal{" "}
            <strong className="font-mono text-[#F3F4F6]">{bookingCode}</strong>?
          </p>
          <p className="text-xs leading-relaxed">
            Slot unit akan langsung dilepas. Jika dibayar menggunakan Saldo Paket Jam, menit
            otomatis dikembalikan ke akunmu.
          </p>
        </div>

        <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="default"
            disabled={isPending}
            onClick={() => setOpen(false)}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="default"
            disabled={isPending}
            onClick={handleConfirmCancel}
            className="w-full sm:w-auto"
          >
            {isPending ? "Membatalkan..." : "Ya, Batalkan Booking"}
          </Button>
        </div>
      </AnimatedOverlay>
    </>
  );
}
