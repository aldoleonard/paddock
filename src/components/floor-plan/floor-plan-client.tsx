"use client";

import {
  AlertTriangle,
  CheckSquare,
  Clock,
  Gamepad2,
  RotateCcw,
  Trophy,
  Wrench,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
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
    stripe: "border-l-[#10B981]",
    dot: "bg-[#10B981]",
    textColor: "text-[#10B981]",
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
  const [staleError, setStaleError] = useState<boolean>(false);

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
  const hasActiveFilter = Boolean(consoleFilter || roomFilter || gameFilter || availableOnly);

  function resetFilters() {
    setConsoleFilter("");
    setRoomFilter("");
    setGameFilter("");
    setAvailableOnly(false);
    syncUrl({ unit: selectedUnit });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      {staleError && (
        <div className="bg-[#F97316]/15 border border-[#F97316] px-4 py-2 text-xs font-mono text-[#F97316] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Koneksi terputus — menampilkan data terakhir pukul{" "}
            {formatWibTime(new Date(data.serverNow))} WIB · Mencoba ulang...
          </span>
        </div>
      )}

      {/* Header & Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-[28px] font-bold uppercase tracking-[-0.01em]">
            Interactive Floor Plan
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Klik unit untuk melihat spesifikasi, daftar game terinstal, dan timeline ketersediaan
            hari ini.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#12141A] border border-[#262A36] border-l-4 border-l-[#10B981] px-4 py-2.5">
          <div>
            <div className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
              Tersedia Sekarang
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#10B981]">
              {data.summary.available} / {data.summary.total} Unit
            </div>
          </div>
          <div className="border-l border-[#1F232E] pl-3 text-[11px] font-mono tabular-nums text-[#9CA3AF]">
            Update {formatWibTime(new Date(data.serverNow))} WIB
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="fp-console"
              className="block font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF] mb-1.5"
            >
              Tipe Konsol
            </label>
            <select
              id="fp-console"
              value={consoleFilter}
              onChange={(e) => {
                setConsoleFilter(e.target.value);
                syncUrl({
                  console: e.target.value,
                  room: roomFilter,
                  game: gameFilter,
                  availableOnly,
                  unit: selectedUnit,
                });
              }}
              className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6] focus:border-[#F5B800] focus:outline-none"
            >
              <option value="">Semua Konsol</option>
              <option value="PS4">PS4</option>
              <option value="PS5">PS5</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="fp-room"
              className="block font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF] mb-1.5"
            >
              Kategori Ruangan
            </label>
            <select
              id="fp-room"
              value={roomFilter}
              onChange={(e) => {
                setRoomFilter(e.target.value);
                syncUrl({
                  console: consoleFilter,
                  room: e.target.value,
                  game: gameFilter,
                  availableOnly,
                  unit: selectedUnit,
                });
              }}
              className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6] focus:border-[#F5B800] focus:outline-none"
            >
              <option value="">Semua Ruangan</option>
              <option value="REGULAR">Regular</option>
              <option value="VIP">VIP Room</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="fp-game"
              className="block font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF] mb-1.5"
            >
              Filter Game Terinstal
            </label>
            <select
              id="fp-game"
              value={gameFilter}
              onChange={(e) => {
                setGameFilter(e.target.value);
                syncUrl({
                  console: consoleFilter,
                  room: roomFilter,
                  game: e.target.value,
                  availableOnly,
                  unit: selectedUnit,
                });
              }}
              className="w-full h-10 px-3 rounded-none bg-[#0E1015] border border-[#262A36] text-sm text-[#F3F4F6] focus:border-[#F5B800] focus:outline-none"
            >
              <option value="">Semua Game</option>
              {data.gamesCatalog.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.title} ({g.unitCount} unit)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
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
                "flex-1 h-10 px-3 rounded-none border font-display text-xs font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer",
                availableOnly
                  ? "bg-[#10B981]/15 border-[#10B981] text-[#10B981]"
                  : "bg-[#0E1015] border-[#262A36] text-[#9CA3AF] hover:border-[#3A4052] hover:text-[#F3F4F6]",
              )}
            >
              Hanya Tersedia
            </button>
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
        </div>

        <div className="flex items-center justify-between text-xs text-[#9CA3AF] pt-1 border-t border-[#1F232E]">
          <span className="font-mono tabular-nums">
            Menampilkan <strong className="text-[#F3F4F6]">{matchedUnits}</strong> unit cocok dari{" "}
            {totalUnits}
          </span>
          <div className="hidden sm:flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#10B981]" /> Tersedia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#F5B800]" /> Sedang Main
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#F97316]" /> Segera Dibooking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#F43F5E]" /> Maintenance / Overtime
            </span>
          </div>
        </div>
      </div>

      {/* Empty state if 0 match */}
      {matchedUnits === 0 ? (
        <div className="bg-[#12141A] border border-dashed border-[#262A36] p-10 text-center max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 bg-[#0E1015] border border-[#262A36] mx-auto flex items-center justify-center text-[#9CA3AF]">
            <Gamepad2 className="h-6 w-6" />
          </div>
          <h2 className="font-display text-base font-bold uppercase">Unit Tidak Ditemukan</h2>
          <p className="text-sm text-[#9CA3AF]">
            Tidak ada unit yang cocok dengan kombinasi filter saat ini.
          </p>
          <Button type="button" onClick={resetFilters}>
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {data.zones.map((zone) => (
            <section key={zone.code} className="space-y-3">
              {/* Zone Header */}
              <div className="bg-[#0E1015] border border-[#262A36] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-base md:text-lg font-bold uppercase tracking-[0.02em]">
                    {zone.name}
                  </h2>
                  {zone.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums text-xs">
                  <span className="text-[#10B981] font-semibold">
                    {zone.availableCount}/{zone.totalCount} TERSEDIA
                  </span>
                  <span className="text-[#F5B800]">
                    {formatRupiah(zone.todayHourlyRate)}/jam
                  </span>
                </div>
              </div>

              {/* ConsoleBayCard Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                        "w-full text-left rounded-none bg-[#12141A] border border-[#262A36] border-l-4 p-3.5 transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-[#F5B800]",
                        meta.stripe,
                        dimmed
                          ? "opacity-25 border-dashed pointer-events-none"
                          : "hover:bg-[#191C24] hover:border-[#3A4052] cursor-pointer",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold tracking-[0.02em] text-[#F3F4F6]">
                          {unit.code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="neutral">{unit.consoleType}</Badge>
                          {zone.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                        </div>
                      </div>

                      <div className={cn("mt-2 flex items-center gap-1.5", meta.textColor)}>
                        <span className={cn("w-2 h-2 shrink-0", meta.dot)} />
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-display text-[11px] font-bold uppercase tracking-[0.08em]">
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-[#1F232E] font-mono tabular-nums text-xs text-[#9CA3AF]">
                        {meta.timeText}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {visibleGames.map((g) => {
                          const isMatchedGame = Boolean(gameFilter && g.slug === gameFilter);
                          return (
                            <span
                              key={g.slug}
                              className={cn(
                                "px-1.5 py-0.5 text-[11px] truncate max-w-[125px] bg-[#0E1015] border",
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
                          <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-[#0E1015] border border-[#1F232E] text-[#9CA3AF]">
                            +{extraGames}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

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
  );
}
