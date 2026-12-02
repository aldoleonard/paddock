"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import { closeShift, openShift } from "@/server/services/shift.service";
import { closeShiftSchema, openShiftSchema } from "@/server/validators/operator.validator";

export async function openShiftAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = openShiftSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Nominal kas awal tidak valid.");
    }
    const shift = await openShift(actor, parsed.data.openingCash);
    revalidatePath("/operator/shift");
    revalidatePath("/operator");
    return ok({ shiftId: shift.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function closeShiftAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = closeShiftSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data tutup shift tidak valid.");
    }
    const res = await closeShift(actor, parsed.data);
    revalidatePath("/operator/shift");
    revalidatePath("/operator");
    return ok({
      shiftId: res.shift.id,
      expectedCash: res.summary.expectedCash,
      variance: res.shift.variance ?? 0,
    });
  } catch (err) {
    return handleActionError(err);
  }
}
