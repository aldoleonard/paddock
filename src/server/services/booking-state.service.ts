import type { BookingStatus, Prisma } from "@prisma/client";
import { DomainError } from "@/lib/errors";
import { assertBookingTransition } from "@/server/domain/state-machine";

/**
 * Satu-satunya pintu mutasi Booking.status (AGENT_RULES.md §3.3).
 * Memvalidasi peta transisi & menerapkan compare-and-set atomik.
 */
export async function transitionBookingStatus(
  tx: Prisma.TransactionClient,
  bookingId: string,
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
  patch: Omit<Prisma.BookingUpdateManyMutationInput, "status"> = {},
): Promise<void> {
  assertBookingTransition(fromStatus, toStatus);

  const updated = await tx.booking.updateMany({
    where: { id: bookingId, status: fromStatus },
    data: { ...patch, status: toStatus },
  });

  if (updated.count !== 1) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Status booking berubah sebelum transaksi selesai (${fromStatus} -> ${toStatus}).`,
      { bookingId, fromStatus, toStatus },
    );
  }
}
