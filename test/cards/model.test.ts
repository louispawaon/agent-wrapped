import { describe, expect, it } from "vitest";

import { buildCardModel } from "../../src/cards/model.js";
import type { Snapshot } from "../../src/snapshot.js";

function snapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  const base: Snapshot = {
    schemaVersion: 1,
    generatedAt: "2026-12-06T00:00:00.000Z",
    period: { start: "2026-01-01", end: "2026-12-06", timezone: "Asia/Manila" },
    identity: { name: null },
    stats: {
      totalTokens: 13_898_272_636,
      cacheReadShare: 0.9736755500526139,
      spendUsd: 445.8318522829,
      spendStatus: "partial",
      topSpendModel: {
        model: "gpt-6.1-sol",
        spendUsd: 174.2035424,
        share: 0.39073821555813865,
      },
      topAgent: {
        agent: "opencode",
        totalTokens: 12_786_410_765,
        spendUsd: 410,
        tokenShare: 0.92,
        spendShare: 0.92,
      },
      activeDays: 98,
      sessions: 744,
      sessionsStatus: "complete",
      activeWeeks: 18,
      currentStreakDays: 14,
      longestStreakDays: 27,
      busiestWeeks: [],
      topModels: [
        { model: "deepseek-v4.1-flash", activeDays: 70 },
        { model: "gpt-6.1-sol", activeDays: 36 },
        { model: "muse-spark-1.3-contributor", activeDays: 21 },
        { model: "gpt-6.2-sol", activeDays: 17 },
        { model: "mimo-v2.5", activeDays: 9 },
      ],
    },
    activity: [
      { date: "2026-01-01", totalTokens: 0 },
      { date: "2026-01-02", totalTokens: 1_000 },
      { date: "2026-12-06", totalTokens: 2_000 },
    ],
    persona: {
      id: "mixer",
      label: "The Mixer",
      line: "You kept a rotating cast of models.",
      facts: [
        "4 models each appeared on at least 4 days.",
        "They spanned 4 months.",
      ],
      confidence: "high",
    },
    sources: [
      { agent: "opencode", totalTokens: 12_786_410_765, spendUsd: 410, activeDays: 70 },
      { agent: "codex", totalTokens: 1_111_861_871, spendUsd: 35.83, activeDays: 36 },
    ],
    pricing: {
      mode: "calculate",
      offline: true,
      unpricedModels: ["gpt-6.1-sol"],
      estimatedModels: [],
    },
    warnings: [
      { code: "UNPRICED_MODELS", message: "Some models had no pricing." },
      { code: "PARTIAL_PRICING", message: "Spend is a lower bound." },
    ],
  };
  return { ...base, ...overrides };
}

