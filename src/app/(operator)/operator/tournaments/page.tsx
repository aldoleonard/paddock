import { OperatorTournamentsClient } from "@/components/operator/operator-tournaments-client";
import { requireRole } from "@/lib/auth";
import { formatWibDateTimeShort } from "@/lib/time";
import { getTournamentDetail, listPublicTournaments } from "@/server/services/tournament.service";

export default async function OperatorTournamentsPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const all = await listPublicTournaments();
  const visible = all
    .filter((t) => t.status === "ONGOING" || t.status === "COMPLETED")
    .sort((a, b) => (a.status === "ONGOING" ? -1 : b.status === "ONGOING" ? 1 : 0));

  const detailed = await Promise.all(visible.map((t) => getTournamentDetail(t.id)));

  return (
    <OperatorTournamentsClient
      tournaments={detailed.map(({ tournament }) => ({
        id: tournament.id,
        title: tournament.title,
        status: tournament.status as "ONGOING" | "COMPLETED",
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
