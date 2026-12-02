"use client";

import { Clock, ShoppingBag, Wallet } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SandboxNotice } from "@/components/shared/sandbox-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { purchasePackageAction } from "@/server/actions/package.actions";

interface PrepaidPkg {
  id: string;
  name: string;
  minutes: number;
  price: number;
}

interface PendingPurchase {
  id: string;
  packageName: string;
  minutes: number;
  price: number;
  paymentId: string;
  orderId: string;
  expiresAtIso: string | null;
}

interface LedgerRow {
  id: string;
  type: string;
  minutes: number;
  balanceAfter: number;
  note: string | null;
  createdAtLabel: string;
}

interface PackagesClientProps {
  balanceMinutes: number;
  packages: PrepaidPkg[];
  pendingPurchases: PendingPurchase[];
  ledgerRows: LedgerRow[];
  simulatorEnabled: boolean;
}

const LEDGER_BADGE: Record<string, { label: string; variant: "available" | "critical" | "in-session" }> = {
  PURCHASE: { label: "TOP-UP", variant: "available" },
  USAGE: { label: "PEMAKAIAN", variant: "critical" },
  REFUND: { label: "REFUND", variant: "in-session" },
};

export function PackagesClient({
  balanceMinutes,
  packages,
  pendingPurchases,
  ledgerRows,
  simulatorEnabled,
}: PackagesClientProps) {
  const [isPending, startTransition] = useTransition();
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [freshPending, setFreshPending] = useState<{
    paymentId: string;
    orderId: string;
    amount: number;
    expiresAt: string;
  } | null>(null);

  function handleBuy(pkg: PrepaidPkg) {
    setBuyingId(pkg.id);
    startTransition(async () => {
      const res = await purchasePackageAction({ prepaidPackageId: pkg.id });
      setBuyingId(null);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Pesanan ${pkg.name} dibuat. Selesaikan pembayaran untuk menambah saldo.`);
      setFreshPending({
        paymentId: res.data.payment.paymentId,
        orderId: res.data.payment.orderId,
        amount: res.data.payment.amount,
        expiresAt: res.data.payment.expiresAt,
      });
    });
  }

  return (
    <div className="space-y-6">
      {/* Saldo Header */}
      <Card className="border-l-4 border-l-[#34D399]">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Wallet className="h-4 w-4 text-[#34D399]" />
              SALDO PAKET JAM AKTIF
            </p>
            <p className="mt-1 font-mono text-3xl font-bold text-[#34D399] tabular-nums">
              {formatDurationCompact(balanceMinutes)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-[#9CA3AF] tabular-nums">
              {balanceMinutes} menit · Berlaku 1× di Reguler PS4/PS5, 2× di Ruang VIP
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Pending Payment dari aksi baru atau yang masih aktif */}
      {freshPending && (
        <SandboxNotice
          paymentId={freshPending.paymentId}
          orderId={freshPending.orderId}
          amount={freshPending.amount}
          expiresAtIso={freshPending.expiresAt}
          simulatorEnabled={simulatorEnabled}
          onSettled={() => setFreshPending(null)}
        />
      )}

      {pendingPurchases.length > 0 && !freshPending && (
        <div className="space-y-3">
          {pendingPurchases.map((p) => (
            <SandboxNotice
              key={p.id}
              paymentId={p.paymentId}
              orderId={p.orderId}
              amount={p.price}
              expiresAtIso={p.expiresAtIso}
              simulatorEnabled={simulatorEnabled}
            />
          ))}
        </div>
      )}

      {/* Katalog Paket */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold uppercase tracking-[-0.01em]">
          Katalog Top-Up Paket Jam
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => {
            const perHour = Math.round((pkg.price / pkg.minutes) * 60);
            const busy = isPending && buyingId === pkg.id;
            return (
              <Card key={pkg.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base uppercase">{pkg.name}</CardTitle>
                    <Badge variant="available">{formatDurationCompact(pkg.minutes)}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="font-mono text-2xl font-bold text-[#F5B800] tabular-nums">
                      {formatRupiah(pkg.price)}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[#9CA3AF] tabular-nums">
                      Setara {formatRupiah(perHour)}/jam · {pkg.minutes} menit
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={isPending}
                    onClick={() => handleBuy(pkg)}
                  >
                    <ShoppingBag className="mr-1.5 h-3.5 w-3.5" />
                    {busy ? "Memproses..." : "Beli Paket"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Append-Only TimeLedger */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base uppercase">
            <Clock className="h-4 w-4 text-[#F5B800]" />
            Riwayat Mutasi Saldo (Append-Only Ledger)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ledgerRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#9CA3AF]">
              Belum ada mutasi saldo paket jam.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232835] text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">
                    <th className="py-2 pr-3">Waktu</th>
                    <th className="py-2 pr-3">Tipe</th>
                    <th className="py-2 pr-3">Catatan</th>
                    <th className="py-2 pr-3 text-right">Mutasi</th>
                    <th className="py-2 text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232835]">
                  {ledgerRows.map((row) => {
                    const meta = LEDGER_BADGE[row.type] ?? {
                      label: row.type,
                      variant: "in-session" as const,
                    };
                    const isPositive = row.minutes >= 0;
                    return (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-3 font-mono text-[#9CA3AF] tabular-nums whitespace-nowrap">
                          {row.createdAtLabel}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </td>
                        <td className="py-2.5 pr-3 text-[#F4F6FA]">{row.note ?? "—"}</td>
                        <td
                          className={`py-2.5 pr-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            isPositive ? "text-[#34D399]" : "text-[#F87171]"
                          }`}
                        >
                          {isPositive ? `+${row.minutes}` : row.minutes} mnt
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#F4F6FA] tabular-nums whitespace-nowrap">
                          {row.balanceAfter} mnt
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
