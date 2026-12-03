import { ArrowUpRight, Calendar, Check, Gamepad2, Trophy } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { formatRupiah } from "@/lib/money";
import { formatWibDate, formatWibTime } from "@/lib/time";
import { listPublicTournaments } from "@/server/services/tournament.service";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  OPEN_REGISTRATION: {
    label: "Buka Pendaftaran",
    className: "bg-[#F5B800] text-[#090A0D]",
  },
  ONGOING: {
    label: "Berlangsung",
    className: "bg-[#F3F4F6] text-[#090A0D]",
  },
  COMPLETED: {
    label: "Selesai",
    className: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
  },
};

export default async function PublicTournamentsPage() {
  const session = await auth();
  const tournaments = await listPublicTournaments(session?.user?.id);
  const openCount = tournaments.filter((t) => t.status === "OPEN_REGISTRATION").length;
  const myActiveTournaments = tournaments.filter(
    (t) =>
      t.myRegistrationStatus !== null &&
      (t.status === "OPEN_REGISTRATION" || t.status === "ONGOING"),
  );

  return (
    <div className="w-full bg-[#090A0D]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-12 space-y-8">
        {/* Header Halaman (Identik dengan /floor-plan agar 0px geser saat pindah tab) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1F232E] pb-6">
          <div className="space-y-1.5 max-w-xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
              Mini-Tournament PadDock
            </h1>
            <p className="text-sm text-[#9CA3AF]">
              Kompetisi sistem gugur di arena PadDock. Daftar langsung atau pantau bracket live.
            </p>
          </div>
          <div className="flex items-center gap-6 font-mono tabular-nums">
            <div>
              <p className="text-xs text-[#9CA3AF]">Buka Pendaftaran</p>
              <p className="text-lg font-bold text-[#F5B800]">{openCount} Turnamen</p>
            </div>
            <div className="border-l border-[#1F232E] pl-6">
              <p className="text-xs text-[#9CA3AF]">Total Turnamen</p>
              <p className="text-lg font-bold text-[#F3F4F6]">{tournaments.length} Event</p>
            </div>
          </div>
        </div>

        {/* Pengingat Turnamen yang Sedang Diikuti Customer (Visual Esports Pass) */}
        {myActiveTournaments.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#10B981] flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" />
                <span>Turnamen yang Kamu Ikuti ({myActiveTournaments.length})</span>
              </h2>
              <span className="font-mono text-xs text-[#9CA3AF]">
                Hadir 15 menit sebelum jadwal mulai
              </span>
            </div>

            <div className="grid gap-4">
              {myActiveTournaments.map((mt) => (
                <Link
                  key={mt.id}
                  href={`/tournaments/${mt.id}`}
                  className="group border border-[#10B981]/50 bg-[#12141A] hover:border-[#F5B800] transition-colors p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-16 w-28 shrink-0 bg-[#090A0D] border border-[#262A36] overflow-hidden">
                      {mt.gameCoverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={mt.gameCoverUrl}
                          alt={mt.gameTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <Trophy className="h-6 w-6 text-[#3A4052]" />
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-[#10B981] px-2 py-0.5 font-mono text-xs font-bold uppercase text-[#090A0D]">
                          {mt.myRegistrationStatus === "CONFIRMED" ? "Terdaftar" : "Pending Bayar"}
                        </span>
                        <span className="font-mono text-xs text-[#9CA3AF]">{mt.gameTitle}</span>
                      </div>
                      <p className="font-display text-lg font-bold uppercase text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors truncate">
                        {mt.title}
                      </p>
                      <p className="font-mono text-xs text-[#D1D5DB] tabular-nums">
                        {formatWibDate(new Date(mt.startAt))}, {formatWibTime(new Date(mt.startAt))}{" "}
                        WIB
                      </p>
                    </div>
                  </div>

                  <span className="h-10 px-5 inline-flex items-center justify-center gap-1.5 bg-[#F5B800] text-[#090A0D] font-display text-xs font-bold uppercase tracking-[0.06em] group-hover:bg-[#FFD026] transition-colors shrink-0">
                    <span>
                      {mt.myRegistrationStatus === "CONFIRMED"
                        ? "Lihat Slot & Bracket"
                        : "Bayar Sekarang"}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {tournaments.length === 0 ? (
          <div className="border border-[#262A36] bg-[#12141A] p-10 sm:p-14 text-center space-y-3">
            <Trophy className="mx-auto h-10 w-10 text-[#3A4052]" />
            <h2 className="font-display text-xl font-bold uppercase text-[#F3F4F6]">
              Belum Ada Turnamen Aktif
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#9CA3AF]">
              Jadwal mini-tournament komunitas berikutnya akan segera dipublikasikan di halaman ini.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => {
              const status = STATUS_STYLE[t.status] ?? {
                label: t.status,
                className: "border border-[#3A4052] bg-[#090A0D]/90 text-[#D1D5DB]",
              };
              const fillPercent = Math.min(
                100,
                Math.round((t.registeredCount / Math.max(1, t.capacity)) * 100),
              );
              const remaining = Math.max(0, t.capacity - t.registeredCount);

              return (
                <Link
                  key={t.id}
                  href={`/tournaments/${t.id}`}
                  className="group border border-[#262A36] bg-[#12141A] hover:border-[#F5B800] transition-colors flex flex-col"
                >
                  {/* Poster 16:9 dengan Tag Status & Game */}
                  <div className="relative aspect-[16/9] w-full bg-[#090A0D] border-b border-[#262A36] overflow-hidden">
                    {t.gameCoverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.gameCoverUrl}
                        alt={t.gameTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Trophy className="h-10 w-10 text-[#262A36]" />
                      </div>
                    )}
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-xs font-bold uppercase ${status.className}`}
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      {status.label}
                    </span>
                    {t.myRegistrationStatus && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 bg-[#10B981] px-2.5 py-1 font-mono text-xs font-bold uppercase text-[#090A0D]">
                        <Check className="h-3.5 w-3.5" />
                        {t.myRegistrationStatus === "CONFIRMED" ? "Terdaftar" : "Pending"}
                      </span>
                    )}
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 border border-[#3A4052] bg-[#090A0D]/90 px-2.5 py-1 font-display text-xs font-bold uppercase text-[#F3F4F6]">
                      <Gamepad2 className="h-3.5 w-3.5 text-[#F5B800]" />
                      <span>{t.gameTitle}</span>
                    </span>
                  </div>

                  {/* Body Kartu */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-display text-xl font-bold uppercase leading-snug text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors">
                          {t.title}
                        </h2>
                        <span className="font-mono text-xs font-bold uppercase text-[#F5B800] tabular-nums shrink-0 mt-1">
                          {t.entryFee === 0 ? "GRATIS" : formatRupiah(t.entryFee)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-xs text-[#D1D5DB] tabular-nums">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
                        <span>
                          {formatWibDate(new Date(t.startAt))},{" "}
                          {formatWibTime(new Date(t.startAt))} WIB
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF] tabular-nums">
                          <span>Kuota Peserta</span>
                          <span className="text-[#F3F4F6] font-bold">
                            {t.registeredCount}/{t.capacity}{" "}
                            {t.status === "OPEN_REGISTRATION" ? `(${remaining} tersisa)` : ""}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#1F232E]">
                          <div
                            className="h-full bg-[#F5B800]"
                            style={{ width: `${Math.max(fillPercent, 4)}%` }}
                          />
                        </div>
                      </div>

                      {t.prizeInfo && (
                        <p className="text-sm text-[#9CA3AF] truncate">Hadiah: {t.prizeInfo}</p>
                      )}
                    </div>

                    <div className="border-t border-[#1F232E] pt-3.5 flex items-center justify-between text-xs font-display font-bold uppercase tracking-[0.06em]">
                      <span className="text-[#9CA3AF]">Sistem Gugur</span>
                      <span className="inline-flex items-center gap-1 text-[#F5B800]">
                        <span>Lihat Bracket</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
