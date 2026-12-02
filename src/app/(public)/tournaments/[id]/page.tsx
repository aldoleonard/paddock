import { ArrowLeft, Calendar, Gamepad2, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TournamentDetailClient } from "@/components/tournaments/tournament-detail-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { formatRupiah } from "@/lib/money";
import { formatWibDateTime } from "@/lib/time";
import { getTournamentDetail } from "@/server/services/tournament.service";

interface TournamentDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicTournamentDetailPage({ params }: TournamentDetailPageProps) {
  const { id } = await params;
  const session = await auth();

  let data;
  try {
    data = await getTournamentDetail(id, session?.user?.id);
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const { tournament, myRegistration } = data;
  const pendingPayment = myRegistration?.payments[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="space-y-2">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#F5B800]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Semua Turnamen
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="tournament">{tournament.status}</Badge>
          <Badge variant="neutral">{tournament.game.title}</Badge>
        </div>

        <h1 className="font-display text-3xl font-bold uppercase tracking-[-0.01em]">
          {tournament.title}
        </h1>
        <p className="text-sm text-[#9CA3AF]">{tournament.description}</p>
      </div>

      {/* Info Ringkas */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 py-4 text-xs">
            <Calendar className="h-5 w-5 text-[#F5B800]" />
            <div>
              <p className="text-[#9CA3AF]">Jadwal</p>
              <p className="font-mono font-semibold text-[#F4F6FA]">
                {formatWibDateTime(tournament.startAt)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 py-4 text-xs">
            <Users className="h-5 w-5 text-[#A78BFA]" />
            <div>
              <p className="text-[#9CA3AF]">Peserta</p>
              <p className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                {tournament.registrations.length} / {tournament.capacity} Slot
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 py-4 text-xs">
            <Gamepad2 className="h-5 w-5 text-[#10B981]" />
            <div>
              <p className="text-[#9CA3AF]">Biaya Daftar</p>
              <p className="font-mono font-semibold text-[#F5B800] tabular-nums">
                {tournament.entryFee === 0 ? "GRATIS" : formatRupiah(tournament.entryFee)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 py-4 text-xs">
            <Trophy className="h-5 w-5 text-[#F5B800]" />
            <div>
              <p className="text-[#9CA3AF]">Hadiah</p>
              <p className="font-semibold text-[#F4F6FA]">{tournament.prizeInfo ?? "Trophy + Saldo"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <TournamentDetailClient
        tournamentId={tournament.id}
        status={tournament.status}
        entryFee={tournament.entryFee}
        entryFeeMinutes={tournament.entryFeeMinutes}
        capacity={tournament.capacity}
        registeredCount={tournament.registrations.length}
        isLoggedIn={Boolean(session?.user)}
        isCustomer={session?.user?.role === "CUSTOMER"}
        simulatorEnabled={isPaymentSimulatorEnabled()}
        myRegistration={
          myRegistration
            ? {
                id: myRegistration.id,
                status: myRegistration.status,
                pendingPayment: pendingPayment
                  ? {
                      id: pendingPayment.id,
                      orderId: pendingPayment.orderId,
                      amount: pendingPayment.amount,
                      expiresAtIso: pendingPayment.expiresAt?.toISOString() ?? null,
                    }
                  : null,
              }
            : null
        }
        initialMatches={tournament.matches.map((m) => ({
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
        }))}
        championName={tournament.champion?.user.name ?? null}
        runnerUpName={tournament.runnerUp?.user.name ?? null}
      />

      {/* Peraturan & Unit Diblokir */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm uppercase">Peraturan Turnamen</CardTitle>
          </CardHeader>
          <CardContent className="whitespace-pre-line text-xs text-[#9CA3AF]">
            {tournament.rules}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm uppercase">Unit Arena Turnamen</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {tournament.unitBlocks.length === 0 ? (
              <span className="text-xs text-[#9CA3AF]">Belum ada unit ditentukan.</span>
            ) : (
              tournament.unitBlocks.map((b) => (
                <Badge key={b.id} variant="tournament-subtle">
                  {b.unit.code} ({b.unit.consoleType})
                </Badge>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
