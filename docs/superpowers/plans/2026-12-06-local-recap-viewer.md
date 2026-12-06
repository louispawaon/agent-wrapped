# Local Recap Viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `agent-wrapped view` serves a local viewer that renders the snapshot's 2026 recap as the universal opener plus seven animated cards, and exports the recap card as a 1080×1920 PNG.

**Architecture:** A pure `buildCardModel` turns the validated snapshot into display strings, rankings and visibility flags. Card HTML is captured from the Doop Wireframe into `web/templates`, bound with escaped placeholders, and rendered in isolated iframes by a Vite/React viewer. The CLI serves `dist/web` and the snapshot from a loopback-only `node:http` server. `html-to-image` captures the final 07 card.

**Tech Stack:** TypeScript, Node 20, Vite, React 19, `html-to-image`, zod, Vitest.

**Spec:** `docs/oneup/persona-card-system.md`, `docs/oneup/persona-story-cards-brief.md`, and the 2026-12-06 stack/animation decisions in this session.

## Global Constraints

- Cards are 360×640, 9:16, card-only. No rail, step index, previous/next, download or copy inside the card.
- Signature top; one `26`; no eyebrows or subtitles where the card contract forbids them.
- One-shot motion only. The opener's Drift loop is the single ambient exception; reduced motion freezes every loop and shows final states.
- `{{placeholders}}` are replaced with HTML-escaped values. Identity is `name`, falling back to `handle`, falling back to absent.
- Local-only: no upload, no runtime request outside `127.0.0.1`, self-hosted fonts.
- No GSAP. CSS keyframes for one-shot motion; WAAPI for the pick overlay.
- Export is 1080×1920 (3× the 360×640 card). The square recap is out of scope for this slice.

## Review Focus

- **Identity absent:** no `for ` byline and no ` · ` separator should remain on 01/07.
- **Partial pricing:** cost is labelled as a lower bound; no confident total, no blank 05.
- **Fewer ranks:** 2 agents or 4 models should not leave blank rows.
- **Long model names:** 8.5px ranking rows truncate with ellipsis; nothing overflows the card.
- **Unsupported persona:** a clear message, not a Mixer deck with the wrong data.
- **Export fidelity:** Safari must produce a non-blank 1080×1920 PNG, or the viewer offers a readable fallback.

---

### Task 1: Add per-agent active days to the snapshot

**Files:**
- Modify: `src/snapshot.ts`
- Modify: `src/compute.ts`
- Test: `test/compute.test.ts`
- Docs: `README.md`

**Interfaces:**
- Produces: `Snapshot["sources"][number]["activeDays"]: number` (defaults to 0 on older snapshots).

- [ ] **Step 1: Write the failing test** — extend a compute fixture with two agents on overlapping and distinct dates; assert each source's `activeDays` counts distinct dates.
- [ ] **Step 2: Run it and confirm it fails.** `npx vitest run test/compute.test.ts`
- [ ] **Step 3: Implement.** Add `activeDays: NonNegativeInteger.default(0)` to `SourceSchema`. Pass `agentDates` into `sourceSummary` and emit `activeDays: agentDates.get(agent)?.size ?? 0`.
- [ ] **Step 4: Run the test and the suite.** `npm test`
- [ ] **Step 5: Document** the field in the README snapshot shape.

### Task 2: Extract formatting and build the card model

**Files:**
- Create: `src/format.ts`
- Create: `src/cards/model.ts`
- Modify: `src/summary.ts` (import/re-export the formatters)
- Test: `test/cards/model.test.ts`

**Interfaces:**
- Produces: `buildCardModel(snapshot: Snapshot): CardModel`.
- `CardModel` is a flat map of display strings plus `theme`, `persona`, and flags: `identityMeta`, `byline`, `tokens`, `tokensExact`, `periodStart`, `periodEnd`, `year`, `agent1..2`, `agentShare1..2`, `agentTokens1..2`, `agentDays1..2`, `agentCount`, `model1..5`, `modelDays1..4`, `modelCount`, `days`, `weeks`, `longest`, `current`, `sessions`, `sessionsNote`, `cost`, `topSpend`, `topSpendShare`, `topSpendCost`, `cache`, `pricingStatus`, `confidence`, `personaLine`, `fact1`, `fact2`, `activityStart`, `activityEnd`, `spanDays`, `shareUrl`.

