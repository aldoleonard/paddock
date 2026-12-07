import { AdminTournamentsClient } from "@/components/admin/admin-tournaments-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTimeShort } from "@/lib/time";
import { listAdminTournaments } from "@/server/services/tournament.service";

export default async function AdminTournamentsPage() {
  await requireRole(["ADMIN"]);
  const { tournaments, games, units } = await listAdminTournaments();

  return (
    <AdminTournamentsClient
      tournaments={tournaments.map((t) => ({
        id: t.id,
        title: t.title,
        gameTitle: t.game.title,
        gameCoverUrl: t.game.coverUrl,
        prizeInfo: t.prizeInfo,
        status: t.status,
        startAtLabel: formatWibDateTimeShort(t.startAt),
        deadlineLabel: formatWibDateTimeShort(t.registrationClosedAt ?? t.startAt),
        capacity: t.capacity,
        confirmedCount: t._count.registrations,
        entryFee: t.entryFee,
        entryFeeMinutes: t.entryFeeMinutes,
        blockedUnits: t.unitBlocks.map((b) => b.unit.code),
        championName: t.champion?.user.name ?? null,
        participants: t.registrations.map((r) => ({
          id: r.id,
          userId: r.user.id,
          userName: r.user.name,
          userEmail: r.user.email,
          status: r.status,
          paymentMethod: r.paymentMethod,
        })),
        matches: t.matches.map((m) => ({
          id: m.id,
          roundNumber: m.roundNumber,
          matchNumber: m.matchNumber,
          status: m.status,
          participantAId: m.participantAId,
          participantBId: m.participantBId,
          participantAName: m.participantA?.user.name ?? null,
          participantBName: m.participantB?.user.name ?? null,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          winnerId: m.winnerId,
          winReason: m.winReason,
          scheduledAtIso: m.scheduledAt?.toISOString() ?? null,
        })),
      }))}
      games={games}
      units={units}
    />
  );
}
