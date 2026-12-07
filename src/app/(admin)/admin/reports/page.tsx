import { AdminReportsClient } from "@/components/admin/admin-reports-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTimeShort } from "@/lib/time";
import { getAdminReportsData } from "@/server/services/analytics.service";

interface AdminReportsPageProps {
  searchParams?: Promise<{ tab?: string; q?: string; shiftId?: string }>;
}

const VALID_TABS = new Set(["transactions", "shifts", "refunds", "audit", "staff"]);

export default async function AdminReportsPage({ searchParams }: AdminReportsPageProps) {
  await requireRole(["ADMIN"]);
  const [data, sp] = await Promise.all([
    getAdminReportsData(),
    searchParams
      ? searchParams
      : Promise.resolve({ tab: undefined, q: undefined, shiftId: undefined }),
  ]);
  const initialTab =
    sp.tab && VALID_TABS.has(sp.tab)
      ? (sp.tab as "transactions" | "shifts" | "refunds" | "audit" | "staff")
      : "transactions";

  const initialQuery = typeof sp.q === "string" ? sp.q : "";
  const initialShiftId = typeof sp.shiftId === "string" ? sp.shiftId : null;

  return (
    <AdminReportsClient
      initialTab={initialTab}
      initialQuery={initialQuery}
      initialShiftId={initialShiftId}
      shifts={data.shifts.map((s) => ({
        id: s.id,
        operatorName: s.operator.name,
        status: s.status,
        openedAt: formatWibDateTimeShort(s.openedAt),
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
        createdAt: formatWibDateTimeShort(p.createdAt),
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
        customerName: r.booking?.user?.name ?? r.registration?.user?.name ?? "Pelanggan",
      }))}
      auditLogs={data.auditLogs.map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        actorName: l.actor?.name ?? "System",
        createdAt: formatWibDateTimeShort(l.createdAt),
      }))}
      operators={data.operators}
    />
  );
}
