"use client";

import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Gamepad2,
  Minus,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { SandboxNotice } from "@/components/shared/sandbox-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import {
  createBookingAction,
  getSlotAvailabilityAction,
  quoteBookingAction,
} from "@/server/actions/booking.actions";
import type { BookingQuoteResult } from "@/server/domain/pricing";
import type { SlotItemDto } from "@/server/services/overlap.service";

export interface WizardUnit {
  id: string;
  code: string;
  name: string;
  consoleType: string;
  displaySpec: string;
  capacity: number;
  includedControllers: number;
  maxExtraControllers: number;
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

const HOURLY_OPTIONS = [60, 90, 120, 150, 180, 240, 300, 360];

export function BookingWizard({
  units,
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
    initialDuration && HOURLY_OPTIONS.includes(initialDuration) ? initialDuration : 120,
  );
  const [durationPackageId, setDurationPackageId] = useState<string | null>(null);
  const [extraControllers, setExtraControllers] = useState(0);
  const [paymentPlan, setPaymentPlan] = useState<"FULL" | "DP" | "BALANCE">("FULL");

  const [quote, setQuote] = useState<BookingQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const [isSubmitting, startSubmit] = useTransition();
  const [createdPending, setCreatedPending] = useState<{
    bookingId: string;
    code: string;
    paymentId: string;
    orderId: string;
    amount: number;
    expiresAt: string;
  } | null>(null);

  const selectedUnit = useMemo(
    () => units.find((u) => u.code === unitCode) ?? units[0],
    [units, unitCode],
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.startAt === selectedStartIso) ?? null,
    [slots, selectedStartIso],
  );

  const zonePackages = useMemo(() => {
    if (!selectedUnit) return [];
    return durationPackages.filter((p) => p.zoneId === selectedUnit.zone.id);
  }, [durationPackages, selectedUnit]);

  // Reset extra controllers & package saat unit berubah
  useEffect(() => {
    if (selectedUnit && extraControllers > selectedUnit.maxExtraControllers) {
      setExtraControllers(0);
    }
    setDurationPackageId(null);
  }, [unitCode, selectedUnit, extraControllers]);

  // Muat slot ketersediaan saat unit / tanggal berubah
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

      // Prefill slot dari query param jika tersedia & valid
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

