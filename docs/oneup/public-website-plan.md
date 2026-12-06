# Agent Wrapped — public website delivery plan

**Status:** Ready for re-review — autoplay engine sampler + nav cleanup; current evidence re-baselined; Slice 2 blocked  
**Date:** 2026-12-06  
**Motion amendment:** 2026-12-06 — four GSAP moments added to Slice 1; see “Motion layer (GSAP)”.  
**Source brief:** `docs/oneup/public-website.md`  
**Decision owner:** Migs  
**Design source:** Doop canvas `uSRtgih8x7`, page `WgGIFAWsDT`  
**Design approval:** conversationally approved 2026-12-06 (“we are golden”); Doop frames remain draft. Built-page sign-off is still required before public launch.

### Brief agreed

- **Approved by:** Migs, via “proceed implementation” in conversation on 2026-12-06.
- **Covers:** Slice 1 acceptance A1–A12.
- **Source:** `docs/oneup/public-website.md` and this plan, including the 2026-12-06 motion amendment.
- **First product change:** 2026-12-06T04:52Z — generated `site/index.html` and `site/src/styles.css` from the expanded Doop frame; copied self-hosted fonts to `site/public/fonts/`.

## Delivery shape

The website is one bounded deliverable. It is split into two checkpoints:

1. **Slice 1 — Public site implementation:** the complete static page, checked-in fixture, six-card demo, install and copy behavior, responsive layout, accessibility, metadata, build, and CI wiring. Review passed; ready for founder review.
2. **Slice 2 — Public launch:** with `agent-wrapped` published, choose the host/domain, deploy, set the production canonical/OG URL, run the live install check, and collect Migs’s sign-off. This is blocked on npm publication and hosting.

Do not create a public deployment before Slice 2. The site can be built, previewed, and reviewed while the package and host are unresolved.

## Status

| Slice | Status | Prerequisites | Blocked by |
| --- | --- | --- | --- |
| 1. Public site implementation | `ready for review` | Design approved; current snapshot available; repo/fonts/build tooling present | Autoplay re-review; first commit/push for the CI run/link; founder visual sign-off |
| 2. Public launch | `blocked` | Slice 1 accepted; npm package published; host/domain chosen | npm publication, host/domain, built-page sign-off |

**Slice 1 evidence:** `docs/oneup/evidence/public-site/` (layout, behavior, network, keyboard, WebKit, `check-site.txt`) and `docs/oneup/evidence/public-site/engine/`. **Review history:** `Ready for founder review` applied to the pre-sampler demo and is superseded by the founder change below.

### Founder change — actual engine six-card sampler (2026-12-06)

**Decision:** Migs chose actual six data cards, one actual engine template per persona, fed by the frozen real snapshot. No persona reveal/name. The neutral 2026 cover remains; the five data cards are:

| Demo card | Actual engine template | Persona expression |
| --- | --- | --- |
| Activity | `web/templates/regular/02.html` | Regular stamp ledger |
| Agents | `web/templates/switcher/03.html` | Switcher river |
| Models | `web/templates/mixer/04.html` | Mixer tile mosaic |
| Cost + cache | `web/templates/loyalist/05.html` | Loyalist field |
| 2026 recap | `web/templates/sprinter/07.html` | Sprinter board, with persona title/fact replaced by neutral “2026” / “A year of recorded work.” |

**Sources:** frozen `site/src/data/public-demo.json`; actual `buildCardModel` and `renderTemplate` from `@core`; the five raw templates; the local viewer’s `web/src/motion.ts` `playCard`/`pauseCard`. The cover stays the landing entry; its token display becomes the engine’s `13.92B`. The page still shows no persona name or reveal.

**Scope:** add `site/src/engine-deck.ts`; hydrate five engine iframes; import actual card motion; update cover data, CSS, `check:site`, tests, and evidence. No CLI or engine changes. The actual cards are 360×640 engine artboards scaled to the 420×746 landing stage; mobile scaling follows the stage.

**Acceptance:** engine templates render the fixture values with no unresolved placeholders; each card shows its own persona visual; no persona name/reveal in visible copy; the Sprinter recap is neutral; the actual engine motion runs on card activation and reduced motion shows finals; iframe content is accessible; no external requests; layout/copy/touch/copy-fallback/keyboard checks still pass; `npm test`, `npm run build`, `npm run build:site`, `npm run check:site` pass.

**Status:** implemented; ready for re-review. The previous `Ready for founder review` verdict does not cover the sampler.

### Founder change — autoplay in perpetuity (2026-12-06)

**Decision:** Migs removed the “See the demo” / replay controls. The six-card frame autoplays from load and loops forever; the dots are passive progress indicators. Under `prefers-reduced-motion`, the frame shows the actual Sprinter recap statically with no auto-advance.

