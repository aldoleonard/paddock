"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { type ActionResult, fail, handleActionError, ok } from "@/lib/errors";
import {
  adjustMenuItemStock,
  archiveGame,
  restoreGame,
  archiveMenuItem,
  archiveUnit,
  restoreUnit,
  setGameUnits,
  setUnitMaintenance,
  updateBusinessSettings,
  updateZoneMultiplier,
  upsertDurationPackage,
  upsertGame,
  upsertMenuItem,
  upsertPrepaidPackage,
  upsertRateRules,
  upsertUnit,
} from "@/server/services/admin-catalog.service";
import {
  adjustStockSchema,
  archiveGameSchema,
  archiveMenuItemSchema,
  archiveUnitSchema,
  setGameUnitsSchema,
  setUnitMaintenanceSchema,
  updateBusinessSettingsSchema,
  updateZoneMultiplierSchema,
  upsertDurationPackageSchema,
  upsertGameSchema,
  upsertMenuItemSchema,
  upsertPrepaidPackageSchema,
  upsertRateRulesSchema,
  upsertUnitSchema,
} from "@/server/validators/admin-catalog.validator";

export async function upsertUnitAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertUnitSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data unit tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const saved = await upsertUnit(actor, parsed.data);
    revalidatePath("/admin/units");
    revalidatePath("/operator");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ id: saved.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function setUnitMaintenanceAction(input: unknown): Promise<
  ActionResult<{
    requiresConfirmation: boolean;
    affectedBookings?: Array<{ code: string; startAt: string; status: string }>;
    affectedTournaments?: Array<{ title: string; startAt: string }>;
  }>
> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = setUnitMaintenanceSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Input toggle maintenance tidak valid.");
    }
    const res = await setUnitMaintenance(actor, parsed.data);
    if (!res.requiresConfirmation) {
      revalidatePath("/admin/units");
      revalidatePath("/operator");
      revalidatePath("/floor-plan");
      revalidatePath("/");
    }
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function archiveUnitAction(input: unknown): Promise<ActionResult<{ archived: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = archiveUnitSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID unit tidak valid.");
    await archiveUnit(actor, parsed.data.unitId);
    revalidatePath("/admin/units");
    revalidatePath("/operator");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ archived: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function restoreUnitAction(
  input: unknown,
): Promise<ActionResult<{ restored: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = archiveUnitSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID unit tidak valid.");
    await restoreUnit(actor, parsed.data.unitId);
    revalidatePath("/admin/units");
    revalidatePath("/operator");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ restored: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertGameAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertGameSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data game tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const saved = await upsertGame(actor, parsed.data);
    revalidatePath("/admin/games");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ id: saved.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function setGameUnitsAction(input: unknown): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = setGameUnitsSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Mapping unit game tidak valid.");
    await setGameUnits(actor, parsed.data);
    revalidatePath("/admin/games");
    revalidatePath("/admin/units");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ saved: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function archiveGameAction(input: unknown): Promise<ActionResult<{ archived: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = archiveGameSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID game tidak valid.");
    await archiveGame(actor, parsed.data.gameId);
    revalidatePath("/admin/games");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ archived: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function restoreGameAction(input: unknown): Promise<ActionResult<{ restored: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = archiveGameSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID game tidak valid.");
    await restoreGame(actor, parsed.data.gameId);
    revalidatePath("/admin/games");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ restored: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertRateRulesAction(
  input: unknown,
): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertRateRulesSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Matriks tarif tidak valid.");
    await upsertRateRules(actor, parsed.data);
    revalidatePath("/admin/pricing");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ saved: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertDurationPackageAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertDurationPackageSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data paket durasi tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const saved = await upsertDurationPackage(actor, parsed.data);
    revalidatePath("/admin/pricing");
    revalidatePath("/");
    return ok({ id: saved.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertPrepaidPackageAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertPrepaidPackageSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data paket deposit tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const saved = await upsertPrepaidPackage(actor, parsed.data);
    revalidatePath("/admin/pricing");
    revalidatePath("/packages");
    return ok({ id: saved.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateZoneMultiplierAction(
  input: unknown,
): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = updateZoneMultiplierSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Multiplier zona tidak valid.");
    await updateZoneMultiplier(actor, parsed.data);
    revalidatePath("/admin/pricing");
    return ok({ saved: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateBusinessSettingsAction(
  input: unknown,
): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = updateBusinessSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Parameter bisnis tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    await updateBusinessSettings(actor, parsed.data);
    revalidatePath("/admin/pricing");
    revalidatePath("/floor-plan");
    revalidatePath("/");
    return ok({ saved: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertMenuItemAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = upsertMenuItemSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data menu F&B tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const saved = await upsertMenuItem(actor, parsed.data);
    revalidatePath("/admin/fnb");
    return ok({ id: saved.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function adjustMenuItemStockAction(
  input: unknown,
): Promise<ActionResult<{ stock: number }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = adjustStockSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data penyesuaian stok tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const updated = await adjustMenuItemStock(actor, parsed.data);
    revalidatePath("/admin/fnb");
    return ok({ stock: updated.stock ?? 0 });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function archiveMenuItemAction(
  input: unknown,
): Promise<ActionResult<{ archived: true }>> {
  try {
    const actor = await requireRole(["ADMIN"]);
    const parsed = archiveMenuItemSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID item menu tidak valid.");
    await archiveMenuItem(actor, parsed.data.menuItemId);
    revalidatePath("/admin/fnb");
    return ok({ archived: true });
  } catch (err) {
    return handleActionError(err);
  }
}
