import crypto from "node:crypto";
import type { Actor } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { addMinutes, dayTypeOf, formatWibDate, operatingWindow, wibDateAt } from "@/lib/time";
import { calculateBookingQuote } from "@/server/domain/pricing";
import { transitionBookingStatus } from "@/server/services/booking-state.service";
import { getLoyaltySummary } from "@/lib/loyalty";
import { getUserBalance, mutateTimeLedger } from "@/server/services/ledger.service";
import { createCoreApiCharge } from "@/server/services/midtrans.service";
import { assertUnitFree } from "@/server/services/overlap.service";
import type { createBookingSchema, quoteBookingSchema } from "@/server/validators/booking.validator";
import type { z } from "zod";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateBookingCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `PADD-${suffix}`;
}

export async function listBookableUnitsAndPackages() {
  const [units, durationPackages, setting, addonItem] = await Promise.all([
    prisma.consoleUnit.findMany({
      where: { isActive: true, status: "ACTIVE" },
      orderBy: [{ zone: { sortOrder: "asc" } }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        consoleType: true,
        displaySpec: true,
        capacity: true,
        includedControllers: true,
        maxExtraControllers: true,
        games: {
          select: { game: { select: { title: true } } },
        },
        zone: {
          select: {
            id: true,
            code: true,
            name: true,
            roomCategory: true,
            balanceMultiplier: true,
            rateRules: { select: { dayType: true, hourlyRate: true } },
          },
        },
      },
    }),
    prisma.durationPackage.findMany({
      where: { isActive: true },
      orderBy: { durationMinutes: "asc" },
    }),
    prisma.setting.findUnique({ where: { id: 1 } }),
    prisma.menuItem.findFirst({
      where: { isControllerAddon: true, isActive: true },
      select: { id: true, name: true, price: true },
    }),
  ]);

  return {
    units: units.map((u) => ({
      ...u,
      installedGames: u.games.map((g) => g.game.title),
      zone: {
        ...u.zone,
        balanceMultiplier: Number(u.zone.balanceMultiplier),
      },
    })),
    durationPackages,
    setting: {
      openTime: setting?.openTime ?? "10:00",
      closeTime: setting?.closeTime ?? "24:00",
      maxBookingDaysAhead: setting?.maxBookingDaysAhead ?? 7,
      minBookingMinutes: setting?.minBookingMinutes ?? 60,
      slotGranularityMinutes: setting?.slotGranularityMinutes ?? 30,
      dpPercent: setting?.dpPercent ?? 50,
      holdMinutes: setting?.holdMinutes ?? 15,
    },
    controllerAddonPrice: addonItem?.price ?? 5_000,
  };
}

