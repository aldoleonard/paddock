"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isPaymentSimulatorEnabled } from "@/lib/env";
import { fail, handleActionError, ok } from "@/lib/errors";
import { applyPaymentResult, fetchMidtransStatus } from "@/server/services/midtrans.service";
import { getOwnedPayment } from "@/server/services/package.service";
import { paymentIdSchema } from "@/server/validators/booking.validator";

export async function syncPaymentStatusAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER", "ADMIN"]);
    const parsed = paymentIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID pembayaran tidak valid.");

    const payment = await getOwnedPayment(actor, parsed.data.paymentId);
    const remote = await fetchMidtransStatus(payment.orderId);
    const res = await applyPaymentResult({
      orderId: payment.orderId,
      normalizedStatus: remote.normalizedStatus,
      rawPayload: remote.rawPayload,
      midtransTransactionId: remote.midtransTransactionId,
      midtransStatus: remote.midtransStatus,
    });

    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    if (payment.bookingId) revalidatePath(`/bookings/${payment.bookingId}`);
    revalidatePath("/packages");
    revalidatePath("/tournaments");
    revalidatePath("/floor-plan");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function simulatePaymentSuccessAction(input: unknown) {
  try {
    if (!isPaymentSimulatorEnabled()) {
      return fail("FORBIDDEN", "Simulator pembayaran tidak aktif di lingkungan ini.");
    }

    const actor = await requireRole(["CUSTOMER", "ADMIN"]);
    const parsed = paymentIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID pembayaran tidak valid.");

    const payment = await getOwnedPayment(actor, parsed.data.paymentId);
    const res = await applyPaymentResult({
      orderId: payment.orderId,
      normalizedStatus: "SETTLED",
      rawPayload: {
        simulated: true,
        order_id: payment.orderId,
        transaction_status: "settlement",
        simulated_by: actor.id,
      },
      midtransTransactionId: `SIM-${Date.now()}`,
      midtransStatus: "settlement",
      isSimulated: true,
    });

    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    if (payment.bookingId) revalidatePath(`/bookings/${payment.bookingId}`);
    revalidatePath("/packages");
    revalidatePath("/tournaments");
    revalidatePath("/floor-plan");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}
