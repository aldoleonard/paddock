"use client";

import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gamepad2,
  Search,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatWibDateShort, formatWibTime } from "@/lib/time";

export interface PublicTournamentCardItem {
  id: string;
  title: string;
  status: string;
  isRegistrationOpen: boolean;
  gameTitle: string;
  gameCoverUrl: string | null;
  startAt: string;
  endAt: string;
  registrationClosedAt: string;
  capacity: number;
  registeredCount: number;
  entryFee: number;
  prizeInfo: string | null;
  myRegistrationStatus: "CONFIRMED" | "PENDING_PAYMENT" | null;
}

type TournamentFilter = "ALL" | "OPEN" | "ONGOING" | "CLOSED";

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  OPEN_REGISTRATION: {
    label: "Buka Pendaftaran",
    className: "bg-[#F5B800] text-[#090A0D]",
  },
  ONGOING: {
    label: "Berlangsung",
    className: "bg-[#F3F4F6] text-[#090A0D]",
  },
  COMPLETED: {
    label: "Selesai",
    className: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
  },
};

const TOURNAMENTS_PER_PAGE = 6;

export function TournamentsCatalogClient({
  tournaments,
}: {
  tournaments: PublicTournamentCardItem[];
}) {
  const [filter, setFilter] = useState<TournamentFilter>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowMs = Date.now();

    function statusRank(t: PublicTournamentCardItem): number {
      const passed = t.status === "OPEN_REGISTRATION" && new Date(t.endAt).getTime() <= nowMs;
      if (t.isRegistrationOpen && !passed) return 0; // Buka Pendaftaran (paling atas)
      if (t.status === "ONGOING") return 1; // Sedang Berlangsung
      if (t.status === "OPEN_REGISTRATION" && !passed) return 2; // Pendaftaran Ditutup, menunggu mulai
      if (t.status === "COMPLETED") return 3; // Selesai
      return 4; // Tidak Terlaksana / Dibatalkan (paling bawah)
    }

    return tournaments
      .filter((t) => {
        if (filter === "OPEN" && !t.isRegistrationOpen) return false;
        if (filter === "ONGOING" && t.status !== "ONGOING") return false;
        if (
          filter === "CLOSED" &&
          !(t.status === "COMPLETED" || (t.status === "OPEN_REGISTRATION" && !t.isRegistrationOpen))
        ) {
          return false;
        }
        if (q) {
          const hay = `${t.title} ${t.gameTitle} ${t.prizeInfo ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rankDiff = statusRank(a) - statusRank(b);
        if (rankDiff !== 0) return rankDiff;
        const aTime = new Date(a.startAt).getTime();
        const bTime = new Date(b.startAt).getTime();
        return statusRank(a) <= 2 ? aTime - bTime : bTime - aTime;
      });
  }, [tournaments, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / TOURNAMENTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * TOURNAMENTS_PER_PAGE, safePage * TOURNAMENTS_PER_PAGE),
    [filtered, safePage],
  );

  return (
    <div className="space-y-6">
      {/* Toolbar Search + Filter Status */}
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
            placeholder="Cari turnamen atau game..."
            aria-label="Cari turnamen atau game"
            className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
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
          aria-label="Filter status turnamen"
        >
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "OPEN", label: "Buka Daftar" },
              { id: "ONGOING", label: "Berlangsung" },
              { id: "CLOSED", label: "Tutup / Selesai" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPage(1);
                }}
                className={`sm:flex-1 lg:flex-none h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                    : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#262A36] bg-[#12141A] px-6 py-12 text-center space-y-2.5">
          <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
            <Trophy className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {filter !== "ALL" || query.trim()
                ? "Turnamen Tidak Ditemukan"
                : "Belum Ada Turnamen"}
            </h2>
            <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
              {filter !== "ALL" || query.trim()
                ? "Tidak ada turnamen yang cocok dengan filter atau kata kunci pencarianmu."
                : "Jadwal turnamen komunitas berikutnya akan tampil otomatis di sini."}
            </p>
          </div>
          {(filter !== "ALL" || query.trim()) && (
            <div className="pt-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setFilter("ALL");
                  setPage(1);
                }}
              >
                Reset Filter
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginated.map((t) => {
              const isSchedulePassed =
                t.status === "OPEN_REGISTRATION" && new Date(t.endAt) <= new Date();
              const isClosedByDeadline =
                t.status === "OPEN_REGISTRATION" && !t.isRegistrationOpen && !isSchedulePassed;
              const status = isSchedulePassed
                ? {
                    label: "Tidak Terlaksana",
                    className: "border border-[#F43F5E]/60 bg-[#090A0D]/90 text-[#F43F5E]",
                  }
                : isClosedByDeadline
                  ? {
                      label: "Pendaftaran Ditutup",
                      className: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
                    }
                  : (STATUS_STYLE[t.status] ?? {
                      label: t.status,
                      className: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
                    });
              const fillPercent = Math.min(
                100,
                Math.round((t.registeredCount / Math.max(1, t.capacity)) * 100),
              );
              const remaining = Math.max(0, t.capacity - t.registeredCount);
              const firstPrize =
                (t.prizeInfo ?? "Trophy + Saldo Bermain")
                  .split(/\s*·\s*|\n|\s*\|\s*/)
                  .map((s) => s.trim())
                  .filter(Boolean)[0] ?? "Trophy + Saldo Bermain";

              return (
                <Link
                  key={t.id}
                  href={`/tournaments/${t.id}`}
                  className="group min-w-0 overflow-hidden border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] transition-colors flex flex-col"
                >
                  <div className="relative aspect-[16/9] w-full bg-[#090A0D] border-b border-[#262A36] overflow-hidden">
                    {t.gameCoverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.gameCoverUrl}
                        alt={t.gameTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Trophy className="h-10 w-10 text-[#262A36]" aria-hidden="true" />
                      </div>
                    )}
                    <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-1 font-display text-[11px] sm:text-xs font-bold uppercase tracking-[0.05em] whitespace-nowrap ${status.className}`}
                      >
                        <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {status.label}
                      </span>
                      {t.myRegistrationStatus && (
                        <span className="inline-flex items-center gap-1 bg-[#F5B800] px-2 py-1 font-display text-[11px] sm:text-xs font-bold uppercase tracking-[0.05em] text-[#090A0D] whitespace-nowrap">
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t.myRegistrationStatus === "CONFIRMED" ? "Terdaftar" : "Pending"}
                        </span>
                      )}
                    </div>
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 border border-[#3A4052] bg-[#090A0D]/90 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-[0.05em] text-[#F3F4F6] max-w-[calc(100%-24px)]">
                      <Gamepad2 className="h-3.5 w-3.5 text-[#F5B800] shrink-0" aria-hidden="true" />
                      <span className="truncate">{t.gameTitle}</span>
                    </span>
                  </div>

                  <div className="px-5 flex-1 flex flex-col justify-between min-w-0">
                    <div className="py-5 space-y-4 min-w-0">
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2
                          title={t.title}
                          className="font-display text-lg font-bold uppercase leading-snug text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors truncate min-w-0"
                        >
                          {t.title.replace(/\s*—\s*/g, " - ")}
                        </h2>
                        <span className="font-mono text-xs font-bold uppercase text-[#F5B800] tabular-nums shrink-0">
                          {t.entryFee === 0 ? "GRATIS" : formatRupiah(t.entryFee)}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs min-w-0">
                        <div className="flex items-center gap-2 text-[#D1D5DB] min-w-0">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" aria-hidden="true" />
                          <span className="truncate">
                            Mulai:{" "}
                            <span className="font-mono tabular-nums">
                              {formatWibDateShort(new Date(t.startAt))},{" "}
                              {formatWibTime(new Date(t.startAt))} WIB
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[#9CA3AF] min-w-0">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                          <span className="truncate">
                            {isSchedulePassed
                              ? "Batas daftar: Sudah terlewat"
                              : t.status === "COMPLETED"
                                ? "Status: Turnamen selesai"
                                : t.status === "ONGOING"
                                  ? "Status: Sedang berlangsung"
                                  : !t.isRegistrationOpen
                                    ? "Batas daftar: Sudah ditutup"
                                    : `Batas daftar: ${formatWibDateShort(new Date(t.registrationClosedAt))}`}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
                          <span>Kuota Peserta</span>
                          <span className="font-mono text-[#F3F4F6] font-bold tabular-nums shrink-0">
                            {t.registeredCount}/{t.capacity} ({remaining} tersisa)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#1F232E]">
                          <div
                            className="h-full bg-[#F5B800]"
                            style={{ width: `${Math.max(fillPercent, 4)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#1F232E] py-3.5 text-xs min-w-0">
                      <span className="text-[#9CA3AF] truncate min-w-0">{firstPrize}</span>
                      <span className="inline-flex items-center gap-1 font-display font-bold uppercase text-[#F5B800] shrink-0">
                        <span>Detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination Bar reusable — hanya tampil saat > 1 halaman */}
          <PaginationBar
            variant="card"
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={
              <span>
                Menampilkan{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{paginated.length}</strong>{" "}
                dari{" "}
                <strong className="font-mono text-[#F3F4F6] tabular-nums">{filtered.length}</strong>{" "}
                turnamen
              </span>
            }
          />
        </div>
      )}
    </div>
  );
}
