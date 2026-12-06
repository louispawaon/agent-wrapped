import { CliError } from "./errors.js";
import { isValidDateKey } from "./time.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function weekStart(dateKey: string): string {
  if (!isValidDateKey(dateKey)) {
    throw new CliError(`Invalid date key: ${dateKey}`);
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1);
  const weekday = new Date(utc).getUTCDay();
  const offset = (weekday + 6) % 7;
  return new Date(utc - offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function monthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1)));
}

export function monthKeysBetween(first: string, last: string): string[] {
  const [firstYear, firstMonth] = first.split("-").map(Number);
  const [lastYear, lastMonth] = last.split("-").map(Number);
  if (
    firstYear === undefined ||
    firstMonth === undefined ||
    lastYear === undefined ||
    lastMonth === undefined
  ) {
    throw new CliError("Invalid month range.");
  }

  const months: string[] = [];
  let year = firstYear;
  let month = firstMonth;
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function calendarWeeksBetween(firstWeek: string, lastWeek: string): number {
  const first = Date.parse(`${firstWeek}T00:00:00.000Z`);
  const last = Date.parse(`${lastWeek}T00:00:00.000Z`);
  if (Number.isNaN(first) || Number.isNaN(last) || last < first) {
    throw new CliError("Invalid week range.");
  }
  return Math.floor((last - first) / WEEK_MS) + 1;
}
