import { ShiftClient } from "@/components/operator/shift-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/time";
import { getShiftDashboardData } from "@/server/services/shift.service";

export default async function OperatorShiftPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const data = await getShiftDashboardData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Shift Kasir &amp; Laci Kas
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Buka shift sebelum menerima pembayaran tunai, dan lakukan rekonsiliasi fisik saat tutup
          shift.
        </p>
      </div>

      <ShiftClient
        activeShift={
          data.activeShift
            ? {
                id: data.activeShift.id,
                operatorName: data.activeShift.operator.name,
                openedAtLabel: formatWibDateTime(data.activeShift.openedAt),
                openingCash: data.activeShift.openingCash,
              }
            : null
        }
        activeSummary={data.activeSummary}
        recentShifts={data.recentShifts.map((s) => ({
          id: s.id,
          operatorName: s.operator.name,
          openedAtLabel: formatWibDateTime(s.openedAt),
          closedAtLabel: s.closedAt ? formatWibDateTime(s.closedAt) : "—",
          openingCash: s.openingCash,
          expectedCash: s.expectedCash ?? 0,
          actualCash: s.actualCash ?? 0,
          variance: s.variance ?? 0,
          nonCashTotal: s.nonCashTotal ?? 0,
          closingNote: s.closingNote,
        }))}
      />
    </div>
  );
}