- [ ] **Step 1: Write failing tests** for: token/USD formatting, agent ranking and shares, model ranking, `modelCount` from the Mixer fact, identity fallbacks, partial pricing, partial sessions, and first/last active dates.
- [ ] **Step 2: Run them and confirm failure.**
- [ ] **Step 3: Implement** `src/format.ts` (move `formatTokens`, `formatUsd`, `formatInteger`) and `src/cards/model.ts`. Use the sum of `sources[].totalTokens` as the recorded-token denominator; keep `stats.totalTokens` for the headline.
- [ ] **Step 4: Run `npm test`.**

### Task 3: Capture the Mixer templates and write the binder

**Files:**
- Create: `web/templates/opener.html`
- Create: `web/templates/mixer/01.html` … `07.html`
- Create: `src/cards/render.ts`
- Test: `test/cards/render.test.ts`

**Interfaces:**
- Produces: `renderTemplate(template: string, model: CardModel): string`.
- Templates are full HTML documents stored as raw strings. The binder replaces `{{key}}`, removes empty `.lrow`/`.arow` rows, replaces the m03 tile field with a data-driven 100-tile field, and replaces the m05 pool with the top-spend share.

- [ ] **Step 1:** Save the expanded Doop frames (opener + Mixer 01–07) with `paper-mono`, `katagami-sans`, `katagami-serif`, `valley-sans` pointing at `/fonts/...`.
- [ ] **Step 2: Write failing tests** for escaping, unknown placeholders, empty identity cleanup, empty model row removal, and the m03/m05 generated instruments.
- [ ] **Step 3: Implement** `renderTemplate`. Inject the Mixer tokens (`--color-ground:#2113AD`, `--color-ink:#D9FF23`) and the font families. Remove the ` · ` identity span when both identity fields are absent. Replace `for {{name}}` with `{{byline}}`.
- [ ] **Step 4: Run `npm test`.**

### Task 4: Build the viewer

**Files:**
- Create: `web/index.html`
- Create: `web/vite.config.ts`
- Create: `web/tsconfig.json`
- Create: `web/src/main.tsx`
- Create: `web/src/App.tsx`
- Create: `web/src/deck.ts`
- Create: `web/src/export.ts`
- Create: `web/src/styles.css`
- Modify: `package.json`, `tsconfig.json`

**Interfaces:**
- `deck.ts` exports `buildScreens(snapshot): Screen[]` with `{ id, label, html }`, opener first, then 01–07.
- `export.ts` exports `exportCard(iframe: HTMLIFrameElement, filename: string): Promise<void>`.

- [ ] **Step 1:** Add Vite/React dev dependencies and scripts (`build:web`, `dev:web`). Set `declaration: true` in the root tsconfig so the web can import `dist/cards/model.js` with types.
- [ ] **Step 2:** Build the deck: CSS scroll-snap, one active iframe, arrow/PageUp/PageDown/Home/End navigation, reduced-motion-aware scrolling, `pointer-events: none` on the card iframe.
- [ ] **Step 3:** Build the opener pick overlay: on first transition from the opener to 01, animate a persona-color overlay with WAAPI (520ms), then remove it.
- [ ] **Step 4:** Build export: wait for `iframe.contentDocument.fonts.ready`, await `getAnimations().finished`, call `toPng(doc.body, { pixelRatio: 3 })`, download. Show the button only on 07.
- [ ] **Step 5:** Verify the build. `npm run build`

### Task 5: Add `agent-wrapped view` and `--view`

**Files:**
- Create: `src/view.ts`
- Modify: `src/cli.ts`
- Test: `test/view.test.ts`
- Docs: `README.md`

**Interfaces:**
- `startViewServer({ snapshot, webRoot, port }): Promise<{ url: string; close: () => Promise<void> }>`.
- `runView(argv, now): Promise<number>` reads/validates `--out` (default `./wrapped-2026.json`), starts the server, opens the browser unless `--no-open`.

- [ ] **Step 1: Write a failing server test** with a temp web root and a snapshot: `GET /api/snapshot` returns JSON, `GET /` returns HTML, traversal is refused.
- [ ] **Step 2: Implement** the loopback server and static handler. Bind `127.0.0.1`, random port by default.
- [ ] **Step 3: Wire** `view` as the first positional command and `--view` as a post-report flag. Print the URL. Keep the current no-flag behavior.
- [ ] **Step 4: Run `npm test`.**

### Task 6: Build, document, and run the real recap

**Files:**
- Modify: `README.md`, `package.json`

