import { z } from "zod";

export const slotAvailabilitySchema = z.object({
  unitCode: z.string().trim().min(1).max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD"),
});

export const quoteBookingSchema = z.object({
  unitCode: z.string().trim().min(1).max(30),
  startAt: z.string().datetime({ offset: true }),
  durationMinutes: z.coerce.number().int().min(30).max(1440).optional(),
  durationPackageId: z.string().min(1).optional().nullable(),
  extraControllers: z.coerce.number().int().min(0).max(4).default(0),
});

export const createBookingSchema = quoteBookingSchema.extend({
  paymentPlan: z.enum(["DP", "FULL", "BALANCE"]),
  expectedTotal: z.coerce.number().int().min(0),
});

export const cancelBookingSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().trim().max(300).optional(),
});

export const paymentIdSchema = z.object({
  paymentId: z.string().min(1),
});

export const purchasePackageSchema = z.object({
  prepaidPackageId: z.string().min(1),
});
