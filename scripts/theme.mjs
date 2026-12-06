// Original 115 BPM dark tech-house bed for the viewer. Everything here is
// synthesised from oscillators and seeded noise: no samples, no third-party audio.
//
// The groove is built around three parts: a rolling filtered bass with rests,
// a sparse pluck hook fed into a short 16th-note delay, and short offbeat
// chord stabs.
// Structure is 16 four-bar blocks: filtered intro, drop, build, second drop,
// breakdown, final drop, and a stripped two-bar loop back into the intro.
// The last 3 s of tails are folded back into the top so the loop seam keeps
// its reverb and delay.

export const BPM = 115;
export const SAMPLE_RATE = 44100;
export const BARS = 64;

const TAU = Math.PI * 2;
const BEAT = 60 / BPM;
const STEP = BEAT / 4;
const BAR = BEAT * 4;

const CHORDS = [
  { root: 34, notes: [58, 61, 65, 68], stab: [70, 73, 77] }, // A#m
  { root: 29, notes: [53, 56, 60, 63], stab: [65, 68, 72] }, // Fm
  { root: 39, notes: [51, 54, 58, 61], stab: [63, 66, 70] }, // D#m
];
const PROGRESSION = [0, 1, 2, 1];

const BASS_MAIN = [
  [0, 0, 1.0],
  [1, 0, 0.65],
  [2, 12, 0.9],
  [3, 0, 0.5],
  [4, 7, 0.8],
  [5, 0, 0.55],
  [6, 12, 1.0],
  [7, 0, 0.7],
  [8, 0, 0.9],
  [9, 0, 0.65],
  [10, null, 0],
  [11, 12, 0.8],
  [12, 7, 0.7],
  [13, 3, 0.85],
  [14, 12, 0.75],
  [15, 0, 0.6],
];

const BASS_VARIANT = [
  [0, 0, 1.0],
  [1, 0, 0.7],
  [2, 12, 0.9],
  [3, 0, 0.5],
  [4, 7, 0.8],
  [5, 0, 0.55],
  [6, 12, 1.0],
  [7, 0, 0.7],
  [8, 0, 0.9],
  [9, 12, 0.7],
  [10, null, 0],
  [11, 7, 0.8],
  [12, 3, 0.7],
  [13, 0, 0.8],
  [14, 12, 0.75],
  [15, 7, 0.6],
];

const HOOK_BARS = [
  [
    { step: 0, note: 0, velocity: 1.0 },
    { step: 2, note: 1, velocity: 0.9 },
    { step: 6, note: 0, velocity: 0.95 },
    { step: 11, note: 2, velocity: 0.8 },
  ],
  [
    { step: 0, note: 0, velocity: 0.95 },
    { step: 3, note: 2, velocity: 0.85 },
    { step: 7, note: 1, velocity: 0.9 },
    { step: 12, note: 0, velocity: 0.75 },
  ],
];

const STAB_BARS = [
  [
    [3, 0.7],
    [6, 1.0],
    [11, 0.8],
    [14, 0.9],
  ],
  [
    [2, 0.7],
    [7, 1.0],
    [10, 0.8],
    [15, 0.9],
  ],
];

const HAT_PATTERN = [
  0.7, 0.2, 0.45, 0.2, 0.65, 0.25, 0.5, 0.3, 0.7, 0.2, 0.45, 0.2, 0.65, 0.3,
  0.5, 0.35,
];

