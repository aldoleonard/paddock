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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Meja Skor Turnamen
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-lg">
            Buka bagan bracket, panggil pemain, dan catat skor atau WO.
          </p>
        </div>

        <div className="h-9 px-3.5 border border-[#7C3AED]/70 bg-[#1E1630] inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-[#DDD6FE] shrink-0">
          <span className="font-mono tabular-nums">{ongoing.length}</span>
          <span>Turnamen Berlangsung</span>
        </div>
      </div>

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
    </div>
  );
}
