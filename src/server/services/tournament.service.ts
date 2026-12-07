import crypto from "node:crypto";
import type { RegistrationPayment, WinReason } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { addMinutes } from "@/lib/time";
import { generateSingleEliminationBracket } from "@/server/domain/bracket";
import { mutateTimeLedger } from "@/server/services/ledger.service";
import {
  type CorePaymentChannel,
  createCoreApiCharge,
} from "@/server/services/midtrans.service";
import { assertUnitFree } from "@/server/services/overlap.service";

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "turnamen"}-${suffix}`;
}

export async function listPublicTournaments(viewerId?: string) {
  const now = new Date();
  const tournaments = await prisma.tournament.findMany({
    where: { status: { in: ["OPEN_REGISTRATION", "ONGOING", "COMPLETED"] } },
    orderBy: [{ status: "asc" }, { startAt: "asc" }],
    include: {
      game: { select: { title: true, genre: true, coverUrl: true } },
      registrations: viewerId
        ? {
            where: {
              userId: viewerId,
              OR: [
                { status: "CONFIRMED" },
                { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
              ],
            },
            take: 1,
            select: { status: true },
          }
        : false,
      _count: {
        select: {
          registrations: {
            where: {
              OR: [
                { status: "CONFIRMED" },
                { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
              ],
            },
          },
        },
      },
    },
  });

  return tournaments.map((t) => {
    const viewerReg =
      Array.isArray(t.registrations) && t.registrations.length > 0 ? t.registrations[0] : null;
    const deadline = t.registrationClosedAt ?? t.startAt;
    const isRegistrationOpen = t.status === "OPEN_REGISTRATION" && now < deadline;
    return {
      id: t.id,
      title: t.title,
      slug: t.slug,
      status: t.status,
      gameTitle: t.game.title,
      gameGenre: t.game.genre,
      gameCoverUrl: t.game.coverUrl,
      startAt: t.startAt.toISOString(),
      endAt: t.endAt.toISOString(),
      registrationClosedAt: deadline.toISOString(),
      isRegistrationOpen,
      capacity: t.capacity,
      registeredCount: t._count.registrations,
      entryFee: t.entryFee,
      entryFeeMinutes: t.entryFeeMinutes,
      prizeInfo: t.prizeInfo,
      myRegistrationStatus: (viewerReg?.status ?? null) as "CONFIRMED" | "PENDING_PAYMENT" | null,
    };
  });
}

export async function listAdminTournaments() {
  const [tournaments, games, units] = await Promise.all([
    prisma.tournament.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        game: { select: { title: true, coverUrl: true } },
        unitBlocks: { include: { unit: { select: { code: true } } } },
        registrations: {
          where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT", "CANCELLED"] } },
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        champion: {
          include: { user: { select: { name: true } } },
        },
        matches: {
          orderBy: [{ roundNumber: "asc" }, { matchNumber: "asc" }],
          include: {
            participantA: { include: { user: { select: { name: true } } } },
            participantB: { include: { user: { select: { name: true } } } },
          },
        },
        _count: {
          select: {
            registrations: { where: { status: "CONFIRMED" } },
          },
        },
      },
    }),
    prisma.game.findMany({
      where: { isActive: true },
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    prisma.consoleUnit.findMany({
      where: { isActive: true, status: "ACTIVE" },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true, consoleType: true },
    }),
  ]);

  return { tournaments, games, units };
}

export async function getTournamentDetail(idOrSlug: string, viewerId?: string) {
  const now = new Date();
  const tournament = await prisma.tournament.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: {
      game: { select: { title: true, genre: true, coverUrl: true } },
      unitBlocks: { include: { unit: { select: { code: true, name: true, consoleType: true } } } },
      champion: { include: { user: { select: { name: true } } } },
      runnerUp: { include: { user: { select: { name: true } } } },
      registrations: {
        where: {
          OR: [
            { status: "CONFIRMED" },
            { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
          ],
        },
        orderBy: [{ seed: "asc" }, { createdAt: "asc" }],
        include: {
          user: { select: { id: true, name: true } },
          payments: {
            where: { status: "PENDING" },
            take: 1,
            select: {
              id: true,
              orderId: true,
              amount: true,
              rawNotification: true,
              expiresAt: true,
            },
          },
        },
      },
      matches: {
        orderBy: [{ roundNumber: "asc" }, { matchNumber: "asc" }],
        include: {
          participantA: { include: { user: { select: { name: true } } } },
          participantB: { include: { user: { select: { name: true } } } },
          winner: { include: { user: { select: { name: true } } } },
          unit: { select: { code: true } },
        },
      },
    },
  });

  if (!tournament) {
    throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
  }

  const myRegistration = viewerId
    ? tournament.registrations.find((r) => r.userId === viewerId) ?? null
    : null;

  return { tournament, myRegistration };
}

export async function createTournament(
  actor: Actor,
  params: {
    title: string;
    gameId: string;
    description: string;
    rules: string;
    prizeInfo?: string;
    startAt: Date;
    endAt: Date;
    registrationClosedAt?: Date | null;
    capacity: 4 | 8 | 16;
    entryFee: number;
    entryFeeMinutes?: number | null;
  },
) {
  if (params.endAt <= params.startAt) {
    throw new DomainError("VALIDATION_ERROR", "Waktu selesai harus setelah waktu mulai.");
  }
  if (params.registrationClosedAt && params.registrationClosedAt > params.startAt) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Batas akhir pendaftaran tidak boleh melebihi waktu mulai turnamen.",
    );
  }

  const created = await prisma.tournament.create({
    data: {
      title: params.title.trim(),
      slug: slugify(params.title),
      gameId: params.gameId,
      description: params.description.trim(),
      rules: params.rules.trim(),
      prizeInfo: params.prizeInfo?.trim() || null,
      startAt: params.startAt,
      endAt: params.endAt,
      registrationClosedAt: params.registrationClosedAt ?? null,
      capacity: params.capacity,
      entryFee: params.entryFee,
      entryFeeMinutes: params.entryFeeMinutes ?? null,
      status: "DRAFT",
      createdById: actor.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "TOURNAMENT_CREATED",
      entityType: "Tournament",
      entityId: created.id,
      after: { title: created.title, capacity: created.capacity },
    },
  });

  return created;
}

/**
 * Publikasikan turnamen (DRAFT -> OPEN_REGISTRATION) dan kunci unit terkait via overlap engine.
 */
export async function publishTournament(
  actor: Actor,
  params: { tournamentId: string; unitIds: string[] },
) {
  const uniqueUnitIds = Array.from(new Set(params.unitIds)).sort();
  if (uniqueUnitIds.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Pilih minimal 1 unit konsol untuk diblokir turnamen.");
  }

  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({ where: { id: params.tournamentId } });
    if (!tournament) throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
    if (tournament.status !== "DRAFT") {
      throw new DomainError("INVALID_TRANSITION", "Hanya turnamen DRAFT yang dapat dipublikasikan.");
    }

    for (const unitId of uniqueUnitIds) {
      await assertUnitFree(tx, unitId, tournament.startAt, tournament.endAt);
    }

    await tx.tournamentUnitBlock.createMany({
      data: uniqueUnitIds.map((unitId) => ({
        tournamentId: tournament.id,
        unitId,
        startAt: tournament.startAt,
        endAt: tournament.endAt,
      })),
    });

    const updated = await tx.tournament.update({
      where: { id: tournament.id },
      data: { status: "OPEN_REGISTRATION" },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "TOURNAMENT_PUBLISHED",
        entityType: "Tournament",
        entityId: tournament.id,
        after: { unitIds: uniqueUnitIds },
      },
    });

    return updated;
  });
}

/**
 * Pendaftaran peserta turnamen dengan kuota atomik (FOR UPDATE pada Tournament — NFR-CON-03).
 */
export async function registerForTournament(
  actor: Actor,
  params: {
    tournamentId: string;
    paymentMethod: RegistrationPayment;
    paymentChannel?: CorePaymentChannel;
  },
  now = new Date(),
) {
  const setting = await prisma.setting.findUnique({
    where: { id: 1 },
    select: { holdMinutes: true },
  });
  const holdMinutes = setting?.holdMinutes ?? 15;
  const expiresAt = addMinutes(now, holdMinutes);

  const txResult = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${params.tournamentId} FOR UPDATE`;

    const tournament = await tx.tournament.findUnique({ where: { id: params.tournamentId } });
    if (!tournament) throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
    if (tournament.status !== "OPEN_REGISTRATION") {
      throw new DomainError("REGISTRATION_CLOSED", "Pendaftaran turnamen sudah ditutup.");
    }
    const deadline = tournament.registrationClosedAt ?? tournament.startAt;
    if (now >= deadline) {
      throw new DomainError(
        "REGISTRATION_CLOSED",
        "Batas waktu pendaftaran turnamen sudah berakhir.",
      );
    }

    // Lazy-expire registrasi yang hold-nya habis
    await tx.tournamentRegistration.updateMany({
      where: {
        tournamentId: tournament.id,
        status: "PENDING_PAYMENT",
        expiresAt: { lte: now },
      },
      data: { status: "EXPIRED" },
    });

    const existing = await tx.tournamentRegistration.findFirst({
      where: {
        tournamentId: tournament.id,
        userId: actor.id,
        OR: [
          { status: "CONFIRMED" },
          { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
        ],
      },
    });
    if (existing) {
      throw new DomainError("ALREADY_REGISTERED", "Kamu sudah terdaftar di turnamen ini.");
    }

    // Anti-spam guard (Opsi A): cooldown 5 menit setelah pembatalan terakhir
    const lastCancel = await tx.tournamentRegistration.findFirst({
      where: {
        tournamentId: tournament.id,
        userId: actor.id,
        status: "CANCELLED",
        cancelledAt: { not: null },
      },
      orderBy: { cancelledAt: "desc" },
      select: { cancelledAt: true },
    });
    if (lastCancel?.cancelledAt) {
      const elapsedMs = now.getTime() - lastCancel.cancelledAt.getTime();
      const cooldownMs = 5 * 60 * 1000;
      if (elapsedMs < cooldownMs) {
        const remainingMin = Math.ceil((cooldownMs - elapsedMs) / 60_000);
        throw new DomainError(
          "RATE_LIMITED",
          `Tunggu ${remainingMin} menit setelah pembatalan sebelum mendaftar ulang.`,
        );
      }
    }

    const activeCount = await tx.tournamentRegistration.count({
      where: {
        tournamentId: tournament.id,
        OR: [
          { status: "CONFIRMED" },
          { status: "PENDING_PAYMENT", expiresAt: { gt: now } },
        ],
      },
    });
    if (activeCount >= tournament.capacity) {
      throw new DomainError("QUOTA_FULL", "Kuota peserta turnamen sudah penuh.");
    }

    const isFree = tournament.entryFee === 0;
    const method: RegistrationPayment = isFree ? "FREE" : params.paymentMethod;

    if (!isFree && method === "FREE") {
      throw new DomainError("VALIDATION_ERROR", "Turnamen ini berbayar.");
    }
    if (method === "BALANCE" && !tournament.entryFeeMinutes) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "Turnamen ini tidak menerima pembayaran menggunakan saldo menit.",
      );
    }

    const status = method === "MIDTRANS" ? "PENDING_PAYMENT" : "CONFIRMED";
    const registration = await tx.tournamentRegistration.create({
      data: {
        tournamentId: tournament.id,
        userId: actor.id,
        status,
        paymentMethod: method,
        feeSnapshot: tournament.entryFee,
        feeMinutesSnapshot: method === "BALANCE" ? tournament.entryFeeMinutes : null,
        expiresAt: method === "MIDTRANS" ? expiresAt : null,
      },
    });

    if (method === "BALANCE" && tournament.entryFeeMinutes) {
      await mutateTimeLedger(tx, {
        userId: actor.id,
        type: "USAGE",
        minutes: -tournament.entryFeeMinutes,
        registrationId: registration.id,
        note: `Biaya turnamen ${tournament.title}`,
        createdById: actor.id,
      });
      return { tournament, registration, payment: null };
    }

    if (method === "MIDTRANS") {
      const orderId = `TRN-${registration.id.slice(-8)}-${Date.now().toString(36)}`.slice(0, 50);
      const payment = await tx.payment.create({
        data: {
          orderId,
          purpose: "TOURNAMENT_FEE",
          method: "MIDTRANS",
          status: "PENDING",
          amount: tournament.entryFee,
          registrationId: registration.id,
          expiresAt,
          createdById: actor.id,
        },
      });
      return { tournament, registration, payment };
    }

    return { tournament, registration, payment: null };
  });

  if (txResult.payment) {
    const channel: CorePaymentChannel = params.paymentChannel ?? "QRIS";
    const charged = await createCoreApiCharge({
      orderId: txResult.payment.orderId,
      grossAmount: txResult.payment.amount,
      channel,
      itemDetails: [
        {
          id: txResult.tournament.id,
          name: `Turnamen ${txResult.tournament.title}`.slice(0, 50),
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
        rawNotification: { coreInstruction: charged.instruction } as object,
      },
    });

    return {
      registrationId: txResult.registration.id,
      status: txResult.registration.status,
      payment: {
        paymentId: txResult.payment.id,
        orderId: txResult.payment.orderId,
        amount: txResult.payment.amount,
        instruction: charged.instruction,
        expiresAt: expiresAt.toISOString(),
      },
    };
  }

  return {
    registrationId: txResult.registration.id,
    status: txResult.registration.status,
    payment: null,
  };
}

