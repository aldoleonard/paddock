import {
  BookingSource,
  BookingStatus,
  BracketSlot,
  ConsoleType,
  DayType,
  LedgerType,
  MatchStatus,
  MenuCategory,
  PackageDayRule,
  PaymentPlan,
  PrismaClient,
  RegistrationPayment,
  RegistrationStatus,
  Role,
  RoomCategory,
  ShiftStatus,
  TournamentStatus,
  UnitStatus,
  WinReason,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { addMinutes, dayTypeOf, floorToSlot } from "../src/lib/time";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("paddock123", 10);

  // 1) Singleton Business Settings
  await prisma.setting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      loungeName: "PadDock Gaming Lounge",
      loungeAddress: "Jl. Kemang Raya No. 48, Jakarta Selatan",
      loungePhone: "021-7991-4800",
      openTime: "10:00",
      closeTime: "24:00",
      overnightEndTime: "06:00",
      slotGranularityMinutes: 30,
      minBookingMinutes: 60,
      minWalkInMinutes: 30,
      maxBookingDaysAhead: 7,
      holdMinutes: 15,
      maxActiveHoldsPerUser: 2,
      dpPercent: 50,
      cancelCutoffHours: 2,
      graceMinutes: 15,
      earlyCheckInMinutes: 10,
      bookedSoonMinutes: 60,
      warningMinutes: 10,
      overtimeGraceMinutes: 5,
      overtimeBlockMinutes: 15,
    },
  });

  // 2) Demo & Supporting Accounts
  const demoUsers = [
    {
      email: "customer@paddock.test",
      name: "Dimas Pratama",
      phone: "6281234567801",
      role: Role.CUSTOMER,
    },
    {
      email: "operator@paddock.test",
      name: "Sari Wulandari",
      phone: "6281234567802",
      role: Role.OPERATOR,
    },
    {
      email: "admin@paddock.test",
      name: "Hendra Gunawan",
      phone: "6281234567803",
      role: Role.ADMIN,
    },
    {
      email: "rina.kusuma@paddock.test",
      name: "Rina Kusuma",
      phone: "6281234567811",
      role: Role.CUSTOMER,
    },
    {
      email: "budi.santoso@paddock.test",
      name: "Budi Santoso",
      phone: "6281234567812",
      role: Role.CUSTOMER,
    },
    {
      email: "fajar.nugroho@paddock.test",
      name: "Fajar Nugroho",
      phone: "6281234567813",
      role: Role.CUSTOMER,
    },
    {
      email: "nabila.putri@paddock.test",
      name: "Nabila Putri",
      phone: "6281234567814",
      role: Role.CUSTOMER,
    },
    {
      email: "rehan.maulana@paddock.test",
      name: "Rehan Maulana",
      phone: "6281234567815",
      role: Role.CUSTOMER,
    },
  ];

  const userByEmail = new Map<string, { id: string; email: string }>();
  for (const u of demoUsers) {
    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, phone: u.phone, role: u.role, isActive: true },
      create: { ...u, passwordHash },
      select: { id: true, email: true },
    });
    userByEmail.set(saved.email, saved);
  }

  const demoCustomer = userByEmail.get("customer@paddock.test")!;
  const demoOperator = userByEmail.get("operator@paddock.test")!;

  // 3) Zones
  const zoneDefs = [
    {
      code: "REG_PS4",
      name: "Regular PS4",
      roomCategory: RoomCategory.REGULAR,
      balanceMultiplier: "1.00",
      sortOrder: 1,
    },
    {
      code: "REG_PS5",
      name: "Regular PS5",
      roomCategory: RoomCategory.REGULAR,
      balanceMultiplier: "1.00",
      sortOrder: 2,
    },
    {
      code: "VIP",
      name: "VIP Room",
      roomCategory: RoomCategory.VIP,
      balanceMultiplier: "2.00",
      sortOrder: 3,
    },
  ];

  const zoneByCode = new Map<string, { id: string; code: string }>();
  for (const z of zoneDefs) {
    const saved = await prisma.zone.upsert({
      where: { code: z.code },
      update: {
        name: z.name,
        roomCategory: z.roomCategory,
        balanceMultiplier: z.balanceMultiplier,
        sortOrder: z.sortOrder,
      },
      create: z,
      select: { id: true, code: true },
    });
    zoneByCode.set(saved.code, saved);
  }

  const regPs4Zone = zoneByCode.get("REG_PS4")!;
  const regPs5Zone = zoneByCode.get("REG_PS5")!;
  const vipZone = zoneByCode.get("VIP")!;

  // 4) Console Units (15 units across 3 zones, 1 MAINTENANCE)
  const unitDefs = [
    // Regular PS4 (6 units)
    ...Array.from({ length: 6 }, (_, i) => ({
      code: `PS4-0${i + 1}`,
      name: `PS4 Bay 0${i + 1}`,
      zoneId: regPs4Zone.id,
      consoleType: ConsoleType.PS4,
      status: i === 5 ? UnitStatus.MAINTENANCE : UnitStatus.ACTIVE,
      displaySpec: 'TV 43" Full HD 60Hz',
      capacity: 2,
      includedControllers: 2,
      maxExtraControllers: 2,
      gridRow: Math.floor(i / 3) + 1,
      gridCol: (i % 3) + 1,
      notes: i === 5 ? "Servis port HDMI" : null,
    })),
    // Regular PS5 (6 units)
    ...Array.from({ length: 6 }, (_, i) => ({
      code: `PS5-0${i + 1}`,
      name: `PS5 Bay 0${i + 1}`,
      zoneId: regPs5Zone.id,
      consoleType: ConsoleType.PS5,
      status: UnitStatus.ACTIVE,
      displaySpec: 'TV 55" 4K HDR 120Hz',
      capacity: 2,
      includedControllers: 2,
      maxExtraControllers: 2,
      gridRow: Math.floor(i / 3) + 1,
      gridCol: (i % 3) + 1,
      notes: null,
    })),
    // VIP Room (3 units)
    ...Array.from({ length: 3 }, (_, i) => ({
      code: `VIP-0${i + 1}`,
      name: `VIP Room 0${i + 1}`,
      zoneId: vipZone.id,
      consoleType: ConsoleType.PS5,
      status: UnitStatus.ACTIVE,
      displaySpec: 'OLED 65" 4K HDR 120Hz + Soundbar',
      capacity: 4,
      includedControllers: 2,
      maxExtraControllers: 2,
      gridRow: 1,
      gridCol: i + 1,
      notes: "Ruangan privat AC & sofa",
    })),
  ];

  const unitByCode = new Map<string, { id: string; code: string; consoleType: ConsoleType }>();
  for (const u of unitDefs) {
    const saved = await prisma.consoleUnit.upsert({
      where: { code: u.code },
      update: {
        name: u.name,
        zoneId: u.zoneId,
        consoleType: u.consoleType,
        status: u.status,
        displaySpec: u.displaySpec,
        capacity: u.capacity,
        includedControllers: u.includedControllers,
        maxExtraControllers: u.maxExtraControllers,
        gridRow: u.gridRow,
        gridCol: u.gridCol,
        notes: u.notes,
        isActive: true,
      },
      create: u,
      select: { id: true, code: true, consoleType: true },
    });
    unitByCode.set(saved.code, saved);
  }

  // 5) Games & UnitGame Mapping
  const gameDefs = [
    { slug: "ea-fc-27", title: "EA SPORTS FC 27", genre: "Sports", maxPlayers: 4, isPopular: true, ps5Only: false },
    { slug: "tekken-8", title: "Tekken 8", genre: "Fighting", maxPlayers: 2, isPopular: true, ps5Only: true },
    { slug: "nba-2k26", title: "NBA 2K26", genre: "Sports", maxPlayers: 4, isPopular: true, ps5Only: false },
    { slug: "efootball", title: "eFootball", genre: "Sports", maxPlayers: 4, isPopular: true, ps5Only: false },
    { slug: "gta-v", title: "GTA V", genre: "Action", maxPlayers: 1, isPopular: true, ps5Only: false },
    { slug: "gran-turismo-7", title: "Gran Turismo 7", genre: "Racing", maxPlayers: 2, isPopular: true, ps5Only: false },
    { slug: "mortal-kombat-1", title: "Mortal Kombat 1", genre: "Fighting", maxPlayers: 2, isPopular: false, ps5Only: true },
    { slug: "street-fighter-6", title: "Street Fighter 6", genre: "Fighting", maxPlayers: 2, isPopular: false, ps5Only: false },
    { slug: "spider-man-2", title: "Marvel's Spider-Man 2", genre: "Action", maxPlayers: 1, isPopular: true, ps5Only: true },
    { slug: "god-of-war-ragnarok", title: "God of War Ragnarök", genre: "Action", maxPlayers: 1, isPopular: false, ps5Only: false },
    { slug: "it-takes-two", title: "It Takes Two", genre: "Co-Op", maxPlayers: 2, isPopular: false, ps5Only: false },
    { slug: "overcooked-2", title: "Overcooked! 2", genre: "Party", maxPlayers: 4, isPopular: false, ps5Only: false },
  ];

  for (const g of gameDefs) {
    const savedGame = await prisma.game.upsert({
      where: { slug: g.slug },
      update: { title: g.title, genre: g.genre, maxPlayers: g.maxPlayers, isPopular: g.isPopular, isActive: true },
      create: {
        slug: g.slug,
        title: g.title,
        genre: g.genre,
        maxPlayers: g.maxPlayers,
        isPopular: g.isPopular,
      },
      select: { id: true },
    });

    for (const unit of unitByCode.values()) {
      if (g.ps5Only && unit.consoleType === ConsoleType.PS4) continue;
      await prisma.unitGame.upsert({
        where: { unitId_gameId: { unitId: unit.id, gameId: savedGame.id } },
        update: {},
        create: { unitId: unit.id, gameId: savedGame.id },
      });
    }
  }

  // 6) Rate Rules (WEEKDAY / WEEKEND per zone)
  const rates = [
    { zoneId: regPs4Zone.id, dayType: DayType.WEEKDAY, hourlyRate: 8_000 },
    { zoneId: regPs4Zone.id, dayType: DayType.WEEKEND, hourlyRate: 10_000 },
    { zoneId: regPs5Zone.id, dayType: DayType.WEEKDAY, hourlyRate: 12_000 },
    { zoneId: regPs5Zone.id, dayType: DayType.WEEKEND, hourlyRate: 15_000 },
    { zoneId: vipZone.id, dayType: DayType.WEEKDAY, hourlyRate: 25_000 },
    { zoneId: vipZone.id, dayType: DayType.WEEKEND, hourlyRate: 30_000 },
  ];
  for (const r of rates) {
    await prisma.rateRule.upsert({
      where: { zoneId_dayType: { zoneId: r.zoneId, dayType: r.dayType } },
      update: { hourlyRate: r.hourlyRate },
      create: r,
    });
  }

  // 7) Duration Packages (Paket 3 Jam & Paket Begadang)
  const durationPackages = [
    { id: "pkg-ps4-3h", name: "Paket 3 Jam PS4", zoneId: regPs4Zone.id, dayRule: PackageDayRule.ANY, durationMinutes: 180, price: 21_000, fixedStartTime: null, isOvernight: false },
    { id: "pkg-ps4-night", name: "Paket Begadang PS4", zoneId: regPs4Zone.id, dayRule: PackageDayRule.ANY, durationMinutes: 480, price: 45_000, fixedStartTime: "22:00", isOvernight: true },
    { id: "pkg-ps5-3h", name: "Paket 3 Jam PS5", zoneId: regPs5Zone.id, dayRule: PackageDayRule.ANY, durationMinutes: 180, price: 32_000, fixedStartTime: null, isOvernight: false },
    { id: "pkg-ps5-night", name: "Paket Begadang PS5", zoneId: regPs5Zone.id, dayRule: PackageDayRule.ANY, durationMinutes: 480, price: 65_000, fixedStartTime: "22:00", isOvernight: true },
    { id: "pkg-vip-3h", name: "Paket 3 Jam VIP", zoneId: vipZone.id, dayRule: PackageDayRule.ANY, durationMinutes: 180, price: 68_000, fixedStartTime: null, isOvernight: false },
    { id: "pkg-vip-night", name: "Paket Begadang VIP", zoneId: vipZone.id, dayRule: PackageDayRule.ANY, durationMinutes: 480, price: 140_000, fixedStartTime: "22:00", isOvernight: true },
  ];
  for (const p of durationPackages) {
    await prisma.durationPackage.upsert({
      where: { id: p.id },
      update: { name: p.name, price: p.price, durationMinutes: p.durationMinutes, isActive: true },
      create: p,
    });
  }

  // 8) Prepaid Deposit Packages
  const prepaidPackages = [
    { id: "prepaid-5h", name: "Paket Deposit 5 Jam", minutes: 300, price: 50_000, sortOrder: 1 },
    { id: "prepaid-10h", name: "Paket Deposit 10 Jam", minutes: 600, price: 90_000, sortOrder: 2 },
    { id: "prepaid-20h", name: "Paket Deposit 20 Jam", minutes: 1200, price: 160_000, sortOrder: 3 },
  ];
  for (const pp of prepaidPackages) {
    await prisma.prepaidPackage.upsert({
      where: { id: pp.id },
      update: { name: pp.name, minutes: pp.minutes, price: pp.price, sortOrder: pp.sortOrder, isActive: true },
      create: pp,
    });
  }

  // 9) F&B Menu & Controller Add-On
  const menuItems = [
    { id: "menu-addon-stick", name: "Ekstra Stik DualSense", category: MenuCategory.ADDON, price: 5_000, stock: null, isControllerAddon: true, sortOrder: 1 },
    { id: "menu-indomie-goreng", name: "Indomie Goreng Telur", category: MenuCategory.FOOD, price: 14_000, stock: 24, isControllerAddon: false, sortOrder: 2 },
    { id: "menu-indomie-rebus", name: "Indomie Rebus Telur", category: MenuCategory.FOOD, price: 14_000, stock: 18, isControllerAddon: false, sortOrder: 3 },
    { id: "menu-nasi-goreng", name: "Nasi Goreng Spesial", category: MenuCategory.FOOD, price: 22_000, stock: 12, isControllerAddon: false, sortOrder: 4 },
    { id: "menu-kentang", name: "Kentang Goreng", category: MenuCategory.FOOD, price: 15_000, stock: 3, isControllerAddon: false, sortOrder: 5 },
    { id: "menu-roti-bakar", name: "Roti Bakar Coklat Keju", category: MenuCategory.FOOD, price: 16_000, stock: 0, isControllerAddon: false, sortOrder: 6 },
    { id: "menu-es-teh", name: "Es Teh Manis", category: MenuCategory.DRINK, price: 6_000, stock: 40, isControllerAddon: false, sortOrder: 7 },
    { id: "menu-kopi-susu", name: "Kopi Susu Gula Aren", category: MenuCategory.DRINK, price: 18_000, stock: 15, isControllerAddon: false, sortOrder: 8 },
    { id: "menu-air-mineral", name: "Air Mineral 600ml", category: MenuCategory.DRINK, price: 5_000, stock: 36, isControllerAddon: false, sortOrder: 9 },
    { id: "menu-kopi-hitam", name: "Es Kopi Hitam", category: MenuCategory.DRINK, price: 12_000, stock: 20, isControllerAddon: false, sortOrder: 10 },
  ];
  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: { name: item.name, price: item.price, stock: item.stock, isActive: true, sortOrder: item.sortOrder },
      create: item,
    });
  }

  // 10) Seed initial prepaid balance (450 menit = 7j 30m) for demo customer (append-only safe!)
  const existingLedgerCount = await prisma.timeLedger.count({ where: { userId: demoCustomer.id } });
  if (existingLedgerCount === 0) {
    await prisma.timeLedger.create({
      data: {
        userId: demoCustomer.id,
        type: LedgerType.PURCHASE,
        minutes: 450,
        balanceAfter: 450,
        note: "Saldo demo awal (Paket Deposit)",
      },
    });
  }

  // 11) Seed 1 OPEN CashierShift for demo operator (idempotent)
  const openShift = await prisma.cashierShift.findFirst({ where: { status: ShiftStatus.OPEN } });
  if (!openShift) {
    await prisma.cashierShift.create({
      data: {
        operatorId: demoOperator.id,
        status: ShiftStatus.OPEN,
        openingCash: 500_000,
      },
    });
  }

  // 12) Sample bookings for today (idempotent via unique code)
  const now = new Date();
  const slotNow = floorToSlot(now, 30);
  const todayDayType = dayTypeOf(now);
  const ps5Unit = unitByCode.get("PS5-01")!;
  const vipUnit = unitByCode.get("VIP-01")!;

  const existingActive = await prisma.booking.findUnique({ where: { code: "PADD-DEMO1" } });
  if (!existingActive) {
    await prisma.booking.create({
      data: {
        code: "PADD-DEMO1",
        source: BookingSource.ONLINE,
        status: BookingStatus.ACTIVE,
        userId: demoCustomer.id,
        unitId: ps5Unit.id,
        zoneCodeSnapshot: "REG_PS5",
        startAt: addMinutes(slotNow, -30),
        endAt: addMinutes(slotNow, 90),
        checkedInAt: addMinutes(slotNow, -30),
        checkedInById: demoOperator.id,
        paymentPlan: PaymentPlan.DP,
        dayTypeSnapshot: todayDayType,
        hourlyRateSnapshot: todayDayType === "WEEKEND" ? 15_000 : 12_000,
        baseAmount: todayDayType === "WEEKEND" ? 30_000 : 24_000,
        dpAmount: todayDayType === "WEEKEND" ? 15_000 : 12_000,
        paidAmount: todayDayType === "WEEKEND" ? 15_000 : 12_000,
      },
    });
  }

  const existingUpcoming = await prisma.booking.findUnique({ where: { code: "PADD-DEMO2" } });
  if (!existingUpcoming) {
    await prisma.booking.create({
      data: {
        code: "PADD-DEMO2",
        source: BookingSource.ONLINE,
        status: BookingStatus.CONFIRMED,
        userId: demoCustomer.id,
        unitId: vipUnit.id,
        zoneCodeSnapshot: "VIP",
        startAt: addMinutes(slotNow, 120),
        endAt: addMinutes(slotNow, 240),
        paymentPlan: PaymentPlan.BALANCE,
        dayTypeSnapshot: todayDayType,
        hourlyRateSnapshot: todayDayType === "WEEKEND" ? 30_000 : 25_000,
        baseAmount: todayDayType === "WEEKEND" ? 60_000 : 50_000,
        balanceMinutesUsed: 240,
      },
    });
  }

  // 13) Sample ONGOING Mini-Tournament (4 peserta, 1 match selesai + 1 match siap main + Final)
  const fcGame =
    (await prisma.game.findFirst({ where: { slug: "ea-fc-27" } })) ??
    (await prisma.game.findFirst());
  const existingOngoingTournament = await prisma.tournament.findUnique({
    where: { slug: "paddock-weekend-cup-fc27" },
  });
  if (fcGame && !existingOngoingTournament) {
    const extraPlayers = await Promise.all(
      [
        { email: "raka@paddock.test", name: "Raka Wijaya", phone: "6281234567811" },
        { email: "naufal@paddock.test", name: "Naufal Hakim", phone: "6281234567812" },
        { email: "bagas@paddock.test", name: "Bagas Saputra", phone: "6281234567813" },
      ].map((p) =>
        prisma.user.upsert({
          where: { email: p.email },
          update: { name: p.name, phone: p.phone },
          create: { email: p.email, name: p.name, phone: p.phone, role: Role.CUSTOMER, passwordHash },
        }),
      ),
    );

    const tournament = await prisma.tournament.create({
      data: {
        title: "PadDock Weekend Cup — EA FC 27",
        slug: "paddock-weekend-cup-fc27",
        gameId: fcGame.id,
        description:
          "Mini-tournament sistem gugur 4 pemain di arena PS5 PadDock. Pertandingan 1v1 berdurasi 2×6 menit.",
        rules:
          "1. Sistem gugur single elimination.\n2. Durasi match 2×6 menit, kamera Tele Broadcast.\n3. Keterlambatan > 10 menit dianggap Walkover (WO).",
        prizeInfo: "Juara 1: Rp 250.000 + 3j Saldo · Juara 2: Rp 100.000 + 1j Saldo",
        startAt: addMinutes(slotNow, -60),
        endAt: addMinutes(slotNow, 180),
        capacity: 4,
        bracketSize: 4,
        entryFee: 25_000,
        status: TournamentStatus.ONGOING,
        createdById: demoOperator.id,
      },
    });

    const players = [demoCustomer, ...extraPlayers];
    const regs = await Promise.all(
      players.map((u, idx) =>
        prisma.tournamentRegistration.create({
          data: {
            tournamentId: tournament.id,
            userId: u.id,
            status: RegistrationStatus.CONFIRMED,
            paymentMethod: RegistrationPayment.MIDTRANS,
            feeSnapshot: 25_000,
            seed: idx + 1,
          },
        }),
      ),
    );

    // Final (Round 2 Match 1) — menunggu pemenang Semifinal #2
    const finalMatch = await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        roundNumber: 2,
        matchNumber: 1,
        status: MatchStatus.PENDING,
        participantAId: regs[0].id,
      },
    });

    // Semifinal #1 (COMPLETED: Dimas 3 - 1 Raka)
    await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        roundNumber: 1,
        matchNumber: 1,
        status: MatchStatus.COMPLETED,
        participantAId: regs[0].id,
        participantBId: regs[1].id,
        scoreA: 3,
        scoreB: 1,
        winnerId: regs[0].id,
        winReason: WinReason.NORMAL,
        nextMatchId: finalMatch.id,
        nextSlot: BracketSlot.TOP,
        completedAt: addMinutes(slotNow, -15),
        recordedById: demoOperator.id,
      },
    });

    // Semifinal #2 (READY: Naufal vs Bagas)
    await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        roundNumber: 1,
        matchNumber: 2,
        status: MatchStatus.READY,
        participantAId: regs[2].id,
        participantBId: regs[3].id,
        nextMatchId: finalMatch.id,
        nextSlot: BracketSlot.BOTTOM,
      },
    });
  }

  console.log("Seed PadDock selesai (akun demo, 15 unit, 12 game, tarif, F&B, shift OPEN, booking & turnamen ONGOING).");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
