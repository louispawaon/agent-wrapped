import { weekStart } from "./activity.js";
import { CliError } from "./errors.js";
import { computePersona } from "./persona.js";
import type { DailyReport, DailyRow, ModelBreakdown, SessionReport } from "./reports.js";
import type { Identity, Period, Snapshot, SnapshotStats } from "./snapshot.js";
import { addDays, isWithinPeriod, localDateKey } from "./time.js";
import type { Warning, WarningCode } from "./types.js";

const SESSION_CAPABLE_AGENTS = new Set([
  "amp",
  "antigravity",
  "claude",
  "cline",
  "codebuff",
  "codex",
  "copilot",
  "droid",
  "dsh",
  "gemini",
  "goose",
  "grok",
  "hermes",
  "kilo",
  "kimi",
  "openclaw",
  "opencode",
  "pi",
  "qwen",
  "zcode",
]);

export interface ComputeInput {
  daily: DailyReport;
  session: SessionReport | null;
  period: Period;
  identity: Identity;
  generatedAt: Date;
  timezoneWarning?: Warning;
}

function breakdownTokenCount(breakdown: ModelBreakdown): number {
  return (
    breakdown.inputTokens +
    breakdown.outputTokens +
    breakdown.cacheCreationTokens +
    breakdown.cacheReadTokens
  );
}

function breakdownModels(rows: readonly DailyRow[]): ModelBreakdown[] {
  return rows.flatMap((row) => row.modelBreakdowns);
}

function collectModels(
  report: DailyReport,
  breakdowns: readonly ModelBreakdown[],
  property: "missingPricing" | "estimatedPricing",
): Set<string> {
  const models = new Set<string>(
    property === "missingPricing"
      ? (report.totals?.unpricedModels ?? [])
      : (report.totals?.estimatedModels ?? []),
  );
  for (const breakdown of breakdowns) {
    if (breakdown[property] === true) {
      models.add(breakdown.modelName);
    }
  }
  return models;
}

function addWarning(warnings: Map<WarningCode, Warning>, warning: Warning): void {
  if (!warnings.has(warning.code)) {
    warnings.set(warning.code, warning);
  }
}

function addDate(map: Map<string, Set<string>>, key: string, date: string): void {
  const dates = map.get(key) ?? new Set<string>();
  dates.add(date);
  map.set(key, dates);
}

function rowHasCompleteAgents(row: DailyRow): boolean {
  const metadataAgents = row.metadata?.agents;
  if (metadataAgents === undefined || metadataAgents.length === 0) {
    return false;
  }
  const present = new Set((row.agents ?? []).map((agent) => agent.agent));
  return metadataAgents.every((agent) => present.has(agent));
}

function sourceSummary(
  rows: readonly DailyRow[],
  agentDates: ReadonlyMap<string, ReadonlySet<string>>,
): {
  sources: Snapshot["sources"];
  complete: boolean;
  agents: Set<string>;
} {
  const complete = rows.every(rowHasCompleteAgents);
  const totals = new Map<string, { totalTokens: number; spendUsd: number }>();

  for (const row of rows) {
    for (const agent of row.agents ?? []) {
      const current = totals.get(agent.agent) ?? { spendUsd: 0, totalTokens: 0 };
      current.totalTokens += agent.totalTokens;
      current.spendUsd += agent.totalCost;
      totals.set(agent.agent, current);
    }
  }

  const sources = [...totals.entries()]
    .map(([agent, value]) => ({
      agent,
      totalTokens: value.totalTokens,
      spendUsd: value.spendUsd,
      activeDays: agentDates.get(agent)?.size ?? 0,
    }))
    .sort((left, right) => right.totalTokens - left.totalTokens || left.agent.localeCompare(right.agent));

  const agents = new Set(sources.map((source) => source.agent));
  if (!complete) {
    for (const row of rows) {
      for (const agent of row.metadata?.agents ?? []) {
        agents.add(agent);
      }
    }
  }

  return { sources, complete, agents };
}

function streaks(activeDates: ReadonlySet<string>, end: string): {
  currentStreakDays: number;
  longestStreakDays: number;
} {
  const ordered = [...activeDates].sort();
  let longestStreakDays = 0;
  let run = 0;
  let previous: string | null = null;

  for (const date of ordered) {
    run = previous !== null && addDays(previous, 1) === date ? run + 1 : 1;
    longestStreakDays = Math.max(longestStreakDays, run);
    previous = date;
  }

  const yesterday = addDays(end, -1);
  const anchor = activeDates.has(end) ? end : activeDates.has(yesterday) ? yesterday : null;
  let currentStreakDays = 0;
  if (anchor !== null) {
    let cursor = anchor;
    while (activeDates.has(cursor)) {
      currentStreakDays += 1;
      cursor = addDays(cursor, -1);
    }
  }

  return { currentStreakDays, longestStreakDays };
}

