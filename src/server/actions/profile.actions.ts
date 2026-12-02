"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { type ActionResult, fail, handleActionError, ok } from "@/lib/errors";
import { changeOwnPassword, updateOwnProfile } from "@/server/services/profile.service";
import { changePasswordSchema, updateProfileSchema } from "@/server/validators/profile.validator";

export async function updateProfileAction(
  input: unknown,
): Promise<ActionResult<{ name: string; phone: string | null }>> {
  try {
    const actor = await requireRole();
    const parsed = updateProfileSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data profil tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const updated = await updateOwnProfile(actor, parsed.data);
    revalidatePath("/profile");
    return ok({ name: updated.name, phone: updated.phone });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function changePasswordAction(
  input: unknown,
): Promise<ActionResult<{ changed: true }>> {
  try {
    const actor = await requireRole();
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data password tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    await changeOwnPassword(actor, {
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
    return ok({ changed: true });
  } catch (err) {
    return handleActionError(err);
  }
}
