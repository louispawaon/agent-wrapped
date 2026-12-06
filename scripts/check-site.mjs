import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

import { chromium, webkit } from "playwright";

const root = resolve("dist-site");
const mime = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};
const failures = [];
const check = (condition, message) => {
  if (!condition) {
    failures.push(message);
  }
};

const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://127.0.0.1").pathname);
  const relative = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
  const file = resolve(root, `.${relative}`);
  if (file !== root && !file.startsWith(`${root}${sep}`)) {
    response.statusCode = 403;
    response.end("forbidden");
    return;
  }
  try {
    const body = await readFile(file);
    response.setHeader("content-type", mime[extname(file)] ?? "application/octet-stream");
    response.end(body);
  } catch {
    response.statusCode = 404;
    response.end("not found");
  }
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const port = server.address()?.port;
if (port === undefined) {
  throw new Error("Could not start the site check server.");
}
const base = `http://127.0.0.1:${port}/`;

async function built(path) {
  try {
    return await readFile(resolve(root, path), "utf8");
  } catch {
    return "";
  }
}

{
  const home = await built("index.html");
  const privacy = await built("privacy/index.html");
  const terms = await built("terms/index.html");
  const robots = await built("robots.txt");
  const sitemap = await built("sitemap.xml");
  const notFound = await built("404.html");

  check(robots.includes("User-agent: *") && robots.includes("Sitemap: https://wrapped.project1of1.com/sitemap.xml"), "seo: robots.txt is missing the sitemap directive");
  check(!robots.includes("<html"), "seo: robots.txt contains HTML");
  for (const path of ["/", "/privacy/", "/terms/"]) {
    check(sitemap.includes(`<loc>https://wrapped.project1of1.com${path}</loc>`), `seo: sitemap.xml is missing ${path}`);
  }
  check(notFound.includes('name="robots" content="noindex, follow"'), "seo: 404 page is missing noindex");
  check(notFound.includes('href="/"'), "seo: 404 page has no home link");

  check(home.includes("<title>Agent Wrapped — A local year in review for coding agents</title>"), "seo: homepage title is not descriptive");
  check(home.includes('rel="canonical" href="https://wrapped.project1of1.com/"'), "seo: homepage canonical is missing");
  check(home.includes('property="og:image" content="https://wrapped.project1of1.com/og.png"'), "seo: homepage OG image is not absolute");
  check(home.includes('name="twitter:image:alt"'), "seo: homepage Twitter image alt is missing");
  check(home.includes('"@type": "SoftwareApplication"'), "seo: homepage SoftwareApplication schema is missing");
  check(home.includes('"@type": "FAQPage"'), "seo: homepage FAQ schema is missing");
  check(home.includes("Which coding agents does it support?"), "seo: homepage FAQ content is missing");
  check(!home.includes('name="robots" content="noindex'), "seo: homepage is noindex");

  for (const [name, page, url] of [
    ["privacy", privacy, "https://wrapped.project1of1.com/privacy/"],
    ["terms", terms, "https://wrapped.project1of1.com/terms/"],
  ]) {
    check(page.includes(`rel="canonical" href="${url}"`), `seo: ${name} canonical is missing`);
    check(page.includes('"@type": "WebPage"'), `seo: ${name} WebPage schema is missing`);
    check(page.includes('name="robots" content="index, follow, max-image-preview:large"'), `seo: ${name} robots metadata is missing`);
  }
}

async function open(browser, viewport, options = {}) {
  const context = await browser.newContext({ viewport, ...options });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors, requests };
}

async function frameText(page, selector) {
  return page.locator(`${selector} iframe`).evaluate((element) => element.contentDocument?.body.textContent ?? "");
}

async function waitActive(page, index, timeout = 7000) {
  await page.waitForFunction(
    (target) => Number(document.querySelector(".wcard.is-active")?.getAttribute("data-index")) === target,
    index,
    { timeout },
  );
}

