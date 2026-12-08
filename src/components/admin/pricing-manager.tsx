"use client";

import {
  Clock,
  Minus,
  Pencil,
  Plus,
  Save,
  Settings,
  SlidersHorizontal,
  Ticket,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDurationMinutes, formatRupiah } from "@/lib/money";
import {
  updateBusinessSettingsAction,
  updateZoneMultiplierAction,
  upsertDurationPackageAction,
  upsertPrepaidPackageAction,
  upsertRateRulesAction,
} from "@/server/actions/admin-catalog.actions";

interface PricingZone {
  id: string;
  code: string;
  name: string;
  roomCategory: "REGULAR" | "VIP";
  balanceMultiplier: number;
  weekdayRate: number;
  weekendRate: number;
}

interface DurationPkgItem {
  id: string;
  name: string;
  zoneId: string;
  dayRule: "ANY" | "WEEKDAY" | "WEEKEND";
  durationMinutes: number;
  price: number;
  fixedStartTime: string | null;
  isOvernight: boolean;
  isActive: boolean;
  zone: { id: string; name: string; code: string };
}

interface PrepaidPkgItem {
  id: string;
  name: string;
  minutes: number;
  price: number;
  sortOrder: number;
  isActive: boolean;
}

interface SettingItem {
  loungeName: string;
  loungeAddress: string;
  loungePhone: string;
  openTime: string;
  closeTime: string;
  overnightEndTime: string;
  holdMinutes: number;
  dpPercent: number;
  cancelCutoffHours: number;
  graceMinutes: number;
  warningMinutes: number;
  overtimeGraceMinutes: number;
  overtimeBlockMinutes: number;
}

function formatIdrDigits(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return Math.round(value).toLocaleString("id-ID");
}

function parseIdrDigits(raw: string): number {
  const clean = raw.replace(/\D/g, "");
  return clean ? Number(clean) : 0;
}

function dayRuleLabel(rule: "ANY" | "WEEKDAY" | "WEEKEND"): string {
  if (rule === "WEEKDAY") return "Weekday";
  if (rule === "WEEKEND") return "Weekend";
  return "Semua Hari";
}

function RupiahInput({
  id,
  value,
  onChange,
  className = "",
}: {
  id?: string;
  value: number;
  onChange: (next: number) => void;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#9CA3AF]">
        Rp
      </span>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={formatIdrDigits(value)}
        onChange={(e) => onChange(parseIdrDigits(e.target.value))}
        className="h-10 pl-11 font-mono text-sm font-bold tabular-nums"
      />
    </div>
  );
}

