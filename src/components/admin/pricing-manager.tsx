"use client";

import { Plus, Save, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  function saveRateMatrix() {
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
      toast.success("Matriks tarif & multiplier zona disimpan.");
      router.refresh();
    });
  }

  function saveDurationPkg(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertDurationPackageAction(durForm);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Paket durasi disimpan.");
      setDurModal(false);
      router.refresh();
    });
  }

  function savePrepaidPkg(e: React.FormEvent) {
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

  function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateBusinessSettingsAction(bizForm);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Parameter bisnis disimpan.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Dynamic Pricing, Paket Jam &amp; Parameter Bisnis
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Perubahan tarif berlaku untuk transaksi baru; transaksi lama dilindungi snapshot harga.
        </p>
      </div>

      {/* 1) Rate Matrix & Zone Multiplier */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="uppercase">Matriks Tarif Per Jam &amp; Multiplier Saldo</CardTitle>
          <Button type="button" size="sm" disabled={isPending} onClick={saveRateMatrix}>
            <Save className="h-3.5 w-3.5" />
            <span>Simpan Tarif</span>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#0E1015] border-b border-[#262A36]">
              <tr className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                <th className="h-10 px-3">Zona</th>
                <th className="h-10 px-3">Tarif Weekday (Rp/jam)</th>
                <th className="h-10 px-3">Tarif Weekend (Rp/jam)</th>
                <th className="h-10 px-3">Pengali Saldo Jam (×)</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((r, idx) => (
                <tr key={r.zoneId} className="border-b border-[#1F232E] last:border-b-0">
                  <td className="px-3 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <span>{r.name}</span>
                      {r.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      className="font-mono tabular-nums max-w-[180px]"
                      value={r.weekdayRate}
                      onChange={(e) => {
                        const next = [...rates];
                        next[idx] = { ...r, weekdayRate: Number(e.target.value) };
                        setRates(next);
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      className="font-mono tabular-nums max-w-[180px]"
                      value={r.weekendRate}
                      onChange={(e) => {
                        const next = [...rates];
                        next[idx] = { ...r, weekendRate: Number(e.target.value) };
                        setRates(next);
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      type="number"
                      min={0.5}
                      max={5}
                      step={0.5}
                      className="font-mono tabular-nums max-w-[120px]"
                      value={r.balanceMultiplier}
                      onChange={(e) => {
                        const next = [...rates];
                        next[idx] = { ...r, balanceMultiplier: Number(e.target.value) };
                        setRates(next);
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* 2) Duration Packages & Prepaid Packages */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="uppercase">Paket Durasi Hemat</CardTitle>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setDurForm({
                  id: undefined,
                  name: "",
                  zoneId: zones[0]?.id ?? "",
                  dayRule: "ANY",
                  durationMinutes: 180,
                  price: 30_000,
                  fixedStartTime: "",
                  isOvernight: false,
                  isActive: true,
                });
                setDurModal(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {durationPackages.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 bg-[#0E1015] border border-[#1F232E] px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-[#F3F4F6] flex items-center gap-2">
                    <span>{p.name}</span>
                    {!p.isActive && <Badge variant="critical">NONAKTIF</Badge>}
                    {p.isOvernight && <Badge variant="tournament-subtle">BEGADANG</Badge>}
                  </div>
                  <div className="font-mono tabular-nums text-[#9CA3AF] mt-0.5">
                    {p.zone.name} · {formatDurationMinutes(p.durationMinutes)} · {p.dayRule}
                    {p.fixedStartTime ? ` · Mulai ${p.fixedStartTime}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums font-bold text-[#F5B800]">
                    {formatRupiah(p.price)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDurForm({
                        id: p.id,
                        name: p.name,
                        zoneId: p.zoneId,
                        dayRule: p.dayRule,
                        durationMinutes: p.durationMinutes,
                        price: p.price,
                        fixedStartTime: p.fixedStartTime ?? "",
                        isOvernight: p.isOvernight,
                        isActive: p.isActive,
                      });
                      setDurModal(true);
                    }}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="uppercase">Katalog Paket Deposit Jam</CardTitle>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setPrepForm({
                  id: undefined,
                  name: "",
                  minutes: 300,
                  price: 50_000,
                  sortOrder: prepaidPackages.length + 1,
                  isActive: true,
                });
                setPrepModal(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {prepaidPackages.map((pp) => (
              <div
                key={pp.id}
                className="flex items-center justify-between gap-2 bg-[#0E1015] border border-[#1F232E] px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-[#F3F4F6] flex items-center gap-2">
                    <span>{pp.name}</span>
                    {!pp.isActive && <Badge variant="critical">NONAKTIF</Badge>}
                  </div>
                  <div className="font-mono tabular-nums text-[#9CA3AF] mt-0.5">
                    {formatDurationMinutes(pp.minutes)} ({pp.minutes} mnt) · Efektif{" "}
                    {formatRupiah(Math.round((pp.price / pp.minutes) * 60))}/jam
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums font-bold text-[#10B981]">
                    {formatRupiah(pp.price)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPrepForm({
                        id: pp.id,
                        name: pp.name,
                        minutes: pp.minutes,
                        price: pp.price,
                        sortOrder: pp.sortOrder,
                        isActive: pp.isActive,
                      });
                      setPrepModal(true);
                    }}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* 3) Global Business Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="uppercase">Parameter Operasional Global</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveSettings} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="s-name">Nama Lounge</Label>
                <Input
                  id="s-name"
                  value={bizForm.loungeName}
                  onChange={(e) => setBizForm({ ...bizForm, loungeName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="s-phone">Telepon Lounge</Label>
                <Input
                  id="s-phone"
                  className="font-mono"
                  value={bizForm.loungePhone}
                  onChange={(e) => setBizForm({ ...bizForm, loungePhone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="s-addr">Alamat Lounge</Label>
                <Input
                  id="s-addr"
                  value={bizForm.loungeAddress}
                  onChange={(e) => setBizForm({ ...bizForm, loungeAddress: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div>
                <Label htmlFor="s-open">Jam Buka</Label>
                <Input
                  id="s-open"
                  className="font-mono"
                  value={bizForm.openTime}
                  onChange={(e) => setBizForm({ ...bizForm, openTime: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="s-close">Jam Tutup</Label>
                <Input
                  id="s-close"
                  className="font-mono"
                  value={bizForm.closeTime}
                  onChange={(e) => setBizForm({ ...bizForm, closeTime: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="s-dp">DP (%)</Label>
                <Input
                  id="s-dp"
                  type="number"
                  className="font-mono tabular-nums"
                  value={bizForm.dpPercent}
                  onChange={(e) => setBizForm({ ...bizForm, dpPercent: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label htmlFor="s-hold">Hold (mnt)</Label>
                <Input
                  id="s-hold"
                  type="number"
                  className="font-mono tabular-nums"
                  value={bizForm.holdMinutes}
                  onChange={(e) => setBizForm({ ...bizForm, holdMinutes: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label htmlFor="s-grace">Grace No-Show (mnt)</Label>
                <Input
                  id="s-grace"
                  type="number"
                  className="font-mono tabular-nums"
                  value={bizForm.graceMinutes}
                  onChange={(e) =>
                    setBizForm({ ...bizForm, graceMinutes: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                <Save className="h-4 w-4" />
                <span>Simpan Parameter</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Duration Package Modal */}
      {durModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setDurModal(false)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">Paket Durasi Hemat</h2>
              <Button variant="ghost" size="icon" onClick={() => setDurModal(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={saveDurationPkg} className="p-5 space-y-3.5">
              <div>
                <Label htmlFor="dp-name">Nama Paket</Label>
                <Input
                  id="dp-name"
                  required
                  value={durForm.name}
                  onChange={(e) => setDurForm({ ...durForm, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="dp-zone">Zona</Label>
                  <select
                    id="dp-zone"
                    value={durForm.zoneId}
                    onChange={(e) => setDurForm({ ...durForm, zoneId: e.target.value })}
                    className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6]"
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="dp-day">Aturan Hari</Label>
                  <select
                    id="dp-day"
                    value={durForm.dayRule}
                    onChange={(e) =>
                      setDurForm({
                        ...durForm,
                        dayRule: e.target.value as "ANY" | "WEEKDAY" | "WEEKEND",
                      })
                    }
                    className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6]"
                  >
                    <option value="ANY">Semua Hari</option>
                    <option value="WEEKDAY">Weekday</option>
                    <option value="WEEKEND">Weekend</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="dp-min">Durasi (menit)</Label>
                  <Input
                    id="dp-min"
                    type="number"
                    min={30}
                    step={30}
                    className="font-mono tabular-nums"
                    value={durForm.durationMinutes}
                    onChange={(e) =>
                      setDurForm({ ...durForm, durationMinutes: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="dp-price">Harga (Rp)</Label>
                  <Input
                    id="dp-price"
                    type="number"
                    min={0}
                    step={1000}
                    className="font-mono tabular-nums"
                    value={durForm.price}
                    onChange={(e) => setDurForm({ ...durForm, price: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="dp-start">Jam Mulai Tetap (opsional, mis. 22:00)</Label>
                <Input
                  id="dp-start"
                  placeholder="22:00"
                  className="font-mono"
                  value={durForm.fixedStartTime}
                  onChange={(e) => setDurForm({ ...durForm, fixedStartTime: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-6 pt-1 text-xs">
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
                  <span>Aktif</span>
                </label>
              </div>
              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setDurModal(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  Simpan Paket
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prepaid Package Modal */}
      {prepModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setPrepModal(false)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">Paket Deposit Jam</h2>
              <Button variant="ghost" size="icon" onClick={() => setPrepModal(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={savePrepaidPkg} className="p-5 space-y-3.5">
              <div>
                <Label htmlFor="pp-name">Nama Paket</Label>
                <Input
                  id="pp-name"
                  required
                  value={prepForm.name}
                  onChange={(e) => setPrepForm({ ...prepForm, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="pp-min">Total Menit</Label>
                  <Input
                    id="pp-min"
                    type="number"
                    min={60}
                    step={60}
                    className="font-mono tabular-nums"
                    value={prepForm.minutes}
                    onChange={(e) => setPrepForm({ ...prepForm, minutes: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor="pp-price">Harga (Rp)</Label>
                  <Input
                    id="pp-price"
                    type="number"
                    min={0}
                    step={1000}
                    className="font-mono tabular-nums"
                    value={prepForm.price}
                    onChange={(e) => setPrepForm({ ...prepForm, price: Number(e.target.value) })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={prepForm.isActive}
                  onChange={(e) => setPrepForm({ ...prepForm, isActive: e.target.checked })}
                  className="h-4 w-4 accent-[#F5B800]"
                />
                <span>Aktif</span>
              </label>
              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setPrepModal(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  Simpan Paket
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
