import { z } from "zod";

export const createTournamentSchema = z.object({
  title: z.string().trim().min(3).max(120),
  gameId: z.string().min(1),
  description: z.string().trim().min(5).max(1000),
  rules: z.string().trim().min(5).max(2000),
  prizeInfo: z.string().trim().max(300).optional(),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  registrationClosedAt: z.string().optional().nullable(),
  capacity: z.coerce
    .number()
    .int()
    .refine((v): v is 4 | 8 | 16 => v === 4 || v === 8 || v === 16, {
      message: "Kapasitas bracket harus 4, 8, atau 16.",
    }),
  entryFee: z.coerce.number().int().min(0).max(5_000_000),
  entryFeeMinutes: z.coerce.number().int().min(0).max(600).optional().nullable(),
});

export const publishTournamentSchema = z.object({
  tournamentId: z.string().min(1),
  unitIds: z.array(z.string().min(1)).min(1),
});

export const tournamentIdSchema = z.object({
  tournamentId: z.string().min(1),
  reason: z.string().trim().max(200).optional(),
});

export const registerTournamentSchema = z.object({
  tournamentId: z.string().min(1),
  paymentMethod: z.enum(["FREE", "MIDTRANS", "BALANCE"]).default("FREE"),
  paymentChannel: z.enum(["QRIS", "BCA_VA", "BNI_VA", "BRI_VA"]).default("QRIS"),
});

export const adminRemoveParticipantSchema = z.object({
  tournamentId: z.string().min(1),
  registrationId: z.string().min(1),
});

export const adminResetCooldownSchema = z.object({
  tournamentId: z.string().min(1),
  userId: z.string().min(1),
});

export const recordMatchScoreSchema = z.object({
  matchId: z.string().min(1),
  scoreA: z.coerce.number().int().min(0).max(99),
  scoreB: z.coerce.number().int().min(0).max(99),
  winReason: z.enum(["NORMAL", "WALKOVER"]).default("NORMAL"),
  walkoverWinnerId: z.string().optional(),
});

export const markRefundedSchema = z.object({
  paymentId: z.string().min(1),
  note: z.string().trim().max(200).default("Refund manual selesai"),
});

export const createOperatorSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8).max(72),
});

export const toggleStaffSchema = z.object({
  userId: z.string().min(1),
});