export async function cancelTournamentRegistration(actor: Actor, tournamentId: string) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
    if (tournament.status !== "OPEN_REGISTRATION") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Pendaftaran hanya bisa dibatalkan sebelum bracket dibuat.",
      );
    }

    const reg = await tx.tournamentRegistration.findFirst({
      where: {
        tournamentId,
        userId: actor.id,
        status: { in: ["CONFIRMED", "PENDING_PAYMENT"] },
      },
      include: { payments: true },
    });
    if (!reg) throw new DomainError("NOT_FOUND", "Pendaftaran tidak ditemukan.");

    await tx.tournamentRegistration.update({
      where: { id: reg.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });

    if (reg.status === "CONFIRMED" && reg.feeMinutesSnapshot && reg.feeMinutesSnapshot > 0) {
      await mutateTimeLedger(tx, {
        userId: actor.id,
        type: "REFUND",
        minutes: reg.feeMinutesSnapshot,
        registrationId: reg.id,
        note: `Refund batal turnamen ${tournament.title}`,
        createdById: actor.id,
      });
    } else {
      const settled = reg.payments.find((p) => p.status === "SETTLED");
      if (settled) {
        await tx.payment.update({
          where: { id: settled.id },
          data: { status: "REFUND_DUE" },
        });
      } else {
        await tx.payment.updateMany({
          where: { registrationId: reg.id, status: "PENDING" },
          data: { status: "CANCELLED" },
        });
      }
    }

    return { cancelled: true };
  });
}

