import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { CardModel } from "../../src/cards/model.js";
import { renderTemplate } from "../../src/cards/render.js";

function read(path: string): string {
  return readFileSync(new URL(`../../web/templates/${path}`, import.meta.url), "utf8");
}

function model(values: Record<string, string>, identityMeta = ""): CardModel {
  return {
    theme: "mixer",
    personaLabel: "The Mixer",
    personaLine: "You kept a rotating cast of models.",
    byline: "",
    identityMeta,
    values: {
      s1: "92%",
      top_spend_share: "39%",
      cache: "97%",
      ...values,
    },
    flags: {
      spend: "partial",
      sessions: "complete",
      sourcesPartial: false,
      thin: false,
      hasSpend: true,
      hasCache: true,
    },
  };
}

describe("renderTemplate", () => {
  it("escapes interpolated values", () => {
    const html = renderTemplate("<p>{{persona}}</p>", model({ persona: '<script>"x"</script>' }));
    expect(html).toBe("<p>&lt;script&gt;&quot;x&quot;&lt;/script&gt;</p>");
  });

  it("removes the identity separator when identity is absent", () => {
    const template = '<span style="text-align:right">{{name}} · {{handle}}</span>';
    expect(renderTemplate(template, model({ name: "", handle: "" }))).toBe("");
    expect(renderTemplate(template, model({ name: "Ada", handle: "ada" }, "Ada · ada"))).toContain(
      "Ada · ada",
    );
  });

  it("removes empty ranking rows", () => {
    const template =
      '<div class="lrow"><span class="n">{{top_model}}</span><span class="v">1</span></div>' +
      '<div class="lrow"><span class="n">{{model_2}}</span><span class="v"></span></div>' +
      '<div class="arow"><b>{{top_agent}}</b></div>' +
      '<div class="arow"><b>{{agent_2}}</b></div>' +
      '<div class="row"><span class="rowname">{{top_agent}}</span></div>' +
      '<div class="row"><span class="rowname">{{agent_2}}</span></div>' +
      '<div class="srow"><span class="n">{{top_agent}}</span></div>' +
      '<div class="srow"><span class="n">{{agent_2}}</span></div>' +
      '<div class="rrow"><span class="rnm">{{top_agent}}</span></div>' +
      '<div class="rrow"><span class="rnm">{{agent_2}}</span></div>' +
      '<div class="rk"><span class="n">{{top_agent}}</span></div>' +
      '<div class="rk"><span class="n">{{agent_2}}</span></div>';
    const html = renderTemplate(
      template,
      model({ top_model: "one", model_2: "", top_agent: "opencode", agent_2: "" }),
    );
    expect(html.match(/class="lrow"/gu)).toHaveLength(1);
    expect(html.match(/class="arow"/gu)).toHaveLength(1);
    expect(html.match(/class="row"/gu)).toHaveLength(1);
    expect(html.match(/class="srow"/gu)).toHaveLength(1);
    expect(html.match(/class="rrow"/gu)).toHaveLength(1);
    expect(html.match(/class="rk"/gu)).toHaveLength(1);
    expect(html).not.toContain("model_2");
  });

  it("redraws the week strips from the recorded weeks", () => {
    const stamps = Array.from({ length: 52 }, (_, index) =>
      index === 0 ? '<i class=""></i>' : '<i class="off"></i>',
    ).join("");
    const cells = Array.from({ length: 52 }, (_, index) =>
      index === 0 ? '<i class="w "></i>' : '<i class="w off"></i>',
    ).join("");
    const weekly = renderTemplate(
      read("regular/02.html"),
      model({ week_stamps: stamps, week_cells: cells }),
    );
    expect(weekly).toContain('<div class="weekgrid"><i class=""></i><i class="off"></i>');
    const strip = renderTemplate(
      read("regular/03.html"),
      model({ week_stamps: stamps, week_cells: cells }),
    );
    expect(strip).toContain('<div class="cells"><i class="w "></i><i class="w off"></i>');
  });

  it("sets cache and spend bar widths from the data", () => {
    const cache = renderTemplate(read("regular/05.html"), model({ cache_width: "42%" }));
    expect(cache).toContain('class="fill" style="width:42%"');
    const spend = renderTemplate(read("sprinter/05.html"), model({ spend_share: "65" }));
    expect(spend).toContain("width:65%;height:100%");
  });

  it("draws the agent field from the top share", () => {
    const html = renderTemplate(read("mixer/03.html"), model({}));
    expect(html.match(/<i class="" style="animation-delay:/gu)).toHaveLength(92);
    expect(html.match(/<i class="striped"/gu)).toHaveLength(8);
  });

  it("draws the spend pool and cache strip from their shares", () => {
    const html = renderTemplate(read("mixer/05.html"), model({}));
    expect(html.match(/<i class="lead"/gu)).toHaveLength(39);
    expect(html.match(/<i class="off"/gu)).toHaveLength(3);
  });

  it("drops the comma when the opener has no name", () => {
    const anonymous = renderTemplate(read("opener.html"), model({ opener_name: "" }));
    expect(anonymous).toContain("<span>Welcome.</span>");
    expect(anonymous).not.toContain("Welcome,");

    const named = renderTemplate(read("opener.html"), model({ opener_name: "Ada" }));
    expect(named).toContain("Welcome,");
    expect(named).toContain("Ada.");
  });

  it("leaves no byline when the identity is absent", () => {
    const html = renderTemplate(read("mixer/01.html"), model({ byline: "" }));
    expect(html).not.toContain("for ");
  });

  it("leaves no separator on the 07 recap", () => {
    const html = renderTemplate(
      read("mixer/07.html"),
      model({ name: "", handle: "", identity_meta: "" }),
    );
    expect(html).not.toContain('<span style="text-align:right"> · </span>');
  });

  it("uses one identity string without a dangling separator", () => {
    const nameOnly = renderTemplate(read("mixer/07.html"), model({ identity_meta: "Ada" }));
    expect(nameOnly).toContain('>Ada</span>');
    expect(nameOnly).not.toContain("Ada ·");

    const both = renderTemplate(read("mixer/07.html"), model({ identity_meta: "Ada · ada" }));
    expect(both).toContain('>Ada · ada</span>');
  });

  it("shows the selected name once on every cover", () => {
    for (const theme of [
      "switcher",
      "regular",
      "mixer",
      "loyalist",
      "sprinter",
      "your-year",
    ]) {
      const html = renderTemplate(
        read(`${theme}/01.html`),
        model({ identity_name: "Ada", identity_meta: "Ada", byline: "for Ada" }),
      );
      expect(html.match(/Ada/gu), theme).toHaveLength(1);
    }
  });
});
