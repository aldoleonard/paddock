"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, handleActionError, ok } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { formatWibDateShort, formatWibDateTimeShort, formatWibTime } from "@/lib/time";
import {
  addExtraControllersToSession,
  checkInBooking,
  checkoutSession,
  createWalkInSession,
  extendActiveSession,
  getReceiptData,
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

export async function lookupCheckInBookingAction(input: unknown) {
  try {
    await requireRole(["OPERATOR", "ADMIN"]);
    const parsed = checkInSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Format kode booking tidak valid.");

    const booking = await prisma.booking.findUnique({
      where: { code: parsed.data.bookingIdOrCode.trim().toUpperCase() },
      include: {
        user: { select: { name: true, phone: true } },
        unit: {
          select: {
            code: true,
            name: true,
            consoleType: true,
            zone: { select: { name: true } },
          },
        },
        charges: { select: { amount: true } },
      },
    });

    if (!booking) {
      return fail(
        "NOT_FOUND",
        `Kode booking ${parsed.data.bookingIdOrCode.trim().toUpperCase()} tidak ditemukan.`,
      );
    }

    const totalAmount =
      booking.totalAmount ?? booking.charges.reduce((sum, c) => sum + c.amount, 0);
    const remainingAmount = Math.max(0, totalAmount - booking.paidAmount);

    return ok({
      code: booking.code,
      status: booking.status,
      customerName: booking.user?.name ?? booking.walkInName ?? "Walk-In",
      customerPhone: booking.user?.phone ?? booking.walkInPhone ?? null,
      unitCode: booking.unit.code,
      unitName: booking.unit.name,
      zoneName: booking.unit.zone.name,
      consoleType: booking.unit.consoleType,
      dateLabel: formatWibDateShort(booking.startAt),
      startLabel: formatWibTime(booking.startAt),
      endLabel: formatWibTime(booking.endAt),
      totalAmount,
      paidAmount: booking.paidAmount,
      remainingAmount,
      balanceMinutesUsed: booking.balanceMinutesUsed,
    });
  } catch (err) {
    return handleActionError(err);
  }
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

export interface ReceiptModalData {
  kind: "SESSION" | "COUNTER_SALE";
  lounge: { name: string; address: string; phone: string };
  codeLabel: string;
  codeValue: string;
  unitLabel?: string;
  customerName?: string;
  timeLabel: string;
  lines: Array<{ label: string; valueLabel: string }>;
  totalAmount: number;
  payments: Array<{
    method: string;
    amount: number;
    cashTendered: number | null;
    changeAmount: number | null;
  }>;
}

export async function getReceiptDataAction(id: string) {
  try {
    await requireRole(["OPERATOR", "ADMIN"]);
    if (!id || typeof id !== "string") {
      return fail("VALIDATION_ERROR", "ID struk tidak valid.");
    }
    const receipt = await getReceiptData(id);
    if (receipt.kind === "SESSION") {
      const lines: ReceiptModalData["lines"] = [
        ...receipt.booking.charges.map((c) => ({
          label: c.description,
          valueLabel: c.minutesFromBalance > 0 ? `${c.minutesFromBalance}m` : "",
          amount: c.minutesFromBalance > 0 ? null : c.amount,
        })),
        ...receipt.booking.fnbOrders.flatMap((o) =>
          o.items
            .filter((it) => !it.voidedAt)
            .map((it) => ({
              label: `${it.nameSnapshot} ×${it.quantity}`,
              valueLabel: "",
              amount: it.subtotal,
            })),
        ),
      ].map((l) => ({
        label: l.label,
        valueLabel: l.amount === null ? l.valueLabel : `Rp ${l.amount.toLocaleString("id-ID")}`,
      }));

      const dto: ReceiptModalData = {
        kind: "SESSION",
        lounge: receipt.lounge,
        codeLabel: "Kode Sesi",
        codeValue: receipt.booking.code,
        unitLabel: `${receipt.booking.unit.code} (${receipt.booking.unit.consoleType})`,
        customerName: receipt.booking.user?.name ?? receipt.booking.walkInName ?? "Walk-In",
        timeLabel: formatWibDateTimeShort(receipt.booking.checkedOutAt ?? receipt.booking.endAt),
        lines,
        totalAmount: receipt.booking.totalAmount ?? receipt.booking.baseAmount,
        payments: receipt.booking.payments.map((p) => ({
          method: p.method,
          amount: p.amount,
          cashTendered: p.cashTendered,
          changeAmount: p.changeAmount,
        })),
      };
      return ok(dto);
    }

    const dto: ReceiptModalData = {
      kind: "COUNTER_SALE",
      lounge: receipt.lounge,
      codeLabel: "Order",
      codeValue: receipt.fnbOrder.payment?.orderId ?? receipt.fnbOrder.id.slice(-8),
      timeLabel: formatWibDateTimeShort(receipt.fnbOrder.createdAt),
      lines: receipt.fnbOrder.items.map((it) => ({
        label: `${it.nameSnapshot} ×${it.quantity}`,
        valueLabel: `Rp ${it.subtotal.toLocaleString("id-ID")}`,
      })),
      totalAmount: receipt.fnbOrder.total,
      payments: receipt.fnbOrder.payment
        ? [
            {
              method: receipt.fnbOrder.payment.method,
              amount: receipt.fnbOrder.total,
              cashTendered: receipt.fnbOrder.payment.cashTendered,
              changeAmount: receipt.fnbOrder.payment.changeAmount,
            },
          ]
        : [],
    };
    return ok(dto);
  } catch (err) {
    return handleActionError(err);
  }
}
