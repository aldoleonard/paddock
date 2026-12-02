import type { Prisma } from "@prisma/client";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, ceilToSlot, formatWibTime, operatingWindow } from "@/lib/time";

interface LockedUnitRow {
  id: string;
  status: string;
  isActive: boolean;
}

interface BookingConflictRow {
  id: string;
  code: string;
  startAt: Date;
  endAt: Date;
  status: string;
}

interface TournamentConflictRow {
  id: string;
  title: string;
  startAt: Date;
  endAt: Date;
}

/**
 * Atomic Interval Overlap Detection (PRD §5.5 & AGENT_RULES §3.1).
 * WAJIB dipanggil di dalam prisma.$transaction().
 */
export async function assertUnitFree(
  tx: Prisma.TransactionClient,
  unitId: string,
  newStart: Date,
  newEnd: Date,
  opts?: {
    excludeBookingId?: string;
    excludeTournamentId?: string;
    now?: Date;
  },
): Promise<void> {
  if (newEnd <= newStart) {
    throw new DomainError("VALIDATION_ERROR", "Waktu selesai harus setelah waktu mulai.");
  }

  const now = opts?.now ?? new Date();

  // 1) Row-level lock pada ConsoleUnit (serialisasi seluruh penulis unit ini)
  const units = await tx.$queryRaw<LockedUnitRow[]>`
    SELECT id, status::text AS status, "isActive"
    FROM "ConsoleUnit"
    WHERE id = ${unitId}
    FOR UPDATE
  `;
  const unit = units[0];
  if (!unit || !unit.isActive || unit.status === "MAINTENANCE") {
    throw new DomainError("UNIT_UNAVAILABLE", "Unit konsol sedang maintenance atau tidak aktif.");
  }

  // 2) Lazy-expire hold kedaluwarsa milik unit ini agar exclusion constraint DB selalu valid
  const expiredUnitBookings = await tx.booking.findMany({
    where: { unitId, status: "PENDING_PAYMENT", expiresAt: { lte: now } },
    select: { id: true },
  });
  if (expiredUnitBookings.length > 0) {
    const expiredIds = expiredUnitBookings.map((b) => b.id);
    await tx.booking.updateMany({
      where: { id: { in: expiredIds }, status: "PENDING_PAYMENT" },
      data: { status: "EXPIRED" },
    });
    await tx.payment.updateMany({
      where: { bookingId: { in: expiredIds }, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
  }

  // 3) Cek bentrok terhadap booking aktif (GREATEST(endAt, now) untuk sesi ACTIVE overtime)
  const excludeBookingId = opts?.excludeBookingId ?? null;
  const bookingConflicts = await tx.$queryRaw<BookingConflictRow[]>`
    SELECT id, code, "startAt", "endAt", status::text AS status
    FROM "Booking"
    WHERE "unitId" = ${unitId}
      AND (${excludeBookingId}::text IS NULL OR id <> ${excludeBookingId})
      AND status IN ('PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE')
      AND NOT (status = 'PENDING_PAYMENT' AND "expiresAt" <= ${now})
      AND "startAt" < ${newEnd}
      AND (CASE WHEN status = 'ACTIVE' THEN GREATEST("endAt", ${now}) ELSE "endAt" END) > ${newStart}
    LIMIT 5
  `;

  if (bookingConflicts.length > 0) {
    throw new DomainError("SLOT_CONFLICT", "Slot waktu bertabrakan dengan jadwal booking lain.", {
      conflicts: bookingConflicts.map((c) => ({
        kind: "BOOKING",
        startAt: c.startAt.toISOString(),
        endAt: c.endAt.toISOString(),
      })),
    });
  }

  // 4) Cek bentrok terhadap blok unit turnamen aktif
  const excludeTournamentId = opts?.excludeTournamentId ?? null;
  const tournamentConflicts = await tx.$queryRaw<TournamentConflictRow[]>`
    SELECT b.id, t.title, b."startAt", b."endAt"
    FROM "TournamentUnitBlock" b
    JOIN "Tournament" t ON t.id = b."tournamentId"
    WHERE b."unitId" = ${unitId}
      AND (${excludeTournamentId}::text IS NULL OR b."tournamentId" <> ${excludeTournamentId})
      AND t.status IN ('OPEN_REGISTRATION', 'ONGOING')
      AND b."startAt" < ${newEnd}
      AND b."endAt" > ${newStart}
    LIMIT 5
  `;

  if (tournamentConflicts.length > 0) {
    throw new DomainError(
      "SLOT_CONFLICT",
      `Unit dipakai untuk turnamen "${tournamentConflicts[0].title}" pada jam tersebut.`,
      {
        conflicts: tournamentConflicts.map((c) => ({
          kind: "TOURNAMENT",
          title: c.title,
          startAt: c.startAt.toISOString(),
          endAt: c.endAt.toISOString(),
        })),
      },
    );
  }
}

export interface SlotItemDto {
  time: string;
  startAt: string;
  state: "AVAILABLE" | "BOOKED" | "TOURNAMENT" | "PAST";
  label?: string;
  maxMinutes: number;
  blockedReason?: string;
}

export async function getSlotAvailability(
  unitCode: string,
  dateStr: string,
  now = new Date(),
): Promise<{
  unit: {
    id: string;
    code: string;
    name: string;
    zoneId: string;
    zoneName: string;
    roomCategory: "REGULAR" | "VIP";
    consoleType: "PS4" | "PS5";
    maxExtraControllers: number;
    status: "ACTIVE" | "MAINTENANCE";
  };
  slots: SlotItemDto[];
}> {
  const [setting, unit] = await Promise.all([
    prisma.setting.findUnique({ where: { id: 1 } }),
    prisma.consoleUnit.findUnique({
      where: { code: unitCode },
      include: { zone: { select: { id: true, name: true, roomCategory: true } } },
    }),
  ]);

  if (!unit || !unit.isActive) {
    throw new DomainError("NOT_FOUND", "Unit konsol tidak ditemukan.");
  }

  const openTime = setting?.openTime ?? "10:00";
  const closeTime = setting?.closeTime ?? "24:00";
  const granularity = setting?.slotGranularityMinutes ?? 30;
  const { openAt, closeAt } = operatingWindow(dateStr, openTime, closeTime);
  const extendedEnd = addMinutes(closeAt, 6 * 60);

  const [bookings, blocks] = await Promise.all([
    prisma.booking.findMany({
      where: {
        unitId: unit.id,
        startAt: { lt: extendedEnd },
        endAt: { gt: openAt },
        OR: [
          { status: { in: ["CONFIRMED", "ACTIVE"] } },
          { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
        ],
      },
      select: { status: true, startAt: true, endAt: true },
    }),
    prisma.tournamentUnitBlock.findMany({
      where: {
        unitId: unit.id,
        startAt: { lt: extendedEnd },
        endAt: { gt: openAt },
        tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
      },
      select: { startAt: true, endAt: true, tournament: { select: { title: true } } },
    }),
  ]);

  const earliestSelectable = ceilToSlot(now, granularity);
  const slots: SlotItemDto[] = [];

  for (let cursor = openAt; cursor < closeAt; cursor = addMinutes(cursor, granularity)) {
    const slotEnd = addMinutes(cursor, granularity);
    const time = formatWibTime(cursor);

    const hitTournament = blocks.find((bl) => cursor < bl.endAt && slotEnd > bl.startAt);
    const hitBooking = bookings.find((b) => {
      const effEnd = b.status === "ACTIVE" && now > b.endAt ? now : b.endAt;
      return cursor < effEnd && slotEnd > b.startAt;
    });

    if (hitTournament) {
      slots.push({
        time,
        startAt: cursor.toISOString(),
        state: "TOURNAMENT",
        label: hitTournament.tournament.title,
        maxMinutes: 0,
      });
      continue;
    }

    if (hitBooking) {
      slots.push({
        time,
        startAt: cursor.toISOString(),
        state: "BOOKED",
        maxMinutes: 0,
      });
      continue;
    }

    if (cursor < earliestSelectable) {
      slots.push({
        time,
        startAt: cursor.toISOString(),
        state: "PAST",
        maxMinutes: 0,
      });
      continue;
    }

    // Hitung durasi maksimal aman hingga konflik berikutnya atau jam tutup
    let limitMs = closeAt.getTime();
    let blockedReason: string | undefined;

    for (const b of bookings) {
      if (b.startAt >= cursor && b.startAt.getTime() < limitMs) {
        limitMs = b.startAt.getTime();
        blockedReason = `unit dibooking pukul ${formatWibTime(b.startAt)}`;
      }
    }
    for (const bl of blocks) {
      if (bl.startAt >= cursor && bl.startAt.getTime() < limitMs) {
        limitMs = bl.startAt.getTime();
        blockedReason = `turnamen "${bl.tournament.title}" pukul ${formatWibTime(bl.startAt)}`;
      }
    }

    const maxMinutes = Math.max(0, Math.floor((limitMs - cursor.getTime()) / 60_000));
    slots.push({
      time,
      startAt: cursor.toISOString(),
      state: "AVAILABLE",
      maxMinutes,
      blockedReason,
    });
  }

  return {
    unit: {
      id: unit.id,
      code: unit.code,
      name: unit.name,
      zoneId: unit.zone.id,
      zoneName: unit.zone.name,
      roomCategory: unit.zone.roomCategory,
      consoleType: unit.consoleType,
      maxExtraControllers: unit.maxExtraControllers,
      status: unit.status,
    },
    slots,
  };
}

export async function findAlternativeUnits(params: {
  from: Date;
  to: Date;
  preferZoneId: string;
  excludeUnitId?: string;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const candidates = await prisma.consoleUnit.findMany({
    where: {
      isActive: true,
      status: "ACTIVE",
      ...(params.excludeUnitId ? { id: { not: params.excludeUnitId } } : {}),
    },
    include: {
      zone: {
        select: {
          id: true,
          name: true,
          code: true,
          roomCategory: true,
          rateRules: true,
        },
      },
      bookings: {
        where: {
          startAt: { lt: params.to },
          OR: [
            { status: { in: ["CONFIRMED", "ACTIVE"] } },
            { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
          ],
        },
        select: { status: true, startAt: true, endAt: true },
      },
      tournamentBlocks: {
        where: {
          startAt: { lt: params.to },
          endAt: { gt: params.from },
          tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
        },
        select: { id: true },
      },
    },
    orderBy: [{ code: "asc" }],
  });

  const free = candidates.filter((u) => {
    if (u.tournamentBlocks.length > 0) return false;
    return !u.bookings.some((b) => {
      const effEnd = b.status === "ACTIVE" && now > b.endAt ? now : b.endAt;
      return b.startAt < params.to && effEnd > params.from;
    });
  });

  return free.sort((a, b) => {
    const aSame = a.zoneId === params.preferZoneId ? 0 : 1;
    const bSame = b.zoneId === params.preferZoneId ? 0 : 1;
    if (aSame !== bSame) return aSame - bSame;
    return a.code.localeCompare(b.code);
  });
}