export function renderTheme({ bars = BARS, sampleRate = SAMPLE_RATE, seed = 0x2026 } = {}) {
  const frames = Math.round(bars * BAR * sampleRate);
  const tail = Math.round(3 * sampleRate);
  const total = frames + tail;

  const dryL = new Float32Array(total);
  const dryR = new Float32Array(total);
  const sendL = new Float32Array(total);
  const sendR = new Float32Array(total);
  const delayL = new Float32Array(total);
  const delayR = new Float32Array(total);

  const noise = mulberry32(seed);

  function addVoice(start, length, pan, fn, sends = {}) {
    const from = Math.max(0, start);
    const to = Math.min(total, start + length);
    const gl = pan > 0 ? 1 - pan : 1;
    const gr = pan < 0 ? 1 + pan : 1;
    const reverb = sends.reverb ?? 0;
    const delay = sends.delay ?? 0;
    for (let i = from; i < to; i++) {
      const t = (i - start) / sampleRate;
      const v = fn(t, i);
      dryL[i] += v * gl;
      dryR[i] += v * gr;
      if (reverb !== 0) {
        sendL[i] += v * gl * reverb;
        sendR[i] += v * gr * reverb;
      }
      if (delay !== 0) {
        delayL[i] += v * gl * delay;
        delayR[i] += v * gr * delay;
      }
    }
  }

  function makeSvf() {
    let lp = 0;
    let bp = 0;
    let f = 0;
    return (x, cutoff, damping, i) => {
      if (f === 0 || i % 16 === 0) {
        const safe = Math.min(cutoff, sampleRate * 0.12);
        f = 2 * Math.sin((Math.PI * safe) / sampleRate);
      }
      const hp = x - lp - damping * bp;
      bp += f * hp;
      lp += f * bp;
      return lp;
    };
  }

  const kick = (start, velocity = 1) => {
    let phase = 0;
    addVoice(start, Math.round(0.55 * sampleRate), 0, (t) => {
      const freq = 45 + 135 * Math.exp(-t / 0.028);
      phase += freq / sampleRate;
      const body =
        Math.sin(TAU * phase) * Math.exp(-t / 0.32) * (1 - Math.exp(-t / 0.0012));
      const knock = Math.sin(TAU * 210 * t) * Math.exp(-t / 0.018) * 0.25;
      const click = (noise() * 2 - 1) * Math.exp(-t / 0.0035) * 0.35;
      return (Math.tanh((body * 1.15 + knock) * 2.4) * 0.85 + click) * velocity;
    });
  };

  const bass = (start, midi, velocity, gate, duckDepth, bright) => {
    const freq = midiToHz(midi);
    const dt = freq / sampleRate;
    let phaseA = 0;
    let phaseB = 0;
    const filter = makeSvf();
    addVoice(start, Math.round(0.24 * sampleRate), 0, (t, i) => {
      phaseA += dt;
      if (phaseA >= 1) phaseA -= 1;
      phaseB += dt * 1.004;
      if (phaseB >= 1) phaseB -= 1;
      const sawA = 2 * phaseA - 1 - polyBlep(phaseA, dt);
      const sawB = 2 * phaseB - 1 - polyBlep(phaseB, dt * 1.004);
      const square = squareWave(phaseA, dt);
      const sub = Math.sin(TAU * phaseA);
      const x = sawA * 0.5 + sawB * 0.25 + square * 0.18 + sub * 0.7;
      const cutoff = 180 + (bright ? 1500 : 950) * Math.exp(-t / 0.07);
      const y = filter(x, cutoff, 0.22, i);
      const attack = Math.min(1, t / 0.003);
      const gateEnv = t < gate ? 1 : Math.exp(-(t - gate) / 0.012);
      const env = attack * Math.exp(-t / 0.18) * gateEnv;
      const duck = duckDepth > 0 ? duckAt(start / sampleRate + t, duckDepth) : 1;
      return Math.tanh(y * 2.1) * env * velocity * 0.5 * duck;
    });
  };

  const pluck = (start, midi, velocity, pan, long, bright, duckDepth) => {
    const freq = midiToHz(midi);
    const dt = freq / sampleRate;
    let phaseA = 0;
    let phaseB = 0;
    let phaseC = 0;
    const filter = makeSvf();
    const gate = long ? 0.55 : 0.16;
    const length = long ? 0.9 : 0.3;
    addVoice(
      start,
      Math.round(length * sampleRate),
      pan,
      (t, i) => {
        const bend = 1 + 0.006 * Math.exp(-t / 0.02);
        phaseA += dt * bend;
        if (phaseA >= 1) phaseA -= 1;
        phaseB += dt * 1.006;
        if (phaseB >= 1) phaseB -= 1;
        phaseC += dt * 0.994;
        if (phaseC >= 1) phaseC -= 1;
        const x =
          (2 * phaseA - 1 - polyBlep(phaseA, dt)) * 0.5 +
          (2 * phaseB - 1 - polyBlep(phaseB, dt * 1.006)) * 0.35 +
          squareWave(phaseC, dt * 0.994) * 0.15;
        const cutoff = (long ? 700 : 800) + (bright ? 6000 : 3200) * Math.exp(-t / (long ? 0.25 : 0.07));
        const y = filter(x, cutoff, 0.35, i);
        const attack = Math.min(1, t / 0.0025);
        const gateEnv = t < gate ? 1 : Math.exp(-(t - gate) / 0.02);
        const env = attack * Math.exp(-t / (long ? 0.45 : 0.15)) * gateEnv;
        const duck = duckDepth > 0 ? duckAt(start / sampleRate + t, duckDepth) : 1;
        return Math.tanh(y * 1.8) * env * velocity * 0.35 * duck;
      },
      { delay: 0.45, reverb: 0.2 },
    );
  };

  const lead = (start, midi, velocity, long) => {
    const freq = midiToHz(midi);
    const dt = freq / sampleRate;
    let phaseA = 0;
    let phaseB = 0;
    const filter = makeSvf();
    const gate = long ? 0.7 : 0.3;
    addVoice(
      start,
      Math.round((long ? 0.95 : 0.5) * sampleRate),
      0,
      (t, i) => {
        phaseA += dt;
        if (phaseA >= 1) phaseA -= 1;
        phaseB += dt * 1.005;
        if (phaseB >= 1) phaseB -= 1;
        const x =
          (2 * phaseA - 1 - polyBlep(phaseA, dt)) * 0.55 +
          (2 * phaseB - 1 - polyBlep(phaseB, dt * 1.005)) * 0.35 +
          Math.sin(TAU * phaseA) * 0.2;
        const cutoff = 900 + 3200 * Math.exp(-t / 0.2);
        const y = filter(x, cutoff, 0.3, i);
        const attack = Math.min(1, t / 0.012);
        const gateEnv = t < gate ? 1 : Math.exp(-(t - gate) / 0.03);
        const env = attack * Math.exp(-t / (long ? 0.55 : 0.28)) * gateEnv;
        return Math.tanh(y * 1.5) * env * velocity * 0.22;
      },
      { delay: 0.35, reverb: 0.3 },
    );
  };

  const stab = (start, notes, velocity, duckDepth) => {
    notes.forEach((midi, index) => {
      const freq = midiToHz(midi);
      const dt = freq / sampleRate;
      let phaseA = 0;
      let phaseB = 0;
      const filter = makeSvf();
      addVoice(
        start,
        Math.round(0.28 * sampleRate),
        (index - 1) * 0.25,
        (t, i) => {
          phaseA += dt;
          if (phaseA >= 1) phaseA -= 1;
          phaseB += dt * 1.007;
          if (phaseB >= 1) phaseB -= 1;
          const x =
            (2 * phaseA - 1 - polyBlep(phaseA, dt)) * 0.5 +
            (2 * phaseB - 1 - polyBlep(phaseB, dt * 1.007)) * 0.35 +
            squareWave(phaseA, dt) * 0.15;
          const cutoff = 600 + 2600 * Math.exp(-t / 0.08);
          const y = filter(x, cutoff, 0.4, i);
          const attack = Math.min(1, t / 0.003);
          const gateEnv = t < 0.18 ? 1 : Math.exp(-(t - 0.18) / 0.03);
          const env = attack * Math.exp(-t / 0.12) * gateEnv;
          const duck = duckDepth > 0 ? duckAt(start / sampleRate + t, duckDepth) : 1;
          return Math.tanh(y * 2) * env * velocity * 0.18 * duck;
        },
        { reverb: 0.3, delay: 0.12 },
      );
    });
  };

  const voice = (start, midi, velocity) => {
    const freq = midiToHz(midi);
    const dt = freq / sampleRate;
    let phaseA = 0;
    let phaseB = 0;
    let phaseC = 0;
    const formantA = biquad("bp", 700, 4, sampleRate);
    const formantB = biquad("bp", 1150, 4, sampleRate);
    addVoice(
      start,
      Math.round(0.3 * sampleRate),
      0,
      (t) => {
        phaseA += dt * 0.998;
        if (phaseA >= 1) phaseA -= 1;
        phaseB += dt;
        if (phaseB >= 1) phaseB -= 1;
        phaseC += dt * 1.002;
        if (phaseC >= 1) phaseC -= 1;
        const x = 2 * phaseA - 1 + (2 * phaseB - 1) + (2 * phaseC - 1);
        const vowel = formantA.process(x) * 0.6 + formantB.process(x) * 0.4;
        const breath = (noise() * 2 - 1) * 0.08;
        const attack = Math.min(1, t / 0.01);
        const gateEnv = t < 0.2 ? 1 : Math.exp(-(t - 0.2) / 0.03);
        const env = attack * Math.exp(-t / 0.18) * gateEnv;
        return (vowel + breath) * env * velocity * 0.2;
      },
      { reverb: 0.45 },
    );
  };

  const pad = (start, chord, velocity) => {
    const length = Math.round((BAR + 1) * sampleRate);
    const pans = [-0.3, 0.1, 0.35, -0.15];
    chord.notes.forEach((note, index) => {
      const freq = midiToHz(note - 12);
      const dt = freq / sampleRate;
      let phaseA = 0;
      let phaseB = 0;
      let phaseC = 0;
      const formantA = biquad("bp", 700, 3, sampleRate);
      const formantB = biquad("bp", 1150, 3, sampleRate);
      const body = biquad("lp", 2400, 0.7, sampleRate);
      addVoice(
        start,
        length,
        pans[index] ?? 0,
        (t) => {
          phaseA += dt * 0.997;
          if (phaseA >= 1) phaseA -= 1;
          phaseB += dt;
          if (phaseB >= 1) phaseB -= 1;
          phaseC += dt * 1.004;
          if (phaseC >= 1) phaseC -= 1;
          const x = 2 * phaseA - 1 + (2 * phaseB - 1) + (2 * phaseC - 1);
          const vowel = formantA.process(x) * 0.5 + formantB.process(x) * 0.35;
          const tone = body.process(x) * 0.25;
          const attack = Math.min(1, t / 0.8);
          const gate = t < BAR ? 1 : Math.exp(-(t - BAR) / 0.5);
          return (vowel + tone) * attack * gate * velocity * 0.08;
        },
        { reverb: 0.55 },
      );
    });
  };

  const drone = (start, midi, velocity) => {
    const freq = midiToHz(midi);
    const dt = freq / sampleRate;
    let phaseA = 0;
    let phaseB = 0;
    const filter = makeSvf();
    addVoice(
      start,
      Math.round(BAR * 1.2 * sampleRate),
      0,
      (t, i) => {
        phaseA += dt;
        if (phaseA >= 1) phaseA -= 1;
        phaseB += dt * 1.003;
        if (phaseB >= 1) phaseB -= 1;
        const x =
          (2 * phaseA - 1) * 0.4 +
          (2 * phaseB - 1) * 0.3 +
          Math.sin(TAU * phaseA) * 0.5;
        const y = filter(x, 180, 0.4, i);
        const attack = Math.min(1, t / 0.6);
        const gate = t < BAR ? 1 : Math.exp(-(t - BAR) / 0.4);
        return y * attack * gate * velocity * 0.12;
      },
      { reverb: 0.2 },
    );
  };

  const hat = (start, open, velocity, pan) => {
    const length = Math.round((open ? 0.2 : 0.06) * sampleRate);
    let hp = 0;
    let previous = 0;
    const alpha = 1 / (1 + (TAU * 7500) / sampleRate);
    const band = biquad("bp", open ? 8000 : 9000, 0.9, sampleRate);
    addVoice(
      start,
      length,
      pan,
      (t) => {
        const n = noise() * 2 - 1;
        const nextHp = alpha * (hp + n - previous);
        previous = n;
        hp = nextHp;
        const decay = Math.exp(-t / (open ? 0.09 : 0.02));
        return (hp * 0.55 + band.process(n) * 0.45) * decay * velocity * 0.3;
      },
      { reverb: open ? 0.15 : 0.03 },
    );
  };

  const shaker = (start, velocity, pan) => {
    const length = Math.round(0.07 * sampleRate);
    const band = biquad("bp", 6200, 1.6, sampleRate);
    addVoice(start, length, pan, (t) => {
      const n = noise() * 2 - 1;
      const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.026);
      return band.process(n) * env * velocity * 0.14;
    });
  };

  const clap = (start, velocity) => {
    const length = Math.round(0.45 * sampleRate);
    const band = biquad("bp", 1500, 1.2, sampleRate);
    addVoice(
      start,
      length,
      0,
      (t) => {
        const n = noise() * 2 - 1;
        let bursts = 0;
        for (const offset of [0, 0.011, 0.023]) {
          if (t >= offset) bursts += Math.exp(-(t - offset) / 0.035);
        }
        const body = Math.sin(TAU * 180 * t) * Math.exp(-t / 0.06) * 0.25;
        return (band.process(n) * bursts * 0.8 + body) * velocity * 0.5;
      },
      { reverb: 0.35 },
    );
  };

  const snare = (start, velocity, pan = 0) => {
    const length = Math.round(0.22 * sampleRate);
    const band = biquad("bp", 1800, 1.2, sampleRate);
    addVoice(
      start,
      length,
      pan,
      (t) => {
        const n = noise() * 2 - 1;
        const body = Math.sin(TAU * 190 * t) * Math.exp(-t / 0.05) * 0.2;
        const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.09);
        return (band.process(n) * env * 0.8 + body) * velocity * 0.3;
      },
      { reverb: 0.2 },
    );
  };

  const rim = (start, velocity, pan) => {
    const length = Math.round(0.09 * sampleRate);
    const band = biquad("bp", 3200, 4, sampleRate);
    addVoice(
      start,
      length,
      pan,
      (t) => {
        const n = noise() * 2 - 1;
        const click = band.process(n) * Math.exp(-t / 0.012);
        const tone = Math.sin(TAU * 1250 * t) * Math.exp(-t / 0.02);
        return (click * 0.7 + tone * 0.5) * velocity * 0.25;
      },
      { reverb: 0.15 },
    );
  };

  const tom = (start, midi, velocity, pan) => {
    const freq = midiToHz(midi);
    let phase = 0;
    addVoice(
      start,
      Math.round(0.3 * sampleRate),
      pan,
      (t) => {
        const f = freq * (1 + 0.7 * Math.exp(-t / 0.02));
        phase += f / sampleRate;
        const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.18);
        return Math.sin(TAU * phase) * env * velocity * 0.35;
      },
      { reverb: 0.25 },
    );
  };

  const ride = (start, velocity, pan) => {
    const length = Math.round(0.2 * sampleRate);
    const band = biquad("bp", 7800, 1.5, sampleRate);
    addVoice(
      start,
      length,
      pan,
      (t) => {
        const n = noise() * 2 - 1;
        const env = Math.exp(-t / 0.12);
        return band.process(n) * env * velocity * 0.2;
      },
      { reverb: 0.15 },
    );
  };

  const riser = (start, duration) => {
    const length = Math.round(duration * sampleRate);
    const band = biquad("bp", 400, 2, sampleRate);
    let phase = 0;
    addVoice(
      start,
      length,
      0,
      (t) => {
        if (Math.floor(t * sampleRate) % 128 === 0) {
          const cutoff = Math.min(10000, 400 * Math.pow(22, t / duration));
          band.set(cutoff, 2);
        }
        const n = noise() * 2 - 1;
        const env = Math.pow(t / duration, 2);
        const sweep = band.process(n) * env * 0.55;
        const freq = 160 * Math.pow(5, t / duration);
        phase += freq / sampleRate;
        if (phase >= 1) phase -= 1;
        return sweep + Math.sin(TAU * phase) * env * 0.1;
      },
      { reverb: 0.4 },
    );
  };

  const impact = (start) => {
    const length = Math.round(1.2 * sampleRate);
    let phase = 0;
    addVoice(
      start,
      length,
      0,
      (t) => {
        const freq = 55 * Math.exp(-t / 0.25) + 28;
        phase += freq / sampleRate;
        if (phase >= 1) phase -= 1;
        const body = Math.sin(TAU * phase) * Math.exp(-t / 0.7) * 0.6;
        const burst = (noise() * 2 - 1) * Math.exp(-t / 0.04) * 0.25;
        return body + burst;
      },
      { reverb: 0.3 },
    );
  };

  const crash = (start) => {
    const length = Math.round(1.1 * sampleRate);
    let hp = 0;
    let previous = 0;
    const alpha = 1 / (1 + (TAU * 4000) / sampleRate);
    addVoice(
      start,
      length,
      0,
      (t) => {
        const n = noise() * 2 - 1;
        hp = alpha * (hp + n - previous);
        previous = n;
        return hp * Math.exp(-t / 0.6) * 0.18;
      },
      { reverb: 0.5 },
    );
  };

  for (let bar = 0; bar < bars; bar++) {
    const section = sectionFor(bar);
    const chord = CHORDS[PROGRESSION[bar % 4]];
    const start = bar * BAR;
    const startSample = Math.round(start * sampleRate);
    const duckBass = section.kick ? 0.6 : 0;
    const duckMusic = section.kick ? 0.35 : 0;
    const swing = (step) =>
      Math.round((step % 2 === 1 ? 0.008 : 0) * sampleRate);

    if (section.kick) {
      for (let beat = 0; beat < 4; beat++) {
        kick(
          startSample + Math.round(beat * BEAT * sampleRate),
          section.kickVelocity,
        );
      }
    }

    if (section.heartbeat) {
      for (const beat of [1, 3]) {
        tom(
          startSample + Math.round(beat * BEAT * sampleRate),
          chord.root,
          0.8,
          0,
        );
      }
    }

    if (section.breakdownKick) {
      for (const beat of [0, 2]) {
        kick(
          startSample + Math.round(beat * BEAT * sampleRate),
          0.65,
        );
      }
    }

    if (section.breakdown) {
      for (const step of [0, 4, 8, 12]) {
        bass(
          startSample + Math.round(step * STEP * sampleRate),
          chord.root,
          0.7,
          STEP * 1.8,
          0,
          false,
        );
      }
    } else if (section.bass) {
      const pattern = bar % 4 === 3 ? BASS_VARIANT : BASS_MAIN;
      for (const [step, interval, velocity] of pattern) {
        if (interval === null) continue;
        bass(
          startSample + Math.round(step * STEP * sampleRate),
          chord.root + interval,
          velocity,
          STEP * 0.9,
          duckBass,
          section.bright,
        );
      }
    }

    if (section.hats) {
      for (let step = 0; step < 16; step++) {
        const velocity = HAT_PATTERN[step] * section.hatVelocity;
        if (velocity <= 0) continue;
        hat(
          startSample + Math.round(step * STEP * sampleRate) + swing(step),
          false,
          velocity,
          step % 2 === 1 ? 0.2 : -0.2,
        );
      }
      if (section.openHat) {
        for (const step of [2, 6, 10, 14]) {
          hat(
            startSample + Math.round(step * STEP * sampleRate),
            true,
            0.5 * section.hatVelocity,
            0.15,
          );
        }
      }
    }

    if (section.shaker) {
      for (let step = 0; step < 16; step++) {
        const velocity = (step % 4 === 0 ? 0.9 : 0.55) * section.shakerVelocity;
        shaker(
          startSample + Math.round(step * STEP * sampleRate) + swing(step),
          velocity,
          -0.3,
        );
      }
    }

    if (section.clap) {
      for (const step of [4, 12]) {
        clap(startSample + Math.round(step * STEP * sampleRate), 1);
      }
    }

    if (section.rim) {
      for (const step of [7, 15]) {
        rim(startSample + Math.round(step * STEP * sampleRate), 0.9, -0.22);
      }
    }

    if (section.ride) {
      for (let step = 0; step < 16; step += 2) {
        ride(startSample + Math.round(step * STEP * sampleRate), 0.5, 0.3);
      }
    }

    if (section.chords) {
      const pattern = STAB_BARS[bar % 2];
      for (const [step, velocity] of pattern) {
        stab(
          startSample + Math.round(step * STEP * sampleRate),
          chord.stab,
          velocity,
          duckMusic,
        );
      }
    }

    if (section.pluck) {
      const pattern = HOOK_BARS[bar % 2];
      for (const { step, note, velocity } of pattern) {
        const midi = chord.notes[note] + 12;
        const pan = step % 2 === 0 ? -0.12 : 0.12;
        pluck(
          startSample + Math.round(step * STEP * sampleRate),
          midi,
          velocity * section.pluckVelocity,
          pan,
          section.breakdown,
          section.bright,
          duckMusic,
        );
        if (section.lead && (step === 0 || step === 6)) {
          lead(
            startSample + Math.round(step * STEP * sampleRate),
            midi + (bar >= 48 ? 12 : 0),
            velocity * 0.8,
            true,
          );
        }
        if (section.voice && (step === 6 || step === 11)) {
          voice(
            startSample + Math.round(step * STEP * sampleRate),
            chord.notes[0] + 12,
            velocity * 0.65,
          );
        }
      }
    }

    if (section.pad) {
      pad(startSample, chord, section.padVelocity);
    }
    if (section.drone) {
      drone(startSample, chord.root, section.droneVelocity);
    }

    if (section.tomFill) {
      const toms = [45, 43, 40, 36];
      for (let i = 0; i < 4; i++) {
        tom(
          startSample + Math.round((12 + i) * STEP * sampleRate),
          toms[i],
          0.55 + i * 0.13,
          i % 2 === 0 ? -0.2 : 0.2,
        );
      }
      snare(startSample + Math.round(15 * STEP * sampleRate), 0.8);
    }

    if (section.snareRollStart) {
      for (let i = 0; i < 32; i++) {
        snare(
          startSample + Math.round(i * STEP * sampleRate),
          0.15 + (0.85 * i) / 31,
          i % 2 === 0 ? -0.15 : 0.15,
        );
      }
    }

    if (section.riser) {
      riser(startSample, (bar === 2 ? 2 : 4) * BAR);
    }
    if (section.impact) {
      impact(startSample);
    }
    if (section.crash) {
      crash(startSample);
    }
  }

  addVinyl(dryL, dryR, frames, sampleRate, seed);

  const reverbL = new Float32Array(total);
  const reverbR = new Float32Array(total);
  processReverb(sendL, sendR, reverbL, reverbR, sampleRate);

  const echoL = new Float32Array(total);
  const echoR = new Float32Array(total);
  processDelay(delayL, delayR, echoL, echoR, sampleRate);

  const outL = new Float32Array(total);
  const outR = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    outL[i] = dryL[i] + reverbL[i] + echoL[i] * 0.9;
    outR[i] = dryR[i] + reverbR[i] + echoR[i] * 0.9;
  }

  // Fold the reverb/delay/note tails back into the top so the loop seam is smooth.
  for (let i = 0; i < tail; i++) {
    outL[i] += outL[frames + i];
    outR[i] += outR[frames + i];
  }

  const left = outL.slice(0, frames);
  const right = outR.slice(0, frames);
  const stats = master(left, right, sampleRate);
  return { left, right, sampleRate, bpm: BPM, bars, stats };
}

