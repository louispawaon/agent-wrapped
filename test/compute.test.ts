import { describe, expect, it } from "vitest";

import { computeSnapshot } from "../src/compute.js";
import {
  agent,
  basePeriod,
  dailyReport,
  dailyRow,
  model,
  sessionReport,
  sessionRow,
} from "./helpers.js";

const identity = { name: null, handle: null };
const generatedAt = new Date("2026-02-01T00:00:00.000Z");

function snapshot(daily: ReturnType<typeof dailyReport>, session: ReturnType<typeof sessionReport> | null) {
  return computeSnapshot({ daily, generatedAt, identity, period: basePeriod, session });
}

function happyDaily() {
  return dailyReport([
    dailyRow({
      date: "2026-01-02",
      totalTokens: 1_000,
      totalCost: 1,
      cacheReadTokens: 600,
      models: [
        model("claude-opus-5-5", { cost: 0.6, tokens: 600 }),
        model("gpt-6.1-sol", { cost: 0.4, tokens: 400 }),
      ],
      agents: [
        agent({
          agent: "claude",
          tokens: 600,
          cost: 0.6,
          models: [model("claude-opus-5-5", { cost: 0.6, tokens: 600 })],
        }),
        agent({
          agent: "codex",
          tokens: 400,
          cost: 0.4,
          models: [model("gpt-6.1-sol", { cost: 0.4, tokens: 400 })],
        }),
      ],
    }),
    dailyRow({
      date: "2026-01-03",
      totalTokens: 2_000,
      totalCost: 2,
      cacheReadTokens: 1_200,
      models: [model("gpt-6.1-sol", { cost: 2, tokens: 2_000 })],
      agents: [
        agent({
          agent: "claude",
          tokens: 1_000,
          cost: 1,
          models: [model("claude-opus-5-5", { cost: 1, tokens: 1_000 })],
        }),
        agent({
          agent: "codex",
          tokens: 1_000,
          cost: 1,
          models: [model("gpt-6.1-sol", { cost: 1, tokens: 1_000 })],
        }),
      ],
    }),
  ]);
}

function happySessions() {
  return sessionReport([
    sessionRow({ agent: "claude", id: "claude-session", lastActivity: "2026-01-02T12:00:00.000Z" }),
    sessionRow({ agent: "codex", id: "codex-session", lastActivity: "2026-01-03T12:00:00.000Z" }),
  ]);
}