**Scope:** remove `#play`/`.demo-link`, convert the dots to `aria-hidden` spans, replace the deck controller with a perpetual autoplay loop, update `check:site`, and re-baseline the evidence. The five actual engine cards and neutral cover are unchanged.

**Acceptance:** no “See the demo”, “Replay the demo”, or “Playing…” controls appear; the sequence starts at the cover, advances through the five engine cards, returns to the cover, and continues; dots track progress passively; reduced motion shows the actual recap and never auto-advances; no external requests, console errors, or persona names; engine-card content remains actual; layout/copy/copy-fallback checks pass.

**Autoplay evidence (current tree):**
- `npm test` — 14 files / 102 tests passed.
- `npm run build` — passed; `npm run build:site` — passed with the multi-page site (`index`, `privacy`, `terms`); `npm run check:site` — passed (autoplay loop, no controls, reduced recap, engine cards, copy/fallback, network, WebKit); `npm pack --dry-run` — 64 files including `LICENSE` and `THIRD_PARTY_NOTICES.md`, no site assets.
- Current page heights: 2601 at 1440, 2895 at 768, 2818 at 390, 2793 at 360; six cards; five engine iframes; zero `#play`/`.demo-link`; zero nav Demo/Privacy links; six passive dots; cover 13.92B; loop observed cover → activity → agents → models → cost → recap → cover. Reduced 390 shows recap statically.
- `check:site` now waits 1.6s after each active card and asserts the active iframe has settled on its actual values (18/744, opencode/92%, 4 voices/70, $446.04/97%, 13.92B), not just static iframe text.
- Evidence: `docs/oneup/evidence/public-site/engine-current/` (`autoplay.json`, five settled card screenshots), `cover-1440.png`, current `layout.json`, `check-site.txt`, and `site/public/og.png` refreshed from the normal cover.
- Accepted design risk: default autoplay has no pause/stop control outside `prefers-reduced-motion`; Migs explicitly chose autoplay in perpetuity. Revisit if a WCAG audit requires a pause mechanism.

### Founder change — navbar cleanup (2026-12-06)

**Decision:** remove the “Demo” and “Privacy” links from the homepage navbar. Keep the footer Demo/Privacy Policy/Terms/Run it links. The navbar is brand + Install only.

**Status:** implemented and verified at 1440/768/390: zero `.nav .nav-links a`; footer links unchanged; no horizontal overflow.

### Founder change — scoped npm package (2026-12-06)

**Decision:** the published install command is `npx @project1of1/agent-wrapped`; the package is `@project1of1/agent-wrapped` 0.1.0, MIT, `publishConfig.access: public`. README was already updated; the site, privacy policy, install-button aria-label/copy target, checker, and docs now match. It is still unpublished (`npm view` 404).

**Fit fix:** the longer command overflowed the install pill at 360. At ≤640 the secondary “Node 20+” tag is hidden; at ≤340 the command drops to 10px, the pill tightens, the navbar hides the year, and the sticker rail wraps. Verified at 320/360/390/1440 with no horizontal overflow; the 1440/768 pill is unchanged.

**Status:** implemented; `npm test` 14/102, `npm run build`, `npm run build:site`, `npm run check:site`, and `npm pack --dry-run` (64 files) pass.

**Copy feedback:** removed the visible “Install command copied.” line. The pill still changes its label to Copied; the confirmation remains in a screen-reader-only live region. The blocked-clipboard instruction stays visible.

### Working-tree reconciliation — 2026-12-06 14:40 local

After the sampler baseline, unrelated working-tree changes landed from another session: `src/snapshot.ts`, `src/cards/model.ts`, `src/view.ts`, new `test/snapshot.test.ts` and `test/cards/model.test.ts`, plus `site/privacy/`, `site/terms/`, `site/src/legal.css`, and the multi-page Vite config. These are preserved, not part of the website slice; the current site consumes the current engine output. Consequences recorded: test count is now **14 files / 102 tests**, the Activity card’s current week grid is **49 cells** (the older sampler screenshot showed 52), the page height is **2601** because of the new privacy/terms links, and the current `dist-site/index.html` hash is `335875e3…`.

**Current revision:** 2026-12-06 16:08 local (08:08Z), no commit. Hashes: `site/index.html` `0dc1a9aa…`, `site/src/engine-deck.ts` `7bbf7b48…`, `site/src/styles.css` `e03cfa0c…`, `site/src/main.ts` `20442158…`, `site/src/motion/deck.ts` `f41b6e06…`, `site/src/install.ts` `f9db884a…`, `site/vite.config.ts` `a3014719…`, `site/privacy/index.html` `cef15cf7…`, `site/terms/index.html` `d6c91edf…`, `scripts/check-site.mjs` `b4df3ca9…`, `dist-site/index.html` `da302db3…`.

