import { z } from "zod";

const boolString = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
    DATABASE_URL_TEST: z.string().optional(),
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET minimal 32 karakter"),
    AUTH_URL: z.string().url().default("http://localhost:3000"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    MIDTRANS_SERVER_KEY: z.string().min(1).default("SB-Mid-server-placeholder"),
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: z.string().min(1).default("SB-Mid-client-placeholder"),
    MIDTRANS_IS_PRODUCTION: boolString,
    NEXT_PUBLIC_MIDTRANS_SANDBOX: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    PAYMENT_SIMULATOR_ENABLED: boolString,
    DEMO_MODE: boolString,
    CRON_SECRET: z.string().min(8).default("paddock-dev-cron-secret"),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.MIDTRANS_IS_PRODUCTION && data.PAYMENT_SIMULATOR_ENABLED) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["PAYMENT_SIMULATOR_ENABLED"],
        message: "PAYMENT_SIMULATOR_ENABLED wajib false saat MIDTRANS_IS_PRODUCTION=true",
      });
    }
    if (data.NODE_ENV === "production" && data.DEMO_MODE && data.MIDTRANS_IS_PRODUCTION) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DEMO_MODE"],
        message: "DEMO_MODE wajib false pada lingkungan production Midtrans",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isDemoModeEnabled(): boolean {
  return process.env.DEMO_MODE === "true" && process.env.MIDTRANS_IS_PRODUCTION !== "true";
}

export function isGoogleAuthEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function isPaymentSimulatorEnabled(): boolean {
  if (process.env.MIDTRANS_IS_PRODUCTION === "true") return false;
  return (
    process.env.PAYMENT_SIMULATOR_ENABLED === "true" &&
    (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_MIDTRANS_SANDBOX === "true")
  );
}
