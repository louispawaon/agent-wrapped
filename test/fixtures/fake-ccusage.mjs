#!/usr/bin/env node
import { appendFileSync } from "node:fs";

const args = process.argv.slice(2);
const log = process.env.FAKE_CCUSAGE_LOG;
const telemetry = {
  CCUSAGE_TELEMETRY_DISABLED: process.env.CCUSAGE_TELEMETRY_DISABLED,
  DO_NOT_TRACK: process.env.DO_NOT_TRACK,
};

if (log) {
  appendFileSync(log, `${JSON.stringify({ args, telemetry })}\n`);
}

if (args.includes("--version")) {
  process.stdout.write(`${process.env.FAKE_CCUSAGE_VERSION ?? "ccusage 20.1.2"}\n`);
  process.exitCode = 0;
} else if (args[0] === "daily") {
  if (process.env.FAKE_CCUSAGE_STDERR) {
    process.stderr.write(process.env.FAKE_CCUSAGE_STDERR);
  }
  const code = process.env.FAKE_CCUSAGE_DAILY_EXIT;
  if (code) {
    process.exitCode = Number(code);
  } else {
    process.stdout.write(process.env.FAKE_CCUSAGE_DAILY ?? "{}");
    process.exitCode = 0;
  }
} else if (args[0] === "session") {
  if (process.env.FAKE_CCUSAGE_STDERR) {
    process.stderr.write(process.env.FAKE_CCUSAGE_STDERR);
  }
  const code = process.env.FAKE_CCUSAGE_SESSION_EXIT;
  if (code) {
    process.exitCode = Number(code);
  } else {
    process.stdout.write(process.env.FAKE_CCUSAGE_SESSION ?? '{"session":[]}');
    process.exitCode = 0;
  }
} else {
  process.stderr.write("unsupported command\n");
  process.exitCode = 1;
}
