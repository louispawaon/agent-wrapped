import type { CardModel } from "./model.js";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (character) => ESCAPES[character] ?? character);
}

function percent(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.max(0, Math.min(100, parsed));
}

function tiles(
  count: number,
  total: number,
  onClass: string,
  offClass: string,
  delay: number,
): string {
  return Array.from({ length: total }, (_, index) => {
    const tone = index < count ? onClass : offClass;
    return `<i class="${tone}" style="animation-delay:${index * delay}ms"></i>`;
  }).join("");
}

function removeEmptyRows(html: string): string {
  return html
    .replace(/<div class="lrow">[\s\S]*?<\/div>/gu, (row) => {
      const name = /<span class="n">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ?? "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="arow">[\s\S]*?<\/div>/gu, (row) => {
      const name = /<b>([\s\S]*?)<\/b>/u.exec(row)?.[1]?.trim() ?? "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="lcell">[\s\S]*?<\/div>/gu, (cell) => {
      const name = /<span>([\s\S]*?)<\/span>/u.exec(cell)?.[1]?.trim() ?? "";
      return name.length > 0 ? cell : "";
    })
    .replace(/<div class="srow">[\s\S]*?<\/div>/gu, (row) => {
      const name = /<span class="n">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ?? "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="rrow">[\s\S]*?<\/div>/gu, (row) => {
      const name = /<span class="rnm">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ?? "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="rk">[\s\S]*?<\/div>/gu, (row) => {
      const name = /<span class="n">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ?? "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="row">[\s\S]*?<\/div>/gu, (row) => {
      const name =
        /<span class="rowname">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ??
        /<span class="nm">([\s\S]*?)<\/span>/u.exec(row)?.[1]?.trim() ??
        "";
      return name.length > 0 ? row : "";
    })
    .replace(/<div class="fact"><em>02<\/em><span>\s*<\/span><\/div>/gu, "");
}

export function renderTemplate(template: string, model: CardModel): string {
  let html = template;

  if (model.values.opener_name === "") {
    html = html.replace(
      /<span>Welcome,<\/span><span[^>]*>\{\{opener_name\}\}\.<\/span>/u,
      "<span>Welcome.</span>",
    );
  }

  html = html.replace(/\{\{([a-z0-9_]+)\}\}/gu, (_match, key: string) =>
    escapeHtml(model.values[key] ?? ""),
  );

  html = html.replace(
    /<span style="text-align:right">\s*·\s*<\/span>/gu,
    model.identityMeta.length > 0 ? "$&" : "",
  );

  const agentShare = percent(model.values.s1);
  html = html.replace(
    /(<div class="field">)[\s\S]*?(<\/div>)/u,
    `$1${tiles(agentShare, 100, "", "striped", 5)}$2`,
  );

  const spendShare = percent(model.values.top_spend_share);
  html = html.replace(
    /(<div class="pool">)[\s\S]*?(<\/div>)/u,
    `$1${tiles(spendShare, 100, "lead", "", 5)}$2`,
  );

  const cacheShare = percent(model.values.cache);
  html = html.replace(
    /(<div class="cache">)[\s\S]*?(<\/div>)/u,
    `$1${tiles(cacheShare, 100, "", "off", 4)}$2`,
  );

  html = html.replace(
    /(<div class="vstamps">)[\s\S]*?(<\/div>)/u,
    `$1${model.values.week_stamps ?? ""}$2`,
  );
  html = html.replace(
    /(<div class="weekgrid">)[\s\S]*?(<\/div>)/u,
    `$1${model.values.week_stamps ?? ""}$2`,
  );
  html = html.replace(
    /(<div class="cal">)[\s\S]*?(<\/div>)/u,
    `$1${model.values.calendar ?? ""}$2`,
  );
  html = html.replace(
    /(<div class="cells">)[\s\S]*?(<\/div>)/u,
    `$1${model.values.week_cells ?? ""}$2`,
  );

  html = html.replace(
    /<div class="fill"><\/div>/gu,
    `<div class="fill" style="width:${percent(model.values.cache_width)}%"></div>`,
  );
  html = html.replace(
    /<div style="width:50%;height:100%;background:var\(--color-ink\)"><\/div>/gu,
    `<div style="width:${percent(model.values.spend_share)}%;height:100%;background:var(--color-ink)"></div>`,
  );

  return removeEmptyRows(html);
}
