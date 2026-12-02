import type {
  BookingStatus,
  FnbOrderStatus,
  MatchStatus,
  PaymentStatus,
  RegistrationStatus,
  ShiftStatus,
  TournamentStatus,
} from "@prisma/client";
import { DomainError } from "@/lib/errors";

export const BOOKING_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["ACTIVE", "CANCELLED", "NO_SHOW"],
  ACTIVE: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  NO_SHOW: [],
};

export const REGISTRATION_TRANSITIONS: Readonly<
  Record<RegistrationStatus, readonly RegistrationStatus[]>
> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["CANCELLED"],
  CANCELLED: [],
  EXPIRED: [],
};

export const TOURNAMENT_TRANSITIONS: Readonly<
  Record<TournamentStatus, readonly TournamentStatus[]>
> = {
  DRAFT: ["OPEN_REGISTRATION", "CANCELLED"],
  OPEN_REGISTRATION: ["ONGOING", "CANCELLED"],
  ONGOING: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const FNB_ORDER_TRANSITIONS: Readonly<Record<FnbOrderStatus, readonly FnbOrderStatus[]>> = {
  PENDING_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const PAYMENT_TRANSITIONS: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
  PENDING: ["SETTLED", "EXPIRED", "CANCELLED", "FAILED"],
  SETTLED: ["REFUND_DUE", "REFUNDED"],
  REFUND_DUE: ["REFUNDED"],
  EXPIRED: [],
  CANCELLED: [],
  FAILED: [],
  REFUNDED: [],
};

export const MATCH_TRANSITIONS: Readonly<Record<MatchStatus, readonly MatchStatus[]>> = {
  PENDING: ["READY", "BYE"],
  READY: ["COMPLETED"],
  COMPLETED: [],
  BYE: [],
};

export const SHIFT_TRANSITIONS: Readonly<Record<ShiftStatus, readonly ShiftStatus[]>> = {
  OPEN: ["CLOSED"],
  CLOSED: [],
};

export function assertBookingTransition(from: BookingStatus, to: BookingStatus): void {
  if (!BOOKING_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status booking dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "Booking", from, to },
    );
  }
}

export function assertRegistrationTransition(
  from: RegistrationStatus,
  to: RegistrationStatus,
): void {
  if (!REGISTRATION_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status registrasi dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "TournamentRegistration", from, to },
    );
  }
}

export function assertTournamentTransition(from: TournamentStatus, to: TournamentStatus): void {
  if (!TOURNAMENT_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status turnamen dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "Tournament", from, to },
    );
  }
}

export function assertFnbOrderTransition(from: FnbOrderStatus, to: FnbOrderStatus): void {
  if (!FNB_ORDER_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status pesanan F&B dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "FnbOrder", from, to },
    );
  }
}

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!PAYMENT_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status pembayaran dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "Payment", from, to },
    );
  }
}

export function assertMatchTransition(from: MatchStatus, to: MatchStatus): void {
  if (!MATCH_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status pertandingan dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "Match", from, to },
    );
  }
}

export function assertShiftTransition(from: ShiftStatus, to: ShiftStatus): void {
  if (!SHIFT_TRANSITIONS[from].includes(to)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Transisi status shift dari ${from} ke ${to} tidak diizinkan.`,
      { entity: "CashierShift", from, to },
    );
  }
}
