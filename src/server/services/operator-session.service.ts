import crypto from "node:crypto";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, dayTypeOf, formatWibDate, operatingWindow } from "@/lib/time";
import {
  calculateOvertimeCharge,
  calculateTransferAdjustment,
} from "@/server/domain/pricing";
import { transitionBookingStatus } from "@/server/services/booking-state.service";
import { listActiveFnbMenu } from "@/server/services/fnb.service";
import { maybeExpireStaleHolds } from "@/server/services/hold.service";
import { getCycleCompletionReward } from "@/lib/loyalty";
import { mutateTimeLedger } from "@/server/services/ledger.service";
import { assertUnitFree, findAlternativeUnits } from "@/server/services/overlap.service";
import { getActiveShift, requireOpenShift } from "@/server/services/shift.service";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateWalkInCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `WALK-${suffix}`;
}

export async function getOperatorBoardData(now = new Date()) {
  await maybeExpireStaleHolds();

  const todayWib = formatWibDate(now);
  const { openAt, closeAt } = operatingWindow(todayWib);

  const [activeShift, units, activeBookings, upcomingBookings, pendingFnbOrders, menuItems, addonItem, setting] =
    await Promise.all([
      getActiveShift(prisma),
      prisma.consoleUnit.findMany({
        where: { isActive: true },
        orderBy: [{ zone: { sortOrder: "asc" } }, { code: "asc" }],
        include: {
          zone: {
            include: { rateRules: true },
          },
        },
      }),
      prisma.booking.findMany({
        where: { status: "ACTIVE" },
        include: {
          user: { select: { name: true, phone: true } },
          charges: { orderBy: { createdAt: "asc" } },
          fnbOrders: {
            where: { status: { in: ["PENDING_DELIVERY", "DELIVERED"] } },
            include: { items: true },
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      prisma.booking.findMany({
        where: {
          status: "CONFIRMED",
          startAt: { gte: addMinutes(now, -60), lte: closeAt },
        },
        orderBy: { startAt: "asc" },
        include: {
          user: { select: { name: true, phone: true } },
          unit: { select: { code: true, name: true } },
        },
      }),
      prisma.fnbOrder.findMany({
        where: { status: "PENDING_DELIVERY" },
        orderBy: { createdAt: "asc" },
        include: {
          booking: {
            select: {
              id: true,
              code: true,
              unit: { select: { code: true, name: true } },
              user: { select: { name: true } },
            },
          },
          items: true,
        },
      }),
      listActiveFnbMenu(),
      prisma.menuItem.findFirst({
        where: { isControllerAddon: true, isActive: true },
        select: { price: true },
      }),
      prisma.setting.findUnique({ where: { id: 1 } }),
    ]);

  const activeIds = activeBookings.map((b) => b.id);
  const customerExtendLogs =
    activeIds.length > 0
      ? await prisma.auditLog.findMany({
          where: {
            action: "CUSTOMER_EXTENDED_BOOKING",
            entityId: { in: activeIds },
          },
          select: { entityId: true },
        })
      : [];
  const customerExtendCountByBooking = new Map<string, number>();
  for (const log of customerExtendLogs) {
    customerExtendCountByBooking.set(
      log.entityId,
      (customerExtendCountByBooking.get(log.entityId) ?? 0) + 1,
    );
  }

  const activeByUnit = new Map(activeBookings.map((b) => [b.unitId, b]));
  const nextByUnit = new Map<string, (typeof upcomingBookings)[number]>();
  for (const b of upcomingBookings) {
    if (!nextByUnit.has(b.unitId)) nextByUnit.set(b.unitId, b);
  }

  const todayDayType = dayTypeOf(now);
  const overtimeGrace = setting?.overtimeGraceMinutes ?? 5;
  const overtimeBlock = setting?.overtimeBlockMinutes ?? 15;

  const boardUnits = units.map((u) => {
    const active = activeByUnit.get(u.id) ?? null;
    const next = nextByUnit.get(u.id) ?? null;
    const rate =
      u.zone.rateRules.find((r) => r.dayType === todayDayType)?.hourlyRate ??
      u.zone.rateRules[0]?.hourlyRate ??
      0;

    // Hitung durasi aman maksimum walk-in jika unit sedang bebas
    let maxSafeWalkInMinutes = 0;
    if (u.status === "ACTIVE" && !active) {
      const hardStop = next && next.startAt < closeAt ? next.startAt : closeAt;
      const diffMins = Math.floor((hardStop.getTime() - now.getTime()) / 60_000);
      maxSafeWalkInMinutes = Math.max(0, Math.floor(diffMins / 30) * 30);
    }

    let activeSummary = null;
    if (active) {
      const chargesTotal = active.charges.reduce((s, c) => s + c.amount, 0);
      const deliveredFnbTotal = active.fnbOrders
        .filter((o) => o.status === "DELIVERED")
        .reduce(
          (s, o) => s + o.items.filter((it) => !it.voidedAt).reduce((is, it) => is + it.subtotal, 0),
          0,
        );
      const pendingFnbCount = active.fnbOrders.filter((o) => o.status === "PENDING_DELIVERY").length;
      const overtime = calculateOvertimeCharge({
        endAt: active.endAt,
        checkoutAt: now,
        hourlyRate: active.hourlyRateSnapshot,
        overtimeGraceMinutes: overtimeGrace,
        overtimeBlockMinutes: overtimeBlock,
      });

      activeSummary = {
        bookingId: active.id,
        code: active.code,
        customerName: active.user?.name ?? active.walkInName ?? "Walk-In",
        customerPhone: active.user?.phone ?? active.walkInPhone ?? null,
        startAt: active.startAt.toISOString(),
        endAt: active.endAt.toISOString(),
        hourlyRateSnapshot: active.hourlyRateSnapshot,
        extraControllers: active.extraControllers,
        expectedControllers: u.includedControllers + active.extraControllers,
        paidAmount: active.paidAmount,
        balanceMinutesUsed: active.balanceMinutesUsed,
        chargesTotal,
        deliveredFnbTotal,
        overtimeAmount: overtime.amount,
        overtimeMinutes: overtime.overtimeMinutes,
        pendingFnbCount,
        customerExtendedCount: customerExtendCountByBooking.get(active.id) ?? 0,
        estimatedDue: Math.max(
          0,
          chargesTotal + deliveredFnbTotal + overtime.amount - active.paidAmount,
        ),
        fnbOrders: active.fnbOrders.map((o) => ({
          id: o.id,
          status: o.status,
          items: o.items.map((it) => ({
            id: it.id,
            nameSnapshot: it.nameSnapshot,
            quantity: it.quantity,
            subtotal: it.subtotal,
            voidedAt: it.voidedAt?.toISOString() ?? null,
          })),
        })),
      };
    }

    return {
      id: u.id,
      code: u.code,
      name: u.name,
      consoleType: u.consoleType,
      status: u.status,
      includedControllers: u.includedControllers,
      maxExtraControllers: u.maxExtraControllers,
      zoneName: u.zone.name,
      roomCategory: u.zone.roomCategory,
      currentHourlyRate: rate,
      maxSafeWalkInMinutes,
      activeSession: activeSummary,
      nextBooking: next
        ? {
            id: next.id,
            code: next.code,
            customerName: next.user?.name ?? next.walkInName ?? "Pelanggan",
            startAt: next.startAt.toISOString(),
          }
        : null,
    };
  });

  return {
    serverNow: now.toISOString(),
    openAt: openAt.toISOString(),
    activeShift: activeShift
      ? {
          id: activeShift.id,
          operatorName: activeShift.operator.name,
          openedAt: activeShift.openedAt.toISOString(),
          openingCash: activeShift.openingCash,
        }
      : null,
    units: boardUnits,
    upcomingBookings: upcomingBookings.map((b) => ({
      id: b.id,
      code: b.code,
      unitCode: b.unit.code,
      unitName: b.unit.name,
      customerName: b.user?.name ?? b.walkInName ?? "Pelanggan",
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      paidAmount: b.paidAmount,
    })),
    pendingFnbOrders: pendingFnbOrders.map((o) => ({
      id: o.id,
      bookingCode: o.booking?.code ?? "—",
      unitCode: o.booking?.unit.code ?? "—",
      customerName: o.booking?.user?.name ?? "Pelanggan",
      total: o.total,
      note: o.note,
      createdAt: o.createdAt.toISOString(),
      items: o.items.map((it) => ({
        id: it.id,
        nameSnapshot: it.nameSnapshot,
        quantity: it.quantity,
        subtotal: it.subtotal,
      })),
    })),
    menuItems,
    controllerAddonPrice: addonItem?.price ?? 5_000,
  };
}

export async function checkInBooking(
  actor: Actor,
  params: { bookingIdOrCode: string },
  now = new Date(),
) {
  const key = params.bookingIdOrCode.trim();
  if (!key) throw new DomainError("VALIDATION_ERROR", "Kode booking wajib diisi.");

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: {
        OR: [{ id: key }, { code: key.toUpperCase() }],
      },
      include: { unit: { select: { id: true, code: true } } },
    });

    if (!booking) {
      throw new DomainError("NOT_FOUND", `Booking "${key}" tidak ditemukan.`);
    }
    if (booking.status !== "CONFIRMED") {
      throw new DomainError(
        "INVALID_TRANSITION",
        `Booking ${booking.code} berstatus ${booking.status} dan tidak dapat check-in.`,
      );
    }

    // Cek eksplisit jika unit masih dipakai sesi ACTIVE lain agar pesan error jelas bagi kasir
    const activeOnUnit = await tx.booking.findFirst({
      where: {
        unitId: booking.unitId,
        status: "ACTIVE",
        id: { not: booking.id },
      },
      select: { code: true, endAt: true },
    });
    if (activeOnUnit) {
      throw new DomainError(
        "SLOT_CONFLICT",
        `Unit ${booking.unit.code} masih dipakai sesi aktif ${activeOnUnit.code}. Selesaikan checkout sesi tersebut terlebih dahulu.`,
      );
    }

    // Pastikan tidak ada bentrok jadwal lain pada rentang check-in
    await assertUnitFree(tx, booking.unitId, now, booking.endAt, {
      excludeBookingId: booking.id,
      now,
    });

    await transitionBookingStatus(tx, booking.id, "CONFIRMED", "ACTIVE", {
      checkedInAt: now,
      checkedInById: actor.id,
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "BOOKING_CHECKED_IN",
        entityType: "Booking",
        entityId: booking.id,
        after: { code: booking.code, unitCode: booking.unit.code },
      },
    });

    return { bookingId: booking.id, code: booking.code, unitCode: booking.unit.code };
  });
}

