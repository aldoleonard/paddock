"use server";

import { AuthError } from "next-auth";
import { getHomeRouteForRole, signIn, signOut } from "@/lib/auth";
import { isDemoModeEnabled } from "@/lib/env";
import { type ActionResult, fail, handleActionError, ok } from "@/lib/errors";
import { checkRateLimit, peekRateLimit } from "@/lib/rate-limit";
import {
  DEMO_ACCOUNTS,
  getUserRoleByEmail,
  registerCustomerAccount,
} from "@/server/services/auth.service";
import {
  demoLoginSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  sanitizeCallbackUrl,
} from "@/server/validators/auth.validator";

const LOGIN_LIMIT_OPTS = { max: 10, windowMs: 15 * 60_000 };

function formatWaitMinutes(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `${minutes} menit`;
}

export async function loginWithCredentialsAction(input: {
  email: string;
  password: string;
  callbackUrl?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  let normalizedEmail = "";
  try {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Periksa email dan password Anda.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    normalizedEmail = parsed.data.email;
    const preCheck = peekRateLimit(`login:${normalizedEmail}`, LOGIN_LIMIT_OPTS);
    if (!preCheck.allowed) {
      return fail(
        "RATE_LIMITED",
        `Terlalu banyak percobaan login. Coba lagi dalam ${formatWaitMinutes(preCheck.retryAfterSeconds)}.`,
      );
    }

    await signIn("credentials", {
      email: normalizedEmail,
      password: parsed.data.password,
      redirect: false,
    });

    const role = (await getUserRoleByEmail(normalizedEmail)) ?? "CUSTOMER";
    const safeCallback = sanitizeCallbackUrl(parsed.data.callbackUrl);
    const redirectTo =
      role === "CUSTOMER" && safeCallback ? safeCallback : getHomeRouteForRole(role);

    return ok({ redirectTo });
  } catch (err) {
    if (err instanceof AuthError) {
      if (normalizedEmail) {
        const postCheck = peekRateLimit(`login:${normalizedEmail}`, LOGIN_LIMIT_OPTS);
        if (!postCheck.allowed) {
          return fail(
            "RATE_LIMITED",
            `Terlalu banyak percobaan login gagal. Coba lagi dalam ${formatWaitMinutes(postCheck.retryAfterSeconds)}.`,
          );
        }
      }
      return fail("UNAUTHENTICATED", "Email atau password salah.");
    }
    return handleActionError(err);
  }
}

export async function requestPasswordResetAction(input: {
  email: string;
}): Promise<ActionResult<{ message: string }>> {
  try {
    const parsed = forgotPasswordSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Masukkan alamat email yang valid.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    const limit = checkRateLimit(`reset:${parsed.data.email}`, {
      max: 3,
      windowMs: 15 * 60_000,
    });
    if (!limit.allowed) {
      return fail(
        "RATE_LIMITED",
        `Permintaan reset terlalu sering. Tunggu ${formatWaitMinutes(limit.retryAfterSeconds)} lalu coba lagi.`,
      );
    }

    // Anti-user-enumeration: selalu balas netral tanpa membocorkan apakah email terdaftar.
    return ok({
      message:
        "Jika email terdaftar di PadDock, permintaan reset sandi telah dicatat. Untuk pemulihan cepat hari ini, hubungi kasir PadDock lewat WhatsApp dengan menyertakan email akun Anda.",
    });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function registerCustomerAction(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  callbackUrl?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Periksa kembali data pendaftaran Anda.", {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    await registerCustomerAccount(parsed.data);

    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });

    const safeCallback = sanitizeCallbackUrl(parsed.data.callbackUrl);
    return ok({ redirectTo: safeCallback ?? "/dashboard" });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function demoLoginAction(input: {
  role: "CUSTOMER" | "OPERATOR" | "ADMIN";
}): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    if (!isDemoModeEnabled()) {
      return fail("FORBIDDEN", "Mode demo tidak aktif.");
    }

    const parsed = demoLoginSchema.safeParse(input);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Role demo tidak valid.");
    }

    const account = DEMO_ACCOUNTS[parsed.data.role];
    await signIn("credentials", {
      email: account.email,
      password: account.password,
      redirect: false,
    });

    return ok({ redirectTo: getHomeRouteForRole(parsed.data.role) });
  } catch (err) {
    if (err instanceof AuthError) {
      return fail("UNAUTHENTICATED", "Akun demo belum tersedia. Jalankan npm run db:seed.");
    }
    return handleActionError(err);
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
