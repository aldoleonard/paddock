"use server";

import { revalidatePath } from "next/cache";
import { auth, requireRole } from "@/lib/auth";
import { type ActionResult, fail, handleActionError, ok } from "@/lib/errors";
import {
  cancelCustomerBooking,
  createOnlineBooking,
  extendCustomerActiveBooking,
  findUserOverlappingBooking,
  quoteBookingForUnit,
} from "@/server/services/booking.service";
import { getSlotAvailability, type SlotItemDto } from "@/server/services/overlap.service";
import {
  cancelBookingSchema,
  createBookingSchema,
  extendMyBookingSchema,
  quoteBookingSchema,
  slotAvailabilitySchema,
} from "@/server/validators/booking.validator";

export async function getSlotAvailabilityAction(
  input: unknown,
): Promise<ActionResult<{ slots: SlotItemDto[] }>> {
  try {
    const parsed = slotAvailabilitySchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Unit atau tanggal tidak valid.");
    }
    const res = await getSlotAvailability(parsed.data.unitCode, parsed.data.date);
    return ok({ slots: res.slots });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function quoteBookingAction(input: unknown) {
  try {
    const parsed = quoteBookingSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Input kalkulasi tarif tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const res = await quoteBookingForUnit(parsed.data);
    const session = await auth();
    const overlapping =
      session?.user?.role === "CUSTOMER"
        ? await findUserOverlappingBooking(
            session.user.id,
            parsed.data.unitCode,
            res.startAt,
            res.endAt,
          )
        : null;
    return ok({
      quote: res.quote,
      startAt: res.startAt.toISOString(),
      endAt: res.endAt.toISOString(),
      overlapping,
    });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createBookingAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = createBookingSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Data booking tidak valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }
    const res = await createOnlineBooking(actor, parsed.data);
    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    revalidatePath("/floor-plan");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function cancelMyBookingAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = cancelBookingSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID booking tidak valid.");
    const res = await cancelCustomerBooking(actor, parsed.data.bookingId, parsed.data.reason);
    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    revalidatePath(`/bookings/${parsed.data.bookingId}`);
    revalidatePath("/floor-plan");
    revalidatePath("/packages");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function extendMyBookingAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = extendMyBookingSchema.safeParse(input);
    if (!parsed.success) {
      return fail(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Input perpanjangan tidak valid.",
      );
    }
    const res = await extendCustomerActiveBooking(actor, parsed.data);
    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    revalidatePath(`/bookings/${parsed.data.bookingId}`);
    revalidatePath("/floor-plan");
    revalidatePath("/packages");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}
