export interface PublicSnapshot {
  period: {
    start: string;
    end: string;
    timezone: string;
  };
  stats: {
    totalTokens: number;
    cacheReadShare: number | null;
    spendUsd: number | null;
    spendStatus: "complete" | "partial" | "unavailable";
    sessions: number | null;
    activeDays: number;
    activeWeeks: number;
    currentStreakDays: number;
    longestStreakDays: number;
    topSpendModel: {
      model: string;
      spendUsd: number;
      share: number | null;
    } | null;
  };
  sources: Array<{
    agent: string;
    totalTokens: number;
    spendUsd: number | null;
  }>;
  pricing: {
    unpricedModels: string[];
  };
  activity: Array<{
    date: string;
    totalTokens: number;
  }>;
}

export interface PublicDemoData {
  tokens: string;
  tokensExact: string;
  coverMeta: string;
  activeDays: string;
  activeWeeks: string;
  sessions: string;
  longest: string;
  current: string;
  activeOfSpan: string;
  period: string;
  timezone: string;
  spend: string;
  spendLabel: string;
  cache: string;
  unpriced: string;
  agentCount: string;
  topAgentName: string;
  topAgentShare: string;
  topAgentTokens: string;
  topAgentSpend: string;
  secondAgentName: string;
  secondAgentShare: string;
  secondAgentTokens: string;
  secondAgentSpend: string;
  agentMeta: string;
  topSpendModelName: string;
  topSpendModelShare: string;
  topSpendModelSpend: string;
  modelNote: string;
  totalSpend: string;
  costNote: string;
  cacheFoot: string;
  summary: string;
}

