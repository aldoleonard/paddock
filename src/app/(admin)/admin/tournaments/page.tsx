import { AdminTournamentsClient } from "@/components/admin/admin-tournaments-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/time";
import { listAdminTournaments } from "@/server/services/tournament.service";

export default async function AdminTournamentsPage() {
  await requireRole(["ADMIN"]);
  const { tournaments, games, units } = await listAdminTournaments();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Manajemen Turnamen
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Buat turnamen, blokir unit arena secara atomik, dan generate bracket Single Elimination.
        </p>
      </div>

      <AdminTournamentsClient
        tournaments={tournaments.map((t) => ({
          id: t.id,
          title: t.title,
          gameTitle: t.game.title,
          status: t.status,
          startAtLabel: formatWibDateTime(t.startAt),
          capacity: t.capacity,
          confirmedCount: t._count.registrations,
          entryFee: t.entryFee,
          blockedUnits: t.unitBlocks.map((b) => b.unit.code),
        }))}
        games={games}
        units={units}
      />
    </div>
  );
}
