"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  summary?: ReactNode;
  /**
   * "card": berdiri sendiri di bawah grid kartu — otomatis tersembunyi bila totalPages <= 1.
   * "footer": menyatu di bagian bawah tabel (tanpa nested bg) — kontrol halaman tampil bila totalPages > 1.
   */
  variant?: "card" | "footer";
}

export function PaginationBar({
  page,
  totalPages,
  onPageChange,
  summary,
  variant = "card",
}: PaginationBarProps) {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotal);
  const showControls = safeTotal > 1;

  if (variant === "card" && !showControls) return null;
  if (variant === "footer" && !showControls && !summary) return null;

  const containerClass =
    variant === "card"
      ? "flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border border-[#262A36] bg-[#12141A] text-xs"
      : "flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-[#1F232E] text-xs";

  return (
    <div className={containerClass}>
      <div className="text-[#9CA3AF]">{summary ?? <span />}</div>

      {showControls && (
        <div className="flex items-center justify-between sm:justify-end gap-2 font-mono tabular-nums">
          <span className="text-[#9CA3AF]">
            Hal {safePage} / {safeTotal}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(Math.max(1, safePage - 1))}
              aria-label="Halaman sebelumnya"
              className="h-8 px-2.5 border border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={safePage >= safeTotal}
              onClick={() => onPageChange(Math.min(safeTotal, safePage + 1))}
              aria-label="Halaman berikutnya"
              className="h-8 px-2.5 border border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
