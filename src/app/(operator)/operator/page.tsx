import { OperatorBoardClient } from "@/components/operator/operator-board-client";
import { requireRole } from "@/lib/auth";
import { getOperatorBoardData } from "@/server/services/operator-session.service";

export default async function OperatorDashboardPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const initialData = await getOperatorBoardData();

  return (
    <div className="space-y-6">
      <OperatorBoardClient initialData={initialData} />
    </div>
  );
}