- [ ] **Step 1:** `npm run build` — CLI, web typecheck, Vite build, executable bit.
- [ ] **Step 2:** Run `node dist/cli.js view --out ./wrapped-2026.json`.
- [ ] **Step 3:** Open the URL, confirm the opener and the seven Mixer cards render the real values: 13.90B tokens, 98 active days, 18 weeks, 27-day longest streak, 744 sessions, $445.83 lower bound, 97% cache, 2 agents, 4 models in rotation.
- [ ] **Step 4:** Export the 07 card; confirm the PNG is 1080×1920 and not blank.
- [ ] **Step 5:** Record the evidence in this plan and update the README.

### Out of scope for this slice

- The Switcher, Regular, Loyalist, Sprinter and Your Year template sets. The viewer shows a clear unsupported-persona message until each set is captured and mapped.
- The square 1080×1080 recap, share links, publishing and the hosted viewer.

## Completion evidence — 2026-12-06

- `npm test` — 10 files, 83 tests passed.
- `npm run build` — CLI, web typecheck and Vite build passed. Viewer bundle 314 KB (86 KB gzip).
- Real snapshot on this machine — 13.92B tokens, 98 active days, 18 weeks, 27-day longest streak, 744 sessions, $446.01 estimated cost (partial), 97% cache reuse, 2 agents (opencode 96 days, codex 62), 4 models in rotation, top model deepseek-v4.1-flash (70 days).
- Viewer — `node dist/cli.js view --out ./wrapped-2026.json` served 127.0.0.1 and rendered the opener plus all seven Mixer cards. No console or page errors in Chromium or WebKit.
- Identity — with no name/handle the opener reads “Welcome.” and no byline or separator remains. With `{ name: "Ada", handle: "ada" }` the opener reads “Welcome, Ada.”, 01 reads “for Ada”, and 07 reads “Ada · ada”.
- Export — Save card produced a 1080×1920 PNG in Chromium and WebKit. WebKit exposed two `foreignObject` losses (border-radius on the seam marker and the half-disc), now replaced with inline SVG.
- Fit — 390×844 mobile viewport has no horizontal overflow; reduced motion renders final states and skips the pick flood.
- Known gaps — the other persona sets are not ported; the viewer names the unsupported persona instead of rendering the wrong data. The square recap is not designed. The 02 model calendar is the Wireframe’s captured pattern, not regenerated from per-day model attribution. The 07 share URL is intentionally empty for local exports.

## GSAP motion rework — 2026-12-06

The first viewer pass used the Wireframe's CSS entrances: a 0.55s fade-up and a 0.3s tile reveal, then static. That was not the brief. The motion layer is now GSAP:

- A timeline per card: surface settle + ambient drift, through-line draw, instrument marks/tiles/calendar/rows in sequence, count-up headlines, facts/stats, signature and `26`.
- Mixed staggered instruments: 100-tile fields, 126-day calendars, 100-segment cache strips, shapes, agent/model rows, facts.
- The deck is a controlled transition, not native scroll: outgoing card scales/blurs out, incoming card scales in and runs its timeline.
- The opener→01 pick is a persona-color wash over the scale transition, with the field drift running underneath.
- Export calls `prepareExport`, which seeks the timeline to its final frame, pauses the ambient drift and resets the surface before capture.
- Reduced motion skips the pick wash and renders the final frame; verified with `reducedMotion: 'reduce'`.
- Verified in Chromium and WebKit: no console errors; Save card still produces 1080×1920; checker drift measured at ~11px over 3s; opener glows animate.
- At the user's request, the Mixer vertical spine and registration ring were removed from all seven cards, including their unused CSS. The checker grid surface is now the Mixer through-line.

## Persona expansion — 2026-12-06

The remaining four Wireframe sets were captured from Doop and productionized:

- `web/templates/switcher/`, `regular/`, `loyalist/`, `sprinter/`, and `your-year/` now carry local fonts and a `data-wrapped-theme` block.
- `web/src/deck.ts` selects a set from `persona.id`; Your Year reuses the Regular ledger on warm paper.
- `web/src/motion.ts` adds a persona timeline for each set: surface settle, seam/rail/field, instrument marks, rows, facts, signature and `26`. Switcher 06 draws its river strands; Regular 06 stamps its weekgrid; Loyalist 06 wipes the tally field; Sprinter 06 flips its heats.
- `demo/` is a local-only, gitignored set of synthetic worst-case snapshots for all six personas, generated by `scripts/make-demo-snapshots.mjs`.
- `src/cards/model.ts` now exposes aliases for all template placeholders, peak heat values, generated week strips, pricing qualifiers, and singular nouns.
- `src/cards/render.ts` redraws week stamps/strips and cache/spend bars from data, and removes empty rows for the new row grammars.

