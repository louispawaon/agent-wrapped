# Agent Wrapped — CLI core slice

**Status:** Ready for review  
**Date:** 2026-12-05  
**Decision owner:** User  
**Repo:** `llm-wrapped` folder (session-local checkout); package and command are `agent-wrapped`

## Brief agreed

- **Approved by:** User, via `@execute-slice` on 2026-12-05.
- **Covers:** acceptance criteria 1–13.
- **Defaults used for this slice:** package/command `agent-wrapped`; host IANA timezone with `--timezone` override; current streak anchored to `period.end` (or `period.end - 1`); persona rules applied from `docs/oneup/persona-proposal.md`, with thresholds still needing real-data calibration.
- **Founder decisions (2026-12-05):** rebrand to `agent-wrapped`; persona thresholds accepted for now; current-streak anchor accepted; host timezone accepted; empty/low-data behavior resolved with the soft path.
- **Additive change:** `stats.topAgent` requested by user 2026-12-05; additive to schema version 1.
- **First product change:** 2026-12-05 — `package.json` and `tsconfig.json` scaffold (before any source implementation).

## Outcome

On a developer machine with local agent logs and `ccusage`, running the CLI reads the user's 2026 usage, computes the wrapped dataset, prints a readable terminal summary, and writes a portable `wrapped.json` snapshot.

The snapshot is the data contract for the deferred front-end/cards slice. It is honest about unknown or partial data: unknown values are `null` with a warning, never presented as zero. Cards, story frames, HTML preview, PNG export, gallery, and publish are out of scope here.

No account, upload, network call, auto-download during a run, or tokenmaxxing dependency. ccusage telemetry is opted out by default; there is no opt-in in this slice. Partial data is marked with a status; only unknown values become `null`.

## Sources

- **Conversation decisions (session-local, 2026-12-04/05):** multi-frame story and cards deferred; CLI owns the main objective and function; stats list; persona; no tokenmaxxing dependence.
- **Review findings (session-local, 2026-12-05):** offline enforcement, single timezone/calendar, session coverage, pricing semantics, snapshot boundary, atomic writes, persona fallback.
- **ccusage 20.1.2 (MIT):** local agent usage CLI. JSON shapes: <https://ccusage.com/guide/json-output>. Cost modes: <https://ccusage.com/guide/cost-modes>. Session reports: <https://ccusage.com/guide/session-reports>. Telemetry: <https://ccusage.com/guide/telemetry>. Pinned source: <https://github.com/ccusage/ccusage/tree/v20.1.2>.
- **Telemetry ownership:** the daily ping belongs to upstream `ccusage`, not this CLI. It sends an anonymous ID, version, OS/arch, and command name — no tokens, costs, models, paths, or prompts. This CLI disables it per process and does not write the user's global ccusage config.
- **Observed environment (session-local, 2026-12-05):** `ccusage` is **not on `PATH`** on this machine (`command -v ccusage` returned nothing). The CLI must bundle a pinned dependency or fail with install instructions; it must not auto-download during a run.
- **Reference only:** `851-labs/tokenmaxxing` at `472f869` (MIT) for aggregate ideas. Not a dependency, not a data source, not a brand to copy.
- **Persona rules:** `docs/oneup/persona-proposal.md` (applied 2026-12-05; thresholds still need real-data calibration).
- **Local environment:** macOS, Node 24.22.1.

## Scope and dependencies

### In scope

- TypeScript CLI package and an `agent-wrapped` command in this repo, running on macOS, Linux, and Windows.
- Read local usage through `ccusage` (MIT). Do not reimplement agent log parsers.
- Default period: 2026-01-01 through the generation date in one report timezone, inclusive and capped at 2026-12-31.
- Compute:
  - total tokens,
  - API-equivalent spend,
  - top spend model and its share of spend,
  - top agent and its token/spend share,
  - active days,
  - sessions,
  - current streak and longest streak,
  - deterministic persona with a one-line description and up to two facts, following the activity rules in `docs/oneup/persona-proposal.md`,
  - cache read share for supporting stats.
- Write `wrapped.json` using an explicit aggregate-only schema (see contract sketch).
- Print a terminal summary of the same data, including a line that ccusage telemetry is disabled for this run.
- Flags:
  - `--out <path>` (default `./wrapped-2026.json`; creates missing parent directories; a directory path exits nonzero),
  - `--name <name>` and `--handle <handle>` (optional metadata; no prompt in this slice),
  - `--timezone <IANA>` (default host timezone; recorded in the snapshot),
  - `--ccusage <path>` override for the ccusage binary,
  - `--force` to replace an existing output file.
- Name/handle are trimmed; empty becomes `null`; control characters are rejected.
- Invalid IANA timezone, or a run before 2026-01-01, exits nonzero with a clear message.
- Empty data: friendly no-usage message, nonzero exit, no output file. Thin data still writes a `Your Year` snapshot with a `THIN_DATA` warning and a summary data note.
- Tests: aggregation, streak rules, persona determinism and fallback, snapshot schema, atomic writes, fixture end-to-end runs.

### Out of scope

