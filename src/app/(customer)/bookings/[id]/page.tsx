import { ArrowLeft, Receipt, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelBookingButton } from "@/components/booking/booking-detail-client";
import { CustomerFnbOrder } from "@/components/booking/customer-fnb-order";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { QrPass } from "@/components/shared/qr-pass";
import { SandboxNotice } from "@/components/shared/sandbox-notice";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { formatEnumLabel } from "@/lib/labels";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { addMinutes, formatWibDateTime } from "@/lib/time";
import { getCustomerBookingDetail } from "@/server/services/booking.service";
import { listActiveFnbMenu } from "@/server/services/fnb.service";

interface BookingDetailPageProps {
  params: Promise<{ id: string }>;
}

const STATUS_META: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "critical" | "neutral" }
> = {
  PENDING_PAYMENT: { label: "MENUNGGU PEMBAYARAN", variant: "warning" },
  CONFIRMED: { label: "SIAP CHECK-IN", variant: "in-session" },
  ACTIVE: { label: "SEDANG BERMAIN", variant: "available" },
  COMPLETED: { label: "SELESAI", variant: "neutral" },
  CANCELLED: { label: "DIBATALKAN", variant: "critical" },
  EXPIRED: { label: "KEDALUWARSA", variant: "critical" },
  NO_SHOW: { label: "NO-SHOW", variant: "critical" },
};

