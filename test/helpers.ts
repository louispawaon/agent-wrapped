import { parseDailyReport, parseSessionReport, type DailyReport, type SessionReport } from "../src/reports.js";
import type { Snapshot } from "../src/snapshot.js";

export interface ModelOptions {
  cost?: number;
  tokens?: number;
  missingPricing?: boolean;
  estimatedPricing?: boolean;
}

export function model(name: string, options: ModelOptions = {}) {
  const tokens = options.tokens ?? 1_000;
  return {
    modelName: name,
    inputTokens: tokens,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    totalTokens: tokens,
    cost: options.cost ?? 1,
    ...(options.missingPricing === true ? { missingPricing: true } : {}),
    ...(options.estimatedPricing === true ? { estimatedPricing: true } : {}),
  };
}

export interface AgentOptions {
  agent: string;
  tokens?: number;
  cost?: number;
  models?: ReturnType<typeof model>[];
}

export function agent(options: AgentOptions) {
  const tokens = options.tokens ?? 1_000;
  return {
    agent: options.agent,
    inputTokens: tokens,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    totalTokens: tokens,
    totalCost: options.cost ?? 1,
    modelBreakdowns: options.models ?? [model(`${options.agent}-model`, { cost: options.cost ?? 1 })],
  };
}

export interface DailyRowOptions {
  date: string;
  totalTokens?: number;
  totalCost?: number;
  inputTokens?: number;
  cacheCreationTokens?: number;
  cacheReadTokens?: number;
  agents?: ReturnType<typeof agent>[];
  metadata?: Record<string, unknown>;
  models?: ReturnType<typeof model>[];
}

export function dailyRow(options: DailyRowOptions) {
  const totalTokens = options.totalTokens ?? 1_000;
  const agents = options.agents;
  const metadata =
    options.metadata ??
    (agents === undefined ? undefined : { agents: agents.map((entry) => entry.agent) });
  return {
    agent: "all",
    period: options.date,
    inputTokens: options.inputTokens ?? totalTokens,
    outputTokens: 0,
    cacheCreationTokens: options.cacheCreationTokens ?? 0,
    cacheReadTokens: options.cacheReadTokens ?? 0,
    totalTokens,
    totalCost: options.totalCost ?? 1,
    modelBreakdowns: options.models ?? [model("claude-opus-5-5")],
    ...(agents === undefined ? {} : { agents }),
    ...(metadata === undefined ? {} : { metadata }),
  };
}

export interface SessionRowOptions {
  agent: string;
  id: string;
  lastActivity?: string;
  totalTokens?: number;
  totalCost?: number;
  metadata?: Record<string, unknown>;
}

export function sessionRow(options: SessionRowOptions) {
  const totalTokens = options.totalTokens ?? 1_000;
  return {
    agent: options.agent,
    period: options.id,
    inputTokens: totalTokens,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    totalTokens,
    totalCost: options.totalCost ?? 1,
    modelBreakdowns: [model(`${options.agent}-model`)],
    ...(options.lastActivity === undefined
      ? {}
      : { metadata: { lastActivity: options.lastActivity, ...options.metadata } }),
  };
}

export function dailyReport(
  rows: ReturnType<typeof dailyRow>[],
  totals?: Record<string, unknown>,
): DailyReport {
  return parseDailyReport({ daily: rows, ...(totals === undefined ? {} : { totals }) });
}

export function sessionReport(
  rows: ReturnType<typeof sessionRow>[],
  totals?: Record<string, unknown>,
): SessionReport {
  return parseSessionReport({ session: rows, ...(totals === undefined ? {} : { totals }) });
}

export const basePeriod = {
  start: "2026-01-01",
  end: "2026-01-31",
  timezone: "UTC",
};

export function validSnapshot(): Snapshot {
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
    sources: [{ agent: "opencode", totalTokens: 1_000, spendUsd: 1, activeDays: 1 }],
    pricing: { mode: "calculate", offline: true, unpricedModels: [], estimatedModels: [] },
    warnings: [],
  };
}
