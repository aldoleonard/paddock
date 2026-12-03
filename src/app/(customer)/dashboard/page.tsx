import { ArrowRight, Award, CalendarClock, Gamepad2, QrCode, Wallet } from "lucide-react";
import Link from "next/link";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibDateTime } from "@/lib/time";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Dashboard Pelanggan
          </h1>
          <p className="text-sm text-[#9CA3AF]">Selamat datang kembali, {actor.name}.</p>
        </div>
        <Link href="/booking/new">
          <Button variant="primary" size="sm">
            <Gamepad2 className="mr-1.5 h-4 w-4" />
            Booking Sekarang
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Next Booking / Active Session */}
        <Card className="md:col-span-2 border-l-4 border-l-[#F5B800]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <CalendarClock className="h-4 w-4 text-[#F5B800]" />
              {next?.status === "ACTIVE" ? "Sesi Sedang Berjalan" : "Booking Terdekat"}
            </CardTitle>
            {badgeMeta && <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>}
          </CardHeader>
          <CardContent className="space-y-4">
            {next ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="font-mono text-xl font-bold text-[#F5B800]">{next.code}</p>
                    <p className="text-sm font-semibold text-[#F4F6FA]">
                      {next.unit.code} · {next.unit.name} ({next.unit.zone.name})
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {formatWibDateTime(next.startAt)} · {formatDurationCompact(nextDurationMinutes)}
                    </p>
                  </div>

                  <div className="border border-[#232835] bg-[#12141A] px-3 py-2 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                      {next.status === "ACTIVE"
                        ? "SISA WAKTU MAIN"
                        : next.status === "PENDING_PAYMENT"
                          ? "BATAS PEMBAYARAN"
                          : "MULAI DALAM"}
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
                      className="text-lg"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232835] pt-3">
                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                    Total:{" "}
                    <strong className="text-[#F4F6FA]">
                      {formatRupiah(next.totalAmount ?? 0)}
                    </strong>
                  </span>
                  <Link href={`/bookings/${next.id}`}>
                    <Button variant="primary" size="sm">
                      <QrCode className="mr-1.5 h-3.5 w-3.5" />
                      {next.status === "PENDING_PAYMENT"
                        ? "Selesaikan Pembayaran"
                        : "Buka Digital Pass QR"}
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <div className="space-y-3 py-2">
                <p className="text-sm text-[#9CA3AF]">
                  Belum ada jadwal main mendatang. Cek ketersediaan kursi di Floor Plan atau
                  langsung pilih unit favoritmu.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/booking/new">
                    <Button variant="primary" size="sm">
                      Buat Booking Baru
                    </Button>
                  </Link>
                  <Link href="/floor-plan">
                    <Button variant="secondary" size="sm">
                      Lihat Live Floor Plan
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Saldo Paket Jam */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base uppercase">
              <Wallet className="h-4 w-4 text-[#34D399]" />
              Saldo Paket Jam
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="font-mono text-3xl font-bold text-[#34D399] tabular-nums">
                {formatDurationCompact(data.balanceMinutes)}
              </p>
              <p className="mt-1 font-mono text-xs text-[#9CA3AF] tabular-nums">
                {data.balanceMinutes} menit tersedia (Reguler 1× · VIP 2×)
              </p>
            </div>
            <Link href="/packages" className="block">
              <Button variant="secondary" size="sm" className="w-full justify-between">
                <span>Top-Up &amp; Riwayat Ledger</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Kartu Member Loyalty: Main 10x Gratis 1 Jam */}
      <Card className="border-l-4 border-l-[#8B5CF6]">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="flex items-center gap-2 text-base uppercase">
            <Award className="h-4 w-4 text-[#A78BFA]" />
            Member Loyalty PadDock — Main 10× Gratis 1 Jam
          </CardTitle>
          <Badge variant="tournament">TIER: {data.loyalty.tier}</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <p className="text-[#9CA3AF]">
              Total sesi selesai:{" "}
              <strong className="font-mono text-[#F4F6FA] tabular-nums">
                {data.loyalty.completedCount}×
              </strong>{" "}
              · Kurang{" "}
              <strong className="font-mono text-[#F5B800] tabular-nums">
                {data.loyalty.remainingForFreeHour} sesi lagi
              </strong>{" "}
              untuk bonus otomatis <strong className="text-[#10B981]">+60 menit Saldo Jam</strong>.
            </p>
            {data.loyalty.totalFreeHoursEarned > 0 && (
              <span className="font-mono text-[#10B981] tabular-nums">
                Bonus diraih: {data.loyalty.totalFreeHoursEarned} jam
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {Array.from({ length: 10 }, (_, idx) => {
              const filled = idx < data.loyalty.progressInCycle;
              const isRewardSlot = idx === 9;
              return (
                <div
                  key={idx}
                  className={`h-10 border flex flex-col items-center justify-center font-mono text-[11px] font-bold ${
                    filled
                      ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D]"
                      : isRewardSlot
                        ? "border-dashed border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                        : "border-[#232835] bg-[#12141A] text-[#6B7280]"
                  }`}
                >
                  <span>{isRewardSlot ? "FREE" : `#${idx + 1}`}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Quick Re-Book */}
      {data.quickUnits.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm uppercase text-[#9CA3AF]">
              Main Lagi di Unit Favoritmu
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-3">
              {data.quickUnits.map((u) => (
                <Link
                  key={u.code}
                  href={`/booking/new?unit=${encodeURIComponent(u.code)}`}
                  className="flex items-center justify-between border border-[#232835] bg-[#12141A] p-3 hover:border-[#F5B800]"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-[#F4F6FA]">{u.code}</p>
                    <p className="text-xs text-[#9CA3AF]">{u.name}</p>
                  </div>
                  <Badge variant="neutral">{u.consoleType}</Badge>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
