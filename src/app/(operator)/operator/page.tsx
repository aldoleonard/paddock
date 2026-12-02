import { OperatorBoardClient } from "@/components/operator/operator-board-client";
import { requireRole } from "@/lib/auth";
import { getOperatorBoardData } from "@/server/services/operator-session.service";

export default async function OperatorDashboardPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const initialData = await getOperatorBoardData();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Operator Session Control Board
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Kontrol real-time unit konsol, check-in, walk-in, extend/transfer, open-tab F&amp;B, dan
          checkout kasir.
        </p>
      </div>

      <OperatorBoardClient initialData={initialData} />
    </div>
  );
}
