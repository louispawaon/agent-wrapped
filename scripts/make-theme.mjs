import { spawnSync } from "node:child_process";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { BARS, BPM, encodeWav, renderTheme } from "./theme.mjs";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "web/public/music/agent-wrapped-2026.mp3" },
    bars: { type: "string" },
    bitrate: { type: "string", default: "160k" },
  },
});

const bars = values.bars === undefined ? BARS : Number(values.bars);
if (!Number.isInteger(bars) || bars < 1) {
  console.error("--bars must be a positive integer.");
  process.exit(1);
}

const out = resolve(values.out);
const wavPath = join(tmpdir(), `agent-wrapped-theme-${process.pid}.wav`);

console.log(`Rendering ${bars} bars at ${BPM} BPM…`);
const started = Date.now();
const { left, right, sampleRate, stats } = renderTheme({ bars });
const wav = encodeWav(left, right, sampleRate);
await writeFile(wavPath, wav);

try {
  await mkdir(dirname(out), { recursive: true });
  const encoded = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      wavPath,
      "-codec:a",
      "libmp3lame",
      "-b:a",
      values.bitrate,
      "-ar",
      String(sampleRate),
      "-ac",
      "2",
      "-id3v2_version",
      "3",
      "-metadata",
      "title=Agent Wrapped 2026",
      "-metadata",
      "artist=Agent Wrapped",
      "-metadata",
      "comment=Original track generated in-repo; no third-party samples.",
      out,
    ],
    { stdio: "inherit" },
  );
  if (encoded.error !== undefined) {
    throw new Error(`ffmpeg is required to encode the MP3: ${encoded.error.message}`);
  }
  if (encoded.status !== 0) {
    throw new Error(`ffmpeg exited with status ${encoded.status}.`);
  }

  const info = await stat(out);
  const seconds = left.length / sampleRate;
  console.log(
    [
      `done in ${((Date.now() - started) / 1000).toFixed(1)}s`,
      `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`,
      `peak ${stats.peakDb.toFixed(1)} dBFS`,
      `RMS ${stats.rmsDb.toFixed(1)} dBFS`,
      `${(info.size / 1024 / 1024).toFixed(2)} MB`,
      out,
    ].join(" · "),
  );
} finally {
  await rm(wavPath, { force: true });
}
