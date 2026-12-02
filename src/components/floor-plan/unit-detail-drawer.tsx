"use client";

import { AlertTriangle, CheckSquare, Clock, Gamepad2, Search, Wrench, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { UnitTimelineBar } from "@/components/floor-plan/unit-timeline-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/money";
import type { LiveUnitStatus, UnitDetailPayload } from "@/server/services/floor-plan.service";

interface UnitDetailDrawerProps {
  unitCode: string | null;
  onClose: () => void;
}

function renderStatusBadge(status: LiveUnitStatus) {
  switch (status) {
    case "AVAILABLE":
      return (
        <Badge variant="available">
          <CheckSquare className="h-3 w-3" />
          <span>TERSEDIA</span>
        </Badge>
      );
    case "IN_SESSION":
      return (
        <Badge variant="in-session">
          <Gamepad2 className="h-3 w-3" />
          <span>SEDANG MAIN</span>
        </Badge>
      );
    case "BOOKED_SOON":
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3" />
          <span>SEGERA DIBOOKING</span>
        </Badge>
      );
    case "MAINTENANCE":
      return (
        <Badge variant="critical">
          <Wrench className="h-3 w-3" />
          <span>MAINTENANCE</span>
        </Badge>
      );
  }
}

export function UnitDetailDrawer({ unitCode, onClose }: UnitDetailDrawerProps) {
  const [data, setData] = useState<UnitDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameQuery, setGameQuery] = useState("");

  useEffect(() => {
    if (!unitCode) {
      setData(null);
      setError(null);
      setGameQuery("");
      return;
    }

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

  useEffect(() => {
    if (!unitCode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [unitCode, onClose]);

  if (!unitCode) return null;

  const filteredGames =
    data?.unit.games.filter((g) =>
      g.title.toLowerCase().includes(gameQuery.trim().toLowerCase()),
    ) ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end items-end md:items-stretch">
      <div
        className="fixed inset-0 bg-[#090A0D]/80"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detail unit ${unitCode}`}
        className="relative z-10 w-full md:max-w-[500px] max-h-[90dvh] md:max-h-none md:h-full bg-[#191C24] border-t-2 border-t-[#F5B800] md:border-t-0 md:border-l border-[#3A4052] flex flex-col"
      >
        {/* Sticky Header */}
        <div className="px-5 py-4 bg-[#12141A] border-b border-[#262A36] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-xl font-bold uppercase tracking-[0.02em] text-[#F3F4F6]">
              {data?.unit.code ?? unitCode}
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
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading && (
            <div className="space-y-3">
              <div className="h-20 bg-[#12141A] border border-[#1F232E] animate-pulse" />
              <div className="h-24 bg-[#12141A] border border-[#1F232E] animate-pulse" />
              <div className="h-32 bg-[#12141A] border border-[#1F232E] animate-pulse" />
            </div>
          )}

          {error && (
            <div className="bg-[#12141A] border border-[#F43F5E]/40 border-l-4 border-l-[#F43F5E] p-4 text-sm text-[#F3F4F6]">
              {error}
            </div>
          )}

          {data && !loading && (
            <>
              <div>
                <p className="text-xs text-[#9CA3AF]">{data.unit.zoneName}</p>
                <p className="text-sm text-[#F3F4F6] font-medium">{data.unit.name}</p>
              </div>

              {/* Specs Grid */}
              <div className="bg-[#0E1015] border border-[#262A36] grid grid-cols-3 divide-x divide-[#1F232E]">
                <div className="p-3">
                  <div className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Layar
                  </div>
                  <div className="text-xs text-[#F3F4F6] mt-1">{data.unit.displaySpec}</div>
                </div>
                <div className="p-3">
                  <div className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Kapasitas
                  </div>
                  <div className="font-mono tabular-nums text-xs text-[#F3F4F6] mt-1">
                    {data.unit.capacity} Pemain
                  </div>
                </div>
                <div className="p-3">
                  <div className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Stik
                  </div>
                  <div className="font-mono tabular-nums text-xs text-[#F3F4F6] mt-1">
                    {data.unit.includedControllers} Bawaan (+{data.unit.maxExtraControllers})
                  </div>
                </div>
              </div>

              {/* Today Rate */}
              <div className="bg-[#12141A] border border-[#262A36] px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Tarif Berlaku Hari Ini
                  </div>
                  <div className="text-xs text-[#9CA3AF] mt-0.5">
                    Kategori hari: {data.unit.todayDayType}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#F5B800]">
                  {formatRupiah(data.unit.todayHourlyRate)}
                  <span className="text-xs font-normal text-[#9CA3AF]">/jam</span>
                </div>
              </div>

              {/* Daily Timeline */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                    Timeline Hari Ini ({data.openTime}–{data.hasOvernight ? data.overnightEndTime : data.closeTime} WIB)
                  </h3>
                  <span className="font-mono tabular-nums text-[11px] text-[#9CA3AF]">
                    {data.date}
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

              {/* Installed Games */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                    Game Terinstal ({data.unit.games.length})
                  </h3>
                </div>

                {data.unit.games.length > 10 && (
                  <div className="relative">
                    <Search className="h-4 w-4 text-[#9CA3AF] absolute left-3 top-3" />
                    <Input
                      value={gameQuery}
                      onChange={(e) => setGameQuery(e.target.value)}
                      placeholder="Cari game di unit ini..."
                      className="pl-9"
                    />
                  </div>
                )}

                {filteredGames.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] py-3 border border-dashed border-[#262A36] text-center">
                    Tidak ada game yang cocok.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredGames.map((g) => (
                      <div
                        key={g.slug}
                        className="bg-[#0E1015] border border-[#1F232E] px-3 py-2"
                      >
                        <div className="text-xs font-medium text-[#F3F4F6] truncate">
                          {g.title}
                        </div>
                        {g.genre && (
                          <div className="text-[11px] text-[#9CA3AF] mt-0.5">{g.genre}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-4 bg-[#12141A] border-t border-[#262A36] space-y-2">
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
          ) : (
            <Link
              href={`/booking/new?unit=${encodeURIComponent(data?.unit.code ?? unitCode)}`}
              className="h-11 min-h-[44px] w-full inline-flex items-center justify-center bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.04em] hover:bg-[#FFD026]"
            >
              Booking Unit Ini
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
