import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { formatWibDate, wibDateAt } from "@/lib/time";

const MAX_SHIFTS_PER_DAY = 4;
const EMPTY_SHIFT_REOPEN_COOLDOWN_MS = 5 * 60_000;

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

    // Best practice POS: batasi maksimal 4 shift per hari WIB (Pagi, Siang, Malam + 1 darurat) untuk mencegah spam/duplikasi log
    const now = new Date();
    const todayStr = formatWibDate(now);
    const dayStart = wibDateAt(todayStr, "00:00");
    const dayEnd = wibDateAt(todayStr, "24:00");

    const todayShiftsCount = await tx.cashierShift.count({
      where: { openedAt: { gte: dayStart, lt: dayEnd } },
    });
    if (todayShiftsCount >= MAX_SHIFTS_PER_DAY && actor.role !== "ADMIN") {
      throw new DomainError(
        "RATE_LIMITED",
        `Batas maksimal ${MAX_SHIFTS_PER_DAY} shift kasir per hari telah tercapai. Hubungi Admin jika butuh pergantian darurat.`,
      );
    }

    // Cegah buka-tutup shift kosong berulang oleh operator yang sama dalam 5 menit
    if (actor.role !== "ADMIN") {
      const lastClosed = await tx.cashierShift.findFirst({
        where: { operatorId: actor.id, status: "CLOSED", closedAt: { not: null } },
        orderBy: { closedAt: "desc" },
        select: {
          id: true,
          closedAt: true,
          _count: { select: { payments: { where: { status: "SETTLED" } } } },
        },
      });
      if (
        lastClosed?.closedAt &&
        lastClosed._count.payments === 0 &&
        now.getTime() - lastClosed.closedAt.getTime() < EMPTY_SHIFT_REOPEN_COOLDOWN_MS
      ) {
        const waitMin = Math.max(
          1,
          Math.ceil(
            (EMPTY_SHIFT_REOPEN_COOLDOWN_MS - (now.getTime() - lastClosed.closedAt.getTime())) /
              60_000,
          ),
        );
        throw new DomainError(
          "RATE_LIMITED",
          `Shift kosong baru saja ditutup. Tunggu ${waitMin} menit sebelum membuka shift baru untuk menjaga integritas audit.`,
        );
      }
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

    const [pendingFnbCount, activeSessionCount, summary] = await Promise.all([
      tx.fnbOrder.count({ where: { status: "PENDING_DELIVERY" } }),
      tx.booking.count({ where: { status: "ACTIVE" } }),
      computeShiftSummary(tx, shift.id, shift.openingCash),
    ]);

    if (pendingFnbCount > 0) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Masih ada ${pendingFnbCount} pesanan F&B mandiri belum diantar. Selesaikan atau tolak di Control Board sebelum tutup shift.`,
      );
    }

    const variance = params.actualCash - summary.expectedCash;
    const trimmedNote = params.closingNote?.trim() || "";
    if (variance !== 0 && trimmedNote.length < 5) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Catatan tutup shift wajib diisi (minimal 5 karakter) apabila terdapat selisih kas.",
      );
    }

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
        closingNote: trimmedNote || null,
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
          handoverActiveSessions: activeSessionCount,
        },
      },
    });

    return { shift: closed, summary };
  });
}

export async function getShiftDashboardData() {
  const [activeShift, recentShifts, activeSessionCount, pendingFnbCount] = await Promise.all([
    getActiveShift(prisma),
    prisma.cashierShift.findMany({
      where: { status: "CLOSED" },
      orderBy: { closedAt: "desc" },
      take: 50,
      include: {
        operator: { select: { name: true } },
      },
    }),
    prisma.booking.count({ where: { status: "ACTIVE" } }),
    prisma.fnbOrder.count({ where: { status: "PENDING_DELIVERY" } }),
  ]);

  const activeSummary = activeShift
    ? await computeShiftSummary(prisma, activeShift.id, activeShift.openingCash)
    : null;

  return {
    activeShift,
    activeSummary,
    recentShifts,
    activeSessionCount,
    pendingFnbCount,
  };
}