export async function quoteBookingForUnit(
  input: z.infer<typeof quoteBookingSchema>,
  now = new Date(),
) {
  const startAt = new Date(input.startAt);
  if (Number.isNaN(startAt.getTime())) {
    throw new DomainError("VALIDATION_ERROR", "Format waktu mulai tidak valid.");
  }

  const [setting, unit, addonItem] = await Promise.all([
    prisma.setting.findUnique({ where: { id: 1 } }),
    prisma.consoleUnit.findUnique({
      where: { code: input.unitCode },
      include: {
        zone: { include: { rateRules: true } },
      },
    }),
    prisma.menuItem.findFirst({
      where: { isControllerAddon: true, isActive: true },
      select: { id: true, price: true },
    }),
  ]);

  if (!unit || !unit.isActive || unit.status === "MAINTENANCE") {
    throw new DomainError("UNIT_UNAVAILABLE", "Unit konsol sedang maintenance atau tidak tersedia.");
  }

  if (input.extraControllers > unit.maxExtraControllers) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Maksimal ekstra stik untuk unit ${unit.code} adalah ${unit.maxExtraControllers}.`,
    );
  }

  const granularity = setting?.slotGranularityMinutes ?? 30;
  const minBooking = setting?.minBookingMinutes ?? 60;
  const maxDaysAhead = setting?.maxBookingDaysAhead ?? 7;
  const openTime = setting?.openTime ?? "10:00";
  const closeTime = setting?.closeTime ?? "24:00";
  const overnightEndTime = setting?.overnightEndTime ?? "06:00";
  const dpPercent = setting?.dpPercent ?? 50;

  if (startAt < addMinutes(now, -1)) {
    throw new DomainError("VALIDATION_ERROR", "Jam mulai sudah terlewat.");
  }

  const maxDate = addMinutes(now, maxDaysAhead * 24 * 60 + 24 * 60);
  if (startAt > maxDate) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `Booking online maksimal H+${maxDaysAhead} dari hari ini.`,
    );
  }

  let pkg: {
    id: string;
    name: string;
    zoneId: string;
    dayRule: "ANY" | "WEEKDAY" | "WEEKEND";
    durationMinutes: number;
    price: number;
    fixedStartTime: string | null;
    isOvernight: boolean;
  } | null = null;

  if (input.durationPackageId) {
    const found = await prisma.durationPackage.findUnique({
      where: { id: input.durationPackageId },
    });
    if (!found || !found.isActive || found.zoneId !== unit.zoneId) {
      throw new DomainError("VALIDATION_ERROR", "Paket durasi tidak berlaku untuk zona unit ini.");
    }
    pkg = found;
  } else {
    const duration = input.durationMinutes ?? minBooking;
    if (duration < minBooking || duration % granularity !== 0) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Durasi minimal ${minBooking} menit dan kelipatan ${granularity} menit.`,
      );
    }
  }

  const dayType = dayTypeOf(startAt);
  const rateRule = unit.zone.rateRules.find((r) => r.dayType === dayType);
  if (!rateRule) {
    throw new DomainError("INTERNAL_ERROR", "Aturan tarif untuk zona ini belum diatur.");
  }

  const quote = calculateBookingQuote({
    startAt,
    durationMinutes: input.durationMinutes,
    hourlyRate: rateRule.hourlyRate,
    balanceMultiplier: Number(unit.zone.balanceMultiplier),
    dpPercent,
    extraControllers: input.extraControllers,
    controllerAddonPrice: addonItem?.price ?? 5_000,
    durationPackage: pkg,
  });

  const endAt = addMinutes(startAt, quote.durationMinutes);
  const startDateWib = formatWibDate(startAt);
  const { openAt, closeAt } = operatingWindow(startDateWib, openTime, closeTime);

  if (pkg?.isOvernight) {
    const nextDay = formatWibDate(addMinutes(openAt, 24 * 60));
    const maxOvernightEnd = wibDateAt(nextDay, overnightEndTime);
    if (endAt > maxOvernightEnd) {
      throw new DomainError(
        "OUTSIDE_OPERATING_HOURS",
        `Paket begadang harus berakhir maksimal pukul ${overnightEndTime} WIB.`,
      );
    }
  } else if (startAt < openAt || endAt > closeAt) {
    throw new DomainError(
      "OUTSIDE_OPERATING_HOURS",
      `Booking reguler harus berada di jam operasional ${openTime}–${closeTime} WIB.`,
    );
  }

  return {
    unit,
    pkg,
    addonItemId: addonItem?.id ?? null,
    controllerAddonPrice: addonItem?.price ?? 5_000,
    hourlyRate: rateRule.hourlyRate,
    holdMinutes: setting?.holdMinutes ?? 15,
    maxActiveHoldsPerUser: setting?.maxActiveHoldsPerUser ?? 2,
    startAt,
    endAt,
    quote,
  };
}

