import { MyTournamentsStrip } from "@/components/tournaments/my-tournaments-strip";
import { TournamentsCatalogClient } from "@/components/tournaments/tournaments-catalog-client";
import { auth } from "@/lib/auth";
import { listPublicTournaments } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

export default async function PublicTournamentsPage() {
  const session = await auth();
  const now = new Date();
  const tournaments = await listPublicTournaments(session?.user?.id);
  const openCount = tournaments.filter((t) => t.isRegistrationOpen).length;
  const myActiveTournaments = tournaments
    .filter(
      (t) =>
        t.myRegistrationStatus !== null &&
        (t.status === "ONGOING" ||
          (t.status === "OPEN_REGISTRATION" && new Date(t.endAt) > now)),
    )
    .map((t) => ({
      id: t.id,
      title: t.title,
      gameTitle: t.gameTitle,
      gameCoverUrl: t.gameCoverUrl,
      startAt: t.startAt,
      registrationStatus: t.myRegistrationStatus!,
    }));

  return (
    <div className="w-full bg-[#090A0D]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Header Halaman (Seragam dengan /floor-plan tanpa garis bawah berlebih) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
          <div className="space-y-1.5 max-w-xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
              Mini-Tournament PadDock
            </h1>
            <p className="text-sm text-[#9CA3AF]">
              Kompetisi sistem gugur di arena PadDock. Daftar langsung atau pantau bracket live.
            </p>
          </div>
          <div className="flex items-center gap-5 sm:gap-6 shrink-0">
            <div className="whitespace-nowrap">
              <p className="text-xs text-[#9CA3AF]">Buka Pendaftaran</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                {openCount} Turnamen
              </p>
            </div>
            <div className="border-l border-[#1F232E] pl-5 sm:pl-6 whitespace-nowrap">
              <p className="text-xs text-[#9CA3AF]">Total Turnamen</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#F3F4F6] tabular-nums whitespace-nowrap">
                {tournaments.length} Event
              </p>
            </div>
          </div>
        </div>

        {/* Bar Ringkas Turnamen yang Diikuti (Klik untuk Buka Dialog Daftar Turnamen Saya) */}
        <MyTournamentsStrip items={myActiveTournaments} variant="compact" />

        {/* Katalog Turnamen dengan Searchbar + Filter Status */}
        <TournamentsCatalogClient tournaments={tournaments} />
      </div>
    </div>
  );
}
