import { ArrowRight, Calendar, Plus } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { formatWibDateTime } from "@/lib/time";
import { listCustomerBookings } from "@/server/services/booking.service";

interface BookingsPageProps {
  searchParams: Promise<{ tab?: string; page?: string }>;
}

const STATUS_META: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "critical" | "neutral" }
> = {
  PENDING_PAYMENT: { label: "MENUNGGU BAYAR", variant: "warning" },
  CONFIRMED: { label: "TERKONFIRMASI", variant: "in-session" },
  ACTIVE: { label: "SEDANG MAIN", variant: "available" },
  COMPLETED: { label: "SELESAI", variant: "neutral" },
  CANCELLED: { label: "DIBATALKAN", variant: "critical" },
  EXPIRED: { label: "KEDALUWARSA", variant: "critical" },
  NO_SHOW: { label: "NO-SHOW", variant: "critical" },
};

export default async function CustomerBookingsPage({ searchParams }: BookingsPageProps) {
  const actor = await requireRole(["CUSTOMER"]);
  const params = await searchParams;
  const tab = params.tab === "history" ? "history" : "upcoming";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await listCustomerBookings(actor.id, tab, page, 20);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.01em]">
            Booking Saya
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Pantau jadwal main mendatang, Digital Pass QR, dan riwayat struk digital.
          </p>
        </div>
        <Link href="/booking/new">
          <Button variant="primary" size="sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Booking Baru
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#232835]">
        <Link
          href="/bookings?tab=upcoming"
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] border-b-2 transition-colors ${
            tab === "upcoming"
              ? "border-[#F5B800] text-[#F5B800]"
              : "border-transparent text-[#9CA3AF] hover:text-[#F4F6FA]"
          }`}
        >
          Mendatang &amp; Aktif
        </Link>
        <Link
          href="/bookings?tab=history"
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] border-b-2 transition-colors ${
            tab === "history"
              ? "border-[#F5B800] text-[#F5B800]"
              : "border-transparent text-[#9CA3AF] hover:text-[#F4F6FA]"
          }`}
        >
          Riwayat
        </Link>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Calendar className="h-8 w-8 text-[#6B7280]" />
            <p className="text-sm text-[#9CA3AF]">
              {tab === "upcoming"
                ? "Belum ada booking mendatang."
                : "Belum ada riwayat sesi yang selesai atau dibatalkan."}
            </p>
            {tab === "upcoming" && (
              <Link href="/booking/new">
                <Button variant="primary" size="sm">
                  Mulai Booking Sekarang
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {result.items.map((item) => {
            const meta = STATUS_META[item.status] ?? {
              label: item.status,
              variant: "neutral" as const,
            };
            const durMinutes = Math.max(
              0,
              Math.round((item.endAt.getTime() - item.startAt.getTime()) / 60_000),
            );
            return (
              <Link key={item.id} href={`/bookings/${item.id}`} className="block">
                <Card className="transition-colors hover:border-[#F5B800]">
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#F5B800]">
                          {item.code}
                        </span>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        <Badge variant="neutral">{item.unit.consoleType}</Badge>
                      </div>
                      <p className="text-sm font-semibold text-[#F4F6FA]">
                        {item.unit.code} · {item.unit.name}{" "}
                        <span className="text-xs font-normal text-[#9CA3AF]">
                          ({item.unit.zone.name})
                        </span>
                      </p>
                      <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        {formatWibDateTime(item.startAt)} · {formatDurationCompact(durMinutes)}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                          TOTAL
                        </p>
                        <p className="font-mono text-sm font-bold text-[#F4F6FA] tabular-nums">
                          {item.balanceMinutesUsed > 0
                            ? `${item.balanceMinutesUsed} mnt Saldo`
                            : formatRupiah(item.totalAmount ?? 0)}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#9CA3AF]" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#232835] pt-4 text-xs">
          <span className="font-mono text-[#9CA3AF] tabular-nums">
            Halaman {result.page} / {totalPages} ({result.total} booking)
          </span>
          <div className="flex gap-2">
            {result.page > 1 && (
              <Link href={`/bookings?tab=${tab}&page=${result.page - 1}`}>
                <Button variant="secondary" size="sm">
                  Sebelumnya
                </Button>
              </Link>
            )}
            {result.page < totalPages && (
              <Link href={`/bookings?tab=${tab}&page=${result.page + 1}`}>
                <Button variant="secondary" size="sm">
                  Berikutnya
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
