import { GamesManager } from "@/components/admin/games-manager";
import { listAdminGames } from "@/server/services/admin-catalog.service";

export const dynamic = "force-dynamic";

export default async function AdminGamesPage() {
  const { games, units } = await listAdminGames();
  return <GamesManager games={games} units={units} />;
}
