import { Prisma, UnitStatus } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  adjustStockSchema,
  setGameUnitsSchema,
  setUnitMaintenanceSchema,
  updateBusinessSettingsSchema,
  updateZoneMultiplierSchema,
  upsertDurationPackageSchema,
  upsertGameSchema,
  upsertMenuItemSchema,
  upsertPrepaidPackageSchema,
  upsertRateRulesSchema,
  upsertUnitSchema,
} from "@/server/validators/admin-catalog.validator";
import type { z } from "zod";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// ───────────────────────────── UNITS ─────────────────────────────

export async function listAdminUnits() {
  const [zones, units, games] = await Promise.all([
    prisma.zone.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.consoleUnit.findMany({
      orderBy: [{ zone: { sortOrder: "asc" } }, { gridRow: "asc" }, { gridCol: "asc" }, { code: "asc" }],
      include: {
        zone: { select: { id: true, code: true, name: true, roomCategory: true } },
        games: { select: { gameId: true } },
        _count: { select: { games: true } },
      },
    }),
    prisma.game.findMany({
      where: { isActive: true },
      orderBy: { title: "asc" },
      select: { id: true, title: true, slug: true },
    }),
  ]);
  return { zones, units, games };
}

export async function upsertUnit(actor: Actor, input: z.infer<typeof upsertUnitSchema>) {
  return prisma.$transaction(async (tx) => {
    const data = {
      code: input.code,
      name: input.name,
      zoneId: input.zoneId,
      consoleType: input.consoleType,
      displaySpec: input.displaySpec,
      capacity: input.capacity,
      includedControllers: input.includedControllers,
      maxExtraControllers: input.maxExtraControllers,
      gridRow: input.gridRow,
      gridCol: input.gridCol,
      notes: input.notes || null,
    };

    if (input.id) {
      const before = await tx.consoleUnit.findUnique({ where: { id: input.id } });
      if (!before) throw new DomainError("NOT_FOUND", "Unit tidak ditemukan.");
      const updated = await tx.consoleUnit.update({ where: { id: input.id }, data });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "UNIT_UPDATED",
          entityType: "ConsoleUnit",
          entityId: updated.id,
          before: before as unknown as Prisma.InputJsonValue,
          after: updated as unknown as Prisma.InputJsonValue,
        },
      });
      return updated;
    }

    const created = await tx.consoleUnit.create({ data });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UNIT_CREATED",
        entityType: "ConsoleUnit",
        entityId: created.id,
        after: created as unknown as Prisma.InputJsonValue,
      },
    });
    return created;
  });
}

export async function setUnitMaintenance(
  actor: Actor,
  input: z.infer<typeof setUnitMaintenanceSchema>,
) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const unit = await tx.consoleUnit.findUnique({ where: { id: input.unitId } });
    if (!unit || !unit.isActive) {
      throw new DomainError("NOT_FOUND", "Unit tidak ditemukan.");
    }

    if (input.maintenance) {
      const activeSession = await tx.booking.findFirst({
        where: { unitId: unit.id, status: "ACTIVE" },
        select: { id: true, code: true },
      });
      if (activeSession) {
        throw new DomainError(
          "INVALID_TRANSITION",
          `Tidak dapat mengaktifkan maintenance saat sesi ${activeSession.code} sedang ACTIVE.`,
        );
      }

      const [upcomingBookings, activeBlocks] = await Promise.all([
        tx.booking.findMany({
          where: {
            unitId: unit.id,
            endAt: { gt: now },
            OR: [
              { status: "CONFIRMED" },
              { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
            ],
          },
          select: { code: true, startAt: true, endAt: true, status: true },
          orderBy: { startAt: "asc" },
        }),
        tx.tournamentUnitBlock.findMany({
          where: {
            unitId: unit.id,
            endAt: { gt: now },
            tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
          },
          select: { startAt: true, endAt: true, tournament: { select: { title: true } } },
        }),
      ]);

      const totalAffected = upcomingBookings.length + activeBlocks.length;
      if (totalAffected > 0 && !input.confirm) {
        return {
          requiresConfirmation: true as const,
          affectedBookings: upcomingBookings.map((b) => ({
            code: b.code,
            startAt: b.startAt.toISOString(),
            status: b.status,
          })),
          affectedTournaments: activeBlocks.map((bl) => ({
            title: bl.tournament.title,
            startAt: bl.startAt.toISOString(),
          })),
        };
      }
    }

    const nextStatus = input.maintenance ? UnitStatus.MAINTENANCE : UnitStatus.ACTIVE;
    const updated = await tx.consoleUnit.update({
      where: { id: unit.id },
      data: {
        status: nextStatus,
        notes: input.maintenance ? input.notes ?? unit.notes : null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: input.maintenance ? "UNIT_MAINTENANCE_ON" : "UNIT_MAINTENANCE_OFF",
        entityType: "ConsoleUnit",
        entityId: unit.id,
        before: { status: unit.status, notes: unit.notes },
        after: { status: updated.status, notes: updated.notes },
        reason: input.notes ?? undefined,
      },
    });

    return { requiresConfirmation: false as const, unit: updated };
  });
}

