import type { DayType, PackageDayRule } from "@prisma/client";
import { DomainError } from "@/lib/errors";
import { dayTypeOf, formatWibTime } from "@/lib/time";

export interface QuoteLineItem {
  type: "RENTAL" | "ADDON";
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface BookingQuoteInput {
  startAt: Date;
  durationMinutes?: number;
  hourlyRate: number;
  balanceMultiplier: number;
  dpPercent: number;
  extraControllers: number;
  controllerAddonPrice: number;
  durationPackage?: {
    id: string;
    name: string;
    dayRule: PackageDayRule;
    durationMinutes: number;
    price: number;
    fixedStartTime: string | null;
    isOvernight: boolean;
  } | null;
}

export interface BookingQuoteResult {
  dayType: DayType;
  durationMinutes: number;
  rentalAmount: number;
  addonAmount: number;
  totalAmount: number;
  dpAmount: number;
  balanceMinutesRequired: number | null; // null jika memakai DurationPackage
  savings: number;
  lines: QuoteLineItem[];
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && aEnd.getTime() > bStart.getTime();
}

export function calculateBookingQuote(input: BookingQuoteInput): BookingQuoteResult {
  const dayType = dayTypeOf(input.startAt);
  const lines: QuoteLineItem[] = [];
  let durationMinutes: number;
  let rentalAmount: number;
  let savings = 0;
  let balanceMinutesRequired: number | null = null;

  if (input.durationPackage) {
    const pkg = input.durationPackage;
    if (pkg.dayRule !== "ANY" && pkg.dayRule !== dayType) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Paket ${pkg.name} hanya berlaku pada hari ${pkg.dayRule}.`,
      );
    }
    if (pkg.fixedStartTime) {
      const startWib = formatWibTime(input.startAt);
      if (startWib !== pkg.fixedStartTime) {
        throw new DomainError(
          "VALIDATION_ERROR",
          `Paket ${pkg.name} harus dimulai tepat pukul ${pkg.fixedStartTime} WIB.`,
        );
      }
    }

    durationMinutes = pkg.durationMinutes;
    rentalAmount = pkg.price;
    const normalHourlyTotal = Math.ceil((input.hourlyRate * durationMinutes) / 60);
    savings = Math.max(0, normalHourlyTotal - rentalAmount);

    lines.push({
      type: "RENTAL",
      description: `${pkg.name} (${dayType})`,
      quantity: durationMinutes,
      unitPrice: pkg.price,
      amount: rentalAmount,
    });
  } else {
    durationMinutes = input.durationMinutes ?? 60;
    if (durationMinutes <= 0) {
      throw new DomainError("VALIDATION_ERROR", "Durasi bermain harus lebih dari 0 menit.");
    }
    rentalAmount = Math.ceil((input.hourlyRate * durationMinutes) / 60);
    balanceMinutesRequired = Math.ceil(durationMinutes * input.balanceMultiplier);

    lines.push({
      type: "RENTAL",
      description: `Sewa ${durationMinutes} menit (${dayType})`,
      quantity: durationMinutes,
      unitPrice: input.hourlyRate,
      amount: rentalAmount,
    });
  }

  const addonAmount = input.extraControllers * input.controllerAddonPrice;
  if (input.extraControllers > 0) {
    lines.push({
      type: "ADDON",
      description: `Ekstra Stik ×${input.extraControllers}`,
      quantity: input.extraControllers,
      unitPrice: input.controllerAddonPrice,
      amount: addonAmount,
    });
  }

  const totalAmount = rentalAmount + addonAmount;
  const dpAmount = Math.ceil((totalAmount * input.dpPercent) / 100);

  return {
    dayType,
    durationMinutes,
    rentalAmount,
    addonAmount,
    totalAmount,
    dpAmount,
    balanceMinutesRequired,
    savings,
    lines,
  };
}

export function calculateOvertimeCharge(params: {
  endAt: Date;
  checkoutAt: Date;
  hourlyRate: number;
  overtimeGraceMinutes: number;
  overtimeBlockMinutes: number;
}): { overtimeMinutes: number; billableMinutes: number; amount: number } {
  const diffMs = params.checkoutAt.getTime() - params.endAt.getTime();
  const overtimeMinutes = Math.max(0, Math.ceil(diffMs / 60_000));
  if (overtimeMinutes <= params.overtimeGraceMinutes) {
    return { overtimeMinutes, billableMinutes: 0, amount: 0 };
  }
  const billableMinutes =
    Math.ceil(overtimeMinutes / params.overtimeBlockMinutes) * params.overtimeBlockMinutes;
  const amount = Math.ceil((params.hourlyRate * billableMinutes) / 60);
  return { overtimeMinutes, billableMinutes, amount };
}

export function calculateTransferAdjustment(params: {
  oldHourlyRate: number;
  newHourlyRate: number;
  remainingMinutes: number;
}): number {
  const diff = params.newHourlyRate - params.oldHourlyRate;
  if (diff <= 0 || params.remainingMinutes <= 0) return 0;
  return Math.ceil((diff * params.remainingMinutes) / 60);
}
