import { buildCardModel } from "@core/cards/model.js";
import { renderTemplate } from "@core/cards/render.js";
import type { Snapshot } from "@core/snapshot.js";

import opener from "../templates/opener.html?raw";
import loyalist01 from "../templates/loyalist/01.html?raw";
import loyalist02 from "../templates/loyalist/02.html?raw";
import loyalist03 from "../templates/loyalist/03.html?raw";
import loyalist04 from "../templates/loyalist/04.html?raw";
import loyalist05 from "../templates/loyalist/05.html?raw";
import loyalist06 from "../templates/loyalist/06.html?raw";
import loyalist07 from "../templates/loyalist/07.html?raw";
import mixer01 from "../templates/mixer/01.html?raw";
import mixer02 from "../templates/mixer/02.html?raw";
import mixer03 from "../templates/mixer/03.html?raw";
import mixer04 from "../templates/mixer/04.html?raw";
import mixer05 from "../templates/mixer/05.html?raw";
import mixer06 from "../templates/mixer/06.html?raw";
import mixer07 from "../templates/mixer/07.html?raw";
import regular01 from "../templates/regular/01.html?raw";
import regular02 from "../templates/regular/02.html?raw";
import regular03 from "../templates/regular/03.html?raw";
import regular04 from "../templates/regular/04.html?raw";
import regular05 from "../templates/regular/05.html?raw";
import regular06 from "../templates/regular/06.html?raw";
import regular07 from "../templates/regular/07.html?raw";
import sprinter01 from "../templates/sprinter/01.html?raw";
import sprinter02 from "../templates/sprinter/02.html?raw";
import sprinter03 from "../templates/sprinter/03.html?raw";
import sprinter04 from "../templates/sprinter/04.html?raw";
import sprinter05 from "../templates/sprinter/05.html?raw";
import sprinter06 from "../templates/sprinter/06.html?raw";
import sprinter07 from "../templates/sprinter/07.html?raw";
import switcher01 from "../templates/switcher/01.html?raw";
import switcher02 from "../templates/switcher/02.html?raw";
import switcher03 from "../templates/switcher/03.html?raw";
import switcher04 from "../templates/switcher/04.html?raw";
import switcher05 from "../templates/switcher/05.html?raw";
import switcher06 from "../templates/switcher/06.html?raw";
import switcher07 from "../templates/switcher/07.html?raw";
import youryear01 from "../templates/your-year/01.html?raw";
import youryear02 from "../templates/your-year/02.html?raw";
import youryear03 from "../templates/your-year/03.html?raw";
import youryear04 from "../templates/your-year/04.html?raw";
import youryear05 from "../templates/your-year/05.html?raw";
import youryear06 from "../templates/your-year/06.html?raw";
import youryear07 from "../templates/your-year/07.html?raw";

export interface Screen {
  id: string;
  label: string;
  html: string;
}

const LABELS = [
  "Welcome",
  "01 Cover",
  "02 Activity",
  "03 Top agents",
  "04 Top models",
  "05 Cost and cache",
  "06 Reveal",
  "07 Your card",
];

const SETS: Record<string, string[]> = {
  switcher: [switcher01, switcher02, switcher03, switcher04, switcher05, switcher06, switcher07],
  regular: [regular01, regular02, regular03, regular04, regular05, regular06, regular07],
  mixer: [mixer01, mixer02, mixer03, mixer04, mixer05, mixer06, mixer07],
  loyalist: [loyalist01, loyalist02, loyalist03, loyalist04, loyalist05, loyalist06, loyalist07],
  sprinter: [sprinter01, sprinter02, sprinter03, sprinter04, sprinter05, sprinter06, sprinter07],
  "your-year": [
    youryear01,
    youryear02,
    youryear03,
    youryear04,
    youryear05,
    youryear06,
    youryear07,
  ],
};

export function buildScreens(snapshot: Snapshot): Screen[] {
  const model = buildCardModel(snapshot);
  const set = SETS[model.theme] ?? SETS["your-year"];
  const cards = set ?? [];

  return [opener, ...cards].map((template, index) => ({
    id: index === 0 ? "opener" : `card-${String(index).padStart(2, "0")}`,
    label: LABELS[index] ?? `Card ${index}`,
    html: renderTemplate(template, model),
  }));
}

export const THEME_COLORS: Record<string, string> = {
  switcher: "#CD291B",
  regular: "#073C31",
  mixer: "#2113AD",
  loyalist: "#F891D4",
  sprinter: "#FFE400",
  "your-year": "#F4EBDD",
};
