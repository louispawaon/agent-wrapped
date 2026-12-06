import { mkdirSync, writeFileSync } from "node:fs";

import { validateSnapshot } from "../dist/snapshot.js";

const PERIOD = { start: "2026-01-01", end: "2026-12-31", timezone: "Asia/Manila" };
const GENERATED_AT = "2026-12-06T12:00:00.000Z";

function dates(start, end) {
  const out = [];
  const last = Date.parse(`${end}T00:00:00Z`);
  for (let at = Date.parse(`${start}T00:00:00Z`); at <= last; at += 86_400_000) {
    out.push(new Date(at).toISOString().slice(0, 10));
  }
  return out;
}

function week(start, end, activeDays) {
  return { start, end, activeDays };
}

function makeActivity(totalTokens, activeDates) {
  const active = new Set(activeDates);
  const days = dates(PERIOD.start, PERIOD.end);
  const base = Math.floor(totalTokens / Math.max(1, activeDates.length));
  let remainder = totalTokens - base * activeDates.length;
  return days.map((date) => {
    if (!active.has(date)) {
      return { date, totalTokens: 0 };
    }
    const extra = Math.min(remainder, 1_000_000);
    remainder -= extra;
    return { date, totalTokens: base + extra };
  });
}

function snapshot(options) {
  const {
    persona,
    identity,
    agents,
    models,
    activeDates,
    weeks,
    sessions,
    sessionsStatus,
    spendUsd,
    spendStatus,
    topSpendModel,
    cacheReadShare,
    totalTokens,
    activeWeeks,
    currentStreakDays,
    longestStreakDays,
    pricing,
    warnings,
  } = options;

  const totalSpend = agents.reduce((sum, entry) => sum + entry.spendUsd, 0);
  const topAgent = agents[0];
  const scaledAgents = agents.map((entry) => ({
    ...entry,
    spendUsd:
      spendStatus === "unavailable" || totalSpend === 0
        ? 0
        : Number(((entry.spendUsd / totalSpend) * (spendUsd ?? 0)).toFixed(2)),
  }));
  const sources = scaledAgents.map((entry) => ({
    agent: entry.agent,
    totalTokens: entry.totalTokens,
    spendUsd: entry.spendUsd,
    activeDays: entry.activeDays,
  }));
  const recorded = sources.reduce((sum, entry) => sum + entry.totalTokens, 0);
  const first = sources[0];

  const payload = {
    schemaVersion: 1,
    generatedAt: GENERATED_AT,
    period: PERIOD,
    identity,
    stats: {
      totalTokens,
      cacheReadShare,
      spendUsd,
      spendStatus,
      topSpendModel,
      topAgent:
        first === undefined
          ? null
          : {
              agent: first.agent,
              totalTokens: first.totalTokens,
              spendUsd: first.spendUsd,
              tokenShare: recorded > 0 ? first.totalTokens / recorded : null,
              spendShare:
                spendUsd !== null && spendUsd > 0 ? first.spendUsd / spendUsd : null,
            },
      activeDays: activeDates.length,
      sessions,
      sessionsStatus,
      activeWeeks,
      currentStreakDays,
      longestStreakDays,
      busiestWeeks: weeks.slice(0, 3),
      topModels: models,
    },
    activity: makeActivity(totalTokens, activeDates),
    persona,
    sources,
    pricing,
    warnings,
  };
  return validateSnapshot(payload);
}

const longName = "Aleksandra Wiśniewska-Kowalczyk";
const longHandle = "@aleksandra-wisniewska-kowalczyk-northwind";
const longAgent = "northwind-internal-codex-agent";
const longModel = "claude-3-5-sonnet-20241022-extended-thinking-preview";

