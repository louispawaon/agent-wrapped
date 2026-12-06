import { describe, expect, it } from "vitest";

import { encodeWav, renderTheme } from "./theme.mjs";

function hash(samples) {
  let value = 2166136261;
  for (let i = 0; i < samples.length; i++) {
    value ^= Math.round(samples[i] * 1e6);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

describe("theme", () => {
  it("renders deterministic, finite, mono-compatible audio", () => {
    const options = { bars: 8, sampleRate: 22050, seed: 42 };
    const first = renderTheme(options);
    const second = renderTheme(options);

    expect(first.left.length).toBe(Math.round((8 * 4 * 60 * 22050) / 115));
    expect(first.right.length).toBe(first.left.length);
    expect(hash(first.left)).toBe(hash(second.left));
    expect(hash(first.right)).toBe(hash(second.right));

    let peak = 0;
    let energy = 0;
    let monoEnergy = 0;
    let nonFinite = 0;
    for (let i = 0; i < first.left.length; i++) {
      const left = first.left[i];
      const right = first.right[i];
      if (!Number.isFinite(left) || !Number.isFinite(right)) nonFinite++;
      peak = Math.max(peak, Math.abs(left), Math.abs(right));
      energy += left * left + right * right;
      const mono = (left + right) / 2;
      monoEnergy += mono * mono;
    }

    const rms = Math.sqrt(energy / (first.left.length * 2));
    const monoRms = Math.sqrt(monoEnergy / first.left.length);
    expect(nonFinite).toBe(0);
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(1);
    expect(rms).toBeGreaterThan(0.02);
    expect(monoRms).toBeGreaterThan(rms * 0.25);
  });

  it("writes a 16-bit stereo WAV", () => {
    const audio = renderTheme({ bars: 1, sampleRate: 8000, seed: 7 });
    const wav = encodeWav(audio.left, audio.right, 8000);

    expect(wav.length).toBe(44 + audio.left.length * 4);
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.toString("ascii", 8, 12)).toBe("WAVE");
    expect(wav.readUInt16LE(22)).toBe(2);
    expect(wav.readUInt32LE(24)).toBe(8000);
    expect(wav.readUInt16LE(34)).toBe(16);
  });
});
