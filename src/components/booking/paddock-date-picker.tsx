"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface PaddockDatePickerProps {
  value: string; // YYYY-MM-DD
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
  isWeekend?: boolean;
  /** "card" untuk booking wizard (2 baris), "compact" untuk toolbar/header (1 baris h-10) */
  variant?: "card" | "compact";
  onChange: (isoDate: string) => void;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function parseIso(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split("-").map((v) => Number.parseInt(v, 10));
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    month: Number.isFinite(m) ? m - 1 : new Date().getMonth(),
    day: Number.isFinite(d) ? d : new Date().getDate(),
  };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function PaddockDatePicker({
  value,
  min,
  max,
  isWeekend,
  variant = "card",
  onChange,
}: PaddockDatePickerProps) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseIso(value), [value]);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [parsed.year, parsed.month]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number; disabled: boolean; isWeekend: boolean } | null> =
      [];

    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIso(viewYear, viewMonth, day);
      const dow = new Date(Date.UTC(viewYear, viewMonth, day)).getUTCDay();
      cells.push({
        iso,
        day,
        disabled: Boolean((min && iso < min) || (max && iso > max)),
        isWeekend: dow === 0 || dow === 6,
      });
    }
    return cells;
  }, [viewYear, viewMonth, min, max]);

  function stepMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  const formattedLabel = `${String(parsed.day).padStart(2, "0")} ${MONTH_SHORT[parsed.month]} ${parsed.year}`;

  return (
    <div ref={containerRef} className="relative flex flex-col">
      {/* Mobile & Tablet (< lg): Native OS Date Picker */}
      {variant === "compact" ? (
        <input
          type="date"
          value={value}
          min={min}
          max={max}
          aria-label="Pilih tanggal"
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          className="xl:hidden h-10 border border-[#262A36] bg-[#12141A] px-3 font-mono text-xs font-semibold text-[#F3F4F6] focus:outline-none focus:border-[#F5B800] [color-scheme:dark]"
        />
      ) : (
        <label className="xl:hidden border border-[#262A36] bg-[#0E1015] px-3 py-2 flex flex-col justify-center gap-1 focus-within:border-[#F5B800] transition-colors">
          <span className="flex items-center justify-between font-display text-xs font-bold uppercase tracking-[0.04em] text-[#9CA3AF]">
            <span>Tanggal Lain</span>
            <span className="font-mono text-xs text-[#F5B800]">
              {isWeekend ? "Weekend" : "Weekday"}
            </span>
          </span>
          <input
            type="date"
            value={value}
            min={min}
            max={max}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            className="w-full bg-transparent font-mono text-xs font-semibold text-[#F3F4F6] focus:outline-none [color-scheme:dark]"
          />
        </label>
      )}

      {/* Desktop (xl+): Custom PadDock 0px Tactical Date Picker */}
      {variant === "compact" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`hidden xl:inline-flex h-10 items-center justify-between gap-3 border px-3.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
            open
              ? "border-[#F5B800] bg-[#191C24] text-[#F5B800]"
              : "border-[#262A36] bg-[#12141A] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800]"
          }`}
        >
          <span>{formattedLabel}</span>
          <Calendar className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`hidden xl:flex h-full w-full flex-col justify-center gap-1 border px-3 py-2 text-left transition-colors cursor-pointer ${
            open
              ? "border-[#F5B800] bg-[#191C24]"
              : "border-[#262A36] bg-[#0E1015] hover:border-[#3A4052]"
          }`}
        >
          <span className="flex items-center justify-between gap-2 font-display text-xs font-bold uppercase tracking-[0.04em] text-[#9CA3AF]">
            <span>Tanggal Lain</span>
            <span className="font-mono text-xs text-[#F5B800]">
              {isWeekend ? "Weekend" : "Weekday"}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 font-mono text-xs font-semibold text-[#F3F4F6] tabular-nums">
            <span>{formattedLabel}</span>
            <Calendar className="h-3.5 w-3.5 text-[#F5B800] shrink-0" aria-hidden="true" />
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Pilih tanggal bermain"
          className="hidden lg:block absolute right-0 top-[calc(100%+6px)] z-40 w-[288px] border border-[#3A4052] bg-[#12141A] p-3.5 space-y-3 animate-modal-panel"
        >
          {/* Header Bulan */}
          <div className="flex items-center justify-between gap-2 border-b border-[#262A36] pb-2.5">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Bulan sebelumnya"
              className="h-7 w-7 border border-[#262A36] bg-[#0E1015] text-[#D1D5DB] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Bulan berikutnya"
              className="h-7 w-7 border border-[#262A36] bg-[#0E1015] text-[#D1D5DB] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Nama Hari */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day, idx) => (
              <span
                key={day}
                className={`font-display text-[10px] font-bold uppercase py-1 ${
                  idx === 0 || idx === 6 ? "text-[#F5B800]" : "text-[#9CA3AF]"
                }`}
              >
                {day}
              </span>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const isSelected = cell.iso === value;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`h-8 font-mono text-xs tabular-nums border transition-colors ${
                    isSelected
                      ? "border-[#F5B800] bg-[#F5B800] font-bold text-[#090A0D] cursor-pointer"
                      : cell.disabled
                        ? "border-transparent bg-transparent text-[#4B5563] cursor-not-allowed"
                        : cell.isWeekend
                          ? "border-[#262A36] bg-[#0E1015] text-[#F5B800] hover:border-[#F5B800] hover:bg-[#191C24] cursor-pointer"
                          : "border-[#262A36] bg-[#0E1015] text-[#F3F4F6] hover:border-[#F5B800] hover:text-[#F5B800] cursor-pointer"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-[#262A36] pt-2 text-[10px] font-mono text-[#9CA3AF]">
            <span>Tarif akhir pekan</span>
            <span className="text-[#F5B800]">Sab / Min</span>
          </div>
        </div>
      )}
    </div>
  );
}
