import { describe, expect, it } from "vitest";

import type { Snapshot } from "../src/snapshot.js";
import { printSummary } from "../src/summary.js";

function snapshot(currentStreakDays: number): Snapshot {
  return {
    schemaVersion: 1,
    generatedAt: "2026-12-05T00:00:00.000Z",
    period: { start: "2026-01-01", end: "2026-12-05", timezone: "UTC" },
    identity: { name: null, handle: null },
    stats: {
      totalTokens: 1_000,
      cacheReadShare: 0,
      spendUsd: 1,
      spendStatus: "complete",
      topSpendModel: { model: "model-x", spendUsd: 1, share: 1 },
      topAgent: {
        agent: "claude",
        totalTokens: 1_000,
        spendUsd: 1,
        tokenShare: 1,
        spendShare: 1,
      },
      activeDays: 1,
      sessions: 0,
      sessionsStatus: "complete",
      activeWeeks: 1,
      currentStreakDays,
      longestStreakDays: 1,
      busiestWeeks: [],
      topModels: [],
    },
    activity: [{ date: "2026-01-01", totalTokens: 0 }],
    persona: {
      id: "your-year",
      label: "Your Year",
      line: "Your year, in the data we have.",
      facts: ["claude was your go-to across 1 recorded day."],
      confidence: "low",
    },
    sources: [],
    pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
    warnings: [],
  };
}

function summary(currentStreakDays: number): string {
  const lines: string[] = [];
  printSummary(snapshot(currentStreakDays), "wrapped.json", (line) => lines.push(line));
  return lines.join("\n");
}

describe("summary", () => {
  it("pluralizes a one-day current streak", () => {
    expect(summary(1)).toContain("1 day · longest 1");
  });

  it("pluralizes zero and multi-day streaks", () => {
    expect(summary(0)).toContain("0 days · longest 1");
    expect(summary(2)).toContain("2 days · longest 1");
  });

  it("points at a viewer command that works under npx", () => {
    expect(summary(1)).toContain(
      "npx @project1of1/agent-wrapped view --out wrapped.json",
    );
  });
});