function sessionStats(
  session: SessionReport | null,
  dailyAgents: ReadonlySet<string>,
  period: Period,
  sourcesComplete: boolean,
): Pick<SnapshotStats, "sessions" | "sessionsStatus"> & { warning?: Warning } {
  if (session === null) {
    return {
      sessions: null,
      sessionsStatus: "unavailable",
      warning: {
        code: "SESSIONS_UNAVAILABLE",
        message: "The session report was unavailable; sessions are not included.",
      },
    };
  }

  const included = new Set<string>();
  let unproven = false;

  for (const row of session.session) {
    const lastActivity = row.metadata?.lastActivity;
    if (lastActivity === undefined) {
      unproven = true;
      continue;
    }
    const timestamp = new Date(lastActivity);
    if (Number.isNaN(timestamp.getTime())) {
      unproven = true;
      continue;
    }
    const date = localDateKey(timestamp, period.timezone);
    if (!isWithinPeriod(date, period.start, period.end)) {
      unproven = true;
      continue;
    }
    included.add(`${row.agent}\u0000${row.period}`);
  }

  const sessionAgents = new Set([...included].map((key) => key.split("\u0000")[0] ?? ""));
  const agents = [...dailyAgents];
  const allCapable = agents.every((agent) => SESSION_CAPABLE_AGENTS.has(agent.toLowerCase()));
  const allCovered = agents.every((agent) => sessionAgents.has(agent));
  const coverageComplete =
    sourcesComplete && agents.length > 0 && allCapable && !unproven && allCovered;

  if (!coverageComplete) {
    return {
      sessions: included.size === 0 ? null : included.size,
      sessionsStatus: "partial",
      warning: {
        code: "SESSIONS_PARTIAL",
        message:
          "Some sessions could not be proven to fall inside the period or cover every agent; the count is partial.",
      },
    };
  }

  return { sessions: included.size, sessionsStatus: "complete" };
}

