import type { ConsoleType, RoomCategory } from "@prisma/client";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, dayTypeOf, formatWibDate, operatingWindow } from "@/lib/time";

export type LiveUnitStatus = "AVAILABLE" | "IN_SESSION" | "BOOKED_SOON" | "MAINTENANCE";

export interface FloorPlanUnitDto {
  code: string;
  name: string;
  consoleType: ConsoleType;
  displaySpec: string;
  capacity: number;
  includedControllers: number;
  maxExtraControllers: number;
  gridRow: number;
  gridCol: number;
  liveStatus: LiveUnitStatus;
  occupancyReason: "SESSION" | "TOURNAMENT" | null;
  estimatedEndAt: string | null;
  isOvertime: boolean;
  nextStartAt: string | null;
  games: Array<{ slug: string; title: string }>;
  matchesFilter: boolean;
}

export interface FloorPlanZoneDto {
  code: string;
  name: string;
  roomCategory: RoomCategory;
  todayHourlyRate: number;
  todayDayType: "WEEKDAY" | "WEEKEND";
  availableCount: number;
  totalCount: number;
  units: FloorPlanUnitDto[];
}

export interface FloorPlanPayload {
  serverNow: string;
  summary: {
    available: number;
    total: number;
    byZone: Record<string, number>;
  };
  gamesCatalog: Array<{ slug: string; title: string; unitCount: number }>;
  zones: FloorPlanZoneDto[];
}

export interface UnitTimelineSegment {
  startAt: string;
  endAt: string;
  kind: "BOOKING" | "TOURNAMENT";
  label?: string;
}

export interface UnitDetailPayload {
  serverNow: string;
  date: string;
  openTime: string;
  closeTime: string;
  overnightEndTime: string;
  hasOvernight: boolean;
  unit: {
    code: string;
    name: string;
    zoneCode: string;
    zoneName: string;
    roomCategory: RoomCategory;
    consoleType: ConsoleType;
    liveStatus: LiveUnitStatus;
    displaySpec: string;
    capacity: number;
    includedControllers: number;
    maxExtraControllers: number;
    notes: string | null;
    todayHourlyRate: number;
    todayDayType: "WEEKDAY" | "WEEKEND";
    games: Array<{
      slug: string;
      title: string;
      genre: string | null;
      coverUrl: string | null;
      maxPlayers: number | null;
    }>;
  };
  segments: UnitTimelineSegment[];
}

export interface FloorPlanFilterInput {
  console?: ConsoleType;
  room?: RoomCategory;
  game?: string;
  availableOnly?: boolean;
}

function computeLiveStatus(params: {
  unitStatus: "ACTIVE" | "MAINTENANCE";
  now: Date;
  bookedSoonMinutes: number;
  bookings: Array<{ status: string; startAt: Date; endAt: Date }>;
  blocks: Array<{ startAt: Date; endAt: Date }>;
}): {
  liveStatus: LiveUnitStatus;
  occupancyReason: "SESSION" | "TOURNAMENT" | null;
  estimatedEndAt: Date | null;
  isOvertime: boolean;
  nextStartAt: Date | null;
} {
  const { unitStatus, now, bookedSoonMinutes, bookings, blocks } = params;

  if (unitStatus === "MAINTENANCE") {
    return {
      liveStatus: "MAINTENANCE",
      occupancyReason: null,
      estimatedEndAt: null,
      isOvertime: false,
      nextStartAt: null,
    };
  }

  const activeBooking = bookings.find((b) => b.status === "ACTIVE");
  const activeBlock = blocks.find((bl) => bl.startAt <= now && bl.endAt > now);

  // Upcoming bookings/blocks (non-ACTIVE) for nextStartAt
  const upcomingStarts: Date[] = [];
  for (const b of bookings) {
    if (b.status !== "ACTIVE" && b.endAt > now) {
      upcomingStarts.push(b.startAt);
    }
  }
  for (const bl of blocks) {
    if (bl.startAt > now) {
      upcomingStarts.push(bl.startAt);
    }
  }
  upcomingStarts.sort((a, b) => a.getTime() - b.getTime());
  const nextStartAt = upcomingStarts[0] ?? null;

  if (activeBooking) {
    return {
      liveStatus: "IN_SESSION",
      occupancyReason: "SESSION",
      estimatedEndAt: activeBooking.endAt,
      isOvertime: now > activeBooking.endAt,
      nextStartAt,
    };
  }

  if (activeBlock) {
    return {
      liveStatus: "IN_SESSION",
      occupancyReason: "TOURNAMENT",
      estimatedEndAt: activeBlock.endAt,
      isOvertime: false,
      nextStartAt,
    };
  }

  const soonCutoff = addMinutes(now, bookedSoonMinutes);
  const soonBooking = bookings.find(
    (b) => b.status !== "ACTIVE" && b.endAt > now && b.startAt <= soonCutoff,
  );
  const soonBlock = blocks.find((bl) => bl.endAt > now && bl.startAt <= soonCutoff);

  if (soonBooking || soonBlock) {
    return {
      liveStatus: "BOOKED_SOON",
      occupancyReason: null,
      estimatedEndAt: null,
      isOvertime: false,
      nextStartAt,
    };
  }

  return {
    liveStatus: "AVAILABLE",
    occupancyReason: null,
    estimatedEndAt: null,
    isOvertime: false,
    nextStartAt,
  };
}

