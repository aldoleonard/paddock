import { Gamepad2 } from "lucide-react";
import Link from "next/link";
import { PackagesClient } from "@/components/packages/packages-client";
import { TierEmblem } from "@/components/shared/tier-badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { formatDurationCompact } from "@/lib/money";
import { formatWibDateTimeShort } from "@/lib/time";
import { listPrepaidCatalogAndLedger } from "@/server/services/package.service";

export default async function CustomerPackagesPage() {
  const actor = await requireRole(["CUSTOMER"]);
  const data = await listPrepaidCatalogAndLedger(actor.id, 1);
  const balance = data.ledger.balance;
  const vipMinutes = Math.floor(balance / 2);

  return (
    <div className="space-y-8">
      {/* Header Halaman Ringkas — konsisten tanpa border-b berlebih */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5 max-w-xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Paket Jam &amp; Saldo
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Deposit jam bermain tanpa kedaluwarsa dan pantau mutasi saldomu.
          </p>
        </div>

        <Link href="/booking/new" className="w-full md:w-auto">
          <Button variant="primary" size="default" className="w-full md:w-auto">
            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            <span>Pakai Saldo Booking</span>
          </Button>
        </Link>
      </div>

      {/* Ringkasan Dompet 3-Kolom: Anatomi, Padding & Baseline 100% Identik */}
      <section
        aria-label="Ringkasan saldo paket jam"
        className="grid grid-cols-1 md:grid-cols-3 bg-[#12141A] border border-[#262A36] divide-y md:divide-y-0 md:divide-x divide-[#262A36]"
      >
        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Saldo Jam Aktif
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F3F4F6] tabular-nums leading-none">
            {formatDurationCompact(balance)}
          </p>
          <p className="text-xs text-[#9CA3AF]">
            <span className="font-mono tabular-nums text-[#D1D5DB]">
              {balance.toLocaleString("id-ID")}
            </span>{" "}
            menit tersimpan (tanpa expired)
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Estimasi Ruang VIP (2×)
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F3F4F6] tabular-nums leading-none">
            {formatDurationCompact(vipMinutes)}
          </p>
          <p className="text-xs text-[#9CA3AF]">
            Setara{" "}
            <span className="font-mono tabular-nums text-[#D1D5DB]">
              {formatDurationCompact(balance)}
            </span>{" "}
            di Reguler PS4 / PS5 (1×)
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center gap-2">
            <TierEmblem tier={data.loyalty.tier} size={18} className="shrink-0" />
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Bonus Top-Up ({data.loyalty.tier})
            </p>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F5B800] tabular-nums leading-none">
            +{data.loyalty.topUpBonusMinutes} mnt
          </p>
          <p className="text-xs text-[#9CA3AF]">
            {data.loyalty.topUpBonusMinutes > 0 ? (
              "Otomatis masuk di tiap top-up paket"
            ) : (
              <>
                <span className="font-mono tabular-nums text-[#D1D5DB]">
                  {data.loyalty.sessionsToNextTier}
                </span>{" "}
                sesi lagi ke PRO (
                <span className="font-mono tabular-nums text-[#D1D5DB]">+15 mnt</span>)
              </>
            )}
          </p>
        </div>
      </section>

      <PackagesClient
        currentBalanceMinutes={balance}
        packages={data.packages.map((p) => ({
          id: p.id,
          name: p.name,
          minutes: p.minutes,
          price: p.price,
        }))}
        topUpBonusMinutes={data.loyalty.topUpBonusMinutes}
        memberTier={data.loyalty.tier}
        pendingPurchases={data.pendingPurchases
          .filter((p) => p.payment)
          .map((p) => ({
            id: p.id,
            packageName: p.prepaidPackage.name,
            minutes: p.minutesSnapshot,
            price: p.priceSnapshot,
            paymentId: p.payment!.id,
            orderId: p.payment!.orderId,
            instruction: p.instruction,
            expiresAtIso: p.payment!.expiresAt?.toISOString() ?? p.expiresAt?.toISOString() ?? null,
          }))}
        ledgerRows={data.ledger.entries.map((item) => ({
          id: item.id,
          type: item.type,
          minutes: item.minutes,
          balanceAfter: item.balanceAfter,
          note: item.note,
          createdAtLabel: formatWibDateTimeShort(item.createdAt),
        }))}
        simulatorEnabled={isPaymentSimulatorEnabled()}
      />
    </div>
  );
}
