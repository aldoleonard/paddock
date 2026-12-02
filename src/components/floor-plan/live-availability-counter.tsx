"use client";

import { CheckSquare } from "lucide-react";
import { useEffect, useState } from "react";
import type { FloorPlanPayload } from "@/server/services/floor-plan.service";

interface LiveAvailabilityCounterProps {
  initialSummary: {
    available: number;
    total: number;
    byZone: Record<string, number>;
  };
}

export function LiveAvailabilityCounter({ initialSummary }: LiveAvailabilityCounterProps) {
  const [summary, setSummary] = useState(initialSummary);

  useEffect(() => {
    const id = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/floor-plan", { cache: "no-store" });
        if (!res.ok) return;
        const payload = (await res.json()) as FloorPlanPayload;
        setSummary(payload.summary);
      } catch {
        // pertahankan angka terakhir
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="bg-[#0E1015] border border-[#262A36] border-l-4 border-l-[#10B981] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="w-2.5 h-2.5 bg-[#10B981]" />
        <CheckSquare className="h-4 w-4 text-[#10B981]" />
        <span className="font-mono tabular-nums text-lg md:text-xl font-bold text-[#F3F4F6]">
          {summary.available} Unit Tersedia Sekarang
        </span>
        <span className="font-mono tabular-nums text-xs text-[#9CA3AF]">
          (dari {summary.total})
        </span>
      </div>
      <div className="flex items-center gap-3 font-mono tabular-nums text-xs text-[#9CA3AF]">
        <span>PS4: {summary.byZone.REG_PS4 ?? 0}</span>
        <span>·</span>
        <span>PS5: {summary.byZone.REG_PS5 ?? 0}</span>
        <span>·</span>
        <span className="text-[#A78BFA]">VIP: {summary.byZone.VIP ?? 0}</span>
      </div>
    </div>
  );
}
