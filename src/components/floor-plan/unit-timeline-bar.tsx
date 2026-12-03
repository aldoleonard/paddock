"use client";

import { formatWibTime, wibDateAt } from "@/lib/time";
import type { UnitTimelineSegment } from "@/server/services/floor-plan.service";

interface UnitTimelineBarProps {
  date: string;
  openTime: string;
  closeTime: string;
  hasOvernight: boolean;
  serverNow: string;
  segments: UnitTimelineSegment[];
}

export function UnitTimelineBar({
  date,
  openTime,
  closeTime,
  hasOvernight,
  serverNow,
  segments,
}: UnitTimelineBarProps) {
  const startMs = wibDateAt(date, openTime).getTime();
  const baseCloseMs = wibDateAt(date, closeTime).getTime();
  const endMs = hasOvernight ? baseCloseMs + 6 * 3_600_000 : baseCloseMs;
  const totalSpan = Math.max(1, endMs - startMs);

  const nowMs = new Date(serverNow).getTime();
  const nowPct = ((nowMs - startMs) / totalSpan) * 100;
  const showNow = nowPct >= 0 && nowPct <= 100;

  const ticks = hasOvernight
    ? ["10:00", "14:00", "18:00", "22:00", "02:00", "06:00"]
    : ["10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00", "24:00"];

  return (
    <div className="space-y-2">
      <div className="relative h-8 w-full bg-[#0E1015] border border-[#262A36] overflow-hidden">
        {segments.map((seg, idx) => {
          const s = Math.max(startMs, new Date(seg.startAt).getTime());
          const e = Math.min(endMs, new Date(seg.endAt).getTime());
          if (e <= s) return null;
          const left = ((s - startMs) / totalSpan) * 100;
          const width = ((e - s) / totalSpan) * 100;
          const rangeLabel = `${formatWibTime(new Date(seg.startAt))}–${formatWibTime(new Date(seg.endAt))}`;

          return (
            <div
              key={`${seg.kind}-${idx}`}
              title={seg.kind === "TOURNAMENT" ? `Turnamen: ${seg.label ?? ""} (${rangeLabel})` : `Terisi (${rangeLabel})`}
              style={{ left: `${left}%`, width: `${Math.max(width, 1.2)}%` }}
              className={
                seg.kind === "TOURNAMENT"
                  ? "absolute top-0 bottom-0 bg-hatch-tournament border-x border-[#8B5CF6] border-y-2 border-y-[#8B5CF6]"
                  : "absolute top-0 bottom-0 bg-hatch-blocked border-x border-[#3A4052] border-y-2 border-y-[#3A4052]"
              }
            />
          );
        })}

        {showNow && (
          <div
            style={{ left: `${nowPct}%` }}
            className="absolute top-0 bottom-0 w-[2px] bg-[#F5B800] z-10"
            title={`Sekarang (${formatWibTime(new Date(serverNow))} WIB)`}
          />
        )}
      </div>

      <div className="flex items-center justify-between font-mono tabular-nums text-[10px] text-[#9CA3AF]">
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[#9CA3AF]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-[#0E1015] border border-[#262A36]" />
          Tersedia
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-hatch-blocked border border-[#3A4052]" />
          Terisi Booking
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-hatch-tournament border border-[#8B5CF6]" />
          Blok Turnamen
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-0.5 h-3 bg-[#F5B800]" />
          Sekarang
        </span>
      </div>
    </div>
  );
}
