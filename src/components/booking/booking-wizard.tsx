"use client";

import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Gamepad2,
  Info,
  LayoutGrid,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Tv,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { PaddockDatePicker } from "@/components/booking/paddock-date-picker";
import { LoungeSeatMap } from "@/components/floor-plan/lounge-seat-map";
import { UnitDetailDrawer } from "@/components/floor-plan/unit-detail-drawer";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PaymentChannelLogo } from "@/components/shared/payment-channel-logo";
import { AnimatedOverlay, lockBodyScroll } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { addMinutes, dayTypeOf, formatWibDateShort, formatWibTime } from "@/lib/time";
import {
  createBookingAction,
  getSlotAvailabilityAction,
  quoteBookingAction,
} from "@/server/actions/booking.actions";
import {
  simulatePaymentSuccessAction,
  syncPaymentStatusAction,
} from "@/server/actions/payment.actions";
import type { BookingQuoteResult } from "@/server/domain/pricing";
import type { FloorPlanZoneDto } from "@/server/services/floor-plan.service";
import type {
  CoreChargeInstruction,
  CorePaymentChannel,
} from "@/server/services/midtrans.service";
import type { SlotItemDto } from "@/server/services/overlap.service";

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

export interface WizardUnit {
  id: string;
  code: string;
  name: string;
  consoleType: string;
  displaySpec: string;
  capacity: number;
  includedControllers: number;
  maxExtraControllers: number;
  installedGames?: string[];
  zone: {
    id: string;
    code: string;
    name: string;
    roomCategory: string;
    balanceMultiplier: number;
    rateRules: Array<{ dayType: string; hourlyRate: number }>;
  };
}

export interface WizardDurationPackage {
  id: string;
  zoneId: string;
  name: string;
  durationMinutes: number;
  price: number;
  isOvernight: boolean;
  fixedStartTime: string | null;
}

interface BookingWizardProps {
  units: WizardUnit[];
  floorPlanZones: FloorPlanZoneDto[];
  durationPackages: WizardDurationPackage[];
  dates: Array<{ iso: string; label: string; isWeekend: boolean }>;
  userBalanceMinutes: number;
  controllerAddonPrice: number;
  dpPercent: number;
  simulatorEnabled: boolean;
  initialUnitCode?: string;
  initialDate?: string;
  initialStartTime?: string;
  initialDuration?: number;
}

type UnitFilter = "ALL" | "PS4" | "PS5" | "VIP";

const PRESET_DURATIONS = [60, 120, 180, 240];
const MIN_DURATION_MINUTES = 30;
const DURATION_STEP_MINUTES = 30;

