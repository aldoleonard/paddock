"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import { purchasePrepaidPackage } from "@/server/services/package.service";
import { purchasePackageSchema } from "@/server/validators/booking.validator";

export async function purchasePackageAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = purchasePackageSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Paket tidak valid.");

    const res = await purchasePrepaidPackage(
      actor,
      parsed.data.prepaidPackageId,
      parsed.data.paymentChannel,
    );
    revalidatePath("/packages");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}