export async function createWalkInSession(
  actor: Actor,
  params: {
    unitCode: string;
    durationMinutes: number;
    walkInName: string;
    walkInPhone?: string;
    extraControllers?: number;
  },
  now = new Date(),
) {
  const extraControllers = params.extraControllers ?? 0;

  return prisma.$transaction(async (tx) => {
    await requireOpenShift(tx);

    const [setting, unit, addonItem] = await Promise.all([
      tx.setting.findUnique({ where: { id: 1 } }),
      tx.consoleUnit.findUnique({
        where: { code: params.unitCode },
        include: { zone: { include: { rateRules: true } } },
      }),
      tx.menuItem.findFirst({
        where: { isControllerAddon: true, isActive: true },
        select: { id: true, price: true },
      }),
    ]);

    if (!unit || !unit.isActive || unit.status !== "ACTIVE") {
      throw new DomainError("NOT_FOUND", "Unit konsol tidak tersedia.");
    }
    const minWalkIn = setting?.minWalkInMinutes ?? 30;
    if (params.durationMinutes < minWalkIn) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Durasi walk-in minimal ${minWalkIn} menit.`,
      );
    }
    if (extraControllers < 0 || extraControllers > unit.maxExtraControllers) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Ekstra stik maksimal ${unit.maxExtraControllers}.`,
      );
    }

    const startAt = now;
    const endAt = addMinutes(startAt, params.durationMinutes);
    await assertUnitFree(tx, unit.id, startAt, endAt, { now });

    const dayType = dayTypeOf(startAt);
    const rateRule = unit.zone.rateRules.find((r) => r.dayType === dayType);
    if (!rateRule) {
      throw new DomainError("INTERNAL_ERROR", "Aturan tarif untuk zona ini tidak ditemukan.");
    }

    const baseAmount = Math.ceil((rateRule.hourlyRate * params.durationMinutes) / 60);
    const addonPrice = addonItem?.price ?? 5_000;
    const addonAmount = extraControllers * addonPrice;
    const totalAmount = baseAmount + addonAmount;

    const booking = await tx.booking.create({
      data: {
        code: generateWalkInCode(),
        source: "WALK_IN",
        status: "ACTIVE",
        walkInName: params.walkInName.trim(),
        walkInPhone: params.walkInPhone?.trim() || null,
        unitId: unit.id,
        zoneCodeSnapshot: unit.zone.code,
        startAt,
        endAt,
        checkedInAt: now,
        checkedInById: actor.id,
        createdById: actor.id,
        paymentPlan: "POSTPAID",
        dayTypeSnapshot: dayType,
        hourlyRateSnapshot: rateRule.hourlyRate,
        baseAmount,
        extraControllers,
        totalAmount,
        charges: {
          create: [
            {
              type: "RENTAL",
              description: `Walk-In ${params.durationMinutes} mnt (${unit.code})`,
              quantity: params.durationMinutes,
              unitPriceSnapshot: rateRule.hourlyRate,
              hourlyRateSnapshot: rateRule.hourlyRate,
              amount: baseAmount,
              createdById: actor.id,
            },
            ...(extraControllers > 0
              ? [
                  {
                    type: "ADDON" as const,
                    description: `Ekstra Stik ×${extraControllers}`,
                    quantity: extraControllers,
                    unitPriceSnapshot: addonPrice,
                    amount: addonAmount,
                    menuItemId: addonItem?.id ?? null,
                    createdById: actor.id,
                  },
                ]
              : []),
          ],
        },
      },
    });

    return {
      bookingId: booking.id,
      code: booking.code,
      unitCode: unit.code,
      endAt: booking.endAt.toISOString(),
    };
  });
}

