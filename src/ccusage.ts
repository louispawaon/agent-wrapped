import { spawn } from "node:child_process";
import { accessSync, constants, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, dirname, join, resolve } from "node:path";

import { CliError } from "./errors.js";
import type { Period } from "./snapshot.js";
import { toCompactDate } from "./time.js";

const MAX_STDOUT_BYTES = 64 * 1024 * 1024;
const MAX_STDERR_BYTES = 64 * 1024;
const REQUIRED_MAJOR = 20;

export interface CcusageCommand {
  command: string;
  argsPrefix: string[];
}

const WINDOWS_SHIM = /\.(?:cmd|bat)$/iu;
const JAVASCRIPT_BIN = /\.(?:mjs|cjs|js)$/iu;

interface ProcessResult {
  code: number;
  stdout: Buffer;
  stderr: Buffer;
}

export interface RunReportOptions {
  bin: CcusageCommand;
  command: "daily" | "session";
  period: Period;
}

export function telemetryEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    CCUSAGE_TELEMETRY_DISABLED: "1",
    DO_NOT_TRACK: "1",
  };
}

function isRunnable(filePath: string): boolean {
  try {
    accessSync(filePath, process.platform === "win32" ? constants.F_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function isFile(filePath: string): boolean {
  try {
    accessSync(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function normalizeCommand(filePath: string): CcusageCommand {
  if (JAVASCRIPT_BIN.test(filePath)) {
    return { argsPrefix: [filePath], command: process.execPath };
  }
  if (WINDOWS_SHIM.test(filePath)) {
    throw new CliError(
      "ccusage .cmd/.bat shims are not supported. Use the bundled package or pass the ccusage JS bin.",
    );
  }
  return { argsPrefix: [], command: filePath };
}

function resolveExplicit(filePath: string): CcusageCommand {
  const resolved = resolve(filePath);
  if (JAVASCRIPT_BIN.test(resolved)) {
    if (!isFile(resolved)) {
      throw new CliError(`The ccusage JS bin was not found: ${resolved}`);
    }
    return { argsPrefix: [resolved], command: process.execPath };
  }
  if (WINDOWS_SHIM.test(resolved)) {
    throw new CliError(
      "ccusage .cmd/.bat shims are not supported. Use the bundled package or pass the ccusage JS bin.",
    );
  }
  if (!isRunnable(resolved)) {
    throw new CliError(`The ccusage binary is not executable: ${resolved}`);
  }
  return { argsPrefix: [], command: resolved };
}

function resolveBundled(): CcusageCommand | null {
  try {
    const require = createRequire(import.meta.url);
    const packageJsonPath = require.resolve("ccusage/package.json");
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
      bin?: string | Record<string, string>;
    };
    const bin = typeof packageJson.bin === "string" ? packageJson.bin : packageJson.bin?.ccusage;
    if (bin === undefined) {
      return null;
    }
    const binPath = resolve(dirname(packageJsonPath), bin);
    if (!isFile(binPath)) {
      return null;
    }
    return normalizeCommand(binPath);
  } catch {
    return null;
  }
}

function resolveFromPath(): CcusageCommand | null {
  const entries = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  const names = process.platform === "win32" ? ["ccusage.exe"] : ["ccusage"];
  for (const entry of entries) {
    for (const name of names) {
      const candidate = join(entry, name);
      if (isRunnable(candidate)) {
        return normalizeCommand(candidate);
      }
    }
  }
  return null;
}

export function resolveCcusage(explicit?: string): CcusageCommand {
  if (explicit !== undefined) {
    return resolveExplicit(explicit);
  }

  const envBin = process.env.CCUSAGE_BIN;
  if (envBin !== undefined && envBin !== "") {
    return resolveExplicit(envBin);
  }

  const bundled = resolveBundled();
  if (bundled !== null) {
    return bundled;
  }

  const pathCommand = resolveFromPath();
  if (pathCommand !== null) {
    return pathCommand;
  }

  throw new CliError(
    "ccusage 20.x was not found. Install it with `npm install ccusage@20.1.2` or pass --ccusage <path>.",
  );
}

function runProcess(
  command: CcusageCommand,
  args: string[],
  maxStdoutBytes: number,
  maxStderrBytes: number,
): Promise<ProcessResult> {
  return new Promise((resolvePromise, reject) => {
    let settled = false;
    let stdout = Buffer.alloc(0);
    let stderr = Buffer.alloc(0);

    const child = spawn(command.command, [...command.argsPrefix, ...args], {
      env: telemetryEnv(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    const fail = (error: Error): void => {
      if (settled) {
        return;
      }
      settled = true;
      reject(error);
    };

    child.on("error", () => {
      fail(new CliError("Could not run ccusage."));
    });

    child.stdout.on("data", (chunk: Buffer) => {
      if (settled) {
        return;
      }
      stdout = Buffer.concat([stdout, chunk]);
      if (stdout.byteLength > maxStdoutBytes) {
        child.kill("SIGKILL");
        fail(new CliError("ccusage output exceeded the size limit."));
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (settled) {
        return;
      }
      stderr = Buffer.concat([stderr, chunk]);
      if (stderr.byteLength > maxStderrBytes) {
        stderr = stderr.subarray(0, maxStderrBytes);
      }
    });

    child.on("close", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      resolvePromise({ code: code ?? 1, stdout, stderr });
    });
  });
}

export async function checkVersion(command: CcusageCommand): Promise<string> {
  const result = await runProcess(command, ["--version", "--offline"], 16 * 1024, 16 * 1024);
  if (result.code !== 0) {
    throw new CliError("Could not read the ccusage version.");
  }

  const output = result.stdout.toString("utf8");
  const match = /(\d+)\.(\d+)\.(\d+)/u.exec(output);
  if (match === null) {
    throw new CliError("Could not read the ccusage version.");
  }

  const version = match[0];
  if (Number(match[1]) !== REQUIRED_MAJOR) {
    throw new CliError(`ccusage ${REQUIRED_MAJOR}.x is required; found ${version}.`);
  }

  return version;
}

export async function runReport(options: RunReportOptions): Promise<unknown> {
  const { bin, command, period } = options;
  const args = [
    command,
    "--json",
    "--offline",
    "--mode",
    "calculate",
    "--timezone",
    period.timezone,
    "--since",
    toCompactDate(period.start),
    "--until",
    toCompactDate(period.end),
  ];
  if (command === "daily") {
    args.push("--by-agent");
  }

  const result = await runProcess(bin, args, MAX_STDOUT_BYTES, MAX_STDERR_BYTES);
  if (result.code !== 0) {
    throw new CliError(`ccusage ${command} failed (exit ${result.code}).`);
  }

  const output = result.stdout.toString("utf8").trim();
  if (output === "") {
    throw new CliError(`ccusage ${command} returned no JSON.`);
  }

  try {
    return JSON.parse(output) as unknown;
  } catch {
    throw new CliError(`ccusage ${command} returned invalid JSON.`);
  }
}
