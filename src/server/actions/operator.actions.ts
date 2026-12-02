"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import {
  addExtraControllersToSession,
  checkInBooking,
  checkoutSession,
  createWalkInSession,
  extendActiveSession,
  markBookingNoShow,
  transferActiveSession,
} from "@/server/services/operator-session.service";
import {
  addExtraControllersSchema,
  checkInSchema,
  checkoutSessionSchema,
  extendSessionSchema,
  noShowSchema,
  transferSessionSchema,
  walkInSchema,
} from "@/server/validators/operator.validator";

function revalidateOperatorPaths() {
  revalidatePath("/operator");
  revalidatePath("/operator/bookings");
  revalidatePath("/operator/shift");
  revalidatePath("/floor-plan");
}

export async function checkInBookingAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = checkInSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Kode booking tidak valid.");
    const res = await checkInBooking(actor, parsed.data);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createWalkInAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = walkInSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data walk-in tidak valid.");
    const res = await createWalkInSession(actor, parsed.data);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function extendSessionAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = extendSessionSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Durasi perpanjangan tidak valid.");
    const res = await extendActiveSession(actor, parsed.data);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function transferSessionAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = transferSessionSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Unit tujuan tidak valid.");
    const res = await transferActiveSession(actor, parsed.data);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function addExtraControllersAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = addExtraControllersSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Jumlah ekstra stik tidak valid.");
    const res = await addExtraControllersToSession(actor, parsed.data);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function checkoutSessionAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = checkoutSessionSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data checkout tidak valid.");
    const res = await checkoutSession(actor, parsed.data);
    revalidateOperatorPaths();
    revalidatePath(`/bookings/${parsed.data.bookingId}`);
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function markNoShowAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = noShowSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID booking tidak valid.");
    const res = await markBookingNoShow(actor, parsed.data.bookingId);
    revalidateOperatorPaths();
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}
