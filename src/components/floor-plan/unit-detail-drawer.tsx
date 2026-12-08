"use client";

import {
  AlertTriangle,
  CheckSquare,
  Clock,
  Gamepad2,
  PlugZap,
  Search,
  Snowflake,
  Sofa,
  Users,
  Video,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { UnitTimelineBar } from "@/components/floor-plan/unit-timeline-bar";
import { lockBodyScroll } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { LiveUnitStatus, UnitDetailPayload } from "@/server/services/floor-plan.service";

interface UnitDetailDrawerProps {
  unitCode: string | null;
  onClose: () => void;
  /** Jika diberikan (misal dari /booking/new), tombol CTA langsung memilih unit & menutup drawer alih-alih menavigasi ke URL yang sama. */
  onSelectUnit?: (code: string) => void;
}

const DRAWER_TRANSITION_MS = 280;

function renderStatusBadge(status: LiveUnitStatus) {
  switch (status) {
    case "AVAILABLE":
      return (
        <Badge variant="available">
          <CheckSquare className="h-3 w-3" />
          <span>Tersedia</span>
        </Badge>
      );
    case "IN_SESSION":
      return (
        <Badge variant="in-session">
          <Gamepad2 className="h-3 w-3" />
          <span>Sedang Main</span>
        </Badge>
      );
    case "BOOKED_SOON":
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3" />
          <span>Segera Dibooking</span>
        </Badge>
      );
    case "MAINTENANCE":
      return (
        <Badge variant="critical">
          <Wrench className="h-3 w-3" />
          <span>Maintenance</span>
        </Badge>
      );
  }
}

