"use client";

import {
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  ReceiptText,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import {
  createOperatorAccountAction,
  markPaymentRefundedAction,
  toggleOperatorActiveAction,
} from "@/server/actions/admin-reports.actions";

interface AdminReportsClientProps {
  initialTab?: TabKey;
  initialQuery?: string;
  initialShiftId?: string | null;
  shifts: Array<{
    id: string;
    operatorName: string;
    status: string;
    openedAt: string;
    expectedCash: number | null;
    actualCash: number | null;
    variance: number | null;
    nonCashTotal: number | null;
  }>;
  payments: Array<{
    id: string;
    orderId: string;
    purpose: string;
    method: string;
    status: string;
    amount: number;
    bookingCode: string | null;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    orderId: string;
    amount: number;
    targetLabel: string;
    customerName: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    actorName: string;
    createdAt: string;
  }>;
  operators: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
  }>;
}

type TabKey = "transactions" | "shifts" | "refunds" | "audit" | "staff";
const PAGE_SIZE = 10;

export function AdminReportsClient({
  initialTab = "transactions",
  initialQuery = "",
  initialShiftId = null,
  shifts,
  payments,
  refunds,
  auditLogs,
  operators,
}: AdminReportsClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [focusedShiftId, setFocusedShiftId] = useState<string | null>(initialShiftId);
  const [page, setPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  // Modals
  const [createStaffOpen, setCreateStaffOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<
    AdminReportsClientProps["refunds"][number] | null
  >(null);
  const [refundNote, setRefundNote] = useState("");
  const [toggleStaffTarget, setToggleStaffTarget] = useState<
    AdminReportsClientProps["operators"][number] | null
  >(null);

  const [opName, setOpName] = useState("");
  const [opEmail, setOpEmail] = useState("");
  const [opPhone, setOpPhone] = useState("");
  const [opPassword, setOpPassword] = useState("");
  const [showOpPassword, setShowOpPassword] = useState(false);

  function switchTab(next: TabKey) {
    setTab(next);
    setQuery("");
    setFocusedShiftId(null);
    setPage(1);
  }

  const q = query.trim().toLowerCase();

  const filteredPayments = useMemo(() => {
    if (!q) return payments;
    return payments.filter(
      (p) =>
        p.orderId.toLowerCase().includes(q) ||
        p.purpose.toLowerCase().includes(q) ||
        p.method.toLowerCase().includes(q) ||
        (p.bookingCode ?? "").toLowerCase().includes(q),
    );
  }, [payments, q]);

  const filteredShifts = useMemo(() => {
    if (focusedShiftId) {
      return shifts.filter((s) => s.id === focusedShiftId);
    }
    if (!q) return shifts;
    return shifts.filter(
      (s) => s.operatorName.toLowerCase().includes(q) || s.openedAt.toLowerCase().includes(q),
    );
  }, [shifts, q, focusedShiftId]);

  const filteredAudit = useMemo(() => {
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q),
    );
  }, [auditLogs, q]);

  const activeTotalCount =
    tab === "transactions"
      ? filteredPayments.length
      : tab === "shifts"
        ? filteredShifts.length
        : tab === "audit"
          ? filteredAudit.length
          : 0;
  const totalPages = Math.max(1, Math.ceil(activeTotalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedPayments = useMemo(
    () => filteredPayments.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredPayments, safePage],
  );
  const pagedShifts = useMemo(
    () => filteredShifts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredShifts, safePage],
  );
  const pagedAudit = useMemo(
    () => filteredAudit.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredAudit, safePage],
  );

  function executeRefund() {
    if (!refundTarget) return;
    startTransition(async () => {
      const res = await markPaymentRefundedAction({
        paymentId: refundTarget.id,
        note: refundNote.trim() || "Transfer refund selesai oleh admin",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Status pembayaran diperbarui menjadi REFUNDED.");
      setRefundTarget(null);
      setRefundNote("");
      router.refresh();
    });
  }

  function handleCreateOperator(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createOperatorAccountAction({
        name: opName,
        email: opEmail,
        phone: opPhone.trim() || undefined,
        password: opPassword,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Akun operator ${res.data.email} dibuat!`);
      setOpName("");
      setOpEmail("");
      setOpPhone("");
      setOpPassword("");
      setShowOpPassword(false);
      setCreateStaffOpen(false);
      router.refresh();
    });
  }

  function executeToggleStaff() {
    if (!toggleStaffTarget) return;
    startTransition(async () => {
      const res = await toggleOperatorActiveAction({ userId: toggleStaffTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.data.isActive ? "Akun staff diaktifkan." : "Akun staff dinonaktifkan.");
      setToggleStaffTarget(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header + CSV Export (Seragam PadDock, 0 border-b) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Laporan, Refund &amp; Audit
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Rekonsiliasi transaksi, audit shift kasir, antrean refund manual, log aktivitas, dan
            akun staff.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
          <a href="/api/admin/reports/export?type=transactions" className="w-full sm:w-auto">
            <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV Transaksi</span>
            </Button>
          </a>
          <a href="/api/admin/reports/export?type=shifts" className="w-full sm:w-auto">
            <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV Shift</span>
            </Button>
          </a>
        </div>
      </div>

      {/* Unified Card Container (0 Nested Cards, Standard Filter Tabs & PaginationBar) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        {/* Searchbar + Tabs (Searchbar di atas/kiri konsisten dengan halaman lain) */}
        <div className="p-3.5 sm:p-4 border-b border-[#1F232E] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {(tab === "transactions" || tab === "shifts" || tab === "audit") && (
            <div className="relative flex-1 xl:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setFocusedShiftId(null);
                  setPage(1);
                }}
                placeholder={
                  tab === "transactions"
                    ? "Cari order ID, kode, metode..."
                    : tab === "shifts"
                      ? "Cari nama operator..."
                      : "Cari aktor, aksi, entitas..."
                }
                aria-label="Cari data laporan"
                className="w-full h-10 bg-[#0E1015] border border-[#262A36] pl-9 pr-10 text-sm text-[#F3F4F6] placeholder:text-[#9CA3AF] focus-visible:outline-none focus-visible:border-[#F5B800]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFocusedShiftId(null);
                    setPage(1);
                  }}
                  aria-label="Hapus pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div
            className="grid grid-cols-2 sm:flex gap-1.5 w-full xl:w-auto"
            role="tablist"
            aria-label="Kategori laporan dan audit"
          >
            {(
              [
                ["transactions", `Transaksi (${payments.length})`],
                ["shifts", `Shift (${shifts.length})`],
                ["refunds", `Refund (${refunds.length})`],
                ["audit", "Audit Log"],
                ["staff", `Staff (${operators.length})`],
              ] as const
            ).map(([k, label]) => {
              const active = tab === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchTab(k)}
                  className={`sm:flex-1 xl:flex-none h-9 px-3 border text-center font-display text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
                    k === "transactions" ? "col-span-2 sm:col-span-1" : ""
                  } ${
                    active
                      ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                      : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {tab === "staff" && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full lg:w-auto shrink-0"
              onClick={() => setCreateStaffOpen(true)}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Operator</span>
            </Button>
          )}
        </div>

        {/* TAB 1: TRANSAKSI */}
        {tab === "transactions" && (
          <>
            {pagedPayments.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-3">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <ReceiptText className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Transaksi Tidak Ditemukan
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    {q
                      ? "Tidak ada transaksi yang cocok dengan kata kunci pencarian."
                      : "Belum ada transaksi yang tercatat di sistem."}
                  </p>
                </div>
                {q && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="hidden xl:block overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="py-3 pl-5 pr-3">Order ID</th>
                        <th className="py-3 px-3">Tujuan</th>
                        <th className="py-3 px-3">Metode</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Nominal</th>
                        <th className="py-3 pl-3 pr-5 text-right">Waktu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E]">
                      {pagedPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#191C24] transition-colors">
                          <td className="py-3.5 pl-5 pr-3 font-mono font-semibold text-[#F3F4F6]">
                            {p.orderId}
                          </td>
                          <td className="py-3.5 px-3 text-[#D1D5DB]">
                            {formatEnumLabel(p.purpose)}{" "}
                            {p.bookingCode ? (
                              <span className="font-mono text-[#F5B800]">({p.bookingCode})</span>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[#9CA3AF]">
                            {formatEnumLabel(p.method)}
                          </td>
                          <td className="py-3.5 px-3">
                            <Badge
                              variant={
                                p.status === "SETTLED"
                                  ? "available"
                                  : p.status === "REFUND_DUE"
                                    ? "critical"
                                    : "neutral"
                              }
                            >
                              {formatEnumLabel(p.status)}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono font-bold text-[#F5B800] tabular-nums">
                            {formatRupiah(p.amount)}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                            {p.createdAt}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="xl:hidden divide-y divide-[#1F232E]">
                  {pagedPayments.map((p) => (
                    <div key={p.id} className="p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#F3F4F6] truncate">
                          {p.orderId}
                        </span>
                        <Badge
                          variant={
                            p.status === "SETTLED"
                              ? "available"
                              : p.status === "REFUND_DUE"
                                ? "critical"
                                : "neutral"
                          }
                        >
                          {formatEnumLabel(p.status)}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[#9CA3AF]">
                        <span className="truncate">
                          {formatEnumLabel(p.purpose)} {p.bookingCode ? `(${p.bookingCode})` : ""}
                        </span>
                        <span className="font-mono shrink-0">{formatEnumLabel(p.method)}</span>
                      </div>
                      <div className="flex items-center justify-between font-mono tabular-nums pt-0.5">
                        <span className="text-xs text-[#9CA3AF]">{p.createdAt}</span>
                        <strong className="text-sm text-[#F5B800]">
                          {formatRupiah(p.amount)}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>

                <PaginationBar
                  variant="footer"
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  summary={
                    <>
                      Menampilkan{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {pagedPayments.length}
                      </strong>{" "}
                      dari{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {filteredPayments.length}
                      </strong>{" "}
                      transaksi
                    </>
                  }
                />
              </>
            )}
          </>
        )}

        {/* TAB 2: SHIFT KASIR */}
        {tab === "shifts" && (
          <>
            {focusedShiftId && (
              <div className="px-4 sm:px-5 py-2.5 border-b border-[#1F232E] bg-[#0E1015] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#D1D5DB]">
                  Menampilkan data shift terpilih dari peringatan{" "}
                  <strong className="text-[#F5B800]">Selisih Kas Shift</strong>.
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFocusedShiftId(null);
                    setQuery("");
                    setPage(1);
                  }}
                >
                  Tampilkan Semua Shift
                </Button>
              </div>
            )}
            {pagedShifts.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-3">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <ClipboardList className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Shift Kasir Tidak Ditemukan
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    {q
                      ? "Tidak ada data shift kasir yang cocok dengan kata kunci pencarian."
                      : "Belum ada riwayat shift kasir yang tercatat."}
                  </p>
                </div>
                {q && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="hidden xl:block overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="py-3 pl-5 pr-3">Operator</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Dibuka</th>
                        <th className="py-3 px-3 text-right">Expected</th>
                        <th className="py-3 px-3 text-right">Aktual</th>
                        <th className="py-3 pl-3 pr-5 text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E]">
                      {pagedShifts.map((s) => (
                        <tr key={s.id} className="hover:bg-[#191C24] transition-colors">
                          <td className="py-3.5 pl-5 pr-3 font-semibold text-[#F3F4F6]">
                            {s.operatorName}
                          </td>
                          <td className="py-3.5 px-3">
                            <Badge variant={s.status === "OPEN" ? "available" : "neutral"}>
                              {formatEnumLabel(s.status)}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                            {s.openedAt}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-[#D1D5DB] tabular-nums">
                            {s.expectedCash != null ? formatRupiah(s.expectedCash) : "-"}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-[#F3F4F6] tabular-nums">
                            {s.actualCash != null ? formatRupiah(s.actualCash) : "-"}
                          </td>
                          <td
                            className={`py-3.5 pl-3 pr-5 text-right font-mono font-bold tabular-nums ${
                              s.variance == null
                                ? "text-[#9CA3AF]"
                                : s.variance === 0
                                  ? "text-[#38B764]"
                                  : s.variance > 0
                                    ? "text-[#F5B800]"
                                    : "text-[#F87171]"
                            }`}
                          >
                            {s.variance != null ? formatRupiah(s.variance, { signed: true }) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="xl:hidden divide-y divide-[#1F232E]">
                  {pagedShifts.map((s) => (
                    <div key={s.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                            {s.operatorName}
                          </p>
                          <p className="font-mono text-xs text-[#9CA3AF] tabular-nums mt-0.5">
                            {s.openedAt}
                          </p>
                        </div>
                        <Badge variant={s.status === "OPEN" ? "available" : "neutral"}>
                          {formatEnumLabel(s.status)}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 bg-[#0E1015] p-3 font-mono tabular-nums text-xs">
                        <div className="min-w-0">
                          <span className="text-[#9CA3AF] block">Expected</span>
                          <span className="text-[#D1D5DB] truncate block">
                            {s.expectedCash != null ? formatRupiah(s.expectedCash) : "-"}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#9CA3AF] block">Aktual</span>
                          <span className="text-[#F3F4F6] truncate block">
                            {s.actualCash != null ? formatRupiah(s.actualCash) : "-"}
                          </span>
                        </div>
                        <div className="min-w-0 text-right">
                          <span className="text-[#9CA3AF] block">Selisih</span>
                          <strong
                            className={
                              s.variance == null
                                ? "text-[#9CA3AF]"
                                : s.variance === 0
                                  ? "text-[#38B764]"
                                  : s.variance > 0
                                    ? "text-[#F5B800]"
                                    : "text-[#F87171]"
                            }
                          >
                            {s.variance != null ? formatRupiah(s.variance, { signed: true }) : "-"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <PaginationBar
                  variant="footer"
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  summary={
                    <>
                      Menampilkan{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {pagedShifts.length}
                      </strong>{" "}
                      dari{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {filteredShifts.length}
                      </strong>{" "}
                      shift
                    </>
                  }
                />
              </>
            )}
          </>
        )}

        {/* TAB 3: REFUNDS */}
        {tab === "refunds" && (
          <div className="divide-y divide-[#1F232E]">
            {refunds.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-[#38B764]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Tidak Ada Antrean Refund
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    Semua permintaan pengembalian dana pelanggan sudah diproses.
                  </p>
                </div>
              </div>
            ) : (
              refunds.map((r) => (
                <div
                  key={r.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="font-mono font-bold text-[#F3F4F6]">{r.orderId}</span>
                      <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                        {formatRupiah(r.amount)}
                      </span>
                    </div>
                    <p className="text-[#9CA3AF]">
                      {r.customerName} - {r.targetLabel}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full sm:w-auto shrink-0"
                    disabled={isPending}
                    onClick={() => {
                      setRefundTarget(r);
                      setRefundNote("");
                    }}
                  >
                    Tandai Sudah Refund
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: AUDIT LOG */}
        {tab === "audit" && (
          <>
            {pagedAudit.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-3">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Log Aktivitas Tidak Ditemukan
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    {q
                      ? "Tidak ada log audit yang cocok dengan kata kunci pencarian."
                      : "Belum ada aktivitas audit yang tercatat."}
                  </p>
                </div>
                {q && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="hidden xl:block overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1F232E] font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                        <th className="py-3 pl-5 pr-3">Waktu</th>
                        <th className="py-3 px-3">Aktor</th>
                        <th className="py-3 px-3">Aksi</th>
                        <th className="py-3 pl-3 pr-5 text-right">Entitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232E]">
                      {pagedAudit.map((l) => (
                        <tr key={l.id} className="hover:bg-[#191C24] transition-colors">
                          <td className="py-3.5 pl-5 pr-3 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                            {l.createdAt}
                          </td>
                          <td className="py-3.5 px-3 font-medium text-[#F3F4F6]">{l.actorName}</td>
                          <td className="py-3.5 px-3 font-mono text-[#F5B800]">
                            {formatEnumLabel(l.action)}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right font-mono text-[#9CA3AF]">
                            {l.entityType}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="xl:hidden divide-y divide-[#1F232E]">
                  {pagedAudit.map((l) => (
                    <div key={l.id} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F3F4F6] truncate">{l.actorName}</span>
                        <span className="font-mono text-xs text-[#9CA3AF] shrink-0">
                          {l.entityType}
                        </span>
                      </div>
                      <p className="font-mono text-[#F5B800]">{formatEnumLabel(l.action)}</p>
                      <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">{l.createdAt}</p>
                    </div>
                  ))}
                </div>

                <PaginationBar
                  variant="footer"
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  summary={
                    <>
                      Menampilkan{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {pagedAudit.length}
                      </strong>{" "}
                      dari{" "}
                      <strong className="font-mono text-[#F3F4F6] tabular-nums">
                        {filteredAudit.length}
                      </strong>{" "}
                      log
                    </>
                  }
                />
              </>
            )}
          </>
        )}

        {/* TAB 5: AKUN STAFF */}
        {tab === "staff" && (
          <div className="divide-y divide-[#1F232E]">
            {operators.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2.5">
                <div className="mx-auto h-10 w-10 border border-[#262A36] bg-[#0E1015] flex items-center justify-center">
                  <Users className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Belum Ada Akun Staff
                  </h2>
                  <p className="mx-auto max-w-sm text-xs text-[#9CA3AF] leading-relaxed">
                    Tambahkan akun operator kasir agar staff dapat mengakses Control Board dan Shift
                    Kasir.
                  </p>
                </div>
              </div>
            ) : (
              operators.map((op) => (
                <div
                  key={op.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#F3F4F6]">{op.name}</span>
                      <Badge variant={op.role === "ADMIN" ? "warning" : "neutral"}>{op.role}</Badge>
                      {!op.isActive && <Badge variant="critical">NONAKTIF</Badge>}
                    </div>
                    <p className="font-mono text-[#9CA3AF] truncate">{op.email}</p>
                  </div>
                  <Button
                    type="button"
                    variant={op.isActive ? "destructive" : "secondary"}
                    size="sm"
                    className="w-full sm:w-auto shrink-0"
                    disabled={isPending}
                    onClick={() => setToggleStaffTarget(op)}
                  >
                    {op.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* DIALOG 1: Tambah Akun Operator (Chrome Seragam PadDock + Show/Hide Password) */}
      <AnimatedOverlay
        open={createStaffOpen}
        onClose={() => !isPending && setCreateStaffOpen(false)}
        ariaLabel="Tambah Akun Operator"
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Tambah Akun Operator
              </h2>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Akses kasir untuk Control Board, Reservasi, Meja Skor, dan Shift Kasir.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCreateStaffOpen(false)}
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleCreateOperator} autoComplete="off">
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="op-name" className="mb-0">
                Nama Lengkap
              </Label>
              <Input
                id="op-name"
                required
                placeholder="Misal: Budi Santoso"
                value={opName}
                onChange={(e) => setOpName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="op-email" className="mb-0">
                Email Login
              </Label>
              <Input
                id="op-email"
                type="email"
                required
                autoComplete="off"
                placeholder="operator@paddock.id"
                value={opEmail}
                onChange={(e) => setOpEmail(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="op-phone" className="mb-0">
                No. WhatsApp (Opsional)
              </Label>
              <Input
                id="op-phone"
                inputMode="tel"
                className="font-mono"
                placeholder="0812xxxxxxxx"
                value={opPhone}
                onChange={(e) => setOpPhone(e.target.value.replace(/[^0-9+]/g, ""))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="op-pass" className="mb-0">
                  Password Sementara
                </Label>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    opPassword.length >= 8 ? "text-[#38B764]" : "text-[#9CA3AF]"
                  }`}
                >
                  {opPassword.length}/8+ karakter
                </span>
              </div>
              <div className="relative">
                <Input
                  id="op-pass"
                  type={showOpPassword ? "text" : "password"}
                  minLength={8}
                  required
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className="pr-10"
                  value={opPassword}
                  onChange={(e) => setOpPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowOpPassword((prev) => !prev)}
                  aria-label={showOpPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-[#9CA3AF] hover:bg-[#191C24] hover:text-[#F5B800] transition-colors cursor-pointer"
                >
                  {showOpPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Berikan email dan password ini ke operator untuk login pertama kali.
              </p>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setCreateStaffOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Membuat..." : "Buat Akun"}
            </Button>
          </div>
        </form>
      </AnimatedOverlay>

      {/* DIALOG 2: Konfirmasi Refund Selesai */}
      <AnimatedOverlay
        open={Boolean(refundTarget)}
        onClose={() => !isPending && setRefundTarget(null)}
        ariaLabel="Konfirmasi Refund Selesai"
        variant="responsive"
        panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
      >
        {refundTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Konfirmasi Refund Selesai
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRefundTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 space-y-5 text-xs">
              <p className="text-[#D1D5DB] leading-relaxed">
                Tandai refund sebesar{" "}
                <strong className="font-mono text-[#F5B800] tabular-nums">
                  {formatRupiah(refundTarget.amount)}
                </strong>{" "}
                untuk <strong className="text-[#F3F4F6]">{refundTarget.customerName}</strong> (
                <span className="font-mono">{refundTarget.orderId}</span>) sudah ditransfer?
              </p>
              <div className="flex flex-col gap-2">
                <Label htmlFor="ref-note" className="mb-0">
                  Catatan Transfer (Opsional)
                </Label>
                <Input
                  id="ref-note"
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  placeholder="Misal: Transfer BCA ref #123456"
                />
              </div>
            </div>
            <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => setRefundTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                className="w-full sm:w-auto"
                disabled={isPending}
                onClick={executeRefund}
              >
                {isPending ? "Memproses..." : "Ya, Tandai Selesai"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>

      {/* DIALOG 3: Konfirmasi Toggle Staff */}
      <AnimatedOverlay
        open={Boolean(toggleStaffTarget)}
        onClose={() => !isPending && setToggleStaffTarget(null)}
        ariaLabel="Konfirmasi Status Akun Staff"
        variant="dialog"
        panelClassName="w-full max-w-md bg-[#12141A] border border-[#262A36]"
      >
        {toggleStaffTarget && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                {toggleStaffTarget.isActive ? "Nonaktifkan Akun Staff" : "Aktifkan Akun Staff"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setToggleStaffTarget(null)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5 sm:p-6 text-xs text-[#D1D5DB] leading-relaxed">
              Yakin ingin{" "}
              <strong>{toggleStaffTarget.isActive ? "menonaktifkan" : "mengaktifkan"}</strong> akun{" "}
              <strong className="text-[#F3F4F6]">{toggleStaffTarget.name}</strong> (
              <span className="font-mono">{toggleStaffTarget.email}</span>)?
            </div>
            <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setToggleStaffTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={toggleStaffTarget.isActive ? "destructive" : "primary"}
                disabled={isPending}
                onClick={executeToggleStaff}
              >
                {isPending
                  ? "Memproses..."
                  : toggleStaffTarget.isActive
                    ? "Ya, Nonaktifkan"
                    : "Ya, Aktifkan"}
              </Button>
            </div>
          </>
        )}
      </AnimatedOverlay>
    </div>
  );
}