**Sampler review (superseded by the autoplay revision):** the independent reviewer returned `Fixes required` for evidence drift against the sampler revision and for the still-unrun CI. The drift is addressed by the current revision/evidence; the autoplay revision now needs its own targeted review. CI remains unrun because there is no commit/push.

### Autoplay review — 2026-12-06

**Verdict: Fixes required.** Independent reviewer subagent (same session, not self-review), DeepSeek V4.1 Flash. The autoplay implementation itself passed targeted checks: no controls, passive dots, cover → five engine cards → cover loop with continuation, actual engine content/motion, reduced-motion recap, no visible persona names or placeholders, and no overflow. Findings were evidence drift after later tree changes, mid-animation card captures, old plan A5/A8 prose, and the unrun CI. The current evidence has been re-baselined; settled card captures and the near-end autoplay assertion address the animation evidence; the old plan is marked historical and its A4/A5/A8 rows are updated. The nav cleanup was added afterward and verified. A12’s only specific gap is the CI run/link, absent because there is no commit/push. No acceptance, verification, or founder approval was recorded.

**Autoplay fix evidence:** current page heights 2601/2895/2818/2793 at 1440/768/390/360; five engine iframes; zero nav Demo/Privacy links; six passive dots; zero control labels; settled card values; reduced recap static; `npm test` 14/102; builds and `check:site` pass; pack 64 files with no site assets. Current `autoplay.json` and card screenshots are under `engine-current/`.

**Sampler revision:** 2026-12-06 14:20 local (06:20Z), no commit. Hashes: `site/index.html` `80a9f902…`, `site/src/engine-deck.ts` `7bbf7b48…`, `site/src/styles.css` `f35c72b5…`, `site/src/main.ts` `20442158…`, `site/src/motion/deck.ts` `8ab102d8…`, `scripts/check-site.mjs` `146045e3…`, `dist-site/index.html` `977cd22a…`.

**Sampler implementation evidence (2026-12-06):**

- `site/src/engine-deck.ts` builds the five cards from the frozen snapshot with `buildCardModel` + `renderTemplate`; the five raw templates are imported and hydrated into iframes. No unresolved `{{placeholders}}` remain.
- Cover stays neutral and shows the engine’s `13.92B` / exact `13,921,623,860` / 98 active days. Activity = Regular 02, Agents = Switcher 03, Models = Mixer 04, Cost = Loyalist 05, Recap = Sprinter 07 with neutral “2026” / “A year of recorded work.” No visible persona name or reveal.
- Actual `playCard`/`pauseCard` from `web/src/motion.ts` runs the five engine cards; reduced motion uses the engine’s final states. The landing cover retains its entrance/count-up.
- `npm test` — 13 files / 98 tests passed. `npm run build` — passed. `npm run build:site` — passed (HTML 16.03 KB, CSS 35.83 KB, JS 210.15 KB / 59.28 KB gzip). `npm run check:site` — passed (layout, engine cards, copy, fallback, demo, reduced motion, touch, network, WebKit). `npm pack --dry-run` — 62 files, no site assets.
- Evidence: `docs/oneup/evidence/public-site/engine/` (pre-reconciliation 52-cell card screenshots), the current `engine-current/` autoplay/card evidence, refreshed main screenshots, and `check-site.txt`. Actual iframe values include 18 weeks / 744 sessions, opencode 92%, 4 voices / 70 days, $446.04 / 97% cache, and 13.92B.
- The old `Ready for founder review` review entry remains historical; a fresh sampler review is pending.

---

## Slice 1 — Public site implementation

> Historical pre-sampler narrative. The demo is now the actual engine sampler with autoplay; the founder-change sections above supersede play/replay and landing-card language below. The acceptance table is updated to the current autoplay behavior; the old result evidence below is retained as history.

### Outcome

A reviewer can open the built public page and see the approved Agent Wrapped landing page at 1440, 768, 390, and 360 widths: install leads, the six-card 2026 demo plays and replays, the privacy section and closing install are present, the page makes no third-party requests, and the demo values come from a checked-in identity-null fixture rather than the author’s local snapshot.

The page uses a restrained GSAP motion layer — a one-time hero entrance, the demo sequence, a desktop sticker parallax, and one-shot section reveals — with reduced-motion final states. The result is a static site build that is independent of the CLI server and the local viewer. It can be previewed, reviewed, and later deployed without redesign.

### Sources

