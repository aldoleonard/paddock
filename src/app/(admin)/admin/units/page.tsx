import { UnitsManager } from "@/components/admin/units-manager";
import { requireRole } from "@/lib/auth";
import { listAdminUnits } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminUnitsPage() {
  await requireRole(["ADMIN"]);
  const { zones, units } = await listAdminUnits();

  // Serialisasi eksplisit agar objek Prisma Decimal (balanceMultiplier) tidak diteruskan ke Client Component
  const plainZones = zones.map((z) => ({
    id: z.id,
    code: z.code,
    name: z.name,
    roomCategory: z.roomCategory,
  }));

  const plainUnits = units.map((u) => ({
    id: u.id,
    code: u.code,
    name: u.name,
    zoneId: u.zoneId,
    consoleType: u.consoleType,
    status: u.status,
    isActive: u.isActive,
    displaySpec: u.displaySpec,
    capacity: u.capacity,
    includedControllers: u.includedControllers,
    maxExtraControllers: u.maxExtraControllers,
    gridRow: u.gridRow,
    gridCol: u.gridCol,
    notes: u.notes,
    zone: {
      id: u.zone.id,
      code: u.zone.code,
      name: u.zone.name,
      roomCategory: u.zone.roomCategory,
    },
    _count: { games: u._count.games },
  }));

  return <UnitsManager zones={plainZones} units={plainUnits} />;
}