export async function createOnlineBooking(
  actor: Actor,
  input: z.infer<typeof createBookingSchema>,
  opts?: { now?: Date; skipRateLimit?: boolean },
) {
  const now = opts?.now ?? new Date();

  if (!opts?.skipRateLimit) {
    const limit = checkRateLimit(`booking:${actor.id}`, { max: 15, windowMs: 15 * 60_000 });
    if (!limit.allowed) {
      throw new DomainError("RATE_LIMITED", "Terlalu banyak permintaan booking. Coba lagi nanti.");
    }
  }

  const prepared = await quoteBookingForUnit(input, now);
  const { unit, pkg, quote, startAt, endAt, hourlyRate, holdMinutes, maxActiveHoldsPerUser } =
    prepared;

  if (quote.totalAmount !== input.expectedTotal) {
    throw new DomainError(
      "PRICE_CHANGED",
      "Tarif baru saja diperbarui. Silakan periksa rincian harga terbaru.",
      { quote },
    );
  }

  if (input.paymentPlan === "BALANCE" && pkg) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Pembayaran Saldo Paket Jam tidak dapat digabung dengan Paket Durasi.",
    );
  }

  // Generate booking + payment atomik dengan row locking unit
  const txResult = await prisma.$transaction(
    async (tx) => {
      await assertUnitFree(tx, unit.id, startAt, endAt, { now });

      if (input.paymentPlan !== "BALANCE") {
        const activeHolds = await tx.booking.count({
          where: {
            userId: actor.id,
            status: "PENDING_PAYMENT",
            expiresAt: { gt: now },
          },
        });
        if (activeHolds >= maxActiveHoldsPerUser) {
          throw new DomainError(
            "HOLD_LIMIT_REACHED",
            `Maksimal ${maxActiveHoldsPerUser} booking menunggu pembayaran dalam waktu bersamaan.`,
          );
        }

        // Anti-troll hold berulang: jika >= 3 booking unpaid kedaluwarsa/batal dalam 24 jam, cooldown 30 menit
        const since24h = addMinutes(now, -24 * 60);
        const recentAbandoned = await tx.booking.findMany({
          where: {
            userId: actor.id,
            status: { in: ["EXPIRED", "CANCELLED"] },
            paidAmount: 0,
            balanceMinutesUsed: 0,
            updatedAt: { gte: since24h },
          },
          orderBy: { updatedAt: "desc" },
          take: 3,
          select: { updatedAt: true },
        });
        if (recentAbandoned.length >= 3) {
          const cooldownUntil = addMinutes(recentAbandoned[0]!.updatedAt, 30);
          if (now < cooldownUntil) {
            const waitMins = Math.max(1, Math.ceil((cooldownUntil.getTime() - now.getTime()) / 60_000));
            throw new DomainError(
              "RATE_LIMITED",
              `Terlalu banyak booking tanpa pembayaran dalam 24 jam terakhir. Coba lagi dalam ${waitMins} menit.`,
            );
          }
        }
      }

      let code = generateBookingCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = await tx.booking.findUnique({ where: { code }, select: { id: true } });
        if (!exists) break;
        code = generateBookingCode();
      }

      const isBalance = input.paymentPlan === "BALANCE";
      const balanceMinutesRequired = isBalance ? (quote.balanceMinutesRequired ?? 0) : 0;
      const expiresAt = isBalance ? null : addMinutes(now, holdMinutes);
      const chargeAmount =
        input.paymentPlan === "DP"
          ? quote.dpAmount
          : input.paymentPlan === "FULL"
            ? quote.totalAmount
            : 0;

      const booking = await tx.booking.create({
        data: {
          code,
          source: "ONLINE",
          status: isBalance ? "CONFIRMED" : "PENDING_PAYMENT",
          userId: actor.id,
          unitId: unit.id,
          zoneCodeSnapshot: unit.zone.code,
          startAt,
          endAt,
          expiresAt,
          paymentPlan: input.paymentPlan,
          durationPackageId: pkg?.id ?? null,
          dayTypeSnapshot: quote.dayType,
          hourlyRateSnapshot: hourlyRate,
          baseAmount: isBalance ? 0 : quote.rentalAmount,
          dpAmount: input.paymentPlan === "DP" ? quote.dpAmount : 0,
          paidAmount: 0,
          balanceMinutesUsed: balanceMinutesRequired,
          extraControllers: input.extraControllers,
          charges: {
            create: [
              {
                type: "RENTAL",
                description: quote.lines[0].description,
                quantity: quote.durationMinutes,
                unitPriceSnapshot: 0,
                hourlyRateSnapshot: hourlyRate,
                amount: isBalance ? 0 : quote.rentalAmount,
                minutesFromBalance: balanceMinutesRequired,
                createdById: actor.id,
              },
              ...(input.extraControllers > 0
                ? [
                    {
                      type: "ADDON" as const,
                      description: `Ekstra Stik ×${input.extraControllers}`,
                      quantity: input.extraControllers,
                      unitPriceSnapshot: prepared.controllerAddonPrice,
                      hourlyRateSnapshot: null,
                      amount: quote.addonAmount,
                      minutesFromBalance: 0,
                      menuItemId: prepared.addonItemId,
                      createdById: actor.id,
                    },
                  ]
                : []),
            ],
          },
        },
      });

      if (isBalance) {
        await mutateTimeLedger(tx, {
          userId: actor.id,
          type: "USAGE",
          minutes: -balanceMinutesRequired,
          bookingId: booking.id,
          note: `Booking ${booking.code} (${unit.code}, ${quote.durationMinutes} mnt)`,
          createdById: actor.id,
        });

        return { booking, payment: null as null | { id: string; orderId: string; amount: number; expiresAt: Date } };
      }

      const orderId = `BKG-${booking.code}-${Date.now().toString(36)}`.slice(0, 50);
      const payment = await tx.payment.create({
        data: {
          orderId,
          purpose: "BOOKING",
          method: "MIDTRANS",
          status: "PENDING",
          amount: chargeAmount,
          bookingId: booking.id,
          expiresAt,
          createdById: actor.id,
        },
        select: { id: true, orderId: true, amount: true, expiresAt: true },
      });

      return { booking, payment: { ...payment, expiresAt: payment.expiresAt! } };
    },
    { timeout: 10_000, maxWait: 5_000 },
  );

  // Jika Midtrans, minta charge Core API (QRIS / VA) di luar transaksi DB (PRD §5.9.2)
  if (txResult.payment) {
    const channel = input.paymentChannel ?? "QRIS";
    try {
      const charged = await createCoreApiCharge({
        orderId: txResult.payment.orderId,
        grossAmount: txResult.payment.amount,
        channel,
        itemDetails: [
          {
            id: txResult.booking.code,
            name: `${input.paymentPlan === "DP" ? "DP " : ""}Booking ${unit.code}`,
            price: txResult.payment.amount,
            quantity: 1,
          },
        ],
        customer: { name: actor.name, email: actor.email },
        expiryMinutes: holdMinutes,
      });

      await prisma.payment.update({
        where: { id: txResult.payment.id },
        data: {
          midtransTransactionId: charged.transactionId,
          rawNotification: {
            coreInstruction: charged.instruction,
          } as never,
        },
      });

      return {
        bookingId: txResult.booking.id,
        code: txResult.booking.code,
        status: txResult.booking.status,
        payment: {
          paymentId: txResult.payment.id,
          orderId: txResult.payment.orderId,
          amount: txResult.payment.amount,
          instruction: charged.instruction,
          expiresAt: txResult.payment.expiresAt.toISOString(),
        },
      };
    } catch (err) {
      // Gagal menghubungi Midtrans -> lepas slot segera (NFR-REL-02)
      await prisma.$transaction(async (tx) => {
        await transitionBookingStatus(tx, txResult.booking.id, "PENDING_PAYMENT", "CANCELLED", {
          cancelReason: "PAYMENT_GATEWAY_ERROR",
          cancelledAt: new Date(),
        });
        await tx.payment.update({
          where: { id: txResult.payment!.id },
          data: { status: "FAILED" },
        });
      });
      throw err;
    }
  }

  return {
    bookingId: txResult.booking.id,
    code: txResult.booking.code,
    status: txResult.booking.status,
    payment: null,
  };
}