- **Brief:** `docs/oneup/public-website.md`, including the settled demo-data, install/launch, and hosting decisions.
- **Design frames:** Doop `G2kJPshl_M` (desktop), `cqHuDVI3bI` (tablet), `GUB5DqBBjr` (mobile). Use the rendered frames and their current component definitions as the visual source.
- **Doop components to port:** `Button`, `InstallCommand`, `River26`, `MarkRegular`, `MarkMixer`. The Loyalist Field, Sprinter Board, and 26 badge are inline in the frame. Do not use `CardBack` or the older `MarkSwitcher` for this landing page.
- **Style guides:** Doop `persona-brand-system` and `persona-card-system`. Use persona colours and marks; no persona names on the public page.
- **Copy and privacy:** `README.md` (status, privacy, requirements, usage, scope) and `docs/oneup/cli-slice.md` (aggregate-only, no network, no raw rows).
- **Existing assets and stack:** `web/public/fonts/`, `web/templates/`, `web/src/` for reference; `package.json` for React 19, Vite, TypeScript, GSAP 3.15.1, and Vitest. Do not change the local viewer.
- **Existing GSAP reference:** `web/src/motion.ts` (timeline construction, count-up, reduced-motion final state, pause/cleanup) and `web/src/App.tsx` (deck transition). Reuse the patterns; do not import the iframe-bound local viewer module into the public site.
- **Fixture:** the current `wrapped-2026.json`, copied to a checked-in public fixture with identity null. The ignored local file is not a runtime source.

### Scope and dependencies

**Permitted changes**

- New `site/` Vite + TypeScript static app, sourced from the expanded Doop document:
  - `site/index.html`
  - `site/vite.config.ts`
  - `site/tsconfig.json`
  - `site/src/main.ts`
  - `site/src/styles.css`
  - `site/src/demo-data.ts`
  - `site/src/install.ts`
  - `site/src/stage-size.ts`
  - `site/src/sticker-rail.ts`
  - `site/src/motion/hero.ts`, `deck.ts`, `parallax.ts`, `reveals.ts`
  - `site/src/data/public-demo.json`
  - `site/public/` for `favicon.svg`, `og.png`, and the self-hosted font copies
- **Implementation note:** the expanded Doop frame supplies the approved markup and CSS; a page-scoped TypeScript layer handles fixture binding, copy, demo, stage sizing, and GSAP. There is no React runtime. This was the smallest complete change and preserves visual parity while reusing the existing GSAP dependency.
- Add `build:site`, `dev:site`, and `preview:site` scripts to `package.json`. Keep the existing `build` (CLI + local viewer) unchanged.
- Add `/dist-site/` to `.gitignore`.
- Add `test/site/` for fixture validation and demo-copy tests.
- Add `npm run build:site` to `.github/workflows/ci.yml`.
- Add a short “Public site” section to `README.md` with development/build/preview commands.
- Record completion evidence in this plan and the brief.

**Affected areas**

- New `site/` app and `test/site/` tests.
- `package.json`, `.gitignore`, `.github/workflows/ci.yml`, `README.md`.
- Read-only reuse of `web/public/fonts/`, `web/templates/`, and the current snapshot.
- No changes to `src/`, `web/src/`, `web/templates/`, or the local viewer’s `/api/snapshot` behavior.

**Contracts**

- The public fixture is a complete, valid Agent Wrapped snapshot with `identity.name = null` and `identity.handle = null`; no prompts, responses, file paths, project names, session IDs, or raw rows. It is checked in and frozen. The site imports it at build time; there is no runtime `/api/snapshot` call and no file input.
- The six demo cards are the six-card order in the frame: cover, activity, agents, models, cost/cache, recap. No persona reveal or persona name. All values are derived from the fixture; the older frame values are replaced.
- `npx @project1of1/agent-wrapped` is the single install-command string. The hero and closing use one `InstallCommand` component; the nav uses `Button` linking to `#install`.
- The card artboard is 420×746. Scale the artboard to the available stage width; at 360/390 the card must fit the page gutters without clipping or horizontal scroll.
- Breakpoints follow the approved treatment: desktop above 1100, tablet at 768, mobile at 640 and below. Verify 1440, 768, 390, and 360.
- The page uses the existing self-hosted fonts and persona assets. No new runtime dependency; no analytics, CDN scripts, or third-party requests.
- Motion uses the existing GSAP 3.15.1 dependency only. GSAP owns the hero entrance, demo deck, section reveals, and desktop sticker parallax. CSS owns press, hover, and copy-label micro-states. No new animation library; no ScrollTrigger plugin; no animation on repeated keyboard actions (focus jumps, shortcuts, command palettes). The demo’s one-off button-triggered sequence is explanatory content, not a keyboard shortcut.
- The central demo card never moves. Only the surrounding persona stickers respond to the pointer. The hero uses `gsap.context`; the deck and reveal layers own and kill their tweens. Every cleanup is stored in `main.ts`; timers pause when the document is hidden.
- Reduced motion renders final states, skips count-up, disables pointer parallax, and does not auto-advance the demo; the demo trigger steps through the six cards instantly so none of the content is lost.
- The site build is `dist-site/`, separate from `dist/`; it must not be included in the npm tarball.

**Motion layer (GSAP)**