function integer(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function compactTokens(value: number, decimals: number): string {
  if (value >= 1_000_000_000_000) {
    return `${(value / 1_000_000_000_000).toFixed(decimals)}T`;
  }
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(decimals)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(decimals)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(decimals)}K`;
  }
  return integer(value);
}

function usd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function percent(value: number | null): string {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function shortDate(value: string): string {
  const date = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(date)) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function spanDays(start: string, end: string): number {
  const first = Date.parse(`${start}T00:00:00Z`);
  const last = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(first) || Number.isNaN(last) || last < first) {
    return 0;
  }
  return Math.round((last - first) / 86_400_000) + 1;
}

export function buildDemoData(snapshot: PublicSnapshot): PublicDemoData {
  const stats = snapshot.stats;
  const sources = [...snapshot.sources].sort(
    (left, right) =>
      right.totalTokens - left.totalTokens || left.agent.localeCompare(right.agent),
  );
  const topAgent = sources[0];
  const secondAgent = sources[1];
  const shareBase = sources.reduce((sum, source) => sum + source.totalTokens, 0);
  const topAgentShare =
    topAgent === undefined || shareBase === 0 ? "—" : percent(topAgent.totalTokens / shareBase);
  const secondAgentShare =
    secondAgent === undefined || shareBase === 0 ? "—" : percent(secondAgent.totalTokens / shareBase);
  const unpriced = snapshot.pricing.unpricedModels.length;
  const model = stats.topSpendModel;
  const spend = stats.spendUsd === null ? "—" : usd(stats.spendUsd);
  const cache = stats.cacheReadShare === null ? "—" : percent(stats.cacheReadShare);
  const tokens = compactTokens(stats.totalTokens, 2);
  const tokensExact = integer(stats.totalTokens);
  const activeDays = integer(stats.activeDays);
  const sessions = stats.sessions === null ? "—" : integer(stats.sessions);
  const period = `${shortDate(snapshot.period.start)} → ${shortDate(snapshot.period.end)}`;
  const modelNoun = unpriced === 1 ? "model" : "models";
  const modelNote =
    unpriced === 0
      ? "All models priced"
      : `${integer(unpriced)} ${modelNoun} unpriced · spend is a lower bound`;
  const costNote =
    unpriced === 0 ? "All models priced" : `${integer(unpriced)} unpriced ${modelNoun} · lower bound`;

  return {
    tokens,
    tokensExact,
    coverMeta: `${tokensExact} tokens · ${activeDays} active days`,
    activeDays,
    activeWeeks: integer(stats.activeWeeks),
    sessions,
    longest: integer(stats.longestStreakDays),
    current: integer(stats.currentStreakDays),
    activeOfSpan: `${activeDays} of ${integer(spanDays(snapshot.period.start, snapshot.period.end))} days`,
    period,
    timezone: snapshot.period.timezone,
    spend,
    spendLabel:
      stats.spendStatus === "partial"
        ? "API-equivalent · partial"
        : stats.spendStatus === "complete"
          ? "API-equivalent"
          : "API-equivalent · unavailable",
    cache,
    unpriced: integer(unpriced),
    agentCount: `${integer(sources.length)} agent${sources.length === 1 ? "" : "s"}`,
    topAgentName: topAgent?.agent ?? "—",
    topAgentShare,
    topAgentTokens: topAgent === undefined ? "—" : compactTokens(topAgent.totalTokens, 2),
    topAgentSpend:
      topAgent === undefined || topAgent.spendUsd === null ? "—" : usd(topAgent.spendUsd),
    secondAgentName: secondAgent?.agent ?? "",
    secondAgentShare,
    secondAgentTokens: secondAgent === undefined ? "" : compactTokens(secondAgent.totalTokens, 2),
    secondAgentSpend:
      secondAgent === undefined || secondAgent.spendUsd === null ? "" : usd(secondAgent.spendUsd),
    agentMeta: topAgent === undefined ? "No agent recorded" : `${topAgent.agent} · ${compactTokens(topAgent.totalTokens, 2)} tokens`,
    topSpendModelName: model?.model ?? "—",
    topSpendModelShare: model === null ? "—" : percent(model.share),
    topSpendModelSpend: model === null ? "—" : usd(model.spendUsd),
    modelNote,
    totalSpend: stats.spendUsd === null ? "Spend unavailable" : `${usd(stats.spendUsd)} total`,
    costNote,
    cacheFoot: `${cache} cache`,
    summary: `${spend} spend · ${cache} cache`,
  };
}

export function buildHeatmap(activity: PublicSnapshot["activity"]): string[] {
  if (activity.length === 0) {
    return [];
  }
  const cells: string[] = [];
  const first = Date.parse(`${activity[0]?.date ?? ""}T00:00:00Z`);
  const day = Number.isNaN(first) ? 0 : new Date(first).getUTCDay();
  const pad = (day + 6) % 7;
  for (let index = 0; index < pad; index += 1) {
    cells.push("pad");
  }
  const values = activity
    .map((entry) => entry.totalTokens)
    .filter((value) => value > 0)
    .sort((left, right) => left - right);
  const quantile = (fraction: number): number =>
    values[Math.min(values.length - 1, Math.floor(values.length * fraction))] ?? 0;
  const low = quantile(0.25);
  const middle = quantile(0.5);
  const high = quantile(0.75);
  for (const entry of activity) {
    if (entry.totalTokens <= 0) {
      cells.push("l0");
    } else if (entry.totalTokens >= high) {
      cells.push("l4");
    } else if (entry.totalTokens >= middle) {
      cells.push("l3");
    } else if (entry.totalTokens >= low) {
      cells.push("l2");
    } else {
      cells.push("l1");
    }
  }
  return cells;
}

function setText(root: ParentNode, selector: string, text: string): void {
  const element = root.querySelector(selector);
  if (element !== null) {
    element.textContent = text;
  }
}

function setFigure(root: ParentNode, selector: string, text: string): void {
  const element = root.querySelector<HTMLElement>(selector);
  if (element !== null) {
    element.textContent = text;
    element.dataset.countValue = text;
  }
}

function setAll(root: ParentNode, selector: string, values: string[]): void {
  root.querySelectorAll(selector).forEach((element, index) => {
    const value = values[index];
    if (value !== undefined) {
      element.textContent = value;
    }
  });
}

function setFoot(root: ParentNode, cardSelector: string, index: number, text: string): void {
  const foot = root.querySelector(`${cardSelector} .wc-foot`);
  const spans = foot?.querySelectorAll("span");
  const target = spans?.[index];
  if (target !== undefined && target !== null) {
    target.textContent = text;
  }
}

export function applyDemoData(
  root: Document,
  snapshot: PublicSnapshot,
  data: PublicDemoData,
): void {
  const cover = root.querySelector(".wcard-cover");
  const activity = root.querySelector(".wcard-activity");
  const agents = root.querySelector(".wcard-agents");
  const models = root.querySelector(".wcard-models");
  const cost = root.querySelector(".wcard-cost");
  const recap = root.querySelector(".wcard-recap");

  if (cover !== null) {
    setText(cover, ".wc-cover-copy span", data.coverMeta);
    setFigure(cover, ".wc-cover-stat b", data.tokens);
    setFoot(cover, ".wcard-cover", 0, data.period);
    setFoot(cover, ".wcard-cover", 1, data.timezone);
  }

  if (activity !== null) {
    setFigure(activity, ".wc-big .count-figure", data.activeDays);
    setAll(activity, ".wc-stats b", [
      data.activeWeeks,
      data.sessions,
      data.longest,
      data.current,
    ]);
    setFoot(activity, ".wcard-activity", 0, data.activeOfSpan);
    setFoot(activity, ".wcard-activity", 1, data.period);
    const heatmap = activity.querySelector(".heatmap");
    if (heatmap !== null) {
      heatmap.innerHTML = buildHeatmap(snapshot.activity)
        .map((level) => `<span class="hm-cell ${level}"></span>`)
        .join("");
    }
  }

  if (agents !== null) {
    setFigure(agents, ".wc-big .count-figure", data.topAgentShare);
    setText(agents, ".wc-big span", data.agentMeta);
    const rows = agents.querySelectorAll<HTMLElement>(".wc-row");
    const firstRow = rows[0];
    if (firstRow !== undefined) {
      const spans = firstRow.querySelectorAll("span");
      const share = firstRow.querySelector("b");
      if (spans[0] !== undefined) spans[0].textContent = data.secondAgentName;
      if (share !== null) share.textContent = data.secondAgentShare;
      if (spans[1] !== undefined) spans[1].textContent = `${data.secondAgentTokens} tokens`;
      firstRow.hidden = data.secondAgentName.length === 0;
    }
    const spendRow = rows[1];
    if (spendRow !== undefined) {
      const spend = spendRow.querySelector("b");
      const spans = spendRow.querySelectorAll("span");
      if (spend !== null) spend.textContent = data.topAgentSpend;
      if (spans[1] !== undefined) {
        spans[1].textContent =
          data.secondAgentSpend.length === 0
            ? `${data.topAgentName} spend`
            : `${data.topAgentName} · ${data.secondAgentSpend} ${data.secondAgentName}`;
      }
    }
    setFoot(agents, ".wcard-agents", 1, data.agentCount);
  }

  if (models !== null) {
    setFigure(models, ".wc-big .count-figure", data.topSpendModelShare);
    setText(models, ".wc-model b", data.topSpendModelName);
    setText(models, ".wc-model span", data.topSpendModelSpend);
    setText(models, ".wc-note", data.modelNote);
    setFoot(models, ".wcard-models", 1, data.totalSpend);
  }

  if (cost !== null) {
    setFigure(cost, ".wc-big .count-figure", data.spend);
    setText(cost, ".wc-big span", data.spendLabel);
    setText(cost, ".wc-cache b", data.cache);
    setText(cost, ".wc-note", data.costNote);
    setFoot(cost, ".wcard-cost", 1, data.cacheFoot);
  }

  if (recap !== null) {
    setFigure(recap, ".wc-big .count-figure", data.tokens);
    setAll(recap, ".wc-stats b", [data.activeDays, data.sessions, data.longest]);
    setText(recap, ".wc-summary", data.summary);
    setFoot(recap, ".wcard-recap", 1, data.timezone);
  }
}