export async function archiveUnit(actor: Actor, unitId: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const unit = await tx.consoleUnit.findUnique({ where: { id: unitId } });
    if (!unit || !unit.isActive) throw new DomainError("NOT_FOUND", "Unit tidak ditemukan.");

    const blockingBooking = await tx.booking.findFirst({
      where: {
        unitId,
        OR: [
          { status: "ACTIVE" },
          { status: "CONFIRMED", endAt: { gt: now } },
          { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
        ],
      },
      select: { code: true },
    });
    if (blockingBooking) {
      throw new DomainError(
        "INVALID_TRANSITION",
        `Unit tidak dapat diarsipkan karena masih terikat booking ${blockingBooking.code}.`,
      );
    }

    const blockingTournament = await tx.tournamentUnitBlock.findFirst({
      where: {
        unitId,
        endAt: { gt: now },
        tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
      },
      select: { tournament: { select: { title: true } } },
    });
    if (blockingTournament) {
      throw new DomainError(
        "INVALID_TRANSITION",
        `Unit masih diblok untuk turnamen ${blockingTournament.tournament.title}.`,
      );
    }

    await tx.consoleUnit.update({ where: { id: unitId }, data: { isActive: false } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UNIT_ARCHIVED",
        entityType: "ConsoleUnit",
        entityId: unitId,
        before: { code: unit.code, isActive: true },
        after: { code: unit.code, isActive: false },
      },
    });
  });
}

export async function restoreUnit(actor: Actor, unitId: string) {
  return prisma.$transaction(async (tx) => {
    const unit = await tx.consoleUnit.findUnique({ where: { id: unitId } });
    if (!unit || unit.isActive) {
      throw new DomainError("NOT_FOUND", "Unit arsip tidak ditemukan.");
    }

    await tx.consoleUnit.update({
      where: { id: unitId },
      data: { isActive: true, status: UnitStatus.ACTIVE },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UNIT_RESTORED",
        entityType: "ConsoleUnit",
        entityId: unitId,
        before: { code: unit.code, isActive: false },
        after: { code: unit.code, isActive: true, status: UnitStatus.ACTIVE },
      },
    });
  });
}

// ───────────────────────────── GAMES ─────────────────────────────

export async function listAdminGames() {
  const [games, units] = await Promise.all([
    prisma.game.findMany({
      orderBy: [{ isActive: "desc" }, { isPopular: "desc" }, { title: "asc" }],
      include: {
        units: {
          where: { unit: { isActive: true } },
          select: { unitId: true },
        },
      },
    }),
    prisma.consoleUnit.findMany({
      where: { isActive: true },
      orderBy: [{ zone: { sortOrder: "asc" } }, { gridRow: "asc" }, { gridCol: "asc" }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        consoleType: true,
        zone: { select: { name: true } },
      },
    }),
  ]);
  return { games, units };
}

