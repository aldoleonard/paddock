import { describe, expect, it } from "vitest";
import { DomainError } from "@/lib/errors";
import {
  calculateBookingQuote,
  calculateOvertimeCharge,
  calculateTransferAdjustment,
  intervalsOverlap,
} from "@/server/domain/pricing";

describe("intervalsOverlap", () => {
  it("detects intersecting half-open intervals [start, end)", () => {
    const aStart = new Date("2026-12-03T10:00:00+07:00");
    const aEnd = new Date("2026-12-03T12:00:00+07:00");
    const bStart = new Date("2026-12-03T11:30:00+07:00");
    const bEnd = new Date("2026-12-03T13:00:00+07:00");
    expect(intervalsOverlap(aStart, aEnd, bStart, bEnd)).toBe(true);
  });

  it("allows adjacent back-to-back bookings (end == next start)", () => {
    const aStart = new Date("2026-12-03T10:00:00+07:00");
    const aEnd = new Date("2026-12-03T12:00:00+07:00");
    const bStart = new Date("2026-12-03T12:00:00+07:00");
    const bEnd = new Date("2026-12-03T14:00:00+07:00");
    expect(intervalsOverlap(aStart, aEnd, bStart, bEnd)).toBe(false);
  });
});

describe("calculateBookingQuote", () => {
  it("computes weekday hourly booking with extra controller and ceil DP", () => {
    // 2026-12-03 is Thursday (WEEKDAY)
    const quote = calculateBookingQuote({
      startAt: new Date("2026-12-03T14:00:00+07:00"),
      durationMinutes: 90,
      hourlyRate: 15_000,
      balanceMultiplier: 1,
      dpPercent: 50,
      extraControllers: 1,
      controllerAddonPrice: 5_000,
    });

    expect(quote.dayType).toBe("WEEKDAY");
    expect(quote.rentalAmount).toBe(22_500);
    expect(quote.addonAmount).toBe(5_000);
    expect(quote.totalAmount).toBe(27_500);
    expect(quote.dpAmount).toBe(13_750);
    expect(quote.balanceMinutesRequired).toBe(90);
  });

  it("applies 2x balance multiplier for VIP rooms", () => {
    // 2026-12-05 is Saturday (WEEKEND)
    const quote = calculateBookingQuote({
      startAt: new Date("2026-12-05T19:00:00+07:00"),
      durationMinutes: 120,
      hourlyRate: 30_000,
      balanceMultiplier: 2,
      dpPercent: 50,
      extraControllers: 0,
      controllerAddonPrice: 5_000,
    });

    expect(quote.dayType).toBe("WEEKEND");
    expect(quote.totalAmount).toBe(60_000);
    expect(quote.balanceMinutesRequired).toBe(240);
  });

  it("enforces fixedStartTime for overnight DurationPackage and sets balanceMinutesRequired=null", () => {
    const pkg = {
      id: "pkg-overnight",
      name: "Paket Begadang",
      dayRule: "ANY" as const,
      durationMinutes: 300,
      price: 45_000,
      fixedStartTime: "22:00",
      isOvernight: true,
    };

    const valid = calculateBookingQuote({
      startAt: new Date("2026-12-03T22:00:00+07:00"),
      hourlyRate: 12_000,
      balanceMultiplier: 1,
      dpPercent: 50,
      extraControllers: 0,
      controllerAddonPrice: 5_000,
      durationPackage: pkg,
    });
    expect(valid.totalAmount).toBe(45_000);
    expect(valid.savings).toBe(15_000);
    expect(valid.balanceMinutesRequired).toBeNull();

    expect(() =>
      calculateBookingQuote({
        startAt: new Date("2026-12-03T21:00:00+07:00"),
        hourlyRate: 12_000,
        balanceMultiplier: 1,
        dpPercent: 50,
        extraControllers: 0,
        controllerAddonPrice: 5_000,
        durationPackage: pkg,
      }),
    ).toThrow(DomainError);
  });
});

describe("calculateOvertimeCharge", () => {
  it("charges 0 within 5-minute grace period and rounds to 15-minute blocks after", () => {
    const endAt = new Date("2026-12-03T16:00:00+07:00");

    const withinGrace = calculateOvertimeCharge({
      endAt,
      checkoutAt: new Date("2026-12-03T16:05:00+07:00"),
      hourlyRate: 12_000,
      overtimeGraceMinutes: 5,
      overtimeBlockMinutes: 15,
    });
    expect(withinGrace.amount).toBe(0);
    expect(withinGrace.billableMinutes).toBe(0);

    const overGrace = calculateOvertimeCharge({
      endAt,
      checkoutAt: new Date("2026-12-03T16:06:00+07:00"),
      hourlyRate: 12_000,
      overtimeGraceMinutes: 5,
      overtimeBlockMinutes: 15,
    });
    expect(overGrace.billableMinutes).toBe(15);
    expect(overGrace.amount).toBe(3_000);
  });
});

describe("calculateTransferAdjustment", () => {
  it("charges prorated difference on upgrade and 0 on downgrade", () => {
    expect(
      calculateTransferAdjustment({
        oldHourlyRate: 12_000,
        newHourlyRate: 30_000,
        remainingMinutes: 40,
      }),
    ).toBe(12_000);

    expect(
      calculateTransferAdjustment({
        oldHourlyRate: 30_000,
        newHourlyRate: 12_000,
        remainingMinutes: 40,
      }),
    ).toBe(0);
  });
});