const switcher = snapshot({
  persona: {
    id: "switcher",
    label: "The Switcher",
    line: "You changed horses mid-year.",
    facts: [`${longAgent} led January and February.`, "opencode led May and June."],
    confidence: "high",
  },
  identity: { name: longName, handle: longHandle },
  agents: [
    { agent: longAgent, totalTokens: 700_000_000_000, spendUsd: 900_000, activeDays: 340 },
    { agent: "claude-code", totalTokens: 100_000_000_000, spendUsd: 120_000, activeDays: 300 },
    { agent: "opencode", totalTokens: 80_000_000_000, spendUsd: 90_000, activeDays: 280 },
    { agent: "cursor-agent", totalTokens: 60_000_000_000, spendUsd: 70_000, activeDays: 250 },
    { agent: "aider-chat", totalTokens: 47_654_321_098, spendUsd: 54_567.89, activeDays: 200 },
  ],
  models: [
    { model: longModel, activeDays: 340 },
    { model: "deepseek-v4.1-flash-1017", activeDays: 300 },
    { model: "gpt-5.2-codex-max", activeDays: 280 },
    { model: "gemini-3-pro-preview", activeDays: 250 },
    { model: "qwen3-coder-480b-a35b-instruct", activeDays: 200 },
  ],
  activeDates: dates(PERIOD.start, PERIOD.end),
  weeks: [
    week("2026-03-02", "2026-03-08", 7),
    week("2026-06-01", "2026-06-07", 7),
    week("2026-09-07", "2026-09-13", 7),
  ],
  activeWeeks: 53,
  currentStreakDays: 365,
  longestStreakDays: 365,
  sessions: 12_345,
  sessionsStatus: "complete",
  spendUsd: 1_234_567.89,
  spendStatus: "complete",
  topSpendModel: { model: longModel, spendUsd: 900_000, share: 0.73 },
  cacheReadShare: 0.97,
  totalTokens: 987_654_321_098,
  pricing: {
    mode: "calculate",
    offline: true,
    unpricedModels: [],
    estimatedModels: ["gpt-5.2-codex-max"],
  },
  warnings: [],
});

const regular = snapshot({
  persona: {
    id: "regular",
    label: "The Regular",
    line: "You showed up, week after week.",
    facts: [
      "You showed up in 53 different weeks.",
      "That covered 100% of the weeks between your first and last active week.",
    ],
    confidence: "high",
  },
  identity: { name: "Jo", handle: "@jo" },
  agents: [
    { agent: "opencode", totalTokens: 20_000_000_000, spendUsd: 0, activeDays: 365 },
    { agent: "claude-code", totalTokens: 10_000_000_000, spendUsd: 0, activeDays: 240 },
    { agent: longAgent, totalTokens: 6_000_000_000, spendUsd: 0, activeDays: 180 },
    { agent: "cursor-agent", totalTokens: 4_000_000_000, spendUsd: 0, activeDays: 120 },
    { agent: "aider-chat", totalTokens: 2_000_000_000, spendUsd: 0, activeDays: 60 },
  ],
  models: [
    { model: longModel, activeDays: 365 },
    { model: "deepseek-v4.1-flash-1017", activeDays: 300 },
    { model: "gpt-5.2-codex-max", activeDays: 220 },
    { model: "gemini-3-pro-preview", activeDays: 120 },
    { model: "qwen3-coder-480b-a35b-instruct", activeDays: 60 },
  ],
  activeDates: dates(PERIOD.start, PERIOD.end),
  weeks: [
    week("2026-02-02", "2026-02-08", 7),
    week("2026-05-04", "2026-05-10", 7),
    week("2026-08-03", "2026-08-09", 7),
  ],
  activeWeeks: 53,
  currentStreakDays: 365,
  longestStreakDays: 365,
  sessions: null,
  sessionsStatus: "unavailable",
  spendUsd: 0,
  spendStatus: "complete",
  topSpendModel: null,
  cacheReadShare: null,
  totalTokens: 42_000_000_000,
  pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
  warnings: [{ code: "PARTIAL_PRICING", message: "No priced models were found." }],
});

const loyalist = snapshot({
  persona: {
    id: "loyalist",
    label: "The Loyalist",
    line: "You found your model and stayed.",
    facts: [`${longModel} appeared on 300 of 300 active days.`],
    confidence: "high",
  },
  identity: { name: longName, handle: null },
  agents: [
    { agent: longAgent, totalTokens: 200_000_000_000, spendUsd: 80_000, activeDays: 300 },
    { agent: "claude-code", totalTokens: 80_000_000_000, spendUsd: 12_000, activeDays: 210 },
    { agent: "opencode", totalTokens: 50_000_000_000, spendUsd: 5_000, activeDays: 180 },
    { agent: "cursor-agent", totalTokens: 20_000_000_000, spendUsd: 2_000, activeDays: 120 },
    { agent: "aider-chat", totalTokens: 10_000_000_000, spendUsd: 999.99, activeDays: 60 },
  ],
  models: [
    { model: longModel, activeDays: 300 },
    { model: "deepseek-v4.1-flash-1017", activeDays: 30 },
    { model: "gpt-5.2-codex-max", activeDays: 20 },
    { model: "gemini-3-pro-preview", activeDays: 10 },
    { model: "qwen3-coder-480b-a35b-instruct", activeDays: 5 },
  ],
  activeDates: dates(PERIOD.start, "2026-10-27"),
  weeks: [
    week("2026-04-06", "2026-04-12", 7),
    week("2026-07-06", "2026-07-12", 7),
    week("2026-09-07", "2026-09-13", 7),
  ],
  activeWeeks: 43,
  currentStreakDays: 300,
  longestStreakDays: 300,
  sessions: 2_345,
  sessionsStatus: "complete",
  spendUsd: 99_999.99,
  spendStatus: "complete",
  topSpendModel: { model: longModel, spendUsd: 80_000, share: 0.8 },
  cacheReadShare: 0.8,
  totalTokens: 360_000_000_000,
  pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
  warnings: [],
});