Verification:

- `npm test` — 10 files, 91 tests passed.
- `npm run build` — CLI, web typecheck and Vite build passed.
- All six 07 exports produced 1080×1920 PNGs in Chromium with no console or page errors. The Mixer worst-case fixture (five models, a $1,234,567.89 cost, a 42-character identity) now keeps one identity line, the fifth model row, and the full cost.
- Reduced motion rendered the final Switcher reveal and Your Year recap.
- 390×844 and 320×640 viewports had no horizontal overflow; 320 scales the fixed 360 artboard to ~0.76, so the small labels fall below their 360px size. A sub-360 responsive layout is still out of scope.

Known gaps: the square 1080×1080 recap, share URLs, and the intentionally sparse one-row layouts in Your Year.

## Refinement pass — Switcher, Loyalist, Sprinter, opener — 2026-12-06

- **Switcher:** the halftone surface drifts 6px over 9s with no scale, and a brighter contour-flow layer travels along the river bands. Type floors rose again (labels 7.5/8.5, row names 12–12.5, stats 20, hero tokens 60, year 84). Long costs use 21px and a 1.4fr cost column; the 07 qualifier moved to 550px.
- **Loyalist:** the seam is now a gauge. A separate `.seamFill` rises from the bottom while the model name stays static, so the text is never stretched or revealed top-to-bottom. The 07 `PINK / BURGUNDY…` subtitle was removed and the footer moved to 596px.
- **Sprinter:** handle-only identities now use the handle in the athlete name (secondary handle suppressed). The board flips with perspective: cells rotate from −90deg, `.pan` bars flip from −70deg, the rail builds from the center and scans continuously, and the dot field drifts. Type and bottom stat positions were raised to use the lower whitespace.
- **Opener:** glow travel is 3.4× with a 1.3× opacity pulse over 8.5–14s, and the background breathes to 1.06. The name size steps 30/36/42px by length, the block has a right inset, and long handles wrap at hyphens instead of clipping.

Verified for this pass: 91 tests, build passes, all seven 07 exports still 1080×1920, Chromium and WebKit show no console errors, reduced motion renders final states, and the opener/Switcher motion probes confirm the pattern, contour, and glow transforms are changing.

## Soundtrack — 2026-12-06

- `scripts/theme.mjs` synthesises an original 64-bar, 115 BPM tech-house bed in A# minor: kick, rolling filtered bass with rests and accents, a sparse pluck hook fed into a short 16th-note delay, offbeat chord stabs, a formant voice, hats/shaker, clap, tom fills, snare rolls, risers and impacts. Everything is oscillators and seeded noise; there are no samples or third-party tracks.
- The arrangement is sixteen four-bar blocks: filtered intro, first drop, build, second drop, half-time breakdown, final drop, and a two-bar loop tail. The last 3 s of tails fold back into the top.
- After the first version read as mellow, the main pad was replaced by offbeat chord stabs, the pluck became a sparse hook fed into a dotted delay, the bass gained filter movement and gaps, and the drums gained fills, rides and snare rolls.
- `scripts/make-theme.mjs` encodes it to `web/public/music/agent-wrapped-2026.mp3` (2:13.6, 160 kbps, 2.55 MB). `npm run theme` regenerates it; `ffmpeg` is only needed for regeneration.
- The viewer starts audio on the first pointer/touch/key gesture, loops it across all cards, pauses on tab hide, and exposes a fixed **Music on/off** button outside the cards.
- `src/view.ts` serves `.mp3` as `audio/mpeg`; the view test covers the MIME.
- Verification: `npm test` — 13 files, 98 tests; `npm run build`; both the dev server and `node dist/cli.js view` played, muted/unmuted, and paused/resumed on visibility change with no console errors. The master is −14.9 LUFS integrated, −1.4 dBFS true peak, with no silence over 1.5 s.
- Known gap: MP3 looping can carry a few milliseconds of encoder padding; the slideshow normally ends before the 2:13 mark.

## Save + Share — 2026-12-06

- The final card now offers two actions: **Save card** and **Share card**.
- `export.ts` renders the iframe to a PNG Blob via `toBlob`; Save downloads it, and Share sends the file through `navigator.share` when available, then falls back to the clipboard, then to a download.
- The buttons report `Saved`, `Shared`, `Copied` or `Downloaded`; both disable while rendering, and the labels reset when leaving the card.
- The music toggle moved to the top-right so the two actions fit at the bottom center on desktop and 390×844.
- Verified: Save produced a 1080×1920 PNG; a native-share stub received `agent-wrapped-2026.png` / `image/png`; the download fallback fired; no console errors; 98 tests and the build pass.

