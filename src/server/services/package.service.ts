import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { getLoyaltySummary } from "@/lib/loyalty";
import { prisma } from "@/lib/prisma";
import { addMinutes } from "@/lib/time";
import { getUserLedger } from "@/server/services/ledger.service";
import {
  type CorePaymentChannel,
  createCoreApiCharge,
  extractCoreInstruction,
} from "@/server/services/midtrans.service";

export async function listPrepaidCatalogAndLedger(userId: string, page = 1) {
  const [packages, ledger, pendingPurchases, completedCount] = await Promise.all([
    prisma.prepaidPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { minutes: "asc" }],
    }),
    getUserLedger(userId, page, 50),
    prisma.packagePurchase.findMany({
      where: { userId, status: "PENDING_PAYMENT", expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      include: {
        prepaidPackage: { select: { name: true } },
        payment: {
          select: {
            id: true,
            orderId: true,
            amount: true,
            rawNotification: true,
            expiresAt: true,
          },
        },
      },
    }),
    prisma.booking.count({ where: { userId, status: "COMPLETED" } }),
  ]);

  return {
    packages,
    ledger,
    pendingPurchases: pendingPurchases.map((p) => ({
      ...p,
      instruction: p.payment ? extractCoreInstruction(p.payment.rawNotification) : null,
    })),
    loyalty: getLoyaltySummary(completedCount),
  };
}

export async function purchasePrepaidPackage(
  actor: Actor,
  prepaidPackageId: string,
  paymentChannel: CorePaymentChannel = "QRIS",
) {
  const now = new Date();
  const [setting, pkg] = await Promise.all([
    prisma.setting.findUnique({ where: { id: 1 }, select: { holdMinutes: true } }),
    prisma.prepaidPackage.findUnique({ where: { id: prepaidPackageId } }),
  ]);

  if (!pkg || !pkg.isActive) {
    throw new DomainError("NOT_FOUND", "Paket deposit jam tidak ditemukan.");
  }

  const holdMinutes = setting?.holdMinutes ?? 15;
  const expiresAt = addMinutes(now, holdMinutes);

  const created = await prisma.$transaction(async (tx) => {
    const purchase = await tx.packagePurchase.create({
      data: {
        userId: actor.id,
        prepaidPackageId: pkg.id,
        minutesSnapshot: pkg.minutes,
        priceSnapshot: pkg.price,
        status: "PENDING_PAYMENT",
        expiresAt,
      },
    });

    const orderId = `PKG-${purchase.id.slice(-8)}-${Date.now().toString(36)}`.slice(0, 50);
    const payment = await tx.payment.create({
      data: {
        orderId,
        purpose: "PACKAGE_PURCHASE",
        method: "MIDTRANS",
        status: "PENDING",
        amount: pkg.price,
        packagePurchaseId: purchase.id,
        expiresAt,
        createdById: actor.id,
      },
    });

    return { purchase, payment };
  });

  try {
    const charged = await createCoreApiCharge({
      orderId: created.payment.orderId,
      grossAmount: pkg.price,
      channel: paymentChannel,
      itemDetails: [{ id: pkg.id, name: pkg.name, price: pkg.price, quantity: 1 }],
      customer: { name: actor.name, email: actor.email },
      expiryMinutes: holdMinutes,
    });

    await prisma.payment.update({
      where: { id: created.payment.id },
      data: {
        midtransTransactionId: charged.transactionId,
        rawNotification: { coreInstruction: charged.instruction } as object,
      },
    });

    return {
      purchaseId: created.purchase.id,
      payment: {
        paymentId: created.payment.id,
        orderId: created.payment.orderId,
        amount: pkg.price,
        instruction: charged.instruction,
        expiresAt: expiresAt.toISOString(),
      },
    };
  } catch (err) {
    await prisma.$transaction(async (tx) => {
      await tx.packagePurchase.update({
        where: { id: created.purchase.id },
        data: { status: "CANCELLED" },
      });
      await tx.payment.update({
        where: { id: created.payment.id },
        data: { status: "FAILED" },
      });
    });
    throw err;
  }
}

export async function getOwnedPayment(actor: Actor, paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: { select: { userId: true } },
      packagePurchase: { select: { userId: true } },
      registration: { select: { userId: true } },
    },
  });

  if (!payment) {
    throw new DomainError("NOT_FOUND", "Transaksi pembayaran tidak ditemukan.");
  }

  const ownerId =
    payment.booking?.userId ??
    payment.packagePurchase?.userId ??
    payment.registration?.userId ??
    payment.createdById;

  if (actor.role !== "ADMIN" && ownerId !== actor.id) {
    throw new DomainError("NOT_FOUND", "Transaksi pembayaran tidak ditemukan.");
  }

  return payment;
}
