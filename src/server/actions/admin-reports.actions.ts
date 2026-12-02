"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import {
  createOperatorAccount,
  markPaymentRefunded,
  toggleOperatorActive,
} from "@/server/services/analytics.service";
import {
  createOperatorSchema,
  markRefundedSchema,
  toggleStaffSchema,
} from "@/server/validators/tournament.validator";

export async function markPaymentRefundedAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = markRefundedSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID pembayaran tidak valid.");
    await markPaymentRefunded(actor, parsed.data.paymentId, parsed.data.note);
    revalidatePath("/admin/reports");
    revalidatePath("/admin");
    return ok({ refunded: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createOperatorAccountAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = createOperatorSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data akun operator tidak valid.");
    const created = await createOperatorAccount(actor, parsed.data);
    revalidatePath("/admin/reports");
    return ok(created);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function toggleOperatorActiveAction(input: unknown) {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = toggleStaffSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID staff tidak valid.");
    const updated = await toggleOperatorActive(actor, parsed.data.userId);
    revalidatePath("/admin/reports");
    return ok({ isActive: updated.isActive });
  } catch (err) {
    return handleActionError(err);
  }
}
