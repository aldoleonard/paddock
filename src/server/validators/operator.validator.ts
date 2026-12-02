import { z } from "zod";

export const openShiftSchema = z.object({
  openingCash: z.coerce.number().int().min(0).max(50_000_000),
});

export const closeShiftSchema = z.object({
  shiftId: z.string().min(1),
  actualCash: z.coerce.number().int().min(0).max(500_000_000),
  closingNote: z.string().max(300).optional(),
});

export const checkInSchema = z.object({
  bookingIdOrCode: z.string().trim().min(1),
});

export const walkInSchema = z.object({
  unitCode: z.string().trim().min(1),
  durationMinutes: z.coerce.number().int().min(30).max(480),
  walkInName: z.string().trim().min(2).max(80),
  walkInPhone: z.string().trim().max(20).optional(),
  extraControllers: z.coerce.number().int().min(0).max(4).default(0),
});

export const extendSessionSchema = z.object({
  bookingId: z.string().min(1),
  addMinutes: z.coerce.number().int().min(30).max(360),
});

export const transferSessionSchema = z.object({
  bookingId: z.string().min(1),
  toUnitCode: z.string().trim().min(1),
  reason: z.string().trim().max(200).optional(),
});

export const addExtraControllersSchema = z.object({
  bookingId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(4),
});

export const checkoutSessionSchema = z.object({
  bookingId: z.string().min(1),
  controllersVerified: z.boolean(),
  controllersReturned: z.coerce.number().int().min(0).max(8),
  handoverNote: z.string().trim().max(300).optional(),
  penaltyAmount: z.coerce.number().int().min(0).max(10_000_000).default(0),
  penaltyReason: z.string().trim().max(200).optional(),
  paymentMethod: z.enum(["CASH", "QRIS_SIM"]),
  cashTendered: z.coerce.number().int().min(0).max(500_000_000).optional(),
});

export const noShowSchema = z.object({
  bookingId: z.string().min(1),
});

const fnbItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(50),
});

export const sessionFnbOrderSchema = z.object({
  bookingId: z.string().min(1),
  items: z.array(fnbItemSchema).min(1),
  note: z.string().trim().max(200).optional(),
});

export const orderIdSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().max(200).optional(),
});

export const voidFnbItemSchema = z.object({
  orderItemId: z.string().min(1),
  reason: z.string().trim().min(2).max(200),
});

export const counterSaleSchema = z.object({
  items: z.array(fnbItemSchema).min(1),
  method: z.enum(["CASH", "QRIS_SIM"]),
  cashTendered: z.coerce.number().int().min(0).max(500_000_000).optional(),
  note: z.string().trim().max(200).optional(),
});
