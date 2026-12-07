import type { PaymentStatus, Prisma } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { mapMidtransStatus } from "@/server/domain/midtrans-signature";
import { assertPaymentTransition } from "@/server/domain/state-machine";
import { transitionBookingStatus } from "@/server/services/booking-state.service";
import { getLoyaltySummary } from "@/lib/loyalty";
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

export type CorePaymentChannel = "QRIS" | "BCA_VA" | "BNI_VA" | "BRI_VA";

export interface CoreChargeInstruction {
  channel: CorePaymentChannel;
  channelLabel: string;
  qrImageUrl: string | null;
  vaNumber: string | null;
  bankName: string | null;
  isPlaceholder: boolean;
}

const CHANNEL_META: Record<
  CorePaymentChannel,
  { label: string; bank: "bca" | "bni" | "bri" | null }
> = {
  QRIS: { label: "QRIS", bank: null },
  BCA_VA: { label: "BCA Virtual Account", bank: "bca" },
  BNI_VA: { label: "BNI Virtual Account", bank: "bni" },
  BRI_VA: { label: "BRI Virtual Account", bank: "bri" },
};

export function extractCoreInstruction(raw: unknown): CoreChargeInstruction | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const nested = (obj.coreInstruction ?? obj) as Record<string, unknown>;
  if (
    nested.channel === "QRIS" ||
    nested.channel === "BCA_VA" ||
    nested.channel === "BNI_VA" ||
    nested.channel === "BRI_VA"
  ) {
    return {
      channel: nested.channel,
      channelLabel:
        typeof nested.channelLabel === "string"
          ? nested.channelLabel
          : CHANNEL_META[nested.channel].label,
      qrImageUrl: typeof nested.qrImageUrl === "string" ? nested.qrImageUrl : null,
      vaNumber: typeof nested.vaNumber === "string" ? nested.vaNumber : null,
      bankName: typeof nested.bankName === "string" ? nested.bankName : null,
      isPlaceholder: Boolean(nested.isPlaceholder),
    };
  }

  // Fallback: rekonstruksi dari raw payload /v2/{order_id}/status Midtrans
  if (obj.payment_type === "bank_transfer" && Array.isArray(obj.va_numbers)) {
    const first = obj.va_numbers[0] as { bank?: string; va_number?: string } | undefined;
    const bank = first?.bank?.toLowerCase();
    const channel: CorePaymentChannel | null =
      bank === "bca" ? "BCA_VA" : bank === "bni" ? "BNI_VA" : bank === "bri" ? "BRI_VA" : null;
    if (channel && first?.va_number) {
      return {
        channel,
        channelLabel: CHANNEL_META[channel].label,
        qrImageUrl: null,
        vaNumber: first.va_number,
        bankName: bank?.toUpperCase() ?? null,
        isPlaceholder: false,
      };
    }
  }

  if (obj.payment_type === "qris") {
    const actions = Array.isArray(obj.actions)
      ? (obj.actions as Array<{ name?: string; url?: string }>)
      : [];
    const qrAction = actions.find(
      (a) => a.name === "generate-qr-code-v2" || a.name === "generate-qr-code",
    );
    return {
      channel: "QRIS",
      channelLabel: CHANNEL_META.QRIS.label,
      qrImageUrl: qrAction?.url ?? null,
      vaNumber: null,
      bankName: null,
      isPlaceholder: false,
    };
  }

  return null;
}

