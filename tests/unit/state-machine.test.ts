import type { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { DomainError } from "@/lib/errors";
import {
  assertBookingTransition,
  assertFnbOrderTransition,
  assertMatchTransition,
  assertPaymentTransition,
  assertRegistrationTransition,
  assertShiftTransition,
  assertTournamentTransition,
} from "@/server/domain/state-machine";

describe("Booking state machine", () => {
  const validPairs: Array<[BookingStatus, BookingStatus]> = [
    ["PENDING_PAYMENT", "CONFIRMED"],
    ["PENDING_PAYMENT", "CANCELLED"],
    ["PENDING_PAYMENT", "EXPIRED"],
    ["CONFIRMED", "ACTIVE"],
    ["CONFIRMED", "CANCELLED"],
    ["CONFIRMED", "NO_SHOW"],
    ["ACTIVE", "COMPLETED"],
  ];

  it.each(validPairs)("allows %s -> %s", (from, to) => {
    expect(() => assertBookingTransition(from, to)).not.toThrow();
  });

  const terminalStates: BookingStatus[] = ["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW"];
  const allStates: BookingStatus[] = [
    "PENDING_PAYMENT",
    "CONFIRMED",
    "ACTIVE",
    "COMPLETED",
    "CANCELLED",
    "EXPIRED",
    "NO_SHOW",
  ];

  it("rejects every transition out of terminal states", () => {
    for (const from of terminalStates) {
      for (const to of allStates) {
        expect(() => assertBookingTransition(from, to)).toThrowError(DomainError);
      }
    }
  });

  it("rejects skipping states (PENDING_PAYMENT -> ACTIVE / COMPLETED)", () => {
    expect(() => assertBookingTransition("PENDING_PAYMENT", "ACTIVE")).toThrowError(DomainError);
    expect(() => assertBookingTransition("PENDING_PAYMENT", "COMPLETED")).toThrowError(DomainError);
    expect(() => assertBookingTransition("CONFIRMED", "COMPLETED")).toThrowError(DomainError);
    expect(() => assertBookingTransition("ACTIVE", "CANCELLED")).toThrowError(DomainError);
  });
});

describe("Other entity state machines", () => {
  it("enforces CashierShift OPEN -> CLOSED and blocks reopen", () => {
    expect(() => assertShiftTransition("OPEN", "CLOSED")).not.toThrow();
    expect(() => assertShiftTransition("CLOSED", "OPEN")).toThrowError(DomainError);
  });

  it("enforces Tournament lifecycle", () => {
    expect(() => assertTournamentTransition("DRAFT", "OPEN_REGISTRATION")).not.toThrow();
    expect(() => assertTournamentTransition("OPEN_REGISTRATION", "ONGOING")).not.toThrow();
    expect(() => assertTournamentTransition("ONGOING", "COMPLETED")).not.toThrow();
    expect(() => assertTournamentTransition("COMPLETED", "ONGOING")).toThrowError(DomainError);
  });

  it("enforces Registration, FnbOrder, Payment, and Match transitions", () => {
    expect(() => assertRegistrationTransition("PENDING_PAYMENT", "CONFIRMED")).not.toThrow();
    expect(() => assertRegistrationTransition("EXPIRED", "CONFIRMED")).toThrowError(DomainError);
    expect(() => assertFnbOrderTransition("PENDING_DELIVERY", "DELIVERED")).not.toThrow();
    expect(() => assertFnbOrderTransition("DELIVERED", "CANCELLED")).toThrowError(DomainError);
    expect(() => assertPaymentTransition("PENDING", "SETTLED")).not.toThrow();
    expect(() => assertPaymentTransition("SETTLED", "REFUND_DUE")).not.toThrow();
    expect(() => assertPaymentTransition("REFUNDED", "SETTLED")).toThrowError(DomainError);
    expect(() => assertMatchTransition("READY", "COMPLETED")).not.toThrow();
    expect(() => assertMatchTransition("PENDING", "COMPLETED")).toThrowError(DomainError);
  });
});
