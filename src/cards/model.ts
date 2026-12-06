import { weekStart } from "../activity.js";
import { formatInteger, formatTokens, formatUsd } from "../format.js";
import type { Snapshot } from "../snapshot.js";

export interface CardModel {
  theme: Snapshot["persona"]["id"];
  personaLabel: string;
  personaLine: string;
  byline: string;
  identityMeta: string;
  values: Record<string, string>;
  flags: {
    spend: Snapshot["stats"]["spendStatus"];
    sessions: Snapshot["stats"]["sessionsStatus"];
    sourcesPartial: boolean;
    thin: boolean;
    hasSpend: boolean;
    hasCache: boolean;
  };
}

function leadingInteger(value: string | undefined): number | null {
  const match = /^\s*(\d+)/u.exec(value ?? "");
  return match?.[1] === undefined ? null : Number.parseInt(match[1], 10);
}

function spanDays(start: string, end: string): number {
  const first = Date.parse(`${start}T00:00:00Z`);
  const last = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(first) || Number.isNaN(last) || last < first) {
    return 0;
  }
  return Math.round((last - first) / 86_400_000) + 1;
}

function shortDate(dateKey: string): string {
  const date = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date)) {
    return dateKey;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function shortMonth(dateKey: string): string {
  const date = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date)) {
    return dateKey.slice(0, 3);
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function addDays(dateKey: string, days: number): string {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function dateRange(start: string, end: string): string {
  if (start.length === 0 || end.length === 0) {
    return "—";
  }
  return `${shortDate(start)}–${shortDate(end)}`;
}

export function buildCardModel(snapshot: Snapshot): CardModel {
  const { identity, persona, period, stats, sources, warnings } = snapshot;
  const name = identity.name ?? "";
  const handle = identity.handle ?? "";
  const displayName = name.length > 0 ? name : handle;
  const byline = displayName.length > 0 ? `for ${displayName}` : "";

  const agents = [...sources].sort(
    (left, right) =>
      right.totalTokens - left.totalTokens || left.agent.localeCompare(right.agent),
  );
  const recordedTokens = agents.reduce((sum, source) => sum + source.totalTokens, 0);
  const shareBase = recordedTokens > 0 ? recordedTokens : stats.totalTokens;
  const share = (value: number): string =>
    shareBase > 0 ? `${Math.round((value / shareBase) * 100)}%` : "—";

  const models = stats.topModels.slice(0, 5);
  const modelNames = models.map((entry) => entry.model);
  const modelDays = models.map((entry) => formatInteger(entry.activeDays));
  const modelCount =
    persona.id === "mixer"
      ? (leadingInteger(persona.facts[0]) ?? models.length)
      : models.length;
  const showFifthModel = modelCount >= 5;

  const agentNames = agents.map((entry) => entry.agent);
  const agentShares = agents.map((entry) => share(entry.totalTokens));
  const agentTokens = agents.map((entry) => formatTokens(entry.totalTokens));
  const modelShares = models.map((entry) =>
    stats.activeDays > 0
      ? `${Math.round((entry.activeDays / stats.activeDays) * 100)}%`
      : "—",
  );

  const active = snapshot.activity.filter((entry) => entry.totalTokens > 0);
  const activityStart = active[0]?.date ?? period.start;
  const activityEnd = active.at(-1)?.date ?? period.end;
  const activeWeekSet = new Set(active.map((entry) => weekStart(entry.date)));
  const firstWeek = weekStart(period.start);
  const lastWeek = weekStart(period.end);
  const weekCount = Math.min(
    53,
    Math.max(
      1,
      Math.round(
        (Date.parse(`${lastWeek}T00:00:00Z`) - Date.parse(`${firstWeek}T00:00:00Z`)) /
          (7 * 86_400_000),
      ) + 1,
    ),
  );
  const weekStarts = Array.from({ length: weekCount }, (_, index) =>
    addDays(firstWeek, index * 7),
  );
  const weekStamps = weekStarts
    .map((week) => (activeWeekSet.has(week) ? '<i class=""></i>' : '<i class="off"></i>'))
    .join("");
  const weekCells = weekStarts
    .map((week) => (activeWeekSet.has(week) ? '<i class="w "></i>' : '<i class="w off"></i>'))
    .join("");

  const calendarEnd = weekStart(period.end);
  const calendarStart = addDays(calendarEnd, -17 * 7);
  const activeByDate = new Map(active.map((entry) => [entry.date, entry.totalTokens]));
  // shortcut: the snapshot has no per-day model leader, so the four Mixer
  // shapes are a stable date mosaic; upgrade when activity carries a leader.
  const shapes = ["half", "half", "other", "half", "stripes", "half", "bolt", "half", "curve"];
  const shapeFor = (date: string): string => {
    let hash = 2166136261;
    for (let index = 0; index < date.length; index++) {
      hash ^= date.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return shapes[(hash >>> 0) % shapes.length] ?? "half";
  };
  const calendar = Array.from({ length: 18 * 7 }, (_, index) => {
    const date = addDays(calendarStart, index);
    if (date < period.start || date > period.end) {
      return '<i class="day out"><b></b></i>';
    }
    return (activeByDate.get(date) ?? 0) > 0
      ? `<i class="day ${shapeFor(date)}"><b></b></i>`
      : '<i class="day gap"><b></b></i>';
  }).join("");

  const value = (index: number): string => modelNames[index] ?? "";
  const day = (index: number): string => modelDays[index] ?? "";
  const agentName = (index: number): string => agentNames[index] ?? "";
  const agentShare = (index: number): string => agentShares[index] ?? "";
  const agentToken = (index: number): string => agentTokens[index] ?? "";
  const modelShare = (index: number): string => modelShares[index] ?? "";

  const weeks = stats.busiestWeeks.slice(0, 3);
  const peaks = weeks.map((entry) => ({
    label: dateRange(entry.start, entry.end),
    days: entry.activeDays,
    share: stats.activeDays > 0 ? Math.round((entry.activeDays / stats.activeDays) * 100) : 0,
  }));
  const peakDays = peaks.reduce((sum, entry) => sum + entry.days, 0);
  const peakShare = stats.activeDays > 0 ? Math.round((peakDays / stats.activeDays) * 100) : 0;
  const peak = (index: number): string =>
    peaks[index] === undefined ? "—" : formatInteger(peaks[index].days);
  const peakLabel = (index: number): string => peaks[index]?.label ?? "—";
  const peakShareAt = (index: number): string =>
    peaks[index] === undefined ? "—" : `${peaks[index].share}%`;

  const topShare = agentShares[0] ?? "—";
  const topModelShare = modelShares[0] ?? "—";
  const costPlain =
    stats.spendUsd === null ? "—" : formatUsd(stats.spendUsd).replace(/^\$/u, "");
  const topSpendPlain =
    stats.topSpendModel === null
      ? "—"
      : formatUsd(stats.topSpendModel.spendUsd).replace(/^\$/u, "");
  const cachePercent =
    stats.cacheReadShare === null ? null : Math.round(stats.cacheReadShare * 100);
  const freshPercent = cachePercent === null ? "—" : formatInteger(100 - cachePercent);
  const agentSummary = `${formatInteger(agents.length)} agent${agents.length === 1 ? "" : "s"} recorded.`;
  const agentNote =
    agents.length === 0
      ? "No agents recorded."
      : agents.length <= 2
        ? `Only ${agentSummary}`
        : agentSummary;
  const modelNote =
    models.length === 0
      ? "No models recorded."
      : `${formatInteger(models.length)} model${models.length === 1 ? "" : "s"} recorded.`;
  const costBreakdown =
    snapshot.pricing.unpricedModels.length > 0
      ? `${formatInteger(snapshot.pricing.unpricedModels.length)} unpriced`
      : "list prices";

  const sessionNoun = stats.sessions === 1 ? "session" : "sessions";
  const sessionsNote =
    stats.sessionsStatus === "complete"
      ? `${formatInteger(stats.sessions ?? 0)} recorded ${sessionNoun}`
      : stats.sessionsStatus === "partial"
        ? stats.sessions === null
          ? "sessions partial"
          : `at least ${formatInteger(stats.sessions)} recorded ${sessionNoun}`
        : "sessions unavailable";
  const sessionsSub =
    stats.sessionsStatus === "complete"
      ? `${formatInteger(stats.sessions ?? 0)} ${sessionNoun}`
      : sessionsNote;

  const pricingStatus =
    stats.spendStatus === "complete"
      ? "Estimated API cost"
      : stats.spendStatus === "partial"
        ? "Estimated API cost · lower bound"
        : "Pricing unavailable";
  const pricingQualifier =
    stats.spendStatus === "complete"
      ? "At list prices"
      : stats.spendStatus === "partial"
        ? "Lower bound"
        : "Unavailable";
  const cost = stats.spendUsd === null ? "—" : formatUsd(stats.spendUsd);
  const costSize = cost.length > 10 ? "21px" : "34px";
  const costSizeHero = cost.length > 10 ? "32px" : "56px";
  const costSizeBoard = costPlain.length > 9 ? "22px" : "26px";
  const costSizeStat = cost.length > 10 ? "14px" : "20px";
  const cacheWidth = cachePercent === null ? "0%" : `${cachePercent}%`;

  const values: Record<string, string> = {
    name: displayName,
    handle: "",
    opener_name: displayName,
    opener_size:
      displayName.length > 24 ? "30px" : displayName.length > 16 ? "36px" : "42px",
    identity_meta: displayName,
    byline,
    tokens: formatTokens(stats.totalTokens),
    tokens_exact: formatInteger(stats.totalTokens),
    period_start: period.start,
    period_end: period.end,
    yr: period.start.slice(0, 4),
    days: formatInteger(stats.activeDays),
    weeks: formatInteger(stats.activeWeeks),
    weeks_unit: stats.activeWeeks === 1 ? "active week" : "active weeks",
    week_noun: stats.activeWeeks === 1 ? "week" : "weeks",
    days_unit: stats.activeDays === 1 ? "active day" : "active days",
    day_noun: stats.activeDays === 1 ? "day" : "days",
    session_noun: sessionNoun,
    longest: formatInteger(stats.longestStreakDays),
    current: formatInteger(stats.currentStreakDays),
    sessions: stats.sessions === null ? "—" : formatInteger(stats.sessions),
    sessions_sub: sessionsSub,
    sessions_note: sessionsNote,
    cost,
    cost_size: costSize,
    cost_size_hero: costSizeHero,
    cost_size_board: costSizeBoard,
    cost_size_stat: costSizeStat,
    pricing_status: pricingStatus,
    pricing_qualifier: pricingQualifier,
    top_spend: stats.topSpendModel?.model ?? "—",
    top_spend_share:
      stats.topSpendModel === null ? "—" : `${Math.round(stats.topSpendModel.share * 100)}%`,
    top_spend_cost:
      stats.topSpendModel === null ? "—" : formatUsd(stats.topSpendModel.spendUsd),
    cache:
      stats.cacheReadShare === null ? "—" : `${Math.round(stats.cacheReadShare * 100)}%`,
    cache_width: cacheWidth,
    confidence: persona.confidence === "high" ? "High confidence" : "Low confidence",
    persona: persona.label,
    persona_label: persona.label,
    persona_line: persona.line,
    line: persona.line,
    identity_name: displayName.length > 0 ? displayName : "You",
    handle_secondary: "",
    fact_1: persona.facts[0] ?? "",
    fact_2: persona.facts[1] ?? "",
    mc: formatInteger(modelCount),
    model_count: formatInteger(modelCount),
    agent_count: formatInteger(agents.length),
    ac: formatInteger(agents.length),
    agent_note: agentNote,
    model_note: modelNote,
    top_agent: agents[0]?.agent ?? "—",
    agent_1: agentName(0),
    agent_2: agentName(1),
    agent_3: agentName(2),
    agent_4: agentName(3),
    agent_5: agentName(4),
    top_agent_share: topShare,
    agent_1_share: agentShare(0),
    agent_2_share: agentShare(1),
    agent_3_share: agentShare(2),
    agent_4_share: agentShare(3),
    agent_5_share: agentShare(4),
    top_share: topShare,
    a1_share: agentShare(0),
    a2_share: agentShare(1),
    a3_share: agentShare(2),
    a4_share: agentShare(3),
    a5_share: agentShare(4),
    a1: agentName(0),
    a2: agentName(1),
    a3: agentName(2),
    a4: agentName(3),
    a5: agentName(4),
    s1: agentShare(0),
    s2: agentShare(1),
    s3: agentShare(2),
    s4: agentShare(3),
    s5: agentShare(4),
    a1s: agentShare(0),
    a2s: agentShare(1),
    a3s: agentShare(2),
    a4s: agentShare(3),
    a5s: agentShare(4),
    a1t: agentToken(0),
    a2t: agentToken(1),
    a3t: agentToken(2),
    a4t: agentToken(3),
    a5t: agentToken(4),
    top_tokens: agents[0] === undefined ? "—" : formatTokens(agents[0].totalTokens),
    a2_tokens: agents[1] === undefined ? "" : formatTokens(agents[1].totalTokens),
    ad1: agents[0] === undefined ? "0" : formatInteger(agents[0].activeDays),
    ad2: agents[1] === undefined ? "0" : formatInteger(agents[1].activeDays),
    total_tokens: formatTokens(recordedTokens > 0 ? recordedTokens : stats.totalTokens),
    top_model: value(0),
    model_size: value(0).length > 24 ? "20px" : "24px",
    model_1: value(0),
    model_2: value(1),
    model_3: value(2),
    model_4: value(3),
    model_5: value(4),
    model_5_display: showFifthModel ? value(4) : "",
    d5_display: showFifthModel ? day(4) : "",
    voices_top: showFifthModel ? "400px" : "380px",
    m1: value(0),
    m2: value(1),
    m3: value(2),
    m4: value(3),
    m5: value(4),
    m1s: modelShare(0),
    m2s: modelShare(1),
    m3s: modelShare(2),
    m4s: modelShare(3),
    m5s: modelShare(4),
    top_days: day(0),
    top_model_days: day(0),
    m2_days: day(1),
    m3_days: day(2),
    m4_days: day(3),
    m5_days: day(4),
    model_1_days: day(0),
    model_2_days: day(1),
    model_3_days: day(2),
    model_4_days: day(3),
    model_5_days: day(4),
    d1: day(0),
    d2: day(1),
    d3: day(2),
    d4: day(3),
    d5: day(4),
    share: topModelShare,
    activity_window: `${shortMonth(activityStart)}–${shortMonth(activityEnd)}`,
    monthly_bands: `${shortMonth(period.start)}–${shortMonth(period.end)}`,
    cost_plain: costPlain,
    cost_breakdown: costBreakdown,
    cost_note: `${pricingStatus} · ${sessionsNote}`,
    pricing_note: `${pricingStatus} · ${sessionsNote}`,
    fresh: freshPercent,
    cache_note: "% of recorded input",
    spend: topSpendPlain,
    spend_share:
      stats.topSpendModel === null ? "—" : String(Math.round(stats.topSpendModel.share * 100)),
    spend_model: stats.topSpendModel?.model ?? "—",
    spend_status: pricingStatus,
    top_spend_model: stats.topSpendModel?.model ?? "—",
    streak: formatInteger(stats.longestStreakDays),
    current_streak: formatInteger(stats.currentStreakDays),
    sess: stats.sessions === null ? "—" : formatInteger(stats.sessions),
    pct: `${peakShare}%`,
    inside: formatInteger(peakDays),
    outside: formatInteger(Math.max(0, stats.activeDays - peakDays)),
    p1: peak(0),
    p2: peak(1),
    p3: peak(2),
    h1: peakLabel(0),
    h2: peakLabel(1),
    h3: peakLabel(2),
    h1d: peak(0),
    h2d: peak(1),
    h3d: peak(2),
    h1s: peakShareAt(0),
    h2s: peakShareAt(1),
    h3s: peakShareAt(2),
    week_stamps: weekStamps,
    week_cells: weekCells,
    week_total: String(weekCount),
    calendar,
    activity_start: activityStart,
    activity_end: activityEnd,
    span_days: formatInteger(spanDays(period.start, period.end)),
    share_url: "",
  };

  const warningCodes = new Set(warnings.map((warning) => warning.code));
  return {
    theme: persona.id,
    personaLabel: persona.label,
    personaLine: persona.line,
    byline,
    identityMeta: values.identity_meta ?? "",
    values,
    flags: {
      spend: stats.spendStatus,
      sessions: stats.sessionsStatus,
      sourcesPartial: warningCodes.has("SOURCES_PARTIAL"),
      thin: warningCodes.has("THIN_DATA"),
      hasSpend: stats.spendUsd !== null,
      hasCache: stats.cacheReadShare !== null,
    },
  };
}
