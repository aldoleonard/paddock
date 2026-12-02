import { prisma } from "@/lib/prisma";

let lastCleanupAt = 0;

export async function expireStaleHolds(now = new Date()): Promise<{
  bookings: number;
  registrations: number;
  purchases: number;
}> {
  return prisma.$transaction(async (tx) => {
    const staleBookings = await tx.booking.findMany({
      where: { status: "PENDING_PAYMENT", expiresAt: { lte: now } },
      select: { id: true },
    });
    const staleBookingIds = staleBookings.map((b) => b.id);
    if (staleBookingIds.length > 0) {
      await tx.booking.updateMany({
        where: { id: { in: staleBookingIds }, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      await tx.payment.updateMany({
        where: { bookingId: { in: staleBookingIds }, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
    }

    const staleRegs = await tx.tournamentRegistration.findMany({
      where: { status: "PENDING_PAYMENT", expiresAt: { lte: now } },
      select: { id: true },
    });
    const staleRegIds = staleRegs.map((r) => r.id);
    if (staleRegIds.length > 0) {
      await tx.tournamentRegistration.updateMany({
        where: { id: { in: staleRegIds }, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      await tx.payment.updateMany({
        where: { registrationId: { in: staleRegIds }, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
    }

    const stalePurchases = await tx.packagePurchase.findMany({
      where: { status: "PENDING_PAYMENT", expiresAt: { lte: now } },
      select: { id: true },
    });
    const stalePurchaseIds = stalePurchases.map((p) => p.id);
    if (stalePurchaseIds.length > 0) {
      await tx.packagePurchase.updateMany({
        where: { id: { in: stalePurchaseIds }, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      await tx.payment.updateMany({
        where: { packagePurchaseId: { in: stalePurchaseIds }, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
    }

    return {
      bookings: staleBookingIds.length,
      registrations: staleRegIds.length,
      purchases: stalePurchaseIds.length,
    };
  });
}

export async function maybeExpireStaleHolds(): Promise<void> {
  const nowMs = Date.now();
  if (nowMs - lastCleanupAt < 60_000) return;
  lastCleanupAt = nowMs;
  try {
    await expireStaleHolds(new Date(nowMs));
  } catch {
    // Non-fatal: query-time filter tetap menjamin kebenaran
  }
}