function checkNetwork(requests, errors, label) {
  check(errors.length === 0, `${label}: console/page errors: ${errors.join(" | ")}`);
  const external = requests.filter((url) => !url.startsWith(base) && !url.startsWith("data:"));
  check(external.length === 0, `${label}: external requests: ${external.join(", ")}`);
  check(
    requests.every((url) => !url.includes("/api/snapshot")),
    `${label}: unexpected /api/snapshot request`,
  );
}

const chromiumBrowser = await chromium.launch();
try {
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    const { context, page, errors } = await open(chromiumBrowser, { width, height }, { reducedMotion: "reduce" });
    const metrics = await page.evaluate(() => {
      const cards = document.querySelector(".cards");
      const stage = document.querySelector(".stage");
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        cardCount: document.querySelectorAll(".wcard").length,
        cardWidth: cards?.getBoundingClientRect().width ?? 0,
        stageHeight: stage?.getBoundingClientRect().height ?? 0,
        fonts: document.fonts.status,
        coverMeta: document.querySelector(".wcard-cover .wc-cover-copy span")?.textContent?.trim() ?? "",
      };
    });
    check(metrics.scrollWidth === width, `${width}: horizontal overflow (${metrics.scrollWidth}px)`);
    check(metrics.cardCount === 6, `${width}: expected 6 cards, found ${metrics.cardCount}`);
    check(metrics.fonts === "loaded", `${width}: fonts not loaded`);
    check(metrics.coverMeta === "13,921,623,860 tokens · 98 active days", `${width}: wrong cover copy`);
    if (width <= 640) {
      check(metrics.cardWidth <= width - 40, `${width}: card overflows the mobile gutters (${metrics.cardWidth}px)`);
      check(metrics.stageHeight > 0, `${width}: stage has no height`);
    }
    checkNetwork([], errors, `${width}`);
    await context.close();
  }

  {
    const { context, page, errors, requests } = await open(
      chromiumBrowser,
      { width: 1440, height: 900 },
      { permissions: ["clipboard-read", "clipboard-write"] },
    );
    await page.waitForTimeout(1200);
    await page.click(".install-wrap .install-command");
    await page.waitForTimeout(100);
    const copy = await page.evaluate(async () => {
      const button = document.querySelector(".install-wrap .install-command");
      const status = button?.nextElementSibling;
      return {
        clipboard: await navigator.clipboard.readText(),
        label: button?.querySelector(".copy-label")?.textContent?.trim(),
        status: status?.textContent?.trim(),
        statusHeight: status?.getBoundingClientRect().height ?? 0,
      };
    });
    check(copy.clipboard === "npx @project1of1/agent-wrapped", "copy: clipboard content is wrong");
    check(copy.label === "Copied", "copy: label did not change to Copied");
    check(copy.status === "Install command copied." && copy.statusHeight <= 1, "copy: success status should be screen-reader only");

    check((await page.locator("#play").count()) === 0, "demo: play button still exists");
    check((await page.locator(".demo-link").count()) === 0, "demo: demo-link still exists");
    check((await page.locator(".dots button").count()) === 0, "demo: progress dots are still buttons");
    check((await page.locator(".dots .dot").count()) === 6, "demo: expected six progress dots");
    check((await page.locator("body").innerText()).match(/See the demo|Replay the demo|Playing…/u) === null, "demo: removed control copy is still visible");

    const expected = [
      [".wcard-activity", ["18", "744"], "activity"],
      [".wcard-agents", ["opencode", "92%"], "agents"],
      [".wcard-models", ["4 voices", "70"], "models"],
      [".wcard-cost", ["$446.04", "97%"], "cost"],
      [".wcard-recap", ["2026", "A year of recorded work.", "13.92B"], "recap"],
    ];
    for (const [selector, needles, label] of expected) {
      const text = await frameText(page, selector);
      for (const needle of needles) {
        check(text.includes(needle), `${label}: engine iframe is missing ${JSON.stringify(needle)}`);
      }
      check(!text.includes("{{"), `${label}: unresolved template placeholder`);
      check(!/The (Mixer|Regular|Switcher|Loyalist|Sprinter)/u.test(text), `${label}: persona name leaked`);
    }

    for (let index = 0; index < expected.length; index += 1) {
      await waitActive(page, index + 1, index === 0 ? 4000 : 7000);
      await page.waitForTimeout(1600);
      const [selector, needles, label] = expected[index];
      const activeText = await frameText(page, selector);
      for (const needle of needles) {
        check(activeText.includes(needle), `${label}: active card has not settled on ${JSON.stringify(needle)}`);
      }
    }
    await waitActive(page, 0);
    checkNetwork(requests, errors, "chromium behavior");
    await context.close();
  }

  const reducedBrowser = await chromium.launch();
  {
    const { context, page } = await open(reducedBrowser, { width: 390, height: 844 }, { reducedMotion: "reduce" });
    await page.waitForTimeout(300);
    check((await page.locator(".wcard.is-active").getAttribute("data-index")) === "5", "reduced: recap is not the static state");
    await page.waitForTimeout(3000);
    check((await page.locator(".wcard.is-active").getAttribute("data-index")) === "5", "reduced: demo auto-advanced");
    const recap = await frameText(page, ".wcard-recap");
    check(recap.includes("2026") && recap.includes("A year of recorded work."), "reduced: actual recap card is wrong");
    check((await page.locator("#play").count()) === 0, "reduced: play button still exists");
    await context.close();
  }

  {
    const context = await reducedBrowser.newContext({ viewport: { width: 360, height: 800 } });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("blocked")) },
      });
      Document.prototype.execCommand = () => false;
    });
    const page = await context.newPage();
    await page.goto(base, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.click(".install-wrap .install-command");
    await page.waitForTimeout(100);
    const fallback = await page.evaluate(() => {
      const button = document.querySelector(".install-wrap .install-command");
      const status = button?.nextElementSibling;
      const rect = status?.getBoundingClientRect();
      return {
        label: button?.querySelector(".copy-label")?.textContent?.trim(),
        status: status?.textContent?.trim(),
        statusHeight: rect?.height ?? 0,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });
    check(fallback.label === "Select", "fallback: label is not Select");
    check((fallback.status?.length ?? 0) > 0 && fallback.statusHeight > 0, "fallback: visible instruction is missing");
    check(fallback.scrollWidth === fallback.innerWidth, "fallback: horizontal overflow");
    await context.close();
  }
  await reducedBrowser.close();
} finally {
  await chromiumBrowser.close();
}

const webkitBrowser = await webkit.launch();
try {
  const { context, page, errors } = await open(webkitBrowser, { width: 390, height: 844 }, { reducedMotion: "reduce" });
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    fonts: document.fonts.status,
  }));
  check(layout.scrollWidth === layout.innerWidth, "webkit: horizontal overflow");
  check(layout.fonts === "loaded", "webkit: fonts not loaded");
  await page.click(".install-wrap .install-command");
  await page.waitForTimeout(120);
  const copy = await page.evaluate(() => ({
    label: document.querySelector(".install-wrap .copy-label")?.textContent?.trim(),
    status: document.querySelector(".install-wrap .install-command")?.nextElementSibling?.textContent?.trim(),
  }));
  check(copy.label === "Copied" || copy.label === "Select", "webkit: no copy feedback");
  check((copy.status?.length ?? 0) > 0, "webkit: no copy status");
  check(errors.length === 0, `webkit: console/page errors: ${errors.join(" | ")}`);
  await context.close();
} finally {
  await webkitBrowser.close();
}

server.close();
if (failures.length > 0) {
  console.error(`site check failed (${failures.length})`);
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log("site check passed: SEO assets, layout, engine cards, autoplay loop, no controls, reduced recap, copy, fallback, network, WebKit");
}
