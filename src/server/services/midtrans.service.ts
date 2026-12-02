import type { PaymentStatus, Prisma } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { mapMidtransStatus } from "@/server/domain/midtrans-signature";
import { assertPaymentTransition } from "@/server/domain/state-machine";
import { transitionBookingStatus } from "@/server/services/booking-state.service";
import { mutateTimeLedger } from "@/server/services/ledger.service";
import { assertUnitFree } from "@/server/services/overlap.service";

const FINAL_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "SETTLED",
  "EXPIRED",
  "CANCELLED",
  "FAILED",
  "REFUND_DUE",
  "REFUNDED",
];

function getMidtransUrls() {
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  return {
    snapBase: isProd
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions",
    coreBase: isProd ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2",
  };
}

export async function createSnapTransaction(params: {
  orderId: string;
  grossAmount: number;
  itemDetails: Array<{ id: string; name: string; price: number; quantity: number }>;
  customer: { name: string; email: string; phone?: string | null };
  finishUrl: string;
  expiryMinutes?: number;
}): Promise<{ snapToken: string; redirectUrl: string; isPlaceholder: boolean }> {
  const env = getEnv();
  const isPlaceholderKey = env.MIDTRANS_SERVER_KEY.includes("placeholder");

  if (isPlaceholderKey && !env.MIDTRANS_IS_PRODUCTION) {
    // Mode sandbox offline lokal tanpa kredensial Midtrans nyata
    return {
      snapToken: `demo-snap-${params.orderId}`,
      redirectUrl: params.finishUrl,
      isPlaceholder: true,
    };
  }

  const { snapBase } = getMidtransUrls();
  const authHeader = Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString("base64");

  const res = await fetch(snapBase, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: params.orderId,
        gross_amount: params.grossAmount,
      },
      item_details: params.itemDetails.map((item) => ({
        id: item.id.slice(0, 50),
        name: item.name.slice(0, 50),
        price: item.price,
        quantity: item.quantity,
      })),
      customer_details: {
        first_name: params.customer.name.slice(0, 50),
        email: params.customer.email,
        ...(params.customer.phone ? { phone: params.customer.phone } : {}),
      },
      expiry: {
        unit: "minute",
        duration: params.expiryMinutes ?? 15,
      },
      callbacks: {
        finish: params.finishUrl,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(
      JSON.stringify({
        level: "error",
        event: "midtrans_snap_failed",
        status: res.status,
        orderId: params.orderId,
        body: body.slice(0, 300),
      }),
    );
    throw new DomainError(
      "PAYMENT_GATEWAY_ERROR",
      "Gagal membuat transaksi Midtrans Snap. Silakan coba lagi.",
    );
  }

  const json = (await res.json()) as { token?: string; redirect_url?: string };
  if (!json.token || !json.redirect_url) {
    throw new DomainError("PAYMENT_GATEWAY_ERROR", "Respons Midtrans Snap tidak lengkap.");
  }

  return {
    snapToken: json.token,
    redirectUrl: json.redirect_url,
    isPlaceholder: false,
  };
}

export async function fetchMidtransStatus(orderId: string): Promise<{
  normalizedStatus: PaymentStatus;
  rawPayload: Record<string, unknown>;
  midtransTransactionId?: string;
  midtransStatus?: string;
}> {
  const env = getEnv();
  if (env.MIDTRANS_SERVER_KEY.includes("placeholder")) {
    throw new DomainError(
      "PAYMENT_GATEWAY_ERROR",
      "MIDTRANS_SERVER_KEY masih placeholder. Gunakan tombol Simulasi Bayar Sukses untuk demo lokal.",
    );
  }

  const { coreBase } = getMidtransUrls();
  const authHeader = Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString("base64");
  const res = await fetch(`${coreBase}/${encodeURIComponent(orderId)}/status`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new DomainError("PAYMENT_GATEWAY_ERROR", "Gagal mengecek status pembayaran ke Midtrans.");
  }

  const raw = (await res.json()) as Record<string, unknown>;
  const txStatus = typeof raw.transaction_status === "string" ? raw.transaction_status : "pending";
  const fraudStatus = typeof raw.fraud_status === "string" ? raw.fraud_status : null;

  return {
    normalizedStatus: mapMidtransStatus(txStatus, fraudStatus),
    rawPayload: raw,
    midtransTransactionId: typeof raw.transaction_id === "string" ? raw.transaction_id : undefined,
    midtransStatus: txStatus,
  };
}