export function UnitDetailDrawer({ unitCode, onClose, onSelectUnit }: UnitDetailDrawerProps) {
  const [renderedUnit, setRenderedUnit] = useState<string | null>(unitCode);
  const [isVisible, setIsVisible] = useState(false);

  const [data, setData] = useState<UnitDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameQuery, setGameQuery] = useState("");

  // Smooth slide-in (right -> left) on open & slide-out (left -> right) on close
  useEffect(() => {
    if (unitCode) {
      setRenderedUnit(unitCode);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => {
      setRenderedUnit(null);
      setData(null);
      setError(null);
      setGameQuery("");
    }, DRAWER_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [unitCode]);

  useEffect(() => {
    if (!unitCode) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/units/${encodeURIComponent(unitCode)}/timeline`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat detail unit.");
        return (await res.json()) as UnitDetailPayload;
      })
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [unitCode]);

  // Lock body scroll for the full lifetime of the rendered drawer (with scrollbar compensation)
  useEffect(() => {
    if (!renderedUnit) return;
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unlock();
    };
  }, [renderedUnit, onClose]);

  if (!renderedUnit || typeof document === "undefined") return null;

  const filteredGames =
    data?.unit.games.filter((g) =>
      g.title.toLowerCase().includes(gameQuery.trim().toLowerCase()),
    ) ?? [];

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop Fade */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-[#090A0D]/75 transition-opacity duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
          isVisible ? "opacity-100" : "opacity-0 pointer-events-none",
        )}
      />

      {/* Sliding Drawer Panel (Slide Left on Open, Slide Right on Close) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detail unit ${renderedUnit}`}
        className={cn(
          "relative z-10 w-full sm:max-w-[480px] h-full bg-[#12141A] border-l border-[#262A36] flex flex-col transform-gpu transition-transform duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity",
          isVisible ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Sticky Header */}
        <div className="px-6 py-4 bg-[#0E1015] border-b border-[#262A36] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-xl font-bold uppercase tracking-[0.02em] text-[#F3F4F6]">
              {data?.unit.code ?? renderedUnit}
            </h2>
            {data && (
              <>
                <Badge variant="neutral">{data.unit.consoleType}</Badge>
                {data.unit.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                {renderStatusBadge(data.unit.liveStatus)}
              </>
            )}
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Tutup">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {loading && (
            <div className="space-y-4">
              <div className="h-16 bg-[#191C24] border border-[#262A36]" />
              <div className="h-24 bg-[#191C24] border border-[#262A36]" />
              <div className="h-32 bg-[#191C24] border border-[#262A36]" />
            </div>
          )}

          {error && (
            <div className="border border-[#F43F5E] bg-[#0E1015] p-4 text-sm text-[#F3F4F6]">
              {error}
            </div>
          )}

          {data && !loading && (
            <>
              {/* Identitas & Tarif Hari Ini */}
              <div className="flex items-end justify-between gap-4 border-b border-[#1F232E] pb-5">
                <div className="space-y-0.5">
                  <p className="text-xs text-[#9CA3AF]">{data.unit.zoneName}</p>
                  <p className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
                    {data.unit.name}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xl font-bold text-[#F5B800] tabular-nums">
                    {formatRupiah(data.unit.todayHourlyRate)}
                    <span className="font-sans text-xs font-normal text-[#9CA3AF]">/jam</span>
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Tarif {data.unit.todayDayType === "WEEKEND" ? "Weekend" : "Weekday"}
                  </p>
                </div>
              </div>

              {/* Spesifikasi Utama */}
              <div className="space-y-3.5 border-b border-[#1F232E] pb-5">
                <div>
                  <p className="text-xs text-[#9CA3AF]">Layar &amp; Audio</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#F3F4F6]">
                    {data.unit.displaySpec}
                  </p>
                </div>
                <div className="grid grid-cols-2 divide-x divide-[#1F232E] pt-1">
                  <div className="pr-3">
                    <p className="text-xs text-[#9CA3AF]">Kapasitas</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#F3F4F6] tabular-nums">
                      {data.unit.capacity} Pemain
                    </p>
                  </div>
                  <div className="pl-3">
                    <p className="text-xs text-[#9CA3AF]">Stik Bawaan</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#F3F4F6] tabular-nums">
                      {data.unit.includedControllers} (+{data.unit.maxExtraControllers} ekstra)
                    </p>
                  </div>
                </div>
              </div>

              {/* Fasilitas & Perlengkapan Unit (2-Col Compact Grid — Mudah Dipindai, 0 Nested Card) */}
              <div className="space-y-3 border-b border-[#1F232E] pb-5">
                <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                  Fasilitas &amp; Perlengkapan
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#E5E7EB]">
                  <li className="bg-[#0E1015] px-3 py-2.5 flex items-center gap-2.5 min-w-0">
                    <Sofa className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                    <span className="truncate">
                      {data.unit.roomCategory === "VIP"
                        ? "Sofa L Empuk (4 Org)"
                        : data.unit.consoleType === "PS5"
                          ? "Sofa 2 Orang Empuk"
                          : "2 Bean Bag Empuk"}
                    </span>
                  </li>
                  <li className="bg-[#0E1015] px-3 py-2.5 flex items-center gap-2.5 min-w-0">
                    <PlugZap className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                    <span className="truncate">Charging Dock</span>
                  </li>
                  <li className="bg-[#0E1015] px-3 py-2.5 flex items-center gap-2.5 min-w-0">
                    <Snowflake className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                    <span className="truncate">
                      {data.unit.roomCategory === "VIP"
                        ? "AC Privat & Tertutup"
                        : "AC & Meja Camilan"}
                    </span>
                  </li>
                  <li className="bg-[#0E1015] px-3 py-2.5 flex items-center gap-2.5 min-w-0">
                    <Wifi className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                    <span className="truncate">
                      {data.unit.roomCategory === "VIP"
                        ? "Wi-Fi & Soundbar"
                        : "Wi-Fi & Headset Port"}
                    </span>
                  </li>
                  {data.unit.roomCategory === "VIP" && (
                    <li className="sm:col-span-2 bg-[#1A160B] px-3 py-2.5 flex items-center gap-2.5 text-[#F5B800] font-medium min-w-0">
                      <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">CCTV 24 Jam (Keamanan Ruang VIP)</span>
                    </li>
                  )}
                </ul>
              </div>

              {/* Timeline Ketersediaan Hari Ini */}
              <div className="space-y-3 border-b border-[#1F232E] pb-5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                    Jadwal Hari Ini ({data.openTime}–
                    {data.hasOvernight ? data.overnightEndTime : data.closeTime} WIB)
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-[#9CA3AF] whitespace-nowrap shrink-0">
                    {new Intl.DateTimeFormat("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(`${data.date}T00:00:00+07:00`))}
                  </span>
                </div>
                <UnitTimelineBar
                  date={data.date}
                  openTime={data.openTime}
                  closeTime={data.closeTime}
                  hasOvernight={data.hasOvernight}
                  serverNow={data.serverNow}
                  segments={data.segments}
                />
              </div>

              {/* Game Terinstal */}
              <div className="space-y-3">
                <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                  Game Terinstal ({data.unit.games.length})
                </h3>

                {data.unit.games.length > 8 && (
                  <div className="relative">
                    <Search
                      className="pointer-events-none h-4 w-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <Input
                      value={gameQuery}
                      onChange={(e) => setGameQuery(e.target.value)}
                      placeholder="Cari game di unit ini..."
                      className="pl-9 pr-9"
                    />
                    {gameQuery && (
                      <button
                        type="button"
                        onClick={() => setGameQuery("")}
                        aria-label="Hapus pencarian"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                {filteredGames.length === 0 ? (
                  <p className="text-sm text-[#9CA3AF] py-4 border border-dashed border-[#262A36] text-center">
                    Tidak ada game yang cocok.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1F232E] border-t border-[#1F232E]">
                    {filteredGames.map((g) => (
                      <div key={g.slug} className="flex items-center gap-3.5 py-3">
                        {g.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={g.coverUrl}
                            alt={g.title}
                            className="h-12 w-20 shrink-0 object-cover border border-[#262A36]"
                          />
                        ) : (
                          <div className="h-12 w-20 shrink-0 bg-[#0E1015] border border-[#262A36] flex items-center justify-center">
                            <Gamepad2 className="h-5 w-5 text-[#3A4052]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-semibold text-[#F3F4F6] truncate">{g.title}</p>
                          <p className="text-xs text-[#9CA3AF] truncate">
                            {g.genre ?? "Console Game"}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#D1D5DB] tabular-nums shrink-0">
                          <Users className="h-3.5 w-3.5 text-[#F5B800]" />
                          <span>{g.maxPlayers ?? 2}P</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer (same surface bg-[#12141A] — no nested card feel) */}
        <div className="px-6 py-4 bg-[#12141A] border-t border-[#262A36] space-y-2">
          {data?.unit.liveStatus === "MAINTENANCE" ? (
            <>
              <div className="flex items-center gap-2 text-xs text-[#F43F5E]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Unit sedang dalam perawatan ({data.unit.notes ?? "tidak beroperasi"}).
                </span>
              </div>
              <Button type="button" size="lg" className="w-full" disabled>
                Unit Tidak Tersedia (Maintenance)
              </Button>
            </>
          ) : onSelectUnit ? (
            <Button
              type="button"
              variant="primary"
              size="default"
              className="w-full"
              onClick={() => {
                onSelectUnit(data?.unit.code ?? renderedUnit);
                onClose();
              }}
            >
              Pilih Unit {data?.unit.code ?? renderedUnit}
            </Button>
          ) : (
            <Link
              href={`/booking/new?unit=${encodeURIComponent(data?.unit.code ?? renderedUnit)}`}
              className="h-11 w-full inline-flex items-center justify-center bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.06em] hover:bg-[#FFD026] transition-colors"
            >
              Booking Unit Ini
            </Link>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