export async function upsertGame(actor: Actor, input: z.infer<typeof upsertGameSchema>) {
  const slug = input.slug && input.slug.length >= 2 ? input.slug : slugify(input.title);
  return prisma.$transaction(async (tx) => {
    const data = {
      title: input.title,
      slug,
      genre: input.genre || null,
      coverUrl: input.coverUrl ? input.coverUrl : null,
      maxPlayers: input.maxPlayers ?? null,
      isPopular: input.isPopular,
    };

    if (input.isPopular) {
      const existingPopularCount = await tx.game.count({
        where: {
          isActive: true,
          isPopular: true,
          ...(input.id ? { id: { not: input.id } } : {}),
        },
      });
      const wasAlreadyPopular = input.id
        ? Boolean(
            (await tx.game.findUnique({ where: { id: input.id }, select: { isPopular: true } }))
              ?.isPopular,
          )
        : false;
      if (!wasAlreadyPopular && existingPopularCount >= 4) {
        throw new DomainError(
          "INVALID_TRANSITION",
          `Slot Game Populer di Beranda maksimal 4 game (saat ini ${existingPopularCount} aktif). Lepas centang game populer lain terlebih dahulu.`,
        );
      }
    }

    if (input.id) {
      const before = await tx.game.findUnique({ where: { id: input.id } });
      if (!before) throw new DomainError("NOT_FOUND", "Game tidak ditemukan.");
      const updated = await tx.game.update({ where: { id: input.id }, data });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "GAME_UPDATED",
          entityType: "Game",
          entityId: updated.id,
          before: before as unknown as Prisma.InputJsonValue,
          after: updated as unknown as Prisma.InputJsonValue,
        },
      });
      return updated;
    }

    const created = await tx.game.create({ data });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "GAME_CREATED",
        entityType: "Game",
        entityId: created.id,
        after: created as unknown as Prisma.InputJsonValue,
      },
    });
    return created;
  });
}

export async function setGameUnits(actor: Actor, input: z.infer<typeof setGameUnitsSchema>) {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({ where: { id: input.gameId } });
    if (!game || !game.isActive) throw new DomainError("NOT_FOUND", "Game tidak ditemukan.");

    const uniqueIds = Array.from(new Set(input.unitIds));
    await tx.unitGame.deleteMany({
      where: {
        gameId: input.gameId,
        ...(uniqueIds.length > 0 ? { unitId: { notIn: uniqueIds } } : {}),
      },
    });

    if (uniqueIds.length > 0) {
      await tx.unitGame.createMany({
        data: uniqueIds.map((unitId) => ({ gameId: input.gameId, unitId })),
        skipDuplicates: true,
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "GAME_UNITS_MAPPED",
        entityType: "Game",
        entityId: input.gameId,
        after: { unitCount: uniqueIds.length, unitIds: uniqueIds },
      },
    });
  });
}

export async function archiveGame(actor: Actor, gameId: string) {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({ where: { id: gameId } });
    if (!game || !game.isActive) throw new DomainError("NOT_FOUND", "Game tidak ditemukan.");
    await tx.game.update({ where: { id: gameId }, data: { isActive: false, isPopular: false } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "GAME_ARCHIVED",
        entityType: "Game",
        entityId: gameId,
        before: { title: game.title, isActive: true, isPopular: game.isPopular },
        after: { title: game.title, isActive: false, isPopular: false },
      },
    });
  });
}

export async function restoreGame(actor: Actor, gameId: string) {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({ where: { id: gameId } });
    if (!game || game.isActive) {
      throw new DomainError("NOT_FOUND", "Game arsip tidak ditemukan.");
    }
    await tx.game.update({ where: { id: gameId }, data: { isActive: true } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "GAME_RESTORED",
        entityType: "Game",
        entityId: gameId,
        before: { title: game.title, isActive: false },
        after: { title: game.title, isActive: true },
      },
    });
  });
}

// ───────────────────────────── PRICING & SETTINGS ─────────────────────────────