function StepperControl({
  value,
  display,
  min,
  max,
  step = 1,
  ariaLabel,
  onChange,
}: {
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  ariaLabel: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, Number((value - step).toFixed(2))))}
        aria-label={`Kurangi ${ariaLabel}`}
        className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums text-center truncate select-none">
        {display}
      </span>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, Number((value + step).toFixed(2))))}
        aria-label={`Tambah ${ariaLabel}`}
        className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function PricingManager({
  zones,
  durationPackages,
  prepaidPackages,
  setting,
}: {
  zones: PricingZone[];
  durationPackages: DurationPkgItem[];
  prepaidPackages: PrepaidPkgItem[];
  setting: SettingItem | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [pkgTab, setPkgTab] = useState<"duration" | "prepaid">("duration");
  const [durZoneFilter, setDurZoneFilter] = useState<string>("ALL");

  // Dialogs
  const [ratesModalOpen, setRatesModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"rates" | "settings" | null>(null);

  const [rates, setRates] = useState(
    zones.map((z) => ({
      zoneId: z.id,
      name: z.name,
      roomCategory: z.roomCategory,
      weekdayRate: z.weekdayRate,
      weekendRate: z.weekendRate,
      balanceMultiplier: z.balanceMultiplier,
    })),
  );

  const [bizForm, setBizForm] = useState<SettingItem>(
    setting ?? {
      loungeName: "PadDock Gaming Lounge",
      loungeAddress: "Jl. Kemang Raya No. 48, Jakarta Selatan",
      loungePhone: "021-7991-4800",
      openTime: "10:00",
      closeTime: "24:00",
      overnightEndTime: "06:00",
      holdMinutes: 15,
      dpPercent: 50,
      cancelCutoffHours: 2,
      graceMinutes: 15,
      warningMinutes: 10,
      overtimeGraceMinutes: 5,
      overtimeBlockMinutes: 15,
    },
  );

  const [durModal, setDurModal] = useState(false);
  const [durForm, setDurForm] = useState({
    id: undefined as string | undefined,
    name: "",
    zoneId: zones[0]?.id ?? "",
    dayRule: "ANY" as "ANY" | "WEEKDAY" | "WEEKEND",
    durationMinutes: 180,
    price: 30_000,
    fixedStartTime: "",
    isOvernight: false,
    isActive: true,
  });

  const [prepModal, setPrepModal] = useState(false);
  const [prepForm, setPrepForm] = useState({
    id: undefined as string | undefined,
    name: "",
    minutes: 300,
    price: 50_000,
    sortOrder: 0,
    isActive: true,
  });

  const zoneMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);

  const filteredDurationPackages = useMemo(() => {
    if (durZoneFilter === "ALL") return durationPackages;
    return durationPackages.filter((p) => p.zoneId === durZoneFilter);
  }, [durationPackages, durZoneFilter]);

  function openRatesDialog() {
    setRates(
      zones.map((z) => ({
        zoneId: z.id,
        name: z.name,
        roomCategory: z.roomCategory,
        weekdayRate: z.weekdayRate,
        weekendRate: z.weekendRate,
        balanceMultiplier: z.balanceMultiplier,
      })),
    );
    setRatesModalOpen(true);
  }

  function executeSaveRateMatrix() {
    startTransition(async () => {
      const rules = rates.flatMap((r) => [
        { zoneId: r.zoneId, dayType: "WEEKDAY" as const, hourlyRate: r.weekdayRate },
        { zoneId: r.zoneId, dayType: "WEEKEND" as const, hourlyRate: r.weekendRate },
      ]);
      const res = await upsertRateRulesAction({ rules });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      for (const r of rates) {
        const mRes = await updateZoneMultiplierAction({
          zoneId: r.zoneId,
          balanceMultiplier: r.balanceMultiplier,
        });
        if (!mRes.success) {
          toast.error(mRes.error);
          return;
        }
      }
      setConfirmAction(null);
      setRatesModalOpen(false);
      toast.success("Tarif zona & rasio pemotongan saldo disimpan.");
      router.refresh();
    });
  }

  function executeSaveSettings() {
    startTransition(async () => {
      const res = await updateBusinessSettingsAction(bizForm);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setConfirmAction(null);
      setSettingsModalOpen(false);
      toast.success("Parameter operasional bisnis diperbarui.");
      router.refresh();
    });
  }

  function openCreateDur() {
    const defaultZone = zones[0];
    setDurForm({
      id: undefined,
      name: "",
      zoneId: defaultZone?.id ?? "",
      dayRule: "ANY",
      durationMinutes: 180,
      price: defaultZone ? Math.round(defaultZone.weekdayRate * 3 * 0.85) : 30_000,
      fixedStartTime: "",
      isOvernight: false,
      isActive: true,
    });
    setDurModal(true);
  }

  function openEditDur(pkg: DurationPkgItem) {
    setDurForm({
      id: pkg.id,
      name: pkg.name,
      zoneId: pkg.zoneId,
      dayRule: pkg.dayRule,
      durationMinutes: pkg.durationMinutes,
      price: pkg.price,
      fixedStartTime: pkg.fixedStartTime ?? "",
      isOvernight: pkg.isOvernight,
      isActive: pkg.isActive,
    });
    setDurModal(true);
  }

  function handleSaveDur(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertDurationPackageAction({
        ...durForm,
        fixedStartTime: durForm.fixedStartTime || null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Paket durasi hemat disimpan.");
      setDurModal(false);
      router.refresh();
    });
  }

  function openCreatePrep() {
    setPrepForm({
      id: undefined,
      name: "",
      minutes: 300,
      price: 50_000,
      sortOrder: prepaidPackages.length + 1,
      isActive: true,
    });
    setPrepModal(true);
  }

  function openEditPrep(pkg: PrepaidPkgItem) {
    setPrepForm({
      id: pkg.id,
      name: pkg.name,
      minutes: pkg.minutes,
      price: pkg.price,
      sortOrder: pkg.sortOrder,
      isActive: pkg.isActive,
    });
    setPrepModal(true);
  }

  function handleSavePrep(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertPrepaidPackageAction(prepForm);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Paket deposit jam disimpan.");
      setPrepModal(false);
      router.refresh();
    });
  }

  // Kalkulasi live untuk Dialog Paket Durasi
  const selectedDurZone = zoneMap.get(durForm.zoneId) ?? zones[0];
  const durHours = Math.max(1, durForm.durationMinutes / 60);
  const normalDurRefRate = selectedDurZone
    ? durForm.dayRule === "WEEKEND"
      ? selectedDurZone.weekendRate
      : selectedDurZone.weekdayRate
    : 0;
  const normalDurTotal = Math.round(normalDurRefRate * durHours);
  const durSavings = normalDurTotal - durForm.price;
  const durSavingsPct = normalDurTotal > 0 ? Math.round((durSavings / normalDurTotal) * 100) : 0;
  const durEffectivePerHour = Math.round(durForm.price / durHours);

  // Kalkulasi live untuk Dialog Paket Deposit
  const prepHours = Math.max(1, prepForm.minutes / 60);
  const prepEffectivePerHour = Math.round(prepForm.price / prepHours);
  const vipZoneRef = zones.find((z) => z.roomCategory === "VIP");
  const vipMult = vipZoneRef?.balanceMultiplier ?? 2;
  const prepVipHours = Number((prepHours / vipMult).toFixed(1));

  return (
    <div className="space-y-7">
      {/* Header + 2 Tombol Konfigurasi Utama (tanpa border-b berlebih) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Tarif &amp; Paket
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Tarif per jam, katalog paket hemat, deposit jam, dan parameter operasional lounge.
          </p>
        </div>
      </div>

      {/* PRIORITAS 1: Matriks Tarif Sewa Per Jam (Tabel Perbandingan Langsung — Mudah Discan) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Tarif Sewa Per Jam
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Perubahan tarif hanya berlaku untuk booking baru; booking lama tetap memakai snapshot harga.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            onClick={openRatesDialog}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atur Tarif Zona</span>
          </Button>
        </div>

        {/* Desktop Matrix Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                <th className="px-5 py-3">Zona Arena</th>
                <th className="px-5 py-3 text-right">Weekday / Jam</th>
                <th className="px-5 py-3 text-right">Weekend / Jam</th>
                <th className="px-5 py-3 text-right">Potongan Saldo Jam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F232E] text-sm">
              {zones.map((z) => {
                const cutMinutes = Math.round(60 * z.balanceMultiplier);
                return (
                  <tr key={z.id} className="hover:bg-[#191C24] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                          {z.name}
                        </span>
                        {z.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-[#F3F4F6] tabular-nums">
                      {formatRupiah(z.weekdayRate)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-[#F5B800] tabular-nums">
                      {formatRupiah(z.weekendRate)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-[#D1D5DB] tabular-nums">
                      {z.balanceMultiplier}× ({cutMinutes} mnt/jam)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Compact List */}
        <div className="md:hidden divide-y divide-[#1F232E]">
          {zones.map((z) => {
            const cutMinutes = Math.round(60 * z.balanceMultiplier);
            return (
              <div key={z.id} className="px-4 py-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#F3F4F6] truncate">
                      {z.name}
                    </span>
                    {z.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                  </div>
                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums shrink-0">
                    Saldo {z.balanceMultiplier}× ({cutMinutes}m)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Weekday / Jam</p>
                    <p className="font-mono text-sm font-bold text-[#F3F4F6] tabular-nums mt-0.5">
                      {formatRupiah(z.weekdayRate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Weekend / Jam</p>
                    <p className="font-mono text-sm font-bold text-[#F5B800] tabular-nums mt-0.5">
                      {formatRupiah(z.weekendRate)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PRIORITAS 2: Katalog Paket (Tab Switcher Durasi vs Deposit + Tabel Operasional Ringkas) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        {/* Header Workspace Paket: Tab Switcher + CTA Kontekstual */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="grid grid-cols-2 sm:inline-grid sm:grid-cols-2 gap-1.5"
            role="tablist"
            aria-label="Kategori paket"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pkgTab === "duration"}
              onClick={() => setPkgTab("duration")}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-2 font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                pkgTab === "duration"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Paket Durasi ({durationPackages.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pkgTab === "prepaid"}
              onClick={() => setPkgTab("prepaid")}
              className={`h-9 px-3.5 border inline-flex items-center justify-center gap-2 font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                pkgTab === "prepaid"
                  ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                  : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Deposit Jam ({prepaidPackages.length})</span>
            </button>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            onClick={pkgTab === "duration" ? openCreateDur : openCreatePrep}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pkgTab === "duration" ? "Tambah Paket Durasi" : "Tambah Deposit Jam"}</span>
          </Button>
        </div>

        {/* TAB 1: Paket Durasi Hemat */}
        {pkgTab === "duration" && (
          <div>
            {/* Filter Zona */}
            <div className="px-4 sm:px-5 py-3 border-b border-[#1F232E]">
              <div
                className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5"
                role="group"
                aria-label="Filter zona paket durasi"
              >
                <button
                  type="button"
                  onClick={() => setDurZoneFilter("ALL")}
                  className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer whitespace-nowrap transition-colors ${
                    durZoneFilter === "ALL"
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  Semua Zona
                </button>
                {zones.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setDurZoneFilter(z.id)}
                    className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer whitespace-nowrap transition-colors ${
                      durZoneFilter === z.id
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {z.name}
                  </button>
                ))}
              </div>
            </div>

            {filteredDurationPackages.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <Ticket className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    {durZoneFilter !== "ALL"
                      ? "Paket Durasi Tidak Ditemukan"
                      : "Belum Ada Paket Durasi"}
                  </h3>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    {durZoneFilter !== "ALL"
                      ? "Tidak ada paket durasi yang cocok dengan zona yang dipilih."
                      : "Tambahkan paket durasi hemat atau paket begadang untuk mulai menjual paket."}
                  </p>
                </div>
                {durZoneFilter !== "ALL" && (
                  <div className="pt-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setDurZoneFilter("ALL")}
                    >
                      Reset Filter
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="px-5 py-3">Nama Paket</th>
                        <th className="px-5 py-3">Zona &amp; Jadwal</th>
                        <th className="px-5 py-3">Durasi</th>
                        <th className="px-5 py-3 text-right">Harga Paket</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E] text-sm">
                      {filteredDurationPackages.map((p) => {
                        const z = zoneMap.get(p.zoneId);
                        const hrs = Math.max(1, p.durationMinutes / 60);
                        const effPerHour = Math.round(p.price / hrs);
                        const baseRef = z
                          ? (p.dayRule === "WEEKEND" ? z.weekendRate : z.weekdayRate) * hrs
                          : 0;
                        const savePct =
                          baseRef > p.price ? Math.round(((baseRef - p.price) / baseRef) * 100) : 0;

                        return (
                          <tr
                            key={p.id}
                            className={`hover:bg-[#191C24] transition-colors ${
                              p.isActive ? "" : "opacity-55"
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#F3F4F6]">
                                  {p.name}
                                </span>
                                {p.isOvernight && <Badge variant="tournament">BEGADANG</Badge>}
                                {!p.isActive && <Badge variant="neutral">NONAKTIF</Badge>}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-[#9CA3AF]">
                              <span className="text-[#D1D5DB] font-medium">{p.zone.name}</span>
                              <span className="ml-2">{dayRuleLabel(p.dayRule)}</span>
                              {p.fixedStartTime && (
                                <span className="ml-2 font-mono tabular-nums">
                                  Mulai {p.fixedStartTime}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-[#D1D5DB] tabular-nums">
                              {formatDurationMinutes(p.durationMinutes)}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <p className="font-mono text-sm font-bold text-[#F5B800] tabular-nums">
                                {formatRupiah(p.price)}
                              </p>
                              <p className="font-mono text-xs text-[#9CA3AF] tabular-nums mt-0.5">
                                {formatRupiah(effPerHour)}/jam
                                {savePct > 0 && (
                                  <span className="ml-2 font-bold text-[#38B764]">
                                    Hemat {savePct}%
                                  </span>
                                )}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => openEditDur(p)}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile List */}
                <div className="md:hidden divide-y divide-[#1F232E]">
                  {filteredDurationPackages.map((p) => {
                    const z = zoneMap.get(p.zoneId);
                    const hrs = Math.max(1, p.durationMinutes / 60);
                    const effPerHour = Math.round(p.price / hrs);
                    const baseRef = z
                      ? (p.dayRule === "WEEKEND" ? z.weekendRate : z.weekdayRate) * hrs
                      : 0;
                    const savePct =
                      baseRef > p.price ? Math.round(((baseRef - p.price) / baseRef) * 100) : 0;

                    return (
                      <div
                        key={p.id}
                        className={`px-4 py-3.5 space-y-2.5 ${p.isActive ? "" : "opacity-55"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[#F3F4F6]">
                                {p.name}
                              </span>
                              {p.isOvernight && <Badge variant="tournament">BEGADANG</Badge>}
                              {!p.isActive && <Badge variant="neutral">NONAKTIF</Badge>}
                            </div>
                            <p className="text-xs text-[#9CA3AF]">
                              {p.zone.name} — {dayRuleLabel(p.dayRule)}
                              {p.fixedStartTime ? ` (${p.fixedStartTime})` : ""}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-[#F5B800] tabular-nums shrink-0">
                            {formatRupiah(p.price)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono tabular-nums">
                            <span className="text-[#D1D5DB]">
                              {formatDurationMinutes(p.durationMinutes)}
                            </span>
                            <span className="text-[#9CA3AF]">{formatRupiah(effPerHour)}/jam</span>
                            {savePct > 0 && (
                              <span className="font-bold text-[#38B764]">Hemat {savePct}%</span>
                            )}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openEditDur(p)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: Paket Deposit Jam */}
        {pkgTab === "prepaid" && (
          <div>
            {prepaidPackages.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <Clock className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Belum Ada Paket Deposit Jam
                  </h3>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    Tambahkan paket deposit jam agar pelanggan bisa top-up saldo bermain.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="px-5 py-3">Nama Paket</th>
                        <th className="px-5 py-3">Saldo Jam</th>
                        <th className="px-5 py-3 text-right">Tarif Efektif (1×)</th>
                        <th className="px-5 py-3 text-right">Harga Jual</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E] text-sm">
                      {prepaidPackages.map((p) => {
                        const hrs = Math.max(1, p.minutes / 60);
                        const effRate = Math.round(p.price / hrs);
                        return (
                          <tr
                            key={p.id}
                            className={`hover:bg-[#191C24] transition-colors ${
                              p.isActive ? "" : "opacity-55"
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#F3F4F6]">
                                  {p.name}
                                </span>
                                {!p.isActive && <Badge variant="neutral">NONAKTIF</Badge>}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-[#9CA3AF]">
                              <span className="font-mono font-semibold text-[#D1D5DB] tabular-nums">
                                {formatDurationMinutes(p.minutes)} ({p.minutes} mnt)
                              </span>
                              <span className="ml-2">Tanpa kedaluwarsa</span>
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-[#D1D5DB] tabular-nums">
                              {formatRupiah(effRate)}/jam
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-sm font-bold text-[#38B764] tabular-nums">
                              {formatRupiah(p.price)}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => openEditPrep(p)}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile List */}
                <div className="md:hidden divide-y divide-[#1F232E]">
                  {prepaidPackages.map((p) => {
                    const hrs = Math.max(1, p.minutes / 60);
                    const effRate = Math.round(p.price / hrs);
                    return (
                      <div
                        key={p.id}
                        className={`px-4 py-3.5 space-y-2.5 ${p.isActive ? "" : "opacity-55"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[#F3F4F6]">
                                {p.name}
                              </span>
                              {!p.isActive && <Badge variant="neutral">NONAKTIF</Badge>}
                            </div>
                            <p className="text-xs text-[#9CA3AF]">
                              <span className="font-mono tabular-nums">
                                {formatDurationMinutes(p.minutes)} ({p.minutes} mnt)
                              </span>{" "}
                              tanpa kedaluwarsa
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-[#38B764] tabular-nums shrink-0">
                            {formatRupiah(p.price)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-[#9CA3AF] tabular-nums">
                            Efektif <strong className="text-[#D1D5DB]">{formatRupiah(effRate)}/jam</strong>
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openEditPrep(p)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* PRIORITAS 3: Parameter Operasional Lounge (Specification Strip 4 Kolom Simetris) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Parameter Operasional
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              {bizForm.loungeName} ({bizForm.loungePhone})
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            onClick={() => setSettingsModalOpen(true)}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ubah Parameter</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#1F232E]">
          <div className="p-4 sm:p-5 space-y-1">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Jam Operasional
            </p>
            <p className="font-mono text-base sm:text-lg font-bold text-[#F3F4F6] tabular-nums">
              {bizForm.openTime} - {bizForm.closeTime}
            </p>
            <p className="text-xs text-[#9CA3AF]">
              Begadang s.d. <span className="font-mono text-[#D1D5DB]">{bizForm.overnightEndTime} WIB</span>
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              DP Booking
            </p>
            <p className="font-mono text-base sm:text-lg font-bold text-[#F5B800] tabular-nums">
              {bizForm.dpPercent}%
            </p>
            <p className="text-xs text-[#9CA3AF]">Minimal uang muka online</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Hold Pembayaran
            </p>
            <p className="font-mono text-base sm:text-lg font-bold text-[#F3F4F6] tabular-nums">
              {bizForm.holdMinutes} mnt
            </p>
            <p className="text-xs text-[#9CA3AF]">Batas bayar sebelum batal</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Grace No-Show
            </p>
            <p className="font-mono text-base sm:text-lg font-bold text-[#F3F4F6] tabular-nums">
              {bizForm.graceMinutes} mnt
            </p>
            <p className="text-xs text-[#9CA3AF]">Toleransi keterlambatan</p>
          </div>
        </div>
      </section>

      {/* DIALOG 1: Atur Matriks Tarif Zona & Pemotongan Saldo (Chrome seragam bg-[#12141A]) */}
      <AnimatedOverlay
        open={ratesModalOpen}
        onClose={() => !isPending && setRatesModalOpen(false)}
        ariaLabel="Atur Tarif Zona & Pemotongan Saldo"
        variant="responsive"
        panelClassName="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Atur Tarif Zona &amp; Pemotongan Saldo
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Potongan Saldo menentukan berapa menit saldo paket terpotong per 1 jam bermain.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setRatesModalOpen(false)}
            aria-label="Tutup"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 divide-y divide-[#1F232E]">
          {rates.map((r, idx) => (
            <div key={r.zoneId} className="py-4 first:pt-0 last:pb-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                    {r.name}
                  </span>
                  {r.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                </div>
                <span className="text-xs text-[#9CA3AF]">
                  1 jam main = potong{" "}
                  <strong className="font-mono text-[#D1D5DB] tabular-nums">
                    {Math.round(60 * r.balanceMultiplier)} mnt
                  </strong>{" "}
                  saldo
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Weekday / Jam</Label>
                  <RupiahInput
                    value={r.weekdayRate}
                    onChange={(val) => {
                      const next = [...rates];
                      next[idx] = { ...r, weekdayRate: val };
                      setRates(next);
                    }}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Weekend / Jam</Label>
                  <RupiahInput
                    value={r.weekendRate}
                    onChange={(val) => {
                      const next = [...rates];
                      next[idx] = { ...r, weekendRate: val };
                      setRates(next);
                    }}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="mb-0">Potongan Saldo Jam</Label>
                  <StepperControl
                    value={r.balanceMultiplier}
                    display={`${r.balanceMultiplier}× (${Math.round(60 * r.balanceMultiplier)}m)`}
                    min={0.5}
                    max={5}
                    step={0.5}
                    ariaLabel={`Potongan saldo ${r.name}`}
                    onChange={(val) => {
                      const next = [...rates];
                      next[idx] = { ...r, balanceMultiplier: val };
                      setRates(next);
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            onClick={() => setRatesModalOpen(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            className="w-full sm:w-auto"
            disabled={isPending}
            onClick={() => setConfirmAction("rates")}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Simpan Tarif</span>
          </Button>
        </div>
      </AnimatedOverlay>

      {/* DIALOG 2: Parameter Operasional Global */}
      <AnimatedOverlay
        open={settingsModalOpen}
        onClose={() => !isPending && setSettingsModalOpen(false)}
        ariaLabel="Parameter Operasional Global"
        variant="responsive"
        panelClassName="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Parameter Operasional Global
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Identitas lounge, jam operasional, aturan DP, dan toleransi keterlambatan.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setSettingsModalOpen(false)}
            aria-label="Tutup"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-name" className="mb-0">
                Nama Lounge
              </Label>
              <Input
                id="s-name"
                value={bizForm.loungeName}
                onChange={(e) => setBizForm({ ...bizForm, loungeName: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-phone" className="mb-0">
                Telepon / WhatsApp Lounge
              </Label>
              <Input
                id="s-phone"
                className="font-mono"
                value={bizForm.loungePhone}
                onChange={(e) => setBizForm({ ...bizForm, loungePhone: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="s-addr" className="mb-0">
                Alamat Lounge
              </Label>
              <Input
                id="s-addr"
                value={bizForm.loungeAddress}
                onChange={(e) => setBizForm({ ...bizForm, loungeAddress: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t border-[#1F232E] pt-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-open" className="mb-0">
                Jam Buka (WIB)
              </Label>
              <Input
                id="s-open"
                className="font-mono"
                value={bizForm.openTime}
                onChange={(e) => setBizForm({ ...bizForm, openTime: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-close" className="mb-0">
                Jam Tutup (WIB)
              </Label>
              <Input
                id="s-close"
                className="font-mono"
                value={bizForm.closeTime}
                onChange={(e) => setBizForm({ ...bizForm, closeTime: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-overnight" className="mb-0">
                Batas Begadang
              </Label>
              <Input
                id="s-overnight"
                className="font-mono"
                value={bizForm.overnightEndTime}
                onChange={(e) => setBizForm({ ...bizForm, overnightEndTime: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="mb-0">DP Booking (%)</Label>
              <StepperControl
                value={bizForm.dpPercent}
                display={`${bizForm.dpPercent}%`}
                min={10}
                max={100}
                step={5}
                ariaLabel="Persentase DP booking"
                onChange={(v) => setBizForm({ ...bizForm, dpPercent: v })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="mb-0">Hold Pembayaran</Label>
              <StepperControl
                value={bizForm.holdMinutes}
                display={`${bizForm.holdMinutes} mnt`}
                min={5}
                max={60}
                step={5}
                ariaLabel="Hold pembayaran"
                onChange={(v) => setBizForm({ ...bizForm, holdMinutes: v })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="mb-0">Grace No-Show</Label>
              <StepperControl
                value={bizForm.graceMinutes}
                display={`${bizForm.graceMinutes} mnt`}
                min={5}
                max={60}
                step={5}
                ariaLabel="Grace no-show"
                onChange={(v) => setBizForm({ ...bizForm, graceMinutes: v })}
              />
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            onClick={() => setSettingsModalOpen(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            className="w-full sm:w-auto"
            disabled={isPending}
            onClick={() => setConfirmAction("settings")}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Simpan Parameter</span>
          </Button>
        </div>
      </AnimatedOverlay>

      {/* DIALOG 3: Tambah / Edit Paket Durasi Hemat */}
      <AnimatedOverlay
        open={durModal}
        onClose={() => !isPending && setDurModal(false)}
        ariaLabel={durForm.id ? "Edit Paket Durasi" : "Tambah Paket Durasi"}
        variant="responsive"
        panelClassName="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between shrink-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            {durForm.id ? "Edit Paket Durasi" : "Tambah Paket Durasi"}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setDurModal(false)}
            aria-label="Tutup modal paket durasi"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSaveDur} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
            <div className="flex flex-col gap-2">
              <Label className="mb-0">Zona Arena</Label>
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(zones.length, 3)}, minmax(0, 1fr))`,
                }}
              >
                {zones.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setDurForm({ ...durForm, zoneId: z.id })}
                    className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer truncate ${
                      durForm.zoneId === z.id
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {z.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="d-name" className="mb-0">
                Nama Paket
              </Label>
              <Input
                id="d-name"
                required
                placeholder="Misal: Paket 3 Jam PS5"
                value={durForm.name}
                onChange={(e) => setDurForm({ ...durForm, name: e.target.value })}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="mb-0">Aturan Hari</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "ANY", label: "Semua Hari" },
                    { id: "WEEKDAY", label: "Weekday" },
                    { id: "WEEKEND", label: "Weekend" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDurForm({ ...durForm, dayRule: opt.id })}
                    className={`h-9 px-2.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                      durForm.dayRule === opt.id
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label className="mb-0">Durasi Main</Label>
                <StepperControl
                  value={durForm.durationMinutes}
                  display={formatDurationMinutes(durForm.durationMinutes)}
                  min={60}
                  max={720}
                  step={60}
                  ariaLabel="Durasi paket"
                  onChange={(v) => setDurForm({ ...durForm, durationMinutes: v })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="d-price" className="mb-0">
                  Harga Paket
                </Label>
                <RupiahInput
                  id="d-price"
                  value={durForm.price}
                  onChange={(v) => setDurForm({ ...durForm, price: v })}
                />
              </div>
            </div>

            {/* Live Simulasi Hemat vs Tarif Normal (Flat recessed, 0 nested border) */}
            <div className="bg-[#0E1015] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Tarif Normal ({durHours} jam)</span>
                <span className="font-mono text-[#D1D5DB] tabular-nums">
                  {formatRupiah(normalDurTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Tarif Efektif Paket</span>
                <span className="font-mono text-[#F5B800] font-bold tabular-nums">
                  {formatRupiah(durEffectivePerHour)}/jam
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#1F232E] pt-2">
                <span className="text-[#9CA3AF]">Selisih Pelanggan</span>
                {durSavings > 0 ? (
                  <span className="font-mono text-[#38B764] font-bold tabular-nums">
                    Hemat {formatRupiah(durSavings)} ({durSavingsPct}%)
                  </span>
                ) : durSavings < 0 ? (
                  <span className="font-mono text-[#F87171] font-bold tabular-nums">
                    Lebih mahal {formatRupiah(Math.abs(durSavings))}
                  </span>
                ) : (
                  <span className="text-[#9CA3AF]">Sama dengan tarif normal</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="flex flex-col gap-2">
                <Label htmlFor="d-start" className="mb-0">
                  Jam Mulai Tetap (Opsional)
                </Label>
                <Input
                  id="d-start"
                  placeholder="Misal: 22:00"
                  className="font-mono"
                  value={durForm.fixedStartTime}
                  onChange={(e) => setDurForm({ ...durForm, fixedStartTime: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2 pb-1 text-xs text-[#D1D5DB]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={durForm.isOvernight}
                    onChange={(e) => setDurForm({ ...durForm, isOvernight: e.target.checked })}
                    className="h-4 w-4 accent-[#F5B800]"
                  />
                  <span>Paket Begadang (lintas 24:00)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={durForm.isActive}
                    onChange={(e) => setDurForm({ ...durForm, isActive: e.target.checked })}
                    className="h-4 w-4 accent-[#F5B800]"
                  />
                  <span>Aktif dijual ke pelanggan</span>
                </label>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setDurModal(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Paket"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* DIALOG 4: Tambah / Edit Paket Deposit Jam */}
      <AnimatedOverlay
        open={prepModal}
        onClose={() => !isPending && setPrepModal(false)}
        ariaLabel={prepForm.id ? "Edit Paket Deposit Jam" : "Tambah Paket Deposit Jam"}
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            {prepForm.id ? "Edit Paket Deposit Jam" : "Tambah Paket Deposit Jam"}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setPrepModal(false)}
            aria-label="Tutup modal paket deposit"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSavePrep}>
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-name" className="mb-0">
                Nama Paket Deposit
              </Label>
              <Input
                id="p-name"
                required
                placeholder="Misal: Paket Deposit 5 Jam"
                value={prepForm.name}
                onChange={(e) => setPrepForm({ ...prepForm, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label className="mb-0">Total Saldo Jam</Label>
                <StepperControl
                  value={prepForm.minutes}
                  display={formatDurationMinutes(prepForm.minutes)}
                  min={60}
                  max={6000}
                  step={60}
                  ariaLabel="Total jam deposit"
                  onChange={(v) => setPrepForm({ ...prepForm, minutes: v })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="p-price" className="mb-0">
                  Harga Jual
                </Label>
                <RupiahInput
                  id="p-price"
                  value={prepForm.price}
                  onChange={(v) => setPrepForm({ ...prepForm, price: v })}
                />
              </div>
            </div>

            {/* Live Kalkulator Nilai Saldo (Flat recessed, 0 nested border) */}
            <div className="bg-[#0E1015] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Total Menit Saldo</span>
                <span className="font-mono text-[#F3F4F6] font-bold tabular-nums">
                  {prepForm.minutes} menit
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Efektif Zona Reguler (1×)</span>
                <span className="font-mono text-[#38B764] font-bold tabular-nums">
                  {formatRupiah(prepEffectivePerHour)}/jam
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#1F232E] pt-2">
                <span className="text-[#9CA3AF]">Setara Main VIP ({vipMult}×)</span>
                <span className="font-mono text-[#F5B800] font-bold tabular-nums">
                  {prepVipHours} jam
                </span>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={prepForm.isActive}
                onChange={(e) => setPrepForm({ ...prepForm, isActive: e.target.checked })}
                className="h-4 w-4 accent-[#F5B800]"
              />
              <span>Aktif dijual di halaman Paket Jam pelanggan</span>
            </label>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setPrepModal(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Deposit"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* DIALOG KONFIRMASI SIMPAN TARIF / PARAMETER */}
      <AnimatedOverlay
        open={Boolean(confirmAction)}
        onClose={() => !isPending && setConfirmAction(null)}
        ariaLabel="Konfirmasi Perubahan Tarif atau Parameter"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {confirmAction && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                {confirmAction === "rates"
                  ? "Konfirmasi Simpan Tarif Zona"
                  : "Konfirmasi Simpan Parameter Bisnis"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setConfirmAction(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              {confirmAction === "rates" ? (
                <>
                  Simpan perubahan tarif per jam dan rasio pemotongan saldo untuk seluruh zona?
                  Tarif baru langsung berlaku pada booking berikutnya; transaksi lama tetap memakai
                  snapshot harga sebelumnya.
                </>
              ) : (
                <>
                  Simpan perubahan parameter operasional global untuk{" "}
                  <strong className="text-[#F3F4F6]">{bizForm.loungeName}</strong>? Perubahan jam
                  operasional, DP ({bizForm.dpPercent}%), dan hold booking akan langsung aktif.
                </>
              )}
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button type="button" variant="secondary" onClick={() => setConfirmAction(null)}>
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={isPending}
                onClick={() =>
                  confirmAction === "rates" ? executeSaveRateMatrix() : executeSaveSettings()
                }
              >
                {isPending ? "Menyimpan..." : "Ya, Terapkan"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
