import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronRight,
  Gamepad2,
  Receipt,
  ShieldAlert,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BookingDetailScrollReset,
  CancelBookingButton,
  ExtendSessionModalButton,
  PendingBookingPaymentCard,
  QrPassModalButton,
} from "@/components/booking/booking-detail-client";
import { CustomerFnbOrder } from "@/components/booking/customer-fnb-order";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { QrPass } from "@/components/shared/qr-pass";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { formatEnumLabel } from "@/lib/labels";
import { formatDurationCompact, formatRupiah } from "@/lib/money";
import { addMinutes, formatWibDateShort, formatWibTime } from "@/lib/time";
import { getCustomerBookingDetail } from "@/server/services/booking.service";
import { listActiveFnbMenu } from "@/server/services/fnb.service";
import { getUserBalance } from "@/server/services/ledger.service";
import { extractCoreInstruction } from "@/server/services/midtrans.service";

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

const TIMELINE_STEPS = [
  { key: "PENDING_PAYMENT", label: "Booking Dibuat" },
  { key: "CONFIRMED", label: "Terkonfirmasi" },
  { key: "ACTIVE", label: "Sedang Main" },
  { key: "COMPLETED", label: "Selesai" },
] as const;

function getTimelineIndex(status: string): number {
  if (status === "PENDING_PAYMENT") return 0;
  if (status === "CONFIRMED") return 1;
  if (status === "ACTIVE") return 2;
  if (status === "COMPLETED") return 3;
  return -1;
}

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
  const [activeMenu, userBalanceMinutes] =
    booking.status === "ACTIVE"
      ? await Promise.all([listActiveFnbMenu(), getUserBalance(actor.id)])
      : [[], 0];
  const meta = STATUS_META[booking.status] ?? {
    label: booking.status,
    variant: "neutral" as const,
  };
  const pendingPayment = booking.payments.find((p) => p.status === "PENDING") ?? null;
  const latestPaymentChannel =
    extractCoreInstruction(booking.payments[0]?.rawNotification)?.channelLabel ?? null;
  const now = new Date();
  const durationMinutes = Math.max(
    0,
    Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / 60_000),
  );
  const chargesSum = booking.charges.reduce((sum, c) => sum + c.amount, 0);
  const totalAmount = booking.totalAmount ?? chargesSum;

  const cutoffAt = addMinutes(booking.startAt, -cancelCutoffHours * 60);
  const canCancel =
    booking.status === "PENDING_PAYMENT" ||
    (booking.status === "CONFIRMED" && now <= cutoffAt);
  const cutoffReason =
    booking.status === "CONFIRMED" && now > cutoffAt
      ? `Pembatalan mandiri ditutup (${cancelCutoffHours} jam sebelum jam mulai). Hubungi kasir jika berhalangan.`
      : undefined;

  const remainingDue = Math.max(0, totalAmount - booking.paidAmount);
  const timelineIdx = getTimelineIndex(booking.status);

  return (
    <div className="space-y-8">
      <BookingDetailScrollReset />
      {/* Header Detail Booking — konsisten tanpa border-b berlebih */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="space-y-2">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.08em]"
          >
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 text-[#9CA3AF] hover:text-[#F5B800] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Booking Saya</span>
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            <span className="font-mono text-[#F5B800]">{booking.code}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-3xl sm:text-4xl font-bold text-[#F5B800] tracking-[-0.01em]">
              {booking.code}
            </h1>
            <Badge variant={meta.variant}>{meta.label}</Badge>
          </div>
          <p className="text-sm text-[#9CA3AF]">
            {booking.unit.code} ({booking.unit.name}) {booking.unit.zone.name}
          </p>
        </div>

        {(booking.status === "ACTIVE" || booking.status === "CONFIRMED") && (
          <div className="border border-[#262A36] bg-[#12141A] px-4 py-3 md:text-right shrink-0">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] mb-0.5">
              {booking.status === "ACTIVE" ? "Sisa Waktu Main" : "Mulai Dalam"}
            </p>
            <CountdownTimer
              targetIso={
                booking.status === "ACTIVE"
                  ? booking.endAt.toISOString()
                  : booking.startAt.toISOString()
              }
              serverNowIso={now.toISOString()}
              mode={booking.status === "ACTIVE" ? "remaining" : "toStart"}
              className="text-xl"
            />
          </div>
        )}
      </div>

      {/* Visual Progress Timeline (4 Langkah untuk Alur Normal) atau Banner Info Status Terminal */}
      {timelineIdx >= 0 ? (
        <section
          aria-label="Status progres booking"
          className="grid grid-cols-2 sm:grid-cols-4 bg-[#12141A] border border-[#262A36] divide-y sm:divide-y-0 sm:divide-x divide-[#262A36]"
        >
          {TIMELINE_STEPS.map((step, idx) => {
            const done = idx < timelineIdx;
            const current = idx === timelineIdx;
            return (
              <div
                key={step.key}
                className={`px-4 py-3 flex items-center gap-2.5 ${
                  current ? "bg-[#191C24]" : "bg-[#12141A]"
                }`}
              >
                <span
                  className={`h-6 w-6 shrink-0 border flex items-center justify-center font-mono text-xs font-bold ${
                    done || current
                      ? "border-[#F5B800] bg-[#F5B800] text-[#090A0D]"
                      : "border-[#3A4052] bg-[#0E1015] text-[#D1D5DB]"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <span
                  className={`font-display text-xs font-bold uppercase tracking-[0.04em] ${
                    current ? "text-[#F5B800]" : done ? "text-[#F3F4F6]" : "text-[#9CA3AF]"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </section>
      ) : (
        <section
          aria-label="Keterangan status booking"
          className="bg-[#12141A] border border-[#F43F5E]/40 px-5 sm:px-6 py-3.5 flex items-start gap-3 text-xs text-[#D1D5DB]"
        >
          <ShieldAlert className="h-4 w-4 text-[#F43F5E] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            {booking.status === "EXPIRED"
              ? "Booking kedaluwarsa karena batas waktu pembayaran 15 menit terlewati. Slot unit telah dilepas otomatis dan tidak ada tagihan yang perlu dibayar."
              : booking.status === "CANCELLED"
                ? "Booking ini telah dibatalkan dan slot unit sudah dilepas kembali."
                : "Booking ditandai No-Show karena melewati batas waktu check-in di lokasi."}
          </p>
        </section>
      )}

      {/* Pending Payment Card (Konsisten 100% dengan Paket Jam & Turnamen + Modal Core API) */}
      {booking.status === "PENDING_PAYMENT" && pendingPayment && (
        <PendingBookingPaymentCard
          bookingCode={booking.code}
          paymentId={pendingPayment.id}
          orderId={pendingPayment.orderId}
          amount={pendingPayment.amount}
          instruction={extractCoreInstruction(pendingPayment.rawNotification)}
          expiresAtIso={
            pendingPayment.expiresAt?.toISOString() ?? booking.expiresAt?.toISOString() ?? null
          }
          simulatorEnabled={isPaymentSimulatorEnabled()}
        />
      )}

      {/* PRIORITAS 1 (ACTIVE): Compact Command Bar — Open-Tab + Aksi Langsung di Above-the-Fold */}
      {booking.status === "ACTIVE" && (
        <section className="bg-[#12141A] border border-[#F5B800]/60">
          <div className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 flex-1">
              <div>
                <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                  Jadwal Aktif
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                  {formatWibTime(booking.startAt)} - {formatWibTime(booking.endAt)} WIB
                </p>
              </div>
              <div>
                <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                  Controller
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#F3F4F6]">
                  {booking.unit.includedControllers} utama
                  {booking.extraControllers > 0 ? ` + ${booking.extraControllers} ekstra` : ""}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] whitespace-nowrap">
                  Open-Tab Berjalan
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#F5B800] tabular-nums whitespace-nowrap">
                  {formatRupiah(remainingDue)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 shrink-0">
              <ExtendSessionModalButton
                bookingId={booking.id}
                unitCode={booking.unit.code}
                hourlyRate={booking.hourlyRateSnapshot}
                balanceMultiplier={booking.unit.zone.roomCategory === "VIP" ? 2 : 1}
                userBalanceMinutes={userBalanceMinutes}
              />
              <QrPassModalButton code={booking.code} unitCode={booking.unit.code} />
            </div>
          </div>
        </section>
      )}

      {/* PRIORITAS 2 (ACTIVE): Pesan Makanan & Minuman — Langsung Terlihat Tanpa Scroll Panjang */}
      {booking.status === "ACTIVE" && (
        <CustomerFnbOrder
          bookingId={booking.id}
          unitCode={booking.unit.code}
          menuItems={activeMenu}
        />
      )}

      {/* PRIORITAS 1 (CONFIRMED): Digital Pass QR sejajar presisi dengan Detail Sesi + Rincian Tagihan */}
      {booking.status === "CONFIRMED" && (
        <div className="grid gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5">
            <QrPass
              code={booking.code}
              subtitle={`Tunjukkan ke kasir untuk check-in unit ${booking.unit.code}`}
              className="h-full"
            />
          </div>

          <div className="lg:col-span-7 space-y-6">
            <section className="bg-[#12141A] border border-[#262A36]">
              <div className="flex items-center gap-2 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
                <CalendarClock className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                  Detail Sesi
                </h2>
              </div>

              <dl className="grid sm:grid-cols-2 divide-y sm:divide-y-0">
                <div className="p-5 sm:border-r sm:border-b border-[#1F232E]">
                  <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Unit &amp; Zona
                  </dt>
                  <dd className="mt-1.5 font-display text-base font-bold uppercase text-[#F3F4F6]">
                    {booking.unit.code} ({booking.unit.name})
                  </dd>
                  <dd className="text-xs text-[#9CA3AF] mt-0.5">
                    {booking.unit.zone.name} ({booking.unit.consoleType})
                  </dd>
                </div>

                <div className="p-5 sm:border-b border-[#1F232E]">
                  <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Jadwal Main (WIB)
                  </dt>
                  <dd className="mt-1.5 font-mono text-sm font-bold text-[#F3F4F6] tabular-nums">
                    {formatWibDateShort(booking.startAt)}, {formatWibTime(booking.startAt)} -{" "}
                    {formatWibTime(booking.endAt)} WIB
                  </dd>
                  <dd className="text-xs text-[#9CA3AF] mt-0.5">
                    Durasi{" "}
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {formatDurationCompact(durationMinutes)}
                    </span>
                  </dd>
                </div>

                <div className="p-5 sm:border-r border-[#1F232E]">
                  <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Controller
                  </dt>
                  <dd className="mt-1.5 text-sm font-semibold text-[#F3F4F6]">
                    {booking.unit.includedControllers} stik utama
                    {booking.extraControllers > 0 ? ` + ${booking.extraControllers} stik ekstra` : ""}
                  </dd>
                </div>

                <div className="p-5">
                  <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                    Metode Bayar
                  </dt>
                  <dd className="mt-1.5 text-sm font-semibold text-[#F3F4F6]">
                    {booking.balanceMinutesUsed > 0
                      ? `Saldo Paket Jam (${booking.balanceMinutesUsed.toLocaleString("id-ID")} menit)`
                      : booking.paymentPlan === "DP"
                        ? `Down Payment 50%${latestPaymentChannel ? ` (${latestPaymentChannel})` : ""}`
                        : `Bayar Lunas${latestPaymentChannel ? ` (${latestPaymentChannel})` : ""}`}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="bg-[#12141A] border border-[#262A36]">
              <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                    Rincian Tagihan
                  </h2>
                </div>
                {booking.charges.length > 0 && (
                  <span className="text-xs text-[#9CA3AF]">
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {booking.charges.length}
                    </span>{" "}
                    item
                  </span>
                )}
              </div>

              <div className="p-5 sm:p-6 space-y-4 text-xs">
                {booking.charges.length > 0 && (
                  <div className="divide-y divide-[#1F232E]">
                    {booking.charges.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0"
                      >
                        <div>
                          <p className="font-medium text-sm text-[#F3F4F6]">{c.description}</p>
                          <p className="text-xs text-[#9CA3AF]">
                            {formatEnumLabel(c.type)}
                            {c.type !== "RENTAL" && c.type !== "EXTEND" && c.quantity > 1
                              ? ` (×${c.quantity})`
                              : ""}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums shrink-0">
                          {c.minutesFromBalance > 0
                            ? `${c.minutesFromBalance.toLocaleString("id-ID")} mnt`
                            : formatRupiah(c.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  className={`space-y-2 ${
                    booking.charges.length > 0 ? "border-t border-[#1F232E] pt-4" : ""
                  }`}
                >
                  {booking.balanceMinutesUsed > 0 ? (
                    <>
                      <div className="flex justify-between text-sm font-bold">
                        <span className="font-display uppercase tracking-[0.04em] text-[#F3F4F6]">
                          Dibayar via Saldo
                        </span>
                        <span className="font-mono text-[#F5B800] tabular-nums">
                          {booking.balanceMinutesUsed.toLocaleString("id-ID")} mnt
                        </span>
                      </div>
                      {remainingDue > 0 && (
                        <div className="flex justify-between text-xs text-[#9CA3AF]">
                          <span>Sisa Bayar di Kasir</span>
                          <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                            {formatRupiah(remainingDue)}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-sm font-bold">
                        <span className="font-display uppercase tracking-[0.04em] text-[#F3F4F6]">
                          Total Tagihan
                        </span>
                        <span className="font-mono text-[#F5B800] tabular-nums">
                          {formatRupiah(totalAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-[#9CA3AF]">
                        <span>Sudah Dibayar</span>
                        <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                          {formatRupiah(booking.paidAmount)}
                        </span>
                      </div>
                      {remainingDue > 0 && (
                        <div className="flex justify-between text-xs text-[#9CA3AF]">
                          <span>Sisa Bayar di Kasir</span>
                          <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                            {formatRupiah(remainingDue)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Pesanan F&B Sesi Ini (jika ada — tepat di bawah menu saat ACTIVE) */}
      {booking.fnbOrders.length > 0 && (
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Pesanan F&amp;B Sesi Ini
              </h2>
            </div>
            <span className="text-xs text-[#9CA3AF]">
              <span className="font-mono text-[#D1D5DB] tabular-nums">
                {booking.fnbOrders.length}
              </span>{" "}
              pesanan
            </span>
          </div>
          <div className="p-5 sm:p-6 space-y-2.5 text-xs">
            {booking.fnbOrders.map((o) => {
              const orderTotal = o.items.reduce((sum, it) => sum + it.subtotal, 0);
              return (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-4 bg-[#0E1015] px-4 py-3.5"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#F3F4F6]">
                      {o.items.map((it) => `${it.nameSnapshot} ×${it.quantity}`).join(", ")}
                    </p>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">
                      Status: {formatEnumLabel(o.status)}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums shrink-0">
                    {formatRupiah(orderTotal)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Detail Sesi 4-Kolom Ringkas (Padat, 0 Ruang Kosong — untuk non-CONFIRMED) */}
      {booking.status !== "CONFIRMED" && (
        <section className="bg-[#12141A] border border-[#262A36]">
          <div className="flex items-center gap-2 px-5 sm:px-6 py-3.5 border-b border-[#1F232E]">
            <CalendarClock className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              Detail Sesi
            </h2>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
            <div className="p-4 sm:p-5">
              <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Unit &amp; Zona
              </dt>
              <dd className="mt-1 font-display text-sm font-bold uppercase text-[#F3F4F6]">
                {booking.unit.code} ({booking.unit.name})
              </dd>
              <dd className="text-xs text-[#9CA3AF] mt-0.5">
                {booking.unit.zone.name} ({booking.unit.consoleType})
              </dd>
            </div>

            <div className="p-4 sm:p-5">
              <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Jadwal Main (WIB)
              </dt>
              <dd className="mt-1 font-mono text-xs font-bold text-[#F3F4F6] tabular-nums">
                {formatWibDateShort(booking.startAt)}, {formatWibTime(booking.startAt)} -{" "}
                {formatWibTime(booking.endAt)} WIB
              </dd>
              <dd className="text-xs text-[#9CA3AF] mt-0.5">
                Durasi{" "}
                <span className="font-mono text-[#D1D5DB] tabular-nums">
                  {formatDurationCompact(durationMinutes)}
                </span>
              </dd>
            </div>

            <div className="p-4 sm:p-5">
              <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Controller
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F3F4F6]">
                {booking.unit.includedControllers} stik utama
                {booking.extraControllers > 0 ? ` + ${booking.extraControllers} ekstra` : ""}
              </dd>
            </div>

            <div className="p-4 sm:p-5">
              <dt className="font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Metode Bayar
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F3F4F6]">
                {booking.balanceMinutesUsed > 0
                  ? `Saldo Paket Jam (${booking.balanceMinutesUsed.toLocaleString("id-ID")} mnt)`
                  : booking.paymentPlan === "DP"
                    ? `Down Payment 50%${latestPaymentChannel ? ` (${latestPaymentChannel})` : ""}`
                    : `Bayar Lunas${latestPaymentChannel ? ` (${latestPaymentChannel})` : ""}`}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Rincian Tagihan / Struk Digital (untuk non-CONFIRMED; saat CONFIRMED sudah sejajar QR di atas) */}
      {booking.status !== "CONFIRMED" && (
        <section className="bg-[#12141A] border border-[#262A36]">
        <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-[#1F232E]">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
              {booking.status === "COMPLETED" ? "Struk Digital" : "Rincian Tagihan"}
            </h2>
          </div>
          {booking.charges.length > 0 && (
            <span className="text-xs text-[#9CA3AF]">
              <span className="font-mono text-[#D1D5DB] tabular-nums">
                {booking.charges.length}
              </span>{" "}
              item
            </span>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-xs">
          {booking.charges.length > 0 && (
            <div className="divide-y divide-[#1F232E]">
              {booking.charges.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0"
                >
                  <div>
                    <p className="font-medium text-sm text-[#F3F4F6]">{c.description}</p>
                    <p className="text-xs text-[#9CA3AF]">
                      {formatEnumLabel(c.type)}
                      {c.type !== "RENTAL" && c.type !== "EXTEND" && c.quantity > 1
                        ? ` (×${c.quantity})`
                        : ""}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums shrink-0">
                    {c.minutesFromBalance > 0
                      ? `${c.minutesFromBalance.toLocaleString("id-ID")} mnt`
                      : formatRupiah(c.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div
            className={`space-y-2 ${
              booking.charges.length > 0 ? "border-t border-[#1F232E] pt-4" : ""
            }`}
          >
            {booking.balanceMinutesUsed > 0 ? (
              <>
                <div className="flex justify-between text-sm font-bold">
                  <span className="font-display uppercase tracking-[0.04em] text-[#F3F4F6]">
                    Dibayar via Saldo
                  </span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {booking.balanceMinutesUsed.toLocaleString("id-ID")} mnt
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#9CA3AF]">
                  <span>Tagihan Tambahan (F&amp;B / Ekstra)</span>
                  <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
                {remainingDue > 0 &&
                  booking.status !== "EXPIRED" &&
                  booking.status !== "CANCELLED" && (
                    <div className="flex justify-between text-xs text-[#9CA3AF]">
                      <span>Sisa Bayar di Kasir</span>
                      <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                        {formatRupiah(remainingDue)}
                      </span>
                    </div>
                  )}
              </>
            ) : (
              <>
                <div className="flex justify-between text-sm font-bold">
                  <span className="font-display uppercase tracking-[0.04em] text-[#F3F4F6]">
                    Total Tagihan
                  </span>
                  <span className="font-mono text-[#F5B800] tabular-nums">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#9CA3AF]">
                  <span>Sudah Dibayar</span>
                  <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                    {formatRupiah(booking.paidAmount)}
                  </span>
                </div>
                {remainingDue > 0 &&
                  booking.status !== "EXPIRED" &&
                  booking.status !== "CANCELLED" && (
                    <div className="flex justify-between text-xs text-[#9CA3AF]">
                      <span>Sisa Bayar di Kasir</span>
                      <span className="font-mono font-bold text-[#F5B800] tabular-nums">
                        {formatRupiah(remainingDue)}
                      </span>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Bar Aksi Bawah (Ringkas Horizontal, 0 Ruang Kosong) */}
      {(booking.status === "PENDING_PAYMENT" || booking.status === "CONFIRMED") && (
        <section className="bg-[#12141A] border border-[#262A36] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-xl">
            <ShieldAlert className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Kebijakan &amp; Pembatalan
              </h2>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Hadir maksimal 10 menit sebelum jadwal dimulai. Pembatalan mandiri tersedia hingga{" "}
                <strong className="text-[#F3F4F6]">{cancelCutoffHours} jam</strong> sebelum jam
                mulai.
              </p>
            </div>
          </div>
          <div className="sm:w-52 shrink-0">
            <CancelBookingButton
              bookingId={booking.id}
              bookingCode={booking.code}
              canCancel={canCancel}
              cutoffReason={cutoffReason}
            />
          </div>
        </section>
      )}

      {(booking.status === "COMPLETED" ||
        booking.status === "CANCELLED" ||
        booking.status === "EXPIRED" ||
        booking.status === "NO_SHOW") && (
        <section className="bg-[#12141A] border border-[#262A36] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Gamepad2 className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
                Main Lagi di Unit Ini
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Ingin booking ulang{" "}
                <strong className="font-display uppercase text-[#F3F4F6]">
                  {booking.unit.code}
                </strong>{" "}
                untuk jadwal berikutnya?
              </p>
            </div>
          </div>
          <Link
            href={`/booking/new?unit=${encodeURIComponent(booking.unit.code)}`}
            className="w-full sm:w-auto shrink-0"
          >
            <Button variant="primary" size="default" className="w-full sm:w-auto">
              <span>Booking {booking.unit.code} Lagi</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </section>
      )}
    </div>
  );
}
