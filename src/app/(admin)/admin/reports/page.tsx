import { AdminReportsClient } from "@/components/admin/admin-reports-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/time";
import { getAdminReportsData } from "@/server/services/analytics.service";

export default async function AdminReportsPage() {
  await requireRole(["ADMIN"]);
  const data = await getAdminReportsData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Laporan, Refund &amp; Audit Log
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Rekonsiliasi transaksi, shift kasir, antrean refund manual, audit log, dan manajemen akun
          operator.
        </p>
      </div>

      <AdminReportsClient
        shifts={data.shifts.map((s) => ({
          id: s.id,
          operatorName: s.operator.name,
          status: s.status,
          openedAt: formatWibDateTime(s.openedAt),
          expectedCash: s.expectedCash,
          actualCash: s.actualCash,
          variance: s.variance,
          nonCashTotal: s.nonCashTotal,
        }))}
        payments={data.payments.map((p) => ({
          id: p.id,
          orderId: p.orderId,
          purpose: p.purpose,
          method: p.method,
          status: p.status,
          amount: p.amount,
          bookingCode: p.booking?.code ?? null,
          createdAt: formatWibDateTime(p.createdAt),
        }))}
        refunds={data.refunds.map((r) => ({
          id: r.id,
          orderId: r.orderId,
          amount: r.amount,
          targetLabel: r.booking
            ? `Booking ${r.booking.code}`
            : r.registration
              ? `Turnamen ${r.registration.tournament.title}`
              : r.purpose,
          customerName:
            r.booking?.user?.name ?? r.registration?.user?.name ?? "Pelanggan",
        }))}
        auditLogs={data.auditLogs.map((l) => ({
          id: l.id,
          action: l.action,
          entityType: l.entityType,
          actorName: l.actor?.name ?? "System",
          createdAt: formatWibDateTime(l.createdAt),
        }))}
        operators={data.operators}
      />
    </div>
  );
}
