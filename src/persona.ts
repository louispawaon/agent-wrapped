import {
  calendarWeeksBetween,
  monthKey,
  monthKeysBetween,
  monthLabel,
  weekStart,
} from "./activity.js";
import type { Persona } from "./snapshot.js";

type DateMap = ReadonlyMap<string, ReadonlySet<string>>;

export interface PersonaInput {
  activeDates: ReadonlySet<string>;
  agentDates: DateMap;
  modelDates: DateMap;
  agentsComplete: boolean;
}

const MIN_ACTIVE_DAYS = 14;
const MIN_ACTIVE_WEEKS = 4;
const SWITCH_MONTH_ACTIVE_DAYS = 4;
const SWITCH_LEADER_SHARE = 0.6;
const SPRINTER_MIN_WEEKS = 5;
const SPRINTER_TOP_SHARE = 0.5;
const LOYALIST_SHARE = 0.75;
const MIXER_MIN_MODELS = 3;
const MIXER_MIN_DATES = 4;
const MIXER_DATE_SHARE = 0.15;
const REGULAR_MIN_WEEKS = 8;
const REGULAR_COVERAGE = 0.65;

function topByDates(map: DateMap): { key: string; count: number } | null {
  let best: { key: string; count: number } | null = null;
  for (const [key, dates] of map) {
    if (best === null || dates.size > best.count || (dates.size === best.count && key < best.key)) {
      best = { count: dates.size, key };
    }
  }
  return best !== null && best.count > 0 ? best : null;
}

function uniqueTopByDates(map: DateMap): { key: string; count: number } | null {
  const top = topByDates(map);
  if (top === null) {
    return null;
  }
  let ties = 0;
  for (const dates of map.values()) {
    if (dates.size === top.count) {
      ties += 1;
    }
  }
  return ties === 1 ? top : null;
}

function weeks(activeDates: ReadonlySet<string>): string[] {
  return [...new Set([...activeDates].map(weekStart))].sort();
}

function monthLeader(
  month: string,
  activeDates: ReadonlySet<string>,
  agentDates: DateMap,
): string | null {
  const dates = [...activeDates].filter((date) => monthKey(date) === month);
  if (dates.length < SWITCH_MONTH_ACTIVE_DAYS) {
    return null;
  }

  let leader: string | null = null;
  let leaderCount = 0;
  let tied = false;
  for (const [agent, agentDatesForAgent] of agentDates) {
    const count = dates.filter((date) => agentDatesForAgent.has(date)).length;
    if (count > leaderCount) {
      leader = agent;
      leaderCount = count;
      tied = false;
    } else if (count === leaderCount && count > 0) {
      tied = true;
    }
  }

  if (leader === null || tied || leaderCount / dates.length < SWITCH_LEADER_SHARE) {
    return null;
  }
  return leader;
}

function switcher(input: PersonaInput, activeDates: ReadonlySet<string>): Persona | null {
  if (!input.agentsComplete) {
    return null;
  }
  const sorted = [...activeDates].sort();
  const first = sorted[0];
  const last = sorted.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }

  const months = monthKeysBetween(monthKey(first), monthKey(last));
  if (months.length < 4) {
    return null;
  }
  const leaders = months.map((month) => monthLeader(month, activeDates, input.agentDates));

  for (let index = 0; index <= leaders.length - 4; index += 1) {
    const firstLeader = leaders[index];
    const secondLeader = leaders[index + 1];
    const thirdLeader = leaders[index + 2];
    const fourthLeader = leaders[index + 3];
    if (
      firstLeader !== null &&
      firstLeader === secondLeader &&
      thirdLeader !== null &&
      thirdLeader === fourthLeader &&
      firstLeader !== thirdLeader
    ) {
      return {
        id: "switcher",
        label: "The Switcher",
        line: "You changed horses mid-year.",
        facts: [
          `${firstLeader} led ${monthLabel(months[index] ?? "")} and ${monthLabel(months[index + 1] ?? "")}.`,
          `${thirdLeader} led ${monthLabel(months[index + 2] ?? "")} and ${monthLabel(months[index + 3] ?? "")}.`,
        ],
        confidence: "high",
      };
    }
  }
  return null;
}

