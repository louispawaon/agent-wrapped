#!/usr/bin/env node

import { realpathSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { checkVersion, resolveCcusage, runReport } from "./ccusage.js";
import { computeSnapshot } from "./compute.js";
import { CliError } from "./errors.js";
import { detectGithubAccounts, type GithubAccounts } from "./github.js";
import { parseDailyReport, parseSessionReport, type SessionReport } from "./reports.js";
import { validateSnapshot } from "./snapshot.js";
import { printSummary } from "./summary.js";
import { periodEnd, resolveTimezone } from "./time.js";
import { runView } from "./view.js";
import { writeSnapshotAtomic } from "./write.js";

interface CliValues {
  ccusage?: string;
  force?: boolean;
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
  --name <name>      Name on your cards (skips the identity prompt)
  --timezone <IANA>  Report timezone (default: host timezone)
  --ccusage <path>   Path to the ccusage 20.x binary
  --force            Replace an existing output file
  --view             Open the local viewer even without a terminal
  --no-view          Do not open the local viewer in a terminal
  --help             Show this help

In a terminal, the CLI reads local GitHub CLI logins, asks which name to use,
then writes the snapshot and opens the local viewer. Piped or CI runs never
prompt, read GitHub logins, or open the viewer unless --view is passed. The
viewer runs on 127.0.0.1 and never uploads the snapshot.`;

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

export function isInteractive(
  input: { isTTY?: boolean } = process.stdin,
  output: { isTTY?: boolean } = process.stdout,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const ci = env.CI;
  const inCi = ci !== undefined && ci !== "" && ci !== "0" && ci.toLowerCase() !== "false";
  return input.isTTY === true && output.isTTY === true && !inCi;
}

interface Prompt {
  question(query: string): Promise<string>;
}

async function askName(prompt: Prompt): Promise<string | null> {
  return textOption(await prompt.question("Your name (optional, Enter to skip): "), "Name");
}

function accountMenu(accounts: GithubAccounts): string {
  const lines = ["GitHub accounts found on this machine:"];
  accounts.logins.forEach((login, index) => {
    const active = login === accounts.active ? " (active)" : "";
    lines.push(`  ${index + 1}. ${login}${active}`);
  });
  lines.push(`  ${accounts.logins.length + 1}. Skip`);
  lines.push(`  ${accounts.logins.length + 2}. Type a different name`);
  const fallback = accounts.active ?? accounts.logins[0] ?? "";
  const defaultIndex = Math.max(1, accounts.logins.indexOf(fallback) + 1);
  return `${lines.join("\n")}\nChoose [${defaultIndex}]: `;
}

async function askIdentity(accounts: GithubAccounts): Promise<string | null> {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (accounts.logins.length === 0) {
      return await askName(prompt);
    }
    if (accounts.logins.length === 1) {
      const login = accounts.logins[0] ?? "";
      const answer = (
        await prompt.question(`Found GitHub account ${login}. Use it on your cards? [Y/n] `)
      )
        .trim()
        .toLowerCase();
      return answer === "" || answer === "y" || answer === "yes"
        ? login
        : await askName(prompt);
    }
    for (;;) {
      const answer = (await prompt.question(accountMenu(accounts))).trim();
      if (answer === "") {
        return accounts.active ?? accounts.logins[0] ?? null;
      }
      if (/^\d+$/u.test(answer)) {
        const choice = Number.parseInt(answer, 10);
        if (choice >= 1 && choice <= accounts.logins.length) {
          return accounts.logins[choice - 1] ?? null;
        }
        if (choice === accounts.logins.length + 1) {
          return null;
        }
        if (choice === accounts.logins.length + 2) {
          return await askName(prompt);
        }
      }
      const login = accounts.logins.find(
        (entry) => entry.toLowerCase() === answer.replace(/^@/u, "").toLowerCase(),
      );
      if (login !== undefined) {
        return login;
      }
      console.log(`Choose 1-${accounts.logins.length + 2}.`);
    }
  } catch (error) {
    if (error instanceof CliError) {
      throw error;
    }
    return null;
  } finally {
    prompt.close();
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
        ? await askIdentity(await detectGithubAccounts())
        : textOption(values.name, "Name"),
    // Kept null so 0.1.x viewers accept snapshots written by 0.2.x.
    handle: null,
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
