import { CliError } from "./errors.js";
import type { Warning } from "./types.js";

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addDays(dateKey: string, delta: number): string {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (match === null) {
    throw new CliError(`Invalid date key: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day + delta));
  return date.toISOString().slice(0, 10);
}

export function localDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (year === undefined || month === undefined || day === undefined) {
    throw new CliError("Could not format the local date.");
  }
  return `${year}-${month}-${day}`;
}

function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function resolveTimezone(requested?: string): {
  timeZone: string;
  warning?: Warning;
} {
  if (requested !== undefined) {
    const trimmed = requested.trim();
    if (trimmed === "" || /^[+-]/u.test(trimmed) || !isValidTimezone(trimmed)) {
      throw new CliError(`Invalid IANA timezone: ${requested}`);
    }
    return { timeZone: trimmed };
  }

  const host = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (host !== undefined && host !== "" && !/^[+-]/u.test(host) && isValidTimezone(host)) {
    return { timeZone: host };
  }

  return {
    timeZone: "UTC",
    warning: {
      code: "TIMEZONE_FALLBACK",
      message: "The host timezone was unavailable or unsupported; UTC was used.",
    },
  };
}

export function periodEnd(now: Date, timeZone: string): string {
  const local = localDateKey(now, timeZone);
  if (local < "2026-01-01") {
    throw new CliError("The 2026 wrapped is not available before 2026-01-01.");
  }
  return local > "2026-12-31" ? "2026-12-31" : local;
}

export function toCompactDate(dateKey: string): string {
  return dateKey.replaceAll("-", "");
}

export function isWithinPeriod(
  dateKey: string,
  start: string,
  end: string,
): boolean {
  return dateKey >= start && dateKey <= end;
}