function sprinter(input: PersonaInput, activeDates: ReadonlySet<string>): Persona | null {
  const activeDays = activeDates.size;
  const weekCounts = new Map<string, number>();
  for (const date of activeDates) {
    const week = weekStart(date);
    weekCounts.set(week, (weekCounts.get(week) ?? 0) + 1);
  }
  if (weekCounts.size < SPRINTER_MIN_WEEKS) {
    return null;
  }

  const busiest = [...weekCounts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 3);
  const topDays = busiest.reduce((sum, [, count]) => sum + count, 0);
  const outsideDays = activeDays - topDays;
  if (topDays / activeDays < SPRINTER_TOP_SHARE || outsideDays < 2) {
    return null;
  }

  return {
    id: "sprinter",
    label: "The Sprinter",
    line: "You did your year in bursts.",
    facts: [
      `${Math.round((topDays / activeDays) * 100)}% of your active days fell in your three busiest weeks.`,
      `${outsideDays} active days fell outside them.`,
    ],
    confidence: "high",
  };
}

function loyalist(input: PersonaInput, activeDates: ReadonlySet<string>): Persona | null {
  const top = uniqueTopByDates(input.modelDates);
  if (top === null || top.count / activeDates.size < LOYALIST_SHARE) {
    return null;
  }
  return {
    id: "loyalist",
    label: "The Loyalist",
    line: "You found your model and stayed.",
    facts: [`${top.key} appeared on ${top.count} of ${activeDates.size} active days.`],
    confidence: "high",
  };
}

function mixer(input: PersonaInput, activeDates: ReadonlySet<string>): Persona | null {
  const qualifying = [...input.modelDates.entries()].filter(([, dates]) => {
    const months = new Set([...dates].map(monthKey));
    return (
      dates.size >= MIXER_MIN_DATES &&
      dates.size / activeDates.size >= MIXER_DATE_SHARE &&
      months.size >= 2
    );
  });
  if (qualifying.length < MIXER_MIN_MODELS) {
    return null;
  }
  const months = new Set<string>();
  for (const [, dates] of qualifying) {
    for (const date of dates) {
      months.add(monthKey(date));
    }
  }
  return {
    id: "mixer",
    label: "The Mixer",
    line: "You kept a rotating cast of models.",
    facts: [
      `${qualifying.length} models each appeared on at least ${MIXER_MIN_DATES} days.`,
      `They spanned ${months.size} months.`,
    ],
    confidence: "high",
  };
}

function regular(input: PersonaInput, activeDates: ReadonlySet<string>): Persona | null {
  const activeWeeks = weeks(activeDates);
  if (activeWeeks.length < REGULAR_MIN_WEEKS) {
    return null;
  }
  const first = activeWeeks[0];
  const last = activeWeeks.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  const calendarWeeks = calendarWeeksBetween(first, last);
  const coverage = activeWeeks.length / calendarWeeks;
  if (coverage < REGULAR_COVERAGE) {
    return null;
  }
  return {
    id: "regular",
    label: "The Regular",
    line: "You showed up, week after week.",
    facts: [
      `You showed up in ${activeWeeks.length} different weeks.`,
      `That covered ${Math.round(coverage * 100)}% of the weeks between your first and last active week.`,
    ],
    confidence: "high",
  };
}

function plural(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

function yourYear(input: PersonaInput, activeDates: ReadonlySet<string>): Persona {
  const topAgent = topByDates(input.agentDates);
  const topModel = topByDates(input.modelDates);
  const fact =
    topAgent !== null
      ? `${topAgent.key} was your go-to across ${plural(topAgent.count, "recorded day")}.`
      : topModel !== null
        ? `${topModel.key} showed up on ${plural(topModel.count, "active day")}.`
        : `You recorded ${plural(activeDates.size, "active day")}.`;

  return {
    id: "your-year",
    label: "Your Year",
    line: "Your year, in the data we have.",
    facts: [fact],
    confidence: "low",
  };
}

export function computePersona(input: PersonaInput): Persona {
  const activeWeeks = weeks(input.activeDates);
  if (input.activeDates.size < MIN_ACTIVE_DAYS || activeWeeks.length < MIN_ACTIVE_WEEKS) {
    return yourYear(input, input.activeDates);
  }

  return (
    switcher(input, input.activeDates) ??
    sprinter(input, input.activeDates) ??
    loyalist(input, input.activeDates) ??
    mixer(input, input.activeDates) ??
    regular(input, input.activeDates) ??
    yourYear(input, input.activeDates)
  );
}
