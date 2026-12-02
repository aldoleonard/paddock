import { Prisma } from "@prisma/client";

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "SLOT_CONFLICT"
  | "UNIT_UNAVAILABLE"
  | "OUTSIDE_OPERATING_HOURS"
  | "PRICE_CHANGED"
  | "HOLD_LIMIT_REACHED"
  | "HOLD_EXPIRED"
  | "INSUFFICIENT_BALANCE"
  | "INSUFFICIENT_STOCK"
  | "INVALID_TRANSITION"
  | "CANCEL_WINDOW_PASSED"
  | "NOT_CHECKIN_WINDOW"
  | "GRACE_NOT_PASSED"
  | "SHIFT_NOT_OPEN"
  | "SHIFT_ALREADY_OPEN"
  | "PENDING_ORDERS_EXIST"
  | "HANDOVER_REQUIRED"
  | "QUOTA_FULL"
  | "ALREADY_REGISTERED"
  | "REGISTRATION_CLOSED"
  | "NOT_ENOUGH_PARTICIPANTS"
  | "MATCH_NOT_READY"
  | "INVALID_SCORE"
  | "CORRECTION_LOCKED"
  | "PAYMENT_GATEWAY_ERROR"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type ActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      code: ErrorCode;
      details?: Record<string, unknown>;
      fieldErrors?: Record<string, string[]>;
    };

export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = details;
  }
}

export function ok<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function fail<T = never>(
  code: ErrorCode,
  error: string,
  extra?: { details?: Record<string, unknown>; fieldErrors?: Record<string, string[]> },
): ActionResult<T> {
  return {
    success: false,
    code,
    error,
    ...(extra?.details ? { details: extra.details } : {}),
    ...(extra?.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
  };
}

export function handleActionError<T = never>(err: unknown): ActionResult<T> {
  if (err instanceof DomainError) {
    return fail(err.code, err.message, { details: err.details });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return fail("VALIDATION_ERROR", "Data duplikat terdeteksi. Periksa input Anda.");
    }
    if (err.code === "P2025") {
      return fail("NOT_FOUND", "Data tidak ditemukan.");
    }
  }

  const pgCode =
    typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : undefined;
  if (pgCode === "23P01") {
    return fail("SLOT_CONFLICT", "Slot waktu sudah terisi oleh booking lain.");
  }
  if (pgCode === "23514") {
    return fail("VALIDATION_ERROR", "Data melanggar batasan integritas sistem.");
  }

  console.error(
    JSON.stringify({
      level: "error",
      event: "unhandled_action_error",
      message: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString(),
    }),
  );
  return fail("INTERNAL_ERROR", "Terjadi kesalahan sistem. Silakan coba lagi.");
}
