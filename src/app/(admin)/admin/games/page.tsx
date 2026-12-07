import { GamesManager } from "@/components/admin/games-manager";
import { requireRole } from "@/lib/auth";
import { listAdminGames } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminGamesPage() {
  await requireRole(["ADMIN"]);
  const { games, units } = await listAdminGames();
  return <GamesManager games={games} units={units} />;
}
