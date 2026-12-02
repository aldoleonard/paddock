import { OperatorTournamentsClient } from "@/components/operator/operator-tournaments-client";
import { requireRole } from "@/lib/auth";
import { getTournamentDetail, listPublicTournaments } from "@/server/services/tournament.service";

export default async function OperatorTournamentsPage() {
  await requireRole(["OPERATOR", "ADMIN"]);
  const all = await listPublicTournaments();
  const ongoing = all.filter((t) => t.status === "ONGOING");

  const detailed = await Promise.all(ongoing.map((t) => getTournamentDetail(t.id)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
          Kontrol Pertandingan Turnamen
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Catat skor match aktif atau Walkover (WO). Pemenang otomatis maju ke babak berikutnya.
        </p>
      </div>

      <OperatorTournamentsClient
        tournaments={detailed.map(({ tournament }) => ({
          id: tournament.id,
          title: tournament.title,
          gameTitle: tournament.game.title,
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
          })),
        }))}
      />
    </div>
  );
}