export async function adminRemoveTournamentParticipant(
  actor: Actor,
  tournamentId: string,
  registrationId: string,
) {
  return prisma.$transaction(async (tx) => {
    const reg = await tx.tournamentRegistration.findFirst({
      where: { id: registrationId, tournamentId },
      include: { tournament: true, payments: true },
    });
    if (!reg) throw new DomainError("NOT_FOUND", "Data peserta tidak ditemukan.");
    if (reg.tournament.status !== "OPEN_REGISTRATION") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Peserta hanya dapat dikeluarkan sebelum bracket digenerate.",
      );
    }

    await tx.tournamentRegistration.update({
      where: { id: reg.id },
      data: { status: "CANCELLED", cancelledAt: null },
    });

    if (reg.paymentMethod === "BALANCE" && reg.feeMinutesSnapshot) {
      await mutateTimeLedger(tx, {
        userId: reg.userId,
        type: "REFUND",
        minutes: reg.feeMinutesSnapshot,
        registrationId: reg.id,
        note: `Refund admin hapus peserta: ${reg.tournament.title}`,
        createdById: actor.id,
      });
    } else if (reg.paymentMethod === "MIDTRANS") {
      const settled = reg.payments.find((p) => p.status === "SETTLED");
      if (settled) {
        await tx.payment.update({
          where: { id: settled.id },
          data: { status: "REFUND_DUE" },
        });
      }
      const pending = reg.payments.find((p) => p.status === "PENDING");
      if (pending) {
        await tx.payment.update({
          where: { id: pending.id },
          data: { status: "CANCELLED" },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ADMIN_REMOVED_TOURNAMENT_PARTICIPANT",
        entityType: "TournamentRegistration",
        entityId: reg.id,
      },
    });
  });
}

