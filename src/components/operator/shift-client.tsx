"use client";

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Unlock,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/money";
import { closeShiftAction, openShiftAction } from "@/server/actions/shift.actions";
import type { ShiftSummary } from "@/server/services/shift.service";

interface ShiftClientProps {
  activeSessionCount: number;
  pendingFnbCount: number;
  activeShift: {
    id: string;
    operatorName: string;
    openedAtLabel: string;
    openingCash: number;
  } | null;
  activeSummary: ShiftSummary | null;
  recentShifts: Array<{
    id: string;
    operatorName: string;
    openedAtLabel: string;
    closedAtLabel: string;
    openingCash: number;
    expectedCash: number;
    actualCash: number;
    variance: number;
    nonCashTotal: number;
    closingNote: string | null;
  }>;
}

const SHIFTS_PER_PAGE = 5;

function formatThousands(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return "";
  return Number(clean).toLocaleString("id-ID");
}

function parseDigits(formatted: string): number {
  const clean = formatted.replace(/\D/g, "");
  return clean ? Number(clean) : 0;
}

export function ShiftClient({
  activeSessionCount,
  pendingFnbCount,
  activeShift,
  activeSummary,
  recentShifts,
}: ShiftClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [openingCash, setOpeningCash] = useState("200000");
  const [actualCash, setActualCash] = useState(
    activeSummary ? String(activeSummary.expectedCash) : "",
  );
  const [closingNote, setClosingNote] = useState("");
  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<"ALL" | "MATCH" | "DIFF">("ALL");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (activeShift?.id && activeSummary) {
      setActualCash(String(activeSummary.expectedCash));
    }
  }, [activeShift?.id, activeSummary]);

  const filteredShifts = useMemo(() => {
    if (historyFilter === "MATCH") return recentShifts.filter((s) => s.variance === 0);
    if (historyFilter === "DIFF") return recentShifts.filter((s) => s.variance !== 0);
    return recentShifts;
  }, [recentShifts, historyFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredShifts.length / SHIFTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedShifts = useMemo(
    () => filteredShifts.slice((safePage - 1) * SHIFTS_PER_PAGE, safePage * SHIFTS_PER_PAGE),
    [filteredShifts, safePage],
  );

  const historyTotals = useMemo(
    () =>
      filteredShifts.reduce(
        (acc, s) => ({
          totalCash: acc.totalCash + s.actualCash,
          totalNonCash: acc.totalNonCash + s.nonCashTotal,
        }),
        { totalCash: 0, totalNonCash: 0 },
      ),
    [filteredShifts],
  );

  function executeOpenShift(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await openShiftAction({ openingCash: parseDigits(openingCash) });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setOpenModal(false);
      toast.success("Shift kasir berhasil dibuka!");
      router.refresh();
    });
  }

  function executeCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShift) return;
    if (pendingFnbCount > 0) {
      toast.error(
        `Selesaikan ${pendingFnbCount} pesanan F&B mandiri di Control Board terlebih dahulu.`,
      );
      return;
    }
    if (noteInvalid) {
      toast.error("Catatan wajib diisi (min. 5 karakter) karena ada selisih kas.");
      return;
    }
    startTransition(async () => {
      const res = await closeShiftAction({
        shiftId: activeShift.id,
        actualCash: parseDigits(actualCash),
        closingNote: closingNote.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setCloseModal(false);
      toast.success(
        `Shift ditutup. Selisih kas: ${formatRupiah(res.data.variance, { signed: true })}`,
      );
      setClosingNote("");
      router.refresh();
    });
  }

  const parsedActual = parseDigits(actualCash);
  const liveVariance = activeSummary ? parsedActual - activeSummary.expectedCash : 0;
  const noteRequired = liveVariance !== 0;
  const noteInvalid = noteRequired && closingNote.trim().length < 5;

  return (
    <div className="space-y-6">
      {/* Header Halaman + 1 Tombol Aksi Utama (tanpa border-b berlebih) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Shift Kasir &amp; Laci Kas
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pantau arus kas laci aktif, buka shift baru, atau lakukan rekonsiliasi tutup shift.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {activeShift ? (
            <Button
              type="button"
              variant="destructive"
              size="default"
              onClick={() => {
                if (activeSummary) setActualCash(String(activeSummary.expectedCash));
                setCloseModal(true);
              }}
              className="w-full md:w-auto"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Tutup Shift</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="default"
              onClick={() => setOpenModal(true)}
              className="w-full md:w-auto"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Buka Shift Kasir</span>
            </Button>
          )}
        </div>
      </div>

      {/* Status Shift Utama (Full-Width, 0 Nested Cards, 0 Dot Divider) */}
      {activeShift && activeSummary ? (
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="available">SHIFT AKTIF</Badge>
              <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                {activeShift.operatorName}
              </span>
              <span className="text-xs text-[#9CA3AF]">
                Dibuka <span className="font-mono tabular-nums">{activeShift.openedAtLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#9CA3AF]">
              <span>
                <strong className="font-mono text-[#F3F4F6] tabular-nums">
                  {activeSummary.transactionCount}
                </strong>{" "}
                transaksi
              </span>
              <span>
                <strong className="font-mono text-[#F3F4F6] tabular-nums">
                  {activeSessionCount}
                </strong>{" "}
                sesi berjalan
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Modal Awal Kas
              </p>
              <p className="font-mono text-xl xl:text-2xl font-bold text-[#F3F4F6] tabular-nums leading-none whitespace-nowrap">
                {formatRupiah(activeSummary.openingCash)}
              </p>
              <p className="text-xs text-[#9CA3AF]">Saldo awal laci kasir</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Penerimaan Tunai
              </p>
              <p className="font-mono text-xl xl:text-2xl font-bold text-[#38B764] tabular-nums leading-none whitespace-nowrap">
                +{formatRupiah(activeSummary.cashSales)}
              </p>
              <p className="text-xs text-[#9CA3AF]">Transaksi tunai (Cash)</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Non-Tunai
              </p>
              <p className="font-mono text-xl xl:text-2xl font-bold text-[#F3F4F6] tabular-nums leading-none whitespace-nowrap">
                {formatRupiah(activeSummary.nonCashTotal)}
              </p>
              <p className="text-xs text-[#9CA3AF]">QRIS &amp; Midtrans</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Kas Diharapkan
              </p>
              <p className="font-mono text-xl xl:text-2xl font-bold text-[#F5B800] tabular-nums leading-none whitespace-nowrap">
                {formatRupiah(activeSummary.expectedCash)}
              </p>
              <p className="text-xs text-[#9CA3AF]">Modal awal + tunai masuk</p>
            </div>
          </div>

          {pendingFnbCount > 0 && (
            <div className="px-5 sm:px-6 py-3 border-t border-[#1F232E] bg-[#F43F5E]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#F43F5E]">
                Masih ada <strong className="font-mono">{pendingFnbCount} pesanan F&amp;B</strong>{" "}
                belum diantar. Selesaikan dulu sebelum menutup shift.
              </span>
              <Link
                href="/operator"
                className="font-display font-bold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026]"
              >
                Ke Control Board
              </Link>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="warning">SHIFT TERTUTUP</Badge>
              <span className="font-display text-sm font-bold uppercase tracking-[0.04em] text-[#9CA3AF]">
                Laci Kasir Belum Dibuka
              </span>
            </div>
            <span className="text-xs text-[#9CA3AF]">
              <strong className="font-mono text-[#F3F4F6] tabular-nums">
                {activeSessionCount}
              </strong>{" "}
              sesi sedang berjalan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Modal Awal Kas
              </p>
              <p className="font-mono text-xl xl:text-2xl font-bold text-[#6B7280] tabular-nums leading-none whitespace-nowrap">
                Rp 0
              </p>
              <p className="text-xs text-[#9CA3AF]">Isi saat buka shift</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Penerimaan Tunai
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#6B7280] tabular-nums leading-none">
                Rp 0
              </p>
              <p className="text-xs text-[#9CA3AF]">Walk-In &amp; Cash terkunci</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Non-Tunai
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#6B7280] tabular-nums leading-none">
                Rp 0
              </p>
              <p className="text-xs text-[#9CA3AF]">Counter Sale terkunci</p>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Kas Diharapkan
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#6B7280] tabular-nums leading-none">
                Rp 0
              </p>
              <p className="text-xs text-[#9CA3AF]">Klik Buka Shift di kanan atas</p>
            </div>
          </div>
        </section>
      )}

      {/* Riwayat Shift Tertutup — UI 100% Konsisten dengan Tabel Mutasi Saldo (/packages) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
                Riwayat Shift Tertutup
              </h2>
            </div>
            <span className="text-xs text-[#9CA3AF] whitespace-nowrap shrink-0">
              (
              <span className="font-mono tabular-nums text-[#D1D5DB]">
                {filteredShifts.length}
              </span>{" "}
              dari{" "}
              <span className="font-mono tabular-nums text-[#D1D5DB]">{recentShifts.length}</span>{" "}
              shift)
            </span>
          </div>

          <div
            className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto"
            role="group"
            aria-label="Filter status selisih shift"
          >
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "MATCH", label: "Klop" },
                { id: "DIFF", label: "Selisih" },
              ] as const
            ).map((tab) => {
              const active = historyFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setHistoryFilter(tab.id);
                    setPage(1);
                  }}
                  className={`h-9 px-3.5 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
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

        {filteredShifts.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2.5">
            <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
              <Clock className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {historyFilter !== "ALL"
                  ? "Riwayat Shift Tidak Ditemukan"
                  : "Belum Ada Riwayat Shift"}
              </h3>
              <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                {historyFilter !== "ALL"
                  ? "Tidak ada catatan shift tertutup yang cocok dengan filter yang dipilih."
                  : "Catatan shift kasir yang sudah ditutup akan tersimpan otomatis di sini."}
              </p>
            </div>
            {historyFilter !== "ALL" && (
              <div className="pt-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setHistoryFilter("ALL");
                    setPage(1);
                  }}
                >
                  Reset Filter
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0E1015] border-b border-[#262A36] font-display text-xs uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-3 pl-6 pr-4">Waktu Tutup (WIB)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Operator &amp; Catatan</th>
                    <th className="py-3 px-4 text-right">Expected</th>
                    <th className="py-3 px-4 text-right">Aktual</th>
                    <th className="py-3 pl-4 pr-6 text-right">Selisih / Non-Tunai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F232E]">
                  {paginatedShifts.map((s) => {
                    const badgeMeta =
                      s.variance === 0
                        ? { label: "KLOP", variant: "available" as const }
                        : s.variance > 0
                          ? { label: "LEBIH", variant: "in-session" as const }
                          : { label: "KURANG", variant: "critical" as const };

                    return (
                      <tr key={s.id} className="hover:bg-[#191C24] transition-colors">
                        <td className="py-3.5 pl-6 pr-4 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                          {s.closedAtLabel}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-sm text-[#F3F4F6] font-medium">{s.operatorName}</p>
                          {s.closingNote && (
                            <p className="text-xs text-[#9CA3AF] mt-0.5 truncate max-w-xs">
                              {s.closingNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                          {formatRupiah(s.expectedCash)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                          {formatRupiah(s.actualCash)}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              s.variance === 0
                                ? "text-[#38B764]"
                                : s.variance > 0
                                  ? "text-[#F5B800]"
                                  : "text-[#F43F5E]"
                            }`}
                          >
                            {s.variance === 0
                              ? "Rp 0"
                              : formatRupiah(s.variance, { signed: true })}
                          </span>
                          <span className="ml-2 text-[#9CA3AF]">
                            ({formatRupiah(s.nonCashTotal)} QRIS)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="xl:hidden divide-y divide-[#1F232E]">
              {paginatedShifts.map((s) => {
                const badgeMeta =
                  s.variance === 0
                    ? { label: "KLOP", variant: "available" as const }
                    : s.variance > 0
                      ? { label: "LEBIH", variant: "in-session" as const }
                      : { label: "KURANG", variant: "critical" as const };
                return (
                  <div key={s.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          s.variance === 0
                            ? "text-[#38B764]"
                            : s.variance > 0
                              ? "text-[#F5B800]"
                              : "text-[#F43F5E]"
                        }`}
                      >
                        {s.variance === 0
                          ? "Rp 0"
                          : formatRupiah(s.variance, { signed: true })}
                      </span>
                    </div>
                    <p className="text-sm text-[#F3F4F6] font-medium">{s.operatorName}</p>
                    <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF] tabular-nums">
                      <span>{s.closedAtLabel}</span>
                      <span>Aktual: {formatRupiah(s.actualCash)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <PaginationBar
              variant="footer"
              page={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
              summary={
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-1">
                  <span>
                    Total Kas Aktual:{" "}
                    <strong className="font-mono text-[#F5B800] tabular-nums">
                      {formatRupiah(historyTotals.totalCash)}
                    </strong>
                  </span>
                  <span>
                    Total Non-Tunai:{" "}
                    <strong className="font-mono text-[#F3F4F6] tabular-nums">
                      {formatRupiah(historyTotals.totalNonCash)}
                    </strong>
                  </span>
                </div>
              }
            />
          </>
        )}
      </section>

      {/* Dialog Buka Shift Kasir */}
      <AnimatedOverlay
        open={openModal}
        onClose={() => !isPending && setOpenModal(false)}
        ariaLabel="Buka Shift Kasir Baru"
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Buka Shift Kasir
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isPending}
            onClick={() => setOpenModal(false)}
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={executeOpenShift}>
          <div className="p-6 space-y-5">
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Masukkan modal awal uang tunai yang tersedia di laci kasir sebelum menerima transaksi.
            </p>

            <div className="space-y-2.5">
              <Label htmlFor="modal-opening-cash">Modal Awal Laci Kas</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#9CA3AF]">
                  Rp
                </span>
                <Input
                  id="modal-opening-cash"
                  type="text"
                  inputMode="numeric"
                  required
                  className="h-11 pl-11 font-mono text-base font-bold tabular-nums"
                  value={formatThousands(openingCash)}
                  onChange={(e) => setOpeningCash(e.target.value.replace(/\D/g, ""))}
                  placeholder="200.000"
                />
              </div>

              <div className="grid grid-cols-4 border border-[#262A36] divide-x divide-[#262A36]">
                {[
                  { label: "100rb", val: 100000 },
                  { label: "200rb", val: 200000 },
                  { label: "300rb", val: 300000 },
                  { label: "500rb", val: 500000 },
                ].map((preset) => {
                  const active = parseDigits(openingCash) === preset.val;
                  return (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setOpeningCash(String(preset.val))}
                      className={`h-9 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                        active
                          ? "bg-[#F5B800] font-bold text-[#090A0D]"
                          : "bg-[#0E1015] text-[#D1D5DB] hover:bg-[#191C24] hover:text-[#F5B800]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => setOpenModal(false)}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isPending || openingCash === ""}
              className="w-full sm:w-auto"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? "Membuka..." : "Buka Shift Sekarang"}</span>
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* Dialog Tutup Shift & Rekonsiliasi Kas */}
      <AnimatedOverlay
        open={closeModal}
        onClose={() => !isPending && setCloseModal(false)}
        ariaLabel="Tutup Shift & Rekonsiliasi Kas"
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#F43F5E]" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Tutup Shift &amp; Rekonsiliasi
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isPending}
            onClick={() => setCloseModal(false)}
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={executeCloseShift}>
          <div className="p-6 space-y-4 text-xs">
            {pendingFnbCount > 0 && (
              <div className="border border-[#F43F5E]/50 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#F43F5E]">
                Masih ada <strong className="font-mono">{pendingFnbCount} pesanan F&amp;B</strong>{" "}
                belum diantar. Selesaikan dulu di Control Board sebelum tutup shift.
              </div>
            )}

            {activeSessionCount > 0 && (
              <div className="flex items-start gap-2.5 border border-[#F5B800]/50 bg-[#F5B800]/10 px-3.5 py-3 text-xs text-[#F3F4F6] leading-relaxed">
                <AlertTriangle
                  className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Masih ada <strong className="font-mono text-[#F5B800]">{activeSessionCount} sesi aktif</strong>{" "}
                  berjalan. Sesi tetap lanjut dan checkout-nya akan dicatat pada shift berikutnya.
                </span>
              </div>
            )}

            {activeSummary && (
              <div className="h-11 bg-[#0E1015] px-4 flex items-center justify-between">
                <span className="text-[#9CA3AF]">Kas Diharapkan (Expected)</span>
                <strong className="font-mono text-sm text-[#F5B800] tabular-nums">
                  {formatRupiah(activeSummary.expectedCash)}
                </strong>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="modal-actual-cash" className="mb-0">
                  Kas Fisik Aktual di Laci
                </Label>
                {activeSummary && (
                  <button
                    type="button"
                    onClick={() => setActualCash(String(activeSummary.expectedCash))}
                    className="font-mono text-xs text-[#F5B800] hover:text-[#FFD026] transition-colors cursor-pointer"
                  >
                    Samakan Expected
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#9CA3AF]">
                  Rp
                </span>
                <Input
                  id="modal-actual-cash"
                  type="text"
                  inputMode="numeric"
                  required
                  className="h-11 pl-11 font-mono text-base font-bold tabular-nums"
                  value={formatThousands(actualCash)}
                  onChange={(e) => setActualCash(e.target.value.replace(/\D/g, ""))}
                />
              </div>
              <div className="h-11 flex items-center justify-between bg-[#0E1015] px-4 text-xs">
                <span className="text-[#9CA3AF]">Estimasi Selisih Laci</span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    liveVariance === 0
                      ? "text-[#38B764]"
                      : liveVariance > 0
                        ? "text-[#F5B800]"
                        : "text-[#F43F5E]"
                  }`}
                >
                  {liveVariance === 0
                    ? "Klop (Rp 0)"
                    : formatRupiah(liveVariance, { signed: true })}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="modal-closing-note">
                Catatan Tutup Shift{" "}
                {noteRequired ? (
                  <span className="text-[#F43F5E]">(Wajib karena ada selisih)</span>
                ) : (
                  "(Opsional)"
                )}
              </Label>
              <Input
                id="modal-closing-note"
                type="text"
                maxLength={300}
                required={noteRequired}
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                placeholder="Misal: Selisih kembalian receh Rp 1.000"
              />
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => setCloseModal(false)}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending || actualCash === "" || pendingFnbCount > 0 || noteInvalid}
              className="w-full sm:w-auto"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? "Menutup Shift..." : "Tutup Shift (Final)"}</span>
            </Button>
          </div>
        </form>
      </AnimatedOverlay>
    </div>
  );
}