function sectionFor(bar) {
  const intro = bar < 4;
  const build = bar >= 20 && bar < 24;
  const breakdown = bar >= 40 && bar < 48;
  const outro = bar >= 60;
  const finalTail = bar >= 62;
  const main = !intro && !build && !breakdown && !outro;
  const dropB = bar >= 24 && bar < 40;
  const dropC = bar >= 48 && bar < 60;
  return {
    kick: !breakdown,
    kickVelocity: intro ? 0.6 : build ? 0.8 : finalTail ? 0.5 : 1,
    bass: main || (outro && !finalTail),
    clap: main || (outro && !finalTail),
    chords: main || (outro && !finalTail),
    pluck: bar >= 2,
    pad: intro || breakdown || finalTail,
    drone: intro || breakdown || finalTail,
    heartbeat: breakdown,
    breakdownKick: breakdown && bar < 46,
    hats: true,
    openHat: bar >= 4 && !breakdown && !finalTail,
    shaker: bar >= 8 && !finalTail,
    shakerVelocity: breakdown ? 0.5 : build ? 0.8 : 1,
    rim: main,
    ride: dropB || dropC,
    lead: dropB || dropC,
    voice: breakdown || dropC,
    bright: dropB || dropC,
    breakdown,
    padVelocity: intro ? 0.6 : breakdown ? 1.2 : 0.8,
    droneVelocity: intro ? 0.5 : breakdown ? 1.2 : 0.8,
    pluckVelocity: intro ? 0.7 : breakdown ? 0.9 : build ? 0.9 : finalTail ? 0.7 : 1,
    hatVelocity: intro ? 0.4 : build ? 0.7 : breakdown ? 0.5 : finalTail ? 0.4 : 0.9,
    riser: bar === 2 || bar === 20 || bar === 44,
    impact: bar === 4 || bar === 24 || bar === 48,
    crash: bar === 4 || bar === 24 || bar === 48 || bar === 56,
    tomFill: bar === 15 || bar === 31 || bar === 39 || bar === 55 || bar === 63,
    snareRollStart: bar === 22 || bar === 46,
  };
}