export async function getAdminPricingData() {
  const [zones, durationPackages, prepaidPackages, setting] = await Promise.all([
    prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      include: { rateRules: true },
    }),
    prisma.durationPackage.findMany({
      orderBy: [{ zone: { sortOrder: "asc" } }, { durationMinutes: "asc" }],
      include: { zone: { select: { id: true, name: true, code: true } } },
    }),
    prisma.prepaidPackage.findMany({
      orderBy: [{ sortOrder: "asc" }, { minutes: "asc" }],
    }),
    prisma.setting.findUnique({ where: { id: 1 } }),
  ]);

  return {
    zones: zones.map((z) => ({
      id: z.id,
      code: z.code,
      name: z.name,
      roomCategory: z.roomCategory,
      balanceMultiplier: Number(z.balanceMultiplier),
      weekdayRate: z.rateRules.find((r) => r.dayType === "WEEKDAY")?.hourlyRate ?? 0,
      weekendRate: z.rateRules.find((r) => r.dayType === "WEEKEND")?.hourlyRate ?? 0,
    })),
    durationPackages,
    prepaidPackages,
    setting,
  };
}

export async function upsertRateRules(actor: Actor, input: z.infer<typeof upsertRateRulesSchema>) {
  return prisma.$transaction(async (tx) => {
    for (const rule of input.rules) {
      await tx.rateRule.upsert({
        where: { zoneId_dayType: { zoneId: rule.zoneId, dayType: rule.dayType } },
        update: { hourlyRate: rule.hourlyRate },
        create: rule,
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "RATE_RULES_UPDATED",
        entityType: "RateRule",
        entityId: "matrix",
        after: input.rules as unknown as Prisma.InputJsonValue,
      },
    });
  });
}

export async function upsertDurationPackage(
  actor: Actor,
  input: z.infer<typeof upsertDurationPackageSchema>,
) {
  const fixedStartTime =
    input.fixedStartTime && input.fixedStartTime.trim().length > 0
      ? input.fixedStartTime.trim()
      : null;

  return prisma.$transaction(async (tx) => {
    const data = {
      name: input.name,
      zoneId: input.zoneId,
      dayRule: input.dayRule,
      durationMinutes: input.durationMinutes,
      price: input.price,
      fixedStartTime,
      isOvernight: input.isOvernight,
      isActive: input.isActive,
    };

    const saved = input.id
      ? await tx.durationPackage.update({ where: { id: input.id }, data })
      : await tx.durationPackage.create({ data });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: input.id ? "DURATION_PACKAGE_UPDATED" : "DURATION_PACKAGE_CREATED",
        entityType: "DurationPackage",
        entityId: saved.id,
        after: saved as unknown as Prisma.InputJsonValue,
      },
    });
    return saved;
  });
}

export async function upsertPrepaidPackage(
  actor: Actor,
  input: z.infer<typeof upsertPrepaidPackageSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const data = {
      name: input.name,
      minutes: input.minutes,
      price: input.price,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    };

    const saved = input.id
      ? await tx.prepaidPackage.update({ where: { id: input.id }, data })
      : await tx.prepaidPackage.create({ data });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: input.id ? "PREPAID_PACKAGE_UPDATED" : "PREPAID_PACKAGE_CREATED",
        entityType: "PrepaidPackage",
        entityId: saved.id,
        after: saved as unknown as Prisma.InputJsonValue,
      },
    });
    return saved;
  });
}

export async function updateZoneMultiplier(
  actor: Actor,
  input: z.infer<typeof updateZoneMultiplierSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.zone.findUnique({ where: { id: input.zoneId } });
    if (!before) throw new DomainError("NOT_FOUND", "Zona tidak ditemukan.");

    const updated = await tx.zone.update({
      where: { id: input.zoneId },
      data: { balanceMultiplier: input.balanceMultiplier.toFixed(2) },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ZONE_MULTIPLIER_UPDATED",
        entityType: "Zone",
        entityId: updated.id,
        before: { balanceMultiplier: Number(before.balanceMultiplier) },
        after: { balanceMultiplier: Number(updated.balanceMultiplier) },
      },
    });
    return updated;
  });
}

