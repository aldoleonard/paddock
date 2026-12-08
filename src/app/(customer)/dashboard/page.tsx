import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Gamepad2,
  LayoutGrid,
  QrCode,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { PadDockLogo } from "@/components/brand/logo";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { TierEmblem, TierPill } from "@/components/shared/tier-badge";
import { MyTournamentsStrip } from "@/components/tournaments/my-tournaments-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { MEMBER_TIERS } from "@/lib/loyalty";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibDateLong, formatWibDateTimeLong } from "@/lib/time";
import { getCustomerDashboardData } from "@/server/services/booking.service";

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "neutral" }
> = {
  ACTIVE: { label: "SEDANG BERMAIN", variant: "available" },
  CONFIRMED: { label: "SIAP CHECK-IN", variant: "in-session" },
  PENDING_PAYMENT: { label: "MENUNGGU BAYAR", variant: "warning" },
};

export default async function CustomerDashboardPage() {
  const actor = await requireRole(["CUSTOMER"]);
  const data = await getCustomerDashboardData(actor.id);
  const next = data.nextBooking;
  const badgeMeta = next
    ? STATUS_BADGE[next.status] ?? { label: next.status, variant: "neutral" as const }
    : null;
  const nextDurationMinutes = next
    ? Math.max(0, Math.round((next.endAt.getTime() - next.startAt.getTime()) / 60_000))
    : 0;

  return (
    <div className="space-y-8">
      {/* Header Halaman (Seragam dengan /floor-plan & /tournaments tanpa garis bawah berlebih) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[-0.01em] text-[#F3F4F6]">
            Dashboard Pelanggan
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Selamat datang kembali,{" "}
            <span className="text-[#F3F4F6] font-medium">{actor.name}</span>. Saat ini{" "}
            <span className="font-mono text-[#F3F4F6] tabular-nums">
              {data.arenaStats.availableUnits}/{data.arenaStats.totalUnits} unit
            </span>{" "}
            siap dipakai.
          </p>
        </div>

        <Link href="/booking/new" className="w-full md:w-auto">
          <Button variant="primary" size="default" className="w-full md:w-auto">
            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            <span>Booking Sekarang</span>
          </Button>
        </Link>
      </div>

      {/* PRIORITAS 1: Sesi Berjalan / Booking Terdekat (8) + Saldo Paket Jam (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-3.5 bg-[#0E1015] border-b border-[#262A36]">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
                {next?.status === "ACTIVE" ? "Sesi Sedang Berjalan" : "Booking Terdekat"}
              </h2>
            </div>
            {badgeMeta ? (
              <Badge variant={badgeMeta.variant} className="shrink-0 whitespace-nowrap">
                {badgeMeta.label}
              </Badge>
            ) : (
              <span className="font-mono text-xs text-[#9CA3AF] shrink-0 whitespace-nowrap tabular-nums">
                {data.arenaStats.availableUnits} Unit Kosong
              </span>
            )}
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-center">
            {next ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-1.5">
                  <p className="font-mono text-2xl font-bold text-[#F5B800] tabular-nums">
                    {next.code}
                  </p>
                  <p className="text-base font-semibold text-[#F3F4F6]">
                    {next.unit.code} ({next.unit.name})
                  </p>
                  <p className="text-xs text-[#9CA3AF] tabular-nums">
                    {formatWibDateTimeLong(next.startAt)} ({formatDurationCompact(nextDurationMinutes)})
                  </p>
                </div>

                {/* Recessed timer tile tanpa border ganda (0 nested card) */}
                <div className="bg-[#0E1015] px-4 py-3 sm:text-right shrink-0">
                  <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] mb-1">
                    {next.status === "ACTIVE"
                      ? "Sisa Waktu"
                      : next.status === "PENDING_PAYMENT"
                        ? "Batas Bayar"
                        : "Mulai Dalam"}
                  </p>
                  <CountdownTimer
                    targetIso={
                      next.status === "ACTIVE"
                        ? next.endAt.toISOString()
                        : next.status === "PENDING_PAYMENT" && next.expiresAt
                          ? next.expiresAt.toISOString()
                          : next.startAt.toISOString()
                    }
                    serverNowIso={data.serverNow}
                    mode={
                      next.status === "ACTIVE"
                        ? "remaining"
                        : next.status === "PENDING_PAYMENT"
                          ? "hold"
                          : "toStart"
                    }
                    className="text-xl"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1 py-1 text-left">
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Belum Ada Jadwal Mendatang
                </h2>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Pilih unit PS4, PS5, atau Ruang VIP dari denah live untuk mengunci jadwal
                  bermainmu.
                </p>
              </div>
            )}
          </div>

          {/* Footer Aksi (permukaan sama bg-[#12141A] — 0 nested card) */}
          <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E]">
            {next ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-[#9CA3AF]">
                  {next.balanceMinutesUsed > 0 && (next.totalAmount ?? 0) === 0 ? (
                    <>
                      Saldo Terpakai:{" "}
                      <strong className="font-mono text-sm text-[#F3F4F6] tabular-nums">
                        {next.balanceMinutesUsed} mnt Saldo
                      </strong>
                    </>
                  ) : (
                    <>
                      Total Tagihan:{" "}
                      <strong className="font-mono text-sm text-[#F3F4F6] tabular-nums">
                        {formatRupiah(next.totalAmount ?? 0)}
                      </strong>
                    </>
                  )}
                </span>
                <Link href={`/bookings/${next.id}`} className="w-full sm:w-auto">
                  <Button variant="primary" size="default" className="w-full sm:w-auto">
                    {next.status === "ACTIVE" ? (
                      <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {next.status === "ACTIVE"
                        ? "Buka Sesi & F&B"
                        : next.status === "PENDING_PAYMENT"
                          ? "Selesaikan Pembayaran"
                          : "Buka Digital Pass QR"}
                    </span>
                  </Button>
                </Link>
              </div>
            ) : (
              <Link href="/floor-plan" className="block w-full">
                <Button variant="secondary" size="default" className="w-full justify-between whitespace-nowrap">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Lihat Denah &amp; Pilih Kursi</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Button>
              </Link>
            )}
          </div>
        </section>

        {/* Saldo Paket Jam (4/12) */}
        <section className="lg:col-span-4 bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-3.5 bg-[#0E1015] border-b border-[#262A36]">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] whitespace-nowrap">
                Saldo Paket Jam
              </h2>
            </div>
            <span className="font-display text-xs font-semibold uppercase tracking-[0.05em] text-[#9CA3AF] whitespace-nowrap shrink-0">
              Tanpa Expired
            </span>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-center">
            <p className="font-mono text-4xl font-bold text-[#F3F4F6] tabular-nums tracking-[-0.02em]">
              {formatDurationCompact(data.balanceMinutes)}
            </p>
            <p className="mt-1.5 text-xs text-[#9CA3AF] tabular-nums">
              {data.balanceMinutes.toLocaleString("id-ID")} menit tersimpan (Reguler 1×, VIP 2×)
            </p>
            {data.loyalty.topUpBonusMinutes > 0 && (
              <p className="mt-2 text-xs text-[#F5B800] tabular-nums">
                Perk {data.loyalty.tier}: +{data.loyalty.topUpBonusMinutes} mnt tiap top-up paket
              </p>
            )}
          </div>

          <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E]">
            <Link href="/packages" className="block w-full">
              <Button variant="secondary" size="default" className="w-full justify-between">
                <span>Top-Up &amp; Mutasi Saldo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </section>
      </div>

      {/* PRIORITAS 2: Bar Ringkas Turnamen Aktif (Tidak Mendorong Sesi Aktif ke Bawah di Mobile) */}
      <MyTournamentsStrip items={data.myTournaments} variant="compact" />

      {/* PRIORITAS 3: Main Lagi & Sesi Terakhir (0 nested card borders) */}
      <section className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#262A36]">
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Main Lagi
            </h2>
            <span className="font-display text-xs font-semibold uppercase tracking-[0.05em] text-[#9CA3AF]">
              Booking 1-Klik
            </span>
          </div>

          {data.quickUnits.length > 0 ? (
            <div className="space-y-2">
              {data.quickUnits.slice(0, 1).map((u) => (
                <Link
                  key={u.code}
                  href={`/booking/new?unit=${encodeURIComponent(u.code)}`}
                  className="group flex items-center justify-between gap-3 bg-[#0E1015] hover:bg-[#191C24] px-4 py-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors">
                      {u.code}
                    </p>
                    <p className="text-xs text-[#9CA3AF] truncate">{u.name}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="neutral">{u.consoleType}</Badge>
                    <ArrowUpRight
                      className="h-4 w-4 text-[#9CA3AF] group-hover:text-[#F5B800] transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="space-y-1 py-1 text-left">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Belum Ada Unit Favorit
              </h3>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Unit yang pernah kamu mainkan akan muncul di sini untuk booking cepat.
              </p>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Sesi Terakhir
            </h2>
            <Link
              href="/bookings?tab=history"
              className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#F5B800] hover:text-[#FFD026] transition-colors"
            >
              Semua Riwayat
            </Link>
          </div>

          {data.recentSessions.length > 0 ? (
            <div className="space-y-2">
              {data.recentSessions.slice(0, 1).map((s) => (
                <Link
                  key={s.id}
                  href={`/bookings/${s.id}`}
                  className="group flex items-center justify-between gap-3 bg-[#0E1015] hover:bg-[#191C24] px-4 py-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#F3F4F6] group-hover:text-[#F5B800] transition-colors">
                      {s.unitCode} ({s.consoleType})
                    </p>
                    <p className="text-xs text-[#9CA3AF]">{formatWibDateLong(s.startAt)}</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#F5B800] tabular-nums shrink-0">
                    {formatDurationCompact(s.durationMinutes)}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="space-y-1 py-1 text-left">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Belum Ada Riwayat Sesi
              </h3>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Sesi bermainmu yang sudah selesai akan tercatat otomatis di sini.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* PRIORITAS 4: Member Loyalty & Tier Emblem (0 nested card borders, max-w-xl prose) */}
      <section className="bg-[#12141A] border border-[#262A36]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-[#0E1015] border-b border-[#262A36]">
          <div className="flex items-center gap-3.5">
            <TierEmblem tier={data.loyalty.tier} size={40} className="shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold uppercase tracking-[0.04em] text-[#F3F4F6]">
                  Member {data.loyalty.tier}
                </h2>
                <span className="font-mono text-xs text-[#F5B800] tabular-nums">
                  +{data.loyalty.rewardMinutesPer10} mnt / 10 sesi
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                {data.loyalty.nextTier
                  ? `Selesaikan ${data.loyalty.sessionsToNextTier} sesi lagi untuk naik ke ${data.loyalty.nextTier}.`
                  : "Tier tertinggi terbuka dengan bonus maksimal di setiap 10 sesi & top-up."}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-[#9CA3AF]">Total Sesi Selesai</p>
            <p className="font-mono text-base font-bold text-[#F3F4F6] tabular-nums">
              {data.loyalty.completedCount} Sesi
            </p>
          </div>
        </div>

        {/* Kartu Member 10-Stamp — langsung di permukaan kartu tanpa border bersarang */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PadDockLogo variant="symbol" size={16} />
              <span className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#F3F4F6]">
                Kartu Member PadDock
              </span>
              <TierPill tier={data.loyalty.tier} />
            </div>
            <span className="font-mono text-xs text-[#F5B800] tabular-nums">
              {data.loyalty.progressInCycle}/10 sesi
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {Array.from({ length: 10 }, (_, idx) => {
              const filled = idx < data.loyalty.progressInCycle;
              const isRewardSlot = idx === 9;
              return (
                <div
                  key={idx}
                  className={
                    isRewardSlot
                      ? "h-11 bg-[#F5B800] flex items-center justify-center font-mono text-xs font-bold text-[#090A0D] tabular-nums"
                      : filled
                        ? "h-11 bg-[#1A1D26] border border-[#F5B800]/50 flex items-center justify-center text-[#F5B800]"
                        : "h-11 bg-[#0E1015] border border-[#1F232E] flex items-center justify-center font-mono text-xs text-[#9CA3AF] tabular-nums"
                  }
                >
                  {isRewardSlot ? (
                    `+${data.loyalty.rewardHoursLabel}`
                  ) : filled ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#9CA3AF] max-w-md leading-relaxed">
            Kurang{" "}
            <strong className="font-mono text-[#F5B800] tabular-nums">
              {data.loyalty.remainingForFreeHour} sesi
            </strong>{" "}
            lagi untuk bonus otomatis{" "}
            <strong className="font-mono text-[#F3F4F6] tabular-nums">
              +{data.loyalty.rewardMinutesPer10} menit
            </strong>{" "}
            ke Saldo Paket Jam.
          </p>
        </div>

        {/* 3-Tier Real Perk Strip — terintegrasi via border-t tanpa nested card */}
        <div className="grid grid-cols-1 md:grid-cols-3 border-t border-[#262A36] divide-y md:divide-y-0 md:divide-x divide-[#262A36]">
          {MEMBER_TIERS.map((tier) => {
            const isCurrent = data.loyalty.tier === tier.id;
            return (
              <div
                key={tier.id}
                className={`px-5 py-4 flex items-center gap-3 ${
                  isCurrent ? "bg-[#191C24]" : "bg-[#12141A]"
                }`}
              >
                <TierEmblem tier={tier.id} size={30} className="shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display text-xs font-bold uppercase tracking-[0.06em] ${
                        isCurrent ? "text-[#F5B800]" : "text-[#F3F4F6]"
                      }`}
                    >
                      {tier.label}
                    </span>
                    <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                      ({tier.requirementLabel})
                    </span>
                  </div>
                  <p className="text-xs text-[#D1D5DB] mt-0.5">{tier.summaryPerk}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