export async function getFloorPlanData(
  filters: FloorPlanFilterInput = {},
  now = new Date(),
): Promise<FloorPlanPayload> {
  const todayDayType = dayTypeOf(now);
  const lookaheadEnd = addMinutes(now, 24 * 60);

  const [setting, zones, activeGames] = await Promise.all([
    prisma.setting.findUnique({ where: { id: 1 }, select: { bookedSoonMinutes: true } }),
    prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        roomCategory: true,
        rateRules: {
          where: { dayType: todayDayType },
          select: { hourlyRate: true },
        },
        units: {
          where: { isActive: true },
          orderBy: [{ gridRow: "asc" }, { gridCol: "asc" }, { code: "asc" }],
          select: {
            id: true,
            code: true,
            name: true,
            consoleType: true,
            status: true,
            displaySpec: true,
            capacity: true,
            includedControllers: true,
            maxExtraControllers: true,
            gridRow: true,
            gridCol: true,
            games: {
              where: { game: { isActive: true } },
              select: {
                game: { select: { slug: true, title: true } },
              },
              orderBy: { game: { title: "asc" } },
            },
            bookings: {
              where: {
                OR: [
                  { status: "ACTIVE" },
                  {
                    status: "CONFIRMED",
                    endAt: { gt: now },
                    startAt: { lt: lookaheadEnd },
                  },
                  {
                    status: "PENDING_PAYMENT",
                    expiresAt: { gt: now },
                    endAt: { gt: now },
                    startAt: { lt: lookaheadEnd },
                  },
                ],
              },
              select: { status: true, startAt: true, endAt: true },
            },
            tournamentBlocks: {
              where: {
                endAt: { gt: now },
                startAt: { lt: lookaheadEnd },
                tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
              },
              select: { startAt: true, endAt: true },
            },
          },
        },
      },
    }),
    prisma.game.findMany({
      where: { isActive: true },
      orderBy: [{ isPopular: "desc" }, { title: "asc" }],
      select: {
        slug: true,
        title: true,
        _count: {
          select: { units: { where: { unit: { isActive: true } } } },
        },
      },
    }),
  ]);

  const bookedSoonMinutes = setting?.bookedSoonMinutes ?? 60;
  let totalAvailable = 0;
  let totalUnits = 0;
  const byZone: Record<string, number> = {};

  const zoneDtos: FloorPlanZoneDto[] = zones.map((zone) => {
    let zoneAvailable = 0;

    const unitDtos: FloorPlanUnitDto[] = zone.units.map((u) => {
      const live = computeLiveStatus({
        unitStatus: u.status,
        now,
        bookedSoonMinutes,
        bookings: u.bookings,
        blocks: u.tournamentBlocks,
      });

      if (live.liveStatus === "AVAILABLE") {
        zoneAvailable += 1;
        totalAvailable += 1;
      }
      totalUnits += 1;

      const unitGames = u.games.map((g) => g.game);
      const matchesConsole = !filters.console || u.consoleType === filters.console;
      const matchesRoom = !filters.room || zone.roomCategory === filters.room;
      const matchesGame = !filters.game || unitGames.some((g) => g.slug === filters.game);
      const matchesAvailable = !filters.availableOnly || live.liveStatus === "AVAILABLE";

      return {
        code: u.code,
        name: u.name,
        consoleType: u.consoleType,
        displaySpec: u.displaySpec,
        capacity: u.capacity,
        includedControllers: u.includedControllers,
        maxExtraControllers: u.maxExtraControllers,
        gridRow: u.gridRow,
        gridCol: u.gridCol,
        liveStatus: live.liveStatus,
        occupancyReason: live.occupancyReason,
        estimatedEndAt: live.estimatedEndAt ? live.estimatedEndAt.toISOString() : null,
        isOvertime: live.isOvertime,
        nextStartAt: live.nextStartAt ? live.nextStartAt.toISOString() : null,
        games: unitGames,
        matchesFilter: matchesConsole && matchesRoom && matchesGame && matchesAvailable,
      };
    });

    byZone[zone.code] = zoneAvailable;

    return {
      code: zone.code,
      name: zone.name,
      roomCategory: zone.roomCategory,
      todayHourlyRate: zone.rateRules[0]?.hourlyRate ?? 0,
      todayDayType,
      availableCount: zoneAvailable,
      totalCount: unitDtos.length,
      units: unitDtos,
    };
  });

  return {
    serverNow: now.toISOString(),
    summary: {
      available: totalAvailable,
      total: totalUnits,
      byZone,
    },
    gamesCatalog: activeGames.map((g) => ({
      slug: g.slug,
      title: g.title,
      unitCount: g._count.units,
    })),
    zones: zoneDtos,
  };
}

