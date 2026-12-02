import { describe, expect, it } from "vitest";
import { formatDurationCompact, formatDurationMinutes, formatRupiah } from "@/lib/money";
import {
  ceilToSlot,
  dayTypeOf,
  floorToSlot,
  formatWibDate,
  formatWibTime,
  operatingWindow,
  wibDateAt,
} from "@/lib/time";
import { normalizeIndonesianPhone, sanitizeCallbackUrl } from "@/server/validators/auth.validator";

describe("WIB time helpers", () => {
  it("converts WIB date/time to exact UTC instant and back", () => {
    // 2026-12-05 00:30 WIB == 2026-12-04 17:30 UTC (Sabtu di WIB, Jumat di UTC)
    const saturdayEarlyWib = wibDateAt("2026-12-05", "00:30");
    expect(saturdayEarlyWib.toISOString()).toBe("2026-12-04T17:30:00.000Z");
    expect(formatWibDate(saturdayEarlyWib)).toBe("2026-12-05");
    expect(formatWibTime(saturdayEarlyWib)).toBe("00:30");
    expect(dayTypeOf(saturdayEarlyWib)).toBe("WEEKEND");
  });

  it("distinguishes Friday night WIB (WEEKDAY) from Saturday midnight WIB (WEEKEND)", () => {
    const fridayLate = wibDateAt("2026-12-04", "23:30");
    const saturdayStart = wibDateAt("2026-12-05", "00:00");
    expect(dayTypeOf(fridayLate)).toBe("WEEKDAY");
    expect(dayTypeOf(saturdayStart)).toBe("WEEKEND");
  });

  it("supports 24:00 closeTime in operatingWindow", () => {
    const { openAt, closeAt } = operatingWindow("2026-12-05", "10:00", "24:00");
    expect((closeAt.getTime() - openAt.getTime()) / 3_600_000).toBe(14);
  });

  it("floors and ceils to 30-minute slots in WIB", () => {
    const t = wibDateAt("2026-12-05", "14:17");
    expect(formatWibTime(floorToSlot(t, 30))).toBe("14:00");
    expect(formatWibTime(ceilToSlot(t, 30))).toBe("14:30");
  });
});

describe("Money & duration formatters", () => {
  it("formats IDR and signed variance", () => {
    expect(formatRupiah(25000)).toBe("Rp 25.000");
    expect(formatRupiah(-5000)).toBe("-Rp 5.000");
    expect(formatRupiah(5000, { signed: true })).toBe("+Rp 5.000");
    expect(formatDurationMinutes(90)).toBe("1 jam 30 menit");
    expect(formatDurationCompact(450)).toBe("7j 30m");
  });
});

describe("Auth validators helpers", () => {
  it("normalizes Indonesian phone formats to 62xxx", () => {
    expect(normalizeIndonesianPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+6281234567890")).toBe("6281234567890");
  });

  it("blocks open redirect callbackUrl values", () => {
    expect(sanitizeCallbackUrl("/booking/new?unit=PS5-01")).toBe("/booking/new?unit=PS5-01");
    expect(sanitizeCallbackUrl("//evil.com")).toBeNull();
    expect(sanitizeCallbackUrl("https://evil.com/phish")).toBeNull();
  });
});