The layer is deliberately small: four moments, one library. `web/src/motion.ts` is the reference for count-up, reduced-motion final states, and cleanup, but it is iframe-bound; the public site builds a page-scoped layer in `site/src/motion/`.

| Moment | Today | Purpose | Frequency | GSAP recipe |
| --- | --- | --- | --- | --- |
| Hero entrance | Doop frame has CSS `.rise`; the public plan had no motion | Explanation + delight; prevents a flat first paint | Rare / first visit | Mount timeline 0.7s, `power3.out`: nav `y:-8, autoAlpha:0→1` 0.35s; h1 `y:24, autoAlpha:0→1` 0.55s; sub/install/controls `y:12, autoAlpha:0→1` 0.4s, stagger 0.06 at 0.18; stage `y:18, scale:0.985, autoAlpha:0→1` 0.6s at 0.1; red dot `scale:0.85→1` 0.3s. No `scale(0)`; content remains visible if JS fails. Reduced: final state, no timeline. |
| Demo deck | Plan had a class toggle; Doop frame uses CSS `is-active` | Explanation + state indication; no teleporting cards | Occasional / user-triggered | Outgoing 0.18s `power2.in` autoAlpha 0, y -6; incoming 0.3s `power3.out` from autoAlpha 0, y 10, scale .985; content blocks 0.35s stagger 0.045; dots 0.16s `power2.out`; count-up 0.6s `power2.out` on primary figures only; keep frame dwell 2.4/3.6/3.4/3.4/3.6/4.2s; clear timers; pause on `document.hidden`. Reduced: no auto-play, instant step-through, no count-up. |
| Desktop stage parallax | Static sticker collage | Delight; depth; the data card stays still | Occasional / landing | One `pointermove` on the stage; `gsap.quickTo` each sticker group; max x/y 8px, depth 4–10px; 0.6s `power3.out`; reset 0.4s `power2.out`; only `(hover:hover) and (pointer:fine)`; disabled for reduced motion/touch; start after hero timeline. |
| Section reveals | Privacy and closing appear instantly after scroll | Preventing a jarring change + group entrance | Occasional | IntersectionObserver once with `rootMargin: "0px 0px -15% 0px"`; GSAP 0.4s `power2.out`: privacy heading/lede 0.35s, proof rows stagger 0.06; end heading/sub/install stagger 0.06; `y:10→0, autoAlpha:0→1`; no pin, no infinite loop; reduced final. |

**Motion implementation rules**