/**
 * Handler hasil pembayaran bersama & idempoten (PRD §5.9.4–5.9.5).
 * Dipanggil oleh: (1) Webhook SHA-512, (2) syncPaymentStatus, (3) simulatePaymentSuccess.
 */
export async function applyPaymentResult(params: {
  orderId: string;
  normalizedStatus: PaymentStatus;
  rawPayload?: Record<string, unknown>;
  midtransTransactionId?: string;
  midtransStatus?: string;
  isSimulated?: boolean;
  now?: Date;
}): Promise<{
  idempotent: boolean;
  paymentStatus: PaymentStatus;
  entityStatus: string;
}> {
  const now = params.now ?? new Date();

  return prisma.$transaction(
    async (tx) => {
      // Lock baris Payment terlebih dahulu (urutan lock global §5.4)
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Payment" WHERE "orderId" = ${params.orderId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new DomainError("NOT_FOUND", `Payment dengan orderId ${params.orderId} tidak ditemukan.`);
      }

      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: locked[0].id },
        include: {
          booking: true,
          packagePurchase: { include: { prepaidPackage: true } },
          registration: { include: { tournament: true } },
        },
      });

      // Idempotensi: jika sudah final dan bukan SETTLED -> REFUNDED, langsung return
      if (
        FINAL_PAYMENT_STATUSES.includes(payment.status) &&
        !(payment.status === "SETTLED" && params.normalizedStatus === "REFUNDED")
      ) {
        const entityStatus =
          payment.booking?.status ??
          payment.packagePurchase?.status ??
          payment.registration?.status ??
          payment.status;
        return { idempotent: true, paymentStatus: payment.status, entityStatus };
      }

      if (params.normalizedStatus === "PENDING") {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            midtransTransactionId: params.midtransTransactionId ?? payment.midtransTransactionId,
            midtransStatus: params.midtransStatus ?? payment.midtransStatus,
            rawNotification: (params.rawPayload ?? payment.rawNotification) as Prisma.InputJsonValue,
          },
        });
        const entityStatus =
          payment.booking?.status ??
          payment.packagePurchase?.status ??
          payment.registration?.status ??
          "PENDING";
        return { idempotent: false, paymentStatus: "PENDING", entityStatus };
      }

      assertPaymentTransition(payment.status, params.normalizedStatus);

      let finalPaymentStatus: PaymentStatus = params.normalizedStatus;
      let entityStatus: string = params.normalizedStatus;

      // ── 1) BOOKING ──
      if (payment.purpose === "BOOKING" && payment.booking) {
        const booking = payment.booking;
        if (params.normalizedStatus === "SETTLED") {
          if (booking.status === "PENDING_PAYMENT") {
            try {
              await assertUnitFree(tx, booking.unitId, booking.startAt, booking.endAt, {
                excludeBookingId: booking.id,
                now,
              });
              await transitionBookingStatus(tx, booking.id, "PENDING_PAYMENT", "CONFIRMED", {
                paidAmount: { increment: payment.amount },
                expiresAt: null,
              });
              entityStatus = "CONFIRMED";
            } catch {
              // Slot sudah terisi setelah hold habis -> REFUND_DUE (EC-BKG-02)
              await transitionBookingStatus(tx, booking.id, "PENDING_PAYMENT", "EXPIRED");
              finalPaymentStatus = "REFUND_DUE";
              entityStatus = "EXPIRED";
            }
          } else {
            // Sudah EXPIRED / CANCELLED sebelum settlement datang -> REFUND_DUE
            finalPaymentStatus = "REFUND_DUE";
            entityStatus = booking.status;
          }
        } else if (
          params.normalizedStatus === "EXPIRED" ||
          params.normalizedStatus === "FAILED"
        ) {
          if (booking.status === "PENDING_PAYMENT") {
            await transitionBookingStatus(tx, booking.id, "PENDING_PAYMENT", "EXPIRED");
          }
          entityStatus = "EXPIRED";
        } else if (params.normalizedStatus === "CANCELLED") {
          if (booking.status === "PENDING_PAYMENT") {
            await transitionBookingStatus(tx, booking.id, "PENDING_PAYMENT", "CANCELLED", {
              cancelledAt: now,
            });
          }
          entityStatus = "CANCELLED";
        }
      }

      // ── 2) PACKAGE PURCHASE ──
      if (payment.purpose === "PACKAGE_PURCHASE" && payment.packagePurchase) {
        const purchase = payment.packagePurchase;
        if (params.normalizedStatus === "SETTLED") {
          await tx.packagePurchase.update({
            where: { id: purchase.id },
            data: { status: "PAID", paidAt: now },
          });
          await mutateTimeLedger(tx, {
            userId: purchase.userId,
            type: "PURCHASE",
            minutes: purchase.minutesSnapshot,
            packagePurchaseId: purchase.id,
            note: `Pembelian ${purchase.prepaidPackage.name}`,
          });
          entityStatus = "PAID";
        } else if (
          params.normalizedStatus === "EXPIRED" ||
          params.normalizedStatus === "FAILED"
        ) {
          await tx.packagePurchase.update({
            where: { id: purchase.id },
            data: { status: "EXPIRED" },
          });
          entityStatus = "EXPIRED";
        } else if (params.normalizedStatus === "CANCELLED") {
          await tx.packagePurchase.update({
            where: { id: purchase.id },
            data: { status: "CANCELLED" },
          });
          entityStatus = "CANCELLED";
        }
      }

      // ── 3) TOURNAMENT FEE ──
      if (payment.purpose === "TOURNAMENT_FEE" && payment.registration) {
        const reg = payment.registration;
        if (params.normalizedStatus === "SETTLED") {
          await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${reg.tournamentId} FOR UPDATE`;
          const activeCount = await tx.tournamentRegistration.count({
            where: {
              tournamentId: reg.tournamentId,
              id: { not: reg.id },
              OR: [
                { status: "CONFIRMED" },
                { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
              ],
            },
          });
          if (
            reg.tournament.status === "OPEN_REGISTRATION" &&
            reg.status === "PENDING_PAYMENT" &&
            activeCount < reg.tournament.capacity
          ) {
            await tx.tournamentRegistration.update({
              where: { id: reg.id },
              data: { status: "CONFIRMED", expiresAt: null },
            });
            entityStatus = "CONFIRMED";
          } else {
            if (reg.status === "PENDING_PAYMENT") {
              await tx.tournamentRegistration.update({
                where: { id: reg.id },
                data: { status: "EXPIRED" },
              });
            }
            finalPaymentStatus = "REFUND_DUE";
            entityStatus = "EXPIRED";
          }
        } else if (
          params.normalizedStatus === "EXPIRED" ||
          params.normalizedStatus === "FAILED"
        ) {
          if (reg.status === "PENDING_PAYMENT") {
            await tx.tournamentRegistration.update({
              where: { id: reg.id },
              data: { status: "EXPIRED" },
            });
          }
          entityStatus = "EXPIRED";
        } else if (params.normalizedStatus === "CANCELLED") {
          if (reg.status === "PENDING_PAYMENT") {
            await tx.tournamentRegistration.update({
              where: { id: reg.id },
              data: { status: "CANCELLED", cancelledAt: now },
            });
          }
          entityStatus = "CANCELLED";
        }
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: finalPaymentStatus,
          settledAt:
            finalPaymentStatus === "SETTLED" || finalPaymentStatus === "REFUND_DUE"
              ? now
              : payment.settledAt,
          midtransTransactionId: params.midtransTransactionId ?? payment.midtransTransactionId,
          midtransStatus: params.midtransStatus ?? payment.midtransStatus,
          rawNotification: (params.rawPayload ?? payment.rawNotification) as Prisma.InputJsonValue,
          isSimulated: params.isSimulated ? true : payment.isSimulated,
        },
      });

      return { idempotent: false, paymentStatus: finalPaymentStatus, entityStatus };
    },
    { timeout: 10_000, maxWait: 5_000 },
  );
}

export async function verifyWebhookOrderAndAmount(
  orderId: string,
  grossAmount: string,
): Promise<{ status: "OK" } | { status: "NOT_FOUND" } | { status: "AMOUNT_MISMATCH" }> {
  const existing = await prisma.payment.findUnique({
    where: { orderId },
    select: { id: true, amount: true },
  });

  if (!existing) return { status: "NOT_FOUND" };

  if (Math.round(Number(grossAmount)) !== existing.amount) {
    await prisma.auditLog.create({
      data: {
        action: "MIDTRANS_AMOUNT_MISMATCH",
        entityType: "Payment",
        entityId: existing.id,
        before: { expected: existing.amount },
        after: { received: grossAmount, orderId },
      },
    });
    return { status: "AMOUNT_MISMATCH" };
  }

  return { status: "OK" };
}