export async function getUnitDetailAndTimeline(
  code: string,
  dateStr?: string,
  now = new Date(),
): Promise<UnitDetailPayload> {
  const targetDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : formatWibDate(now);
  const setting = await prisma.setting.findUnique({
    where: { id: 1 },
    select: {
      openTime: true,
      closeTime: true,
      overnightEndTime: true,
      bookedSoonMinutes: true,
    },
  });

  const openTime = setting?.openTime ?? "10:00";
  const closeTime = setting?.closeTime ?? "24:00";
  const overnightEndTime = setting?.overnightEndTime ?? "06:00";
  const { openAt, closeAt } = operatingWindow(targetDate, openTime, closeTime);
  const extendedEnd = addMinutes(closeAt, 6 * 60);
  const targetDayType = dayTypeOf(openAt);

  const unit = await prisma.consoleUnit.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      name: true,
      consoleType: true,
      status: true,
      isActive: true,
      displaySpec: true,
      capacity: true,
      includedControllers: true,
      maxExtraControllers: true,
      notes: true,
      zone: {
        select: {
          code: true,
          name: true,
          roomCategory: true,
          rateRules: {
            where: { dayType: targetDayType },
            select: { hourlyRate: true },
          },
        },
      },
      games: {
        where: { game: { isActive: true } },
        orderBy: { game: { title: "asc" } },
        select: {
          game: {
            select: { slug: true, title: true, genre: true, coverUrl: true, maxPlayers: true },
          },
        },
      },
      bookings: {
        where: {
          startAt: { lt: extendedEnd },
          endAt: { gt: openAt },
          OR: [
            { status: { in: ["CONFIRMED", "ACTIVE"] } },
            { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
          ],
        },
        orderBy: { startAt: "asc" },
        select: { status: true, startAt: true, endAt: true },
      },
      tournamentBlocks: {
        where: {
          startAt: { lt: extendedEnd },
          endAt: { gt: openAt },
          tournament: { status: { in: ["OPEN_REGISTRATION", "ONGOING"] } },
        },
        orderBy: { startAt: "asc" },
        select: {
          startAt: true,
          endAt: true,
          tournament: { select: { title: true } },
        },
      },
    },
  });

  if (!unit || !unit.isActive) {
    throw new DomainError("NOT_FOUND", "Unit konsol tidak ditemukan.");
  }

  const live = computeLiveStatus({
    unitStatus: unit.status,
    now,
    bookedSoonMinutes: setting?.bookedSoonMinutes ?? 60,
    bookings: unit.bookings,
    blocks: unit.tournamentBlocks,
  });

  const segments: UnitTimelineSegment[] = [
    ...unit.bookings.map((b) => ({
      startAt: b.startAt.toISOString(),
      endAt: (b.status === "ACTIVE" && now > b.endAt ? now : b.endAt).toISOString(),
      kind: "BOOKING" as const,
    })),
    ...unit.tournamentBlocks.map((bl) => ({
      startAt: bl.startAt.toISOString(),
      endAt: bl.endAt.toISOString(),
      kind: "TOURNAMENT" as const,
      label: bl.tournament.title,
    })),
  ].sort((a, b) => a.startAt.localeCompare(b.startAt));

  const hasOvernight = segments.some((s) => new Date(s.endAt) > closeAt);

  return {
    serverNow: now.toISOString(),
    date: targetDate,
    openTime,
    closeTime,
    overnightEndTime,
    hasOvernight,
    unit: {
      code: unit.code,
      name: unit.name,
      zoneCode: unit.zone.code,
      zoneName: unit.zone.name,
      roomCategory: unit.zone.roomCategory,
      consoleType: unit.consoleType,
      liveStatus: live.liveStatus,
      displaySpec: unit.displaySpec,
      capacity: unit.capacity,
      includedControllers: unit.includedControllers,
      maxExtraControllers: unit.maxExtraControllers,
      notes: unit.notes,
      todayHourlyRate: unit.zone.rateRules[0]?.hourlyRate ?? 0,
      todayDayType: targetDayType,
      games: unit.games.map((g) => g.game),
    },
    segments,
  };
}

