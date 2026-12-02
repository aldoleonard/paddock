"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import {
  cancelTournament,
  cancelTournamentRegistration,
  createTournament,
  generateTournamentBracket,
  publishTournament,
  recordMatchScore,
  registerForTournament,
} from "@/server/services/tournament.service";
import {
  createTournamentSchema,
  publishTournamentSchema,
  recordMatchScoreSchema,
  registerTournamentSchema,
  tournamentIdSchema,
} from "@/server/validators/tournament.validator";

function revalidateTournamentPaths(tournamentId?: string) {
  revalidatePath("/tournaments");
  if (tournamentId) revalidatePath(`/tournaments/${tournamentId}`);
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
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      return fail("VALIDATION_ERROR", "Format tanggal/waktu tidak valid.");
    }

    const created = await createTournament(actor, {
      ...parsed.data,
      startAt,
      endAt,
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