  // Hitung quote dari server saat parameter berubah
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
      // Jika pakai paket durasi dan sebelumnya pilih BALANCE, pindah ke FULL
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
    setDurationPackageId(pkg.id);
    setDurationMinutes(pkg.durationMinutes);
    if (paymentPlan === "BALANCE") setPaymentPlan("FULL");
  }

  function handleSubmit() {
    if (!selectedUnit || !selectedStartIso || !quote) return;

    startSubmit(async () => {
      const res = await createBookingAction({
        unitCode: selectedUnit.code,
        startAt: selectedStartIso,
        durationMinutes,
        durationPackageId,
        extraControllers,
        paymentPlan,
        expectedTotal: quote.totalAmount,
      });

      if (!res.success) {
        toast.error(res.error);
        if (res.code === "SLOT_CONFLICT") {
          // Segarkan slot agar user langsung lihat kondisi terbaru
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

      toast.success(`Slot ${res.data.code} terkunci selama 15 menit. Lanjutkan pembayaran.`);
      setCreatedPending({
        bookingId: res.data.bookingId,
        code: res.data.code,
        paymentId: res.data.payment.paymentId,
        orderId: res.data.payment.orderId,
        amount: res.data.payment.amount,
        expiresAt: res.data.payment.expiresAt,
      });
    });
  }

  if (createdPending) {
    return (
      <div className="space-y-4">
        <Card className="border-l-4 border-l-[#34D399]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 uppercase">
              <CheckCircle2 className="h-5 w-5 text-[#34D399]" />
              Slot Berhasil Dikunci — {createdPending.code}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[#9CA3AF]">
              Unit <span className="font-mono font-semibold text-[#F4F6FA]">{unitCode}</span> sudah
              ditahan untukmu. Selesaikan pembayaran sebelum batas waktu berakhir agar Digital Pass
              QR langsung aktif.
            </p>

            <SandboxNotice
              paymentId={createdPending.paymentId}
              orderId={createdPending.orderId}
              amount={createdPending.amount}
              expiresAtIso={createdPending.expiresAt}
              simulatorEnabled={simulatorEnabled}
              onSettled={() => router.push(`/bookings/${createdPending.bookingId}`)}
            />

            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`/bookings/${createdPending.bookingId}`}>
                <Button variant="secondary" size="sm">
                  Buka Halaman Detail &amp; Digital Pass
                </Button>
              </Link>
              <Link href="/bookings">
                <Button variant="ghost" size="sm">
                  Lihat Semua Booking
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {/* 1. Pilih Unit */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <Gamepad2 className="h-4 w-4 text-[#F5B800]" />
              1. Pilih Unit Konsol
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {units.map((u) => {
                const active = u.code === unitCode;
                const isVip = u.zone.roomCategory === "VIP";
                const weekdayRate =
                  u.zone.rateRules.find((r) => r.dayType === "WEEKDAY")?.hourlyRate ?? 0;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setUnitCode(u.code)}
                    className={`border p-3 text-left transition-colors ${
                      active
                        ? "border-[#F5B800] bg-[#191C24]"
                        : "border-[#232835] bg-[#12141A] hover:border-[#3A4256]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#F4F6FA]">{u.code}</span>
                      <Badge variant={isVip ? "tournament-subtle" : "neutral"}>{u.consoleType}</Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#9CA3AF]">{u.zone.name}</p>
                    <p className="mt-2 font-mono text-xs font-semibold text-[#F5B800] tabular-nums">
                      Mulai {formatRupiah(weekdayRate)}/jam
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* 2. Pilih Tanggal & Jam Mulai */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <Calendar className="h-4 w-4 text-[#F5B800]" />
              2. Pilih Tanggal &amp; Jam Mulai (WIB)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {dates.map((d) => {
                const active = d.iso === date;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setDate(d.iso)}
                    className={`shrink-0 border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D]"
                        : "border-[#232835] bg-[#12141A] text-[#F4F6FA] hover:border-[#3A4256]"
                    }`}
                  >
                    <span className="block uppercase tracking-wider">{d.label}</span>
                    <span
                      className={`mt-0.5 block font-mono text-[10px] ${
                        active ? "text-[#090A0D]/80" : "text-[#9CA3AF]"
                      }`}
                    >
                      {d.isWeekend ? "WEEKEND" : "WEEKDAY"}
                    </span>
                  </button>
                );
              })}
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="h-10 border border-[#232835] bg-[#191C24] animate-pulse" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="border border-[#232835] bg-[#12141A] p-4 text-xs text-[#9CA3AF]">
                Tidak ada slot tersedia untuk tanggal ini.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-7">
                  {slots.map((slot) => {
                    const isSelected = slot.startAt === selectedStartIso;
                    const disabled = slot.state !== "AVAILABLE";
                    const bgClass = isSelected
                      ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D] font-bold"
                      : slot.state === "AVAILABLE"
                        ? "border-[#232835] bg-[#12141A] text-[#F4F6FA] hover:border-[#F5B800]/60"
                        : slot.state === "BOOKED"
                          ? "border-[#232835] bg-hatch-blocked text-[#6B7280] cursor-not-allowed"
                          : slot.state === "TOURNAMENT"
                            ? "border-[#A78BFA]/40 bg-hatch-tournament text-[#A78BFA] cursor-not-allowed"
                            : "border-[#232835] bg-[#0D0F14] text-[#4B5563] cursor-not-allowed";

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
                        className={`border py-2 text-center font-mono text-xs tabular-nums transition-colors ${bgClass}`}
                      >
                        {slot.time}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-4 text-[11px] text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#232835] bg-[#12141A]" /> Tersedia
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#F5B800] bg-[#F5B800]" /> Dipilih
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#232835] bg-hatch-blocked" /> Terisi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 border border-[#A78BFA]/40 bg-hatch-tournament" />{" "}
                    Turnamen
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Pilih Durasi / Paket & Ekstra Stik */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <Clock className="h-4 w-4 text-[#F5B800]" />
              3. Durasi Main &amp; Ekstra Stik
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                TARIF PER JAM
              </p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {HOURLY_OPTIONS.map((mins) => {
                  const exceeds = selectedSlot ? mins > selectedSlot.maxMinutes : false;
                  const active = !durationPackageId && durationMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={exceeds}
                      onClick={() => handleSelectHourly(mins)}
                      className={`border py-2 font-mono text-xs tabular-nums transition-colors ${
                        active
                          ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D]"
                          : exceeds
                            ? "border-[#232835] bg-[#0D0F14] text-[#4B5563] cursor-not-allowed"
                            : "border-[#232835] bg-[#12141A] text-[#F4F6FA] hover:border-[#3A4256]"
                      }`}
                    >
                      {formatDurationCompact(mins)}
                    </button>
                  );
                })}
              </div>
            </div>

            {zonePackages.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                  <Sparkles className="h-3.5 w-3.5 text-[#F5B800]" />
                  PAKET DURASI HEMAT ({selectedUnit?.zone.name})
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {zonePackages.map((pkg) => {
                    const active = durationPackageId === pkg.id;
                    const disabledStartTime = Boolean(
                      pkg.fixedStartTime && selectedSlot && selectedSlot.time !== pkg.fixedStartTime,
                    );
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={disabledStartTime}
                        onClick={() => handleSelectPackage(pkg)}
                        className={`border p-3 text-left transition-colors ${
                          active
                            ? "border-[#F5B800] bg-[#191C24]"
                            : disabledStartTime
                              ? "border-[#232835] bg-[#0D0F14] text-[#4B5563] cursor-not-allowed"
                              : "border-[#232835] bg-[#12141A] hover:border-[#3A4256]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase text-[#F4F6FA]">
                            {pkg.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums">
                            {formatRupiah(pkg.price)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9CA3AF]">
                          {formatDurationCompact(pkg.durationMinutes)}
                          {pkg.fixedStartTime ? ` · Mulai tepat ${pkg.fixedStartTime} WIB` : ""}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ekstra Stik */}
            {selectedUnit && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232835] pt-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#F4F6FA]">
                    Ekstra Stik / Controller
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Sudah termasuk {selectedUnit.includedControllers} stik utama. Tambahan{" "}
                    <span className="font-mono text-[#F4F6FA]">{formatRupiah(controllerAddonPrice)}</span>
                    /stik (maks {selectedUnit.maxExtraControllers}).
                  </p>
                </div>
                <div className="flex items-center border border-[#232835] bg-[#12141A]">
                  <button
                    type="button"
                    aria-label="Kurangi ekstra stik"
                    disabled={extraControllers <= 0}
                    onClick={() => setExtraControllers((v) => Math.max(0, v - 1))}
                    className="flex h-9 w-9 items-center justify-center text-[#F4F6FA] hover:bg-[#191C24] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-bold tabular-nums">
                    {extraControllers}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah ekstra stik"
                    disabled={extraControllers >= selectedUnit.maxExtraControllers}
                    onClick={() =>
                      setExtraControllers((v) => Math.min(selectedUnit.maxExtraControllers, v + 1))
                    }
                    className="flex h-9 w-9 items-center justify-center text-[#F4F6FA] hover:bg-[#191C24] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

          </CardContent>
        </Card>
      </div>

      {/* Ringkasan & Metode Bayar */}
      <div className="space-y-4">
        <Card className="sticky top-6 border-[#232835]">
          <CardHeader className="border-b border-[#232835]">
            <CardTitle className="text-base uppercase">Ringkasan Booking</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Unit</span>
                <span className="font-mono font-semibold text-[#F4F6FA]">
                  {selectedUnit?.code} · {selectedUnit?.consoleType}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Jadwal</span>
                <span className="font-mono text-[#F4F6FA] tabular-nums">
                  {date} {selectedSlot ? `· ${selectedSlot.time} WIB` : ""}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9CA3AF]">Durasi</span>
                <span className="font-mono text-[#F4F6FA] tabular-nums">
                  {formatDurationCompact(durationMinutes)}
                </span>
              </div>
            </div>

            {quoteError ? (
              <div className="flex items-start gap-2 border border-[#F87171]/40 bg-[#F87171]/10 p-3 text-xs text-[#F87171]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{quoteError}</span>
              </div>
            ) : loadingQuote ? (
              <div className="h-24 border border-[#232835] bg-[#191C24] animate-pulse" />
            ) : quote ? (
              <div className="space-y-2 border-t border-[#232835] pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">
                    Sewa ({quote.dayType === "WEEKEND" ? "Weekend" : "Weekday"})
                  </span>
                  <span className="font-mono tabular-nums">{formatRupiah(quote.rentalAmount)}</span>
                </div>
                {quote.addonAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#9CA3AF]">Ekstra Stik ×{extraControllers}</span>
                    <span className="font-mono tabular-nums">{formatRupiah(quote.addonAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#232835] pt-2 text-sm font-bold">
                  <span>TOTAL</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {formatRupiah(quote.totalAmount)}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Metode Pembayaran */}
            <div className="space-y-2 border-t border-[#232835] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                METODE PEMBAYARAN
              </p>

              <button
                type="button"
                onClick={() => setPaymentPlan("FULL")}
                className={`w-full border p-2.5 text-left transition-colors ${
                  paymentPlan === "FULL"
                    ? "border-[#F5B800] bg-[#191C24]"
                    : "border-[#232835] bg-[#12141A] hover:border-[#3A4256]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Bayar Lunas (Midtrans)</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {quote ? formatRupiah(quote.totalAmount) : "—"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  QRIS / VA / E-Wallet. Langsung lunas saat check-in.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentPlan("DP")}
                className={`w-full border p-2.5 text-left transition-colors ${
                  paymentPlan === "DP"
                    ? "border-[#F5B800] bg-[#191C24]"
                    : "border-[#232835] bg-[#12141A] hover:border-[#3A4256]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Down Payment ({dpPercent}%)</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {quote ? formatRupiah(quote.dpAmount) : "—"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Sisa {quote ? formatRupiah(quote.totalAmount - quote.dpAmount) : "—"} dilunasi di
                  kasir.
                </p>
              </button>

              <button
                type="button"
                disabled={!canUseBalance}
                onClick={() => setPaymentPlan("BALANCE")}
                className={`w-full border p-2.5 text-left transition-colors ${
                  paymentPlan === "BALANCE"
                    ? "border-[#34D399] bg-[#191C24]"
                    : !canUseBalance
                      ? "border-[#232835] bg-[#0D0F14] opacity-55 cursor-not-allowed"
                      : "border-[#232835] bg-[#12141A] hover:border-[#3A4256]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-[#34D399]" />
                    Saldo Paket Jam
                  </span>
                  <span className="font-mono text-[#34D399] tabular-nums">
                    {quote?.balanceMinutesRequired != null
                      ? `${quote.balanceMinutesRequired} mnt`
                      : "—"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Saldomu: {formatDurationCompact(userBalanceMinutes)}
                  {selectedUnit && selectedUnit.zone.balanceMultiplier > 1
                    ? ` (VIP ×${selectedUnit.zone.balanceMultiplier})`
                    : ""}
                  {durationPackageId ? " · Tidak berlaku untuk paket durasi" : ""}
                </p>
              </button>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full"
              disabled={!quote || Boolean(quoteError) || isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting
                ? "Mengunci Slot..."
                : paymentPlan === "BALANCE"
                  ? "Konfirmasi Booking via Saldo"
                  : "Kunci Slot & Lanjut Bayar"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
