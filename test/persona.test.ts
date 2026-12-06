import { describe, expect, it } from "vitest";

import { computePersona } from "../src/persona.js";

function input(
  active: string[],
  agents: Record<string, string[]>,
  models: Record<string, string[]>,
  agentsComplete = true,
) {
  return {
    activeDates: new Set(active),
    agentDates: new Map(Object.entries(agents).map(([key, dates]) => [key, new Set(dates)])),
    agentsComplete,
    modelDates: new Map(Object.entries(models).map(([key, dates]) => [key, new Set(dates)])),
  };
}

const switcherDates = {
  jan: ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08"],
  feb: ["2026-02-02", "2026-02-03", "2026-02-04", "2026-02-05"],
  mar: ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"],
  apr: ["2026-04-06", "2026-04-07", "2026-04-08", "2026-04-09"],
};

const switcherActive = [
  ...switcherDates.jan,
  ...switcherDates.feb,
  ...switcherDates.mar,
  ...switcherDates.apr,
];

describe("persona", () => {
  it("uses Your Year for thin histories", () => {
    const active = ["2026-01-05", "2026-01-06", "2026-01-07"];
    const result = computePersona(
      input(active, { codex: active }, { "model-x": active }),
    );
    expect(result.id).toBe("your-year");
    expect(result.label).toBe("Your Year");
    expect(result.confidence).toBe("low");
    expect(result.facts[0]).toContain("codex");
  });

  it("pluralizes one-day Your Year facts", () => {
    const active = ["2026-01-05"];
    const modelOnly = computePersona(input(active, {}, { "model-x": active }));
    expect(modelOnly.facts[0]).toBe("model-x showed up on 1 active day.");
    const empty = computePersona(input(active, {}, {}));
    expect(empty.facts[0]).toBe("You recorded 1 active day.");
  });

  it("matches The Switcher for two sustained agent leads", () => {
    const result = computePersona(
      input(
        switcherActive,
        {
          claude: [
            switcherDates.jan[3]!,
            switcherDates.feb[3]!,
            switcherDates.mar[1]!,
            switcherDates.mar[2]!,
            switcherDates.mar[3]!,
            switcherDates.apr[1]!,
            switcherDates.apr[2]!,
            switcherDates.apr[3]!,
          ],
          codex: [
            switcherDates.jan[0]!,
            switcherDates.jan[1]!,
            switcherDates.jan[2]!,
            switcherDates.feb[0]!,
            switcherDates.feb[1]!,
            switcherDates.feb[2]!,
            switcherDates.mar[0]!,
            switcherDates.apr[0]!,
          ],
        },
        { "model-x": switcherActive },
      ),
    );
    expect(result.id).toBe("switcher");
    expect(result.confidence).toBe("high");
    expect(result.facts).toHaveLength(2);
    expect(result.facts[0]).toContain("codex");
    expect(result.facts[0]).toContain("January");
    expect(result.facts[1]).toContain("claude");
    expect(result.facts[1]).toContain("March");
  });

  it("does not switch when agent data is incomplete", () => {
    const result = computePersona(
      input(
        switcherActive,
        {
          claude: [
            switcherDates.jan[3]!,
            switcherDates.feb[3]!,
            switcherDates.mar[1]!,
            switcherDates.mar[2]!,
            switcherDates.mar[3]!,
            switcherDates.apr[1]!,
            switcherDates.apr[2]!,
            switcherDates.apr[3]!,
          ],
          codex: [
            switcherDates.jan[0]!,
            switcherDates.jan[1]!,
            switcherDates.jan[2]!,
            switcherDates.feb[0]!,
            switcherDates.feb[1]!,
            switcherDates.feb[2]!,
            switcherDates.mar[0]!,
            switcherDates.apr[0]!,
          ],
        },
        { "model-x": switcherActive },
        false,
      ),
    );
    expect(result.id).not.toBe("switcher");
  });

  it("does not switch when a month leader is tied", () => {
    const result = computePersona(
      input(
        switcherActive,
        {
          claude: [
            switcherDates.jan[2]!,
            switcherDates.jan[3]!,
            switcherDates.feb[3]!,
            switcherDates.mar[1]!,
            switcherDates.mar[2]!,
            switcherDates.mar[3]!,
            switcherDates.apr[1]!,
            switcherDates.apr[2]!,
            switcherDates.apr[3]!,
          ],
          codex: [
            switcherDates.jan[0]!,
            switcherDates.jan[1]!,
            switcherDates.feb[0]!,
            switcherDates.feb[1]!,
            switcherDates.feb[2]!,
            switcherDates.mar[0]!,
            switcherDates.apr[0]!,
          ],
        },
        { "model-x": switcherActive },
      ),
    );
    expect(result.id).not.toBe("switcher");
  });

  it("uses Your Year when the history has fewer than four active weeks", () => {
    const active = [
      "2026-01-05",
      "2026-01-06",
      "2026-01-07",
      "2026-01-08",
      "2026-01-09",
      "2026-01-12",
      "2026-01-13",
      "2026-01-14",
      "2026-01-15",
      "2026-01-16",
      "2026-01-19",
      "2026-01-20",
      "2026-01-21",
      "2026-01-22",
      "2026-01-23",
    ];
    const result = computePersona(
      input(active, { codex: active }, { "model-x": active }),
    );
    expect(result.id).toBe("your-year");
    expect(result.confidence).toBe("low");
  });

  it("does not switch across a missing month", () => {
    const active = [
      "2026-01-05",
      "2026-01-06",
      "2026-01-07",
      "2026-01-08",
      "2026-01-09",
      "2026-01-12",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-04-06",
      "2026-04-07",
      "2026-04-08",
      "2026-04-09",
    ];
    const result = computePersona(
      input(
        active,
        {
          claude: active.slice(6),
          codex: active.slice(0, 6),
        },
        { "model-x": active },
      ),
    );
    expect(result.id).not.toBe("switcher");
  });

  it("matches The Sprinter when three weeks carry half the year", () => {
    const active = [
      "2026-01-05",
      "2026-01-06",
      "2026-01-07",
      "2026-01-08",
      "2026-01-12",
      "2026-01-13",
      "2026-01-14",
      "2026-01-15",
      "2026-01-19",
      "2026-01-20",
      "2026-01-21",
      "2026-01-22",
      "2026-01-26",
      "2026-02-02",
    ];
    const result = computePersona(
      input(active, { codex: active }, { "model-x": active }),
    );
    expect(result.id).toBe("sprinter");
    expect(result.facts[0]).toContain("86%");
    expect(result.facts[1]).toContain("2");
  });

  it("matches The Loyalist when one model dominates active days", () => {
    const active = [
      "2026-01-05",
      "2026-01-12",
      "2026-01-19",
      "2026-01-26",
      "2026-02-02",
      "2026-02-09",
      "2026-02-16",
      "2026-02-23",
      "2026-03-02",
      "2026-03-09",
      "2026-03-16",
      "2026-03-23",
      "2026-03-30",
      "2026-04-06",
    ];
    const result = computePersona(
      input(
        active,
        { codex: active },
        { "model-x": active.slice(0, 11), "model-y": active.slice(11) },
      ),
    );
    expect(result.id).toBe("loyalist");
    expect(result.facts[0]).toContain("11 of 14");
  });

  it("matches The Mixer when several models span months", () => {
    const active = [
      "2026-01-05",
      "2026-01-07",
      "2026-01-12",
      "2026-01-14",
      "2026-01-19",
      "2026-01-21",
      "2026-01-26",
      "2026-01-28",
      "2026-02-02",
      "2026-02-04",
      "2026-02-09",
      "2026-02-11",
      "2026-02-16",
      "2026-02-18",
      "2026-02-23",
      "2026-02-25",
    ];
    const result = computePersona(
      input(
        active,
        { codex: active },
        {
          "model-a": [active[0]!, active[1]!, active[8]!, active[9]!],
          "model-b": [active[2]!, active[3]!, active[10]!, active[11]!],
          "model-c": [active[4]!, active[5]!, active[12]!, active[13]!],
          "model-d": [active[6]!, active[7]!, active[14]!, active[15]!],
        },
      ),
    );
    expect(result.id).toBe("mixer");
    expect(result.facts[0]).toContain("4 models");
    expect(result.facts[1]).toContain("2 months");
  });

  it("matches The Regular for a steady year, including one-off harnesses", () => {
    const active = [
      "2026-01-05",
      "2026-01-07",
      "2026-01-12",
      "2026-01-14",
      "2026-01-19",
      "2026-01-21",
      "2026-01-26",
      "2026-01-28",
      "2026-02-02",
      "2026-02-04",
      "2026-02-09",
      "2026-02-11",
      "2026-02-16",
      "2026-02-18",
      "2026-02-23",
      "2026-02-25",
      "2026-03-02",
      "2026-03-04",
      "2026-03-09",
      "2026-03-11",
      "2026-03-16",
      "2026-03-18",
      "2026-03-23",
      "2026-03-25",
    ];
    const result = computePersona(
      input(
        active,
        {
          alpha: [active[0]!],
          beta: [active[1]!],
          codex: active,
          gamma: [active[2]!],
        },
        {
          "model-a": active.slice(0, 14),
          "model-b": active.slice(14),
        },
      ),
    );
    expect(result.id).toBe("regular");
    expect(result.facts[0]).toContain("12 different weeks");
    expect(result.facts[1]).toContain("100%");
    expect(result.facts[1]).toContain("between your first and last active week");
  });

  it("uses Your Year when no rule fits", () => {
    const active = [
      "2026-01-05",
      "2026-01-07",
      "2026-01-19",
      "2026-01-21",
      "2026-02-02",
      "2026-02-04",
      "2026-02-16",
      "2026-02-18",
      "2026-03-02",
      "2026-03-04",
      "2026-03-16",
      "2026-03-18",
      "2026-04-13",
      "2026-04-15",
      "2026-04-27",
      "2026-04-29",
    ];
    const result = computePersona(
      input(
        active,
        { codex: active },
        { "model-a": active.slice(0, 8), "model-b": active.slice(8) },
      ),
    );
    expect(result.id).toBe("your-year");
    expect(result.confidence).toBe("low");
  });

  it("handles several models on the same day without a false loyalist", () => {
    const active = [
      "2026-01-05",
      "2026-01-12",
      "2026-01-19",
      "2026-01-26",
      "2026-02-02",
      "2026-02-09",
      "2026-02-16",
      "2026-02-23",
      "2026-03-02",
      "2026-03-09",
      "2026-03-16",
      "2026-03-23",
      "2026-03-30",
      "2026-04-06",
    ];
    const result = computePersona(
      input(
        active,
        { codex: active },
        { "model-a": active, "model-b": active },
      ),
    );
    expect(result.id).toBe("regular");
  });
});
