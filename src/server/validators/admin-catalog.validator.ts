import { z } from "zod";

export const upsertUnitSchema = z.object({
  id: z.string().optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Kode minimal 2 karakter")
    .max(20, "Kode maksimal 20 karakter")
    .regex(/^[A-Z0-9-]+$/, "Kode hanya boleh huruf kapital, angka, dan tanda '-'"),
  name: z.string().trim().min(2).max(80),
  zoneId: z.string().min(1, "Zona wajib dipilih"),
  consoleType: z.enum(["PS4", "PS5"]),
  displaySpec: z.string().trim().min(2).max(120),
  capacity: z.coerce.number().int().min(1).max(10),
  includedControllers: z.coerce.number().int().min(1).max(4),
  maxExtraControllers: z.coerce.number().int().min(0).max(4),
  gridRow: z.coerce.number().int().min(1).max(20),
  gridCol: z.coerce.number().int().min(1).max(20),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const setUnitMaintenanceSchema = z.object({
  unitId: z.string().min(1),
  maintenance: z.boolean(),
  confirm: z.boolean().default(false),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const archiveUnitSchema = z.object({
  unitId: z.string().min(1),
});

export const upsertGameSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2, "Judul minimal 2 karakter").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan '-'")
    .optional(),
  genre: z.string().trim().max(120).optional().nullable(),
  coverUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || v.startsWith("/uploads/") || /^https?:\/\/.+/.test(v),
      "Path atau URL poster tidak valid",
    )
    .optional()
    .nullable(),
  maxPlayers: z.coerce.number().int().min(1).max(16).optional().nullable(),
  isPopular: z.boolean().default(false),
});

export const setGameUnitsSchema = z.object({
  gameId: z.string().min(1),
  unitIds: z.array(z.string().min(1)),
});

export const archiveGameSchema = z.object({
  gameId: z.string().min(1),
});

export const upsertRateRulesSchema = z.object({
  rules: z
    .array(
      z.object({
        zoneId: z.string().min(1),
        dayType: z.enum(["WEEKDAY", "WEEKEND"]),
        hourlyRate: z.coerce.number().int().min(0).max(10_000_000),
      }),
    )
    .min(1),
});

export const upsertDurationPackageSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  zoneId: z.string().min(1),
  dayRule: z.enum(["ANY", "WEEKDAY", "WEEKEND"]),
  durationMinutes: z.coerce.number().int().min(30).max(1440),
  price: z.coerce.number().int().min(0).max(50_000_000),
  fixedStartTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam HH:mm")
    .optional()
    .nullable()
    .or(z.literal("")),
  isOvernight: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const upsertPrepaidPackageSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  minutes: z.coerce.number().int().min(60).max(60_000),
  price: z.coerce.number().int().min(0).max(50_000_000),
  sortOrder: z.coerce.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});

export const updateZoneMultiplierSchema = z.object({
  zoneId: z.string().min(1),
  balanceMultiplier: z.coerce.number().min(0.5).max(5),
});

export const updateBusinessSettingsSchema = z.object({
  loungeName: z.string().trim().min(2).max(80),
  loungeAddress: z.string().trim().min(2).max(200),
  loungePhone: z.string().trim().min(5).max(30),
  openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  closeTime: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/),
  overnightEndTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  holdMinutes: z.coerce.number().int().min(5).max(60),
  dpPercent: z.coerce.number().int().min(10).max(100),
  cancelCutoffHours: z.coerce.number().int().min(0).max(48),
  graceMinutes: z.coerce.number().int().min(5).max(30),
  warningMinutes: z.coerce.number().int().min(5).max(30),
  overtimeGraceMinutes: z.coerce.number().int().min(0).max(30),
  overtimeBlockMinutes: z.coerce.number().int().min(5).max(60),
});

export const upsertMenuItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  category: z.enum(["FOOD", "DRINK", "ADDON"]),
  price: z.coerce.number().int().min(0).max(10_000_000),
  stock: z.coerce.number().int().min(0).max(100_000).nullable(),
  isControllerAddon: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

export const adjustStockSchema = z.object({
  menuItemId: z.string().min(1),
  delta: z.coerce.number().int().refine((n) => n !== 0, "Perubahan stok tidak boleh 0"),
  note: z.string().trim().min(2, "Catatan penyesuaian wajib diisi").max(300),
});

export const archiveMenuItemSchema = z.object({
  menuItemId: z.string().min(1),
});
