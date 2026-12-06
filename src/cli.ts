#!/usr/bin/env node

import { realpathSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { checkVersion, resolveCcusage, runReport } from "./ccusage.js";
import { computeSnapshot } from "./compute.js";
import { CliError } from "./errors.js";
import { parseDailyReport, parseSessionReport, type SessionReport } from "./reports.js";
import { validateSnapshot } from "./snapshot.js";
import { printSummary } from "./summary.js";
import { periodEnd, resolveTimezone } from "./time.js";
import { runView } from "./view.js";
import { writeSnapshotAtomic } from "./write.js";

interface CliValues {
  ccusage?: string;
  force?: boolean;
  handle?: string;
  help?: boolean;
  name?: string;
  "no-view"?: boolean;
  out?: string;
  timezone?: string;
  view?: boolean;
}

const USAGE = `agent-wrapped — a local, private 2026 year-in-review for coding agents

Usage:
  agent-wrapped [options]
  agent-wrapped view [options]

Options:
  --out <path>       Output snapshot path (default: ./wrapped-2026.json)
  --name <name>      Optional name for the snapshot
  --handle <handle>  Optional handle for the snapshot
  --timezone <IANA>  Report timezone (default: host timezone)
  --ccusage <path>   Path to the ccusage 20.x binary
  --force            Replace an existing output file
  --view             Open the local viewer even without a terminal
  --no-view          Do not open the local viewer in a terminal
  --help             Show this help

In a terminal, the CLI asks for an optional name, writes the snapshot, then
opens the local viewer. Piped or CI runs never prompt or open it unless --view
is passed. The viewer runs on 127.0.0.1 and never uploads the snapshot.`;

function textOption(value: string | undefined, label: string): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/u.test(trimmed)) {
    throw new CliError(`${label} contains control characters.`);
  }
  return trimmed;
}

function isInteractive(): boolean {
  return process.stdin.isTTY === true && process.stdout.isTTY === true;
}

async function askName(): Promise<string | null> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await readline.question("Your name (optional, Enter to skip): ");
    return textOption(answer, "Name");
  } catch (error) {
    if (error instanceof CliError) {
      throw error;
    }
    return null;
  } finally {
    readline.close();
  }
}

function parseCliArgs(argv: string[]): CliValues {
  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        ccusage: { type: "string" },
        force: { type: "boolean" },
        handle: { type: "string" },
        help: { type: "boolean" },
        name: { type: "string" },
        "no-view": { type: "boolean" },
        out: { type: "string" },
        timezone: { type: "string" },
        view: { type: "boolean" },
      },
      strict: true,
    });
    return parsed.values as CliValues;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid arguments.";
    throw new CliError(`${message} Use --help.`);
  }
}

export async function runCli(argv: string[], now: Date = new Date()): Promise<number> {
  if (argv[0] === "view") {
    return runView(argv.slice(1));
  }

  const values = parseCliArgs(argv);
  if (values.help === true) {
    console.log(USAGE);
    return 0;
  }

  const interactive = isInteractive();
  const identity = {
    name:
      values.name === undefined && interactive
        ? await askName()
        : textOption(values.name, "Name"),
    handle: textOption(values.handle, "Handle"),
  };
  const timezone = resolveTimezone(values.timezone);
  const end = periodEnd(now, timezone.timeZone);
  const period = {
    start: "2026-01-01",
    end,
    timezone: timezone.timeZone,
  };

  const bin = resolveCcusage(values.ccusage);
  await checkVersion(bin);

  const [dailyResult, sessionResult] = await Promise.allSettled([
    runReport({ bin, command: "daily", period }),
    runReport({ bin, command: "session", period }),
  ]);

  if (dailyResult.status === "rejected") {
    throw dailyResult.reason instanceof Error
      ? dailyResult.reason
      : new CliError("ccusage daily failed.");
  }

  const daily = parseDailyReport(dailyResult.value);
  let session: SessionReport | null = null;
  if (sessionResult.status === "fulfilled") {
    try {
      session = parseSessionReport(sessionResult.value);
    } catch {
      session = null;
    }
  }

  const snapshot = computeSnapshot({
    daily,
    generatedAt: now,
    identity,
    period,
    session,
    timezoneWarning: timezone.warning,
  });
  validateSnapshot(snapshot);

  const written = await writeSnapshotAtomic(
    values.out ?? "./wrapped-2026.json",
    snapshot,
    values.force === true,
  );
  printSummary(snapshot, written);

  if (values["no-view"] !== true && (values.view === true || interactive)) {
    await runView(["--out", written]);
  }

  return 0;
}

export async function main(argv: string[]): Promise<number> {
  try {
    return await runCli(argv);
  } catch (error) {
    const message = error instanceof CliError ? error.message : "Something went wrong.";
    console.error(`error: ${message}`);
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch(() => {
      console.error("error: Something went wrong.");
      process.exitCode = 1;
    });
}
