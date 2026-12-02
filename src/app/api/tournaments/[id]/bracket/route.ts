import { NextResponse } from "next/server";
import { DomainError } from "@/lib/errors";
import { getTournamentDetail } from "@/server/services/tournament.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { tournament } = await getTournamentDetail(id);
    return NextResponse.json(
      {
        id: tournament.id,
        status: tournament.status,
        bracketSize: tournament.bracketSize,
        championName: tournament.champion?.user.name ?? null,
        runnerUpName: tournament.runnerUp?.user.name ?? null,
        matches: tournament.matches.map((m) => ({
          id: m.id,
          roundNumber: m.roundNumber,
          matchNumber: m.matchNumber,
          status: m.status,
          participantAName: m.participantA?.user.name ?? null,
          participantBName: m.participantB?.user.name ?? null,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          winnerId: m.winnerId,
          winReason: m.winReason,
        })),
      },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