export async function extendActiveSession(
  actor: Actor,
  params: { bookingId: string; addMinutes: number },
  now = new Date(),
) {
  if (!Number.isInteger(params.addMinutes) || params.addMinutes < 30) {
    throw new DomainError("VALIDATION_ERROR", "Perpanjangan minimal 30 menit.");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: { unit: { select: { id: true, code: true, consoleType: true, zoneId: true } } },
    });
    if (!booking) throw new DomainError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Hanya sesi ACTIVE yang bisa diperpanjang.");
    }

    const baseEnd = booking.endAt > now ? booking.endAt : now;
    const newEndAt = addMinutes(baseEnd, params.addMinutes);

    try {
      await assertUnitFree(tx, booking.unitId, booking.endAt, newEndAt, {
        excludeBookingId: booking.id,
        now,
      });
    } catch (err) {
      if (err instanceof DomainError && err.code === "SLOT_CONFLICT") {
        const altUnits = await findAlternativeUnits({
          from: now,
          to: newEndAt,
          preferZoneId: booking.unit.zoneId,
          excludeUnitId: booking.unitId,
          now,
        });
        const alternatives = altUnits.map((u) => ({
          code: u.code,
          name: u.name,
          zoneName: u.zone.name,
        }));
        throw new DomainError(
          "SLOT_CONFLICT",
          "Unit sudah dibooking di slot berikutnya. Pertimbangkan pindah unit.",
          { alternatives },
        );
      }
      throw err;
    }

    const extendAmount = Math.ceil((booking.hourlyRateSnapshot * params.addMinutes) / 60);

    await tx.booking.update({
      where: { id: booking.id },
      data: { endAt: newEndAt },
    });

    await tx.bookingCharge.create({
      data: {
        bookingId: booking.id,
        type: "EXTEND",
        description: `Perpanjang +${params.addMinutes} mnt (${booking.unit.code})`,
        quantity: params.addMinutes,
        unitPriceSnapshot: booking.hourlyRateSnapshot,
        hourlyRateSnapshot: booking.hourlyRateSnapshot,
        amount: extendAmount,
        createdById: actor.id,
      },
    });

    return {
      bookingId: booking.id,
      newEndAt: newEndAt.toISOString(),
      extendAmount,
    };
  });
}

