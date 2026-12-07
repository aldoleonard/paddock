"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import {
  adminRemoveTournamentParticipant,
  adminResetCancelCooldown,
  cancelTournament,
  cancelTournamentRegistration,
  createTournament,
  generateTournamentBracket,
  publishTournament,
  recordMatchScore,
  registerForTournament,
} from "@/server/services/tournament.service";
import {
  adminRemoveParticipantSchema,
  adminResetCooldownSchema,
  createTournamentSchema,
  publishTournamentSchema,
  recordMatchScoreSchema,
  registerTournamentSchema,
  tournamentIdSchema,
} from "@/server/validators/tournament.validator";

function revalidateTournamentPaths(tournamentId?: string) {
  revalidatePath("/tournaments");
  if (tournamentId) revalidatePath(`/tournaments/${tournamentId}`);
  revalidatePath("/dashboard");
  revalidatePath("/admin/tournaments");
  revalidatePath("/operator/tournaments");
  revalidatePath("/floor-plan");
}

export async function createTournamentAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = createTournamentSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data turnamen tidak valid.");

    const startAt = new Date(parsed.data.startAt);
    const endAt = new Date(parsed.data.endAt);
    const registrationClosedAt = parsed.data.registrationClosedAt
      ? new Date(parsed.data.registrationClosedAt)
      : null;
    if (
      Number.isNaN(startAt.getTime()) ||
      Number.isNaN(endAt.getTime()) ||
      (registrationClosedAt && Number.isNaN(registrationClosedAt.getTime()))
    ) {
      return fail("VALIDATION_ERROR", "Format tanggal/waktu tidak valid.");
    }

    const created = await createTournament(actor, {
      ...parsed.data,
      startAt,
      endAt,
      registrationClosedAt,
      entryFeeMinutes:
        parsed.data.entryFeeMinutes && parsed.data.entryFeeMinutes > 0
          ? parsed.data.entryFeeMinutes
          : null,
    });
    revalidateTournamentPaths(created.id);
    return ok({ id: created.id, slug: created.slug });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function publishTournamentAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = publishTournamentSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Pilih minimal 1 unit untuk diblokir.");
    await publishTournament(actor, parsed.data);
    revalidateTournamentPaths(parsed.data.tournamentId);
    return ok({ published: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function generateBracketAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = tournamentIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID turnamen tidak valid.");
    const res = await generateTournamentBracket(actor, parsed.data.tournamentId);
    revalidateTournamentPaths(parsed.data.tournamentId);
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function cancelTournamentAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = tournamentIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID turnamen tidak valid.");
    await cancelTournament(actor, parsed.data.tournamentId, parsed.data.reason);
    revalidateTournamentPaths(parsed.data.tournamentId);
    return ok({ cancelled: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function registerTournamentAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = registerTournamentSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data pendaftaran tidak valid.");
    const res = await registerForTournament(actor, parsed.data);
    revalidateTournamentPaths(parsed.data.tournamentId);
    revalidatePath("/packages");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function cancelMyTournamentRegistrationAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = tournamentIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID turnamen tidak valid.");
    await cancelTournamentRegistration(actor, parsed.data.tournamentId);
    revalidateTournamentPaths(parsed.data.tournamentId);
    revalidatePath("/packages");
    return ok({ cancelled: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function adminRemoveTournamentParticipantAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = adminRemoveParticipantSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data peserta tidak valid.");
    await adminRemoveTournamentParticipant(
      actor,
      parsed.data.tournamentId,
      parsed.data.registrationId,
    );
    revalidateTournamentPaths(parsed.data.tournamentId);
    revalidatePath("/packages");
    return ok({ removed: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function adminResetCancelCooldownAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = adminResetCooldownSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data user tidak valid.");
    const res = await adminResetCancelCooldown(
      actor,
      parsed.data.tournamentId,
      parsed.data.userId,
    );
    revalidateTournamentPaths(parsed.data.tournamentId);
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function recordMatchScoreAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = recordMatchScoreSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Input skor match tidak valid.");
    const res = await recordMatchScore(actor, parsed.data);
    revalidateTournamentPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function setMatchCallTimerAction(input: {
  matchId: string;
  prepMinutes: number;
  mode?: "set" | "extend";
}) {
  try {
    await requireRole(["OPERATOR", "ADMIN"]);
    if (!input.matchId || !Number.isInteger(input.prepMinutes) || input.prepMinutes < 1 || input.prepMinutes > 60) {
      return fail("VALIDATION_ERROR", "Batas waktu persiapan harus antara 1 sampai 60 menit.");
    }
    const { prisma } = await import("@/lib/prisma");
    const match = await prisma.match.findUnique({
      where: { id: input.matchId },
      select: { id: true, status: true, tournamentId: true, scheduledAt: true },
    });
    if (!match) return fail("NOT_FOUND", "Pertandingan tidak ditemukan.");
    if (match.status !== "READY") {
      return fail("INVALID_TRANSITION", "Timer panggilan hanya dapat dipasang pada match berstatus SIAP MAIN.");
    }
    const nowMs = Date.now();
    const maxDeadlineMs = nowMs + 60 * 60_000;
    const baseMs =
      input.mode === "extend" && match.scheduledAt && match.scheduledAt.getTime() > nowMs
        ? match.scheduledAt.getTime()
        : nowMs;
    const deadline = new Date(Math.min(maxDeadlineMs, baseMs + input.prepMinutes * 60_000));
    await prisma.match.update({
      where: { id: match.id },
      data: { scheduledAt: deadline },
    });
    revalidateTournamentPaths(match.tournamentId);
    return ok({ scheduledAtIso: deadline.toISOString() });
  } catch (err) {
    return handleActionError(err);
  }
}
