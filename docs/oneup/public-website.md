# Agent Wrapped — public website implementation

**Status:** Ready for re-review — autoplay engine sampler; public launch gated  
**Date:** 2026-12-06  
**Decision owner:** Migs  
**Repo:** `louispawaon/agent-wrapped` (local checkout `llm-wrapped`; session-local until first commit)  
**Design source:** Doop canvas `uSRtgih8x7`, page `WgGIFAWsDT`  
**Design approval:** Migs said “we are golden” in conversation on 2026-12-06. The Doop frames remain `draft`, not `ready_for_dev`; built-page sign-off is still required before launch.

### Settled decisions (2026-12-06)

- **Public demo data:** freeze a checked-in, identity-null aggregate fixture copied from the current real 2026 snapshot; update the six-card copy to its values. The ignored local `wrapped-2026.json` is not the runtime source. (Migs)
- **Founder change — actual engine sampler (2026-12-06):** keep the neutral cover; replace the five data cards with the actual engine templates, one per persona — Regular activity, Switcher agents, Mixer models, Loyalist cost/cache, Sprinter recap. Feed them the frozen real snapshot via `buildCardModel`/`renderTemplate`; omit persona reveal/name; use the neutral “2026” / “A year of recorded work.” Sprinter recap. This supersedes the prior demo review until re-verified. (Migs)
- **Founder change — autoplay in perpetuity (2026-12-06):** remove the “See the demo”/replay controls; the demo autoplays from load and loops. Dots are passive progress. Reduced motion shows the actual recap statically. (Migs)
- **Install and launch:** build and preview now; keep `InstallCommand` as designed; do not deploy publicly until `agent-wrapped` is published and the command passes in a clean directory. (Migs)
- **Hosting and domain:** deferred; build and preview locally now. Deployment, canonical URL, and OG launch checks remain open. (Migs)

## Outcome

A visitor at a public URL can understand Agent Wrapped, copy the install command, play the preloaded six-card 2026 recap, and verify the privacy/offline claims. The page is the approved Doop landing page at desktop, tablet, and mobile widths, not the local seven-card viewer.

The page is a static, self-contained marketing site. It does not read the visitor’s machine, the author’s local snapshot, or the local viewer server at runtime. Public launch is only complete when the primary command resolves to the published npm package.

## Sources

### Governing design and product material

- **Doop frames:** desktop `G2kJPshl_M` (1440×2545), tablet `cqHuDVI3bI` (768×2851), mobile `GUB5DqBBjr` (390×2745). All three are the same page at different widths.
- **Doop style guides:** `persona-brand-system` and `persona-card-system`. Use the persona colours, marks, and card grammar; do not add persona names to the public landing page. This follows the conversation direction, not the local viewer’s reveal cards.
- **Conversation decisions, 2026-12-06:** install is primary and the demo is secondary; “Your agents kept the receipts.”; “See the demo” / “Replay the demo”, never “Play wrapped”; no visible “preloaded” label; privacy section carried without the seal; 2026 run-ghost; removed footer phrases; one merged `InstallCommand`; mobile and tablet treatments. Scope answers: freeze the current real aggregate fixture; build now and publish/deploy after npm publication; host/domain deferred.
- **`README.md`:** product description, status (“early, pre-release… not yet on npm”), privacy, requirements, usage, viewer, metric caveats, and scope. The public page’s privacy copy must match the CLI claims, not invent stronger ones.
- **`docs/oneup/cli-slice.md`:** outcome, invariants 3–5 (aggregate-only, no raw rows or identity beyond flags, no network), and the statement that the website was out of scope for that slice. This brief authorizes the new public website slice.
- **`docs/oneup/persona-card-system.md` and `persona-brand-systems.md`:** card grammar and persona visual systems. The public demo uses the visual language only; it is not a published user recap.

### Existing implementation and constraints