function master(left, right, sampleRate) {
  const alpha = 1 / (1 + (TAU * 20) / sampleRate);
  let hpL = 0;
  let hpR = 0;
  let prevL = 0;
  let prevR = 0;
  for (let i = 0; i < left.length; i++) {
    const l = left[i];
    const r = right[i];
    hpL = alpha * (hpL + l - prevL);
    hpR = alpha * (hpR + r - prevR);
    prevL = l;
    prevR = r;
    left[i] = hpL;
    right[i] = hpR;
  }

  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  if (!Number.isFinite(peak) || peak < 0.05) {
    throw new Error(`Theme render failed (peak ${peak}).`);
  }
  const gain = 0.89 / peak;
  let sum = 0;
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain;
    right[i] *= gain;
    sum += left[i] * left[i] + right[i] * right[i];
  }
  const rms = Math.sqrt(sum / (left.length * 2));
  return {
    peak: 0.89,
    peakDb: 20 * Math.log10(0.89),
    rms,
    rmsDb: 20 * Math.log10(rms || 1e-9),
  };
}

function processReverb(inputL, inputR, outL, outR, sampleRate) {
  const scale = sampleRate / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpasses = [556, 441, 341, 225];
  const make = (offset) => ({
    combs: combs.map((delay) => ({
      buf: new Float32Array(Math.max(1, Math.round(delay * scale))),
      idx: 0,
      lp: 0,
    })),
    aps: allpasses.map((delay) => ({
      buf: new Float32Array(Math.max(1, Math.round((delay + offset) * scale))),
      idx: 0,
    })),
  });
  const left = make(0);
  const right = make(23);
  for (let i = 0; i < inputL.length; i++) {
    outL[i] = reverbChannel(left, inputL[i]);
    outR[i] = reverbChannel(right, inputR[i]);
  }
}