export async function createCoreApiCharge(params: {
  orderId: string;
  grossAmount: number;
  channel: CorePaymentChannel;
  itemDetails: Array<{ id: string; name: string; price: number; quantity: number }>;
  customer: { name: string; email: string; phone?: string | null };
  expiryMinutes?: number;
}): Promise<{
  transactionId: string | null;
  instruction: CoreChargeInstruction;
}> {
  const env = getEnv();
  const isPlaceholderKey = env.MIDTRANS_SERVER_KEY.includes("placeholder");
  const meta = CHANNEL_META[params.channel];

  if (isPlaceholderKey && !env.MIDTRANS_IS_PRODUCTION) {
    const suffix = params.orderId.replace(/\D/g, "").padEnd(8, "4").slice(0, 8);
    return {
      transactionId: `demo-tx-${params.orderId}`,
      instruction: {
        channel: params.channel,
        channelLabel: meta.label,
        qrImageUrl: null,
        vaNumber: meta.bank ? `8088${suffix}` : null,
        bankName: meta.bank ? meta.bank.toUpperCase() : null,
        isPlaceholder: true,
      },
    };
  }

  const { coreBase } = getMidtransUrls();
  const authHeader = Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString("base64");

  const payload: Record<string, unknown> = {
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
    custom_expiry: {
      expiry_duration: params.expiryMinutes ?? 15,
      unit: "minute",
    },
  };

  if (params.channel === "QRIS") {
    payload.payment_type = "qris";
    payload.qris = { acquirer: "gopay" };
  } else {
    payload.payment_type = "bank_transfer";
    payload.bank_transfer = { bank: meta.bank };
  }

  const res = await fetch(`${coreBase}/charge`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json().catch(() => ({}))) as {
    status_code?: string;
    status_message?: string;
    transaction_id?: string;
    actions?: Array<{ name?: string; url?: string }>;
    va_numbers?: Array<{ bank?: string; va_number?: string }>;
  };

  if (!res.ok || (json.status_code !== "201" && json.status_code !== "200")) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "midtrans_core_charge_failed",
        status: res.status,
        statusCode: json.status_code,
        orderId: params.orderId,
        channel: params.channel,
        message: json.status_message,
      }),
    );
    throw new DomainError(
      "PAYMENT_GATEWAY_ERROR",
      json.status_message
        ? `Midtrans Core API: ${json.status_message}`
        : "Gagal membuat instruksi pembayaran Midtrans. Coba kanal lain atau ulangi.",
    );
  }

  const qrAction = json.actions?.find(
    (a) => a.name === "generate-qr-code-v2" || a.name === "generate-qr-code",
  );
  const vaEntry = json.va_numbers?.[0];

  return {
    transactionId: json.transaction_id ?? null,
    instruction: {
      channel: params.channel,
      channelLabel: meta.label,
      qrImageUrl: qrAction?.url ?? null,
      vaNumber: vaEntry?.va_number ?? null,
      bankName: vaEntry?.bank ? vaEntry.bank.toUpperCase() : meta.bank ? meta.bank.toUpperCase() : null,
      isPlaceholder: false,
    },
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
        // Pertahankan coreInstruction agar QRIS / nomor VA tidak hilang setelah Cek Status
        const existingInstruction = extractCoreInstruction(payment.rawNotification);
        const mergedRaw = {
          ...(payment.rawNotification && typeof payment.rawNotification === "object"
            ? (payment.rawNotification as Record<string, unknown>)
            : {}),
          ...(params.rawPayload ?? {}),
          ...(existingInstruction ? { coreInstruction: existingInstruction } : {}),
        };
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            midtransTransactionId: params.midtransTransactionId ?? payment.midtransTransactionId,
            midtransStatus: params.midtransStatus ?? payment.midtransStatus,
            rawNotification: mergedRaw as Prisma.InputJsonValue,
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
          // Perk Tier PRO (+15 mnt) & LEGEND (+30 mnt) saat top-up paket jam
          const completedCount = await tx.booking.count({
            where: { userId: purchase.userId, status: "COMPLETED" },
          });
          const loyalty = getLoyaltySummary(completedCount);
          if (loyalty.topUpBonusMinutes > 0) {
            await mutateTimeLedger(tx, {
              userId: purchase.userId,
              type: "PURCHASE",
              minutes: loyalty.topUpBonusMinutes,
              packagePurchaseId: purchase.id,
              note: `Bonus Top-Up Tier ${loyalty.tier} (+${loyalty.topUpBonusMinutes} menit)`,
            });
          }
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