export async function cancelCustomerBooking(
  actor: Actor,
  bookingId: string,
  reason?: string,
  now = new Date(),
) {
  const setting = await prisma.setting.findUnique({
    where: { id: 1 },
    select: { cancelCutoffHours: true },
  });
  const cutoffHours = setting?.cancelCutoffHours ?? 2;

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { payments: true },
    });

    // Anti-IDOR: kembalikan NOT_FOUND jika bukan milik actor
    if (!booking || booking.userId !== actor.id) {
      throw new DomainError("NOT_FOUND", "Booking tidak ditemukan.");
    }

    if (booking.status === "PENDING_PAYMENT") {
      await transitionBookingStatus(tx, booking.id, "PENDING_PAYMENT", "CANCELLED", {
        cancelledAt: now,
        cancelReason: reason ?? "Dibatalkan oleh pelanggan",
      });
      await tx.payment.updateMany({
        where: { bookingId: booking.id, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      return { status: "CANCELLED" as const, refundType: "NONE" as const };
    }

    if (booking.status !== "CONFIRMED") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Hanya booking menunggu pembayaran atau terkonfirmasi yang dapat dibatalkan.",
      );
    }

    const cutoffAt = addMinutes(booking.startAt, -cutoffHours * 60);
    if (now > cutoffAt) {
      throw new DomainError(
        "CANCEL_WINDOW_PASSED",
        `Pembatalan mandiri hanya diizinkan maksimal ${cutoffHours} jam sebelum jam main.`,
      );
    }

    await transitionBookingStatus(tx, booking.id, "CONFIRMED", "CANCELLED", {
      cancelledAt: now,
      cancelReason: reason ?? "Dibatalkan mandiri oleh pelanggan",
    });

    if (booking.balanceMinutesUsed > 0) {
      await mutateTimeLedger(tx, {
        userId: actor.id,
        type: "REFUND",
        minutes: booking.balanceMinutesUsed,
        bookingId: booking.id,
        note: `Refund pembatalan booking ${booking.code}`,
        createdById: actor.id,
      });
      return {
        status: "CANCELLED" as const,
        refundType: "BALANCE" as const,
        minutes: booking.balanceMinutesUsed,
      };
    }

    const settledMidtrans = booking.payments.find(
      (p) => p.method === "MIDTRANS" && p.status === "SETTLED",
    );
    if (settledMidtrans) {
      await tx.payment.update({
        where: { id: settledMidtrans.id },
        data: { status: "REFUND_DUE" },
      });
      return {
        status: "CANCELLED" as const,
        refundType: "REFUND_DUE" as const,
        amount: settledMidtrans.amount,
      };
    }

    return { status: "CANCELLED" as const, refundType: "NONE" as const };
  });
}