const sprinterDates = [
  ...dates("2026-03-02", "2026-03-08"),
  ...dates("2026-06-01", "2026-06-07"),
  ...dates("2026-09-07", "2026-09-12"),
];
const sprinter = snapshot({
  persona: {
    id: "sprinter",
    label: "The Sprinter",
    line: "You did your year in bursts.",
    facts: [
      "100% of your active days fell in your three busiest weeks.",
      "0 active days fell outside them.",
    ],
    confidence: "high",
  },
  identity: { name: null, handle: longHandle },
  agents: [
    { agent: longAgent, totalTokens: 20_000_000_000, spendUsd: 8_000, activeDays: 7 },
    { agent: "claude-code", totalTokens: 10_000_000_000, spendUsd: 2_000, activeDays: 6 },
    { agent: "opencode", totalTokens: 6_000_000_000, spendUsd: 1_000, activeDays: 4 },
    { agent: "cursor-agent", totalTokens: 4_000_000_000, spendUsd: 800, activeDays: 3 },
    { agent: "aider-chat", totalTokens: 2_500_000_000, spendUsd: 545.67, activeDays: 2 },
  ],
  models: [
    { model: longModel, activeDays: 20 },
    { model: "deepseek-v4.1-flash-1017", activeDays: 18 },
    { model: "gpt-5.2-codex-max", activeDays: 12 },
    { model: "gemini-3-pro-preview", activeDays: 8 },
  ],
  activeDates: sprinterDates,
  weeks: [
    week("2026-03-02", "2026-03-08", 7),
    week("2026-06-01", "2026-06-07", 7),
    week("2026-09-07", "2026-09-12", 6),
  ],
  activeWeeks: 3,
  currentStreakDays: 6,
  longestStreakDays: 7,
  sessions: 999,
  sessionsStatus: "complete",
  spendUsd: 12_345.67,
  spendStatus: "complete",
  topSpendModel: { model: longModel, spendUsd: 8_000, share: 0.65 },
  cacheReadShare: 0.42,
  totalTokens: 42_500_000_000,
  pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
  warnings: [],
});

const yourYear = snapshot({
  persona: {
    id: "your-year",
    label: "Your Year",
    line: "Your year, in the data we have.",
    facts: ["You recorded 3 active days."],
    confidence: "low",
  },
  identity: { name: null, handle: null },
  agents: [{ agent: "opencode", totalTokens: 123_456, spendUsd: 0, activeDays: 3 }],
  models: [{ model: "deepseek-v4.1-flash-1017", activeDays: 3 }],
  activeDates: ["2026-04-01", "2026-04-02", "2026-04-03"],
  weeks: [week("2026-03-30", "2026-04-05", 3)],
  activeWeeks: 1,
  currentStreakDays: 3,
  longestStreakDays: 3,
  sessions: 0,
  sessionsStatus: "complete",
  spendUsd: 0,
  spendStatus: "complete",
  topSpendModel: null,
  cacheReadShare: null,
  totalTokens: 123_456,
  pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
  warnings: [
    { code: "THIN_DATA", message: "Only a few active days were recorded." },
    { code: "PERSONA_FALLBACK", message: "Fell back to Your Year." },
  ],
});

const mixerWorst = validateSnapshot({
  ...switcher,
  persona: {
    id: "mixer",
    label: "The Mixer",
    line: "You kept a rotating cast of models.",
    facts: ["5 models each appeared on at least 4 days.", "They spanned 12 months."],
    confidence: "high",
  },
});

mkdirSync("demo", { recursive: true });
for (const [name, value] of Object.entries({ switcher, regular, loyalist, sprinter, mixer: mixerWorst, "your-year": yourYear })) {
  writeFileSync(`demo/${name}.json`, `${JSON.stringify(value, null, 2)}\n`);
}
console.log("wrote demo snapshots");