- Cards, 9:16 story frames, PNGs, HTML preview, story player, share cards, gallery, website, upload, publish, share links.
- Accounts, auth, sync, database, moderation, public profiles, leaderboard.
- Interactive name/handle prompts; deferred to the front-end slice. This slice accepts flags only.
- Direct parsing of Claude/Codex/OpenCode/etc. logs; `ccusage` owns that.
- Cross-source model-label normalization; this slice records exact `modelName` strings.
- Merging snapshots across timezones or devices.
- Tokenmaxxing API, name, data, UI, or assets.
- Network calls, auto-downloads, and package installs during report generation.
- Annual generalization beyond 2026; trailing windows; multi-year comparisons.

### Invariants

1. **One calendar.** Daily and session reports use the same `period.start`, `period.end`, and IANA timezone. Both are recorded in the snapshot.
2. **Unknown is not zero.** A value is a number only when observed and complete. Unknown or incomplete values are `null` with a status and warning.
3. **Aggregates only.** The snapshot contains no raw report rows, prompts, file paths, project paths, session IDs, model request details, device data, or raw ccusage stderr. Identity is limited to the explicit `--name`/`--handle` flags.
4. **Deterministic.** Same period, timezone, ccusage version, and identity produce the same snapshot except `generatedAt`.
5. **No network.** Every `ccusage` invocation, including `--version`, passes `--offline`; report calls also use `--mode calculate`. The CLI sets `CCUSAGE_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` for the subprocess by default; the CLI has no HTTP client and never auto-downloads. It does not modify the user's global ccusage telemetry config. There is no CLI flag that re-enables ccusage telemetry in this slice.
6. **Atomic output.** Validate first, write to a temp file, then rename. A failed run leaves any previous snapshot untouched and removes the temp file.
7. **Honest persona.** A persona is always present. Thin data, or partial/unavailable spend, produces a low-confidence fallback or a non-spend rule, not a confident spend-based archetype.
8. **No phantom top model.** `topSpendModel` exists only when there is positive priced spend. Its `share` is model spend divided by total priced spend; `null` when total priced spend is 0.

### Dependencies and builder calls

- `ccusage` must be a pinned 20.x dependency or an explicit external binary. Bundling is preferred because `ccusage` is not on `PATH`. Do not download it during a run.
- Resolve the bundled `ccusage` package `bin` and run it through `node`, not a platform `.bin` shim. Explicit `.js`/`.mjs`/`.cjs` paths run through `node` and do not need an executable bit. `.cmd`/`.bat` shims are rejected with instructions; the bundled JS path is the supported Windows route.
- CI runs the suite on macOS, Linux, and Windows on Node 20 and 24.
- Every report call uses `--offline --mode calculate --timezone <iana> --since 20260101 --until <end>`. The daily call also uses `--by-agent` for the source summary. The `--version` probe also uses `--offline`.
- Capture ccusage stderr; never print it raw. Warnings are derived from JSON, not from stderr; never include paths or session IDs.
- Pass `CCUSAGE_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` in the subprocess environment on every run. This is the default and only behavior; do not add a telemetry opt-in flag. Do not run `ccusage telemetry disable`, which would write the user's global config.
- Session coverage is checked against the agents in the daily report and requires complete daily agent attribution. A daily agent with usage but no session rows makes `sessionsStatus` partial; an empty session report is not proof of zero. A source whose session rows cannot be proven to intersect the period is excluded and makes sessions partial. `sessions` is a number when coverage is complete; a proven lower bound when partial with at least one session; `null` when partial/unavailable with no proven count. `0` only when coverage is complete and explicitly proven.
- Package manager, test runner, and CLI framework are builder calls.
- The `wrapped.json` schema is the handoff contract; keep it small and stable.
- No renderer, font, browser, or HTTP client in this slice.
- Host timezone is read from `Intl.DateTimeFormat().resolvedOptions().timeZone`; if unavailable, use `UTC` and warn.

