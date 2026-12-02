import type { LedgerType, Prisma } from "@prisma/client";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function getUserBalance(userId: string): Promise<number> {
  const agg = await prisma.timeLedger.aggregate({
    where: { userId },
    _sum: { minutes: true },
  });
  return agg._sum.minutes ?? 0;
}

export async function getUserLedger(userId: string, page = 1, pageSize = 20) {
  const safePage = Math.max(1, page);
  const [balance, entries, total] = await Promise.all([
    getUserBalance(userId),
    prisma.timeLedger.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        booking: { select: { code: true } },
        packagePurchase: { select: { prepaidPackage: { select: { name: true } } } },
        registration: { select: { tournament: { select: { title: true } } } },
      },
    }),
    prisma.timeLedger.count({ where: { userId } }),
  ]);

  return { balance, entries, total, page: safePage, pageSize };
}

/**
 * Append-only TimeLedger mutator (PRD §5.12 & AGENT_RULES §3.5).
 * WAJIB dipanggil di dalam prisma.$transaction().
 */
export async function mutateTimeLedger(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    type: LedgerType;
    minutes: number; // positif untuk PURCHASE/REFUND, negatif untuk USAGE
    bookingId?: string;
    packagePurchaseId?: string;
    registrationId?: string;
    note?: string;
    createdById?: string;
  },
): Promise<{ balanceAfter: number }> {
  // Lock baris User untuk serialisasi saldo user ini
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${params.userId} FOR UPDATE`;

  const agg = await tx.timeLedger.aggregate({
    where: { userId: params.userId },
    _sum: { minutes: true },
  });
  const currentBalance = agg._sum.minutes ?? 0;
  const nextBalance = currentBalance + params.minutes;

  if (params.type === "USAGE" && nextBalance < 0) {
    throw new DomainError(
      "INSUFFICIENT_BALANCE",
      `Saldo paket jam tidak cukup (tersedia ${currentBalance} menit, dibutuhkan ${Math.abs(params.minutes)} menit).`,
      { balance: currentBalance, required: Math.abs(params.minutes) },
    );
  }

  await tx.timeLedger.create({
    data: {
      userId: params.userId,
      type: params.type,
      minutes: params.minutes,
      balanceAfter: nextBalance,
      bookingId: params.bookingId,
      packagePurchaseId: params.packagePurchaseId,
      registrationId: params.registrationId,
      note: params.note,
      createdById: params.createdById,
    },
  });

  return { balanceAfter: nextBalance };
}