export function BookingWizard({
  units,
  floorPlanZones,
  durationPackages,
  dates,
  userBalanceMinutes,
  controllerAddonPrice,
  dpPercent,
  simulatorEnabled,
  initialUnitCode,
  initialDate,
  initialStartTime,
  initialDuration,
}: BookingWizardProps) {
  const router = useRouter();
  const [unitFilter, setUnitFilter] = useState<UnitFilter>("ALL");
  const [unitCode, setUnitCode] = useState(
    () => units.find((u) => u.code === initialUnitCode)?.code ?? units[0]?.code ?? "",
  );
  const [date, setDate] = useState(
    () => dates.find((d) => d.iso === initialDate)?.iso ?? dates[0]?.iso ?? "",
  );
  const [slots, setSlots] = useState<SlotItemDto[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedStartIso, setSelectedStartIso] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialDuration && initialDuration >= MIN_DURATION_MINUTES ? initialDuration : 120,
  );
  const [durationPackageId, setDurationPackageId] = useState<string | null>(null);
  const [extraControllers, setExtraControllers] = useState(0);
  const [paymentPlan, setPaymentPlan] = useState<"FULL" | "DP" | "BALANCE">("FULL");

  const [quote, setQuote] = useState<BookingQuoteResult | null>(null);
  const [overlapping, setOverlapping] = useState<{ code: string; unitCode: string } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const [isSubmitting, startSubmit] = useTransition();
  const [unitSpecOpen, setUnitSpecOpen] = useState(false);
  const [floorPlanOpen, setFloorPlanOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<CorePaymentChannel>("QRIS");
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<{
    bookingId: string;
    code: string;
    paymentId: string;
    orderId: string;
    amount: number;
    instruction: CoreChargeInstruction | null;
    expiresAt: string;
  } | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<{
    bookingId: string;
    code: string;
    orderId: string;
    amount: number;
  } | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [copiedVa, setCopiedVa] = useState(false);
  const [busyPayAction, setBusyPayAction] = useState<"sync" | "sim" | null>(null);

  const checkoutModalOpen = confirmModalOpen || Boolean(activePayment) || Boolean(successReceipt);

  useEffect(() => {
    if (!checkoutModalOpen) {
      setModalVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setModalVisible(true));
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting && !busyPayAction) {
        setConfirmModalOpen(false);
        setActivePayment(null);
        setSuccessReceipt(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [checkoutModalOpen, isSubmitting, busyPayAction]);

  const filteredUnits = useMemo(() => {
    if (unitFilter === "ALL") return units;
    if (unitFilter === "VIP") return units.filter((u) => u.zone.roomCategory === "VIP");
    return units.filter((u) => u.consoleType === unitFilter && u.zone.roomCategory !== "VIP");
  }, [units, unitFilter]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.code === unitCode) ?? units[0],
    [units, unitCode],
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.startAt === selectedStartIso) ?? null,
    [slots, selectedStartIso],
  );

  const availableSlotCount = useMemo(
    () => slots.filter((s) => s.state === "AVAILABLE").length,
    [slots],
  );

  const quickDates = useMemo(() => dates.slice(0, 4), [dates]);
  const minDateIso = dates[0]?.iso ?? "";
  const maxDateIso = dates[dates.length - 1]?.iso ?? "";

  const selectedDateObj = useMemo(
    () => (date ? new Date(`${date}T12:00:00+07:00`) : null),
    [date],
  );
  const isSelectedWeekend = useMemo(
    () => (selectedDateObj ? dayTypeOf(selectedDateObj) === "WEEKEND" : false),
    [selectedDateObj],
  );

  const maxAllowedMinutes = selectedSlot
    ? Math.max(MIN_DURATION_MINUTES, Math.floor(selectedSlot.maxMinutes / 30) * 30)
    : 360;

  // Pastikan durasi custom tidak melewati batas slot saat user pindah jam mulai
  useEffect(() => {
    if (!durationPackageId && selectedSlot && durationMinutes > maxAllowedMinutes) {
      setDurationMinutes(maxAllowedMinutes);
    }
  }, [selectedSlot, maxAllowedMinutes, durationMinutes, durationPackageId]);

  const timeWindowLabel = useMemo(() => {
    if (!selectedSlot) return null;
    const start = new Date(selectedSlot.startAt);
    const end = addMinutes(start, durationMinutes);
    return `${formatWibTime(start)} - ${formatWibTime(end)} WIB`;
  }, [selectedSlot, durationMinutes]);

  const zonePackages = useMemo(() => {
    if (!selectedUnit) return [];
    return durationPackages.filter((p) => p.zoneId === selectedUnit.zone.id);
  }, [durationPackages, selectedUnit]);

  useEffect(() => {
    if (selectedUnit && extraControllers > selectedUnit.maxExtraControllers) {
      setExtraControllers(0);
    }
    setDurationPackageId(null);
  }, [unitCode, selectedUnit, extraControllers]);

  useEffect(() => {
    if (!unitCode || !date) return;
    let active = true;
    setLoadingSlots(true);
    setSelectedStartIso("");
    setQuote(null);
    setQuoteError(null);

    getSlotAvailabilityAction({ unitCode, date }).then((res) => {
      if (!active) return;
      setLoadingSlots(false);
      if (!res.success) {
        toast.error(res.error);
        setSlots([]);
        return;
      }
      setSlots(res.data.slots);

      if (initialStartTime) {
        const matched = res.data.slots.find(
          (s) => s.time === initialStartTime && s.state === "AVAILABLE",
        );
        if (matched) {
          setSelectedStartIso(matched.startAt);
          return;
        }
      }
      const firstAvail = res.data.slots.find((s) => s.state === "AVAILABLE");
      if (firstAvail) setSelectedStartIso(firstAvail.startAt);
    });

    return () => {
      active = false;
    };
  }, [unitCode, date, initialStartTime]);

  useEffect(() => {
    if (!unitCode || !selectedStartIso) {
      setQuote(null);
      return;
    }
    let active = true;
    setLoadingQuote(true);
    setQuoteError(null);

    quoteBookingAction({
      unitCode,
      startAt: selectedStartIso,
      durationMinutes,
      durationPackageId,
      extraControllers,
    }).then((res) => {
      if (!active) return;
      setLoadingQuote(false);
      if (!res.success) {
        setQuote(null);
        setQuoteError(res.error);
        return;
      }
      setQuote(res.data.quote);
      setOverlapping(res.data.overlapping ?? null);
      if (durationPackageId && paymentPlan === "BALANCE") {
        setPaymentPlan("FULL");
      }
    });

    return () => {
      active = false;
    };
  }, [unitCode, selectedStartIso, durationMinutes, durationPackageId, extraControllers]);

  const canUseBalance =
    !durationPackageId &&
    quote !== null &&
    quote.balanceMinutesRequired !== null &&
    userBalanceMinutes >= quote.balanceMinutesRequired;

  function handleSelectHourly(mins: number) {
    setDurationPackageId(null);
    setDurationMinutes(mins);
  }

  function handleSelectPackage(pkg: WizardDurationPackage) {
    if (pkg.fixedStartTime) {
      const matched = slots.find(
        (s) => s.time === pkg.fixedStartTime && s.state === "AVAILABLE",
      );
      if (matched) {
        setSelectedStartIso(matched.startAt);
      } else {
        toast.error(`Slot ${pkg.fixedStartTime} WIB untuk paket ini tidak tersedia di tanggal ini.`);
        return;
      }
    }
    setDurationPackageId(pkg.id);
    setDurationMinutes(pkg.durationMinutes);
    if (paymentPlan === "BALANCE") setPaymentPlan("FULL");
  }

  function handlePrimarySubmitClick() {
    if (!selectedUnit || !selectedStartIso || !quote) return;
    if (paymentPlan === "BALANCE") {
      executeBooking();
      return;
    }
    setConfirmModalOpen(true);
  }

  function executeBooking() {
    if (!selectedUnit || !selectedStartIso || !quote) return;

    startSubmit(async () => {
      const res = await createBookingAction({
        unitCode: selectedUnit.code,
        startAt: selectedStartIso,
        durationMinutes,
        durationPackageId,
        extraControllers,
        paymentPlan,
        paymentChannel: paymentPlan === "BALANCE" ? "QRIS" : selectedChannel,
        expectedTotal: quote.totalAmount,
      });

      if (!res.success) {
        toast.error(res.error);
        setConfirmModalOpen(false);
        if (res.code === "SLOT_CONFLICT") {
          const refreshed = await getSlotAvailabilityAction({ unitCode, date });
          if (refreshed.success) setSlots(refreshed.data.slots);
        }
        return;
      }

      if (!res.data.payment) {
        toast.success(`Booking ${res.data.code} terkonfirmasi via Saldo Paket Jam!`);
        router.push(`/bookings/${res.data.bookingId}`);
        return;
      }

      setConfirmModalOpen(false);
      toast.success(`Slot ${res.data.code} terkunci selama 15 menit.`);
      setActivePayment({
        bookingId: res.data.bookingId,
        code: res.data.code,
        paymentId: res.data.payment.paymentId,
        orderId: res.data.payment.orderId,
        amount: res.data.payment.amount,
        instruction: res.data.payment.instruction,
        expiresAt: res.data.payment.expiresAt,
      });
    });
  }

  function handleCopyVa(va: string) {
    navigator.clipboard.writeText(va);
    setCopiedVa(true);
    toast.success("Nomor VA disalin ke clipboard");
    setTimeout(() => setCopiedVa(false), 2000);
  }

  async function handleSyncBookingPayment() {
    if (!activePayment) return;
    setBusyPayAction("sync");
    try {
      const res = await syncPaymentStatusAction({ paymentId: activePayment.paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.paymentStatus === "SETTLED") {
        const receipt = {
          bookingId: activePayment.bookingId,
          code: activePayment.code,
          orderId: activePayment.orderId,
          amount: activePayment.amount,
        };
        setActivePayment(null);
        setSuccessReceipt(receipt);
        router.refresh();
      } else if (
        res.data.paymentStatus === "EXPIRED" ||
        res.data.paymentStatus === "FAILED" ||
        res.data.paymentStatus === "CANCELLED"
      ) {
        toast.error("Pembayaran telah kedaluwarsa atau gagal.");
        setActivePayment(null);
        router.refresh();
      } else {
        toast.info("Pembayaran masih menunggu. Selesaikan transfer lalu cek kembali.");
      }
    } finally {
      setBusyPayAction(null);
    }
  }

  async function handleSimulateBookingPayment() {
    if (!activePayment) return;
    setBusyPayAction("sim");
    try {
      const res = await simulatePaymentSuccessAction({ paymentId: activePayment.paymentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const receipt = {
        bookingId: activePayment.bookingId,
        code: activePayment.code,
        orderId: activePayment.orderId,
        amount: activePayment.amount,
      };
      setActivePayment(null);
      setSuccessReceipt(receipt);
      router.refresh();
    } finally {
      setBusyPayAction(null);
    }
  }

  function closeCheckoutModal() {
    if (isSubmitting || busyPayAction) return;
    const settledBookingId = successReceipt?.bookingId;
    setConfirmModalOpen(false);
    setActivePayment(null);
    setSuccessReceipt(null);
    if (settledBookingId) {
      router.push(`/bookings/${settledBookingId}`);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] items-start">
      <div className="space-y-6">
        {/* LANGKAH 1: Filter Zona di Kanan Atas Header + Toolbar Denah Unit & Spek */}
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36]">
            <div className="flex items-center gap-2 shrink-0">
              <Gamepad2 className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] whitespace-nowrap">
                1. Pilih Unit Konsol
              </h2>
            </div>

            <div
              className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5"
              role="group"
              aria-label="Filter kategori unit"
            >
              {(
                [
                  { id: "ALL", label: "Semua" },
                  { id: "PS4", label: "Reguler PS4" },
                  { id: "PS5", label: "Reguler PS5" },
                  { id: "VIP", label: "Ruang VIP" },
                ] as const
              ).map((f) => {
                const active = unitFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUnitFilter(f.id)}
                    className={`h-9 px-3.5 text-center font-display text-xs font-bold uppercase tracking-[0.06em] border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Bar Aksi Cepat: Unit Terpilih + Modal Denah Unit + Detail Unit (0 nested cards) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#0E1015] px-4 py-3">
              <p className="text-xs text-[#9CA3AF]">
                Unit terpilih:{" "}
                <strong className="font-display font-bold uppercase text-[#F5B800]">
                  {selectedUnit ? `${selectedUnit.code} (${selectedUnit.zone.name})` : "-"}
                </strong>
              </p>
              <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setFloorPlanOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 h-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] px-2.5 sm:px-3 font-display text-xs font-bold uppercase tracking-[0.04em] text-[#F3F4F6] hover:text-[#F5B800] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#F5B800] shrink-0" aria-hidden="true" />
                  <span>Denah Unit</span>
                </button>
                {selectedUnit && (
                  <button
                    type="button"
                    onClick={() => setUnitSpecOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 h-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] px-2.5 sm:px-3 font-display text-xs font-bold uppercase tracking-[0.04em] text-[#F3F4F6] hover:text-[#F5B800] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Spek {selectedUnit.code}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {filteredUnits.map((u) => {
                const active = u.code === unitCode;
                const isVip = u.zone.roomCategory === "VIP";
                const weekdayRate =
                  u.zone.rateRules.find((r) => r.dayType === "WEEKDAY")?.hourlyRate ?? 0;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setUnitCode(u.code)}
                    className={`border p-3.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#F5B800] bg-[#F5B800]/10"
                        : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-display text-sm font-bold uppercase ${
                          active ? "text-[#F5B800]" : "text-[#F3F4F6]"
                        }`}
                      >
                        {u.code}
                      </span>
                      <Badge variant={isVip ? "tournament" : "neutral"}>
                        {isVip ? "VIP" : u.consoleType}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#9CA3AF]">{u.zone.name}</p>
                    <p className="mt-2 text-xs text-[#9CA3AF]">
                      Mulai{" "}
                      <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                        {formatRupiah(weekdayRate)}/jam
                      </span>
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* LANGKAH 2: Pilih Tanggal (Tanpa Scroll Horizontal + Custom Date Picker) & Jam Mulai */}
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#262A36]">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                2. Pilih Tanggal &amp; Jam Mulai (WIB)
              </h2>
            </div>
            {timeWindowLabel && (
              <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums">
                {timeWindowLabel}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Baris Tanggal: 4 Pilihan Cepat (Grid Rapi Tanpa Horizontal Scroll) + Input Tanggal Custom */}
            <div className="grid gap-2.5 xl:grid-cols-[1fr_210px] items-stretch">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {quickDates.map((d) => {
                  const active = d.iso === date;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setDate(d.iso)}
                      className={`border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D]"
                          : "border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#3A4052]"
                      }`}
                    >
                      <span className="block font-display uppercase tracking-[0.04em] truncate">
                        {d.label}
                      </span>
                      <span
                        className={`mt-0.5 block font-mono text-xs ${
                          active ? "text-[#090A0D]/80" : "text-[#9CA3AF]"
                        }`}
                      >
                        {d.isWeekend ? "Weekend" : "Weekday"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <PaddockDatePicker
                value={date}
                min={minDateIso}
                max={maxDateIso}
                isWeekend={isSelectedWeekend}
                onChange={setDate}
              />
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-10 border border-[#262A36] bg-[#191C24] animate-pulse"
                  />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="border border-[#262A36] bg-[#0E1015] p-4 space-y-1 text-left">
                <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Slot Jam Tidak Tersedia
                </h3>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Semua slot pada tanggal ini sudah terisi atau telah lewat. Silakan pilih tanggal
                  atau unit lain.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Jam Mulai ({selectedDateObj ? formatWibDateShort(selectedDateObj) : date})
                  </span>
                  <span className="text-[#9CA3AF]">
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {availableSlotCount}
                    </span>{" "}
                    slot tersedia
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-7">
                  {slots.map((slot) => {
                    const isSelected = slot.startAt === selectedStartIso;
                    const disabled = slot.state !== "AVAILABLE";
                    const bgClass = isSelected
                      ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D] font-bold"
                      : slot.state === "AVAILABLE"
                        ? "border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#F5B800] cursor-pointer"
                        : slot.state === "BOOKED"
                          ? "border-[#262A36] bg-hatch-blocked text-[#9CA3AF] cursor-not-allowed"
                          : slot.state === "TOURNAMENT"
                            ? "border-[#A78BFA]/50 bg-hatch-tournament text-[#D8B4FE] cursor-not-allowed"
                            : "border-[#262A36] bg-[#090A0D] text-[#9CA3AF]/60 cursor-not-allowed";

                    return (
                      <button
                        key={slot.startAt}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedStartIso(slot.startAt)}
                        title={
                          slot.state === "AVAILABLE"
                            ? `Tersedia maks ${formatDurationCompact(slot.maxMinutes)}`
                            : slot.blockedReason ?? slot.state
                        }
                        className={`border py-2.5 text-center font-mono text-xs tabular-nums transition-colors ${bgClass}`}
                      >
                        {slot.time}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#262A36] bg-[#0E1015]" /> Tersedia
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#F5B800] bg-[#F5B800]" /> Dipilih
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#262A36] bg-hatch-blocked" /> Terisi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#A78BFA]/50 bg-hatch-tournament" />{" "}
                    Turnamen
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* LANGKAH 3: Durasi Main (Preset + Custom Stepper) & Ekstra Stik */}
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                3. Durasi Main &amp; Ekstra Stik
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums">
              {formatDurationCompact(durationMinutes)}
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {/* Preset Cepat + Stepper Durasi Custom (kelipatan 30 menit) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                  Tarif Per Jam &amp; Durasi Custom
                </p>
                {selectedSlot && (
                  <span className="text-xs text-[#9CA3AF]">
                    Maks.{" "}
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {formatDurationCompact(maxAllowedMinutes)}
                    </span>{" "}
                    dari jam{" "}
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {selectedSlot.time}
                    </span>
                  </span>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-[1fr_auto] items-stretch">
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_DURATIONS.map((mins) => {
                    const exceeds = selectedSlot ? mins > maxAllowedMinutes : false;
                    const active = !durationPackageId && durationMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        disabled={exceeds}
                        onClick={() => handleSelectHourly(mins)}
                        className={`border h-10 font-mono text-xs tabular-nums transition-colors ${
                          active
                            ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D]"
                            : exceeds
                              ? "border-[#262A36] bg-[#090A0D] text-[#9CA3AF]/50 cursor-not-allowed"
                              : "border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#F5B800] cursor-pointer"
                        }`}
                      >
                        {formatDurationCompact(mins)}
                      </button>
                    );
                  })}
                </div>

                {/* Stepper Durasi Custom — Seragam 1:1 dengan Standar Stepper PadDock */}
                <div className="h-10 w-full sm:w-[152px] border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Kurangi 30 menit"
                    disabled={durationMinutes <= MIN_DURATION_MINUTES}
                    onClick={() =>
                      handleSelectHourly(
                        Math.max(MIN_DURATION_MINUTES, durationMinutes - DURATION_STEP_MINUTES),
                      )
                    }
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap select-none">
                    {formatDurationCompact(durationMinutes)}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah 30 menit"
                    disabled={durationMinutes >= maxAllowedMinutes}
                    onClick={() =>
                      handleSelectHourly(
                        Math.min(maxAllowedMinutes, durationMinutes + DURATION_STEP_MINUTES),
                      )
                    }
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {zonePackages.length > 0 && (
              <div>
                <p className="mb-2.5 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                  Paket Durasi Hemat ({selectedUnit?.zone.name})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {zonePackages.map((pkg) => {
                    const active = durationPackageId === pkg.id;
                    const fixedSlotAvail = pkg.fixedStartTime
                      ? slots.some(
                          (s) => s.time === pkg.fixedStartTime && s.state === "AVAILABLE",
                        )
                      : true;
                    const activeHourlyRate =
                      selectedUnit?.zone.rateRules.find(
                        (r) => r.dayType === (isSelectedWeekend ? "WEEKEND" : "WEEKDAY"),
                      )?.hourlyRate ?? 0;
                    const normalPrice = Math.round((activeHourlyRate * pkg.durationMinutes) / 60);
                    const savings = normalPrice > pkg.price ? normalPrice - pkg.price : 0;

                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={!fixedSlotAvail}
                        onClick={() => handleSelectPackage(pkg)}
                        className={`border p-3.5 text-left transition-colors ${
                          active
                            ? "border-[#F5B800] bg-[#F5B800]/10"
                            : !fixedSlotAvail
                              ? "border-[#262A36] bg-[#090A0D] opacity-55 cursor-not-allowed"
                              : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052] cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold uppercase text-[#F3F4F6]">
                            {pkg.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums">
                            {formatRupiah(pkg.price)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#9CA3AF]">
                            {formatDurationCompact(pkg.durationMinutes)}
                            {pkg.fixedStartTime ? ` (Mulai ${pkg.fixedStartTime} WIB)` : ""}
                          </span>
                          {savings > 0 && (
                            <span className="font-mono text-xs text-[#F5B800] tabular-nums shrink-0">
                              Hemat {formatRupiah(savings)}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedUnit && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#262A36] pt-5">
                <div>
                  <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Ekstra Stik / Controller
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Termasuk {selectedUnit.includedControllers} stik utama · Tambahan{" "}
                    <span className="font-mono text-[#F3F4F6]">
                      {formatRupiah(controllerAddonPrice)}
                    </span>
                    /stik (maks. {selectedUnit.maxExtraControllers})
                  </p>
                </div>
                <div className="h-10 w-full sm:w-[136px] border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Kurangi ekstra stik"
                    disabled={extraControllers <= 0}
                    onClick={() => setExtraControllers((v) => Math.max(0, v - 1))}
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-center font-mono text-xs font-bold text-[#F3F4F6] tabular-nums select-none">
                    {extraControllers}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah ekstra stik"
                    disabled={extraControllers >= selectedUnit.maxExtraControllers}
                    onClick={() =>
                      setExtraControllers((v) => Math.min(selectedUnit.maxExtraControllers, v + 1))
                    }
                    className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* PANEL KANAN STICKY: Ringkasan Booking & Metode Bayar */}
      <aside className="lg:sticky lg:top-20 space-y-4">
        <div className="bg-[#12141A] border border-[#262A36]">
          <div className="px-6 py-4 border-b border-[#262A36]">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Ringkasan Booking
            </h2>
          </div>

          <div className="p-6 space-y-4">
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#9CA3AF]">Unit</dt>
                <dd className="font-mono font-semibold text-[#F3F4F6]">
                  {selectedUnit?.code} ({selectedUnit?.consoleType})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#9CA3AF]">Tanggal</dt>
                <dd className="font-mono text-[#F3F4F6] tabular-nums">
                  {selectedDateObj ? formatWibDateShort(selectedDateObj) : date}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#9CA3AF]">Jam Main</dt>
                <dd className="font-mono text-[#F3F4F6] tabular-nums">
                  {timeWindowLabel ?? "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#9CA3AF]">Durasi</dt>
                <dd className="font-mono text-[#F3F4F6] tabular-nums">
                  {formatDurationCompact(durationMinutes)}
                </dd>
              </div>
            </dl>

            {quoteError ? (
              <div className="flex items-center gap-2.5 border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-3 text-xs text-[#F3F4F6]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#F43F5E]" aria-hidden="true" />
                <span className="leading-snug">{quoteError}</span>
              </div>
            ) : loadingQuote ? (
              <div className="h-24 border border-[#262A36] bg-[#191C24] animate-pulse" />
            ) : quote ? (
              <div className="text-xs">
                <div className="py-3 border-t border-[#1F232E] space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#9CA3AF]">
                      Sewa ({quote.dayType === "WEEKEND" ? "Weekend" : "Weekday"})
                    </span>
                    <span className="font-mono text-[#F3F4F6] tabular-nums">
                      {formatRupiah(quote.rentalAmount)}
                    </span>
                  </div>
                  {quote.addonAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">Ekstra Stik ×{extraControllers}</span>
                      <span className="font-mono text-[#F3F4F6] tabular-nums">
                        {formatRupiah(quote.addonAmount)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="pt-3 border-t border-[#1F232E] flex items-center justify-between text-sm font-bold">
                  <span className="font-display uppercase tracking-[0.04em]">Total</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {formatRupiah(quote.totalAmount)}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Peringatan Soft Overlap jika User Sudah Punya Jadwal di Jam yang Sama */}
            {overlapping && (
              <div className="flex items-start gap-2 border border-[#F5B800]/50 bg-[#F5B800]/10 p-3 text-xs text-[#F3F4F6]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B800]" aria-hidden="true" />
                <span>
                  Kamu sudah punya jadwal di{" "}
                  <strong className="font-mono text-[#F5B800]">{overlapping.unitCode}</strong> pada
                  jam yang sama ({overlapping.code}). Lanjutkan hanya jika memesan unit tambahan
                  untuk rombongan.
                </span>
              </div>
            )}

            {/* Metode Pembayaran */}
            <div className="space-y-2 pt-1">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Metode Pembayaran
              </p>

              <button
                type="button"
                onClick={() => setPaymentPlan("FULL")}
                className={`w-full border p-3 text-left transition-colors cursor-pointer ${
                  paymentPlan === "FULL"
                    ? "border-[#F5B800] bg-[#F5B800]/10"
                    : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#F3F4F6]">
                  <span>Bayar Lunas (QRIS / VA)</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {quote ? formatRupiah(quote.totalAmount) : "-"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9CA3AF] truncate">
                  Lunas instan via QRIS atau Virtual Account.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentPlan("DP")}
                className={`w-full border p-3 text-left transition-colors cursor-pointer ${
                  paymentPlan === "DP"
                    ? "border-[#F5B800] bg-[#F5B800]/10"
                    : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#F3F4F6]">
                  <span>Down Payment ({dpPercent}%)</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {quote ? formatRupiah(quote.dpAmount) : "-"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Sisa {quote ? formatRupiah(quote.totalAmount - quote.dpAmount) : "-"} dilunasi di
                  kasir.
                </p>
              </button>

              <button
                type="button"
                disabled={!canUseBalance}
                onClick={() => setPaymentPlan("BALANCE")}
                className={`w-full border p-3 text-left transition-colors ${
                  paymentPlan === "BALANCE"
                    ? "border-[#F5B800] bg-[#F5B800]/10 cursor-pointer"
                    : !canUseBalance
                      ? "border-[#262A36] bg-[#090A0D] opacity-55 cursor-not-allowed"
                      : "border-[#262A36] bg-[#0E1015] hover:bg-[#191C24] hover:border-[#3A4052] cursor-pointer"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#F3F4F6]">
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                    <span>Saldo Paket Jam</span>
                  </span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {quote?.balanceMinutesRequired != null
                      ? `${quote.balanceMinutesRequired} mnt`
                      : "-"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  {paymentPlan === "BALANCE" && quote?.balanceMinutesRequired != null ? (
                    <span className="font-mono tabular-nums">
                      Saldo: {formatDurationCompact(userBalanceMinutes)} →{" "}
                      <strong className="text-[#F3F4F6]">
                        {formatDurationCompact(
                          Math.max(0, userBalanceMinutes - quote.balanceMinutesRequired),
                        )}
                      </strong>
                    </span>
                  ) : (
                    <>
                      Saldomu: {formatDurationCompact(userBalanceMinutes)}
                      {selectedUnit && selectedUnit.zone.balanceMultiplier > 1
                        ? ` (VIP ×${selectedUnit.zone.balanceMultiplier})`
                        : ""}
                      {durationPackageId ? " (Khusus tarif per jam)" : ""}
                    </>
                  )}
                </p>
              </button>
            </div>
          </div>

          <div className="px-6 pb-6 pt-4 border-t border-[#1F232E]">
            <Button
              type="button"
              variant="primary"
              size="default"
              className="w-full"
              disabled={!quote || Boolean(quoteError) || isSubmitting}
              onClick={handlePrimarySubmitClick}
            >
              {isSubmitting
                ? "Mengunci Slot..."
                : paymentPlan === "BALANCE"
                  ? "Konfirmasi Booking via Saldo"
                  : "Pilih Metode & Bayar"}
            </Button>
          </div>
        </div>

        {/* Info Jaminan Slot */}
        <div className="bg-[#12141A] border border-[#262A36] p-4 flex items-start gap-2.5 text-xs text-[#9CA3AF]">
          <ShieldCheck className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Slot terkunci otomatis 15 menit saat kode pembayaran dibuat. Digital Pass QR terbit
            instan begitu pembayaran terverifikasi.
          </span>
        </div>
      </aside>

      {/* Modal Denah Unit Asli (Memakai Komponen LoungeSeatMap Identik dengan /floor-plan) */}
      <AnimatedOverlay
        open={floorPlanOpen}
        onClose={() => setFloorPlanOpen(false)}
        ariaLabel="Denah Unit Arena PadDock"
        variant="responsive"
        panelClassName="w-full sm:max-w-5xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#262A36] shrink-0">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
              Denah Unit Arena PadDock
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setFloorPlanOpen(false)}
            aria-label="Tutup denah unit"
            className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-[#090A0D]">
          <LoungeSeatMap
            zones={floorPlanZones}
            selectedUnit={unitCode}
            onSelectUnit={(code) => {
              setUnitCode(code);
              setFloorPlanOpen(false);
            }}
          />
        </div>

        <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <p className="text-xs text-[#9CA3AF]">
            Klik unit mana saja di denah untuk langsung memilihnya tanpa menghapus tanggal
            &amp; jam.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="default"
            className="w-full sm:w-auto"
            onClick={() => setFloorPlanOpen(false)}
          >
            Tutup
          </Button>
        </div>
      </AnimatedOverlay>

      {/* Drawer Detail & Spek Unit Asli (Memakai UnitDetailDrawer Identik dengan /floor-plan) */}
      <UnitDetailDrawer
        unitCode={unitSpecOpen && selectedUnit ? selectedUnit.code : null}
        onClose={() => setUnitSpecOpen(false)}
        onSelectUnit={(code) => setUnitCode(code)}
      />

      {/* Modal 3-Tahap Checkout Booking (Identik 100% dengan Paket Jam & Turnamen) */}
      {checkoutModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              successReceipt
                ? "Pembayaran Berhasil"
                : confirmModalOpen
                  ? "Konfirmasi & Metode Bayar"
                  : "Instruksi Pembayaran"
            }
            className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090A0D]/80 transition-opacity duration-150 ${
              modalVisible ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeCheckoutModal}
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
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                  {successReceipt
                    ? "Pembayaran Berhasil"
                    : confirmModalOpen
                      ? "Konfirmasi & Metode Bayar"
                      : "Instruksi Pembayaran"}
                </h2>
                <button
                  type="button"
                  disabled={isSubmitting || Boolean(busyPayAction)}
                  onClick={closeCheckoutModal}
                  aria-label="Tutup dialog"
                  className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {successReceipt ? (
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
                        <strong className="font-mono text-[#F5B800]">{successReceipt.code}</strong>{" "}
                        sudah aktif dan siap digunakan saat check-in.
                      </p>
                    </div>

                    <dl className="bg-[#0E1015] p-4 space-y-2 text-xs text-left">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#9CA3AF] shrink-0">Order ID</dt>
                        <dd className="font-mono text-[#F3F4F6] truncate">
                          {successReceipt.orderId}
                        </dd>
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
                      variant="primary"
                      size="default"
                      className="w-full sm:w-auto"
                      onClick={closeCheckoutModal}
                    >
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                      <span>Buka Digital Pass QR</span>
                    </Button>
                  </div>
                </>
              ) : confirmModalOpen && quote ? (
                <>
                  <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                    <div className="bg-[#0E1015] p-4 space-y-2.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          {selectedUnit?.code} ·{" "}
                          {paymentPlan === "DP" ? `DP ${dpPercent}%` : "Bayar Lunas"}
                        </p>
                        <p className="font-mono text-lg sm:text-xl font-bold text-[#F5B800] tabular-nums whitespace-nowrap shrink-0">
                          {formatRupiah(paymentPlan === "DP" ? quote.dpAmount : quote.totalAmount)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#1F232E] pt-2.5 text-xs">
                        <span className="text-[#9CA3AF]">Jadwal</span>
                        <span className="font-mono text-[#F3F4F6] tabular-nums">
                          {selectedDateObj ? formatWibDateShort(selectedDateObj) : date},{" "}
                          {timeWindowLabel}
                        </span>
                      </div>
                    </div>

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
                      disabled={isSubmitting}
                      onClick={() => setConfirmModalOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="default"
                      className="w-full sm:w-auto"
                      disabled={isSubmitting}
                      onClick={executeBooking}
                    >
                      <span>{isSubmitting ? "Mengunci Slot..." : "Buat Kode Pembayaran"}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </>
              ) : activePayment ? (
                <>
                  <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                    <div className="bg-[#0E1015] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          Booking {activePayment.code}
                        </p>
                        <div className="inline-flex items-center gap-1.5 bg-[#12141A] px-2.5 py-1 shrink-0">
                          <span className="font-display text-xs font-semibold uppercase text-[#9CA3AF]">
                            Batas
                          </span>
                          <CountdownTimer
                            targetIso={activePayment.expiresAt}
                            mode="hold"
                            className="text-xs"
                          />
                        </div>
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
                            onClick={() => handleCopyVa(activePayment.instruction?.vaNumber ?? "")}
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
                          {PAYMENT_STEPS[activePayment.instruction.channel].map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <p className="text-xs text-[#9CA3AF]">
                        Order{" "}
                        <span className="font-mono text-[#F3F4F6]">{activePayment.orderId}</span>{" "}
                        menunggu pembayaran. Klik Cek Status atau Simulasi Lunas untuk melanjutkan.
                      </p>
                    )}
                  </div>

                  <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      disabled={Boolean(busyPayAction)}
                      onClick={handleSyncBookingPayment}
                      className="w-full sm:w-auto"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${busyPayAction === "sync" ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{busyPayAction === "sync" ? "Mengecek..." : "Cek Status"}</span>
                    </Button>
                    {simulatorEnabled && (
                      <Button
                        type="button"
                        variant="primary"
                        size="default"
                        disabled={Boolean(busyPayAction)}
                        onClick={handleSimulateBookingPayment}
                        className="w-full sm:w-auto"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {busyPayAction === "sim" ? "Memproses..." : "Simulasi Lunas (Demo)"}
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