export async function adminResetCancelCooldown(
  actor: Actor,
  tournamentId: string,
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    const deleted = await tx.tournamentRegistration.deleteMany({
      where: { tournamentId, userId, status: "CANCELLED" },
    });
    if (deleted.count === 0) {
      throw new DomainError("NOT_FOUND", "Tidak ada riwayat pembatalan untuk direset.");
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ADMIN_RESET_TOURNAMENT_CANCEL_LIMIT",
        entityType: "Tournament",
        entityId: tournamentId,
        reason: `Reset cooldown user ${userId} (${deleted.count} riwayat)`,
      },
    });
    return { clearedCount: deleted.count };
  });
}

export async function generateTournamentBracket(
  actor: Actor,
  tournamentId: string,
  opts?: { skipShuffle?: boolean },
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${tournamentId} FOR UPDATE`;

    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        registrations: {
          where: { status: "CONFIRMED" },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!tournament) throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
    if (tournament.status !== "OPEN_REGISTRATION") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Bracket hanya bisa dibuat saat status turnamen OPEN_REGISTRATION.",
      );
    }

    // Batalkan pendaftaran yang belum bayar saat bracket ditutup
    await tx.tournamentRegistration.updateMany({
      where: { tournamentId, status: "PENDING_PAYMENT" },
      data: { status: "EXPIRED" },
    });

    const regs = [...tournament.registrations];
    if (!opts?.skipShuffle) {
      for (let i = regs.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [regs[i], regs[j]] = [regs[j]!, regs[i]!];
      }
    }

    // Simpan seed 1..n
    for (let idx = 0; idx < regs.length; idx++) {
      await tx.tournamentRegistration.update({
        where: { id: regs[idx]!.id },
        data: { seed: idx + 1 },
      });
    }

    const generated = generateSingleEliminationBracket(
      regs.map((r) => r.id),
      tournament.capacity,
    );

    // Buat Match dari babak terakhir (Final) mundur ke Round 1 agar nextMatchId langsung terisi
    const createdIds = new Map<string, string>();
    const keyOf = (r: number, m: number) => `${r}:${m}`;

    for (let round = generated.totalRounds; round >= 1; round--) {
      const roundMatches = generated.matches.filter((m) => m.roundNumber === round);
      for (const m of roundMatches) {
        const nextMatchId =
          m.nextRoundNumber && m.nextMatchNumber
            ? createdIds.get(keyOf(m.nextRoundNumber, m.nextMatchNumber)) ?? null
            : null;

        const row = await tx.match.create({
          data: {
            tournamentId: tournament.id,
            roundNumber: m.roundNumber,
            matchNumber: m.matchNumber,
            status: m.status,
            participantAId: m.participantAId,
            participantBId: m.participantBId,
            winnerId: m.winnerId,
            winReason: m.winReason,
            nextMatchId,
            nextSlot: m.nextSlot,
            completedAt: m.status === "BYE" ? new Date() : null,
          },
        });
        createdIds.set(keyOf(m.roundNumber, m.matchNumber), row.id);
      }
    }

    await tx.tournament.update({
      where: { id: tournament.id },
      data: {
        status: "ONGOING",
        bracketSize: generated.bracketSize,
        registrationClosedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "BRACKET_GENERATED",
        entityType: "Tournament",
        entityId: tournament.id,
        after: { bracketSize: generated.bracketSize, participants: regs.length },
      },
    });

    return {
      bracketSize: generated.bracketSize,
      totalMatches: generated.matches.length,
    };
  });
}

export async function recordMatchScore(
  actor: Actor,
  params: {
    matchId: string;
    scoreA: number;
    scoreB: number;
    winReason: Extract<WinReason, "NORMAL" | "WALKOVER">;
    walkoverWinnerId?: string;
  },
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Match" WHERE id = ${params.matchId} FOR UPDATE`;

    const match = await tx.match.findUnique({
      where: { id: params.matchId },
      include: { nextMatch: true },
    });
    if (!match) throw new DomainError("NOT_FOUND", "Match tidak ditemukan.");
    if (match.status === "BYE" || match.status === "PENDING") {
      throw new DomainError("MATCH_NOT_READY", "Match belum siap untuk pencatatan skor.");
    }
    if (!match.participantAId || !match.participantBId) {
      throw new DomainError("MATCH_NOT_READY", "Kedua peserta match harus sudah terisi.");
    }

    // Koreksi skor terkunci jika match babak berikutnya sudah selesai
    if (match.status === "COMPLETED" && match.nextMatch?.status === "COMPLETED") {
      throw new DomainError(
        "CORRECTION_LOCKED",
        "Skor tidak dapat dikoreksi karena pertandingan babak berikutnya sudah selesai.",
      );
    }

    let winnerId: string;
    let loserId: string;
    if (params.winReason === "WALKOVER") {
      if (
        params.walkoverWinnerId !== match.participantAId &&
        params.walkoverWinnerId !== match.participantBId
      ) {
        throw new DomainError("INVALID_SCORE", "Pemenang Walkover harus salah satu peserta match.");
      }
      winnerId = params.walkoverWinnerId;
      loserId = winnerId === match.participantAId ? match.participantBId : match.participantAId;
    } else {
      if (params.scoreA === params.scoreB || params.scoreA < 0 || params.scoreB < 0) {
        throw new DomainError(
          "INVALID_SCORE",
          "Skor tidak boleh seri atau negatif pada sistem gugur.",
        );
      }
      winnerId = params.scoreA > params.scoreB ? match.participantAId : match.participantBId;
      loserId = winnerId === match.participantAId ? match.participantBId : match.participantAId;
    }

    const now = new Date();
    await tx.match.update({
      where: { id: match.id },
      data: {
        status: "COMPLETED",
        scoreA: params.scoreA,
        scoreB: params.scoreB,
        winnerId,
        winReason: params.winReason,
        completedAt: now,
        recordedById: actor.id,
      },
    });

    if (match.nextMatchId && match.nextSlot) {
      const next = await tx.match.findUnique({ where: { id: match.nextMatchId } });
      if (next) {
        const nextA = match.nextSlot === "TOP" ? winnerId : next.participantAId;
        const nextB = match.nextSlot === "BOTTOM" ? winnerId : next.participantBId;
        await tx.match.update({
          where: { id: next.id },
          data: {
            participantAId: nextA,
            participantBId: nextB,
            status: nextA && nextB ? "READY" : "PENDING",
          },
        });
      }
    } else {
      // Final selesai -> tutup turnamen sebagai COMPLETED & tetapkan Juara 1 & 2
      await tx.tournament.update({
        where: { id: match.tournamentId },
        data: {
          status: "COMPLETED",
          championRegistrationId: winnerId,
          runnerUpRegistrationId: loserId,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "MATCH_SCORE_RECORDED",
        entityType: "Match",
        entityId: match.id,
        after: {
          scoreA: params.scoreA,
          scoreB: params.scoreB,
          winnerId,
          winReason: params.winReason,
        },
      },
    });

    return { matchId: match.id, winnerId, isFinal: !match.nextMatchId };
  });
}