describe("buildCardModel", () => {
  it("maps the real Mixer shape to card values", () => {
    const model = buildCardModel(snapshot());
    expect(model.theme).toBe("mixer");
    expect(model.byline).toBe("");
    expect(model.identityMeta).toBe("");
    expect(model.values.tokens).toBe("13.90B");
    expect(model.values.days).toBe("98");
    expect(model.values.weeks).toBe("18");
    expect(model.values.longest).toBe("27");
    expect(model.values.current).toBe("14");
    expect(model.values.sessions).toBe("744");
    expect(model.values.sessions_sub).toBe("744 sessions");
    expect(model.values.sessions_note).toBe("744 recorded sessions");
    expect(model.values.cost).toBe("$445.83");
    expect(model.values.pricing_status).toBe("Estimated API cost · lower bound");
    expect(model.values.cache).toBe("97%");
    expect(model.values.top_agent).toBe("opencode");
    expect(model.values.agent_2).toBe("codex");
    expect(model.values.agent_note).toBe("Only 2 agents recorded.");
    expect(model.values.s1).toBe("92%");
    expect(model.values.s2).toBe("8%");
    expect(model.values.ad1).toBe("70");
    expect(model.values.ad2).toBe("36");
    expect(model.values.top_model).toBe("deepseek-v4.1-flash");
    expect(model.values.model_4).toBe("gpt-6.2-sol");
    expect(model.values.d1).toBe("70");
    expect(model.values.model_count).toBe("4");
    expect(model.values.model_5_display).toBe("");
    expect(model.values.voices_top).toBe("380px");
    expect(model.values.mc).toBe("4");
    expect(model.values.a2_share).toBe("8%");
    expect(model.values.agent_2_share).toBe("8%");
    expect(model.values.m2_days).toBe("36");
    expect(model.values.model_2_days).toBe("36");
    expect(model.values.m2s).toBe("37%");
    expect(model.values.share).toBe("71%");
    expect(model.values.cache_width).toBe("97%");
    expect(model.values.cost_plain).toBe("445.83");
    expect(model.values.cost_size_stat).toBe("20px");
    expect(model.values.pricing_qualifier).toBe("Lower bound");
    expect(model.values.fresh).toBe("3");
    expect(model.values.identity_name).toBe("You");
    expect(model.values.weeks_unit).toBe("active weeks");
    expect(model.values.session_noun).toBe("sessions");
    expect(model.values.week_total).toBe("49");
    expect(model.values.week_stamps.match(/<i /gu)).toHaveLength(49);
    expect(model.values.week_cells.match(/<i /gu)).toHaveLength(49);
    expect(model.values.activity_start).toBe("2026-01-02");
    expect(model.values.activity_end).toBe("2026-12-06");
    expect(model.values.span_days).toBe("340");
    expect(model.values.share_url).toBe("");
    expect(model.flags.spend).toBe("partial");
  });

  it("shows a fifth model only when the Mixer counted five", () => {
    const model = buildCardModel(
      snapshot({
        persona: {
          id: "mixer",
          label: "The Mixer",
          line: "You kept a rotating cast of models.",
          facts: ["5 models each appeared on at least 4 days.", "They spanned 12 months."],
          confidence: "high",
        },
      }),
    );
    expect(model.values.model_5_display).toBe("mimo-v2.5");
    expect(model.values.voices_top).toBe("400px");
  });

  it("shrinks long cost strings before they truncate", () => {
    const model = buildCardModel(
      snapshot({
        stats: {
          ...snapshot().stats,
          spendUsd: 1_234_567.89,
          spendStatus: "complete",
          topSpendModel: { model: "gpt-6.1-sol", spendUsd: 1_000_000, share: 0.81 },
        },
      }),
    );
    expect(model.values.cost).toBe("$1,234,567.89");
    expect(model.values.cost_size).toBe("21px");
    expect(model.values.cost_size_hero).toBe("32px");
    expect(model.values.cost_size_stat).toBe("14px");
  });

  it("derives peak heat values from the busiest weeks", () => {
    const model = buildCardModel(
      snapshot({
        stats: {
          ...snapshot().stats,
          busiestWeeks: [
            { start: "2026-03-02", end: "2026-03-08", activeDays: 7 },
            { start: "2026-06-01", end: "2026-06-07", activeDays: 6 },
            { start: "2026-09-07", end: "2026-09-13", activeDays: 5 },
          ],
        },
      }),
    );
    expect(model.values.h1).toBe("Mar 2–Mar 8");
    expect(model.values.h1d).toBe("7");
    expect(model.values.h1s).toBe("7%");
    expect(model.values.p1).toBe("7");
    expect(model.values.inside).toBe("18");
    expect(model.values.outside).toBe("80");
    expect(model.values.pct).toBe("18%");
  });

  it("shows one name and falls back to a legacy handle", () => {
    expect(
      buildCardModel(snapshot({ identity: { name: "Ada", handle: "ada" } })).values,
    ).toMatchObject({
      byline: "for Ada",
      identity_meta: "Ada",
      identity_name: "Ada",
      handle_secondary: "",
    });
    expect(
      buildCardModel(snapshot({ identity: { name: null, handle: "ada" } })).values,
    ).toMatchObject({
      byline: "for ada",
      identity_meta: "ada",
      identity_name: "ada",
      handle_secondary: "",
      opener_size: "42px",
    });
    expect(
      buildCardModel(snapshot({ identity: { name: "Ada" } })).values,
    ).toMatchObject({
      byline: "for Ada",
      identity_meta: "Ada",
      identity_name: "Ada",
    });
    expect(
      buildCardModel(snapshot({ identity: { name: null } })).values,
    ).toMatchObject({
      byline: "",
      identity_meta: "",
      identity_name: "You",
    });
  });

  it("does not parse a percentage fact as the model count", () => {
    const model = buildCardModel(
      snapshot({
        persona: {
          id: "sprinter",
          label: "The Sprinter",
          line: "You did your year in bursts.",
          facts: ["55% of your active days fell in your three busiest weeks.", "8 active days fell outside them."],
          confidence: "high",
        },
      }),
    );
    expect(model.values.model_count).toBe("5");
  });

  it("degrades price, cache and sessions honestly", () => {
    const model = buildCardModel(
      snapshot({
        stats: {
          ...snapshot().stats,
          spendUsd: null,
          spendStatus: "unavailable",
          topSpendModel: null,
          cacheReadShare: null,
          sessions: null,
          sessionsStatus: "partial",
        },
      }),
    );
    expect(model.values.cost).toBe("—");
    expect(model.values.pricing_status).toBe("Pricing unavailable");
    expect(model.values.top_spend).toBe("—");
    expect(model.values.top_spend_share).toBe("—");
    expect(model.values.cache).toBe("—");
    expect(model.values.sessions).toBe("—");
    expect(model.values.sessions_sub).toBe("sessions partial");
    expect(model.values.sessions_note).toBe("sessions partial");
    expect(model.flags.hasSpend).toBe(false);
    expect(model.flags.hasCache).toBe(false);
  });

  it("uses singular nouns for a one-unit year", () => {
    const model = buildCardModel(
      snapshot({
        stats: {
          ...snapshot().stats,
          activeDays: 1,
          activeWeeks: 1,
          sessions: 1,
          sessionsStatus: "complete",
          longestStreakDays: 1,
          currentStreakDays: 1,
        },
      }),
    );
    expect(model.values.weeks_unit).toBe("active week");
    expect(model.values.days_unit).toBe("active day");
    expect(model.values.session_noun).toBe("session");
    expect(model.values.sessions_note).toBe("1 recorded session");
    expect(model.values.sessions_sub).toBe("1 session");
  });

  it("drops the \"only\" when more agents are present", () => {
    const model = buildCardModel(
      snapshot({
        sources: Array.from({ length: 5 }, (_, index) => ({
          agent: ["opencode", "codex", "claude", "cursor", "aider"][index] ?? "agent",
          totalTokens: 1_000 - index,
          spendUsd: 1,
          activeDays: 10 - index,
        })),
      }),
    );
    expect(model.values.agent_note).toBe("5 agents recorded.");
  });

  it("leaves missing ranks empty instead of inventing rows", () => {
    const model = buildCardModel(
      snapshot({
        sources: [{ agent: "opencode", totalTokens: 10, spendUsd: 1, activeDays: 2 }],
        stats: {
          ...snapshot().stats,
          topModels: [{ model: "only-model", activeDays: 2 }],
        },
      }),
    );
    expect(model.values.agent_2).toBe("");
    expect(model.values.s2).toBe("");
    expect(model.values.model_2).toBe("");
    expect(model.values.model_4).toBe("");
    expect(model.values.agent_note).toBe("Only 1 agent recorded.");
    expect(model.values.model_note).toBe("1 model recorded.");
  });

  it("draws the Mixer calendar from the activity series", () => {
    const model = buildCardModel(
      snapshot({
        period: { start: "2026-01-01", end: "2026-12-31", timezone: "UTC" },
        activity: [{ date: "2026-12-31", totalTokens: 5 }],
      }),
    );
    const cells = model.values.calendar.match(/<i class="[^"]*"/gu) ?? [];
    expect(cells).toHaveLength(126);
    expect(cells.filter((cell) => cell === '<i class="day out"')).toHaveLength(3);
    const active = cells.filter(
      (cell) => !cell.includes("day gap") && !cell.includes("day out"),
    );
    expect(active).toHaveLength(1);
    expect(active[0]).toMatch(/^<i class="day (half|other|stripes|bolt|curve)"/u);
  });

  it("varies the Mixer calendar shapes across active days", () => {
    const activity = Array.from({ length: 12 }, (_, index) => ({
      date: `2026-02-${String(index + 1).padStart(2, "0")}`,
      totalTokens: 1,
    }));
    const model = buildCardModel(
      snapshot({
        period: { start: "2026-01-01", end: "2026-02-28", timezone: "UTC" },
        activity,
      }),
    );
    const shapes = new Set(
      [...model.values.calendar.matchAll(/<i class="day (half|other|stripes|bolt|curve)"/gu)].map(
        (match) => match[1],
      ),
    );
    expect(shapes.size).toBeGreaterThan(1);
  });

  it("keeps the 53rd week when the year ends in ISO week 53", () => {
    const model = buildCardModel(
      snapshot({
        period: { start: "2026-01-01", end: "2026-12-31", timezone: "UTC" },
        activity: [{ date: "2026-12-31", totalTokens: 5 }],
      }),
    );
    expect(model.values.week_total).toBe("53");
    expect(model.values.week_stamps.match(/<i class=""/gu)).toHaveLength(1);
  });
});