### Snapshot contract sketch

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-05T00:00:00.000Z",
  "period": {
    "start": "2026-01-01",
    "end": "2026-12-05",
    "timezone": "America/Los_Angeles"
  },
  "identity": { "name": null, "handle": null },
  "stats": {
    "totalTokens": 1240000000,
    "cacheReadShare": 0.62,
    "spendUsd": 12480,
    "spendStatus": "complete",
    "topSpendModel": { "model": "claude-opus-5-5", "spendUsd": 7612.8, "share": 0.61 },
    "topAgent": {
      "agent": "claude",
      "totalTokens": 720000000,
      "spendUsd": 7200,
      "tokenShare": 0.58,
      "spendShare": 0.58
    },
    "activeDays": 288,
    "activeWeeks": 38,
    "sessions": 5962,
    "sessionsStatus": "complete",
    "currentStreakDays": 53,
    "longestStreakDays": 106
  },
  "activity": [
    { "date": "2026-01-01", "totalTokens": 0 },
    { "date": "2026-01-02", "totalTokens": 1240000 }
  ],
  "persona": {
    "id": "switcher",
    "label": "The Switcher",
    "line": "You changed horses mid-year.",
    "facts": [
      "codex led January and February.",
      "claude led March and April."
    ],
    "confidence": "high"
  },
  "sources": [{ "agent": "claude", "totalTokens": 720000000, "spendUsd": 7200 }],
  "pricing": {
    "mode": "calculate",
    "offline": true,
    "unpricedModels": [],
    "estimatedModels": []
  },
  "warnings": [{ "code": "COST_ONLY_DAYS", "message": "1 day had cost but no tokens." }]
}
```

The `activity` array is abbreviated above; the real array has one entry per date in the period.

Status values:

- `spendStatus`: `complete` | `partial` | `unavailable`
- `sessionsStatus`: `complete` | `partial` | `unavailable`
- `sessions`: number when `complete`; number (proven lower bound) or `null` when `partial`; `null` when `unavailable`. An empty session report is partial, not zero, unless coverage is explicitly proven.
- `activity`: one entry for every date from `period.start` through `period.end`, zero-filled. `totalTokens` is the aggregate for that local date; no raw rows or per-agent details.
- `cacheReadShare`: global all-source cache reads / (fresh input + cache writes + cache reads), or `null` when the denominator is 0. Per-source scoping is deferred because ccusage does not expose counter reliability per source.
- `persona.line`: the one-line reveal; `persona.facts`: one or two facts behind the choice.
- `persona.confidence`: `high` for a qualifying persona; `low` for `your-year`.
- `topSpendModel.share`: model spend / total priced spend; `null` when total priced spend is 0.
- `topAgent` is the agent with the most tokens; ties by spend, then agent name. It is `null` when sources are incomplete or empty. `tokenShare` is `null` when `totalTokens` is 0. `spendShare` is the top agent's share of priced spend; when `spendStatus` is `partial`, it is the share of known-priced spend, not a mathematical bound on the true share. It is `null` when priced spend is 0.
- `sources[].spendUsd` is a lower bound when `spendStatus` is `partial`; `0` can mean the model had no price.
- `warnings[].code` is stable; `warnings[].message` never contains a path, session ID, or prompt. Expected codes: `UNPRICED_MODELS`, `PARTIAL_PRICING`, `SESSIONS_PARTIAL`, `SESSIONS_UNAVAILABLE`, `COST_ONLY_DAYS`, `THIN_DATA`, `PERSONA_FALLBACK`, `TIMEZONE_FALLBACK`, `SOURCES_PARTIAL`.

### Decisions

| Decision | Status | Notes |
|---|---|---|
| Persona calibration | Accepted for now | Draft thresholds ship; calibrate against real usage later |
| Working product/CLI name | Resolved | Package is `@project1of1/agent-wrapped`; command is `agent-wrapped` |
| Current-streak anchor | Accepted | Run ends at `period.end` or `period.end - 1`; otherwise 0 |
| Timezone default | Accepted | Host IANA timezone; `--timezone` override; recorded |
| Empty/low-data behavior | Resolved | Soft path: empty data gets a friendly error and no file; low data still produces `Your Year` with a `THIN_DATA` note |

## Behavior scenarios

All scenarios are **proposed** until the user approves the brief.

| Scenario | Given | When | Then | Source |
|---|---|---|---|---|
| Year boundary | Local timezone `America/Los_Angeles`; generated 2026-12-31 23:30 local; a session active 2026-12-31 and 2027-01-01 | CLI runs | `period.end` is 2026-12-31; unified rows expose only `lastActivity`, so a 2027 timestamp is not proof of 2026 activity. The session is excluded and `sessions` is `null`/partial unless another session is proven | This brief; ccusage session docs |
| Date line | Host timezone `Asia/Tokyo`; generated 2026-01-01 08:00 local; a session last active 2025-12-31 23:30 UTC | CLI runs | Both reports use `Asia/Tokyo`; the session's local date is 2026-01-01 and it counts once; snapshot records the timezone and end date | This brief |
| Mixed session coverage | Session rows lack timestamps, a daily row lacks agent attribution, or a source cannot be filtered to the period | CLI runs | `sessions` is `null` or a partial count; `sessionsStatus` is `partial`/`unavailable`; warning emitted | Review findings; ccusage session docs |
| All models unpriced | Tokens exist, every model is missing pricing, calculated cost is 0 | CLI runs | `spendUsd` is `null`; `spendStatus` is `unavailable`; `topSpendModel` is `null`; persona selection is unaffected by pricing; warning emitted | Review findings; ccusage cost modes |
| Partially priced | One priced model and one unpriced model | CLI runs | `spendUsd` is a lower bound; `spendStatus` is `partial`; top model comes from priced models; persona selection is unaffected by pricing; warning emitted | Review findings |
| Top agent | Two agents with different token totals; sources complete | CLI runs | `stats.topAgent` is the higher-token agent with token/spend shares; it is `null` when sources are incomplete | This brief |
| Cost-only day | A defensive fixture returns a day with positive cost and zero tokens | CLI runs | The day counts as active; `COST_ONLY_DAYS` warning emitted; normal calculate-mode output is not expected to contain this | Review findings |
| Empty sessions | A successful session report returns no rows while daily usage exists | CLI runs | `sessions: null`, `sessionsStatus: "partial"`, warning emitted; empty is not proof of zero | Review findings |
| Existing output | `--out` exists and `--force` is absent | CLI runs | Exit nonzero; existing file is unchanged; no temp file remains | Review findings |
| Write failure | Validation or rename fails | CLI runs | No partial output; previous file unchanged; temp removed | Review findings |
| Thin history | Fewer than 14 active days or fewer than 4 active weeks | CLI runs | Persona is `your-year`, confidence `low`, with the strongest observed fact; `THIN_DATA` warning and a friendly summary data note | Persona proposal; this brief |
| Activity series | Daily rows cover some dates; other dates have no usage | CLI writes snapshot | `activity` has one zero-filled entry per local date in the period | This brief |
| Persona order | A history matching more than one rule | CLI runs | The first rule in the proposal order wins: switcher, sprinter, loyalist, mixer, regular, your-year | Persona proposal |
| Persona boundaries | Tied monthly leader, incomplete agent data, several models on the same day | CLI runs | Switcher is skipped on tied or incomplete data; same-day models count once per date | Persona proposal |
| Streak tail | `period.end` is inactive, the day before is active | CLI runs | Current streak is the run ending on `period.end - 1`; if both days are inactive, it is 0 | This brief |
| Raw-data leak | Fixture contains `projectPath` and `sessionId`; ccusage stderr also contains a path | CLI writes snapshot | None of those strings appear in `wrapped.json` or terminal summary; only stable warning codes | This brief |
| Offline by default | Fake `ccusage` records its argv and environment; no telemetry flag is passed | CLI runs | Every call includes `--offline`; daily/session include `--mode calculate`; env includes `CCUSAGE_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1`; no HTTP request is made; global ccusage config is unchanged; no opt-in flag exists | Review findings; ccusage telemetry docs |
| Malformed session data | Daily data is valid; the session JSON is malformed or shape-invalid | CLI runs | Exit 0; snapshot is written with `sessions: null`, `sessionsStatus: "unavailable"`, and a warning | Review findings |
| Empty data | No usage rows in the period | CLI runs | Friendly no-usage message with next steps; nonzero exit; no output file | This brief |

## Acceptance and verification

1. `agent-wrapped --out ./wrapped.json` exits 0, prints a readable summary, and writes a snapshot that validates against the schema.
2. `wrapped.json` reconciles with ccusage under the same period and timezone:
   - totalTokens equals the sum of daily `totalTokens`;
   - spend equals the sum of daily calculated `totalCost` when `spendStatus` is complete, or is a lower bound when partial;
   - `spendStatus: unavailable` means `spendUsd` and `topSpendModel` are `null`;
   - top spend model is the highest summed `modelBreakdowns[].cost`, ties broken by model label ascending, and only when priced spend is positive;
   - `topSpendModel.share` is model spend divided by total priced spend, or `null` when total priced spend is 0;
   - active days equals the number of dates with positive tokens or cost;
   - sessions is the number of distinct `(agent, session ID)` rows in the period when coverage is complete; a proven lower bound when partial with at least one session; or `null` when partial/unavailable with no proven count. An empty report is not treated as zero;
   - current and longest streaks follow the defined rules.
3. The snapshot contains schema version, period, timezone, generatedAt, all seven stats, `topAgent`, `cacheReadShare`, the daily activity series, status values, persona line and facts, identity from flags (or null), source summary, pricing metadata, and warnings.
4. No cards, PNGs, HTML, story player, share links, upload, or network calls are produced or made. Every ccusage invocation, including `--version`, is offline; report calls use calculate-mode; the subprocess env disables ccusage telemetry by default; no opt-in flag exists; no package is downloaded during a run; the user's global ccusage config is unchanged.
5. No tokenmaxxing name, API, data, or asset appears in shipped code or generated output. Docs may cite it as a reference.
6. Persona is deterministic and follows the activity rules in `docs/oneup/persona-proposal.md`: first match wins; qualifying personas use `confidence: "high"`; `your-year` uses `low`. Pricing and cache share do not affect the label.
7. Empty, unreadable, or malformed **daily** JSON produces a clear error, nonzero exit, and no output file. A session report failure (nonzero exit, empty, malformed, or shape-invalid JSON) degrades to `sessions: null`, `sessionsStatus: "unavailable"`, writes the snapshot, and exits 0 with a warning.
8. An existing `--out` file is preserved unless `--force` is passed. A directory path exits nonzero. Missing parent directories are created. Failed validation or writing leaves no partial file.
9. Raw fixture fields such as `projectPath` and `sessionId`, and raw ccusage stderr, never appear in the snapshot or terminal summary.
10. `--name`/`--handle` are trimmed; empty becomes `null`; control characters are rejected. An invalid timezone, a run before 2026-01-01, a missing ccusage binary, or a ccusage version outside 20.x exits nonzero with a clear message. The built bin is executable and runs through an npm-style symlink.
11. The CLI works without a TTY and never blocks on a prompt.
12. Unit tests and the fixture end-to-end tests pass, including the year-boundary, date-line, mixed-coverage, mixed-attribution, empty-session, malformed-session, all-unpriced, top-agent selection/tie-breaks/shares, cost-only, existing-output, write-failure, raw-leak, offline/version, symlink, default-output, determinism, timezone-fallback, and streak-tail scenarios, plus the persona rules and boundaries (switcher, sprinter, loyalist, mixer, regular, your-year, thin history, tied leader, incomplete agent data, same-day models).
13. The bundled ccusage resolves to its JS bin and runs through `node` on every platform. Explicit JS paths run without an executable bit; `.cmd`/`.bat` shims fail with instructions. The CI workflow covers macOS, Linux, and Windows on Node 20 and 24; local macOS is verified and CI results are pending until pushed.
14. The packaged command and help text are branded `agent-wrapped`; the terminal summary header displays `Agent Wrapped`.
15. Low data still writes a `Your Year` snapshot, emits `THIN_DATA`, and prints a friendly data note; no usage produces a clear next-step error and no file.

## Completion evidence

**Result:** `agent-wrapped` CLI core implemented in `src/`, built to `dist/`, with tests in `test/`. Uncommitted working tree at `/Users/migspaws/Developer/personal/llm-wrapped` (folder name unchanged), inspected 2026-12-05. First product change remains `package.json`/`tsconfig.json`.

**Review 1 — fresh independent reviewer, 2026-12-05**

Verdict: `Fixes required`. Reviewer did not produce the implementation; no real logs or live network capture were used. Findings:

1. Packaged bin silently no-oped through an npm-style symlink; `dist/cli.js` was not executable.
2. Partial pricing still allowed the spend-based persona.
3. Session coverage ignored incomplete daily agent attribution.
4. Unverifiable coverage emitted `sessions: 0`, and the schema rejected the honest `null` partial state.
5. The `ccusage --version` probe omitted `--offline`.
6. Malformed session JSON was swallowed while shape-invalid session JSON was fatal.
7. Agreed scenarios lacked tests: symlink bin, date line, mixed attribution, partial-pricing persona, malformed session, offline version, summary telemetry, default output, determinism, timezone fallback.

**Fix evidence**

- **1:** `src/cli.ts` now resolves `process.argv[1]` with `realpathSync`; `scripts/make-executable.mjs` chmods `dist/cli.js`; a symlink E2E test runs the built command.
- **2:** `src/persona.ts` uses the dominant-model rule only when `spendStatus === "complete"`; partial-pricing test added.
- **3:** `src/compute.ts` requires complete daily agent attribution for `sessionsStatus: "complete"`; mixed-attribution test added.
- **4:** `src/compute.ts` returns `sessions: null` when partial coverage has no proven session; `src/snapshot.ts` allows `null` for partial; cross-year and missing-timestamp tests assert it. The brief rule is now: number when complete; proven lower bound when partial; `null` when no count is proven.
- **5:** `src/ccusage.ts` passes `--offline` to `--version`; E2E asserts every logged invocation is offline.
- **6:** `src/cli.ts` catches session parse failures and degrades to `sessions: null`/`unavailable`; E2E covers malformed and shape-invalid session JSON. Daily JSON remains fatal.
- **7:** Added date-line, symlink, default-output, malformed-session, offline-version, summary-telemetry, deterministic-snapshot, timezone-fallback, partial-pricing-persona, mixed-attribution, and missing-timestamp tests.

**Commands actually run**

- `npm test` — 5 test files, 50 tests passed.
- `npm run build` — `tsc` completed; `dist/cli.js` mode is executable.
- `./node_modules/.bin/ccusage --version --offline` — printed `ccusage 20.1.2`.
- Symlinked `dist/cli.js --help` — printed usage and exited 0.
- Deterministic reconciliation: captured `ccusage daily`/`session` JSON replayed through the CLI — totalTokens diff `0`, totalCost diff `0`, sessions `737` vs `737` (`complete`), top model identical. Personal values are omitted from this document.
- Live smoke run — exit 0, summary printed, `ccusage telemetry: disabled for this run`.
- `git status` — working tree remains uncommitted; no commit exists.

**Acceptance**

| Criterion | Check | Result |
|---|---|---|
| 1. Snapshot, summary, packaged bin | `test/write.test.ts`, E2E, symlink E2E, live smoke run | Passed |
| 2. Reconciles with ccusage | Deterministic replay vs snapshot | Exact match (diff 0) |
| 3. Snapshot fields | Schema validation + E2E JSON inspection | Passed |
| 4. No front-end/network/auto-download | Code inspection; all-invocation offline E2E; bundled dependency | Passed; no live packet capture |
| 5. No tokenmaxxing in shipped code/output | E2E output assertion; docs only cite it as reference | Passed |
| 6. Persona deterministic/fallback | Persona tests, partial-pricing test, compute integration | Passed |
| 7. Empty/unreadable/malformed data | Daily fatal; session graceful; E2E tests | Passed |
| 8. Atomic output/force/directory/parents | `test/write.test.ts`, E2E | Passed |
| 9. Raw paths/session IDs/stderr absent | Compute test and E2E raw-leak test | Passed |
| 10. Identity/timezone/ccusage validation and bin | E2E tests, time tests, symlink test | Passed |
| 11. No TTY blocking | E2E runs without a TTY and completes | Passed |
| 12. Unit + fixture E2E | `npm test` | 50 passed |

**Known gaps and open decisions**

- Persona thresholds still need real-data calibration per `docs/oneup/persona-proposal.md`; the rules themselves are applied. Current-streak anchor, host-timezone default, working name, and the empty-session interpretation remain proposed defaults pending user approval. None blocks the CLI contract.
- Offline behavior is verified by argv/env and the upstream `--offline` guarantee, not by a live packet capture.
- `sources[].spendUsd` is a lower bound when top-level spend is partial; this is documented in the contract.
- Cards, story frames, PNGs, HTML preview, gallery, and publish remain deferred.
- Windows was not tested.

**Review 2 — targeted re-review by the same fresh independent reviewer, 2026-12-05**

Verdict: `Ready for founder review`.

Verified: the seven prior findings are fixed; `npm test` passes 50/50; the built bin works through an npm-style symlink and writes a snapshot; all three ccusage invocations are offline; daily/session use calculate-mode; malformed and shape-invalid session JSON degrade with a warning while malformed daily JSON remains fatal; partial-pricing persona no longer uses spend; session completion requires complete daily attribution; `sessions: null` is allowed for partial coverage; the previously missing tests are present.

Remaining limitations: no live network capture or global-config diff; the real-data reconciliation was not independently reproduced (the fixture path and captured-data replay are verified); Windows was not tested; the schema still accepts a hand-authored `sessions: 0` with `sessionsStatus: "partial"` even though compute never emits it (non-blocking; the writer path only receives compute output).

Open product decisions: persona names/thresholds, current-streak anchor, host-timezone default, working name, and the empty-session interpretation.

**Additive change — `stats.topAgent` (2026-12-05)**

- Added `stats.topAgent`: `{ agent, totalTokens, spendUsd, tokenShare, spendShare }`, or `null` when sources are incomplete/empty. It is the agent with the most tokens; ties break by spend, then name. `spendShare` is the share of priced spend, not a mathematical bound on the true share when pricing is partial.
- Added the summary line, schema validation, compute logic, and tests for selection, spend tie-break, name tie-break, partial-spend share, zero-token share, empty sources, and null-on-incomplete-sources.
- `npm test` — 6 test files, 56 tests passed.
- Real run — summary now includes `Top agent opencode · 92% of tokens`; snapshot contains the topAgent object.
- Review 3 (same fresh reviewer) returned `Fixes required` for five test/documentation gaps: partial-spend share assert, name tie-break, zero-token `tokenShare`, empty-source null, and summary value. All five are fixed and covered above; targeted re-review is pending.

**Cross-platform change (2026-12-05)**

- `src/ccusage.ts` resolves the bundled `ccusage` package `bin` and runs it through `node`, so npm’s Unix symlink or Windows `.cmd` shim is not required. Explicit `.js`/`.mjs`/`.cjs` paths run through `node` and do not need an executable bit. `.cmd`/`.bat` shims are rejected with instructions; PATH fallback looks for `ccusage.exe` on Windows.
- `test/ccusage.test.ts` verifies the bundled resolution is `node <ccusage/src/cli.js>`, explicit non-executable JS runs through Node, `.cmd`/`.bat` is rejected, and a missing binary fails.
- `.github/workflows/ci.yml` runs `npm ci && npm test` on macOS, Ubuntu, and Windows on Node 20 and 24.
- Local macOS: 56/56 tests pass; `resolveCcusage()` returns `node` plus the package’s `src/cli.js`; real run writes the snapshot. Linux and Windows CI results are pending until the workflow is pushed.
- `package.json` declares Node `>=20`; `.gitignore` excludes `.superpowers/`, `node_modules/`, `dist/`, `coverage/`, and `.DS_Store`. The `docs/oneup/` brief and persona proposal remain tracked.

**Review 4 — platform fixes, same fresh reviewer, 2026-12-05**

Verdict: `Fixes required` for one repo-hygiene finding only. The platform code itself was verified: explicit mode-0644 `.mjs` works through Node, `.cmd`/`.bat` are rejected with instructions, bundled resolution and CI matrix are correct, and `npm test` passes 56/56.

The finding was that `.gitignore` contained a broad `oneup/` pattern, so `docs/oneup/` would have been excluded from a commit. Fixed by removing that pattern; `git check-ignore` now returns nothing for the brief and persona proposal. `.gitignore` now excludes only `.superpowers/`, `node_modules/`, `dist/`, `coverage/`, and `.DS_Store`. The brief and persona docs are tracked. Targeted re-review of this fix is pending.

**Review 5 — final targeted `.gitignore` re-review, same fresh reviewer, 2026-12-05**

Verdict: `Ready for founder review`. No concrete findings remain.

Verified: `.gitignore` contains only `.superpowers/`, `node_modules/`, `dist/`, `coverage/`, and `.DS_Store`; the brief and persona docs are no longer ignored; the brief description matches; `npm test` passes 56/56.

Remaining limitation: the repository has no commit yet, so `docs/oneup/` remains untracked until the first commit. Linux and Windows CI execution is pending. No real local usage or live network capture was used by the reviewer.

**Persona revision — 2026-12-05**

- Replaced the earlier persona classifier with the activity rules in `docs/oneup/persona-proposal.md`: `switcher`, `sprinter`, `loyalist`, `mixer`, `regular`, and `your-year`, first match wins.
- Persona selection now uses active dates, Monday–Sunday weeks, calendar months, distinct agent dates, and distinct model dates. Pricing and cache share do not affect the label.
- Added `persona.line` and `persona.facts` (one or two), removed `persona.explanation`, and added `stats.cacheReadShare`.
- Cache share uses a global all-source ratio: cache reads / (fresh input + cache writes + cache reads); the summary displays it as “% of recorded input.” The proposal now records why per-source scoping is deferred.
- Added tests for switcher, incomplete agent data, tied monthly leaders, sprinter, loyalist, mixer, regular (including one regular harness and three one-off harnesses), your-year, thin-by-days, thin-by-weeks, missing-month switch, no-rule fallback, several models on the same day, cache-share formula, and zero-denominator cache share.
- `npm test` — 6 test files, 62 tests passed.
- Real run — persona is `The Mixer` with four models across four months; cache share is 97% of recorded input.

**Persona review fixes — 2026-12-05**

Review 6 (same fresh reviewer) returned `Fixes required` for three gaps:

1. **Agent attribution completeness.** `source.complete` now checks that every agent named in `metadata.agents` has a matching `agents` row, not merely that the array is non-empty. A compute-level integration test uses metadata for two agents while each row’s breakdown contains only the leader; the persona must not become `switcher` and `SOURCES_PARTIAL` is emitted.
2. **Cache-share scope.** The proposal said to scope to sources with comparable counters, but the ccusage JSON does not expose counter reliability. The implementation and proposal now explicitly define `cacheReadShare` as a global all-source ratio, with per-source scoping deferred. Tests cover the formula and the zero-denominator `null`.
3. **Coverage/docs.** Added the `<4 active weeks` Your Year case and a missing-month switcher case; updated the proposal’s stale “explanation” wording to `line`/`facts`.

`npm test` passes 62/62; the real run still produces `The Mixer` and 97% cache share.

**Review 7 — persona fixes, same fresh reviewer, 2026-12-05**

Verdict: `Ready for founder review`. No concrete remaining defect found in the three fixes. The reviewer independently recomputed the incomplete-agent pipeline (persona `loyalist`, not `switcher`, with `SOURCES_PARTIAL`), confirmed the global cache-share amendment and tests, and verified the `<4 active weeks` and missing-month cases.

Remaining limitations: Linux/Windows CI execution is pending; no real local usage or live network capture was used by the reviewer; per-source cache scoping is explicitly deferred; persona thresholds still need real-data calibration.

**Rebrand — 2026-12-05**

- Package name is `@project1of1/agent-wrapped`; bin and help text remain `agent-wrapped` and the terminal summary header displays `Agent Wrapped`. The repo folder remains `llm-wrapped`; `package-lock.json` was regenerated.
- `llm-wrapped` is already taken on npm (v1.2.0); `agent-wrapped` is available.
- `npm test` — 7 test files, 65 tests passed. `agent-wrapped --help` and the real run use the new name.
- The persona brand-systems text was updated to Agent Wrapped; the generated PNGs still carry the old name and need regeneration before publishing.
- Review 7’s `Ready for founder review` verdict covers the pre-rebrand state.

**Thin and empty data — 2026-12-05**

- Empty data: exits nonzero with “No local agent usage found for 2026-01-01 through … Run an agent, then try again. If your logs live elsewhere, set the agent data environment variables or pass --ccusage.” No snapshot is written.
- Thin data: still writes a `Your Year` snapshot. Added `stats.activeWeeks`, a `THIN_DATA` warning, and a summary data note: “Not enough activity for a full recap yet: 3 active days across 1 week. Showing Your Year.”
- `THIN_DATA` is the visible summary note; the snapshot keeps the warning for the card. Other warnings remain in the summary list.
- Tests cover the empty message and the thin-data note; `npm test` passes 65/65.

**Review 8 — rebrand and thin/empty data, same fresh reviewer, 2026-12-05**

Verdict: `Fixes required`. Three findings, now fixed:

1. **Grammar.** Persisted Your Year facts and the summary streak line now pluralize: `1 recorded day`, `1 active day`, `1 day · longest 1`; the no-agent/no-model fallback uses `1 active day`. Added `test/summary.test.ts` for one/zero/multi-day streaks and a persona test for one-day model-only and empty fallbacks.
2. **Header wording.** The terminal header intentionally displays the title-case brand `Agent Wrapped`; the brief now says so and the E2E test asserts `Agent Wrapped ·`.
3. **Stale brief line.** The founder-decisions line records empty/low-data behavior as resolved with the soft path.

`npm test` passes 65/65. The one-day thin fixture prints `Streak 0 days · longest 1`; a synthetic current-streak-1 snapshot prints `1 day · longest 1`.

**Review 9 — three fixes, same fresh reviewer, 2026-12-05**

Verdict: `Ready for founder review`. No concrete remaining findings. Verified pluralization (1/0/2-day streaks and Your Year facts), the intentional title-case `Agent Wrapped` header, the resolved empty/low-data decision, empty/thin fake-fixture behavior, and the rebrand.

Remaining limitations: Linux/Windows CI execution is pending; no real local usage or live network capture was used; per-source cache sharing is deferred; persona thresholds still need real-data calibration; generated persona PNGs are stale.

**Review 10 — Ponytail self-review of the current tree, 2026-12-05**

Verdict: `Fixes required` at review time; all five findings are now fixed and verified.

1. **Concurrent write race.** Two no-force writes to the same new path both succeeded; the second silently replaced the first. No-force writes now create a hard link from the temp file to the destination, which fails atomically if the destination exists; `--force` still renames. Added a concurrent-write test. Verified: one write succeeds and the other reports “Output file already exists.”
2. **Empty session report treated as complete zero.** A one-agent daily report with `session: []` produced `0 (complete)`. Empty is now partial with `sessions: null` and `SESSIONS_PARTIAL`; the old test now locks the conservative behavior. Brief scenarios and the contract updated.
3. **Fixed timezone offsets slipped through.** Node 24 accepts `+05:30`, but bundled ccusage rejects it. Requested offsets are now rejected before launch with the IANA message; a fixed-offset host timezone falls back to UTC with `TIMEZONE_FALLBACK`. Tests cover both paths; the CLI exits 1 with “Invalid IANA timezone: +05:30.”
4. **The Regular overstated coverage.** “100% of the weeks in your year” actually measured the span between the first and last active week. The fact now says “between your first and last active week,” with a test assertion.
5. **Default snapshot not ignored.** Added `/wrapped-2026.json` to `.gitignore`; `git check-ignore` confirms it.

`npm test` passes 67/67. The empty-session probe returns `null partial [SESSIONS_PARTIAL, THIN_DATA]`; the concurrency probe leaves exactly one successful write; `--force` still replaces.

**Review 11 — host timezone fix, same fresh reviewer, 2026-12-05**

Verdict: `Ready for founder review`. The reviewer confirmed the requested-offset rejection, the mocked `+05:30` host fallback to UTC with `TIMEZONE_FALLBACK`, the new test, and the brief record. `npm test` passes 67/67.

Remaining limitations: Linux/Windows CI is pending; no real local usage or live network capture was used; per-source cache sharing is deferred; persona thresholds still need calibration; generated PNGs are stale. The reviewer suggested the fallback copy mention an unsupported host as well; the message now says “unavailable or unsupported.”

**Activity series — 2026-12-05**

- Added `activity[]` to the snapshot: one entry per local date from `period.start` through `period.end`, zero-filled, with `date` and `totalTokens`.
- This is the handoff the front-end needs for an offline activity heatmap; it never reads ccusage.
- Compute test checks the 31-day January window, the leading zero day, and two daily totals. E2E checks the first/last dates and the active date value. The summary snapshot fixture includes the field.
- A local run validated the series against the active-day count; personal totals are not recorded here.
- `npm test` passes 67/67.

**Review 12 — activity series, same fresh reviewer, 2026-12-05**

Verdict: `Ready for founder review`. No concrete findings. The reviewer verified the strict schema, per-date aggregation, inclusive zero-fill boundaries, tests, and docs. It noted that the schema validates each entry but not full-period length/order; the producer and tests enforce that. The sketch note now marks the array as abbreviated.

Remaining limitations: Linux/Windows CI is pending; no real local usage or generated snapshot was read by the reviewer; per-source cache sharing and persona calibration remain deferred.

**README — 2026-12-05**

- Added `README.md` covering purpose, privacy, requirements, options, snapshot shape, metric caveats, development, and scope.
- It avoids internal persona rules and personal results; it ships in the npm package automatically (`npm pack --dry-run` confirms).

**Additive change — Sprinter Board fields (2026-12-05)**

- Added `stats.busiestWeeks` (top three Monday-start weeks, `{ start, end, activeDays }`) and `stats.topModels` (top five models by distinct active days, `{ model, activeDays }`).
- These expose the peak-share and model-day evidence The Sprinter Board needs; the snapshot remains aggregate-only.
- `npm test` — 7 files, 68 tests passed.

**Founder acceptance:** decisions accepted — name, persona calibration, streak anchor, timezone, and soft empty/low-data path. Final result acceptance pending.

**Next action:** founder acceptance, first commit, and the deferred front-end/cards slice.

**Update — interactive recap flow (2026-12-06)**

- In a terminal, the CLI now asks for an optional name and opens the local viewer after writing the snapshot.
- Piped and CI runs remain non-interactive: no prompt and no viewer unless `--view` is passed.
- `--no-view` keeps a terminal run summary-only; `--name` skips the prompt.

**Update — GitHub identity and one-name cards (2026-12-06)**

- A terminal run reads only login names from the local GitHub CLI config (`hosts.yml`) and offers them as card names. Tokens are ignored; no `gh` subprocess or network call is made.
- Identity is a single `name`: the GitHub login without `@`, or a typed name. The `--handle` flag is removed.
- Legacy snapshots with `identity.handle` still open; cards fall back to it only when `name` is empty and never render both.
- New snapshots keep `handle: null` so viewer versions from 0.1.x still accept them.