export async function transferActiveSession(
  actor: Actor,
  params: { bookingId: string; toUnitCode: string; reason?: string },
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: { unit: { select: { id: true, code: true } } },
    });
    if (!booking) throw new DomainError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Hanya sesi ACTIVE yang bisa dipindahkan.");
    }

    const toUnit = await tx.consoleUnit.findUnique({
      where: { code: params.toUnitCode },
      include: { zone: { include: { rateRules: true } } },
    });
    if (!toUnit || !toUnit.isActive || toUnit.status !== "ACTIVE") {
      throw new DomainError("NOT_FOUND", "Unit tujuan tidak tersedia.");
    }
    if (toUnit.id === booking.unitId) {
      throw new DomainError("VALIDATION_ERROR", "Unit tujuan sama dengan unit saat ini.");
    }

    // Lock kedua unit dalam urutan id deterministik agar bebas deadlock
    const [firstId, secondId] =
      booking.unitId < toUnit.id ? [booking.unitId, toUnit.id] : [toUnit.id, booking.unitId];
    await tx.$queryRaw`SELECT id FROM "ConsoleUnit" WHERE id IN (${firstId}, ${secondId}) ORDER BY id ASC FOR UPDATE`;

    const checkEnd = booking.endAt > now ? booking.endAt : addMinutes(now, 30);
    await assertUnitFree(tx, toUnit.id, now, checkEnd, {
      excludeBookingId: booking.id,
      now,
    });

    const newRate =
      toUnit.zone.rateRules.find((r) => r.dayType === booking.dayTypeSnapshot)?.hourlyRate ??
      booking.hourlyRateSnapshot;
    const remainingMinutes = Math.max(
      0,
      Math.ceil((booking.endAt.getTime() - now.getTime()) / 60_000),
    );
    const adjustment = calculateTransferAdjustment({
      oldHourlyRate: booking.hourlyRateSnapshot,
      newHourlyRate: newRate,
      remainingMinutes,
    });

    await tx.booking.update({
      where: { id: booking.id },
      data: {
        unitId: toUnit.id,
        zoneCodeSnapshot: toUnit.zone.code,
        hourlyRateSnapshot: Math.max(booking.hourlyRateSnapshot, newRate),
      },
    });

    await tx.unitTransfer.create({
      data: {
        bookingId: booking.id,
        fromUnitId: booking.unitId,
        toUnitId: toUnit.id,
        fromStartAt: booking.startAt,
        reason: params.reason?.trim() || "Pindah unit oleh operator",
        createdById: actor.id,
      },
    });

    if (adjustment > 0) {
      await tx.bookingCharge.create({
        data: {
          bookingId: booking.id,
          type: "TRANSFER_ADJUSTMENT",
          description: `Selisih upgrade ${booking.unit.code} → ${toUnit.code} (${remainingMinutes} mnt)`,
          quantity: remainingMinutes,
          unitPriceSnapshot: newRate - booking.hourlyRateSnapshot,
          hourlyRateSnapshot: newRate,
          amount: adjustment,
          createdById: actor.id,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UNIT_TRANSFERRED",
        entityType: "Booking",
        entityId: booking.id,
        after: { from: booking.unit.code, to: toUnit.code, adjustment },
      },
    });

    return {
      bookingId: booking.id,
      fromUnitCode: booking.unit.code,
      toUnitCode: toUnit.code,
      adjustment,
    };
  });
}