export async function getCustomerDashboardData(userId: string, now = new Date()) {
  const [balance, upcoming, recentBookings, completedCount, totalUnits, busyUnits, myTournaments] =
    await Promise.all([
      getUserBalance(userId),
      prisma.booking.findMany({
        where: {
          userId,
          OR: [
            { status: "ACTIVE" },
            { status: "CONFIRMED", endAt: { gt: now } },
            { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
          ],
        },
        orderBy: [{ status: "asc" }, { startAt: "asc" }],
        take: 3,
        include: {
          unit: {
            select: { code: true, name: true, consoleType: true, zone: { select: { name: true } } },
          },
          payments: { where: { status: "PENDING" }, take: 1, select: { id: true, expiresAt: true } },
        },
      }),
      prisma.booking.findMany({
        where: { userId, status: "COMPLETED" },
        orderBy: { checkedOutAt: "desc" },
        take: 6,
        select: {
          id: true,
          code: true,
          startAt: true,
          endAt: true,
          unit: { select: { code: true, name: true, consoleType: true } },
        },
      }),
      prisma.booking.count({ where: { userId, status: "COMPLETED" } }),
      prisma.consoleUnit.count({ where: { isActive: true, status: "ACTIVE" } }),
      prisma.booking.findMany({
        where: {
          status: { in: ["ACTIVE", "CONFIRMED"] },
          startAt: { lte: now },
          endAt: { gt: now },
        },
        select: { unitId: true },
        distinct: ["unitId"],
      }),
      prisma.tournamentRegistration.findMany({
        where: {
          userId,
          OR: [
            { status: "CONFIRMED" },
            { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
          ],
          tournament: {
            OR: [
              { status: "ONGOING" },
              { status: "OPEN_REGISTRATION", endAt: { gt: now } },
            ],
          },
        },
        orderBy: { tournament: { startAt: "asc" } },
        take: 10,
        include: {
          tournament: {
            select: {
              id: true,
              title: true,
              status: true,
              startAt: true,
              championRegistrationId: true,
              champion: { select: { user: { select: { name: true } } } },
              game: { select: { title: true, coverUrl: true } },
              unitBlocks: {
                select: { unit: { select: { code: true } } },
              },
              matches: {
                orderBy: [{ roundNumber: "asc" }, { matchNumber: "asc" }],
                include: {
                  participantA: { select: { user: { select: { name: true } } } },
                  participantB: { select: { user: { select: { name: true } } } },
                },
              },
            },
          },
        },
      }),
    ]);

  const activeSession = upcoming.find((b) => b.status === "ACTIVE") ?? null;
  const nextBooking = activeSession ?? upcoming[0] ?? null;

  const seenUnits = new Set<string>();
  const quickUnits: Array<{ code: string; name: string; consoleType: string }> = [];
  for (const rb of recentBookings) {
    if (!seenUnits.has(rb.unit.code) && quickUnits.length < 3) {
      seenUnits.add(rb.unit.code);
      quickUnits.push(rb.unit);
    }
  }

  const recentSessions = recentBookings.slice(0, 2).map((rb) => ({
    id: rb.id,
    code: rb.code,
    unitCode: rb.unit.code,
    consoleType: rb.unit.consoleType,
    startAt: rb.startAt,
    durationMinutes: Math.max(0, Math.round((rb.endAt.getTime() - rb.startAt.getTime()) / 60_000)),
  }));

  const loyalty = getLoyaltySummary(completedCount);

  const getRoundLabel = (round: number, maxRound: number) => {
    if (round === maxRound) return "Final";
    if (round === maxRound - 1) return "Semifinal";
    if (round === maxRound - 2) return "Perempat Final";
    return `Babak ${round}`;
  };

  const ongoingLiveTournaments = myTournaments
    .filter((r) => r.status === "CONFIRMED" && r.tournament.status === "ONGOING")
    .map((r) => {
      const t = r.tournament;
      const maxRound =
        t.matches.length > 0 ? Math.max(...t.matches.map((m) => m.roundNumber)) : 1;
      const myMatches = t.matches.filter(
        (m) => m.participantAId === r.id || m.participantBId === r.id,
      );
      const readyMatch = myMatches.find((m) => m.status === "READY") ?? null;
      const pendingMatch = myMatches.find((m) => m.status === "PENDING") ?? null;
      const lostMatch = myMatches.find(
        (m) => m.status === "COMPLETED" && m.winnerId && m.winnerId !== r.id,
      );

      let myLiveStatus: "MY_TURN" | "WAITING_OPPONENT" | "CHAMPION" | "ELIMINATED" =
        "WAITING_OPPONENT";
      let roundLabel: string | null = null;
      let opponentName: string | null = null;
      let scheduledAtIso: string | null = null;

      if (t.championRegistrationId === r.id) {
        myLiveStatus = "CHAMPION";
      } else if (readyMatch) {
        myLiveStatus = "MY_TURN";
        roundLabel = getRoundLabel(readyMatch.roundNumber, maxRound);
        opponentName =
          readyMatch.participantAId === r.id
            ? (readyMatch.participantB?.user.name ?? "Lawan")
            : (readyMatch.participantA?.user.name ?? "Lawan");
        scheduledAtIso = readyMatch.scheduledAt?.toISOString() ?? null;
      } else if (pendingMatch) {
        myLiveStatus = "WAITING_OPPONENT";
        roundLabel = getRoundLabel(pendingMatch.roundNumber, maxRound);
      } else if (lostMatch) {
        myLiveStatus = "ELIMINATED";
        roundLabel = getRoundLabel(lostMatch.roundNumber, maxRound);
      }

      return {
        id: t.id,
        title: t.title,
        gameTitle: t.game.title,
        myRegistrationId: r.id,
        myLiveStatus,
        roundLabel,
        opponentName,
        scheduledAtIso,
        blockedUnits: t.unitBlocks.map((b) => b.unit.code),
        championName: t.champion?.user.name ?? null,
        matches: t.matches.map((m) => ({
          id: m.id,
          roundNumber: m.roundNumber,
          matchNumber: m.matchNumber,
          status: m.status,
          participantAId: m.participantAId,
          participantBId: m.participantBId,
          participantAName: m.participantA?.user.name ?? null,
          participantBName: m.participantB?.user.name ?? null,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          winnerId: m.winnerId,
          winReason: m.winReason,
          scheduledAtIso: m.scheduledAt?.toISOString() ?? null,
        })),
      };
    });

  return {
    serverNow: now.toISOString(),
    balanceMinutes: balance,
    activeSession,
    nextBooking,
    quickUnits,
    recentSessions,
    ongoingLiveTournaments,
    myTournaments: myTournaments.map((r) => ({
      id: r.tournament.id,
      title: r.tournament.title,
      gameTitle: r.tournament.game.title,
      gameCoverUrl: r.tournament.game.coverUrl,
      tournamentStatus: r.tournament.status,
      registrationStatus: r.status as "CONFIRMED" | "PENDING_PAYMENT",
      startAt: r.tournament.startAt.toISOString(),
    })),
    arenaStats: {
      availableUnits: Math.max(0, totalUnits - busyUnits.length),
      totalUnits,
    },
    loyalty,
  };
}

export async function listCustomerBookings(
  userId: string,
  tab: "upcoming" | "history" = "upcoming",
  page = 1,
  pageSize = 20,
) {
  const safePage = Math.max(1, page);
  const statuses =
    tab === "upcoming"
      ? (["PENDING_PAYMENT", "CONFIRMED", "ACTIVE"] as const)
      : (["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW"] as const);

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where: { userId, status: { in: [...statuses] } },
      orderBy: { startAt: tab === "upcoming" ? "asc" : "desc" },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        unit: { select: { code: true, name: true, consoleType: true, zone: { select: { name: true } } } },
      },
    }),
    prisma.booking.count({ where: { userId, status: { in: [...statuses] } } }),
  ]);

  return { items, total, page: safePage, pageSize };
}

