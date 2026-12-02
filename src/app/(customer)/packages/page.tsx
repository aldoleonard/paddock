import { PackagesClient } from "@/components/packages/packages-client";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { formatWibDateTime } from "@/lib/time";
import { listPrepaidCatalogAndLedger } from "@/server/services/package.service";

export default async function CustomerPackagesPage() {
  const actor = await requireRole(["CUSTOMER"]);
  const data = await listPrepaidCatalogAndLedger(actor.id, 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Paket Jam &amp; Saldo
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Beli deposit jam bermain lebih hemat dan pantau mutasi saldo secara transparan.
        </p>
      </div>

      <PackagesClient
        balanceMinutes={data.ledger.balance}
        packages={data.packages.map((p) => ({
          id: p.id,
          name: p.name,
          minutes: p.minutes,
          price: p.price,
        }))}
        pendingPurchases={data.pendingPurchases
          .filter((p) => p.payment)
          .map((p) => ({
            id: p.id,
            packageName: p.prepaidPackage.name,
            minutes: p.minutesSnapshot,
            price: p.priceSnapshot,
            paymentId: p.payment!.id,
            orderId: p.payment!.orderId,
            expiresAtIso: p.payment!.expiresAt?.toISOString() ?? p.expiresAt?.toISOString() ?? null,
          }))}
        ledgerRows={data.ledger.entries.map((item) => ({
          id: item.id,
          type: item.type,
          minutes: item.minutes,
          balanceAfter: item.balanceAfter,
          note: item.note,
          createdAtLabel: formatWibDateTime(item.createdAt),
        }))}
        simulatorEnabled={isPaymentSimulatorEnabled()}
      />
    </div>
  );
}
