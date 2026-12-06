import { describe, expect, it } from "vitest";

import fixture from "../../site/src/data/public-demo.json";
import { buildDemoData, buildHeatmap } from "../../site/src/demo-data.js";

describe("public demo card copy", () => {
  const data = buildDemoData(fixture);

  it("builds a 49×7 heatmap with every active day represented", () => {
    const cells = buildHeatmap(fixture.activity);
    expect(cells).toHaveLength(343);
    expect(cells.filter((cell) => cell === "pad")).toHaveLength(3);
    expect(cells.filter((cell) => cell !== "pad" && cell !== "l0")).toHaveLength(98);
  });

  it("formats the current 2026 snapshot for all six cards", () => {
    expect(data).toMatchObject({
      tokens: "13.92B",
      tokensExact: "13,921,623,860",
      coverMeta: "13,921,623,860 tokens · 98 active days",
      activeDays: "98",
      activeWeeks: "18",
      sessions: "744",
      longest: "27",
      current: "14",
      activeOfSpan: "98 of 340 days",
      period: "Jan 01 → Dec 06",
      timezone: "Asia/Manila",
      spend: "$446.04",
      spendLabel: "API-equivalent · partial",
      cache: "97.4%",
      unpriced: "9",
      agentCount: "2 agents",
      topAgentName: "opencode",
      topAgentShare: "92.4%",
      topAgentTokens: "12.87B",
      topAgentSpend: "$169.13",
      secondAgentName: "codex",
      secondAgentShare: "7.6%",
      secondAgentTokens: "1.05B",
      secondAgentSpend: "$276.91",
      agentMeta: "opencode · 12.87B tokens",
      topSpendModelName: "gpt-6.1-sol",
      topSpendModelShare: "39.1%",
      topSpendModelSpend: "$174.20",
      modelNote: "9 models unpriced · spend is a lower bound",
      totalSpend: "$446.04 total",
      costNote: "9 unpriced models · lower bound",
      cacheFoot: "97.4% cache",
      summary: "$446.04 spend · 97.4% cache",
    });
  });
});
