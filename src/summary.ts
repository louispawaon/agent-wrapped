import { formatInteger, formatTokens, formatUsd } from "./format.js";
import type { Snapshot } from "./snapshot.js";

export { formatTokens, formatUsd } from "./format.js";

function spendText(snapshot: Snapshot): string {
  const { spendUsd, spendStatus } = snapshot.stats;
  return spendUsd === null ? "unavailable" : `${formatUsd(spendUsd)} (${spendStatus})`;
}

function topModelText(snapshot: Snapshot): string {
  const top = snapshot.stats.topSpendModel;
  return top === null ? "—" : `${top.model} · ${Math.round(top.share * 100)}% of priced spend`;
}

function plural(value: number, singular: string): string {
  return `${formatInteger(value)} ${singular}${value === 1 ? "" : "s"}`;
}

function dataNote(snapshot: Snapshot): string | null {
  const { activeDays, activeWeeks } = snapshot.stats;
  if (activeDays < 14 || activeWeeks < 4) {
    return `Not enough activity for a full recap yet: ${plural(
      activeDays,
      "active day",
    )} across ${plural(activeWeeks, "week")}. Showing Your Year.`;
  }
  return null;
}

function cacheShareText(snapshot: Snapshot): string {
  const share = snapshot.stats.cacheReadShare;
  return share === null ? "—" : `${Math.round(share * 100)}% of recorded input`;
}

function topAgentText(snapshot: Snapshot): string {
  const top = snapshot.stats.topAgent;
  if (top === null) {
    return "—";
  }
  return top.tokenShare === null
    ? top.agent
    : `${top.agent} · ${Math.round(top.tokenShare * 100)}% of tokens`;
}

function sessionsText(snapshot: Snapshot): string {
  const { sessions, sessionsStatus } = snapshot.stats;
  if (sessions !== null) {
    return `${formatInteger(sessions)} (${sessionsStatus})`;
  }
  return sessionsStatus === "partial" ? "not proven (partial)" : "unavailable";
}

function agentsText(snapshot: Snapshot): string {
  if (snapshot.sources.length === 0) {
    return "—";
  }
  return snapshot.sources
    .slice(0, 5)
    .map((source) => source.agent)
    .join(", ");
}

export function printSummary(
  snapshot: Snapshot,
  outputPath: string,
  log: (message: string) => void = console.log,
): void {
  const { period, stats, persona } = snapshot;
  log("");
  log(`Agent Wrapped · ${period.start} → ${period.end} · ${period.timezone}`);
  log("");
  log(`  Tokens        ${formatTokens(stats.totalTokens)}`);
  log(`  Cache share   ${cacheShareText(snapshot)}`);
  log(`  Spend         ${spendText(snapshot)}`);
  log(`  Top model     ${topModelText(snapshot)}`);
  log(`  Top agent     ${topAgentText(snapshot)}`);
  log(`  Active days   ${formatInteger(stats.activeDays)}`);
  log(`  Sessions      ${sessionsText(snapshot)}`);
  log(
    `  Streak        ${plural(stats.currentStreakDays, "day")} · longest ${formatInteger(
      stats.longestStreakDays,
    )}`,
  );
  log(`  Agents        ${agentsText(snapshot)}`);
  const note = dataNote(snapshot);
  if (note !== null) {
    log(`  Data note     ${note}`);
  }
  log(`  Persona       ${persona.label}`);
  log(`                ${persona.line}`);
  for (const fact of persona.facts) {
    log(`                - ${fact}`);
  }
  log("");
  log("  ccusage telemetry: disabled for this run");
  log(`  Written to ${outputPath}`);
  log(`  Open cards    npx @project1of1/agent-wrapped view --out ${outputPath}`);

  const warnings = snapshot.warnings.filter((warning) => warning.code !== "THIN_DATA");
  if (warnings.length > 0) {
    log("");
    log(`  Warnings (${warnings.length}):`);
    for (const warning of warnings) {
      log(`  - ${warning.code}: ${warning.message}`);
    }
  }
  log("");
}
