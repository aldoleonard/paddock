import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface ShiftSummary {
  openingCash: number;
  cashSales: number;
  qrisTotal: number;
  midtransTotal: number;
  nonCashTotal: number;
  expectedCash: number;
  transactionCount: number;
}

export async function getActiveShift(db: DbClient = prisma) {
  return db.cashierShift.findFirst({
    where: { status: "OPEN" },
    include: {
      operator: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function requireOpenShift(db: DbClient = prisma) {
  const shift = await getActiveShift(db);
  if (!shift) {
    throw new DomainError(
      "SHIFT_NOT_OPEN",
      "Shift kasir belum dibuka. Buka shift terlebih dahulu di menu Shift Kasir.",
    );
  }
  return shift;
}

export async function computeShiftSummary(
  db: DbClient,
  shiftId: string,
  openingCash: number,
): Promise<ShiftSummary> {
  const payments = await db.payment.findMany({
    where: { shiftId, status: "SETTLED" },
    select: { method: true, amount: true },
  });

  let cashSales = 0;
  let qrisTotal = 0;
  let midtransTotal = 0;

  for (const p of payments) {
    if (p.method === "CASH") cashSales += p.amount;
    else if (p.method === "QRIS_SIM") qrisTotal += p.amount;
    else if (p.method === "MIDTRANS") midtransTotal += p.amount;
  }

  const nonCashTotal = qrisTotal + midtransTotal;
  const expectedCash = openingCash + cashSales;

  return {
    openingCash,
    cashSales,
    qrisTotal,
    midtransTotal,
    nonCashTotal,
    expectedCash,
    transactionCount: payments.length,
  };
}

export async function openShift(actor: Actor, openingCash: number) {
  if (!Number.isInteger(openingCash) || openingCash < 0) {
    throw new DomainError("VALIDATION_ERROR", "Modal awal kas harus berupa angka >= 0.");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.cashierShift.findFirst({ where: { status: "OPEN" } });
    if (existing) {
      throw new DomainError(
        "SHIFT_ALREADY_OPEN",
        "Masih ada shift kasir yang terbuka. Tutup shift aktif terlebih dahulu.",
      );
    }

    const shift = await tx.cashierShift.create({
      data: {
        operatorId: actor.id,
        status: "OPEN",
        openingCash,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SHIFT_OPENED",
        entityType: "CashierShift",
        entityId: shift.id,
        after: { openingCash },
      },
    });

    return shift;
  });
}

export async function closeShift(
  actor: Actor,
  params: { shiftId: string; actualCash: number; closingNote?: string },
) {
  if (!Number.isInteger(params.actualCash) || params.actualCash < 0) {
    throw new DomainError("VALIDATION_ERROR", "Kas fisik aktual harus berupa angka >= 0.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CashierShift" WHERE id = ${params.shiftId} FOR UPDATE`;

    const shift = await tx.cashierShift.findUnique({ where: { id: params.shiftId } });
    if (!shift) {
      throw new DomainError("NOT_FOUND", "Shift kasir tidak ditemukan.");
    }
    if (shift.status === "CLOSED") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Shift ini sudah ditutup dan bersifat final (tidak dapat diubah).",
      );
    }

    const summary = await computeShiftSummary(tx, shift.id, shift.openingCash);
    const variance = params.actualCash - summary.expectedCash;

    const closed = await tx.cashierShift.update({
      where: { id: shift.id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        closedById: actor.id,
        expectedCash: summary.expectedCash,
        actualCash: params.actualCash,
        variance,
        qrisTotal: summary.qrisTotal,
        midtransTotal: summary.midtransTotal,
        nonCashTotal: summary.nonCashTotal,
        closingNote: params.closingNote?.trim() || null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SHIFT_CLOSED",
        entityType: "CashierShift",
        entityId: shift.id,
        after: {
          openingCash: shift.openingCash,
          expectedCash: summary.expectedCash,
          actualCash: params.actualCash,
          variance,
          nonCashTotal: summary.nonCashTotal,
        },
      },
    });

    return { shift: closed, summary };
  });
}

export async function getShiftDashboardData() {
  const [activeShift, recentShifts] = await Promise.all([
    getActiveShift(prisma),
    prisma.cashierShift.findMany({
      where: { status: "CLOSED" },
      orderBy: { closedAt: "desc" },
      take: 15,
      include: {
        operator: { select: { name: true } },
      },
    }),
  ]);

  const activeSummary = activeShift
    ? await computeShiftSummary(prisma, activeShift.id, activeShift.openingCash)
    : null;

  return {
    activeShift,
    activeSummary,
    recentShifts,
  };
}