function reverbChannel(state, input) {
  let x = input * 0.025;
  let y = 0;
  for (const comb of state.combs) {
    const out = comb.buf[comb.idx];
    comb.lp = out * 0.8 + comb.lp * 0.2;
    comb.buf[comb.idx] = x + comb.lp * 0.84;
    comb.idx = (comb.idx + 1) % comb.buf.length;
    y += out;
  }
  for (const ap of state.aps) {
    const out = ap.buf[ap.idx];
    ap.buf[ap.idx] = y + out * 0.5;
    ap.idx = (ap.idx + 1) % ap.buf.length;
    y = out - y;
  }
  return y;
}

function processDelay(inputL, inputR, outL, outR, sampleRate) {
  const length = Math.max(1, Math.round(0.1304348 * sampleRate));
  const bufL = new Float32Array(length);
  const bufR = new Float32Array(length);
  let idx = 0;
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < inputL.length; i++) {
    const l = bufL[idx];
    const r = bufR[idx];
    lpL = lpL * 0.65 + l * 0.35;
    lpR = lpR * 0.65 + r * 0.35;
    bufL[idx] = inputL[i] + lpR * 0.38;
    bufR[idx] = inputR[i] + lpL * 0.38;
    outL[i] = l;
    outR[i] = r;
    idx = (idx + 1) % length;
  }
}

