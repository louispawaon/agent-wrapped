import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { computeSnapshot } from "../src/compute.js";
import { writeSnapshotAtomic } from "../src/write.js";
import { agent, basePeriod, dailyReport, dailyRow, sessionReport, sessionRow } from "./helpers.js";

const temporaryDirectories: string[] = [];

async function makeTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "agent-wrapped-write-"));
  temporaryDirectories.push(directory);
  return directory;
}

function makeSnapshot() {
  return computeSnapshot({
    daily: dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [agent({ agent: "claude" })],
      }),
    ]),
    generatedAt: new Date("2026-02-01T00:00:00.000Z"),
    identity: { name: "Alex", handle: "@alex" },
    period: basePeriod,
    session: sessionReport([
      sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
    ]),
  });
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("writeSnapshotAtomic", () => {
  it("writes a valid snapshot and creates missing parents", async () => {
    const directory = await makeTemporaryDirectory();
    const output = join(directory, "nested", "wrapped.json");
    await writeSnapshotAtomic(output, makeSnapshot(), false);
    const parsed = JSON.parse(await readFile(output, "utf8")) as { identity: { name: string } };
    expect(parsed.identity.name).toBe("Alex");
  });

  it("refuses to replace an existing file without force", async () => {
    const directory = await makeTemporaryDirectory();
    const output = join(directory, "wrapped.json");
    await writeSnapshotAtomic(output, makeSnapshot(), false);
    const before = await readFile(output, "utf8");

    await expect(writeSnapshotAtomic(output, makeSnapshot(), false)).rejects.toThrow(
      /already exists/u,
    );
    expect(await readFile(output, "utf8")).toBe(before);
  });

  it("replaces an existing file with force", async () => {
    const directory = await makeTemporaryDirectory();
    const output = join(directory, "wrapped.json");
    await writeSnapshotAtomic(output, makeSnapshot(), false);
    await writeSnapshotAtomic(output, makeSnapshot(), true);
    expect(JSON.parse(await readFile(output, "utf8"))).toMatchObject({ schemaVersion: 1 });
  });

  it("rejects a directory output path", async () => {
    const directory = await makeTemporaryDirectory();
    await expect(writeSnapshotAtomic(directory, makeSnapshot(), true)).rejects.toThrow(
      /is a directory/u,
    );
  });

  it("does not replace a file created concurrently without force", async () => {
    const directory = await makeTemporaryDirectory();
    const output = join(directory, "wrapped.json");
    const results = await Promise.allSettled([
      writeSnapshotAtomic(output, makeSnapshot(), false),
      writeSnapshotAtomic(output, makeSnapshot(), false),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status === "rejected" ? rejected.reason.message : "").toMatch(
      /already exists/u,
    );
  });

  it("validates before writing", async () => {
    const directory = await makeTemporaryDirectory();
    const output = join(directory, "wrapped.json");
    await expect(writeSnapshotAtomic(output, {} as never, true)).rejects.toThrow(
      /Snapshot validation failed/u,
    );
    await expect(readFile(output, "utf8")).rejects.toThrow();
  });

  it("leaves no output when the parent path is a file", async () => {
    const directory = await makeTemporaryDirectory();
    const blocker = join(directory, "blocker");
    await writeFile(blocker, "not a directory");
    const output = join(blocker, "wrapped.json");
    await expect(writeSnapshotAtomic(output, makeSnapshot(), true)).rejects.toThrow();
    await expect(readFile(output, "utf8")).rejects.toThrow();
  });
});