export async function addExtraControllersToSession(
  actor: Actor,
  params: { bookingId: string; quantity: number },
) {
  if (!Number.isInteger(params.quantity) || params.quantity <= 0) {
    throw new DomainError("VALIDATION_ERROR", "Jumlah ekstra stik harus >= 1.");
  }

  return prisma.$transaction(async (tx) => {
    const [booking, addonItem] = await Promise.all([
      tx.booking.findUnique({
        where: { id: params.bookingId },
        include: { unit: { select: { maxExtraControllers: true } } },
      }),
      tx.menuItem.findFirst({
        where: { isControllerAddon: true, isActive: true },
        select: { id: true, price: true },
      }),
    ]);

    if (!booking) throw new DomainError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Hanya sesi ACTIVE yang bisa ditambah stik.");
    }
    if (booking.extraControllers + params.quantity > booking.unit.maxExtraControllers) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Maksimal ${booking.unit.maxExtraControllers} stik ekstra untuk unit ini.`,
      );
    }

    const price = addonItem?.price ?? 5_000;
    const amount = price * params.quantity;

    await tx.booking.update({
      where: { id: booking.id },
      data: { extraControllers: { increment: params.quantity } },
    });

    await tx.bookingCharge.create({
      data: {
        bookingId: booking.id,
        type: "ADDON",
        description: `Ekstra Stik Tambahan ×${params.quantity}`,
        quantity: params.quantity,
        unitPriceSnapshot: price,
        amount,
        menuItemId: addonItem?.id ?? null,
        createdById: actor.id,
      },
    });

    return { added: params.quantity, amount };
  });
}

export async function checkoutSession(
  actor: Actor,
  params: {
    bookingId: string;
    controllersVerified: boolean;
    controllersReturned: number;
    handoverNote?: string;
    penaltyAmount?: number;
    penaltyReason?: string;
    paymentMethod: "CASH" | "QRIS_SIM";
    cashTendered?: number;
  },
  now = new Date(),
) {
  if (params.controllersVerified !== true) {
    throw new DomainError(
      "HANDOVER_REQUIRED",
      "Konfirmasi pengembalian stik (utama + ekstra) wajib dicentang sebelum checkout.",
    );
  }

  const penaltyAmount = params.penaltyAmount ?? 0;
  if (!Number.isInteger(penaltyAmount) || penaltyAmount < 0) {
    throw new DomainError("VALIDATION_ERROR", "Nominal denda tidak valid.");
  }

  return prisma.$transaction(async (tx) => {
    const shift = await requireOpenShift(tx);
    const setting = await tx.setting.findUnique({ where: { id: 1 } });

    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: {
        unit: { select: { code: true, includedControllers: true } },
        charges: true,
        fnbOrders: { include: { items: true } },
      },
    });

    if (!booking) throw new DomainError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (booking.status !== "ACTIVE") {
      throw new DomainError("INVALID_TRANSITION", "Hanya sesi ACTIVE yang dapat di-checkout.");
    }

    const pendingFnb = booking.fnbOrders.filter((o) => o.status === "PENDING_DELIVERY");
    if (pendingFnb.length > 0) {
      throw new DomainError(
        "PENDING_ORDERS_EXIST",
        `Masih ada ${pendingFnb.length} pesanan F&B pelanggan yang belum dikonfirmasi/dibatalkan.`,
      );
    }

    const overtime = calculateOvertimeCharge({
      endAt: booking.endAt,
      checkoutAt: now,
      hourlyRate: booking.hourlyRateSnapshot,
      overtimeGraceMinutes: setting?.overtimeGraceMinutes ?? 5,
      overtimeBlockMinutes: setting?.overtimeBlockMinutes ?? 15,
    });

    if (overtime.amount > 0) {
      await tx.bookingCharge.create({
        data: {
          bookingId: booking.id,
          type: "OVERTIME",
          description: `Overtime ${overtime.overtimeMinutes} mnt (tagih ${overtime.billableMinutes} mnt)`,
          quantity: overtime.billableMinutes,
          unitPriceSnapshot: booking.hourlyRateSnapshot,
          hourlyRateSnapshot: booking.hourlyRateSnapshot,
          amount: overtime.amount,
          createdById: actor.id,
        },
      });
    }

    if (penaltyAmount > 0) {
      await tx.bookingCharge.create({
        data: {
          bookingId: booking.id,
          type: "PENALTY",
          description: params.penaltyReason?.trim() || "Denda kerusakan / keterlambatan",
          quantity: 1,
          unitPriceSnapshot: penaltyAmount,
          amount: penaltyAmount,
          createdById: actor.id,
        },
      });
    }

    const chargesTotal = booking.charges.reduce((s, c) => s + c.amount, 0);
    const fnbTotal = booking.fnbOrders
      .filter((o) => o.status === "DELIVERED")
      .reduce(
        (s, o) => s + o.items.filter((it) => !it.voidedAt).reduce((is, it) => is + it.subtotal, 0),
        0,
      );

    const grandTotal = chargesTotal + fnbTotal + overtime.amount + penaltyAmount;
    const remainingDue = Math.max(0, grandTotal - booking.paidAmount);

    let paymentRecord = null;
    if (remainingDue > 0) {
      let cashTendered: number | null = null;
      let changeAmount: number | null = null;
      if (params.paymentMethod === "CASH") {
        if (params.cashTendered === undefined || params.cashTendered < remainingDue) {
          throw new DomainError(
            "VALIDATION_ERROR",
            "Uang tunai yang diterima kurang dari sisa tagihan.",
          );
        }
        cashTendered = params.cashTendered;
        changeAmount = params.cashTendered - remainingDue;
      }

      const orderId = `CHK-${booking.code}-${Date.now().toString(36)}`.slice(0, 50);
      paymentRecord = await tx.payment.create({
        data: {
          orderId,
          purpose: "CHECKOUT",
          method: params.paymentMethod,
          status: "SETTLED",
          amount: remainingDue,
          cashTendered,
          changeAmount,
          bookingId: booking.id,
          shiftId: shift.id,
          settledAt: now,
          createdById: actor.id,
        },
      });
    }

    await transitionBookingStatus(tx, booking.id, "ACTIVE", "COMPLETED", {
      checkedOutAt: now,
      checkedOutById: actor.id,
      checkoutShiftId: shift.id,
      totalAmount: grandTotal,
      paidAmount: booking.paidAmount + remainingDue,
      controllersReturned: params.controllersReturned,
      handoverNote: params.handoverNote?.trim() || null,
    });

    // Member Loyalty: setiap kelipatan 10 sesi COMPLETED otomatis dapat bonus saldo sesuai siklus Tier
    let loyaltyRewardMinutes = 0;
    if (booking.userId) {
      const completedCount = await tx.booking.count({
        where: { userId: booking.userId, status: "COMPLETED" },
      });
      const cycleReward = getCycleCompletionReward(completedCount);
      if (cycleReward) {
        const promoNote = cycleReward.promotedTo ? ` & Naik ke ${cycleReward.promotedTo}` : "";
        await mutateTimeLedger(tx, {
          userId: booking.userId,
          type: "PURCHASE",
          minutes: cycleReward.rewardMinutes,
          bookingId: booking.id,
          note: `Reward Member ${cycleReward.completedTier}: ${completedCount}× Sesi Selesai (+${cycleReward.rewardMinutes} menit${promoNote})`,
          createdById: actor.id,
        });
        loyaltyRewardMinutes = cycleReward.rewardMinutes;
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SESSION_CHECKED_OUT",
        entityType: "Booking",
        entityId: booking.id,
        after: {
          code: booking.code,
          grandTotal,
          remainingDue,
          overtimeAmount: overtime.amount,
          penaltyAmount,
          controllersReturned: params.controllersReturned,
          loyaltyRewardMinutes,
        },
      },
    });

    return {
      bookingId: booking.id,
      code: booking.code,
      grandTotal,
      remainingDue,
      changeAmount: paymentRecord?.changeAmount ?? 0,
      loyaltyRewardMinutes,
    };
  });
}

export async function markBookingNoShow(actor: Actor, bookingId: string, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const [setting, booking] = await Promise.all([
      tx.setting.findUnique({ where: { id: 1 }, select: { graceMinutes: true } }),
      tx.booking.findUnique({ where: { id: bookingId } }),
    ]);

    if (!booking) throw new DomainError("NOT_FOUND", "Booking tidak ditemukan.");
    if (booking.status !== "CONFIRMED") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Hanya booking CONFIRMED yang bisa ditandai No-Show.",
      );
    }

    const grace = setting?.graceMinutes ?? 15;
    const graceDeadline = addMinutes(booking.startAt, grace);
    if (now < graceDeadline) {
      throw new DomainError(
        "GRACE_NOT_PASSED",
        `Tunggu masa tenggang ${grace} menit setelah jam mulai sebelum menandai No-Show.`,
      );
    }

    await transitionBookingStatus(tx, booking.id, "CONFIRMED", "NO_SHOW", {
      noShowAt: now,
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "BOOKING_NO_SHOW",
        entityType: "Booking",
        entityId: booking.id,
        after: { code: booking.code },
      },
    });

    return { bookingId: booking.id, code: booking.code };
  });
}

export async function listOperatorBookings(dateStr?: string) {
  const now = new Date();
  await maybeExpireStaleHolds();

  // Sinkron dengan Customer: pindahkan CONFIRMED yang sudah melewati jam selesai -> NO_SHOW
  await prisma.booking.updateMany({
    where: {
      status: "CONFIRMED",
      endAt: { lte: now },
    },
    data: {
      status: "NO_SHOW",
      noShowAt: now,
    },
  });

  const targetDate = dateStr || formatWibDate(now);
  const { openAt, closeAt } = operatingWindow(targetDate);

  const [bookings, setting] = await Promise.all([
    prisma.booking.findMany({
      where: {
        startAt: { gte: openAt, lte: addMinutes(closeAt, 6 * 60) },
      },
      orderBy: { startAt: "asc" },
      include: {
        user: { select: { name: true, phone: true } },
        unit: { select: { code: true, name: true, consoleType: true } },
        charges: { select: { amount: true } },
      },
    }),
    prisma.setting.findUnique({ where: { id: 1 }, select: { graceMinutes: true } }),
  ]);

  return {
    date: targetDate,
    graceMinutes: setting?.graceMinutes ?? 15,
    bookings,
  };
}

export async function getReceiptData(id: string) {
  const setting = await prisma.setting.findUnique({ where: { id: 1 } });
  const lounge = {
    name: setting?.loungeName ?? "PadDock Gaming Lounge",
    address: setting?.loungeAddress ?? "Jl. Arena Konsol No. 1",
    phone: setting?.loungePhone ?? "0812-0000-0000",
  };

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      user: { select: { name: true } },
      unit: { select: { code: true, name: true, consoleType: true } },
      charges: { orderBy: { createdAt: "asc" } },
      fnbOrders: {
        where: { status: "DELIVERED" },
        include: { items: true },
      },
      payments: {
        where: { status: "SETTLED" },
        orderBy: { settledAt: "asc" },
      },
    },
  });

  if (booking) {
    return { kind: "SESSION" as const, lounge, booking };
  }

  const fnbOrder = await prisma.fnbOrder.findUnique({
    where: { id },
    include: {
      items: true,
      payment: true,
    },
  });

  if (fnbOrder && fnbOrder.type === "COUNTER_SALE") {
    return { kind: "COUNTER" as const, lounge, fnbOrder };
  }

  throw new DomainError("NOT_FOUND", "Struk transaksi tidak ditemukan.");
}
