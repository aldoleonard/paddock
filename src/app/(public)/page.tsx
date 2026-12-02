import { ArrowRight, Gamepad2, Trophy } from "lucide-react";
import Link from "next/link";
import { LiveAvailabilityCounter } from "@/components/floor-plan/live-availability-counter";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth, getHomeRouteForRole } from "@/lib/auth";
import { formatDurationMinutes, formatRupiah } from "@/lib/money";
import { formatWibDate, formatWibTime } from "@/lib/time";
import { getLandingData } from "@/server/services/floor-plan.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [data, session] = await Promise.all([getLandingData(), auth()]);
  const user = session?.user;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:py-12 space-y-10">
      {/* Hero + Live Counter */}
      <section className="bg-[#12141A] border border-[#262A36] border-l-4 border-l-[#F5B800] p-6 md:p-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="in-session">JAM BUKA {data.openHours}</Badge>
          <Badge variant="tournament">PS4 · PS5 · VIP ROOM</Badge>
        </div>

        <div className="space-y-3">
          <h1 className="font-display text-3xl md:text-[2.75rem] font-bold uppercase leading-[1.1] tracking-[-0.02em] text-[#F3F4F6]">
            {data.loungeName}
          </h1>
          <p className="text-sm md:text-base text-[#9CA3AF] max-w-2xl">
            Cek unit konsol kosong dan game terinstal secara real-time, kunci slot main tanpa
            bentrok jadwal, dan check-in cepat dengan Digital Pass QR.
          </p>
        </div>

        <LiveAvailabilityCounter initialSummary={data.summary} />

        <div className="flex flex-wrap gap-3">
          <Link
            href="/floor-plan"
            className="h-11 min-h-[44px] px-5 inline-flex items-center gap-2 bg-[#F5B800] text-[#090A0D] font-display text-sm font-bold uppercase tracking-[0.04em] hover:bg-[#FFD026]"
          >
            <Gamepad2 className="h-4 w-4" />
            <span>Lihat Unit Kosong</span>
          </Link>
          <Link
            href={user ? getHomeRouteForRole(user.role) : "/login"}
            className="h-11 min-h-[44px] px-5 inline-flex items-center gap-2 border border-[#3A4052] text-[#F3F4F6] font-display text-sm font-semibold uppercase tracking-[0.04em] hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800]"
          >
            <span>{user ? "Ke Dashboard" : "Masuk / Daftar"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Upcoming Tournament Banner (only if active OPEN_REGISTRATION exists) */}
      {data.upcomingTournament && (
        <section className="bg-[#12141A] border border-[#8B5CF6]/50 border-l-4 border-l-[#8B5CF6] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="tournament">
                <Trophy className="h-3 w-3" />
                <span>TURNAMEN MENDATANG</span>
              </Badge>
              <span className="font-mono tabular-nums text-xs text-[#A78BFA]">
                {data.upcomingTournament.filledSlots}/{data.upcomingTournament.capacity} SLOT
              </span>
            </div>
            <h2 className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
              {data.upcomingTournament.title} — {data.upcomingTournament.gameTitle}
            </h2>
            <p className="font-mono tabular-nums text-xs text-[#9CA3AF]">
              {formatWibDate(new Date(data.upcomingTournament.startAt))}{" "}
              {formatWibTime(new Date(data.upcomingTournament.startAt))} WIB · Biaya:{" "}
              {data.upcomingTournament.entryFee === 0
                ? "GRATIS"
                : formatRupiah(data.upcomingTournament.entryFee)}
            </p>
          </div>
          <Link
            href={`/tournaments/${data.upcomingTournament.id}`}
            className="h-11 px-5 inline-flex items-center justify-center bg-[#8B5CF6] text-[#FFFFFF] font-display text-xs font-bold uppercase tracking-[0.05em] hover:bg-[#7C3AED]"
          >
            Lihat Detail Turnamen
          </Link>
        </section>
      )}

      {/* Pricing Summary per Zone */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-[0.01em]">
            Tarif &amp; Paket Bermain
          </h2>
          <Link
            href="/floor-plan"
            className="text-xs font-display uppercase tracking-[0.06em] text-[#F5B800] hover:underline"
          >
            Pilih Unit →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.zonesPricing.map((zone) => {
            const stripe =
              zone.roomCategory === "VIP"
                ? "border-l-[#8B5CF6]"
                : zone.code === "REG_PS5"
                  ? "border-l-[#F5B800]"
                  : "border-l-[#10B981]";
            return (
              <Card key={zone.code} className={`border-l-4 ${stripe}`}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="uppercase">{zone.name}</CardTitle>
                  {zone.roomCategory === "VIP" && <Badge variant="tournament">VIP</Badge>}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 bg-[#0E1015] border border-[#1F232E] p-3">
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Weekday</div>
                      <div className="font-mono tabular-nums text-base font-bold text-[#F3F4F6] mt-0.5">
                        {formatRupiah(zone.weekdayRate)}
                        <span className="text-[11px] font-normal text-[#9CA3AF]">/jam</span>
                      </div>
                    </div>
                    <div className="border-l border-[#1F232E] pl-3">
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Weekend</div>
                      <div className="font-mono tabular-nums text-base font-bold text-[#F5B800] mt-0.5">
                        {formatRupiah(zone.weekendRate)}
                        <span className="text-[11px] font-normal text-[#9CA3AF]">/jam</span>
                      </div>
                    </div>
                  </div>

                  {zone.packages.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                        Paket Hemat
                      </div>
                      {zone.packages.map((pkg) => (
                        <div
                          key={pkg.id}
                          className="flex items-center justify-between text-xs py-1 border-b border-[#1F232E] last:border-b-0"
                        >
                          <span className="text-[#F3F4F6]">
                            {pkg.name}{" "}
                            <span className="text-[#9CA3AF]">
                              ({formatDurationMinutes(pkg.durationMinutes)}
                              {pkg.fixedStartTime ? ` · ${pkg.fixedStartTime}` : ""})
                            </span>
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#F5B800]">
                            {formatRupiah(pkg.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Popular Games Strip */}
      {data.popularGames.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase tracking-[0.01em]">
              Game Populer Terinstal
            </h2>
            <span className="text-xs text-[#9CA3AF]">Klik game untuk filter unit di denah</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {data.popularGames.map((game) => (
              <Link
                key={game.slug}
                href={`/floor-plan?game=${encodeURIComponent(game.slug)}`}
                className="bg-[#12141A] border border-[#262A36] p-3.5 hover:bg-[#191C24] hover:border-[#F5B800] transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                    {game.title}
                  </div>
                  {game.genre && <div className="text-[11px] text-[#9CA3AF]">{game.genre}</div>}
                </div>
                <div className="font-mono tabular-nums text-xs text-[#F5B800]">
                  {game.unitCount} unit tersedia
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
