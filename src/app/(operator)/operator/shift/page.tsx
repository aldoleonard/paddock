import { ShiftClient } from "@/components/operator/shift-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTimeShort } from "@/lib/time";
import { getShiftDashboardData } from "@/server/services/shift.service";

export default async function OperatorShiftPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const data = await getShiftDashboardData();

  return (
    <ShiftClient
      activeSessionCount={data.activeSessionCount}
      pendingFnbCount={data.pendingFnbCount}
      activeShift={
        data.activeShift
          ? {
              id: data.activeShift.id,
              operatorName: data.activeShift.operator.name,
              openedAtLabel: formatWibDateTimeShort(data.activeShift.openedAt),
              openingCash: data.activeShift.openingCash,
            }
          : null
      }
      activeSummary={data.activeSummary}
      recentShifts={data.recentShifts.map((s) => ({
        id: s.id,
        operatorName: s.operator.name,
        openedAtLabel: formatWibDateTimeShort(s.openedAt),
        closedAtLabel: s.closedAt ? formatWibDateTimeShort(s.closedAt) : "-",
        openingCash: s.openingCash,
        expectedCash: s.expectedCash ?? 0,
        actualCash: s.actualCash ?? 0,
        variance: s.variance ?? 0,
        nonCashTotal: s.nonCashTotal ?? 0,
        closingNote: s.closingNote,
      }))}
    />
  );
}
