"use client";

import { AlertTriangle, ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/money";
import { formatWibDateTimeShort } from "@/lib/time";

export interface VarianceAlertItem {
  id: string;
  operatorName: string;
  variance: number;
  expectedCash: number;
  actualCash: number;
  closingNote: string | null;
  closedAt: string | null;
}

const MAX_VISIBLE_ALERTS = 3;

export function VarianceAlertsCard({ items }: { items: VarianceAlertItem[] }) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const netVariance = items.reduce((sum, item) => sum + item.variance, 0);
  const visibleItems = items.slice(0, MAX_VISIBLE_ALERTS);
  const remainingCount = Math.max(0, items.length - visibleItems.length);

  return (
    <section className="bg-[#12141A] border border-[#F43F5E]/50">
      {/* Header Bar Ringkas: Default tertutup agar tidak memenuhi layar jika data banyak */}
      <div className="px-4 sm:px-5 py-3 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center justify-between sm:justify-start gap-2 min-w-0 flex-1 cursor-pointer select-none group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 text-[#F43F5E] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors">
              Selisih Kas Shift ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            aria-expanded={expanded}
            aria-label={expanded ? "Tutup daftar selisih kas" : "Buka daftar selisih kas"}
            className="h-7 w-7 inline-flex items-center justify-center text-[#9CA3AF] group-hover:text-[#F5B800] transition-colors cursor-pointer shrink-0"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="flex items-baseline gap-2 text-xs">
            <span className="text-[#9CA3AF]">Akumulasi</span>
            <strong
              className={`font-mono text-xs font-bold tabular-nums ${
                netVariance > 0 ? "text-[#F5B800]" : "text-[#F87171]"
              }`}
            >
              {formatRupiah(netVariance, { signed: true })}
            </strong>
          </div>

          <Link href="/admin/reports?tab=shifts" className="shrink-0">
            <Button variant="secondary" size="sm">
              <span>Audit Shift</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-[#1F232E] divide-y divide-[#1F232E]">
          {visibleItems.map((a) => {
            const isOver = a.variance > 0;
            return (
              <Link
                key={a.id}
                href={`/admin/reports?tab=shifts&shiftId=${encodeURIComponent(a.id)}&q=${encodeURIComponent(a.operatorName)}`}
                className="px-4 sm:px-5 py-3 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4 hover:bg-[#191C24] transition-colors text-xs"
              >
                {/* Identitas operator, waktu & catatan */}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                      <span className="text-sm font-semibold text-[#F3F4F6] truncate">
                        {a.operatorName}
                      </span>
                      {a.closedAt && (
                        <span className="hidden sm:inline font-mono text-xs text-[#9CA3AF] tabular-nums shrink-0">
                          {formatWibDateTimeShort(new Date(a.closedAt))}
                        </span>
                      )}
                      {a.closingNote && (
                        <span className="hidden lg:inline text-xs text-[#9CA3AF] truncate max-w-xs">
                          &ldquo;{a.closingNote}&rdquo;
                        </span>
                      )}
                    </div>

                    {/* Nominal selisih di baris 1 khusus mobile */}
                    <div className="inline-flex sm:hidden items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isOver ? "text-[#F5B800]" : "text-[#F87171]"
                        }`}
                      >
                        {formatRupiah(a.variance, { signed: true })}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                    </div>
                  </div>

                  {/* Mobile meta: waktu saja (catatan lengkap ada di halaman Audit Shift) */}
                  {a.closedAt && (
                    <p className="sm:hidden font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {formatWibDateTimeShort(new Date(a.closedAt))}
                    </p>
                  )}
                  {a.closingNote && (
                    <p className="hidden sm:block lg:hidden text-xs text-[#9CA3AF] truncate">
                      &ldquo;{a.closingNote}&rdquo;
                    </p>
                  )}
                </div>

                {/* Mobile: Strip rekonsiliasi 1 baris presisi Expected [ArrowRight] Aktual */}
                <div className="sm:hidden bg-[#0E1015] px-3 py-2 flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                  <span className="text-[#9CA3AF] truncate">
                    Exp <strong className="text-[#D1D5DB]">{formatRupiah(a.expectedCash)}</strong>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
                  <span className="text-[#9CA3AF] truncate text-right">
                    Akt <strong className="text-[#F3F4F6]">{formatRupiah(a.actualCash)}</strong>
                  </span>
                </div>

                {/* Desktop / Tablet: 1 baris rekonsiliasi Expected [ArrowRight] Aktual & Selisih */}
                <div className="hidden sm:flex items-center justify-between lg:justify-end gap-x-4 shrink-0">
                  <div className="inline-flex items-center gap-2 font-mono text-xs tabular-nums">
                    <span className="text-[#9CA3AF]">
                      Expected <strong className="text-[#D1D5DB]">{formatRupiah(a.expectedCash)}</strong>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
                    <span className="text-[#9CA3AF]">
                      Aktual <strong className="text-[#F3F4F6]">{formatRupiah(a.actualCash)}</strong>
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-2">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        isOver ? "text-[#F5B800]" : "text-[#F87171]"
                      }`}
                    >
                      {formatRupiah(a.variance, { signed: true })}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            );
          })}

          {remainingCount > 0 && (
            <Link
              href="/admin/reports?tab=shifts"
              className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors"
            >
              <span>Lihat {remainingCount} selisih lainnya di Audit Shift</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
