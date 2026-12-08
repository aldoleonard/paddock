"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Printer,
  Search,
  UserX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { PaddockDatePicker } from "@/components/booking/paddock-date-picker";
import { ReceiptModal } from "@/components/operator/receipt-modal";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatRupiah } from "@/lib/money";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { checkInBookingAction, markNoShowAction } from "@/server/actions/operator.actions";

interface BookingRow {
  id: string;
  code: string;
  status: string;
  source: string;
  paymentPlan: string;
  balanceMinutesUsed: number;
  customerName: string;
  customerPhone: string | null;
  unitCode: string;
  consoleType: string;
  startLabel: string;
  endLabel: string;
  totalAmount: number;
  paidAmount: number;
  canMarkNoShow: boolean;
}

interface OperatorBookingsClientProps {
  selectedDate: string;
  graceMinutes: number;
  bookings: BookingRow[];
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "critical" | "neutral" }
> = {
  PENDING_PAYMENT: { label: "MENUNGGU BAYAR", variant: "warning" },
  CONFIRMED: { label: "SIAP CHECK-IN", variant: "in-session" },
  ACTIVE: { label: "SEDANG MAIN", variant: "available" },
  COMPLETED: { label: "SELESAI", variant: "neutral" },
  CANCELLED: { label: "DIBATALKAN", variant: "critical" },
  EXPIRED: { label: "KEDALUWARSA", variant: "critical" },
  NO_SHOW: { label: "NO-SHOW", variant: "critical" },
};