async function sweepUserBookingStatuses(userId: string, now: Date) {
  // 1. Hanguskan PENDING_PAYMENT yang melewati expiresAt -> EXPIRED (otomatis masuk Riwayat)
  const expiredBookings = await prisma.booking.findMany({
    where: {
      userId,
      status: "PENDING_PAYMENT",
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  if (expiredBookings.length > 0) {
    const ids = expiredBookings.map((b) => b.id);
    await prisma.$transaction([
      prisma.booking.updateMany({
        where: { id: { in: ids }, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      }),
      prisma.payment.updateMany({
        where: { bookingId: { in: ids }, status: "PENDING" },
        data: { status: "EXPIRED" },
      }),
    ]);
  }

  // 2. Pindahkan CONFIRMED yang sudah melewati jam selesai (endAt <= now) -> NO_SHOW (otomatis masuk Riwayat)
  await prisma.booking.updateMany({
    where: {
      userId,
      status: "CONFIRMED",
      endAt: { lte: now },
    },
    data: {
      status: "NO_SHOW",
      noShowAt: now,
    },
  });
}

export async function listCustomerBookingsOverview(userId: string) {
  const now = new Date();
  await sweepUserBookingStatuses(userId, now);

  const [upcoming, history, completedCount] = await Promise.all([
    prisma.booking.findMany({
      where: { userId, status: { in: ["PENDING_PAYMENT", "CONFIRMED", "ACTIVE"] } },
      orderBy: { startAt: "asc" },
      take: 50,
      include: {
        charges: { select: { amount: true } },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { rawNotification: true },
        },
        unit: {
          select: {
            code: true,
            name: true,
            consoleType: true,
            zone: { select: { name: true, roomCategory: true } },
          },
        },
      },
    }),
    prisma.booking.findMany({
      where: { userId, status: { in: ["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW"] } },
      orderBy: { startAt: "desc" },
      take: 100,
      include: {
        charges: { select: { amount: true } },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { rawNotification: true },
        },
        unit: {
          select: {
            code: true,
            name: true,
            consoleType: true,
            zone: { select: { name: true, roomCategory: true } },
          },
        },
      },
    }),
    prisma.booking.count({ where: { userId, status: "COMPLETED" } }),
  ]);

  const activeCount = upcoming.filter((b) => b.status === "ACTIVE").length;
  const pendingPaymentCount = upcoming.filter((b) => b.status === "PENDING_PAYMENT").length;

  return {
    serverNow: now.toISOString(),
    upcoming,
    history,
    counts: {
      active: activeCount,
      pendingPayment: pendingPaymentCount,
      upcomingTotal: upcoming.length,
      completed: completedCount,
      historyTotal: history.length,
    },
  };
}

export async function getCustomerBookingDetail(actor: Actor, bookingId: string) {
  await sweepUserBookingStatuses(actor.id, new Date());

  const [booking, setting] = await Promise.all([
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        unit: {
          select: {
            code: true,
            name: true,
            consoleType: true,
            includedControllers: true,
            zone: { select: { name: true, roomCategory: true } },
          },
        },
        charges: { orderBy: { createdAt: "asc" } },
        fnbOrders: {
          include: { items: true },
          orderBy: { createdAt: "desc" },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.setting.findUnique({ where: { id: 1 }, select: { cancelCutoffHours: true } }),
  ]);

  if (!booking || booking.userId !== actor.id) {
    throw new DomainError("NOT_FOUND", "Booking tidak ditemukan.");
  }

  return {
    booking,
    cancelCutoffHours: setting?.cancelCutoffHours ?? 2,
  };
}

export async function findUserOverlappingBooking(
  userId: string,
  unitCode: string,
  startAt: Date,
  endAt: Date,
) {
  const conflict = await prisma.booking.findFirst({
    where: {
      userId,
      status: { in: ["CONFIRMED", "ACTIVE"] },
      unit: { code: { not: unitCode } },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    select: { code: true, unit: { select: { code: true } } },
  });
  return conflict ? { code: conflict.code, unitCode: conflict.unit.code } : null;
}

export async function extendCustomerActiveBooking(
  actor: Actor,
  params: { bookingId: string; addMinutes: number; useBalance: boolean },
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: {
        unit: {
          include: {
            zone: {
              select: { id: true, name: true, balanceMultiplier: true },
            },
          },
        },
      },
    });

    if (!booking || booking.userId !== actor.id) {
      throw new DomainError("NOT_FOUND", "Booking tidak ditemukan.");
    }
    if (booking.status !== "ACTIVE") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Perpanjangan waktu mandiri hanya tersedia saat sesi sedang berjalan.",
      );
    }

    const newEndAt = addMinutes(booking.endAt, params.addMinutes);
    await assertUnitFree(tx, booking.unitId, booking.endAt, newEndAt, {
      now,
      excludeBookingId: booking.id,
    });

    const extDayType = dayTypeOf(booking.endAt);
    const rateRule = await tx.rateRule.findUnique({
      where: { zoneId_dayType: { zoneId: booking.unit.zone.id, dayType: extDayType } },
      select: { hourlyRate: true },
    });
    const hourlyRate = rateRule?.hourlyRate ?? booking.hourlyRateSnapshot;
    const extAmount = Math.round((hourlyRate * params.addMinutes) / 60);

    if (params.useBalance) {
      const minutesNeeded = Math.round(
        params.addMinutes * Number(booking.unit.zone.balanceMultiplier),
      );
      await mutateTimeLedger(tx, {
        userId: actor.id,
        type: "USAGE",
        minutes: -minutesNeeded,
        bookingId: booking.id,
        note: `Perpanjang sesi ${booking.code} (+${params.addMinutes} mnt)`,
        createdById: actor.id,
      });

      await tx.bookingCharge.create({
        data: {
          bookingId: booking.id,
          type: "EXTEND",
          description: `Perpanjangan ${params.addMinutes} menit (Saldo)`,
          quantity: params.addMinutes,
          unitPriceSnapshot: 0,
          amount: 0,
          minutesFromBalance: minutesNeeded,
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          endAt: newEndAt,
          balanceMinutesUsed: { increment: minutesNeeded },
        },
      });
    } else {
      await tx.bookingCharge.create({
        data: {
          bookingId: booking.id,
          type: "EXTEND",
          description: `Perpanjangan ${params.addMinutes} menit (${extDayType})`,
          quantity: params.addMinutes,
          unitPriceSnapshot: Math.round(hourlyRate / 60),
          amount: extAmount,
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { endAt: newEndAt },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CUSTOMER_EXTENDED_BOOKING",
        entityType: "Booking",
        entityId: booking.id,
        reason: `Tambah ${params.addMinutes} menit (${params.useBalance ? "Saldo" : "Open-Tab"})`,
      },
    });

    return {
      newEndAt: newEndAt.toISOString(),
      addedMinutes: params.addMinutes,
      amount: params.useBalance ? 0 : extAmount,
      usedBalance: params.useBalance,
    };
  });
}
