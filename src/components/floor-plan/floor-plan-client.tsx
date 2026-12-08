"use client";

import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
  Gamepad2,
  LayoutGrid,
  Map as MapIcon,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Wrench,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LoungeSeatMap } from "@/components/floor-plan/lounge-seat-map";
import { UnitDetailDrawer } from "@/components/floor-plan/unit-detail-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/money";
import { formatWibTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type {
  FloorPlanPayload,
  FloorPlanUnitDto,
} from "@/server/services/floor-plan.service";

interface FloorPlanClientProps {
  initialData: FloorPlanPayload;
  initialFilters: {
    console?: "PS4" | "PS5";
    room?: "REGULAR" | "VIP";
    game?: string;
    availableOnly?: boolean;
    unit?: string;
  };
}

function getUnitStatusMeta(unit: FloorPlanUnitDto) {
  if (unit.liveStatus === "MAINTENANCE") {
    return {
      stripe: "border-l-[#F43F5E]",
      dot: "bg-[#F43F5E]",
      textColor: "text-[#F43F5E]",
      label: "MAINTENANCE",
      Icon: Wrench,
      timeText: "Tidak beroperasi",
    };
  }
  if (unit.liveStatus === "IN_SESSION" && unit.occupancyReason === "TOURNAMENT") {
    return {
      stripe: "border-l-[#8B5CF6]",
      dot: "bg-[#8B5CF6]",
      textColor: "text-[#A78BFA]",
      label: "TURNAMEN",
      Icon: Trophy,
      timeText: unit.estimatedEndAt
        ? `Turnamen s/d ${formatWibTime(new Date(unit.estimatedEndAt))}`
        : "Sedang dipakai turnamen",
    };
  }
  if (unit.liveStatus === "IN_SESSION") {
    return {
      stripe: unit.isOvertime ? "border-l-[#F43F5E]" : "border-l-[#F5B800]",
      dot: unit.isOvertime ? "bg-[#F43F5E]" : "bg-[#F5B800]",
      textColor: unit.isOvertime ? "text-[#F43F5E]" : "text-[#F5B800]",
      label: unit.isOvertime ? "OVERTIME" : "SEDANG MAIN",
      Icon: Gamepad2,
      timeText: unit.estimatedEndAt
        ? `Selesai ±${formatWibTime(new Date(unit.estimatedEndAt))}`
        : "Sedang bermain",
    };
  }
  if (unit.liveStatus === "BOOKED_SOON") {
    return {
      stripe: "border-l-[#F97316]",
      dot: "bg-[#F97316]",
      textColor: "text-[#F97316]",
      label: "SEGERA DIBOOKING",
      Icon: Clock,
      timeText: unit.nextStartAt
        ? `Mulai ${formatWibTime(new Date(unit.nextStartAt))}`
        : "Segera dimulai",
    };
  }
  return {
    stripe: "border-l-[#38B764]",
    dot: "bg-[#38B764]",
    textColor: "text-[#38B764]",
    label: "TERSEDIA",
    Icon: CheckSquare,
    timeText: unit.nextStartAt
      ? `Kosong s/d ${formatWibTime(new Date(unit.nextStartAt))}`
      : "Kosong hingga tutup",
  };
}

export function FloorPlanClient({ initialData, initialFilters }: FloorPlanClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [data, setData] = useState<FloorPlanPayload>(initialData);
  const [consoleFilter, setConsoleFilter] = useState<string>(initialFilters.console ?? "");
  const [roomFilter, setRoomFilter] = useState<string>(initialFilters.room ?? "");
  const [gameFilter, setGameFilter] = useState<string>(initialFilters.game ?? "");
  const [availableOnly, setAvailableOnly] = useState<boolean>(
    Boolean(initialFilters.availableOnly),
  );
  const [selectedUnit, setSelectedUnit] = useState<string | null>(initialFilters.unit ?? null);
  const [viewMode, setViewMode] = useState<"map" | "grid">("map");
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);
  const [gameMenuOpen, setGameMenuOpen] = useState<boolean>(false);
  const [staleError, setStaleError] = useState<boolean>(false);
  const gameMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gameMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (gameMenuRef.current && !gameMenuRef.current.contains(e.target as Node)) {
        setGameMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGameMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [gameMenuOpen]);

  const selectedGameObj = data.gamesCatalog.find((g) => g.slug === gameFilter) ?? null;

  const syncUrl = useCallback(
    (next: {
      console?: string;
      room?: string;
      game?: string;
      availableOnly?: boolean;
      unit?: string | null;
    }) => {
      const params = new URLSearchParams();
      if (next.console) params.set("console", next.console);
      if (next.room) params.set("room", next.room);
      if (next.game) params.set("game", next.game);
      if (next.availableOnly) params.set("available", "1");
      if (next.unit) params.set("unit", next.unit);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const fetchFloorPlan = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (consoleFilter) params.set("console", consoleFilter);
      if (roomFilter) params.set("room", roomFilter);
      if (gameFilter) params.set("game", gameFilter);
      if (availableOnly) params.set("available", "1");
      const qs = params.toString();
      const res = await fetch(`/api/floor-plan${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Polling gagal");
      const payload = (await res.json()) as FloorPlanPayload;
      setData(payload);
      setStaleError(false);
    } catch {
      setStaleError(true);
    }
  }, [consoleFilter, roomFilter, gameFilter, availableOnly]);

  // Refetch immediately when filter changes
  useEffect(() => {
    void fetchFloorPlan();
  }, [fetchFloorPlan]);

  // 10s polling paused when tab is hidden
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchFloorPlan();
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, [fetchFloorPlan]);

  // Keep selectedUnit synced if URL query changes externally
  useEffect(() => {
    const u = searchParams.get("unit");
    if (u) setSelectedUnit(u);
  }, [searchParams]);

  const totalUnits = data.zones.reduce((acc, z) => acc + z.units.length, 0);
  const matchedUnits = data.zones.reduce(
    (acc, z) => acc + z.units.filter((u) => u.matchesFilter).length,
    0,
  );
  const activeFilterCount = [consoleFilter, roomFilter, gameFilter, availableOnly].filter(
    Boolean,
  ).length;
  const hasActiveFilter = activeFilterCount > 0;

  function resetFilters() {
    setConsoleFilter("");
    setRoomFilter("");
    setGameFilter("");
    setAvailableOnly(false);
    syncUrl({ unit: selectedUnit });
  }

  return (
    <div className="w-full bg-[#090A0D]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {staleError && (
          <div className="bg-[#F97316]/15 border border-[#F97316] px-4 py-2.5 text-xs font-mono text-[#F97316] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Koneksi terputus - menampilkan data terakhir pukul{" "}
              {formatWibTime(new Date(data.serverNow))} WIB. Mencoba ulang...
            </span>
          </div>
        )}

        {/* Header & Live Summary (tanpa garis bawah berlebih) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
          <div className="space-y-1.5 max-w-xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
              Denah Arena PadDock
            </h1>
            <p className="text-sm text-[#9CA3AF]">
              Pilih unit di denah untuk cek spesifikasi, game terinstal, dan jadwal hari ini.
            </p>
          </div>

          <div className="flex items-center gap-5 sm:gap-6 shrink-0">
            <div className="whitespace-nowrap">
              <p className="text-xs text-[#9CA3AF]">Tersedia Sekarang</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#38B764] tabular-nums whitespace-nowrap">
                {data.summary.available} / {data.summary.total} Unit
              </p>
            </div>
            <div className="border-l border-[#1F232E] pl-5 sm:pl-6 whitespace-nowrap">
              <p className="text-xs text-[#9CA3AF]">Update Live</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                {formatWibTime(new Date(data.serverNow))} WIB
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Compact Toolbar (Filter Collapse + Switch Denah/Daftar — langsung tampil denah!) */}
        <div className="flex lg:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileFilterOpen((v) => !v)}
            aria-expanded={mobileFilterOpen}
            className="h-10 px-3.5 inline-flex items-center gap-2 border border-[#262A36] bg-[#12141A] font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#F5B800]" />
            <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 text-[#9CA3AF] transition-transform duration-150",
                mobileFilterOpen && "rotate-180",
              )}
            />
          </button>

          <div className="flex border border-[#262A36]">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={cn(
                "h-10 px-3 inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase",
                viewMode === "map"
                  ? "bg-[#F5B800] text-[#090A0D]"
                  : "bg-[#12141A] text-[#9CA3AF]",
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Denah
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "h-10 px-3 inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase",
                viewMode === "grid"
                  ? "bg-[#F5B800] text-[#090A0D]"
                  : "bg-[#12141A] text-[#9CA3AF]",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Daftar
            </button>
          </div>
        </div>

        {/* 2-Kolom Workspace: Kiri Sticky Filter (Collapse di Mobile) | Kanan Denah / Daftar */}
        <div className="grid gap-6 lg:grid-cols-[280px_1fr] items-start">
          {/* Kolom Kiri (Sticky di Desktop, Collapsible di Mobile) */}
          <aside
            className={cn(
              "lg:sticky lg:top-24 bg-[#12141A] border border-[#262A36] p-5 space-y-5",
              mobileFilterOpen ? "block" : "hidden lg:block",
            )}
          >
            {/* Switch Mode Tampilan (Desktop) */}
            <div className="hidden lg:grid grid-cols-2 border border-[#262A36]">
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 py-2.5 font-display text-xs font-bold uppercase cursor-pointer transition-colors",
                  viewMode === "map"
                    ? "bg-[#F5B800] text-[#090A0D]"
                    : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6]",
                )}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Denah
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 py-2.5 font-display text-xs font-bold uppercase cursor-pointer transition-colors",
                  viewMode === "grid"
                    ? "bg-[#F5B800] text-[#090A0D]"
                    : "bg-[#0E1015] text-[#9CA3AF] hover:text-[#F3F4F6]",
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Daftar
              </button>
            </div>

            {/* Filter Konsol (Segmented Buttons) */}
            <div className="space-y-2">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Tipe Konsol
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "", label: "Semua" },
                  { value: "PS4", label: "PS4" },
                  { value: "PS5", label: "PS5" },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setConsoleFilter(opt.value);
                      syncUrl({
                        console: opt.value,
                        room: roomFilter,
                        game: gameFilter,
                        availableOnly,
                        unit: selectedUnit,
                      });
                    }}
                    className={cn(
                      "h-9 border font-display text-xs font-bold uppercase transition-colors cursor-pointer",
                      consoleFilter === opt.value
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Ruangan (Segmented Buttons) */}
            <div className="space-y-2">
              <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Kategori Ruangan
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "", label: "Semua" },
                  { value: "REGULAR", label: "Reguler" },
                  { value: "VIP", label: "VIP" },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setRoomFilter(opt.value);
                      syncUrl({
                        console: consoleFilter,
                        room: opt.value,
                        game: gameFilter,
                        availableOnly,
                        unit: selectedUnit,
                      });
                    }}
                    className={cn(
                      "h-9 border font-display text-xs font-bold uppercase transition-colors cursor-pointer",
                      roomFilter === opt.value
                        ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                        : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Game Terinstal (Custom PadDock 0px Dropdown) */}
            <div ref={gameMenuRef} className="relative space-y-2">
              <span className="block font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Game Terinstal
              </span>
              <button
                type="button"
                onClick={() => setGameMenuOpen((v) => !v)}
                aria-expanded={gameMenuOpen}
                aria-haspopup="listbox"
                className={cn(
                  "w-full h-10 px-3 bg-[#0E1015] border text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer",
                  gameMenuOpen
                    ? "border-[#F5B800] text-[#F3F4F6]"
                    : "border-[#262A36] text-[#F3F4F6] hover:border-[#3A4052]",
                )}
              >
                <span className="truncate">
                  {selectedGameObj ? selectedGameObj.title : "Semua Game"}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform duration-150",
                    gameMenuOpen && "rotate-180 text-[#F5B800]",
                  )}
                />
              </button>

              {gameMenuOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-[202px] overflow-y-auto border border-[#3A4052] bg-[#0E1015] divide-y divide-[#1F232E]"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={gameFilter === ""}
                    onClick={() => {
                      setGameFilter("");
                      setGameMenuOpen(false);
                      syncUrl({
                        console: consoleFilter,
                        room: roomFilter,
                        game: "",
                        availableOnly,
                        unit: selectedUnit,
                      });
                    }}
                    className={cn(
                      "w-full h-10 px-3 text-left text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors",
                      gameFilter === ""
                        ? "bg-[#F5B800]/15 text-[#F5B800] font-semibold"
                        : "text-[#D1D5DB] hover:bg-[#191C24]",
                    )}
                  >
                    <span>Semua Game</span>
                    {gameFilter === "" && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                  {data.gamesCatalog.map((g) => {
                    const active = gameFilter === g.slug;
                    return (
                      <button
                        key={g.slug}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setGameFilter(g.slug);
                          setGameMenuOpen(false);
                          syncUrl({
                            console: consoleFilter,
                            room: roomFilter,
                            game: g.slug,
                            availableOnly,
                            unit: selectedUnit,
                          });
                        }}
                        className={cn(
                          "w-full h-10 px-3 text-left text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors",
                          active
                            ? "bg-[#F5B800]/15 text-[#F5B800] font-semibold"
                            : "text-[#D1D5DB] hover:bg-[#191C24]",
                        )}
                      >
                        <span className="truncate">{g.title}</span>
                        <span className="font-mono text-xs text-[#9CA3AF] shrink-0 tabular-nums">
                          {g.unitCount} unit
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Toggle Hanya Tersedia + Reset */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="default"
                onClick={() => {
                  const next = !availableOnly;
                  setAvailableOnly(next);
                  syncUrl({
                    console: consoleFilter,
                    room: roomFilter,
                    game: gameFilter,
                    availableOnly: next,
                    unit: selectedUnit,
                  });
                }}
                className={cn(
                  "flex-1 text-xs",
                  availableOnly &&
                    "bg-[#0F1B14] border-[#38B764] text-[#38B764] hover:bg-[#0F1B14] hover:border-[#38B764] hover:text-[#38B764]",
                )}
              >
                Hanya Tersedia
              </Button>
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={resetFilters}
                  title="Reset filter"
                  aria-label="Reset filter"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>

            {/* Legenda Status & Counter */}
            <div className="border-t border-[#1F232E] pt-4 space-y-3 text-xs">
              <p className="font-mono text-[#9CA3AF] tabular-nums">
                Menampilkan <strong className="text-[#F3F4F6]">{matchedUnits}</strong> dari{" "}
                {totalUnits} unit
              </p>
              <div className="grid grid-cols-2 gap-2 text-[#D1D5DB]">
                <span className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#38B764] shrink-0" /> Tersedia
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#F5B800] shrink-0" /> Terisi
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#F97316] shrink-0" /> Segera Main
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#F43F5E] shrink-0" /> Maintenance
                </span>
              </div>
            </div>
          </aside>

          {/* Kolom Kanan (70% Denah Kursi / Daftar Detail Penuh) */}
          <div className="min-w-0">
            {matchedUnits === 0 ? (
              <div className="bg-[#12141A] border border-[#262A36] px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <Gamepad2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Unit Tidak Ditemukan
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    Tidak ada unit yang cocok dengan kombinasi filter saat ini.
                  </p>
                </div>
                <div className="pt-1">
                  <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
                    Reset Filter
                  </Button>
                </div>
              </div>
            ) : viewMode === "map" ? (
              <LoungeSeatMap
                zones={data.zones}
                selectedUnit={selectedUnit}
                onSelectUnit={(code) => {
                  setSelectedUnit(code);
                  syncUrl({
                    console: consoleFilter,
                    room: roomFilter,
                    game: gameFilter,
                    availableOnly,
                    unit: code,
                  });
                }}
              />
            ) : (
              <div className="space-y-6">
                {data.zones.map((zone) => (
                  <section
                    key={zone.code}
                    className="bg-[#12141A] border border-[#262A36] overflow-hidden"
                  >
                    <div className="bg-[#0E1015] border-b border-[#262A36] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                          {zone.name}
                        </h2>
                        {zone.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                        <span className="text-[#38B764] font-semibold">
                          {zone.availableCount}/{zone.totalCount} Tersedia
                        </span>
                        <span className="text-[#262A36]" aria-hidden="true">
                          |
                        </span>
                        <span className="text-[#F5B800] font-bold">
                          {formatRupiah(zone.todayHourlyRate)}/jam
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-px bg-[#262A36]">
                      {zone.units.map((unit) => {
                        const meta = getUnitStatusMeta(unit);
                        const Icon = meta.Icon;
                        const dimmed = !unit.matchesFilter;
                        const visibleGames = unit.games.slice(0, 2);
                        const extraGames = Math.max(0, unit.games.length - visibleGames.length);

                        return (
                          <button
                            key={unit.code}
                            type="button"
                            disabled={dimmed}
                            onClick={() => {
                              setSelectedUnit(unit.code);
                              syncUrl({
                                console: consoleFilter,
                                room: roomFilter,
                                game: gameFilter,
                                availableOnly,
                                unit: unit.code,
                              });
                            }}
                            className={cn(
                              "w-full text-left rounded-none bg-[#12141A] p-4 transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B800]",
                              dimmed
                                ? "opacity-25 pointer-events-none"
                                : "hover:bg-[#191C24] cursor-pointer",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-lg font-bold text-[#F3F4F6]">
                                {unit.code}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="neutral">{unit.consoleType}</Badge>
                                {zone.roomCategory === "VIP" && (
                                  <Badge variant="tournament">VIP</Badge>
                                )}
                              </div>
                            </div>

                            <div className={cn("mt-3 flex items-center gap-2", meta.textColor)}>
                              <span className={cn("w-2 h-2 shrink-0", meta.dot)} />
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="font-display text-xs font-bold uppercase tracking-[0.06em]">
                                {meta.label}
                              </span>
                            </div>

                            <div className="mt-3.5 pt-3.5 border-t border-[#1F232E] space-y-2.5">
                              <p className="text-xs text-[#9CA3AF] tabular-nums">{meta.timeText}</p>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {visibleGames.map((g) => {
                                  const isMatchedGame = Boolean(
                                    gameFilter && g.slug === gameFilter,
                                  );
                                  return (
                                    <span
                                      key={g.slug}
                                      className={cn(
                                        "px-2 py-0.5 text-xs truncate max-w-[140px] bg-[#0E1015] border",
                                        isMatchedGame
                                          ? "border-[#F5B800] text-[#F5B800]"
                                          : "border-[#1F232E] text-[#9CA3AF]",
                                      )}
                                    >
                                      {g.title}
                                    </span>
                                  );
                                })}
                                {extraGames > 0 && (
                                  <span className="px-2 py-0.5 text-xs font-mono tabular-nums bg-[#0E1015] border border-[#1F232E] text-[#9CA3AF]">
                                    +{extraGames}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>

        <UnitDetailDrawer
          unitCode={selectedUnit}
          onClose={() => {
            setSelectedUnit(null);
            syncUrl({
              console: consoleFilter,
              room: roomFilter,
              game: gameFilter,
              availableOnly,
              unit: null,
            });
          }}
        />
      </div>
    </div>
  );
}