export async function updateBusinessSettings(
  actor: Actor,
  input: z.infer<typeof updateBusinessSettingsSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.setting.findUnique({ where: { id: 1 } });
    const updated = await tx.setting.upsert({
      where: { id: 1 },
      update: input,
      create: { id: 1, ...input },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SETTINGS_UPDATED",
        entityType: "Setting",
        entityId: "1",
        before: (before ?? {}) as unknown as Prisma.InputJsonValue,
        after: updated as unknown as Prisma.InputJsonValue,
      },
    });
    return updated;
  });
}

// ───────────────────────────── F&B MENU ─────────────────────────────

export async function listAdminMenuItems() {
  return prisma.menuItem.findMany({
    orderBy: [{ isActive: "desc" }, { category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function upsertMenuItem(actor: Actor, input: z.infer<typeof upsertMenuItemSchema>) {
  return prisma.$transaction(async (tx) => {
    if (input.isControllerAddon && input.category !== "ADDON") {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Item ekstra stik wajib memiliki kategori ADDON.",
      );
    }

    const data = {
      name: input.name,
      category: input.category,
      price: input.price,
      stock: input.category === "ADDON" ? null : input.stock,
      isControllerAddon: input.isControllerAddon,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    };

    if (input.id) {
      const before = await tx.menuItem.findUnique({ where: { id: input.id } });
      if (!before) throw new DomainError("NOT_FOUND", "Item menu tidak ditemukan.");
      const updated = await tx.menuItem.update({ where: { id: input.id }, data });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "MENU_ITEM_UPDATED",
          entityType: "MenuItem",
          entityId: updated.id,
          before: before as unknown as Prisma.InputJsonValue,
          after: updated as unknown as Prisma.InputJsonValue,
        },
      });
      return updated;
    }

    const created = await tx.menuItem.create({ data });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "MENU_ITEM_CREATED",
        entityType: "MenuItem",
        entityId: created.id,
        after: created as unknown as Prisma.InputJsonValue,
      },
    });
    return created;
  });
}

export async function adjustMenuItemStock(
  actor: Actor,
  input: z.infer<typeof adjustStockSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const item = await tx.menuItem.findUnique({ where: { id: input.menuItemId } });
    if (!item || !item.isActive) {
      throw new DomainError("NOT_FOUND", "Item menu tidak ditemukan.");
    }
    if (item.stock === null) {
      throw new DomainError("VALIDATION_ERROR", "Item ini tidak melacak stok.");
    }

    const nextStock = item.stock + input.delta;
    if (nextStock < 0) {
      throw new DomainError(
        "INSUFFICIENT_STOCK",
        `Stok tidak boleh negatif (stok saat ini: ${item.stock}).`,
      );
    }

    const updated = await tx.menuItem.update({
      where: { id: item.id },
      data: { stock: nextStock },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "MENU_STOCK_ADJUSTED",
        entityType: "MenuItem",
        entityId: item.id,
        before: { stock: item.stock },
        after: { stock: updated.stock, delta: input.delta },
        reason: input.note,
      },
    });

    return updated;
  });
}

export async function archiveMenuItem(actor: Actor, menuItemId: string) {
  return prisma.$transaction(async (tx) => {
    const item = await tx.menuItem.findUnique({ where: { id: menuItemId } });
    if (!item || !item.isActive) throw new DomainError("NOT_FOUND", "Item menu tidak ditemukan.");
    if (item.isControllerAddon) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Tarif ekstra stik aktif tidak dapat diarsipkan.",
      );
    }
    await tx.menuItem.update({ where: { id: menuItemId }, data: { isActive: false } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "MENU_ITEM_ARCHIVED",
        entityType: "MenuItem",
        entityId: menuItemId,
        before: { name: item.name, isActive: true },
        after: { name: item.name, isActive: false },
      },
    });
  });
}