export function computeSnapshot(input: ComputeInput): Snapshot {
  const { daily, session, period, identity, generatedAt, timezoneWarning } = input;
  const rows = daily.daily.filter((row) => isWithinPeriod(row.period, period.start, period.end));
  const totalTokens = rows.reduce((sum, row) => sum + row.totalTokens, 0);
  const spend = rows.reduce((sum, row) => sum + row.totalCost, 0);

  if (rows.length === 0 || (totalTokens === 0 && spend === 0)) {
    throw new CliError(
      `No local agent usage found for ${period.start} through ${period.end}. Run an agent, then try again. If your logs live elsewhere, set the agent data environment variables or pass --ccusage.`,
    );
  }

  const cacheReadTokens = rows.reduce((sum, row) => sum + row.cacheReadTokens, 0);
  const modelBreakdowns = breakdownModels(rows);
  const unpricedModels = collectModels(daily, modelBreakdowns, "missingPricing");
  const estimatedModels = collectModels(daily, modelBreakdowns, "estimatedPricing");
  const pricedTokenBreakdowns = modelBreakdowns.filter(
    (breakdown) => breakdownTokenCount(breakdown) > 0 && breakdown.missingPricing !== true,
  );

  let spendStatus: SnapshotStats["spendStatus"];
  if (unpricedModels.size === 0) {
    spendStatus = "complete";
  } else if (pricedTokenBreakdowns.length === 0 && spend === 0) {
    spendStatus = "unavailable";
  } else {
    spendStatus = "partial";
  }

  const spendUsd = spendStatus === "unavailable" ? null : spend;
  const modelCosts = new Map<string, number>();
  for (const breakdown of modelBreakdowns) {
    if (breakdown.cost > 0) {
      modelCosts.set(breakdown.modelName, (modelCosts.get(breakdown.modelName) ?? 0) + breakdown.cost);
    }
  }

  const topModelEntry =
    spendUsd !== null && spendUsd > 0
      ? [...modelCosts.entries()]
          .filter(([, cost]) => cost > 0)
          .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]
      : undefined;

  const topSpendModel =
    topModelEntry === undefined || spendUsd === null
      ? null
      : {
          model: topModelEntry[0],
          spendUsd: topModelEntry[1],
          share: Math.min(1, topModelEntry[1] / spendUsd),
        };

  const activeDates = new Set<string>();
  const agentDates = new Map<string, Set<string>>();
  const modelDates = new Map<string, Set<string>>();
  let costOnlyDays = 0;
  for (const row of rows) {
    if (row.totalTokens > 0 || row.totalCost > 0) {
      activeDates.add(row.period);
    }
    if (row.totalTokens === 0 && row.totalCost > 0) {
      costOnlyDays += 1;
    }
    for (const agentRow of row.agents ?? []) {
      if (agentRow.totalTokens > 0) {
        addDate(agentDates, agentRow.agent, row.period);
      }
    }
    for (const breakdown of row.modelBreakdowns) {
      if (breakdownTokenCount(breakdown) > 0) {
        addDate(modelDates, breakdown.modelName, row.period);
      }
    }
  }

  const activeWeeks = new Set([...activeDates].map(weekStart)).size;
  const tokensByDate = new Map<string, number>();
  for (const row of rows) {
    tokensByDate.set(row.period, (tokensByDate.get(row.period) ?? 0) + row.totalTokens);
  }
  const activity: Snapshot["activity"] = [];
  for (let date = period.start; date <= period.end; date = addDays(date, 1)) {
    activity.push({ date, totalTokens: tokensByDate.get(date) ?? 0 });
  }
  const freshInputTokens = rows.reduce((sum, row) => sum + row.inputTokens, 0);
  const cacheCreationTokens = rows.reduce((sum, row) => sum + row.cacheCreationTokens, 0);
  const cacheDenominator = freshInputTokens + cacheCreationTokens + cacheReadTokens;
  const cacheReadShare = cacheDenominator > 0 ? cacheReadTokens / cacheDenominator : null;

  const { currentStreakDays, longestStreakDays } = streaks(activeDates, period.end);
  const weekDays = new Map<string, number>();
  for (const date of activeDates) {
    const week = weekStart(date);
    weekDays.set(week, (weekDays.get(week) ?? 0) + 1);
  }
  const busiestWeeks = [...weekDays.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 3)
    .map(([start, activeDays]) => ({ start, end: addDays(start, 6), activeDays }));
  const topModels = [...modelDates.entries()]
    .map(([model, dates]) => ({ model, activeDays: dates.size }))
    .sort(
      (left, right) => right.activeDays - left.activeDays || left.model.localeCompare(right.model),
    )
    .slice(0, 5);
  const source = sourceSummary(rows, agentDates);
  const topAgentSource =
    source.complete && source.sources.length > 0
      ? [...source.sources].sort(
          (left, right) =>
            right.totalTokens - left.totalTokens ||
            right.spendUsd - left.spendUsd ||
            left.agent.localeCompare(right.agent),
        )[0]
      : undefined;
  const topAgent =
    topAgentSource === undefined
      ? null
      : {
          agent: topAgentSource.agent,
          totalTokens: topAgentSource.totalTokens,
          spendUsd: topAgentSource.spendUsd,
          tokenShare: totalTokens > 0 ? topAgentSource.totalTokens / totalTokens : null,
          spendShare:
            spendUsd !== null && spendUsd > 0
              ? Math.min(1, topAgentSource.spendUsd / spendUsd)
              : null,
        };
  const sessionResult = sessionStats(session, source.agents, period, source.complete);
  const persona = computePersona({
    activeDates,
    agentDates,
    agentsComplete: source.complete,
    modelDates,
  });

  const warnings = new Map<WarningCode, Warning>();
  if (timezoneWarning !== undefined) {
    addWarning(warnings, timezoneWarning);
  }
  if (unpricedModels.size > 0) {
    addWarning(warnings, {
      code: "UNPRICED_MODELS",
      message: `${unpricedModels.size} model(s) had no pricing; spend is a lower bound.`,
    });
  }
  if (spendStatus === "partial") {
    addWarning(warnings, {
      code: "PARTIAL_PRICING",
      message: "Some models were unpriced, so spend is a lower bound.",
    });
  }
  if (!source.complete) {
    addWarning(warnings, {
      code: "SOURCES_PARTIAL",
      message: "Some daily rows did not include per-agent breakdowns; sources are partial.",
    });
  }
  if (costOnlyDays > 0) {
    addWarning(warnings, {
      code: "COST_ONLY_DAYS",
      message: `${costOnlyDays} day(s) had cost but no tokens.`,
    });
  }
  if (sessionResult.warning !== undefined) {
    addWarning(warnings, sessionResult.warning);
  }
  if (activeDates.size < 14 || activeWeeks < 4) {
    const days = `${activeDates.size} active day${activeDates.size === 1 ? "" : "s"}`;
    const weeks = `${activeWeeks} week${activeWeeks === 1 ? "" : "s"}`;
    addWarning(warnings, {
      code: "THIN_DATA",
      message: `Not enough activity for a full recap yet: ${days} across ${weeks}.`,
    });
  } else if (persona.id === "your-year") {
    addWarning(warnings, {
      code: "PERSONA_FALLBACK",
      message: "Persona is Your Year because no activity rule matched.",
    });
  }

  return {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    period,
    identity,
    stats: {
      totalTokens,
      cacheReadShare,
      spendUsd,
      spendStatus,
      topSpendModel,
      topAgent,
      activeDays: activeDates.size,
      activeWeeks,
      sessions: sessionResult.sessions,
      sessionsStatus: sessionResult.sessionsStatus,
      currentStreakDays,
      longestStreakDays,
      busiestWeeks,
      topModels,
    },
    activity,
    persona,
    sources: source.sources,
    pricing: {
      mode: "calculate",
      offline: true,
      unpricedModels: [...unpricedModels].sort(),
      estimatedModels: [...estimatedModels].sort(),
    },
    warnings: [...warnings.values()],
  };
}