## CLI and card revalidation — 2026-12-06

**Status: Fixes required.** OpenCode self-review of the uncommitted working tree (`agent-wrapped@0.1.0`, built viewer `index-C_zWwKzc.js`). Scope: CLI snapshot generation, local viewer, persona cards, and Save/Share.

- `npm run build` and `npx vitest run --exclude 'test/site/**'` passed; 93 tests across 11 files. A live CLI run generated a valid version-1 snapshot and a second run preserved that output without `--force`.
- The extracted npm tarball served all six demo decks with existing dependencies. Chromium and WebKit rendered the opener and seven cards per deck and downloaded all 12 final-card PNGs at 1080×1920. The local soundtrack was present in the tarball and playback started after interaction.
- The Mixer activity calendar retained the same 126 marks after replacing the activity series with one active day. The Regular full-year fixture reports 53 active weeks and lights 52 marks. Repair both before treating the activity graphics as accurate.
- `view` exits with an unhandled `ENOENT` after printing its URL if the browser opener is unavailable. Snapshot validation also accepts impossible calendar dates, and browser import can pass incomplete documents to the card model. Handle opener errors and use shared snapshot validation.
- In Chromium and WebKit, Enter downloads the final card but Space does not activate the focused Save button. The global slideshow key handler cancels it. On short viewports the buttons also overlap the card. Keep button keys native and reserve vertical space for the actions.
- One clipboard write produced one PNG and one pasted image in a plain Chromium editor. An injected 11-second render delay expired Chromium's click permission before the share call and fell back to download. Prepare the share file before the click that opens the sheet.

Native OS share sheets, the reported messaging site, and Windows/Linux behavior were not verified in this pass.

### Fix pass — 2026-12-06

**Status: Ready for founder review** (self-review; public site untouched). The seven findings above are fixed:

1. Mixer 02 now renders its 18-week calendar from the snapshot activity, one color per active day. The 126-cell output and a one-active-day case are covered by `test/cards/model.test.ts`. The model key is now a plain **Top models** list with neutral dots, and long names ellipsize instead of overflowing the 360 px card.
2. Week cells are generated from the period, not fixed at 52. A full 2026 period renders 53 stamps/cells and the labels read `53 weeks`; the real 2026-through-Dec-6 snapshot renders 49. CSS strips accept 53 columns.
3. `openBrowser` attaches an `error` listener, so a missing `open`/`xdg-open` prints the URL and leaves the viewer usable. Verified with `PATH=/nonexistent`: URL printed, empty stderr.
4. The slideshow key handler ignores Space on focused buttons while still allowing arrows to navigate. Chromium and WebKit both download from a focused Save button with Space, and the active card stays on 07.
5. The CLI and browser now share `validateSnapshot`, and `DateKey` checks real calendar dates. An impossible `2026-02-30` exits the CLI with `Snapshot validation failed at: period.start`; the browser import shows the same message and recovers with a valid file.
6. The final card pre-renders its share PNG after the entrance settles. A native-share stub saw `navigator.userActivation.isActive === true` and a 1 ms click-to-share delay in Chromium and WebKit.
7. The last card reserves 134 px for the action row when computing scale. Measured card/action overlap is 0 px at 1280×900 and −8 px (clear) at 390×680 in both engines.

**Verification run after fixes**

- `npm test` — 14 files, 102 tests passed (final run after the key fix).
- `npm run build` — passed; viewer bundle 1.086 MB (223.8 KB gzip).
- Live CLI — exit 0, valid version-1 snapshot, 340 daily entries, existing file preserved without `--force`.
- All six decks in Chromium and WebKit — 12 Save-card PNGs at 1080×1920, soundtrack playing, no console/page errors. Mixer calendar 126 cells; Regular weekgrid and strip 53 cells.
- Extracted npm tarball — Mixer and Regular opened in both engines, 1080×1920 exports, 126 calendar cells and 53 week cells; tarball includes the new viewer assets and MP3.
- Clipboard — one `image/png` item and one pasted image in Chromium.

Remaining limitations: native OS share sheets were stubbed, not exercised; the reported messaging-site duplicate paste is external; Windows and Linux were not run; the public site was neither edited nor reviewed.
