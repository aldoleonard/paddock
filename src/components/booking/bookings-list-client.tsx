"use client";

import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  LayoutGrid,
  QrCode,
  Receipt,
  Search,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibTime, getWibParts } from "@/lib/time";

export interface BookingTicketItem {
  id: string;
  code: string;
  status: string;
  startAtIso: string;
  endAtIso: string;
  expiresAtIso: string | null;
  durationMinutes: number;
  totalAmount: number;
  balanceMinutesUsed: number;
  paymentPlan: string;
  paymentChannelLabel?: string | null;
  unitCode: string;
  unitName: string;
  consoleType: string;
  zoneName: string;
  roomCategory: string;
}

interface BookingsListClientProps {
  initialTab: "upcoming" | "history";
  serverNowIso: string;
  upcoming: BookingTicketItem[];
  history: BookingTicketItem[];
  counts: {
    active: number;
    pendingPayment: number;
    upcomingTotal: number;
    completed: number;
    historyTotal: number;
  };
}

const PAGE_SIZE = 10;

const SHORT_MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
] as const;

const STATUS_META: Record<
  string,
  {
    label: string;
    cta: string;
    variant: "available" | "in-session" | "warning" | "critical" | "neutral";
  }
> = {
  ACTIVE: { label: "SEDANG MAIN", cta: "Buka Sesi & F&B", variant: "available" },
  PENDING_PAYMENT: { label: "MENUNGGU BAYAR", cta: "Lanjutkan Bayar", variant: "warning" },
  CONFIRMED: { label: "SIAP CHECK-IN", cta: "Digital Pass QR", variant: "in-session" },
  COMPLETED: { label: "SELESAI", cta: "Lihat Detail", variant: "neutral" },
  CANCELLED: { label: "DIBATALKAN", cta: "Lihat Detail", variant: "critical" },
  EXPIRED: { label: "KEDALUWARSA", cta: "Lihat Detail", variant: "critical" },
  NO_SHOW: { label: "NO-SHOW", cta: "Lihat Detail", variant: "critical" },
};

const UPCOMING_FILTERS = [
  { id: "ALL", label: "Semua" },
  { id: "ACTIVE", label: "Sedang Main" },
  { id: "PENDING_PAYMENT", label: "Menunggu Bayar" },
  { id: "CONFIRMED", label: "Siap Check-In" },
] as const;

const HISTORY_FILTERS = [
  { id: "ALL", label: "Semua" },
  { id: "COMPLETED", label: "Selesai" },
  { id: "CANCELLED", label: "Dibatalkan" },
  { id: "EXPIRED", label: "Kedaluwarsa" },
] as const;

function paymentPlanLabel(
  plan: string,
  balanceMinutesUsed: number,
  totalAmount: number,
  channelLabel?: string | null,
) {
  if (balanceMinutesUsed > 0 || plan === "BALANCE") return "Saldo Paket Jam";
  if (totalAmount === 0) return "Bonus / Gratis";
  const ch = channelLabel ? ` (${channelLabel})` : "";
  if (plan === "DP" || plan === "DP_30") return `DP 50%${ch}`;
  if (plan === "FULL") return `Bayar Lunas${ch}`;
  if (plan === "PAY_AT_COUNTER") return "Bayar di Kasir";
  return `${plan}${ch}`;
}

