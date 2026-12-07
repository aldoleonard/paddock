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
  paymentChannel: z.enum(["QRIS", "BCA_VA", "BNI_VA", "BRI_VA"]).optional(),
  expectedTotal: z.coerce.number().int().min(0),
});

export const cancelBookingSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().trim().max(300).optional(),
});

export const extendMyBookingSchema = z.object({
  bookingId: z.string().min(1),
  addMinutes: z.coerce
    .number()
    .int()
    .refine((v) => v === 30 || v === 60 || v === 120, "Durasi perpanjangan harus 30, 60, atau 120 menit."),
  useBalance: z.boolean().default(false),
});

export const paymentIdSchema = z.object({
  paymentId: z.string().min(1),
});

export const purchasePackageSchema = z.object({
  prepaidPackageId: z.string().min(1),
  paymentChannel: z.enum(["QRIS", "BCA_VA", "BNI_VA", "BRI_VA"]).default("QRIS"),
});
