import { OperatorBookingsClient } from "@/components/operator/operator-bookings-client";
import { requireRole } from "@/lib/auth";
import { addMinutes, formatWibTime } from "@/lib/time";
import { listOperatorBookings } from "@/server/services/operator-session.service";

interface OperatorBookingsPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function OperatorBookingsPage({ searchParams }: OperatorBookingsPageProps) {
  await requireRole(["OPERATOR", "ADMIN"]);
  const params = await searchParams;
  const data = await listOperatorBookings(params.date);
  const now = new Date();

  return (
    <div className="space-y-6">
      <OperatorBookingsClient
        selectedDate={data.date}
        graceMinutes={data.graceMinutes}
        bookings={data.bookings.map((b) => ({
          id: b.id,
          code: b.code,
          status: b.status,
          source: b.source,
          paymentPlan: b.paymentPlan,
          balanceMinutesUsed: b.balanceMinutesUsed,
          customerName: b.user?.name ?? b.walkInName ?? "Walk-In",
          customerPhone: b.user?.phone ?? b.walkInPhone ?? null,
          unitCode: b.unit.code,
          consoleType: b.unit.consoleType,
          startLabel: formatWibTime(b.startAt),
          endLabel: formatWibTime(b.endAt),
          totalAmount:
            b.totalAmount ?? b.charges.reduce((sum, c) => sum + c.amount, 0),
          paidAmount: b.paidAmount,
          canMarkNoShow:
            b.status === "CONFIRMED" && now >= addMinutes(b.startAt, data.graceMinutes),
        }))}
      />
    </div>
  );
}
