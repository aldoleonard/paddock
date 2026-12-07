"use client";

import { Coffee, DoorOpen, Sofa, Video } from "lucide-react";
import { formatRupiah } from "@/lib/money";
import { formatWibTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { FloorPlanUnitDto, FloorPlanZoneDto } from "@/server/services/floor-plan.service";

interface LoungeSeatMapProps {
  zones: FloorPlanZoneDto[];
  selectedUnit: string | null;
  onSelectUnit: (unitCode: string) => void;
}

function seatStyle(unit: FloorPlanUnitDto) {
  if (unit.liveStatus === "MAINTENANCE") {
    return {
      box: "border-[#F43F5E]/60 bg-[#12141A]",
      screen: "bg-[#F43F5E]",
      text: "text-[#F43F5E]",
      label: "Maintenance",
    };
  }
  if (unit.liveStatus === "IN_SESSION" && unit.occupancyReason === "TOURNAMENT") {
    return {
      box: "border-[#8B5CF6]/80 bg-[#12141A]",
      screen: "bg-[#8B5CF6]",
      text: "text-[#A78BFA]",
      label: "Turnamen",
    };
  }
  if (unit.liveStatus === "IN_SESSION") {
    return {
      box: unit.isOvertime
        ? "border-[#F43F5E] bg-[#12141A]"
        : "border-[#F5B800]/80 bg-[#12141A]",
      screen: unit.isOvertime ? "bg-[#F43F5E]" : "bg-[#F5B800]",
      text: unit.isOvertime ? "text-[#F43F5E]" : "text-[#F5B800]",
      label: unit.isOvertime
        ? "Overtime"
        : unit.estimatedEndAt
          ? `s/d ${formatWibTime(new Date(unit.estimatedEndAt))}`
          : "Terisi",
    };
  }
  if (unit.liveStatus === "BOOKED_SOON") {
    return {
      box: "border-[#F97316]/80 bg-[#12141A]",
      screen: "bg-[#F97316]",
      text: "text-[#F97316]",
      label: unit.nextStartAt ? `Mulai ${formatWibTime(new Date(unit.nextStartAt))}` : "Segera",
    };
  }
  return {
    box: "border-[#38B764]/60 bg-[#12141A] hover:border-[#38B764] hover:bg-[#191C24]",
    screen: "bg-[#38B764]",
    text: "text-[#38B764]",
    label: "Tersedia",
  };
}

export function LoungeSeatMap({ zones, selectedUnit, onSelectUnit }: LoungeSeatMapProps) {
  const ps4Zone =
    zones.find((z) => z.code === "REG_PS4") ?? zones.find((z) => z.roomCategory === "REGULAR");
  const ps5Zone = zones.find((z) => z.code === "REG_PS5");
  const vipZone = zones.find((z) => z.roomCategory === "VIP");

  return (
    <div className="space-y-2.5">
      <p className="lg:hidden font-mono text-xs text-[#9CA3AF] text-center">
        ← Geser ke samping untuk melihat seluruh denah arena →
      </p>

      <div className="w-full overflow-x-auto border border-[#262A36] bg-[#12141A]">
        <div className="min-w-[660px]">
          {/* Header Bar Seragam dengan Unified Zone Card View Daftar */}
          <div className="bg-[#0E1015] border-b border-[#262A36] px-5 py-3 flex items-center justify-between gap-3">
            <span className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Tampak Atas Arena
            </span>
            <div className="flex items-center gap-4 text-xs text-[#D1D5DB]">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-4 bg-[#38B764]" /> Layar TV
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 border border-[#6B7280] bg-[#191C24]" /> Kursi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Video className="h-3.5 w-3.5 text-[#F5B800]" /> CCTV VIP
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-6 bg-[#0E1015]">

          {/* 1. BELAKANG (ATAS): 3 RUANG VIP PRIVAT (Selalu 3 kolom sejajar agar presisi) */}
          {vipZone && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                  Ruang VIP Privat (OLED 65&quot; · Sofa L · CCTV)
                </h2>
                <span className="font-mono text-xs text-[#F5B800] font-bold tabular-nums">
                  {formatRupiah(vipZone.todayHourlyRate)}/jam
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {vipZone.units.map((unit) => {
                  const s = seatStyle(unit);
                  const dimmed = !unit.matchesFilter;
                  const isSelected = selectedUnit === unit.code;
                  return (
                    <button
                      key={unit.code}
                      type="button"
                      disabled={dimmed}
                      onClick={() => onSelectUnit(unit.code)}
                      className={cn(
                        "relative border p-4 flex flex-col items-center gap-2.5 transition-colors text-center",
                        s.box,
                        isSelected && "ring-2 ring-[#F5B800]",
                        dimmed
                          ? "opacity-25 border-dashed pointer-events-none"
                          : "cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800]",
                      )}
                    >
                      <div className={cn("h-1.5 w-full", s.screen)} />
                      <div className="py-1">
                        <p className="font-display text-base font-bold text-[#F3F4F6]">
                          {unit.code}
                        </p>
                        <p className={cn("text-xs font-semibold tabular-nums", s.text)}>
                          {s.label}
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

          {/* 2. TENGAH: SAYAP KIRI (PS4) | KORIDOR | SAYAP KANAN (PS5) — Selalu 3 kolom presisi */}
          <div className="grid grid-cols-[1fr_84px_1fr] gap-4 items-stretch">
            {/* Sayap Kiri: Reguler PS4 */}
            {ps4Zone && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-1">
                  <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                    {ps4Zone.name}
                  </h2>
                  <span className="font-mono text-xs text-[#F5B800] font-bold tabular-nums">
                    {formatRupiah(ps4Zone.todayHourlyRate)}/jam
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {ps4Zone.units.map((unit) => {
                    const s = seatStyle(unit);
                    const dimmed = !unit.matchesFilter;
                    const isSelected = selectedUnit === unit.code;
                    return (
                      <button
                        key={unit.code}
                        type="button"
                        disabled={dimmed}
                        onClick={() => onSelectUnit(unit.code)}
                        className={cn(
                          "w-full border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors",
                          s.box,
                          isSelected && "ring-2 ring-[#F5B800]",
                          dimmed
                            ? "opacity-25 border-dashed pointer-events-none"
                            : "cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800]",
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={cn("w-1.5 h-8 shrink-0", s.screen)} />
                          <div className="text-left min-w-0">
                            <p className="font-display text-sm font-bold text-[#F3F4F6]">
                              {unit.code}
                            </p>
                            <p className={cn("text-xs font-medium truncate tabular-nums", s.text)}>
                              {s.label}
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
                  <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                    {ps5Zone.name}
                  </h2>
                  <span className="font-mono text-xs text-[#F5B800] font-bold tabular-nums">
                    {formatRupiah(ps5Zone.todayHourlyRate)}/jam
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {ps5Zone.units.map((unit) => {
                    const s = seatStyle(unit);
                    const dimmed = !unit.matchesFilter;
                    const isSelected = selectedUnit === unit.code;
                    return (
                      <button
                        key={unit.code}
                        type="button"
                        disabled={dimmed}
                        onClick={() => onSelectUnit(unit.code)}
                        className={cn(
                          "w-full border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors",
                          s.box,
                          isSelected && "ring-2 ring-[#F5B800]",
                          dimmed
                            ? "opacity-25 border-dashed pointer-events-none"
                            : "cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5B800]",
                        )}
                      >
                        <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                          <span className="h-7 w-1 bg-[#6B7280]" />
                          <span className="h-7 w-3 border border-[#6B7280] bg-[#191C24]" />
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="text-right min-w-0">
                            <p className="font-display text-sm font-bold text-[#F3F4F6]">
                              {unit.code}
                            </p>
                            <p className={cn("text-xs font-medium truncate tabular-nums", s.text)}>
                              {s.label}
                            </p>
                          </div>
                          <span className={cn("w-1.5 h-8 shrink-0", s.screen)} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3. LOBI DEPAN + PINTU MASUK (Flat architectural strip — 0 nested cards) */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 divide-x divide-[#1F232E] border-y border-[#1F232E]">
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#D1D5DB]">
                  Area Tunggu &amp; Loker
                </span>
                <Sofa className="h-4 w-4 text-[#9CA3AF] shrink-0" />
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                  Meja Kasir &amp; Bar F&amp;B
                </span>
                <Coffee className="h-4 w-4 text-[#F5B800] shrink-0" />
              </div>
            </div>

            <div className="w-full bg-[#F5B800] px-4 py-2.5 flex items-center justify-center gap-2 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#090A0D]">
              <DoorOpen className="h-4 w-4" />
              <span>Pintu Masuk / Keluar</span>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
