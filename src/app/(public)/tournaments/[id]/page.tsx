import { ArrowLeft, Gamepad2, Trophy } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TournamentDetailClient } from "@/components/tournaments/tournament-detail-client";
import { auth } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { formatEnumLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { formatWibDate, formatWibTime } from "@/lib/time";
import { getTournamentDetail } from "@/server/services/tournament.service";

interface TournamentDetailPageProps {
  params: Promise<{ id: string }>;
}

const STATUS_BADGE: Record<string, string> = {
  OPEN_REGISTRATION: "bg-[#F5B800] text-[#090A0D]",
  ONGOING: "bg-[#F3F4F6] text-[#090A0D]",
  COMPLETED: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
};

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
  const statusClass =
    STATUS_BADGE[tournament.status] ?? "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]";
  const fillPercent = Math.min(
    100,
    Math.round((tournament.registrations.length / Math.max(1, tournament.capacity)) * 100),
  );
  const remainingSlots = Math.max(0, tournament.capacity - tournament.registrations.length);

  return (
    <div className="w-full bg-[#090A0D]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14 space-y-8">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#9CA3AF] hover:text-[#F5B800] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Semua Turnamen</span>
        </Link>

        {/* Header Match Poster 2-Kolom Padat Tanpa Space Kosong */}
        <div className="grid lg:grid-cols-12 border border-[#262A36] bg-[#12141A]">
          <div className="relative lg:col-span-5 aspect-[16/9] lg:aspect-auto bg-[#090A0D] border-b lg:border-b-0 lg:border-r border-[#262A36] overflow-hidden">
            {tournament.game.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tournament.game.coverUrl}
                alt={tournament.game.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Trophy className="h-12 w-12 text-[#262A36]" />
              </div>
            )}
            <span
              className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-xs font-bold uppercase ${statusClass}`}
            >
              <Trophy className="h-3.5 w-3.5" />
              {formatEnumLabel(tournament.status)}
            </span>
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 border border-[#3A4052] bg-[#090A0D]/90 px-2.5 py-1 font-display text-xs font-bold uppercase text-[#F3F4F6]">
              <Gamepad2 className="h-3.5 w-3.5 text-[#F5B800]" />
              <span>{tournament.game.title}</span>
            </span>
          </div>

          <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase leading-tight text-[#F3F4F6]">
                {tournament.title}
              </h1>
              {tournament.description && (
                <p className="text-sm text-[#9CA3AF] max-w-xl">{tournament.description}</p>
              )}
            </div>

            {/* 3 Metrik Utama (Tidak Meluap) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border-y border-[#1F232E] divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
              <div className="py-3 sm:pr-4">
                <p className="font-mono text-xs text-[#9CA3AF]">Jadwal</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {formatWibDate(tournament.startAt)}, {formatWibTime(tournament.startAt)} WIB
                </p>
              </div>
              <div className="py-3 sm:px-4">
                <p className="font-mono text-xs text-[#9CA3AF]">Format</p>
                <p className="mt-0.5 font-display text-sm font-bold uppercase text-[#F3F4F6]">
                  Sistem Gugur · {tournament.capacity} Slot
                </p>
              </div>
              <div className="py-3 sm:pl-4">
                <p className="font-mono text-xs text-[#9CA3AF]">Biaya Daftar</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#F5B800] tabular-nums">
                  {tournament.entryFee === 0 ? "GRATIS" : formatRupiah(tournament.entryFee)}
                </p>
              </div>
            </div>

            {/* Baris Hadiah Penuh + Progress Kuota */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 text-sm">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase text-[#9CA3AF] shrink-0">
                  <Trophy className="h-4 w-4 text-[#F5B800]" />
                  Hadiah:
                </span>
                <span className="font-semibold text-[#F3F4F6]">
                  {tournament.prizeInfo ?? "Trophy + Saldo Bermain"}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF] tabular-nums">
                  <span>Kuota Peserta</span>
                  <span className="text-[#F3F4F6] font-bold">
                    {tournament.registrations.length}/{tournament.capacity} terisi ({remainingSlots}{" "}
                    tersisa)
                  </span>
                </div>
                <div className="h-2 w-full bg-[#1F232E]">
                  <div
                    className="h-full bg-[#F5B800]"
                    style={{ width: `${Math.max(fillPercent, 4)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Esports Hub: Pendaftaran + Slot Peserta + Bracket + Peraturan */}
        <TournamentDetailClient
          tournamentId={tournament.id}
          tournamentTitle={tournament.title}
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
          participants={tournament.registrations.map((r, i) => ({
            id: r.id,
            seed: r.seed ?? i + 1,
            name: r.user.name,
            status: r.status,
          }))}
          rules={tournament.rules}
          units={tournament.unitBlocks.map((b) => ({
            id: b.id,
            code: b.unit.code,
            consoleType: b.unit.consoleType,
          }))}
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
      </div>
    </div>
  );
}
