"use client";

import {
  AlertTriangle,
  Archive,
  Coffee,
  DoorOpen,
  Gamepad2,
  Map as MapIcon,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sofa,
  Video,
  Wrench,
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
import { PaginationBar } from "@/components/ui/pagination-bar";
import {
  archiveUnitAction,
  restoreUnitAction,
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
  isActive: boolean;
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

type UnitFilter = "ALL" | "ACTIVE" | "MAINTENANCE" | "VIP" | "ARCHIVED";

const DISPLAY_SPEC_PRESETS = [
  { label: '43" FHD', value: 'TV 43" Full HD 60Hz' },
  { label: '55" 4K', value: 'TV 55" 4K 120Hz' },
  { label: '65" OLED', value: 'TV OLED 65" 4K 120Hz' },
] as const;

function sortFloorPlanOrder<T extends { gridRow: number; gridCol: number; code: string }>(
  list: T[],
): T[] {
  return [...list].sort(
    (a, b) => a.gridRow - b.gridRow || a.gridCol - b.gridCol || a.code.localeCompare(b.code),
  );
}

function getZoneAreaLabel(zone: { code: string; roomCategory: "REGULAR" | "VIP" }): string {
  if (zone.roomCategory === "VIP") return "Area VIP";
  if (zone.code === "REG_PS5") return "Sayap Kanan";
  return "Sayap Kiri";
}

function buildZoneDefaults(zone: ZoneItem | undefined, allUnits: UnitItem[]) {
  if (!zone) {
    return {
      code: "PS5-01",
      name: "PS5 Bay 01",
      consoleType: "PS5" as const,
      displaySpec: 'TV 55" 4K 120Hz',
      capacity: 2,
      gridRow: 1,
      gridCol: 1,
    };
  }

  const isVip = zone.roomCategory === "VIP";
  const isPs4 = zone.code === "REG_PS4" || zone.name.toUpperCase().includes("PS4");
  const prefix = isVip ? "VIP" : isPs4 ? "PS4" : "PS5";
  const labelPrefix = isVip ? "VIP Room" : isPs4 ? "PS4 Bay" : "PS5 Bay";

  // Hitung nomor berikutnya dari SEMUA unit (termasuk arsip) agar kode unik
  let maxNum = 0;
  for (const u of allUnits) {
    const match = u.code.match(new RegExp(`^${prefix}-(\\d+)$`, "i"));
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  const nextNum = String(maxNum + 1).padStart(2, "0");

  // Hitung urutan akhir pada zona aktif
  const activeInZone = allUnits.filter((u) => u.isActive && u.zoneId === zone.id);
  const maxRow = activeInZone.reduce((m, u) => Math.max(m, u.gridRow), 0);
  const maxCol = activeInZone.reduce((m, u) => Math.max(m, u.gridCol), 0);

  return {
    code: `${prefix}-${nextNum}`,
    name: `${labelPrefix} ${nextNum}`,
    consoleType: (isPs4 ? "PS4" : "PS5") as "PS4" | "PS5",
    displaySpec: isVip
      ? 'TV OLED 65" 4K 120Hz'
      : isPs4
        ? 'TV 43" Full HD 60Hz'
        : 'TV 55" 4K 120Hz',
    capacity: isVip ? 4 : 2,
    gridRow: isVip ? 1 : Math.min(20, maxRow + 1),
    gridCol: isVip ? Math.min(20, maxCol + 1) : 1,
  };
}

function NumberStepper({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="mb-0">{label}</Label>
      <div className="h-10 border border-[#262A36] bg-[#0E1015] px-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Kurangi ${label}`}
          className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <span className="font-mono text-xs font-bold text-[#F3F4F6] tabular-nums select-none">
          {value}
          {suffix ? ` ${suffix}` : ""}
        </span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Tambah ${label}`}
          className="h-7 w-8 border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function UnitsManager({ zones, units }: UnitsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<UnitFilter>("ALL");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UnitItem | null>(null);
  const [customSpecMode, setCustomSpecMode] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<UnitItem | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<UnitItem | null>(null);
  const [maintToggleTarget, setMaintToggleTarget] = useState<UnitItem | null>(null);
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
    displaySpec: 'TV 55" 4K 120Hz',
    capacity: 2,
    includedControllers: 2,
    maxExtraControllers: 2,
    gridRow: 1,
    gridCol: 1,
    notes: "",
  });

  const activeUnits = useMemo(() => units.filter((u) => u.isActive), [units]);
  const archivedUnits = useMemo(() => units.filter((u) => !u.isActive), [units]);

  // Peta posisi sinkron 100% dengan urutan floor-plan.service.ts (gridRow ASC, gridCol ASC, code ASC)
  const positionLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const z of zones) {
      const sorted = sortFloorPlanOrder(activeUnits.filter((u) => u.zoneId === z.id));
      const area = getZoneAreaLabel(z);
      sorted.forEach((u, idx) => {
        map.set(u.id, `${area} #${idx + 1}`);
      });
    }
    return map;
  }, [zones, activeUnits]);

  const counts = useMemo(() => {
    let active = 0;
    let maintenance = 0;
    let vip = 0;
    for (const u of activeUnits) {
      if (u.status === "MAINTENANCE") maintenance++;
      else active++;
      if (u.zone.roomCategory === "VIP") vip++;
    }
    return {
      all: activeUnits.length,
      active,
      maintenance,
      vip,
      archived: archivedUnits.length,
    };
  }, [activeUnits, archivedUnits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = filter === "ARCHIVED" ? archivedUnits : activeUnits;
    return source.filter((u) => {
      if (filter === "ACTIVE" && u.status !== "ACTIVE") return false;
      if (filter === "MAINTENANCE" && u.status !== "MAINTENANCE") return false;
      if (filter === "VIP" && u.zone.roomCategory !== "VIP") return false;
      if (!q) return true;
      return (
        u.code.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.zone.name.toLowerCase().includes(q) ||
        u.consoleType.toLowerCase().includes(q)
      );
    });
  }, [activeUnits, archivedUnits, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUnits = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedZoneObj = zones.find((z) => z.id === form.zoneId) ?? zones[0];

  // Zona untuk dialog Denah Arena (1:1 identik dengan LoungeSeatMap publik)
  const vipZone = zones.find((z) => z.roomCategory === "VIP");
  const ps4Zone =
    zones.find((z) => z.code === "REG_PS4") ?? zones.find((z) => z.roomCategory === "REGULAR");
  const ps5Zone = zones.find((z) => z.code === "REG_PS5");

  const vipUnits = useMemo(
    () => (vipZone ? sortFloorPlanOrder(activeUnits.filter((u) => u.zoneId === vipZone.id)) : []),
    [vipZone, activeUnits],
  );
  const ps4Units = useMemo(
    () => (ps4Zone ? sortFloorPlanOrder(activeUnits.filter((u) => u.zoneId === ps4Zone.id)) : []),
    [ps4Zone, activeUnits],
  );
  const ps5Units = useMemo(
    () => (ps5Zone ? sortFloorPlanOrder(activeUnits.filter((u) => u.zoneId === ps5Zone.id)) : []),
    [ps5Zone, activeUnits],
  );

  function openCreate() {
    const defaultZone = zones[0];
    const d = buildZoneDefaults(defaultZone, units);
    setEditing(null);
    setCustomSpecMode(false);
    setForm({
      code: d.code,
      name: d.name,
      zoneId: defaultZone?.id ?? "",
      consoleType: d.consoleType,
      displaySpec: d.displaySpec,
      capacity: d.capacity,
      includedControllers: 2,
      maxExtraControllers: 2,
      gridRow: d.gridRow,
      gridCol: d.gridCol,
      notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(u: UnitItem) {
    const isPreset = DISPLAY_SPEC_PRESETS.some((p) => p.value === u.displaySpec);
    setEditing(u);
    setCustomSpecMode(!isPreset);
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

  function handleZoneSwitch(nextZone: ZoneItem) {
    if (editing) {
      // Saat edit, hanya ganti zoneId (pertahankan kode/nama unit eksisting)
      setForm((prev) => ({ ...prev, zoneId: nextZone.id }));
      return;
    }
    // Saat tambah baru, auto-fill kode, nama, konsol, spek layar, kapasitas, dan urutan slot akhir
    const d = buildZoneDefaults(nextZone, units);
    setCustomSpecMode(false);
    setForm((prev) => ({
      ...prev,
      zoneId: nextZone.id,
      code: d.code,
      name: d.name,
      consoleType: d.consoleType,
      displaySpec: d.displaySpec,
      capacity: d.capacity,
      gridRow: d.gridRow,
      gridCol: d.gridCol,
    }));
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
      toast.success(
        editing
          ? `Unit ${form.code} diperbarui & disinkronkan ke Denah Publik.`
          : `Unit ${form.code} ditambahkan & langsung tampil di Denah Publik.`,
      );
      setModalOpen(false);
      router.refresh();
    });
  }

  function executeToggleMaintenance(u: UnitItem, forceConfirm = false) {
    const nextMaint = u.status !== "MAINTENANCE";
    startTransition(async () => {
      const res = await setUnitMaintenanceAction({
        unitId: u.id,
        maintenance: nextMaint,
        confirm: forceConfirm,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.requiresConfirmation) {
        setMaintToggleTarget(null);
        setMaintConfirm({
          unitId: u.id,
          unitCode: u.code,
          bookings: res.data.affectedBookings ?? [],
          tournaments: res.data.affectedTournaments ?? [],
        });
        return;
      }
      toast.success(
        nextMaint ? `${u.code} masuk mode MAINTENANCE.` : `${u.code} kembali AKTIF.`,
      );
      setMaintToggleTarget(null);
      setMaintConfirm(null);
      router.refresh();
    });
  }

  function executeArchive() {
    if (!archiveTarget) return;
    startTransition(async () => {
      const res = await archiveUnitAction({ unitId: archiveTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Unit ${archiveTarget.code} dipindahkan ke Arsip.`);
      setArchiveTarget(null);
      router.refresh();
    });
  }

  function executeRestore() {
    if (!restoreTarget) return;
    startTransition(async () => {
      const res = await restoreUnitAction({ unitId: restoreTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Unit ${restoreTarget.code} dipulihkan & kembali aktif di Denah Publik.`);
      setRestoreTarget(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header + Inline Telemetry + Tombol Denah Arena & Tambah Unit */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Unit &amp; Maintenance
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#9CA3AF]">
            <span>
              <strong className="font-mono text-[#F3F4F6] tabular-nums">{counts.all}</strong> Unit
              Aktif
            </span>
            <span>
              <strong className="font-mono text-[#38B764] tabular-nums">{counts.active}</strong>{" "}
              Siap Pakai
            </span>
            <span>
              <strong
                className={`font-mono tabular-nums ${
                  counts.maintenance > 0 ? "text-[#F87171]" : "text-[#F3F4F6]"
                }`}
              >
                {counts.maintenance}
              </strong>{" "}
              Maintenance
            </span>
            <span>
              <strong className="font-mono text-[#F5B800] tabular-nums">{counts.vip}</strong> VIP
            </span>
            {counts.archived > 0 && (
              <span>
                <strong className="font-mono text-[#9CA3AF] tabular-nums">{counts.archived}</strong>{" "}
                Arsip
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="default"
            className="w-full sm:w-auto"
            onClick={() => setMapModalOpen(true)}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>Denah Arena</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="default"
            className="w-full sm:w-auto"
            onClick={openCreate}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Unit</span>
          </Button>
        </div>
      </div>

      {/* Unified Card: Search + Filter Tabs (termasuk Arsip) + Table / Mobile Cards + Pagination */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="p-4 border-b border-[#1F232E] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 xl:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode unit, zona, atau konsol..."
              aria-label="Cari kode unit, zona, atau konsol"
              className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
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
            aria-label="Filter status unit"
          >
            {(
              [
                { id: "ALL", label: `Semua (${counts.all})` },
                { id: "ACTIVE", label: `Aktif (${counts.active})` },
                { id: "MAINTENANCE", label: `Maint (${counts.maintenance})` },
                { id: "VIP", label: `VIP (${counts.vip})` },
                { id: "ARCHIVED", label: `Arsip (${counts.archived})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    setPage(1);
                  }}
                  className={`${
                    tab.id === "ALL" ? "col-span-2 sm:col-span-1" : ""
                  } sm:flex-1 xl:flex-none h-9 px-3 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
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

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2.5">
            <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
              <Gamepad2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {filter === "ARCHIVED" && !query.trim()
                  ? "Belum Ada Unit Diarsipkan"
                  : "Unit Tidak Ditemukan"}
              </h2>
              <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                {filter === "ARCHIVED" && !query.trim()
                  ? "Unit yang dinonaktifkan atau diarsipkan akan tampil di daftar ini."
                  : "Tidak ada unit yang cocok dengan filter atau kata kunci pencarian."}
              </p>
            </div>
            {(query.trim() || (filter !== "ALL" && filter !== "ARCHIVED")) && (
              <div className="pt-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setFilter("ALL");
                    setPage(1);
                  }}
                >
                  Reset Filter
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="border-b border-[#1F232E]">
                  <tr className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-3 pl-5 pr-3">Kode</th>
                    <th className="py-3 px-3">Zona</th>
                    <th className="py-3 px-3">Konsol</th>
                    <th className="py-3 px-3">Layar &amp; Stik</th>
                    <th className="py-3 px-3">Posisi Denah</th>
                    <th className="py-3 px-3 text-right">Game</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F232E]">
                  {paginatedUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-[#191C24] transition-colors">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          {u.code}
                        </div>
                        <div className="text-xs text-[#9CA3AF]">{u.name}</div>
                      </td>
                      <td className="py-3.5 px-3 text-[#D1D5DB]">{u.zone.name}</td>
                      <td className="py-3.5 px-3">
                        <Badge variant="neutral">{u.consoleType}</Badge>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-[#D1D5DB]">{u.displaySpec}</div>
                        <div className="flex items-center gap-3 text-xs text-[#9CA3AF] mt-0.5">
                          <span className="font-mono tabular-nums">{u.capacity} org</span>
                          <span className="font-mono tabular-nums">
                            {u.includedControllers} stik (+{u.maxExtraControllers} maks)
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-[#D1D5DB]">
                        {u.isActive ? (
                          positionLabelMap.get(u.id) ?? "—"
                        ) : (
                          <span className="text-[#6B7280]">Nonaktif</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#D1D5DB]">
                        {u._count.games}
                      </td>
                      <td className="py-3.5 px-3">
                        {!u.isActive ? (
                          <Badge variant="neutral">DIARSIPKAN</Badge>
                        ) : u.status === "MAINTENANCE" ? (
                          <Badge variant="critical">MAINTENANCE</Badge>
                        ) : (
                          <Badge variant="available">AKTIF</Badge>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        {!u.isActive ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={isPending}
                            onClick={() => setRestoreTarget(u)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pulihkan</span>
                          </Button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant={u.status === "MAINTENANCE" ? "primary" : "secondary"}
                              disabled={isPending}
                              onClick={() => setMaintToggleTarget(u)}
                            >
                              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{u.status === "MAINTENANCE" ? "Aktifkan" : "Maint."}</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isPending}
                              onClick={() => openEdit(u)}
                              aria-label={`Edit ${u.code}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isPending}
                              onClick={() => setArchiveTarget(u)}
                              aria-label={`Arsipkan ${u.code}`}
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (0 nested cards, 0 dot dividers) */}
            <div className="xl:hidden divide-y divide-[#1F232E]">
              {paginatedUnits.map((u) => (
                <div key={u.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase text-[#F3F4F6]">
                          {u.code}
                        </span>
                        <Badge variant="neutral">{u.consoleType}</Badge>
                      </div>
                      <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                        {u.name} ({u.zone.name})
                      </p>
                    </div>
                    {!u.isActive ? (
                      <Badge variant="neutral">DIARSIPKAN</Badge>
                    ) : u.status === "MAINTENANCE" ? (
                      <Badge variant="critical">MAINTENANCE</Badge>
                    ) : (
                      <Badge variant="available">AKTIF</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-[#0E1015] px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="text-[#9CA3AF] block">Layar</span>
                      <span className="text-[#F3F4F6] truncate block">{u.displaySpec}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#9CA3AF] block">Posisi Denah</span>
                      <span className="font-mono text-[#F3F4F6] tabular-nums">
                        {u.isActive ? (positionLabelMap.get(u.id) ?? "—") : "Nonaktif"}
                      </span>
                    </div>
                  </div>

                  {!u.isActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="w-full"
                      disabled={isPending}
                      onClick={() => setRestoreTarget(u)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pulihkan Unit ke Denah</span>
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        variant={u.status === "MAINTENANCE" ? "primary" : "secondary"}
                        disabled={isPending}
                        onClick={() => setMaintToggleTarget(u)}
                      >
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{u.status === "MAINTENANCE" ? "Aktifkan" : "Maintenance"}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => openEdit(u)}
                        aria-label={`Edit ${u.code}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => setArchiveTarget(u)}
                        aria-label={`Arsipkan ${u.code}`}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <PaginationBar
              variant="footer"
              page={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
              summary={
                <span>
                  Menampilkan{" "}
                  <strong className="font-mono text-[#F3F4F6] tabular-nums">
                    {paginatedUnits.length}
                  </strong>{" "}
                  dari{" "}
                  <strong className="font-mono text-[#F3F4F6] tabular-nums">
                    {filtered.length}
                  </strong>{" "}
                  unit
                </span>
              }
            />
          </>
        )}
      </section>

      {/* DIALOG DENAH ARENA — 100% IDENTIK DENGAN LOUNGESEATMAP PUBLIK */}
      <AnimatedOverlay
        open={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        ariaLabel="Peta Denah Arena PadDock"
        variant="dialog"
        panelClassName="w-full max-w-4xl max-h-[90dvh] flex flex-col bg-[#12141A] border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Tampak Atas Arena
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Klik unit mana saja untuk mengubah spesifikasi, urutan denah, atau catatan.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMapModalOpen(false)}
            aria-label="Tutup denah arena"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="overflow-auto flex-1 bg-[#0E1015]">
          <div className="min-w-[660px]">
            {/* Legend Bar 1:1 identik dengan LoungeSeatMap publik */}
            <div className="bg-[#0E1015] border-b border-[#1F232E] px-5 py-3 flex items-center justify-between gap-3">
              <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Sinkron Denah Publik
              </span>
              <div className="flex items-center gap-4 text-xs text-[#D1D5DB]">
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-4 bg-[#38B764]" /> Aktif
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-4 bg-[#F43F5E]" /> Maintenance
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 border border-[#6B7280] bg-[#191C24]" /> Kursi
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Video className="h-3.5 w-3.5 text-[#F5B800]" /> CCTV VIP
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* 1. BELAKANG (ATAS): RUANG VIP PRIVAT */}
              {vipZone && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                      Ruang VIP Privat (OLED 65&quot; · Sofa L · CCTV)
                    </h3>
                    <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {vipUnits.length} unit
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    {vipUnits.map((u) => {
                      const isMaint = u.status === "MAINTENANCE";
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setMapModalOpen(false);
                            openEdit(u);
                          }}
                          className={`relative border p-4 flex flex-col items-center gap-2.5 transition-colors text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800] ${
                            isMaint
                              ? "border-[#F43F5E]/60 bg-[#12141A] hover:border-[#F43F5E]"
                              : "border-[#38B764]/60 bg-[#12141A] hover:border-[#38B764] hover:bg-[#191C24]"
                          }`}
                        >
                          <div
                            className={`h-1.5 w-full ${isMaint ? "bg-[#F43F5E]" : "bg-[#38B764]"}`}
                          />
                          <div className="py-1">
                            <p className="font-display text-base font-bold text-[#F3F4F6]">
                              {u.code}
                            </p>
                            <p
                              className={`text-xs font-semibold tabular-nums ${
                                isMaint ? "text-[#F43F5E]" : "text-[#38B764]"
                              }`}
                            >
                              {isMaint ? "Maintenance" : "Aktif"}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs text-[#9CA3AF]">
                            <Video className="h-3 w-3 text-[#F5B800]" />
                            <span>Privat</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. TENGAH: SAYAP KIRI (PS4) | KORIDOR | SAYAP KANAN (PS5) */}
              <div className="grid grid-cols-[1fr_84px_1fr] gap-4 items-stretch">
                {/* Sayap Kiri: Reguler PS4 */}
                {ps4Zone && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between pb-1">
                      <h3 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                        {ps4Zone.name}
                      </h3>
                      <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        {ps4Units.length} unit
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {ps4Units.map((u) => {
                        const isMaint = u.status === "MAINTENANCE";
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setMapModalOpen(false);
                              openEdit(u);
                            }}
                            className={`w-full border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800] ${
                              isMaint
                                ? "border-[#F43F5E]/60 bg-[#12141A] hover:border-[#F43F5E]"
                                : "border-[#38B764]/60 bg-[#12141A] hover:border-[#38B764] hover:bg-[#191C24]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-1.5 h-8 shrink-0 ${
                                  isMaint ? "bg-[#F43F5E]" : "bg-[#38B764]"
                                }`}
                              />
                              <div className="text-left min-w-0">
                                <p className="font-display text-sm font-bold text-[#F3F4F6]">
                                  {u.code}
                                </p>
                                <p
                                  className={`text-xs font-medium truncate tabular-nums ${
                                    isMaint ? "text-[#F43F5E]" : "text-[#38B764]"
                                  }`}
                                >
                                  {isMaint ? "Maintenance" : "Aktif"}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 shrink-0" aria-hidden="true">
                              <span className="h-3 w-3.5 border border-[#6B7280] bg-[#191C24]" />
                              <span className="h-3 w-3.5 border border-[#6B7280] bg-[#191C24]" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Koridor Tengah — lane arsitektural tanpa nested card */}
                <div className="flex flex-col items-center justify-between border-x border-dashed border-[#1F232E] py-6 px-1.5 text-center">
                  <span className="font-mono text-xs text-[#9CA3AF]">↑ VIP</span>
                  <span className="font-display text-xs font-bold uppercase tracking-[0.1em] text-[#6B7280]">
                    Koridor
                  </span>
                  <span className="font-mono text-xs text-[#F5B800]">↓ Lobi</span>
                </div>

                {/* Sayap Kanan: Reguler PS5 */}
                {ps5Zone && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between pb-1">
                      <h3 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                        {ps5Zone.name}
                      </h3>
                      <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        {ps5Units.length} unit
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {ps5Units.map((u) => {
                        const isMaint = u.status === "MAINTENANCE";
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setMapModalOpen(false);
                              openEdit(u);
                            }}
                            className={`w-full border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800] ${
                              isMaint
                                ? "border-[#F43F5E]/60 bg-[#12141A] hover:border-[#F43F5E]"
                                : "border-[#38B764]/60 bg-[#12141A] hover:border-[#38B764] hover:bg-[#191C24]"
                            }`}
                          >
                            <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                              <span className="h-7 w-1 bg-[#6B7280]" />
                              <span className="h-7 w-3 border border-[#6B7280] bg-[#191C24]" />
                            </div>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="text-right min-w-0">
                                <p className="font-display text-sm font-bold text-[#F3F4F6]">
                                  {u.code}
                                </p>
                                <p
                                  className={`text-xs font-medium truncate tabular-nums ${
                                    isMaint ? "text-[#F43F5E]" : "text-[#38B764]"
                                  }`}
                                >
                                  {isMaint ? "Maintenance" : "Aktif"}
                                </p>
                              </div>
                              <span
                                className={`w-1.5 h-8 shrink-0 ${
                                  isMaint ? "bg-[#F43F5E]" : "bg-[#38B764]"
                                }`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. LOBI DEPAN + PINTU MASUK (Flat architectural strip — 1:1 dengan LoungeSeatMap) */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 divide-x divide-[#1F232E] border-y border-[#1F232E]">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                      Area Tunggu &amp; Loker
                    </span>
                    <Sofa className="h-4 w-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                      Meja Kasir &amp; Bar F&amp;B
                    </span>
                    <Coffee className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
                  </div>
                </div>
                <div className="w-full bg-[#F5B800] px-4 py-2.5 flex items-center justify-center gap-2 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#090A0D]">
                  <DoorOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Pintu Masuk / Keluar</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </AnimatedOverlay>

      {/* MODAL TAMBAH / EDIT UNIT — 1 KOLOM RAPI, SPACING SERAGAM 8PX, CHROME IDENTIK DIALOG SHIFT */}
      <AnimatedOverlay
        open={modalOpen}
        onClose={() => !isPending && setModalOpen(false)}
        ariaLabel={editing ? `Edit Unit ${editing.code}` : "Tambah Unit Konsol"}
        variant="responsive"
        panelClassName="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
            {editing ? `Edit Unit ${editing.code}` : "Tambah Unit Konsol"}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
            {/* 1. Pilih Zona Arena */}
            <div className="flex flex-col gap-2">
              <Label className="mb-0">Zona Arena</Label>
              <div
                className="grid border border-[#262A36] divide-x divide-[#262A36]"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(zones.length, 3)}, minmax(0, 1fr))`,
                }}
              >
                {zones.map((z) => {
                  const active = z.id === form.zoneId;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => handleZoneSwitch(z)}
                      className={`h-9 px-2 font-display text-xs font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer truncate ${
                        active
                          ? "bg-[#F5B800] text-[#090A0D]"
                          : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24]"
                      }`}
                    >
                      {z.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Kode Unit (Otomatis Sistem), Nama Tampilan & Konsol */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4 flex flex-col gap-2">
                <Label htmlFor="u-code" className="mb-0">
                  Kode Unit
                </Label>
                <Input
                  id="u-code"
                  required
                  readOnly
                  tabIndex={-1}
                  aria-readonly="true"
                  title="Kode unit dibuat otomatis oleh sistem agar konsisten"
                  className="font-mono uppercase bg-[#090A0D] text-[#9CA3AF] cursor-not-allowed focus-visible:border-[#262A36]"
                  value={form.code}
                />
              </div>
              <div className="sm:col-span-5 flex flex-col gap-2">
                <Label htmlFor="u-name" className="mb-0">
                  Nama Tampilan
                </Label>
                <Input
                  id="u-name"
                  required
                  placeholder="PS5 Bay 07"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="sm:col-span-3 flex flex-col gap-2">
                <Label className="mb-0">Konsol</Label>
                <div className="grid grid-cols-2 h-10 border border-[#262A36] divide-x divide-[#262A36]">
                  {(["PS4", "PS5"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setForm({ ...form, consoleType: type })}
                      className={`font-display text-xs font-bold uppercase transition-colors cursor-pointer ${
                        form.consoleType === type
                          ? "bg-[#F5B800] text-[#090A0D]"
                          : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24]"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Spesifikasi Layar (1 baris rapi tanpa overflow teks, jarak label 8px) */}
            <div className="flex flex-col gap-2">
              <Label className="mb-0">Spesifikasi Layar</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#262A36] divide-y sm:divide-y-0 sm:divide-x divide-[#262A36]">
                {DISPLAY_SPEC_PRESETS.map((preset) => {
                  const active = !customSpecMode && form.displaySpec === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setCustomSpecMode(false);
                        setForm({ ...form, displaySpec: preset.value });
                      }}
                      className={`h-9 px-2 font-mono text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-[#F5B800] text-[#090A0D]"
                          : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomSpecMode(true)}
                  className={`h-9 px-2 font-display text-xs font-bold uppercase tracking-[0.05em] whitespace-nowrap transition-colors cursor-pointer ${
                    customSpecMode
                      ? "bg-[#F5B800] text-[#090A0D]"
                      : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24]"
                  }`}
                >
                  Kustom
                </button>
              </div>
              {customSpecMode && (
                <Input
                  id="u-spec"
                  required
                  placeholder='Misal: TV 50" 4K QLED 120Hz'
                  value={form.displaySpec}
                  onChange={(e) => setForm({ ...form, displaySpec: e.target.value })}
                />
              )}
            </div>

            {/* 4. Kapasitas & Stik */}
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-2.5">
                <NumberStepper
                  label="Kapasitas"
                  value={form.capacity}
                  min={1}
                  max={10}
                  suffix="org"
                  onChange={(v) => setForm({ ...form, capacity: v })}
                />
                <NumberStepper
                  label="Stik Bawaan"
                  value={form.includedControllers}
                  min={1}
                  max={4}
                  onChange={(v) => setForm({ ...form, includedControllers: v })}
                />
                <NumberStepper
                  label="Maks Ekstra"
                  value={form.maxExtraControllers}
                  min={0}
                  max={4}
                  onChange={(v) => setForm({ ...form, maxExtraControllers: v })}
                />
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Maks Ekstra adalah batas tambahan stik berbayar di luar stik bawaan.
              </p>
            </div>

            {/* 5. Catatan Internal */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="u-notes" className="mb-0">
                Catatan Internal (Opsional)
              </Label>
              <Input
                id="u-notes"
                placeholder="Misal: Stik #2 baru diganti"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Unit"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* Konfirmasi Ubah Status Maintenance / Aktifkan */}
      <AnimatedOverlay
        open={Boolean(maintToggleTarget)}
        onClose={() => !isPending && setMaintToggleTarget(null)}
        ariaLabel="Konfirmasi Status Maintenance Unit"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {maintToggleTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#F5B800]">
                <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  {maintToggleTarget.status === "MAINTENANCE"
                    ? `Aktifkan Unit ${maintToggleTarget.code}`
                    : `Maintenance Unit ${maintToggleTarget.code}`}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMaintToggleTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              {maintToggleTarget.status === "MAINTENANCE" ? (
                <>
                  Kembalikan unit{" "}
                  <strong className="font-display uppercase text-[#F3F4F6]">
                    {maintToggleTarget.code}
                  </strong>{" "}
                  ke status <strong className="text-[#38B764]">AKTIF</strong> agar dapat dibooking
                  kembali oleh pelanggan dan kasir?
                </>
              ) : (
                <>
                  Ubah unit{" "}
                  <strong className="font-display uppercase text-[#F3F4F6]">
                    {maintToggleTarget.code}
                  </strong>{" "}
                  ke mode <strong className="text-[#F87171]">MAINTENANCE</strong>? Unit akan dikunci
                  dari booking baru dan walk-in sampai diaktifkan kembali.
                </>
              )}
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setMaintToggleTarget(null)}>
                Batal
              </Button>
              <Button
                variant={maintToggleTarget.status === "MAINTENANCE" ? "primary" : "destructive"}
                disabled={isPending}
                onClick={() => executeToggleMaintenance(maintToggleTarget, false)}
              >
                {isPending
                  ? "Memproses..."
                  : maintToggleTarget.status === "MAINTENANCE"
                    ? "Aktifkan Unit"
                    : "Aktifkan Maintenance"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* Maintenance Conflict Confirmation Modal */}
      <AnimatedOverlay
        open={Boolean(maintConfirm)}
        onClose={() => !isPending && setMaintConfirm(null)}
        ariaLabel="Konfirmasi Maintenance Unit"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#F5B800]/60"
      >
        {maintConfirm && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#F5B800]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                  Konfirmasi Maintenance {maintConfirm.unitCode}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMaintConfirm(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-3 text-xs text-[#D1D5DB] leading-relaxed">
              <p>
                Unit ini masih memiliki jadwal mendatang yang terdampak. Pastikan operator sudah
                menginformasikan pelanggan sebelum melanjutkan:
              </p>
              {maintConfirm.bookings.length > 0 && (
                <div className="bg-[#0E1015] p-3 space-y-1">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Booking Mendatang ({maintConfirm.bookings.length})
                  </p>
                  {maintConfirm.bookings.map((b) => (
                    <div key={b.code} className="font-mono text-xs text-[#F3F4F6]">
                      {b.code} ({b.status})
                    </div>
                  ))}
                </div>
              )}
              {maintConfirm.tournaments.length > 0 && (
                <div className="bg-[#0E1015] p-3 space-y-1">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Blok Turnamen ({maintConfirm.tournaments.length})
                  </p>
                  {maintConfirm.tournaments.map((t, idx) => (
                    <div key={idx} className="text-xs text-[#A78BFA]">
                      {t.title}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setMaintConfirm(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                disabled={isPending}
                onClick={() => {
                  const target = units.find((u) => u.id === maintConfirm.unitId);
                  if (target) executeToggleMaintenance(target, true);
                }}
              >
                Tetap Aktifkan Maintenance
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* Archive Confirmation Modal (Jelaskan bisa dipulihkan di tab Arsip) */}
      <AnimatedOverlay
        open={Boolean(archiveTarget)}
        onClose={() => !isPending && setArchiveTarget(null)}
        ariaLabel="Konfirmasi Arsip Unit"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {archiveTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#F87171]">
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                  Arsipkan Unit {archiveTarget.code}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setArchiveTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-2 text-xs text-[#D1D5DB] leading-relaxed">
              <p>
                Unit{" "}
                <strong className="font-display uppercase text-[#F3F4F6]">
                  {archiveTarget.code}
                </strong>{" "}
                ({archiveTarget.name}) akan disembunyikan dari{" "}
                <strong className="text-[#F3F4F6]">Denah Unit publik</strong> dan tidak dapat
                dibooking lagi.
              </p>
              <p className="text-[#9CA3AF]">
                Data riwayat transaksi tetap aman, dan unit bisa diaktifkan kembali kapan saja
                melalui tab <strong className="text-[#F5B800]">Arsip</strong>.
              </p>
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setArchiveTarget(null)}>
                Batal
              </Button>
              <Button variant="destructive" disabled={isPending} onClick={executeArchive}>
                {isPending ? "Mengarsipkan..." : "Ya, Arsipkan"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* Restore Confirmation Modal */}
      <AnimatedOverlay
        open={Boolean(restoreTarget)}
        onClose={() => !isPending && setRestoreTarget(null)}
        ariaLabel="Konfirmasi Pulihkan Unit"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {restoreTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#38B764]">
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Pulihkan Unit {restoreTarget.code}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRestoreTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              Aktifkan kembali unit{" "}
              <strong className="font-display uppercase text-[#F3F4F6]">
                {restoreTarget.code}
              </strong>{" "}
              ({restoreTarget.name}) ke zona{" "}
              <strong className="text-[#F3F4F6]">{restoreTarget.zone.name}</strong>? Unit akan
              langsung muncul di Denah Unit publik dan bisa dibooking kembali.
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setRestoreTarget(null)}>
                Batal
              </Button>
              <Button variant="primary" disabled={isPending} onClick={executeRestore}>
                {isPending ? "Memulihkan..." : "Ya, Pulihkan Unit"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
