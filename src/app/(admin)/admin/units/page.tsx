import { UnitsManager } from "@/components/admin/units-manager";
import { listAdminUnits } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminUnitsPage() {
  const { zones, units } = await listAdminUnits();
  return <UnitsManager zones={zones} units={units} />;
}
