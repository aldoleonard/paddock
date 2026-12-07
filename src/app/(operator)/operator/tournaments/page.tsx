import { OperatorTournamentsClient } from "@/components/operator/operator-tournaments-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTimeShort } from "@/lib/time";
import { getTournamentDetail, listPublicTournaments } from "@/server/services/tournament.service";

export default async function OperatorTournamentsPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const all = await listPublicTournaments();
  const ongoing = all.filter((t) => t.status === "ONGOING");

  const detailed = await Promise.all(ongoing.map((t) => getTournamentDetail(t.id)));

  return (
    <OperatorTournamentsClient
      tournaments={detailed.map(({ tournament }) => ({
        id: tournament.id,
        title: tournament.title,
        gameTitle: tournament.game.title,
        gameCoverUrl: tournament.game.coverUrl,
        startAtLabel: formatWibDateTimeShort(tournament.startAt),
        capacity: tournament.capacity,
        participantCount: tournament.registrations.filter((r) => r.status === "CONFIRMED").length,
        championName: tournament.champion?.user.name ?? null,
        matches: tournament.matches.map((m) => ({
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
    />
  );
}