function addVinyl(left, right, frames, sampleRate, seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const lpAlpha = 1 - Math.exp((-TAU * 9000) / sampleRate);
  const hpAlpha = 1 / (1 + (TAU * 300) / sampleRate);
  let lp = 0;
  let hp = 0;
  let previous = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const n = rng() * 2 - 1;
    lp += lpAlpha * (n - lp);
    hp = hpAlpha * (hp + lp - previous);
    previous = lp;
    const env = 0.005 * (0.7 + 0.3 * Math.sin(TAU * 0.07 * t));
    left[i] += hp * env;
    right[i] += hp * env * 0.9;
  }
}

function biquad(type, cutoff, q, sampleRate) {
  const filter = {
    b0: 0,
    b1: 0,
    b2: 0,
    a1: 0,
    a2: 0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
    process(x) {
      const y =
        this.b0 * x +
        this.b1 * this.x1 +
        this.b2 * this.x2 -
        this.a1 * this.y1 -
        this.a2 * this.y2;
      this.x2 = this.x1;
      this.x1 = x;
      this.y2 = this.y1;
      this.y1 = y;
      return y;
    },
    set(nextCutoff, nextQ) {
      const w0 = (TAU * Math.min(nextCutoff, sampleRate * 0.45)) / sampleRate;
      const cos = Math.cos(w0);
      const alpha = Math.sin(w0) / (2 * nextQ);
      const a0 = 1 + alpha;
      if (type === "lp") {
        this.b0 = ((1 - cos) / 2) / a0;
        this.b1 = (1 - cos) / a0;
        this.b2 = ((1 - cos) / 2) / a0;
      } else {
        this.b0 = alpha / a0;
        this.b1 = 0;
        this.b2 = -alpha / a0;
      }
      this.a1 = (-2 * cos) / a0;
      this.a2 = (1 - alpha) / a0;
    },
  };
  filter.set(cutoff, q);
  return filter;
}

function duckAt(t, depth) {
  const phase = t % BEAT;
  return 1 - depth * Math.exp(-phase / 0.11);
}

function midiToHz(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}

function polyBlep(t, dt) {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

function squareWave(phase, dt) {
  let value = phase < 0.5 ? 1 : -1;
  value += polyBlep(phase, dt);
  value -= polyBlep((phase + 0.5) % 1, dt);
  return value;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function encodeWav(left, right, sampleRate) {
  if (left.length !== right.length) {
    throw new Error("WAV channels must have the same length.");
  }
  const frames = left.length;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + frames * 4, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(frames * 4, 40);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  return buffer;
}
