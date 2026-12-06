import { buildCardModel, type CardModel } from "@core/cards/model.js";
import { renderTemplate } from "@core/cards/render.js";
import type { Snapshot } from "@core/snapshot.js";

import loyalist05 from "../../web/templates/loyalist/05.html?raw";
import mixer04 from "../../web/templates/mixer/04.html?raw";
import regular02 from "../../web/templates/regular/02.html?raw";
import sprinter07 from "../../web/templates/sprinter/07.html?raw";
import switcher03 from "../../web/templates/switcher/03.html?raw";

export type EngineTheme = "regular" | "switcher" | "mixer" | "loyalist" | "sprinter";

export interface EngineCard {
  id: "activity" | "agents" | "models" | "cost" | "recap";
  label: string;
  theme: EngineTheme;
  motionIndex: number;
  html: string;
}

export function buildEngineDeck(snapshot: Snapshot): EngineCard[] {
  const model = buildCardModel(snapshot);
  const recap: CardModel = {
    ...model,
    values: {
      ...model.values,
      persona: "2026",
      fact_1: "A year of recorded work.",
      fact_2: "",
    },
  };

  return [
    {
      id: "activity",
      label: "Activity card",
      theme: "regular",
      motionIndex: 2,
      html: renderTemplate(regular02, model),
    },
    {
      id: "agents",
      label: "Agents card",
      theme: "switcher",
      motionIndex: 3,
      html: renderTemplate(switcher03, model),
    },
    {
      id: "models",
      label: "Models card",
      theme: "mixer",
      motionIndex: 4,
      html: renderTemplate(mixer04, model),
    },
    {
      id: "cost",
      label: "Cost and cache card",
      theme: "loyalist",
      motionIndex: 5,
      html: renderTemplate(loyalist05, model),
    },
    {
      id: "recap",
      label: "2026 recap card",
      theme: "sprinter",
      motionIndex: 7,
      html: renderTemplate(sprinter07, recap),
    },
  ];
}
