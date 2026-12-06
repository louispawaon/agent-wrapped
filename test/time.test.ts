import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addDays,
  isWithinPeriod,
  localDateKey,
  periodEnd,
  resolveTimezone,
  toCompactDate,
} from "../src/time.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("time", () => {
  it("uses the requested timezone for the date key", () => {
    expect(localDateKey(new Date("2026-01-01T00:30:00.000Z"), "Asia/Tokyo")).toBe("2026-01-01");
    expect(localDateKey(new Date("2026-01-01T00:30:00.000Z"), "America/Los_Angeles")).toBe(
      "2025-12-31",
    );
  });

  it("does day arithmetic across month and year boundaries", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("caps the period at 2026-12-31 and rejects runs before 2026", () => {
    expect(periodEnd(new Date("2026-06-15T12:00:00.000Z"), "UTC")).toBe("2026-06-15");
    expect(periodEnd(new Date("2027-01-02T12:00:00.000Z"), "UTC")).toBe("2026-12-31");
    expect(() => periodEnd(new Date("2025-12-31T12:00:00.000Z"), "UTC")).toThrow(
      /before 2026-01-01/u,
    );
  });

  it("validates and fallbacks timezones", () => {
    expect(resolveTimezone("Asia/Tokyo").timeZone).toBe("Asia/Tokyo");
    expect(() => resolveTimezone("Not/AZone")).toThrow(/Invalid IANA timezone/u);
    expect(() => resolveTimezone("+05:30")).toThrow(/Invalid IANA timezone/u);
    expect(resolveTimezone().timeZone.length).toBeGreaterThan(0);
  });

  it("falls back to UTC with a warning when the host timezone is unavailable", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "",
    } as Intl.ResolvedDateTimeFormatOptions);
    const result = resolveTimezone();
    expect(result.timeZone).toBe("UTC");
    expect(result.warning?.code).toBe("TIMEZONE_FALLBACK");
  });

  it("falls back to UTC when the host timezone is a fixed offset", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "+05:30",
    } as Intl.ResolvedDateTimeFormatOptions);
    const result = resolveTimezone();
    expect(result.timeZone).toBe("UTC");
    expect(result.warning?.code).toBe("TIMEZONE_FALLBACK");
  });

  it("compares date keys inclusively", () => {
    expect(isWithinPeriod("2026-01-01", "2026-01-01", "2026-12-31")).toBe(true);
    expect(isWithinPeriod("2025-12-31", "2026-01-01", "2026-12-31")).toBe(false);
    expect(toCompactDate("2026-01-01")).toBe("20260101");
  });
});