export async function getLoungeFooterInfo() {
  const setting = await prisma.setting.findUnique({
    where: { id: 1 },
    select: {
      loungeName: true,
      loungeAddress: true,
      loungePhone: true,
      openTime: true,
      closeTime: true,
    },
  });

  return {
    loungeName: setting?.loungeName ?? "PadDock Gaming Lounge",
    loungeAddress: setting?.loungeAddress ?? "Jl. Kemang Raya No. 48, Jakarta Selatan",
    loungePhone: setting?.loungePhone ?? "021-7991-4800",
    openHours: `${setting?.openTime ?? "10:00"}–${setting?.closeTime ?? "24:00"} WIB`,
  };
}

export async function getLandingData(now = new Date()) {
  const [floorPlan, zonesPricing, popularGames, upcomingTournament, setting, prepaidPackages] =
    await Promise.all([
    getFloorPlanData({}, now),
    prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        code: true,
        name: true,
        roomCategory: true,
        rateRules: { select: { dayType: true, hourlyRate: true } },
        durationPackages: {
          where: { isActive: true },
          orderBy: { durationMinutes: "asc" },
          select: {
            id: true,
            name: true,
            durationMinutes: true,
            price: true,
            fixedStartTime: true,
            isOvernight: true,
          },
        },
      },
    }),
    prisma.game.findMany({
      where: { isActive: true, isPopular: true },
      orderBy: { title: "asc" },
      take: 8,
      select: {
        slug: true,
        title: true,
        genre: true,
        coverUrl: true,
        _count: { select: { units: { where: { unit: { isActive: true } } } } },
      },
    }),
    prisma.tournament.findFirst({
      where: { status: "OPEN_REGISTRATION", startAt: { gt: now } },
      orderBy: { startAt: "asc" },
      select: {
        id: true,
        title: true,
        startAt: true,
        registrationClosedAt: true,
        capacity: true,
        entryFee: true,
        game: { select: { title: true, coverUrl: true } },
        registrations: {
          where: {
            OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }],
          },
          select: { id: true },
        },
      },
    }),
    prisma.setting.findUnique({
      where: { id: 1 },
      select: {
        loungeName: true,
        loungeAddress: true,
        loungePhone: true,
        openTime: true,
        closeTime: true,
      },
    }),
    prisma.prepaidPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { minutes: "asc" }],
      take: 3,
      select: { id: true, name: true, minutes: true, price: true },
    }),
  ]);

  return {
    loungeName: setting?.loungeName ?? "PadDock Gaming Lounge",
    loungeAddress: setting?.loungeAddress ?? "Jl. Arena Konsol No. 1",
    loungePhone: setting?.loungePhone ?? "0812-0000-0000",
    openHours: `${setting?.openTime ?? "10:00"}–${setting?.closeTime ?? "24:00"} WIB`,
    summary: floorPlan.summary,
    liveZones: floorPlan.zones,
    zonesPricing: zonesPricing.map((z) => ({
      code: z.code,
      name: z.name,
      roomCategory: z.roomCategory,
      weekdayRate: z.rateRules.find((r) => r.dayType === "WEEKDAY")?.hourlyRate ?? 0,
      weekendRate: z.rateRules.find((r) => r.dayType === "WEEKEND")?.hourlyRate ?? 0,
      packages: z.durationPackages,
    })),
    popularGames: popularGames.map((g) => ({
      slug: g.slug,
      title: g.title,
      genre: g.genre,
      coverUrl: g.coverUrl,
      unitCount: g._count.units,
    })),
    totalGamesCount: floorPlan.gamesCatalog.length,
    prepaidPackages,
    upcomingTournament: upcomingTournament
      ? {
          id: upcomingTournament.id,
          title: upcomingTournament.title,
          gameTitle: upcomingTournament.game.title,
          gameCoverUrl: upcomingTournament.game.coverUrl,
          startAt: upcomingTournament.startAt.toISOString(),
          registrationClosedAt: (
            upcomingTournament.registrationClosedAt ?? upcomingTournament.startAt
          ).toISOString(),
          capacity: upcomingTournament.capacity,
          filledSlots: upcomingTournament.registrations.length,
          entryFee: upcomingTournament.entryFee,
        }
      : null,
  };
}