describe("computeSnapshot", () => {
  it("computes the seven stats and sources", () => {
    const result = snapshot(happyDaily(), happySessions());
    expect(result.stats.totalTokens).toBe(3_000);
    expect(result.stats.spendUsd).toBe(3);
    expect(result.stats.spendStatus).toBe("complete");
    expect(result.stats.topSpendModel?.model).toBe("gpt-6.1-sol");
    expect(result.stats.topSpendModel?.spendUsd).toBeCloseTo(2.4);
    expect(result.stats.topSpendModel?.share).toBeCloseTo(0.8);
    expect(result.stats.activeDays).toBe(2);
    expect(result.stats.activeWeeks).toBe(1);
    expect(result.stats.sessions).toBe(2);
    expect(result.stats.sessionsStatus).toBe("complete");
    expect(result.stats.currentStreakDays).toBe(0);
    expect(result.stats.longestStreakDays).toBe(2);
    expect(result.stats.busiestWeeks).toEqual([
      { start: "2025-12-29", end: "2026-01-04", activeDays: 2 },
    ]);
    expect(result.stats.topModels).toEqual([
      { model: "gpt-6.1-sol", activeDays: 2 },
      { model: "claude-opus-5-5", activeDays: 1 },
    ]);
    expect(result.activity).toHaveLength(31);
    expect(result.activity[0]).toEqual({ date: "2026-01-01", totalTokens: 0 });
    expect(result.activity[1]).toEqual({ date: "2026-01-02", totalTokens: 1_000 });
    expect(result.activity[2]).toEqual({ date: "2026-01-03", totalTokens: 2_000 });
    expect(result.sources.map((source) => source.agent)).toEqual(["claude", "codex"]);
    expect(result.sources.reduce((sum, source) => sum + source.totalTokens, 0)).toBe(
      result.stats.totalTokens,
    );
    expect(result.sources.reduce((sum, source) => sum + source.spendUsd, 0)).toBeCloseTo(
      result.stats.spendUsd ?? 0,
    );
    expect(result.sources.find((source) => source.agent === "claude")?.activeDays).toBe(2);
    expect(result.sources.find((source) => source.agent === "codex")?.activeDays).toBe(2);
    expect(result.stats.topAgent?.agent).toBe("claude");
    expect(result.stats.topAgent?.totalTokens).toBe(1_600);
    expect(result.stats.topAgent?.tokenShare).toBeCloseTo(1_600 / 3_000);
    expect(result.stats.topAgent?.spendShare).toBeCloseTo(1.6 / 3);
    expect(result.persona.id).toBe("your-year");
    expect(result.warnings.map((warning) => warning.code)).toContain("THIN_DATA");
  });

  it("exports the three busiest weeks and model active days", () => {
    const dates = [
      "2026-01-05",
      "2026-01-06",
      "2026-01-07",
      "2026-01-12",
      "2026-01-13",
      "2026-01-19",
    ];
    const daily = dailyReport(
      dates.map((date) =>
        dailyRow({
          date,
          models: [model("m1", { tokens: 60 }), model("m2", { tokens: 40 })],
        }),
      ),
    );
    const result = computeSnapshot({
      daily,
      generatedAt,
      identity,
      period: { start: "2026-01-01", end: "2026-01-31", timezone: "UTC" },
      session: null,
    });

    expect(result.stats.busiestWeeks).toEqual([
      { start: "2026-01-05", end: "2026-01-11", activeDays: 3 },
      { start: "2026-01-12", end: "2026-01-18", activeDays: 2 },
      { start: "2026-01-19", end: "2026-01-25", activeDays: 1 },
    ]);
    expect(result.stats.topModels).toEqual([
      { model: "m1", activeDays: 6 },
      { model: "m2", activeDays: 6 },
    ]);
  });

  it("marks all-unpriced spend as unavailable", () => {
    const daily = dailyReport(
      [
        dailyRow({
          date: "2026-01-02",
          totalTokens: 1_000,
          totalCost: 0,
          models: [model("mystery-model", { cost: 0, missingPricing: true })],
          agents: [agent({ agent: "claude", tokens: 1_000, cost: 0 })],
        }),
      ],
      { totalTokens: 1_000, totalCost: 0, unpricedModels: ["mystery-model"] },
    );
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.spendUsd).toBeNull();
    expect(result.stats.spendStatus).toBe("unavailable");
    expect(result.stats.topSpendModel).toBeNull();
    expect(result.warnings.map((warning) => warning.code)).toContain("UNPRICED_MODELS");
  });

  it("marks partially priced spend as a lower bound", () => {
    const daily = dailyReport(
      [
        dailyRow({
          date: "2026-01-02",
          totalTokens: 2_000,
          totalCost: 2,
          models: [
            model("priced-model", { cost: 2, tokens: 1_000 }),
            model("mystery-model", { cost: 0, tokens: 1_000, missingPricing: true }),
          ],
          agents: [
            agent({ agent: "claude", tokens: 1_000, cost: 1.5 }),
            agent({ agent: "codex", tokens: 1_000, cost: 0.5 }),
          ],
        }),
      ],
      { totalTokens: 2_000, totalCost: 2, unpricedModels: ["mystery-model"] },
    );
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "c", lastActivity: "2026-01-02T12:00:00.000Z" }),
        sessionRow({ agent: "codex", id: "x", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.spendUsd).toBe(2);
    expect(result.stats.spendStatus).toBe("partial");
    expect(result.stats.topSpendModel?.model).toBe("priced-model");
    expect(result.stats.topAgent?.agent).toBe("claude");
    expect(result.stats.topAgent?.tokenShare).toBe(0.5);
    expect(result.stats.topAgent?.spendShare).toBe(0.75);
    expect(result.warnings.map((warning) => warning.code)).toContain("PARTIAL_PRICING");
  });

  it("counts a cost-only day and warns", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        totalTokens: 0,
        totalCost: 5,
        models: [model("priced-model", { cost: 5, tokens: 0 })],
        agents: [agent({ agent: "claude", tokens: 0, cost: 5 })],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.activeDays).toBe(1);
    expect(result.stats.cacheReadShare).toBeNull();
    expect(result.stats.topAgent?.agent).toBe("claude");
    expect(result.stats.topAgent?.tokenShare).toBeNull();
    expect(result.stats.topAgent?.spendShare).toBe(1);
    expect(result.warnings.map((warning) => warning.code)).toContain("COST_ONLY_DAYS");
  });

  it("computes cacheReadShare from fresh input, cache writes, and cache reads", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        totalTokens: 2_000,
        inputTokens: 1_000,
        cacheCreationTokens: 500,
        cacheReadTokens: 500,
        agents: [agent({ agent: "claude", tokens: 2_000, cost: 1 })],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.cacheReadShare).toBe(0.25);
  });

  it("does not match the Switcher when metadata lists agents missing from the breakdown", () => {
    const months = [
      ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08"],
      ["2026-02-02", "2026-02-03", "2026-02-04", "2026-02-05"],
      ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"],
      ["2026-04-06", "2026-04-07", "2026-04-08", "2026-04-09"],
    ];
    const daily = dailyReport(
      months.flatMap((dates, index) => {
        const leader = index < 2 ? "codex" : "claude";
        return dates.map((date) =>
          dailyRow({
            date,
            agents: [agent({ agent: leader })],
            metadata: { agents: ["codex", "claude"] },
            models: [model("model-x")],
          }),
        );
      }),
    );
    const result = computeSnapshot({
      daily,
      generatedAt: new Date("2026-05-01T00:00:00.000Z"),
      identity,
      period: { start: "2026-01-01", end: "2026-04-30", timezone: "UTC" },
      session: sessionReport([]),
    });

    expect(result.persona.id).not.toBe("switcher");
    expect(result.warnings.map((warning) => warning.code)).toContain("SOURCES_PARTIAL");
  });

  it("marks mixed session coverage as partial", () => {
    const daily = happyDaily();
    const session = sessionReport([
      sessionRow({ agent: "claude", id: "claude-session", lastActivity: "2026-01-02T12:00:00.000Z" }),
    ]);
    const result = snapshot(daily, session);
    expect(result.stats.sessions).toBe(1);
    expect(result.stats.sessionsStatus).toBe("partial");
    expect(result.warnings.map((warning) => warning.code)).toContain("SESSIONS_PARTIAL");
  });

  it("does not treat an empty session report as complete zero", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const result = snapshot(daily, sessionReport([]));
    expect(result.stats.sessions).toBeNull();
    expect(result.stats.sessionsStatus).toBe("partial");
    expect(result.warnings.map((warning) => warning.code)).toContain("SESSIONS_PARTIAL");
  });

  it("marks an unavailable session report as unavailable", () => {
    const result = snapshot(happyDaily(), null);
    expect(result.stats.sessions).toBeNull();
    expect(result.stats.sessionsStatus).toBe("unavailable");
    expect(result.warnings.map((warning) => warning.code)).toContain("SESSIONS_UNAVAILABLE");
  });

  it("anchors the current streak to the period end or the day before", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-29",
        agents: [agent({ agent: "claude" })],
      }),
      dailyRow({
        date: "2026-01-30",
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const result = snapshot(daily, sessionReport([]));
    expect(result.stats.currentStreakDays).toBe(2);
    expect(result.stats.longestStreakDays).toBe(2);
  });

  it("marks a cross-year session whose last activity is outside the period as partial", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-12-31",
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const result = computeSnapshot({
      daily,
      generatedAt: new Date("2027-01-02T00:00:00.000Z"),
      identity,
      period: { start: "2026-01-01", end: "2026-12-31", timezone: "UTC" },
      session: sessionReport([
        sessionRow({
          agent: "claude",
          id: "cross-year",
          lastActivity: "2027-01-01T00:30:00.000Z",
        }),
      ]),
    });
    expect(result.stats.sessions).toBeNull();
    expect(result.stats.sessionsStatus).toBe("partial");
    expect(result.warnings.map((warning) => warning.code)).toContain("SESSIONS_PARTIAL");
  });

  it("treats a session without a timestamp as unproven and returns null", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([sessionRow({ agent: "claude", id: "untimestamped" })]),
    );
    expect(result.stats.sessions).toBeNull();
    expect(result.stats.sessionsStatus).toBe("partial");
  });

  it("marks sessions partial when daily agent attribution is incomplete", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [agent({ agent: "claude" })],
      }),
      dailyRow({
        date: "2026-01-03",
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.sessions).toBe(1);
    expect(result.stats.sessionsStatus).toBe("partial");
    expect(result.stats.topAgent).toBeNull();
    expect(result.warnings.map((warning) => warning.code)).toContain("SOURCES_PARTIAL");
    expect(result.warnings.map((warning) => warning.code)).toContain("SESSIONS_PARTIAL");
  });

  it("breaks top-agent ties by spend, then by agent name", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [
          agent({ agent: "claude", tokens: 1_000, cost: 1 }),
          agent({ agent: "codex", tokens: 1_000, cost: 2 }),
        ],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "c", lastActivity: "2026-01-02T12:00:00.000Z" }),
        sessionRow({ agent: "codex", id: "x", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.topAgent?.agent).toBe("codex");
  });

  it("breaks top-agent ties by agent name when tokens and spend match", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        agents: [
          agent({ agent: "zeta", tokens: 1_000, cost: 1 }),
          agent({ agent: "alpha", tokens: 1_000, cost: 1 }),
        ],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "zeta", id: "z", lastActivity: "2026-01-02T12:00:00.000Z" }),
        sessionRow({ agent: "alpha", id: "a", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.topAgent?.agent).toBe("alpha");
  });

  it("is deterministic for the same input and generatedAt", () => {
    const first = snapshot(happyDaily(), happySessions());
    const second = snapshot(happyDaily(), happySessions());
    expect(second).toEqual(first);
  });

  it("does not copy raw session or project data into the snapshot", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        metadata: { agents: ["claude"], projectPath: "/secret-project" },
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const session = sessionReport([
      sessionRow({
        agent: "claude",
        id: "secret-session-id",
        lastActivity: "2026-01-02T12:00:00.000Z",
        metadata: { projectPath: "/secret-project" },
      }),
    ]);
    const serialized = JSON.stringify(snapshot(daily, session));
    expect(serialized).not.toContain("secret-project");
    expect(serialized).not.toContain("secret-session-id");
  });

  it("warns when per-agent sources are missing", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        metadata: { agents: ["claude"] },
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.sources).toEqual([]);
    expect(result.stats.topAgent).toBeNull();
    expect(result.warnings.map((warning) => warning.code)).toContain("SOURCES_PARTIAL");
  });

  it("breaks top-model ties by model label", () => {
    const daily = dailyReport([
      dailyRow({
        date: "2026-01-02",
        models: [
          model("z-model", { cost: 1, tokens: 500 }),
          model("a-model", { cost: 1, tokens: 500 }),
        ],
        agents: [agent({ agent: "claude" })],
      }),
    ]);
    const result = snapshot(
      daily,
      sessionReport([
        sessionRow({ agent: "claude", id: "s", lastActivity: "2026-01-02T12:00:00.000Z" }),
      ]),
    );
    expect(result.stats.topSpendModel?.model).toBe("a-model");
  });
});
