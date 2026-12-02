"use client";

import { AlertTriangle, Archive, Pencil, Plus, Wrench, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  archiveUnitAction,
  setUnitMaintenanceAction,
  upsertUnitAction,
} from "@/server/actions/admin-catalog.actions";

interface ZoneItem {
  id: string;
  code: string;
  name: string;
  roomCategory: "REGULAR" | "VIP";
}

interface UnitItem {
  id: string;
  code: string;
  name: string;
  zoneId: string;
  consoleType: "PS4" | "PS5";
  status: "ACTIVE" | "MAINTENANCE";
  displaySpec: string;
  capacity: number;
  includedControllers: number;
  maxExtraControllers: number;
  gridRow: number;
  gridCol: number;
  notes: string | null;
  zone: { id: string; code: string; name: string; roomCategory: "REGULAR" | "VIP" };
  _count: { games: number };
}

interface UnitsManagerProps {
  zones: ZoneItem[];
  units: UnitItem[];
}

export function UnitsManager({ zones, units }: UnitsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UnitItem | null>(null);
  const [maintConfirm, setMaintConfirm] = useState<{
    unitId: string;
    unitCode: string;
    bookings: Array<{ code: string; startAt: string; status: string }>;
    tournaments: Array<{ title: string; startAt: string }>;
  } | null>(null);

  const [form, setForm] = useState({
    code: "",
    name: "",
    zoneId: zones[0]?.id ?? "",
    consoleType: "PS5" as "PS4" | "PS5",
    displaySpec: 'TV 55" 4K HDR',
    capacity: 2,
    includedControllers: 2,
    maxExtraControllers: 2,
    gridRow: 1,
    gridCol: 1,
    notes: "",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      code: "",
      name: "",
      zoneId: zones[0]?.id ?? "",
      consoleType: "PS5",
      displaySpec: 'TV 55" 4K HDR',
      capacity: 2,
      includedControllers: 2,
      maxExtraControllers: 2,
      gridRow: 1,
      gridCol: 1,
      notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(u: UnitItem) {
    setEditing(u);
    setForm({
      code: u.code,
      name: u.name,
      zoneId: u.zoneId,
      consoleType: u.consoleType,
      displaySpec: u.displaySpec,
      capacity: u.capacity,
      includedControllers: u.includedControllers,
      maxExtraControllers: u.maxExtraControllers,
      gridRow: u.gridRow,
      gridCol: u.gridCol,
      notes: u.notes ?? "",
    });
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertUnitAction({
        id: editing?.id,
        ...form,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Unit diperbarui." : "Unit baru ditambahkan.");
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleToggleMaintenance(u: UnitItem, confirm = false) {
    const nextMaint = u.status !== "MAINTENANCE";
    startTransition(async () => {
      const res = await setUnitMaintenanceAction({
        unitId: u.id,
        maintenance: nextMaint,
        confirm,
        notes: nextMaint ? "Diaktifkan maintenance oleh Admin" : null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.requiresConfirmation) {
        setMaintConfirm({
          unitId: u.id,
          unitCode: u.code,
          bookings: res.data.affectedBookings ?? [],
          tournaments: res.data.affectedTournaments ?? [],
        });
        return;
      }
      toast.success(
        nextMaint ? `${u.code} masuk mode MAINTENANCE.` : `${u.code} kembali ACTIVE.`,
      );
      setMaintConfirm(null);
      router.refresh();
    });
  }

  function handleArchive(u: UnitItem) {
    if (!window.confirm(`Arsipkan unit ${u.code}? Unit tidak akan muncul lagi di floor plan.`)) {
      return;
    }
    startTransition(async () => {
      const res = await archiveUnitAction({ unitId: u.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Unit ${u.code} diarsipkan.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Manajemen Unit &amp; Maintenance
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Kelola stasiun konsol, posisi grid floor plan, dan status perawatan.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Unit</span>
        </Button>
      </div>

      <div className="border border-[#262A36] bg-[#12141A] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#0E1015] border-b border-[#262A36]">
            <tr className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
              <th className="h-10 px-3">Kode</th>
              <th className="h-10 px-3">Zona</th>
              <th className="h-10 px-3">Konsol</th>
              <th className="h-10 px-3">Layar &amp; Stik</th>
              <th className="h-10 px-3 text-right">Grid</th>
              <th className="h-10 px-3 text-right">Game</th>
              <th className="h-10 px-3">Status</th>
              <th className="h-10 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr
                key={u.id}
                className="border-b border-[#1F232E] last:border-b-0 hover:bg-[#191C24] text-[13px]"
              >
                <td className="px-3 py-2.5">
                  <div className="font-display font-bold text-[#F3F4F6]">{u.code}</div>
                  <div className="text-xs text-[#9CA3AF]">{u.name}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span>{u.zone.name}</span>
                    {u.zone.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <Badge variant="neutral">{u.consoleType}</Badge>
                </td>
                <td className="px-3 py-2.5">
                  <div className="text-xs text-[#F3F4F6]">{u.displaySpec}</div>
                  <div className="font-mono tabular-nums text-[11px] text-[#9CA3AF]">
                    {u.capacity} org · {u.includedControllers}+{u.maxExtraControllers} stik
                  </div>
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right text-xs text-[#9CA3AF]">
                  R{u.gridRow}:C{u.gridCol}
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                  {u._count.games}
                </td>
                <td className="px-3 py-2.5">
                  {u.status === "MAINTENANCE" ? (
                    <Badge variant="critical">
                      <Wrench className="h-3 w-3" />
                      <span>MAINTENANCE</span>
                    </Badge>
                  ) : (
                    <Badge variant="available">ACTIVE</Badge>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={u.status === "MAINTENANCE" ? "primary" : "secondary"}
                      disabled={isPending}
                      onClick={() => handleToggleMaintenance(u, false)}
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>{u.status === "MAINTENANCE" ? "Aktifkan" : "Maint."}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => openEdit(u)}
                      aria-label={`Edit ${u.code}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() => handleArchive(u)}
                      aria-label={`Arsipkan ${u.code}`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-lg bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F5B800]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between">
              <h2 className="font-display text-base font-bold uppercase">
                {editing ? `Edit Unit ${editing.code}` : "Tambah Unit Konsol"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="u-code">Kode Unit</Label>
                  <Input
                    id="u-code"
                    required
                    placeholder="PS5-07"
                    className="font-mono uppercase"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div>
                  <Label htmlFor="u-name">Nama Tampilan</Label>
                  <Input
                    id="u-name"
                    required
                    placeholder="PS5 Bay 07"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="u-zone">Zona</Label>
                  <select
                    id="u-zone"
                    value={form.zoneId}
                    onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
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
                  <Label htmlFor="u-console">Tipe Konsol</Label>
                  <select
                    id="u-console"
                    value={form.consoleType}
                    onChange={(e) =>
                      setForm({ ...form, consoleType: e.target.value as "PS4" | "PS5" })
                    }
                    className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6]"
                  >
                    <option value="PS4">PS4</option>
                    <option value="PS5">PS5</option>
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="u-spec">Spesifikasi Layar</Label>
                <Input
                  id="u-spec"
                  required
                  value={form.displaySpec}
                  onChange={(e) => setForm({ ...form, displaySpec: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="u-cap">Kapasitas</Label>
                  <Input
                    id="u-cap"
                    type="number"
                    min={1}
                    max={10}
                    className="font-mono tabular-nums"
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor="u-inc">Stik Bawaan</Label>
                  <Input
                    id="u-inc"
                    type="number"
                    min={1}
                    max={4}
                    className="font-mono tabular-nums"
                    value={form.includedControllers}
                    onChange={(e) =>
                      setForm({ ...form, includedControllers: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="u-ext">Maks Ekstra</Label>
                  <Input
                    id="u-ext"
                    type="number"
                    min={0}
                    max={4}
                    className="font-mono tabular-nums"
                    value={form.maxExtraControllers}
                    onChange={(e) =>
                      setForm({ ...form, maxExtraControllers: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="u-row">Baris Denah (gridRow)</Label>
                  <Input
                    id="u-row"
                    type="number"
                    min={1}
                    className="font-mono tabular-nums"
                    value={form.gridRow}
                    onChange={(e) => setForm({ ...form, gridRow: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor="u-col">Kolom Denah (gridCol)</Label>
                  <Input
                    id="u-col"
                    type="number"
                    min={1}
                    className="font-mono tabular-nums"
                    value={form.gridCol}
                    onChange={(e) => setForm({ ...form, gridCol: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="u-notes">Catatan (opsional)</Label>
                <Input
                  id="u-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div className="pt-3 border-t border-[#262A36] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Menyimpan..." : "Simpan Unit"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Affected Bookings Confirmation Dialog */}
      {maintConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#090A0D]/80" onClick={() => setMaintConfirm(null)} />
          <div className="relative z-10 w-full max-w-md bg-[#191C24] border border-[#3A4052] border-t-2 border-t-[#F43F5E]">
            <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center gap-2 text-[#F43F5E]">
              <AlertTriangle className="h-4 w-4" />
              <h2 className="font-display text-sm font-bold uppercase">
                Konfirmasi Maintenance {maintConfirm.unitCode}
              </h2>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <p className="text-[#9CA3AF]">
                Unit ini masih memiliki jadwal mendatang. Jika dilanjutkan, operator perlu memindah
                unit booking terkait:
              </p>
              {maintConfirm.bookings.length > 0 && (
                <ul className="space-y-1 font-mono text-xs bg-[#0E1015] border border-[#262A36] p-3">
                  {maintConfirm.bookings.map((b) => (
                    <li key={b.code}>
                      {b.code} ({b.status})
                    </li>
                  ))}
                </ul>
              )}
              {maintConfirm.tournaments.length > 0 && (
                <ul className="space-y-1 text-xs bg-[#0E1015] border border-[#8B5CF6]/40 p-3">
                  {maintConfirm.tournaments.map((t) => (
                    <li key={t.title}>Turnamen: {t.title}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="px-5 py-3.5 bg-[#12141A] border-t border-[#262A36] flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setMaintConfirm(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                disabled={isPending}
                onClick={() => {
                  const target = units.find((u) => u.id === maintConfirm.unitId);
                  if (target) handleToggleMaintenance(target, true);
                }}
              >
                Tetap Aktifkan Maintenance
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
