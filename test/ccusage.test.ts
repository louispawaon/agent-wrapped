import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { resolveCcusage } from "../src/ccusage.js";

const fakeCcusage = resolve("test/fixtures/fake-ccusage.mjs");
const temporaryDirectories: string[] = [];

async function makeTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "agent-wrapped-ccusage-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("resolveCcusage", () => {
  it("resolves the bundled package through Node, not a platform shim", () => {
    const command = resolveCcusage();
    expect(command.command).toBe(process.execPath);
    expect(command.argsPrefix).toHaveLength(1);
    expect(command.argsPrefix[0]?.replaceAll("\\", "/")).toMatch(/\/ccusage\/src\/cli\.js$/u);
  });

  it("runs an explicit JavaScript bin through Node even without an executable bit", async () => {
    const directory = await makeTemporaryDirectory();
    const script = join(directory, "ccusage.mjs");
    await writeFile(script, "process.stdout.write('ccusage 20.1.2\\n');\n", { mode: 0o644 });

    const command = resolveCcusage(script);
    expect(command.command).toBe(process.execPath);
    expect(command.argsPrefix).toEqual([script]);
  });

  it("rejects Windows .cmd/.bat shims with instructions", async () => {
    const directory = await makeTemporaryDirectory();
    const shim = join(directory, "ccusage.cmd");
    await writeFile(shim, "@echo off\n");
    expect(() => resolveCcusage(shim)).toThrow(/\.cmd\/\.bat shims are not supported/u);
  });

  it("rejects a missing explicit binary", () => {
    expect(() => resolveCcusage(resolve("test/fixtures/missing-ccusage"))).toThrow(
      /not executable/u,
    );
  });
});
