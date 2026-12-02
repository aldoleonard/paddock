"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import {
  addOperatorSessionFnbOrder,
  cancelPendingFnbOrder,
  confirmCustomerFnbOrder,
  createCustomerSelfFnbOrder,
  createQuickCounterSale,
  voidFnbOrderItem,
} from "@/server/services/fnb.service";
import {
  counterSaleSchema,
  orderIdSchema,
  sessionFnbOrderSchema,
  voidFnbItemSchema,
} from "@/server/validators/operator.validator";

export async function createCustomerFnbOrderAction(input: unknown) {
  try {
    const actor = await requireRole(["CUSTOMER"]);
    const parsed = sessionFnbOrderSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Pesanan F&B tidak valid.");
    const order = await createCustomerSelfFnbOrder(actor, parsed.data);
    revalidatePath(`/bookings/${parsed.data.bookingId}`);
    revalidatePath("/operator");
    return ok({ orderId: order.id, total: order.total });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function addOperatorFnbOrderAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = sessionFnbOrderSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Pesanan F&B tidak valid.");
    const order = await addOperatorSessionFnbOrder(actor, parsed.data);
    revalidatePath("/operator");
    revalidatePath(`/bookings/${parsed.data.bookingId}`);
    return ok({ orderId: order.id, total: order.total });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function confirmFnbOrderAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = orderIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID pesanan tidak valid.");
    await confirmCustomerFnbOrder(actor, parsed.data.orderId);
    revalidatePath("/operator");
    return ok({ confirmed: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function cancelFnbOrderAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = orderIdSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "ID pesanan tidak valid.");
    await cancelPendingFnbOrder(actor, parsed.data.orderId, parsed.data.reason);
    revalidatePath("/operator");
    return ok({ cancelled: true });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function voidFnbItemAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = voidFnbItemSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Alasan void wajib diisi.");
    const res = await voidFnbOrderItem(actor, parsed.data.orderItemId, parsed.data.reason);
    revalidatePath("/operator");
    return ok(res);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createCounterSaleAction(input: unknown) {
  try {
    const actor = await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = counterSaleSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Data penjualan counter tidak valid.");
    const res = await createQuickCounterSale(actor, parsed.data);
    revalidatePath("/operator");
    revalidatePath("/operator/shift");
    return ok({
      orderId: res.order.id,
      total: res.order.total,
      changeAmount: res.payment.changeAmount ?? 0,
    });
  } catch (err) {
    return handleActionError(err);
  }
}