- **`web/`:** the local viewer is Vite + React 19 + GSAP. It fetches `/api/snapshot`, renders the opener plus seven cards, and exports a PNG. It is local-only and is not the public site.
- **Existing GSAP patterns:** `web/src/motion.ts` (timelines, count-up, reduced-motion final states, pause/cleanup) and `web/src/App.tsx` (deck transition). The public site reuses the patterns in a page-scoped `site/src/motion/` layer; it does not import the iframe-bound local viewer module.
- **`web/templates/` and `web/public/fonts/`:** existing self-hosted card templates and fonts. Reuse is allowed where it preserves the approved landing design; the local viewer’s route, `/api/snapshot`, and seven-card behavior must not change.
- **`docs/superpowers/plans/2026-12-06-local-recap-viewer.md`:** records the implemented Vite/React stack, card renderer, and the explicit exclusion of a hosted viewer. This public site is a separate deliverable.
- **`docs/oneup/persona-story-cards-brief.md`:** contains a stale “current Next.js direction” line. The implemented stack is Vite/React; this brief follows the implementation, not that line.
- **`wrapped-2026.json`:** the current local snapshot is ignored by git and is session-local. Its identity fields are null and it is aggregate-only, but the frame copy was rendered from an earlier run, so the token total, active days, sessions, spend, top model share, and period end differ. Do not ship the ignored local file or treat its current values as approved public copy.
- **`.gitignore`:** ignores `/wrapped-2026.json`; the public demo fixture must be a separate checked-in file.
- **Release state:** `package.json` is `@project1of1/agent-wrapped` 0.1.0, MIT, `publishConfig.access: public`, and no longer private; `npm view @project1of1/agent-wrapped version` still returns 404. The README, site, privacy policy, and site check use `npx @project1of1/agent-wrapped`; the install CTA stays untruthful until the first publish.
- **Source control:** the local repository has no commits and `origin` (`github.com/louispawaon/agent-wrapped`) has no branches. CI exists at `.github/workflows/ci.yml` but has not run.

## Scope and dependencies

### In scope

- Build the public page from the three approved Doop frames: nav, hero with the merged install component, preloaded six-card demo with play/replay and dots, privacy section, closing run-ghost and install, footer, and the responsive mobile/tablet compositions.
- Implement it in this repository as a static build with its own entry/output, separate from the npm package and the local viewer. The exact stack is a builder call, but it must use self-hosted assets and must not require the CLI server.
- Create one checked-in public demo fixture: aggregate-only, identity null, copied from the current real 2026 snapshot, with no prompts, responses, file paths, project names, session IDs, or raw ccusage rows. Bind the six demo cards to that fixture and update their copy to its values.
- Make the demo autoplay: cover first, then the five engine cards, looping from the recap back to the cover in perpetuity. No “See the demo”/replay controls; passive dots track progress. Reduced motion shows the actual recap statically with no auto-play.
- Add a restrained GSAP motion layer using the existing dependency: a one-time hero entrance, the demo deck sequence, desktop sticker parallax, and one-shot section reveals. No new animation library; no ScrollTrigger plugin; the central demo card never moves.
- Keep the install action as one component: the command, Node requirement, copy state, and arrow in a single pill; the whole pill copies `npx @project1of1/agent-wrapped`; nav and closing CTAs use the same component or a documented variant. Its press and copied states stay CSS/ARIA, not GSAP.
- Add public-site metadata and basics: title, description, canonical (once the production URL exists), Open Graph/Twitter image, favicon, language, focus states, reduced-motion handling, and accessible copy feedback.
- Add a site build/check to the repository scripts and CI; document how to preview and deploy it.
- Deploy to the chosen host after the open decisions below are settled.

### Out of scope

- Changes to the CLI data engine, `src/`, or the local viewer’s seven-card deck, PNG export, or `/api/snapshot` behavior.
- Accounts, auth, uploads, share links, published user recaps, galleries, leaderboards, analytics, ads, newsletter, or waitlist infrastructure. No pre-launch site is in scope; public deployment waits for npm publication.
- New persona names, new chapters, or a new visual direction. The approved Doop frames are the design.
- npm publication, domain purchase, DNS, and TLS provisioning themselves. These are release dependencies, not website implementation.
- Formal legal pages. The on-page privacy section is required; a separate privacy policy/terms page is not part of this slice unless the chosen host or domain requires it.

### Dependencies and decision owners

| Dependency | Owner | Blocks |
| --- | --- | --- |
| Public demo fixture: checked-in copy of the current real 2026 snapshot, identity null (settled 2026-12-06) | Migs | Demo content sign-off; implementation can create it |
| npm package publication: remove `private: true`, choose a license, publish a version, verify `npx @project1of1/agent-wrapped` in a clean directory | Migs | Public install CTA and public launch |
| Hosting and production domain | Migs | Deployment, canonical URL, OG link preview |
| First commit and push; CI execution | Migs / implementation | Deploy and CI evidence |
| Built-page visual sign-off | Migs | Public launch |
| Font and asset distribution rights for the public build | Migs | Public launch if any asset is not cleared for web distribution |

The site shell and build can proceed while hosting and npm publication are open. The fixture is now an implementation task from the settled data decision; public deployment depends on all release items.

## Acceptance and verification

### Implementation acceptance