- Use `gsap.context` for the hero; keep deck/reveal tween ownership explicit and kill them in their cleanup functions. Store every cleanup in `main.ts`; skip pagehide cleanup for persisted bfcache restores and re-run stage sizing on `pageshow`. Do not reuse the local viewer’s iframe-bound `entries` WeakMap.
- Use `gsap.from` for entrance states so content is visible if JS fails; never set content `opacity: 0` in CSS as the only initial state.
- CSS tokens: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`; press `transform: scale(0.97)` 160ms; hover only inside `@media (hover:hover) and (pointer:fine)`.
- GSAP eases are limited to `power3.out`, `power2.out`, and `power2.in`; no `ease-in`, no elastic/back bounce, no `scale(0)`.
- Animate only `transform` and `opacity` (plus the documented count-up text). Do not animate layout properties. Use `tabular-nums` and fixed-width slots for count-up.
- The demo timer starts only after the user activates “See the demo”; no autoplay on load. The hero entrance must not block focus or the install action.
- Do not animate the install copy confirmation with GSAP; use the existing `:active` press and the Copy → Copied label/status.

**Work areas**

1. **Scaffold and design system:** new `site/` Vite static app, TypeScript mount, CSS tokens, self-hosted font faces, page metadata shell, favicon.
2. **Fixture and demo model:** copy the current snapshot to `site/src/data/public-demo.json` with identity null; add a pure adapter that derives the six-card display copy; add fixture and adapter tests.
3. **Page shell:** nav, hero, install, privacy, closing run-ghost/install, color strip, footer; desktop two-column hero and tablet/mobile stacked layouts; mobile persona rail and tablet persona stage.
4. **Demo:** six cards, preloaded first card, play/replay, progress dots, GSAP deck transitions, count-up, reduced-motion instant step-through; no persona names or “preloaded” label.
5. **Motion layer:** `site/src/motion/` with the GSAP hero entrance, demo deck, desktop sticker parallax, and one-shot section reveals from the motion table; scoped contexts, cleanup, hidden-tab pause, reduced-motion final states.
6. **Install and accessibility:** one merged install pill, whole-pill copy, visible and assistive “Copied” state, clipboard fallback, focus styles, keyboard operation, touch targets.
7. **Build and verification:** site scripts, CI step, fixture test, packaging check, browser checks at all four widths, motion checks, no third-party requests, no console errors.

### Acceptance and verification

| Brief criterion | Slice 1 check |
| --- | --- |
| A1 static build | `npm run build:site` succeeds; `npm run preview:site` serves `dist-site/`; existing `npm test` and `npm run build` still pass. |
| A2 visual parity | Screenshots at 1440×900, 768×1024, 390×844 compared with the three Doop frames; sections, hierarchy, type scale, and gutters match; no clipping. |
| A3 small mobile | Browser check at 360×800 and 390×844; no horizontal scroll; demo card fully visible and aligned to the gutters. |
| A4 demo | Autoplay the cover through the five actual engine cards, loop back to the cover, and continue; passive dots track progress; no play/replay controls; no persona names or “preloaded” label. |
| A5 motion and keyboard | Hero entrance, autoplay engine cards, section reveals, and desktop parallax match the motion layer; the central card stays still; timelines clean up and do not overlap. Reduced motion shows the actual recap statically with no auto-play, pointer, or count-up. Copy action remains keyboard/touch accessible; focus is visible; no console errors or visible jank. |
| A6 copy | Whole pill copies `npx @project1of1/agent-wrapped` in Chromium and WebKit; label changes to Copied; success confirmation is screen-reader-only; blocked-clipboard fallback is readable. |
| A7 no network dependency | Network panel shows only first-party assets; no `/api/snapshot`; no file input; the fixture is bundled. |
| A8 content | Copy checklist: headline, privacy 0/0/1, 2026 run-ghost, removed footer phrases, no demo control labels, no persona names, one install component, actual engine cards. |
| A9 fixture privacy | `test/site/` validates the fixture with the existing snapshot schema, asserts identity is null, and rejects forbidden fields. |
| A10 packaging | `npm pack --dry-run` shows no `dist-site` or site assets; the npm package contents are unchanged. |
| A11 metadata | `site/index.html` has title, description, favicon, OG/Twitter tags, `lang`, and a canonical placeholder; the OG image exists in `site/public/`. Social-preview rendering moves to Slice 2 once a preview URL exists. |
| A12 CI | `npm test`, `npm run build`, and `npm run build:site` run in CI; browser checks show no console errors. |

### Completion evidence — 2026-12-06

> Historical pre-sampler evidence. The current sampler/autoplay revision is recorded in the founder-change sections above; this table is retained for review history.

**Result:** Slice 1 is implemented in the working tree (no commits), with review fixes applied. The public site is a Vite + TypeScript static app built from the expanded Doop frame, with the checked-in identity-null demo fixture and a page-scoped GSAP layer. The CLI and local viewer are unchanged. `dist-site/` is the site build; `site/src/data/public-demo.json` is the runtime fixture.

**Revision inspected:** 2026-12-06 13:43 local (05:43Z). Workspace `/Users/migspaws/Developer/personal/llm-wrapped`; no commit exists and `origin` has no branches. Key hashes: `site/index.html` `fdb9f470…`, `site/src/styles.css` `47a79668…`, `site/src/main.ts` `528ceac3…`, `site/src/demo-data.ts` `ebcca73e…`, `site/src/install.ts` `34ec7d11…`, `site/src/motion/deck.ts` `f86f6190…`, `site/src/motion/count-up.ts` `65a28ba8…`, `scripts/check-site.mjs` `1bc05ab9…`, fixture `3907eb95…`, `dist-site/index.html` `dad2f25b…`.

**Commands actually run**

- `npm test` — 13 files, 98 tests passed.
- `npm run build` — CLI + viewer passed; the existing viewer reports a >500 KB chunk warning.
- `npm run build:site` — passed; `dist-site/index.html` 33.56 KB, CSS 35.61 KB, JS 99.42 KB (35.53 KB gzip).
- `npm run check:site` — passed: layout, copy, visible fallback, count-up, demo, reduced motion, touch hit areas, network, WebKit.
- `npm pack --dry-run` — 62 files; no `site/` or `dist-site/` assets.
- `npm run preview:site -- --port 4173 --host 127.0.0.1` — served the built site for browser evidence.
- Playwright Chromium — 1440/768/390/360 layout, demo, count-up, copy, fallback, reduced motion, keyboard, touch, parallax, scroll reveals.
- Playwright WebKit — 390 layout and copy; no console errors.
- `sips` — `site/public/og.png` is 1200×630.

**Acceptance**

| Criterion | Result | Evidence |
| --- | --- | --- |
| A1 static build | Pass | `npm run build:site`, preview, `npm test`, `npm run build`. |
| A2 visual parity | Pass | Screenshots at 1440/768/390; desktop lede now 430×78.28 (three lines, frame 78); page heights 2544/2851/2743 vs frames 2545/2851/2745. |
| A3 360 mobile | Pass | 360×800: `scrollWidth` 360, card 320, stage 578.375; 390: card 350, stage 631.656; no overflow. |
| A4 demo | Pass | Six cards in order; current values; auto 0→1; last dot 5 → Replay; replay back to 0; no persona names or “preloaded” label in visible copy. |
| A5 motion and keyboard | Pass | Hero/demo/reveals/parallax; count-up 0.6s on primary figures; touch play/dot hit areas trigger outside their visual lines; reduced motion steps 0→1, no auto-advance after 3s; deck/reveal cleanups stored; persisted bfcache skips teardown and resizes on pageshow; keyboard Enter activates play, last dot, and install; no console errors. |
| A6 copy | Pass | Chromium and WebKit copy `npx @project1of1/agent-wrapped`, label Copied, screen-reader-only success status; blocked clipboard shows visible Select instruction at 360 without overflow. |
| A7 no network dependency | Pass | Chromium network capture: zero external requests, zero `/api/snapshot`; no file input. |
| A8 content | Pass | Headline, privacy 0/0/1, 2026 run-ghost, removed footer phrases, “See the demo”/“Replay the demo”, one InstallCommand used twice. |
| A9 fixture privacy | Pass | `test/site/fixture.test.ts` validates schema, identity null, forbidden keys; `test/site/demo-data.test.ts` covers card copy and 343-cell/98-active heatmap. |
| A10 packaging | Pass | `npm pack --dry-run`: 62 files, no site/dist-site assets. |
| A11 metadata | Partial — source pass | Title, description, favicon, OG/Twitter tags, `lang`, canonical placeholder comment, absolute production URL pending, `og.png` 1200×630. Social-preview rendering needs the production URL (Slice 2). |
| A12 CI | Partial — source/local pass; CI run pending | Workflow runs `npm run build:site`, installs pinned Playwright, and runs `npm run check:site`; local check passes. CI has not run because the repo has no commit/push. |

**Evidence files:** `docs/oneup/evidence/public-site/1440.png`, `768.png`, `390.png`, `360.png`, `webkit-390.png`, `layout.json`, `behavior.json`, `network-keyboard-webkit.json`, `check-site.txt`.

**Gaps and next action**

- No commit exists; CI and the deploy are pending. A12’s CI run and link remain pending the first commit/push.
- Founder visual sign-off is pending; the Doop frames remain `draft`.
- Public launch remains blocked: npm package is `private: true` and unpublished (404); host/domain is deferred; canonical/OG production checks and Migs’s built-page sign-off remain for Slice 2.
- A11 social preview and absolute canonical/OG URL remain pending the production URL.
- The checked-in fixture is the full validated CLI snapshot, so the bundle retains its `persona` block (`The Mixer` and facts) but no persona name or copy is rendered in the page. If “no persona name” must cover public assets too, stripping the unused block is a separate data-shape decision.
- The site uses the expanded Doop document and a TypeScript layer, not the React scaffolding named in the earlier plan; this is recorded above as the implementation note.
- The design frames remain `draft`; the conversational approval is the design source, not a Doop `ready_for_dev` stamp.
- Playwright does not exercise a real bfcache restore or Firefox; those remain unverified.

### Review 1 — fresh reviewer, 2026-12-06

**Verdict: Fixes required.** Fresh reviewer subagent, DeepSeek V4.1 Flash (session `ses_db6388435ffeasi0yyxkawBJzX`), not self-review. Reviewed the no-commit working tree, source/build hashes, preview, and evidence.

Findings: A5 count-up missing from the demo deck; A5 play/dot controls below touch size (17px and 4px tall); A12 no browser-check job and no CI run; A2 desktop lede wrapped two lines instead of the frame’s three; A5 deck/reveal cleanups discarded and pagehide mobile sizing lacked a bfcache re-init; A6 blocked-clipboard explanation was screen-reader-only. A11 canonical/OG production values and npm/host launch dependencies remain for Slice 2. No acceptance, verification, or founder approval was recorded.

### Fix evidence — 2026-12-06

- **A5 count-up:** primary figures are wrapped as `.count-figure`; `site/src/motion/count-up.ts` counts them for 0.6s (`power2.out`) with a measured min-width, and reduced motion keeps final values. `check:site` verifies the early value is not final and the settled value is `98`.
- **A5 touch:** `.demo-link::before` and `.dot::before` expand the hit areas without changing the visual underline or 4px bar. `check:site` clicks below the visual play line and dot line and confirms activation.
- **A12 CI:** `playwright@1.65.2` is a pinned devDependency; `scripts/check-site.mjs` serves `dist-site` and runs Chromium/WebKit checks; CI installs Chromium/WebKit and runs `npm run check:site`. Local check passes. Commit/push and a CI run remain.
- **A2 desktop wrap:** desktop-only `.hero-sub{letter-spacing:0}` yields the frame’s 430×78.28 three-line lede; the 1440 screenshot is refreshed.
- **A5 cleanup:** `cleanupDeck` and `cleanupReveals` are stored and invoked; count tweens are killed; pagehide skips teardown when `event.persisted`; pageshow re-runs stage sizing. A real bfcache restore remains untested.
- **A6 fallback:** the success confirmation is screen-reader-only; blocked clipboard shows a visible `.copy-status` line with “Select” and “Select the command above.” and no overflow; `check:site` asserts the success status is hidden and the fallback is visible.
- **Bookkeeping:** final test run is 13 files/98 tests; pack is 62 files; evidence refreshed at 13:42 local. No commit exists.

### Re-review — 2026-12-06

**Verdict: Ready for founder review.** Independent reviewer subagent, same review session as Review 1 (not executor/self-review), DeepSeek V4.1 Flash, session `ses_db6388435ffeasi0yyxkawBJzX`. Reviewed the no-commit working tree, matching source/build hashes, live preview, and refreshed evidence.

Verified: count-up across all six primary figures with reduced-motion final values; expanded touch hit areas with actual touch activation at 360/390; the 1440 three-line hero lede (430×78.28125, y606.36); stored deck/reveal cleanups with persisted-pagehide/pageshow handling; visible clipboard fallback at 360; A1–A11 regressions; keyboard focus/activation; no local console errors. A12’s pinned Playwright browser check passes locally and is wired into CI; its only remaining item is the CI run/link, absent solely because there is no commit/push. No remaining A1–A12 implementation findings. Public launch and founder visual sign-off remain pending. No acceptance, verification, or founder approval was recorded.

Skipped: real bfcache restore, Firefox, and production social-preview rendering. Risk: the install CTA remains a 404 until npm publication, so public launch is still blocked.

**Next action:** Migs reviews the built page and authorizes the first commit/push so CI can run and produce the A12 link. Then Slice 2 (npm publication, host/domain, deploy, production canonical/OG, live install and link-preview checks). Do not deploy or mark the frames ready for dev without the human request.

---

## Slice 2 — Public launch

### Outcome

The approved static build is live at a production URL over HTTPS; the primary install command resolves to the published npm package; the canonical URL and social preview use the production domain; the live page matches the Slice 1 build; Migs has signed off.

### Sources

- Slice 1’s accepted build and evidence.
- `docs/oneup/public-website.md`, public-launch acceptance.
- `README.md` install instructions and the published npm package.
- Chosen host/domain configuration.

### Scope and dependencies

**Prerequisites**

- Slice 1 is `ready for review` or `verified`.
- `agent-wrapped` is published on npm; `private: true` is removed; a license is chosen; `npx --yes @project1of1/agent-wrapped --help` passes in a clean temporary directory.
- Host and production domain are chosen; DNS and TLS are available.
- The built page has Migs’s visual sign-off.
- The repository has a commit and the CI build has run.

**Permitted changes**

- Deployment workflow/configuration for the chosen host.
- Production `base` path if required by the host.
- Canonical and OG/Twitter URL values for the production domain.
- No page redesign; no new sections; no analytics.

**Out of scope**

- npm publication mechanics themselves (release action owned by Migs).
- Domain purchase, DNS, and TLS provisioning (external).
- Accounts, uploads, share links, analytics, or a waitlist.
- Any change to the CLI or local viewer.

### Acceptance and verification

- The production URL serves the Slice 1 build over HTTPS and matches the approved page.
- `npm view @project1of1/agent-wrapped version` returns the published version.
- `npx --yes @project1of1/agent-wrapped --help` succeeds in a clean temporary directory.
- The live install pill copies the same command that the clean test ran.
- The canonical URL and OG/Twitter image render correctly in a link preview.
- No analytics or third-party runtime scripts; privacy claims remain true.
- Migs signs off the live page.

### Completion evidence

**Pending.** Record:

- Production URL.
- CI/deploy run link.
- `npm view @project1of1/agent-wrapped version` and clean `npx` output.
- Link-preview screenshot.
- Final visual sign-off note.
- Slice status set to `verified` only after all checks pass or an accepted substitution is recorded.

---

## Coverage

| Brief acceptance | Slice |
| --- | --- |
| A1–A10, A11 metadata source, A12 | Slice 1 |
| A11 link preview, public install, canonical, HTTPS, sign-off | Slice 2 |
| Public-launch acceptance | Slice 2 |

## Execution order

1. **Slice 1:** review passed; ready for founder review. Migs reviews the built page, then the first commit/push runs CI and produces the A12 link.
2. **In parallel, Migs:** publish `agent-wrapped` and choose the host/domain.
3. **Slice 2:** after Slice 1 acceptance and CI, deploy, run the live checks, collect sign-off.

**First action:** Migs’s founder review and commit/push authorization. Do not deploy or mark the frames ready for dev without the human request.
