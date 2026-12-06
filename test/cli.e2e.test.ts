import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { statSync, symlinkSync } from "node:fs";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const cli = resolve("dist/cli.js");
const fakeCcusage = resolve("test/fixtures/fake-ccusage.mjs");
const temporaryDirectories: string[] = [];

function fixture() {
  const daily = {
    daily: [
      {
        agent: "all",
        period: "2026-01-02",
        inputTokens: 1_000,
        outputTokens: 0,
        cacheCreationTokens: 0,
        cacheReadTokens: 600,
        totalTokens: 1_000,
        totalCost: 1,
        modelBreakdowns: [
          {
            modelName: "claude-opus-5-5",
            inputTokens: 1_000,
            outputTokens: 0,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            cost: 1,
          },
        ],
        agents: [
          {
            agent: "claude",
            inputTokens: 1_000,
            outputTokens: 0,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 1_000,
            totalCost: 1,
            modelBreakdowns: [],
          },
        ],
        metadata: { agents: ["claude"], projectPath: "/secret-project" },
      },
    ],
    totals: { totalCost: 1, totalTokens: 1_000 },
  };
  const session = {
    session: [
      {
        agent: "claude",
        period: "secret-session-id",
        inputTokens: 1_000,
        outputTokens: 0,
        cacheCreationTokens: 0,
        cacheReadTokens: 0,
        totalTokens: 1_000,
        totalCost: 1,
        modelBreakdowns: [],
        metadata: {
          lastActivity: "2026-01-02T12:00:00.000Z",
          projectPath: "/secret-project",
        },
      },
    ],
  };
  return { daily: JSON.stringify(daily), session: JSON.stringify(session) };
}

async function makeTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "agent-wrapped-cli-"));
  temporaryDirectories.push(directory);
  return directory;
}

function run(
  args: string[],
  overrides: Record<string, string> = {},
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...overrides },
    timeout: 30_000,
  });
}

function baseArgs(out: string): string[] {
  return ["--ccusage", fakeCcusage, "--timezone", "UTC", "--out", out];
}



afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("CLI end to end", () => {
  it("writes a snapshot and opts out of telemetry by default", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const log = join(directory, "calls.jsonl");
    const data = fixture();
    const result = run(
      [...baseArgs(out), "--name", "Alex"],
      {
        FAKE_CCUSAGE_DAILY: data.daily,
        FAKE_CCUSAGE_LOG: log,
        FAKE_CCUSAGE_SESSION: data.session,
        FAKE_CCUSAGE_STDERR: "/secret-project/error\n",
      },
    );

    expect(result.status, result.stderr).toBe(0);
    const snapshot = JSON.parse(await readFile(out, "utf8")) as {
      activity: { date: string; totalTokens: number }[];
      identity: { name: string; handle: null };
      period: { start: string; end: string };
      stats: { sessions: number; sessionsStatus: string; totalTokens: number };
    };
    expect(snapshot.identity).toEqual({ name: "Alex", handle: null });
    expect(snapshot.stats.totalTokens).toBe(1_000);
    expect(snapshot.stats.sessions).toBe(1);
    expect(snapshot.stats.sessionsStatus).toBe("complete");
    expect(snapshot.stats.topAgent?.agent).toBe("claude");
    expect(snapshot.activity[0]).toEqual({ date: snapshot.period.start, totalTokens: 0 });
    expect(snapshot.activity.at(-1)?.date).toBe(snapshot.period.end);
    expect(snapshot.activity.find((day) => day.date === "2026-01-02")?.totalTokens).toBe(1_000);

    const text = JSON.stringify(snapshot);
    expect(text).not.toContain("secret-project");
    expect(text).not.toContain("secret-session-id");
    expect(text).not.toContain("tokenmaxxing");
    expect(result.stdout).not.toContain("/secret-project/error");
    expect(result.stderr).not.toContain("/secret-project/error");
    expect(result.stdout).toContain("ccusage telemetry: disabled for this run");
    expect(result.stdout).toContain("Agent Wrapped ·");
    expect(result.stdout).toContain("claude · 100% of tokens");
    expect(result.stdout).toContain("0 days · longest 1");
    expect(result.stdout).toContain("Not enough activity for a full recap yet");
    expect(result.stdout).toContain("1 active day across 1 week");
    expect(result.stdout).toContain("Showing Your Year");
    expect(result.stdout).toContain("claude was your go-to across 1 recorded day.");

    const calls = (await readFile(log, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { args: string[]; telemetry: Record<string, string | undefined> });
    expect(calls).toHaveLength(3);
    const version = calls.find((call) => call.args[0] === "--version");
    const daily = calls.find((call) => call.args[0] === "daily");
    const session = calls.find((call) => call.args[0] === "session");
    for (const call of calls) {
      expect(call.args).toContain("--offline");
      expect(call.telemetry.CCUSAGE_TELEMETRY_DISABLED).toBe("1");
      expect(call.telemetry.DO_NOT_TRACK).toBe("1");
    }
    expect(version?.args).not.toContain("--mode");
    for (const call of [daily, session]) {
      expect(call?.args).toContain("--mode");
      expect(call?.args).toContain("calculate");
      expect(call?.args).toContain("--timezone");
      expect(call?.args).toContain("--since");
      expect(call?.args).toContain("20260101");
    }
    expect(daily?.args).toContain("--by-agent");
    expect(session?.args).not.toContain("--by-agent");
  });

  it.skipIf(process.platform === "win32")("runs through an npm-style bin symlink", async () => {
    const directory = await makeTemporaryDirectory();
    const link = join(directory, "agent-wrapped");
    symlinkSync(cli, link);
    expect(statSync(cli).mode & 0o111).not.toBe(0);

    const result = spawnSync(link, ["--help"], { encoding: "utf8", timeout: 30_000 });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("agent-wrapped");
    expect(result.stdout).toContain("Usage:");
  });

  it("writes to the default output path in the working directory", async () => {
    const directory = await makeTemporaryDirectory();
    const data = fixture();
    const result = spawnSync(
      process.execPath,
      [cli, "--ccusage", fakeCcusage, "--timezone", "UTC"],
      {
        cwd: directory,
        encoding: "utf8",
        env: { ...process.env, FAKE_CCUSAGE_DAILY: data.daily, FAKE_CCUSAGE_SESSION: data.session },
        timeout: 30_000,
      },
    );
    expect(result.status, result.stderr).toBe(0);
    await expect(access(join(directory, "wrapped-2026.json"))).resolves.toBeUndefined();
  });

  it("counts a session using the requested report timezone", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const daily = JSON.parse(data.daily) as { daily: { period: string }[] };
    daily.daily[0]!.period = "2026-01-01";
    const session = {
      session: [
        {
          ...JSON.parse(data.session).session[0],
          metadata: { lastActivity: "2025-12-31T23:30:00.000Z" },
        },
      ],
    };
    const result = run(
      ["--ccusage", fakeCcusage, "--timezone", "Asia/Tokyo", "--out", out],
      {
        FAKE_CCUSAGE_DAILY: JSON.stringify(daily),
        FAKE_CCUSAGE_SESSION: JSON.stringify(session),
      },
    );
    expect(result.status, result.stderr).toBe(0);
    const snapshot = JSON.parse(await readFile(out, "utf8")) as {
      period: { timezone: string };
      stats: { sessions: number; sessionsStatus: string };
    };
    expect(snapshot.period.timezone).toBe("Asia/Tokyo");
    expect(snapshot.stats.sessions).toBe(1);
    expect(snapshot.stats.sessionsStatus).toBe("complete");
  });

  it("degrades malformed or shape-invalid session JSON", async () => {
    const directory = await makeTemporaryDirectory();
    const data = fixture();
    for (const [index, session] of ["not-json", '{"nope":[]}'].entries()) {
      const out = join(directory, `session-${index}.json`);
      const result = run(baseArgs(out), {
        FAKE_CCUSAGE_DAILY: data.daily,
        FAKE_CCUSAGE_SESSION: session,
      });
      expect(result.status, result.stderr).toBe(0);
      const snapshot = JSON.parse(await readFile(out, "utf8")) as {
        stats: { sessions: null; sessionsStatus: string };
      };
      expect(snapshot.stats.sessions).toBeNull();
      expect(snapshot.stats.sessionsStatus).toBe("unavailable");
    }
  });

  it("refuses to overwrite an existing file without force", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const env = { FAKE_CCUSAGE_DAILY: data.daily, FAKE_CCUSAGE_SESSION: data.session };

    expect(run(baseArgs(out), env).status).toBe(0);
    const before = await readFile(out, "utf8");
    const second = run(baseArgs(out), env);
    expect(second.status).toBe(1);
    expect(second.stderr).toContain("already exists");
    expect(await readFile(out, "utf8")).toBe(before);
  });

  it("replaces an existing file with force", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const env = { FAKE_CCUSAGE_DAILY: data.daily, FAKE_CCUSAGE_SESSION: data.session };

    expect(run(baseArgs(out), env).status).toBe(0);
    expect(run([...baseArgs(out), "--force"], env).status).toBe(0);
  });

  it("keeps the snapshot when the session report fails", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const result = run(baseArgs(out), {
      FAKE_CCUSAGE_DAILY: data.daily,
      FAKE_CCUSAGE_SESSION: data.session,
      FAKE_CCUSAGE_SESSION_EXIT: "1",
    });

    expect(result.status, result.stderr).toBe(0);
    const snapshot = JSON.parse(await readFile(out, "utf8")) as {
      stats: { sessions: null; sessionsStatus: string };
      warnings: { code: string }[];
    };
    expect(snapshot.stats.sessions).toBeNull();
    expect(snapshot.stats.sessionsStatus).toBe("unavailable");
    expect(snapshot.warnings.map((warning) => warning.code)).toContain("SESSIONS_UNAVAILABLE");
  });

  it("fails cleanly when the daily report fails", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const result = run(baseArgs(out), {
      FAKE_CCUSAGE_DAILY: data.daily,
      FAKE_CCUSAGE_DAILY_EXIT: "1",
      FAKE_CCUSAGE_SESSION: data.session,
      FAKE_CCUSAGE_STDERR: "/secret-project/error\n",
    });

    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain("/secret-project/error");
    await expect(access(out)).rejects.toThrow();
  });

  it("fails cleanly on empty data", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const result = run(baseArgs(out), {
      FAKE_CCUSAGE_DAILY: '{"daily":[],"totals":{"totalCost":0,"totalTokens":0}}',
      FAKE_CCUSAGE_SESSION: '{"session":[]}',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("No local agent usage");
    expect(result.stderr).toContain("pass --ccusage");
    await expect(access(out)).rejects.toThrow();
  });

  it("fails cleanly on malformed JSON", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const result = run(baseArgs(out), {
      FAKE_CCUSAGE_DAILY: "not-json",
      FAKE_CCUSAGE_SESSION: '{"session":[]}',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("invalid JSON");
    await expect(access(out)).rejects.toThrow();
  });

  it("normalizes empty identity flags and rejects control characters", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const empty = run([...baseArgs(out), "--name", "   "], {
      FAKE_CCUSAGE_DAILY: data.daily,
      FAKE_CCUSAGE_SESSION: data.session,
    });
    expect(empty.status, empty.stderr).toBe(0);
    const snapshot = JSON.parse(await readFile(out, "utf8")) as {
      identity: { name: null; handle: null };
    };
    expect(snapshot.identity).toEqual({ name: null, handle: null });

    const control = run([...baseArgs(join(directory, "control.json")), "--name", "bad\u0007name"], {
      FAKE_CCUSAGE_DAILY: data.daily,
      FAKE_CCUSAGE_SESSION: data.session,
    });
    expect(control.status).toBe(1);
    expect(control.stderr).toContain("control characters");
  });

  it("rejects the removed --handle flag", () => {
    const result = run(["--handle", "@alex"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("--handle");
  });

  it("rejects a missing ccusage binary and an unsupported version", async () => {
    const directory = await makeTemporaryDirectory();
    const out = join(directory, "wrapped.json");
    const data = fixture();
    const missing = run(
      ["--ccusage", join(directory, "missing-ccusage"), "--out", out, "--timezone", "UTC"],
      { FAKE_CCUSAGE_DAILY: data.daily, FAKE_CCUSAGE_SESSION: data.session },
    );
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("not executable");

    const oldVersion = run(baseArgs(out), {
      FAKE_CCUSAGE_DAILY: data.daily,
      FAKE_CCUSAGE_SESSION: data.session,
      FAKE_CCUSAGE_VERSION: "ccusage 19.0.0",
    });
    expect(oldVersion.status).toBe(1);
    expect(oldVersion.stderr).toContain("20.x is required");
  });

  it("rejects an invalid timezone and a directory output path", async () => {
    const directory = await makeTemporaryDirectory();
    const invalidTimezone = run(
      ["--ccusage", fakeCcusage, "--timezone", "Not/AZone", "--out", join(directory, "x.json")],
      { FAKE_CCUSAGE_DAILY: fixture().daily, FAKE_CCUSAGE_SESSION: fixture().session },
    );
    expect(invalidTimezone.status).toBe(1);
    expect(invalidTimezone.stderr).toContain("Invalid IANA timezone");

    const directoryOutput = run(baseArgs(directory), {
      FAKE_CCUSAGE_DAILY: fixture().daily,
      FAKE_CCUSAGE_SESSION: fixture().session,
    });
    expect(directoryOutput.status).toBe(1);
    expect(directoryOutput.stderr).toContain("is a directory");
  });

  it("prints help without requiring ccusage", () => {
    const result = run(["--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Usage:");
    expect(result.stdout).toContain("--no-view");
  });
});