type StatusTab = "ALL" | "CONFIRMED" | "ACTIVE" | "PENDING_PAYMENT" | "HISTORY";
const ROWS_PER_PAGE = 10;

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function OperatorBookingsClient({
  selectedDate,
  graceMinutes,
  bookings,
}: OperatorBookingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const [page, setPage] = useState(1);
  const [confirmNoShow, setConfirmNoShow] = useState<{
    id: string;
    code: string;
    name: string;
  } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let confirmed = 0;
    let active = 0;
    let pending = 0;
    let history = 0;
    for (const b of bookings) {
      if (b.status === "CONFIRMED") confirmed += 1;
      else if (b.status === "ACTIVE") active += 1;
      else if (b.status === "PENDING_PAYMENT") pending += 1;
      else history += 1;
    }
    return { all: bookings.length, confirmed, active, pending, history };
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusTab === "CONFIRMED" && b.status !== "CONFIRMED") return false;
      if (statusTab === "ACTIVE" && b.status !== "ACTIVE") return false;
      if (statusTab === "PENDING_PAYMENT" && b.status !== "PENDING_PAYMENT") return false;
      if (
        statusTab === "HISTORY" &&
        !["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW"].includes(b.status)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.unitCode.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusTab, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * ROWS_PER_PAGE, safePage * ROWS_PER_PAGE),
    [filtered, safePage],
  );

  function goToDate(nextDate: string) {
    if (!nextDate) return;
    router.push(`/operator/bookings?date=${encodeURIComponent(nextDate)}`);
  }

  function goToToday() {
    router.push("/operator/bookings");
  }

  function handleCheckIn(code: string) {
    startTransition(async () => {
      const res = await checkInBookingAction({ bookingIdOrCode: code });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Check-in ${res.data.code} (${res.data.unitCode}) berhasil!`);
      router.refresh();
    });
  }

  function executeNoShow() {
    if (!confirmNoShow) return;
    startTransition(async () => {
      const res = await markNoShowAction({ bookingId: confirmNoShow.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Booking ${confirmNoShow.code} ditandai NO-SHOW.`);
      setConfirmNoShow(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Halaman + Custom PadDock Datepicker & Navigasi Hari (tanpa border-b berlebih) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6] whitespace-nowrap">
            Reservasi Hari Ini
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pantau antrean check-in, kirim pengingat WA, dan kelola No-Show (tenggang{" "}
            <span className="font-mono text-[#F3F4F6]">{graceMinutes} menit</span>).
          </p>
        </div>

        <div className="flex items-center gap-1.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => goToDate(shiftIsoDate(selectedDate, -1))}
            aria-label="Hari sebelumnya"
            className="h-10 w-10 shrink-0 border border-[#262A36] bg-[#12141A] text-[#D1D5DB] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex-1 md:flex-none">
            <PaddockDatePicker value={selectedDate} variant="compact" onChange={goToDate} />
          </div>

          <button
            type="button"
            onClick={() => goToDate(shiftIsoDate(selectedDate, 1))}
            aria-label="Hari berikutnya"
            className="h-10 w-10 shrink-0 border border-[#262A36] bg-[#12141A] text-[#D1D5DB] hover:border-[#F5B800] hover:text-[#F5B800] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <Button
            type="button"
            variant="secondary"
            size="default"
            className="shrink-0"
            onClick={goToToday}
          >
            Hari Ini
          </Button>
        </div>
      </div>

      {/* Unified Card: Toolbar Search + Filter Status + Tabel Reservasi (Konsisten dengan Shift & Paket Jam) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="p-4 border-b border-[#1F232E] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 xl:max-w-sm">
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
              placeholder="Cari kode booking, unit, atau nama..."
              aria-label="Cari kode booking, unit, atau nama"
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
            className="grid grid-cols-2 sm:flex gap-1.5 w-full xl:w-auto"
            role="group"
            aria-label="Filter status reservasi"
          >
            {(
              [
                { id: "ALL", label: `Semua (${counts.all})` },
                { id: "CONFIRMED", label: `Siap Check-In (${counts.confirmed})` },
                { id: "ACTIVE", label: `Main (${counts.active})` },
                { id: "PENDING_PAYMENT", label: `Pending (${counts.pending})` },
                { id: "HISTORY", label: `Riwayat (${counts.history})` },
              ] as const
            ).map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.id);
                    setPage(1);
                  }}
                  className={`${
                    tab.id === "ALL" ? "col-span-2 sm:col-span-1" : ""
                  } sm:flex-1 xl:flex-none h-9 px-3 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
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
          <div className="px-6 py-12 text-center space-y-2.5">
            <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
              <CalendarClock className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {query.trim() || statusTab !== "ALL"
                  ? "Reservasi Tidak Ditemukan"
                  : "Belum Ada Jadwal Reservasi"}
              </h2>
              <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                {query.trim() || statusTab !== "ALL"
                  ? "Tidak ada reservasi yang cocok dengan filter atau kata kunci pencarian."
                  : `Belum ada jadwal reservasi yang tercatat untuk tanggal ${selectedDate}.`}
              </p>
            </div>
            {(query.trim() || statusTab !== "ALL") && (
              <div className="pt-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatusTab("ALL");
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
            {/* Desktop Table */}
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0E1015] border-b border-[#262A36] font-display text-xs uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-3 pl-6 pr-4">Kode</th>
                    <th className="py-3 px-4">Unit</th>
                    <th className="py-3 px-4">Pelanggan</th>
                    <th className="py-3 px-4">Jadwal (WIB)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Pembayaran</th>
                    <th className="py-3 pl-4 pr-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F232E]">
                  {paginated.map((b) => {
                    const meta = STATUS_BADGE[b.status] ?? {
                      label: b.status,
                      variant: "neutral" as const,
                    };
                    const isBalanceOnly = b.balanceMinutesUsed > 0 && b.totalAmount === 0;
                    const remaining = Math.max(0, b.totalAmount - b.paidAmount);

                    return (
                      <tr key={b.id} className="hover:bg-[#191C24] transition-colors">
                        <td className="py-3.5 pl-6 pr-4 font-mono font-bold text-[#F5B800] whitespace-nowrap">
                          {b.code}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-display font-bold uppercase text-[#F3F4F6]">
                            {b.unitCode}
                          </span>{" "}
                          <span className="text-[#9CA3AF]">({b.consoleType})</span>
                        </td>
                        <td className="py-3.5 px-4 text-sm text-[#F3F4F6]">{b.customerName}</td>
                        <td className="py-3.5 px-4 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                          {b.startLabel} - {b.endLabel}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isBalanceOnly ? (
                            <>
                              <span className="font-mono text-[#F3F4F6] font-semibold tabular-nums">
                                {b.balanceMinutesUsed.toLocaleString("id-ID")} mnt Saldo
                              </span>
                              <span className="block text-xs text-[#38B764]">
                                Lunas (Saldo)
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-mono text-[#F3F4F6] font-semibold tabular-nums">
                                {formatRupiah(b.totalAmount)}
                              </span>
                              <span
                                className={`block text-xs ${
                                  remaining === 0 && b.totalAmount > 0
                                    ? "text-[#38B764]"
                                    : b.paidAmount > 0
                                      ? "text-[#F5B800]"
                                      : "text-[#9CA3AF]"
                                }`}
                              >
                                {b.paymentPlan === "DP" && remaining > 0
                                  ? `DP ${formatRupiah(b.paidAmount)} · Sisa ${formatRupiah(remaining)}`
                                  : remaining === 0 && b.totalAmount > 0
                                    ? "Lunas"
                                    : `Bayar: ${formatRupiah(b.paidAmount)}`}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {(() => {
                              const waUrl = buildWaMeUrl(
                                b.customerPhone,
                                `Halo ${b.customerName}, pengingat jadwal PadDock untuk unit ${b.unitCode} (${b.startLabel}-${b.endLabel} WIB). Kode Check-In: ${b.code}. Ditunggu di arena!`,
                              );
                              return waUrl ? (
                                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    title="Kirim Pengingat WA"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-[#38B764]" />
                                  </Button>
                                </a>
                              ) : null;
                            })()}
                            {b.status === "CONFIRMED" && (
                              <>
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() => handleCheckIn(b.code)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Check-In</span>
                                </Button>
                                {b.canMarkNoShow && (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() =>
                                      setConfirmNoShow({
                                        id: b.id,
                                        code: b.code,
                                        name: b.customerName,
                                      })
                                    }
                                  >
                                    <UserX className="h-3.5 w-3.5" />
                                    <span>No-Show</span>
                                  </Button>
                                )}
                              </>
                            )}
                            {b.status === "COMPLETED" && (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setReceiptId(b.id)}
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Struk</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Card Layout (Nol Scroll Horizontal di < 1280px) */}
            <div className="xl:hidden divide-y divide-[#1F232E]">
              {paginated.map((b) => {
                const meta = STATUS_BADGE[b.status] ?? {
                  label: b.status,
                  variant: "neutral" as const,
                };
                const isBalanceOnly = b.balanceMinutesUsed > 0 && b.totalAmount === 0;
                const remaining = Math.max(0, b.totalAmount - b.paidAmount);
                const waUrl = buildWaMeUrl(
                  b.customerPhone,
                  `Halo ${b.customerName}, pengingat jadwal PadDock untuk unit ${b.unitCode} (${b.startLabel}-${b.endLabel} WIB). Kode Check-In: ${b.code}. Ditunggu di arena!`,
                );

                return (
                  <div key={b.id} className="p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#F5B800]">{b.code}</span>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                          {b.customerName}
                        </p>
                        <p className="text-[#9CA3AF]">
                          <strong className="font-display uppercase text-[#D1D5DB]">
                            {b.unitCode}
                          </strong>{" "}
                          ({b.consoleType}) ·{" "}
                          <span className="font-mono tabular-nums">
                            {b.startLabel} - {b.endLabel} WIB
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-[#0E1015] px-3.5 py-2.5">
                      <span className="text-[#9CA3AF]">Pembayaran</span>
                      {isBalanceOnly ? (
                        <span className="font-mono text-[#38B764] font-semibold tabular-nums">
                          {b.balanceMinutesUsed.toLocaleString("id-ID")} mnt Saldo (Lunas)
                        </span>
                      ) : (
                        <span className="text-right font-mono tabular-nums">
                          <strong className="text-[#F3F4F6]">{formatRupiah(b.totalAmount)}</strong>{" "}
                          <span
                            className={
                              remaining === 0 && b.totalAmount > 0
                                ? "text-[#38B764]"
                                : "text-[#F5B800]"
                            }
                          >
                            (
                            {b.paymentPlan === "DP" && remaining > 0
                              ? `Sisa ${formatRupiah(remaining)}`
                              : remaining === 0 && b.totalAmount > 0
                                ? "Lunas"
                                : `Bayar ${formatRupiah(b.paidAmount)}`}
                            )
                          </span>
                        </span>
                      )}
                    </div>

                    {(b.status === "CONFIRMED" || b.status === "COMPLETED") && (
                      <div className="flex items-center gap-2 pt-0.5">
                        {b.status === "CONFIRMED" && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            className="flex-1"
                            disabled={isPending}
                            onClick={() => handleCheckIn(b.code)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Check-In</span>
                          </Button>
                        )}
                        {b.status === "CONFIRMED" && b.canMarkNoShow && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="flex-1"
                            disabled={isPending}
                            onClick={() =>
                              setConfirmNoShow({
                                id: b.id,
                                code: b.code,
                                name: b.customerName,
                              })
                            }
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>No-Show</span>
                          </Button>
                        )}
                        {b.status === "COMPLETED" && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            onClick={() => setReceiptId(b.id)}
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Struk</span>
                          </Button>
                        )}
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Chat WhatsApp ${b.customerName}`}
                            title="Kirim Pengingat WA"
                            className="h-9 w-9 border border-[#262A36] bg-[#0E1015] hover:border-[#38B764] inline-flex items-center justify-center text-[#38B764] transition-colors shrink-0"
                          >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <PaginationBar
                variant="footer"
                page={safePage}
                totalPages={totalPages}
                onPageChange={setPage}
                summary={
                  <span>
                    Menampilkan{" "}
                    <strong className="font-mono text-[#F3F4F6] tabular-nums">
                      {paginated.length}
                    </strong>{" "}
                    dari{" "}
                    <strong className="font-mono text-[#F3F4F6] tabular-nums">
                      {filtered.length}
                    </strong>{" "}
                    jadwal
                  </span>
                }
              />
            )}
          </>
        )}
      </section>

      {/* Dialog Konfirmasi No-Show */}
      <AnimatedOverlay
        open={Boolean(confirmNoShow)}
        onClose={() => !isPending && setConfirmNoShow(null)}
        ariaLabel="Konfirmasi Tandai No-Show"
        variant="dialog"
        panelClassName="w-full max-w-md flex flex-col bg-[#12141A] border border-[#262A36]"
      >
        {confirmNoShow && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#F43F5E]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Tandai No-Show
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isPending}
                onClick={() => setConfirmNoShow(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-sm text-[#D1D5DB] leading-relaxed">
              Yakin menandai booking{" "}
              <strong className="font-mono text-[#F5B800]">{confirmNoShow.code}</strong> atas nama{" "}
              <strong className="text-[#F3F4F6]">{confirmNoShow.name}</strong> sebagai{" "}
              <strong className="text-[#F43F5E]">NO-SHOW</strong>? Slot unit akan langsung dilepas
              untuk pelanggan lain.
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={() => setConfirmNoShow(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={executeNoShow}
              >
                {isPending ? "Memproses..." : "Ya, Tandai No-Show"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      <ReceiptModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}
