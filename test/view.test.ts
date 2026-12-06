import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Snapshot } from "../src/snapshot.js";
import { startViewServer } from "../src/view.js";

function snapshot(): Snapshot {
  return {
    schemaVersion: 1,
    generatedAt: "2026-12-06T00:00:00.000Z",
    period: { start: "2026-01-01", end: "2026-12-06", timezone: "UTC" },
    identity: { name: null, handle: null },
    stats: {
      totalTokens: 1_000,
      cacheReadShare: 0.5,
      spendUsd: 1,
      spendStatus: "complete",
      topSpendModel: { model: "model-x", spendUsd: 1, share: 1 },
      topAgent: {
        agent: "opencode",
        totalTokens: 1_000,
        spendUsd: 1,
        tokenShare: 1,
        spendShare: 1,
      },
      activeDays: 1,
      sessions: 1,
      sessionsStatus: "complete",
      activeWeeks: 1,
      currentStreakDays: 1,
      longestStreakDays: 1,
      busiestWeeks: [],
      topModels: [],
    },
    activity: [{ date: "2026-01-01", totalTokens: 1_000 }],
    persona: {
      id: "mixer",
      label: "The Mixer",
      line: "You kept a rotating cast of models.",
      facts: ["4 models each appeared on at least 4 days."],
      confidence: "high",
    },
    sources: [
      { agent: "opencode", totalTokens: 1_000, spendUsd: 1, activeDays: 1 },
    ],
    pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
    warnings: [],
  };
}

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("startViewServer", () => {
  it("serves the viewer, the snapshot and its assets, and refuses traversal", async () => {
    const parent = await mkdtemp(join(tmpdir(), "wrapped-view-"));
    roots.push(parent);
    const root = join(parent, "web");
    await mkdir(join(root, "assets"), { recursive: true });
    await mkdir(join(root, "music"), { recursive: true });
    await writeFile(join(root, "index.html"), "<!doctype html><title>viewer</title>");
    await writeFile(join(root, "assets", "app.js"), "console.log('ok')");
    await writeFile(join(root, "music", "theme.mp3"), "ID3");
    await writeFile(join(parent, "outside.txt"), "secret");

    const server = await startViewServer({ snapshot: snapshot(), webRoot: root });
    try {
      const home = await fetch(server.url);
      expect(home.status).toBe(200);
      expect(await home.text()).toContain("viewer");

      const api = await fetch(`${server.url}/api/snapshot`);
      expect(api.status).toBe(200);
      expect((await api.json()).schemaVersion).toBe(1);

      const asset = await fetch(`${server.url}/assets/app.js`);
      expect(asset.status).toBe(200);
      expect(asset.headers.get("content-type")).toContain("javascript");

      const music = await fetch(`${server.url}/music/theme.mp3`);
      expect(music.status).toBe(200);
      expect(music.headers.get("content-type")).toContain("audio/mpeg");

      const missing = await fetch(`${server.url}/nope`);
      expect(missing.status).toBe(404);

      const traversal = await fetch(`${server.url}/%2e%2e%2foutside.txt`);
      expect(traversal.status).toBe(403);
    } finally {
      await server.close();
    }
  });

  it("rejects a missing viewer build", async () => {
    await expect(
      startViewServer({ snapshot: snapshot(), webRoot: join(tmpdir(), "wrapped-missing-build") }),
    ).rejects.toThrow(/viewer build/u);
  });
});
