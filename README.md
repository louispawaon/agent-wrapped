# Agent Wrapped

A local, private year-in-review for coding-agent usage.

Agent Wrapped reads the usage records your coding agents already keep on disk, summarizes your 2026, and writes an aggregate JSON snapshot you can use for cards, charts, or your own tools. Nothing is uploaded.

**Status:** 0.2.0, early pre-release. Run it with `npx @project1of1/agent-wrapped`.

**Website:** https://wrapped.project1of1.com

## What it does

- Reads local usage through [`ccusage`](https://ccusage.com), covering the agents it supports, including Claude Code, Codex, and OpenCode.
- Summarizes total tokens, API-equivalent spend, top model, top agent, active days and weeks, sessions, streaks, cache share, and a short recap line.
- Writes a zero-filled activity series: one token total per day for the whole period, ready for a heatmap.
- Produces a strict, aggregate-only `wrapped-2026.json`.
- Plays the result as a local, animated opener plus a seven-card recap in your browser, in the persona set the snapshot matches, and exports the final card as a 1080×1920 PNG.
- Runs offline. Every `ccusage` call uses `--offline`; telemetry is disabled for the subprocess. The CLI has no HTTP client and never uploads anything.

## Privacy

The snapshot contains aggregates only. It does not contain prompt or response text, file paths, project names, session IDs, model request details, or raw `ccusage` output. The only identity field is the optional name (entered at the prompt or passed with `--name`).

In a terminal, Agent Wrapped reads only the login names from your local GitHub CLI config to offer them as card names. It ignores tokens, does not call GitHub, and never uploads the config or the snapshot.

Your agent logs stay on your machine. Agent Wrapped does not modify your global `ccusage` config and has no telemetry opt-in.

## Requirements

- Node.js 20 or newer
- Local agent logs that `ccusage` can read
- macOS, Linux, or Windows

No separate `ccusage` install is needed: it is a pinned dependency. You can override it with `--ccusage` or the `CCUSAGE_BIN` environment variable.

## Usage

Run it without installing:

```sh
npx @project1of1/agent-wrapped
```

From a source checkout:

```sh
npm ci
npm run build
node dist/cli.js
```

The default output is `./wrapped-2026.json`. In a terminal, the run reads the login names from your local GitHub CLI config, lets you pick one or type a different name, prints a summary, and opens the local viewer with your cards.

### Options

| Option | Description |
|---|---|
| `--out <path>` | Output path. Default: `./wrapped-2026.json`. Missing parent directories are created. |
| `--name <name>` | Name on your cards. Skips the identity prompt. |
| `--timezone <IANA>` | Report timezone. Default: the host timezone. Recorded in the snapshot. |
| `--ccusage <path>` | Path to a `ccusage` 20.x JS binary or executable. |
| `--force` | Replace an existing output file. |
| `--view` | Open the local viewer even in a non-interactive run. |
| `--no-view` | Skip the local viewer in a terminal run. |
| `--help` | Show help. |

In a terminal, the CLI offers local GitHub logins and an optional name, then opens the viewer after writing the snapshot. Pass `--name` to skip the identity prompt. Piped and CI runs never prompt and never open the viewer unless `--view` is passed.

### Viewer

Run the viewer against a snapshot:

```sh
node dist/cli.js view --out ./wrapped-2026.json
```

Or generate and open in one step:

```sh
node dist/cli.js --view
```

In a terminal, `node dist/cli.js` and `npx @project1of1/agent-wrapped` already open the viewer after writing. Add `--no-view` to keep the run summary-only. If `wrapped-2026.json` already exists, use `node dist/cli.js view` to open it, or add `--force` to regenerate first. The viewer starts on `127.0.0.1`, opens your browser, and never uploads the snapshot. Swipe or scroll through the universal opener and the seven-card set. Each card runs a GSAP timeline: the background settles and drifts, the seam draws, the instrument marks move, the numbers count up, and the facts and stats attach. On the final card, **Save card** downloads a 1080×1920 PNG and **Share card** opens the native share sheet with the PNG; where file sharing is unavailable it copies the image to the clipboard, then falls back to a download. Reduced motion freezes the cards and the opener.

The viewer also accepts a dropped `wrapped-2026.json` when it is opened without a local snapshot.

Viewer options:

| Option | Description |
|---|---|
| `--out <path>` | Snapshot to read. Default: `./wrapped-2026.json`. |
| `--port <n>` | Local port. Default: a random port. |
| `--no-open` | Print the URL without opening a browser. |
| `--help` | Show viewer help. |

### Music

The viewer plays an original 115 BPM tech-house bed — sparse pluck hook, rolling filtered bass and offbeat chord stabs — generated from code rather than sampled: `scripts/theme.mjs` renders 64 bars in A# minor, and `scripts/make-theme.mjs` encodes it to `web/public/music/agent-wrapped-2026.mp3`. There is no third-party sample, track, or credit. Audio starts on the first click, tap, or key press, loops for the whole slideshow, and pauses while the tab is hidden; **Music on/off** mutes it.

Regenerate the MP3 (requires `ffmpeg`):

```sh
npm run theme
```

### Persona demo snapshots

The `demo/` directory is a local-only, gitignored fixture set for every persona, chosen to stress the cards rather than to describe a real person: a 42-character name, a 30-character agent, a 54-character model, five rows in some sets and one in others, zero and unavailable pricing, 0% and 97% cache, and a one-active-week year.

Regenerate them after a build:

```sh
node scripts/make-demo-snapshots.mjs
```

Open one:

```sh
node dist/cli.js view --out demo/switcher.json
```

The six sets are `switcher`, `regular`, `loyalist`, `sprinter`, `mixer`, and `your-year`. `demo/mixer.json` is the worst-case Mixer fixture; the real Mixer snapshot on this machine remains `wrapped-2026.json`. The demo files are local fixtures, not published data, and are gitignored.

This build ships all six persona sets: **The Switcher**, **The Regular**, **The Mixer**, **The Loyalist**, **The Sprinter**, and **Your Year**. Your Year reuses the Regular ledger on warm paper when no stronger persona qualifies. The square 1080×1080 recap and share links are not included yet.

## Example output

Abridged:

```text
Agent Wrapped · 2026-01-01 → 2026-12-05 · America/Los_Angeles

  Tokens        1.24B
  Cache share   62% of recorded input
  Spend         $1,248.00 (complete)
  Top model     claude-opus-5-5 · 61% of priced spend
  Top agent     claude · 58% of tokens
  Active days   288
  Sessions      5,962 (complete)
  Streak        53 days · longest 106
  Agents        claude, codex

  ccusage telemetry: disabled for this run
  Written to /path/to/wrapped-2026.json
```

## Snapshot shape

The snapshot is deliberately small and stable. Abridged example:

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
    "spendUsd": 1248,
    "spendStatus": "complete",
    "topSpendModel": {
      "model": "claude-opus-5-5",
      "spendUsd": 761.28,
      "share": 0.61
    },
    "topAgent": {
      "agent": "claude",
      "totalTokens": 720000000,
      "spendUsd": 720,
      "tokenShare": 0.58,
      "spendShare": 0.58
    },
    "activeDays": 288,
    "activeWeeks": 38,
    "sessions": 5962,
    "sessionsStatus": "complete",
    "currentStreakDays": 53,
    "longestStreakDays": 106,
    "busiestWeeks": [
      { "start": "2026-11-30", "end": "2026-12-06", "activeDays": 6 }
    ],
    "topModels": [
      { "model": "claude-opus-5-5", "activeDays": 88 }
    ]
  },
  "activity": [
    { "date": "2026-01-01", "totalTokens": 0 },
    { "date": "2026-01-02", "totalTokens": 1240000 }
  ],
  "sources": [
    { "agent": "claude", "totalTokens": 720000000, "spendUsd": 720, "activeDays": 231 }
  ],
  "pricing": {
    "mode": "calculate",
    "offline": true,
    "unpricedModels": [],
    "estimatedModels": []
  },
  "warnings": []
}
```

The real `activity` array has one entry for every date from `period.start` through `period.end`, zero-filled. New snapshots keep `handle` as `null` so 0.1.x viewers still accept them; cards use `name` only.

## Reading the numbers

- **Spend** is an API-equivalent estimate from `ccusage`, not your actual bill. When some models have no pricing, spend is a lower bound and `spendStatus` is `partial`; when no priced usage exists, it is `unavailable` with `spendUsd: null`.
- **Sessions** are reported only when coverage is proven. Empty or unprovable session reports become `partial` or `unavailable`, never a confident zero.
- **Cache share** is cache reads divided by fresh input plus cache writes plus cache reads, across all sources.
- **Busiest weeks** are the three Monday-start weeks with the most active days, ties broken by week start. **Top models** are the five models with the most distinct active days, ties broken by model name. These are the Sprinter's peak-share and model-day inputs. **Source active days** count distinct dates with recorded tokens for each agent; they overlap when agents ran on the same day.
- **Activity** shows recorded local usage. A zero means no record for that date, not proof that no agent ran.
- **Low history** still produces a snapshot, with a warning and a data note. No usage at all exits with a clear message and writes no file.

## Development

```sh
npm ci
npm test
npm run build
npm run dev:web
```

`npm test` type-checks the CLI and runs the core suite. `npm run build` builds the CLI and the viewer into `dist/`. `npm run dev:web` serves the viewer from the local snapshot. The CI workflow covers macOS, Ubuntu, and Windows on Node 20 and 24.

### Public website

The public-facing landing page lives in `site/` and builds separately from the CLI viewer:

```sh
npm run dev:site      # local preview
npm run build:site    # static output in dist-site/
npm run preview:site  # serve the built site
npm run check:site    # browser checks against the built site
```

The site imports the checked-in demo fixture at `site/src/data/public-demo.json`; it does not read the local snapshot or start the CLI server. `dist-site/` is not included in the npm package.

## Scope

This slice includes the CLI data engine and a local viewer for all six persona sets: the universal opener, seven animated 9:16 cards per set, and a 1080×1920 PNG export. The square 1080×1080 recap, share links, accounts, publishing, and a sub-360 responsive card layout are not included yet.

## License

MIT. The bundled fonts are licensed separately under SIL OFL 1.1; see `THIRD_PARTY_NOTICES.md` in the package.