export function BookingsListClient({
  initialTab,
  serverNowIso,
  upcoming,
  history,
  counts,
}: BookingsListClientProps) {
  const [tab, setTab] = useState<"upcoming" | "history">(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const sourceList = tab === "upcoming" ? upcoming : history;
  const filterOptions = tab === "upcoming" ? UPCOMING_FILTERS : HISTORY_FILTERS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sourceList.filter((item) => {
      if (statusFilter !== "ALL") {
        if (statusFilter === "EXPIRED") {
          if (item.status !== "EXPIRED" && item.status !== "NO_SHOW") return false;
        } else if (item.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const hay =
          `${item.code} ${item.unitCode} ${item.unitName} ${item.zoneName} ${item.consoleType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (tab === "upcoming") {
      const rank = (s: string) =>
        s === "ACTIVE" ? 0 : s === "PENDING_PAYMENT" ? 1 : 2;
      return [...list].sort((a, b) => {
        const rd = rank(a.status) - rank(b.status);
        if (rd !== 0) return rd;
        return new Date(a.startAtIso).getTime() - new Date(b.startAtIso).getTime();
      });
    }
    return list;
  }, [sourceList, statusFilter, query, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function switchTab(next: "upcoming" | "history") {
    setTab(next);
    setStatusFilter("ALL");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* Tab Bar + Toolbar Search & Filter (Identik 100% dengan Toolbar Menu Turnamen) */}
      <div className="space-y-4">
        {/* Mode Switcher Utama — konsisten dengan toggle Denah / Daftar */}
        <div
          className="grid grid-cols-2 sm:inline-grid sm:grid-cols-2 border border-[#262A36] bg-[#12141A]"
          role="tablist"
          aria-label="Kategori booking"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "upcoming"}
            onClick={() => switchTab("upcoming")}
            className={`h-10 px-2.5 sm:px-4 inline-flex items-center justify-center gap-1.5 sm:gap-2 font-display text-xs font-bold uppercase tracking-[0.05em] sm:tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
              tab === "upcoming"
                ? "bg-[#F5B800] text-[#090A0D]"
                : "text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F3F4F6]"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Aktif ({counts.upcomingTotal})</span>
            <span className="hidden sm:inline">Mendatang &amp; Aktif ({counts.upcomingTotal})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            onClick={() => switchTab("history")}
            className={`h-10 px-2.5 sm:px-4 inline-flex items-center justify-center gap-1.5 sm:gap-2 border-l border-[#262A36] font-display text-xs font-bold uppercase tracking-[0.05em] sm:tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
              tab === "history"
                ? "bg-[#F5B800] text-[#090A0D]"
                : "text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F3F4F6]"
            }`}
          >
            <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Riwayat ({counts.historyTotal})</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#12141A] border border-[#262A36] p-3.5">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode booking atau unit..."
              aria-label="Cari kode booking atau unit"
              className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="grid grid-cols-2 sm:flex gap-1.5 w-full lg:w-auto"
            role="group"
            aria-label="Filter status booking"
          >
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(opt.id);
                    setPage(1);
                  }}
                  className={`sm:flex-1 lg:flex-none h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Arena Ticket Pass Deck (Tinggi Seragam, Padding Footer Simetris, 1 CTA Per Kartu) */}
      {paginated.length === 0 ? (
        <div className="bg-[#12141A] border border-[#262A36] px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Calendar className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {query || statusFilter !== "ALL"
                ? "Booking Tidak Ditemukan"
                : tab === "upcoming"
                  ? "Belum Ada Jadwal Mendatang"
                  : "Belum Ada Riwayat Booking"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {query || statusFilter !== "ALL"
                ? "Tidak ada booking yang cocok dengan filter atau kata kunci pencarianmu."
                : tab === "upcoming"
                  ? "Pilih unit PS4, PS5, atau Ruang VIP dari denah live untuk mengunci jadwal bermainmu."
                  : "Sesi bermainmu yang sudah selesai atau dibatalkan akan tercatat otomatis di sini."}
            </p>
          </div>
          {query || statusFilter !== "ALL" ? (
            <div className="pt-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("ALL");
                  setPage(1);
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : tab === "upcoming" ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto pt-2">
              <Link href="/booking/new" className="w-full sm:w-auto">
                <Button variant="primary" size="default" className="w-full sm:w-auto">
                  Mulai Booking
                </Button>
              </Link>
              <Link href="/floor-plan" className="w-full sm:w-auto">
                <Button variant="secondary" size="default" className="w-full sm:w-auto">
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  <span>Lihat Denah Live</span>
                </Button>
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3.5">
          {paginated.map((item) => {
            const meta = STATUS_META[item.status] ?? {
              label: item.status,
              cta: "Lihat Detail",
              variant: "neutral" as const,
            };
            const isActive = item.status === "ACTIVE";
            const isPendingPay = item.status === "PENDING_PAYMENT";
            const isHighlighted = isActive || isPendingPay;
            const startDate = new Date(item.startAtIso);
            const endDate = new Date(item.endAtIso);
            const parts = getWibParts(startDate);
            const isOverdueCheckIn =
              item.status === "CONFIRMED" && endDate.getTime() < new Date(serverNowIso).getTime();

            const CtaIcon = isActive
              ? UtensilsCrossed
              : isPendingPay
                ? CreditCard
                : item.status === "CONFIRMED"
                  ? QrCode
                  : Receipt;

            return (
              <article
                key={item.id}
                className={`group bg-[#12141A] border transition-colors grid grid-cols-1 md:grid-cols-[116px_1fr_230px] divide-y md:divide-y-0 md:divide-x divide-[#1F232E] ${
                  isHighlighted
                    ? "border-[#F5B800]/70 hover:border-[#F5B800]"
                    : "border-[#262A36] hover:border-[#3A4052]"
                }`}
              >
                {/* Kiri: Tanggal & Jam Mulai (Menyatu di permukaan kartu, 0 nested cards) */}
                <div className="flex md:flex-col items-center justify-between md:justify-center gap-2 px-4 py-3 md:py-5">
                  <div className="flex md:flex-col items-baseline md:items-center gap-2 md:gap-0.5">
                    <span className="font-mono text-2xl md:text-3xl font-bold leading-none text-[#F3F4F6] tabular-nums">
                      {String(parts.day).padStart(2, "0")}
                    </span>
                    <span className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-[#F5B800]">
                      {SHORT_MONTHS[parts.month - 1]} {parts.year}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                    {formatWibTime(startDate)} WIB
                  </span>
                </div>

                {/* Tengah: Detail Unit & Jadwal */}
                <div className="flex flex-col justify-between min-w-0">
                  <div className="p-4 sm:px-5 sm:py-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={isOverdueCheckIn ? "neutral" : meta.variant}>
                        {isOverdueCheckIn ? "LEWAT JADWAL" : meta.label}
                      </Badge>
                      <Badge variant="neutral">{item.consoleType}</Badge>
                      <span className="font-mono text-xs font-bold text-[#F5B800]">
                        {item.code}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-lg font-bold uppercase tracking-[0.02em] text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors truncate">
                        {item.unitCode} ({item.unitName})
                      </h2>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{item.zoneName}</p>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 py-2.5 border-t border-[#1F232E] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#D1D5DB]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#F5B800]" aria-hidden="true" />
                      <span>
                        {formatWibTime(startDate)} - {formatWibTime(endDate)} WIB (
                        {formatDurationCompact(item.durationMinutes)})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#9CA3AF]">
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {paymentPlanLabel(
                          item.paymentPlan,
                          item.balanceMinutesUsed,
                          item.totalAmount,
                          item.paymentChannelLabel,
                        )}
                      </span>
                    </span>
                    {(isActive || (isPendingPay && item.expiresAtIso)) && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[#F5B800] tabular-nums">
                        <span>{isActive ? "Sisa" : "Batas"}</span>
                        <CountdownTimer
                          targetIso={isActive ? item.endAtIso : item.expiresAtIso!}
                          serverNowIso={serverNowIso}
                          mode={isActive ? "remaining" : "hold"}
                          className="text-xs font-bold"
                        />
                      </span>
                    )}
                  </div>
                </div>

                {/* Kanan: Total & CTA (Menyatu di permukaan kartu, 0 nested cards) */}
                <div className="px-4 sm:px-5 py-4 flex flex-col justify-center gap-3">
                  <div className="flex md:flex-col items-baseline md:items-end justify-between gap-0.5">
                    <span className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      Total
                    </span>
                    <span className="font-mono text-base font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                      {item.balanceMinutesUsed > 0
                        ? `${item.balanceMinutesUsed.toLocaleString("id-ID")} mnt Saldo`
                        : formatRupiah(item.totalAmount)}
                    </span>
                  </div>

                  <Link href={`/bookings/${item.id}`} className="w-full">
                    <Button
                      variant={isHighlighted ? "primary" : "secondary"}
                      size="sm"
                      className="w-full"
                    >
                      <CtaIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{meta.cta}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination Bar reusable — hanya tampil saat > 1 halaman */}
      <PaginationBar
        variant="card"
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        summary={
          <span>
            Menampilkan{" "}
            <strong className="font-mono text-[#F3F4F6] tabular-nums">
              {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filtered.length)}
            </strong>{" "}
            dari{" "}
            <strong className="font-mono text-[#F3F4F6] tabular-nums">{filtered.length}</strong>{" "}
            booking
          </span>
        }
      />
    </div>
  );
}