export async function cancelTournament(actor: Actor, tournamentId: string, reason?: string) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        registrations: {
          where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } },
          include: { payments: true },
        },
      },
    });

    if (!tournament) throw new DomainError("NOT_FOUND", "Turnamen tidak ditemukan.");
    if (tournament.status === "COMPLETED" || tournament.status === "CANCELLED") {
      throw new DomainError("INVALID_TRANSITION", "Turnamen sudah selesai atau dibatalkan.");
    }

    await tx.tournament.update({
      where: { id: tournament.id },
      data: { status: "CANCELLED" },
    });

    for (const reg of tournament.registrations) {
      await tx.tournamentRegistration.update({
        where: { id: reg.id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });

      if (reg.status === "CONFIRMED" && reg.feeMinutesSnapshot && reg.feeMinutesSnapshot > 0) {
        await mutateTimeLedger(tx, {
          userId: reg.userId,
          type: "REFUND",
          minutes: reg.feeMinutesSnapshot,
          registrationId: reg.id,
          note: `Refund pembatalan turnamen ${tournament.title}`,
          createdById: actor.id,
        });
      }
      for (const p of reg.payments) {
        if (p.status === "SETTLED") {
          await tx.payment.update({ where: { id: p.id }, data: { status: "REFUND_DUE" } });
        } else if (p.status === "PENDING") {
          await tx.payment.update({ where: { id: p.id }, data: { status: "CANCELLED" } });
        }
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "TOURNAMENT_CANCELLED",
        entityType: "Tournament",
        entityId: tournament.id,
        reason: reason?.trim() || "Dibatalkan admin",
      },
    });

    return { cancelled: true };
  });
}