| ID | Criterion | How it is checked |
| --- | --- | --- |
| A1 | A documented site build produces a static, deployable output without changing the CLI or local viewer. | Run the site build and the existing `npm test` / `npm run build`; confirm the local viewer still serves its snapshot. |
| A2 | At 1440, 768, and 390 widths the page follows the approved Doop hierarchy and spacing: install leads, demo is secondary, privacy follows, closing and footer fit. No clipped text or horizontal overflow. | Screenshots at 1440×900, 768×1024, 390×844, compared with the three frames. |
| A3 | At 360 and 390 mobile widths the layout still fits the gutters; the demo card scales down instead of sitting off-canvas. | Browser check at 360×800 and 390×844; no horizontal scroll; card fully visible. |
| A4 | The six-card demo autoplays from the cover through the five engine cards, loops back to the cover, and repeats. The actual card content matches the fixture; no persona name or “preloaded” label appears; no demo control buttons or removed labels appear. | Watch the autoplay through one full loop; assert engine iframe content against the fixture; check passive dots and absent control copy. |
| A5 | Motion follows the GSAP plan: hero entrance, autoplay engine cards, section reveals, desktop sticker parallax; no overlap or layout shift; the central card stays still. Reduced motion shows the actual recap statically with no auto-play, count-up, or pointer parallax. Copy action remains keyboard/touch accessible. | Browser check with `prefers-reduced-motion: reduce`; autoplay-loop check; keyboard copy; motion recording. |
| A6 | The whole install pill copies `npx @project1of1/agent-wrapped`; the pill label changes to Copied and resets; the success confirmation is screen-reader-only; the clipboard-blocked fallback is visible and readable. | Click the pill in Chromium and WebKit, inspect clipboard text and label; block clipboard permission and retry. |
| A7 | The public page makes no third-party requests and does not ask visitors to upload a snapshot. The demo is served from the checked-in fixture, not `/api/snapshot` or the local file. | Network panel shows only first-party assets; built output has no `/api/snapshot` call; no file input. |
| A8 | Content is the approved copy: “Your agents kept the receipts.”, privacy 0/0/1, 2026 run-ghost, removed footer phrases, no demo control labels, no persona names, one install component, actual engine cards. | Copy checklist against the frames and conversation decisions. |
| A9 | The public fixture is aggregate-only and identity null; no prompts, paths, project names, session IDs, or raw rows. | Fixture inspection plus a test that fails if forbidden fields appear. |
| A10 | The public site assets are not included in the npm tarball; the CLI package contents are unchanged. | `npm pack --dry-run` before/after; inspect the tarball. |
| A11 | Metadata is present: title, description, favicon, Open Graph/Twitter tags, `lang`, and a canonical placeholder until the production URL is known. | View source; social-preview check once a preview URL exists. |
| A12 | The site build and browser checks run in CI; no console errors. | CI workflow output and browser console capture. |

### Public-launch acceptance

- The production URL serves the site over HTTPS and the deployed page matches the approved build.
- `npm view @project1of1/agent-wrapped version` returns the published version, and `npx --yes @project1of1/agent-wrapped --help` succeeds in a clean temporary directory.
- The install pill on the live page copies the same command that the clean test ran.
- The canonical URL and OG/Twitter image use the production domain and render correctly in a link preview.
- No analytics or third-party runtime scripts were added; the privacy claims remain true.
- The built page has Migs’s visual sign-off.

### Completion evidence

**Slice 1 — autoplay engine sampler implemented, ready for re-review (2026-12-06).** Working tree only; no commits. The demo autoplays the neutral cover, Regular activity, Switcher agents, Mixer models, Loyalist cost/cache, and neutral Sprinter recap, then loops forever. No “See the demo”/replay controls remain; six passive dots show progress; reduced motion shows the actual recap statically. `npm test` passes 102/102; `npm run build`, `npm run build:site`, and `npm run check:site` pass; `npm pack --dry-run` has no site assets. The current page also contains privacy/terms pages and core/test changes from another working session; these are preserved and the evidence is re-baselined to this revision. Evidence: `docs/oneup/evidence/public-site/engine-current/`, `docs/oneup/evidence/public-site/check-site.txt`, and `docs/oneup/public-website-plan.md`.

Remaining for re-review: independent autoplay review; then Migs’s built-page sign-off and the first commit/push so CI runs and A12 gets its CI link. Social-preview/canonical production checks wait for the host (A11/Slice 2). Public launch remains blocked on npm publication and the deferred domain.

## Open decisions

The demo-data and launch-sequence decisions are settled. Only the following remain.

| Decision | Options | Owner | Blocked work |
| --- | --- | --- | --- |
| npm publication and license | Publish `agent-wrapped` after choosing a license; verify the command in a clean directory. | Migs | Public install and launch |
| Hosting and domain | Static host plus production domain. Examples: GitHub Pages, Cloudflare Pages, Vercel. Deferred 2026-12-06. | Migs | Deployment, canonical, OG preview, A11 launch check |

## Next action

The autoplay engine sampler is ready for targeted re-review. After that, Migs reviews the built page and authorizes the first commit/push so CI runs and produces the A12 link. Public deployment still waits on npm publication and the deferred host/domain decision.

Implementation plan: `docs/oneup/public-website-plan.md`. Slice 2 (public launch) remains blocked on npm publication and the deferred host/domain decision.