export default async function CustomerBookingDetailPage({ params }: BookingDetailPageProps) {
  const actor = await requireRole(["CUSTOMER"]);
  const { id } = await params;

  let detail;
  try {
    detail = await getCustomerBookingDetail(actor, id);
  } catch (err) {
    if (err instanceof DomainError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const { booking, cancelCutoffHours } = detail;
  const activeMenu = booking.status === "ACTIVE" ? await listActiveFnbMenu() : [];
  const meta = STATUS_META[booking.status] ?? {
    label: booking.status,
    variant: "neutral" as const,
  };
  const pendingPayment = booking.payments.find((p) => p.status === "PENDING") ?? null;
  const now = new Date();
  const durationMinutes = Math.max(
    0,
    Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / 60_000),
  );
  const totalAmount = booking.totalAmount ?? 0;

  const cutoffAt = addMinutes(booking.startAt, -cancelCutoffHours * 60);
  const canCancel =
    booking.status === "PENDING_PAYMENT" ||
    (booking.status === "CONFIRMED" && now <= cutoffAt);
  const cutoffReason =
    booking.status === "CONFIRMED" && now > cutoffAt
      ? `Pembatalan mandiri ditutup (${cancelCutoffHours} jam sebelum jam mulai). Hubungi kasir jika berhalangan.`
      : undefined;

  const remainingDue = Math.max(0, totalAmount - booking.paidAmount);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/bookings"
            className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#F5B800]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Booking Saya
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold text-[#F5B800]">{booking.code}</h1>
            <Badge variant={meta.variant}>{meta.label}</Badge>
          </div>
        </div>

        {(booking.status === "ACTIVE" || booking.status === "CONFIRMED") && (
          <div className="border border-[#232835] bg-[#12141A] px-3 py-2 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              {booking.status === "ACTIVE" ? "SISA WAKTU MAIN" : "MULAI DALAM"}
            </p>
            <CountdownTimer
              targetIso={
                booking.status === "ACTIVE"
                  ? booking.endAt.toISOString()
                  : booking.startAt.toISOString()
              }
              serverNowIso={now.toISOString()}
              mode={booking.status === "ACTIVE" ? "remaining" : "toStart"}
              className="text-lg"
            />
          </div>
        )}
      </div>

      {/* Sandbox / Pending Payment Notice */}
      {booking.status === "PENDING_PAYMENT" && pendingPayment && (
        <SandboxNotice
          paymentId={pendingPayment.id}
          orderId={pendingPayment.orderId}
          amount={pendingPayment.amount}
          expiresAtIso={pendingPayment.expiresAt?.toISOString() ?? booking.expiresAt?.toISOString()}
          simulatorEnabled={isPaymentSimulatorEnabled()}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Digital Pass QR */}
        {(booking.status === "CONFIRMED" || booking.status === "ACTIVE") && (
          <QrPass
            code={booking.code}
            subtitle={`Tunjukkan ke kasir untuk check-in unit ${booking.unit.code}`}
          />
        )}

        <div className="space-y-6">
          {/* Info Sesi */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base uppercase">Detail Sesi</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">Unit &amp; Zona</p>
                <p className="font-semibold text-[#F4F6FA]">
                  {booking.unit.code} · {booking.unit.name}
                </p>
                <p className="text-xs text-[#9CA3AF]">
                  {booking.unit.zone.name} ({booking.unit.consoleType})
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">Jadwal Main</p>
                <p className="font-mono text-xs font-semibold text-[#F4F6FA] tabular-nums">
                  {formatWibDateTime(booking.startAt)}
                </p>
                <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                  s/d {formatWibDateTime(booking.endAt)} ({formatDurationCompact(durationMinutes)})
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">Controller</p>
                <p className="text-xs text-[#F4F6FA]">
                  {booking.unit.includedControllers} stik utama
                  {booking.extraControllers > 0 ? ` + ${booking.extraControllers} ekstra` : ""}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.06em] text-[#9CA3AF]">Metode Bayar</p>
                <p className="text-xs text-[#F4F6FA]">
                  {booking.balanceMinutesUsed > 0
                    ? `Saldo Paket Jam (${booking.balanceMinutesUsed} menit)`
                    : booking.paymentPlan === "DP"
                      ? "Down Payment (Midtrans)"
                      : "Bayar Lunas (Midtrans)"}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Rincian Biaya / Digital Receipt */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base uppercase">
                <Receipt className="h-4 w-4 text-[#F5B800]" />
                {booking.status === "COMPLETED" ? "Struk Digital" : "Rincian Tagihan"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="divide-y divide-[#232835]">
                {booking.charges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium text-[#F4F6FA]">{c.description}</p>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {formatEnumLabel(c.type)}
                        {c.quantity > 1 ? ` · ×${c.quantity}` : ""}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                      {c.minutesFromBalance > 0
                        ? `${c.minutesFromBalance} mnt`
                        : formatRupiah(c.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-[#232835] pt-3">
                <div className="flex justify-between text-sm font-bold">
                  <span>TOTAL TAGIHAN</span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-[#9CA3AF]">
                  <span>Sudah Dibayar</span>
                  <span className="font-mono text-[#34D399] tabular-nums">
                    {formatRupiah(booking.paidAmount)}
                  </span>
                </div>
                {remainingDue > 0 && booking.balanceMinutesUsed === 0 && (
                  <div className="flex justify-between text-[#9CA3AF]">
                    <span>Sisa Bayar di Kasir</span>
                    <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                      {formatRupiah(remainingDue)}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* F&B Orders (jika ada di sesi aktif / selesai) */}
          {booking.fnbOrders.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base uppercase">
                  <UtensilsCrossed className="h-4 w-4 text-[#F5B800]" />
                  Pesanan F&amp;B Sesi Ini
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {booking.fnbOrders.map((o) => {
                  const orderTotal = o.items.reduce((sum, it) => sum + it.subtotal, 0);
                  return (
                    <div
                      key={o.id}
                      className="flex items-center justify-between border border-[#232835] bg-[#12141A] p-3"
                    >
                      <div>
                        <p className="font-semibold text-[#F4F6FA]">
                          {o.items.map((it) => `${it.nameSnapshot} ×${it.quantity}`).join(", ")}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Status: {formatEnumLabel(o.status)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatRupiah(orderTotal)}
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Pesan F&B Mandiri saat sesi ACTIVE */}
          {booking.status === "ACTIVE" && (
            <CustomerFnbOrder bookingId={booking.id} menuItems={activeMenu} />
          )}

          {/* Pembatalan Mandiri */}
          {(booking.status === "PENDING_PAYMENT" || booking.status === "CONFIRMED") && (
            <div className="pt-1">
              <CancelBookingButton
                bookingId={booking.id}
                bookingCode={booking.code}
                canCancel={canCancel}
                cutoffReason={cutoffReason}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
