"use client";

import { Download, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import {
  createOperatorAccountAction,
  markPaymentRefundedAction,
  toggleOperatorActiveAction,
} from "@/server/actions/admin-reports.actions";

interface AdminReportsClientProps {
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

export function AdminReportsClient({
  shifts,
  payments,
  refunds,
  auditLogs,
  operators,
}: AdminReportsClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("transactions");
  const [isPending, startTransition] = useTransition();

  const [opName, setOpName] = useState("");
  const [opEmail, setOpEmail] = useState("");
  const [opPhone, setOpPhone] = useState("");
  const [opPassword, setOpPassword] = useState("");

  function handleRefund(paymentId: string) {
    startTransition(async () => {
      const res = await markPaymentRefundedAction({
        paymentId,
        note: "Transfer refund selesai oleh admin",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Status pembayaran diperbarui menjadi REFUNDED.");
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
      router.refresh();
    });
  }

  function handleToggleStaff(userId: string) {
    startTransition(async () => {
      const res = await toggleOperatorActiveAction({ userId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.data.isActive ? "Akun staff diaktifkan." : "Akun staff dinonaktifkan.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Tabs + CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232835] pb-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["transactions", "Transaksi"],
              ["shifts", "Shift Kasir"],
              ["refunds", `Refund (${refunds.length})`],
              ["audit", "Audit Log"],
              ["staff", "Akun Operator"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`border px-3 py-1.5 font-display text-xs font-bold uppercase ${
                tab === k
                  ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D]"
                  : "border-[#232835] bg-[#12141A] text-[#9CA3AF] hover:text-[#F4F6FA]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <a href="/api/admin/reports/export?type=transactions">
            <Button type="button" variant="secondary" size="sm">
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV Transaksi
            </Button>
          </a>
          <a href="/api/admin/reports/export?type=shifts">
            <Button type="button" variant="secondary" size="sm">
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV Shift
            </Button>
          </a>
        </div>
      </div>

      {tab === "transactions" && (
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#232835] text-[11px] uppercase text-[#9CA3AF]">
                  <th className="py-2 pr-3">Order ID</th>
                  <th className="py-2 pr-3">Tujuan</th>
                  <th className="py-2 pr-3">Metode</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 text-right">Nominal</th>
                  <th className="py-2">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232835]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono text-[#F4F6FA]">{p.orderId}</td>
                    <td className="py-2 pr-3 text-[#9CA3AF]">
                      {formatEnumLabel(p.purpose)} {p.bookingCode ? `(${p.bookingCode})` : ""}
                    </td>
                    <td className="py-2 pr-3 font-mono">{formatEnumLabel(p.method)}</td>
                    <td className="py-2 pr-3">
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
                    <td className="py-2 pr-3 text-right font-mono font-semibold tabular-nums">
                      {formatRupiah(p.amount)}
                    </td>
                    <td className="py-2 font-mono text-[#9CA3AF] tabular-nums">{p.createdAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "shifts" && (
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#232835] text-[11px] uppercase text-[#9CA3AF]">
                  <th className="py-2 pr-3">Operator</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Dibuka</th>
                  <th className="py-2 pr-3 text-right">Expected</th>
                  <th className="py-2 pr-3 text-right">Aktual</th>
                  <th className="py-2 text-right">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232835]">
                {shifts.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 font-semibold">{s.operatorName}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={s.status === "OPEN" ? "available" : "neutral"}>
                        {formatEnumLabel(s.status)}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[#9CA3AF]">{s.openedAt}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">
                      {s.expectedCash != null ? formatRupiah(s.expectedCash) : "—"}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">
                      {s.actualCash != null ? formatRupiah(s.actualCash) : "—"}
                    </td>
                    <td className="py-2 text-right font-mono font-bold tabular-nums">
                      {s.variance != null ? formatRupiah(s.variance, { signed: true }) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "refunds" && (
        <Card>
          <CardContent className="space-y-2 pt-4 text-xs">
            {refunds.length === 0 ? (
              <p className="py-6 text-center text-[#9CA3AF]">Tidak ada antrean refund.</p>
            ) : (
              refunds.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[#232835] bg-[#0B0C10] p-3"
                >
                  <div>
                    <p className="font-mono font-bold text-[#F4F6FA]">
                      {r.orderId} · {formatRupiah(r.amount)}
                    </p>
                    <p className="text-[#9CA3AF]">
                      {r.customerName} — {r.targetLabel}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleRefund(r.id)}
                  >
                    Tandai Sudah Refund
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "audit" && (
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#232835] text-[11px] uppercase text-[#9CA3AF]">
                  <th className="py-2 pr-3">Waktu</th>
                  <th className="py-2 pr-3">Aktor</th>
                  <th className="py-2 pr-3">Aksi</th>
                  <th className="py-2">Entitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232835]">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 font-mono text-[#9CA3AF]">{l.createdAt}</td>
                    <td className="py-2 pr-3">{l.actorName}</td>
                    <td className="py-2 pr-3 font-mono text-[#F5B800]">
                      {formatEnumLabel(l.action)}
                    </td>
                    <td className="py-2 font-mono text-[#9CA3AF]">{l.entityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "staff" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base uppercase">
                <UserPlus className="h-4 w-4 text-[#F5B800]" />
                Tambah Akun Operator
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateOperator} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="op-name">Nama</Label>
                  <Input
                    id="op-name"
                    required
                    value={opName}
                    onChange={(e) => setOpName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-email">Email</Label>
                  <Input
                    id="op-email"
                    type="email"
                    required
                    value={opEmail}
                    onChange={(e) => setOpEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-phone">No. WA (Opsional)</Label>
                  <Input
                    id="op-phone"
                    inputMode="tel"
                    value={opPhone}
                    onChange={(e) => setOpPhone(e.target.value.replace(/[^0-9+]/g, ""))}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-pass">Password (Min 8 karakter)</Label>
                  <Input
                    id="op-pass"
                    type="password"
                    minLength={8}
                    required
                    value={opPassword}
                    onChange={(e) => setOpPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" disabled={isPending}>
                  Buat Akun Operator
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base uppercase">Daftar Staff (Operator &amp; Admin)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {operators.map((op) => (
                <div
                  key={op.id}
                  className="flex items-center justify-between border border-[#232835] bg-[#0B0C10] p-3"
                >
                  <div>
                    <p className="font-semibold text-[#F4F6FA]">
                      {op.name} <Badge variant="neutral">{op.role}</Badge>
                    </p>
                    <p className="font-mono text-[#9CA3AF]">{op.email}</p>
                  </div>
                  <Button
                    type="button"
                    variant={op.isActive ? "destructive" : "secondary"}
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggleStaff(op.id)}
                  >
                    {op.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
