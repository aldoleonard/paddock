import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes, formatWibDate, wibDateAt } from "@/lib/time";
import { createOnlineBooking, quoteBookingForUnit } from "@/server/services/booking.service";
import {
  cancelTournament,
  createTournament,
  generateTournamentBracket,
  publishTournament,
  recordMatchScore,
  registerForTournament,
} from "@/server/services/tournament.service";

const RUN_DB_TESTS = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!RUN_DB_TESTS)("Fase 5 Mini-Tournament Concurrency, Unit Blocking & Bracket Progression", () => {
  const tag = `trn-${Date.now().toString(36)}`;
  let adminActor: Actor;
  let gameId = "";
  let unitId = "";
  let unitCode = "";
  const createdUserIds: string[] = [];
  const createdTournamentIds: string[] = [];
  let gamers: Actor[] = [];

  beforeAll(async () => {
    const [admin, game, unit] = await Promise.all([
      prisma.user.findFirst({ where: { role: "ADMIN" } }),
      prisma.game.findFirst({ where: { isActive: true } }),
      prisma.consoleUnit.findFirst({
        where: { isActive: true, status: "ACTIVE" },
        orderBy: { code: "desc" },
      }),
    ]);
    if (!admin || !game || !unit) throw new Error("Seeded admin/game/unit not found");
    adminActor = { id: admin.id, name: admin.name, email: admin.email, role: admin.role };
    gameId = game.id;
    unitId = unit.id;
    unitCode = unit.code;

    for (let i = 0; i < 10; i++) {
      const u = await prisma.user.create({
        data: {
          name: `Player ${tag}-${i + 1}`,
          email: `${tag}-${i + 1}@paddock.test`,
          passwordHash: "$2b$10$placeholderhashnotusedinservice",
          role: "CUSTOMER",
        },
      });
      createdUserIds.push(u.id);
      gamers.push({ id: u.id, name: u.name, email: u.email, role: "CUSTOMER" });
    }
  }, 30_000);

  afterAll(async () => {
    for (const tid of createdTournamentIds) {
      await prisma.match.deleteMany({ where: { tournamentId: tid } });
      await prisma.tournamentRegistration.deleteMany({ where: { tournamentId: tid } });
      await prisma.tournamentUnitBlock.deleteMany({ where: { tournamentId: tid } });
      await prisma.tournament.deleteMany({ where: { id: tid } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }, 30_000);

  it(
    "NFR-CON-03 + Unit Blocking: 10 parallel registrations on capacity=4 -> 4 succeed, 6 QUOTA_FULL; published tournament blocks regular booking",
    async () => {
      const targetDate = formatWibDate(addMinutes(new Date(), 4 * 24 * 60));
      const startAt = wibDateAt(targetDate, "14:00");
      const endAt = wibDateAt(targetDate, "17:00");

      const t = await createTournament(adminActor, {
        title: `Concurrency Cup ${tag}`,
        gameId,
        description: "Test tournament",
        rules: "Single elimination",
        startAt,
        endAt,
        capacity: 4,
        entryFee: 0,
      });
      createdTournamentIds.push(t.id);

      await publishTournament(adminActor, { tournamentId: t.id, unitIds: [unitId] });

      // Regular booking pada unit & jam turnamen wajib ditolak (SLOT_CONFLICT)
      const prepared = await quoteBookingForUnit({
        unitCode,
        startAt: startAt.toISOString(),
        durationMinutes: 60,
        durationPackageId: null,
        extraControllers: 0,
      });
      await expect(
        createOnlineBooking(
          gamers[0]!,
          {
            unitCode,
            startAt: startAt.toISOString(),
            durationMinutes: 60,
            durationPackageId: null,
            extraControllers: 0,
            paymentPlan: "FULL",
            expectedTotal: prepared.quote.totalAmount,
          },
          { skipRateLimit: true },
        ),
      ).rejects.toMatchObject({ code: "SLOT_CONFLICT" });

      // 10 pendaftar paralel untuk kapasitas 4 -> tepat 4 sukses, 6 QUOTA_FULL
      const results = await Promise.allSettled(
        gamers.map((actor) =>
          registerForTournament(actor, { tournamentId: t.id, paymentMethod: "FREE" }),
        ),
      );

      const okCount = results.filter((r) => r.status === "fulfilled").length;
      const quotaFull = results.filter(
        (r) => r.status === "rejected" && r.reason instanceof DomainError && r.reason.code === "QUOTA_FULL",
      ).length;

      expect(okCount).toBe(4);
      expect(quotaFull).toBe(6);

      // Batalkan turnamen -> unit dilepas
      await cancelTournament(adminActor, t.id);
    },
    30_000,
  );

  it(
    "Full 6-participant / 8-slot tournament progression: BYE -> scores + WO -> Final -> COMPLETED + CORRECTION_LOCKED",
    async () => {
      const targetDate = formatWibDate(addMinutes(new Date(), 3 * 24 * 60));
      const startAt = wibDateAt(targetDate, "18:00");
      const endAt = wibDateAt(targetDate, "21:00");

      const t = await createTournament(adminActor, {
        title: `Full Bracket ${tag}`,
        gameId,
        description: "End to end bracket test",
        rules: "Single elimination",
        startAt,
        endAt,
        capacity: 8,
        entryFee: 0,
      });
      createdTournamentIds.push(t.id);

      await publishTournament(adminActor, { tournamentId: t.id, unitIds: [unitId] });

      for (let i = 0; i < 6; i++) {
        await registerForTournament(gamers[i]!, { tournamentId: t.id, paymentMethod: "FREE" });
      }

      const gen = await generateTournamentBracket(adminActor, t.id, { skipShuffle: true });
      expect(gen.bracketSize).toBe(8);
      expect(gen.totalMatches).toBe(7);

      const r1Matches = await prisma.match.findMany({
        where: { tournamentId: t.id, roundNumber: 1 },
        orderBy: { matchNumber: "asc" },
      });
      const r1Ready = r1Matches.filter((m) => m.status === "READY");
      const r1Byes = r1Matches.filter((m) => m.status === "BYE");
      expect(r1Byes).toHaveLength(2);
      expect(r1Ready).toHaveLength(2);

      // Match R1 #1: normal score, Match R1 #2: WALKOVER
      await recordMatchScore(adminActor, {
        matchId: r1Ready[0]!.id,
        scoreA: 3,
        scoreB: 1,
        winReason: "NORMAL",
      });
      await recordMatchScore(adminActor, {
        matchId: r1Ready[1]!.id,
        scoreA: 0,
        scoreB: 1,
        winReason: "WALKOVER",
        walkoverWinnerId: r1Ready[1]!.participantBId!,
      });

      // Semifinals sekarang harus READY semua
      const semis = await prisma.match.findMany({
        where: { tournamentId: t.id, roundNumber: 2 },
        orderBy: { matchNumber: "asc" },
      });
      expect(semis.every((s) => s.status === "READY")).toBe(true);

      await recordMatchScore(adminActor, {
        matchId: semis[0]!.id,
        scoreA: 2,
        scoreB: 0,
        winReason: "NORMAL",
      });

      // Koreksi skor R1 match yang feed ke semis[0] sekarang harus CORRECTION_LOCKED!
      const lockedFeeder = r1Ready.find((m) => m.nextMatchId === semis[0]!.id);
      if (lockedFeeder) {
        await expect(
          recordMatchScore(adminActor, {
            matchId: lockedFeeder.id,
            scoreA: 1,
            scoreB: 2,
            winReason: "NORMAL",
          }),
        ).rejects.toMatchObject({ code: "CORRECTION_LOCKED" });
      }

      await recordMatchScore(adminActor, {
        matchId: semis[1]!.id,
        scoreA: 1,
        scoreB: 4,
        winReason: "NORMAL",
      });

      // Final
      const finalMatch = await prisma.match.findFirst({
        where: { tournamentId: t.id, roundNumber: 3 },
      });
      expect(finalMatch?.status).toBe("READY");

      const finalRes = await recordMatchScore(adminActor, {
        matchId: finalMatch!.id,
        scoreA: 5,
        scoreB: 2,
        winReason: "NORMAL",
      });
      expect(finalRes.isFinal).toBe(true);

      const finished = await prisma.tournament.findUnique({ where: { id: t.id } });
      expect(finished?.status).toBe("COMPLETED");
      expect(finished?.championRegistrationId).toBe(finalMatch!.participantAId);
      expect(finished?.runnerUpRegistrationId).toBe(finalMatch!.participantBId);
    },
    30_000,
  );
});
