import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '..', 'public', 'samples');

const SR = 44100;

// Deterministic PRNG for reproducible round-robin samples
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function softClip(x, drive = 1.0) {
  return Math.tanh(x * drive);
}

// Simple 2nd-order Biquad filter for shaping transients, clicks, and cymbals
function createBiquad(type, freq, q = 0.707, gainDb = 0) {
  const w0 = (2 * Math.PI * Math.min(Math.max(freq, 20), SR * 0.45)) / SR;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * Math.max(q, 0.05));
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'lowpass') {
    b0 = (1 - cosW0) / 2; b1 = 1 - cosW0; b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
  } else if (type === 'highpass') {
    b0 = (1 + cosW0) / 2; b1 = -(1 + cosW0); b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
  } else if (type === 'bandpass') {
    b0 = alpha; b1 = 0; b2 = -alpha;
    a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
  } else if (type === 'peaking') {
    b0 = 1 + alpha * A; b1 = -2 * cosW0; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cosW0; a2 = 1 - alpha / A;
  }

  const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

function normalizeAndFade(left, right, targetPeak = 0.92, fadeOutMs = 15) {
  let maxVal = 1e-6;
  for (let i = 0; i < left.length; i++) {
    const a = Math.abs(left[i]);
    const b = Math.abs(right[i]);
    if (a > maxVal) maxVal = a;
    if (b > maxVal) maxVal = b;
  }
  const scale = targetPeak / maxVal;
  const fadeSamples = Math.min(left.length, Math.floor((fadeOutMs / 1000) * SR));
  for (let i = 0; i < left.length; i++) {
    let env = 1;
    if (i >= left.length - fadeSamples) {
      env = (left.length - i) / fadeSamples;
    }
    left[i] = Math.max(-1, Math.min(1, left[i] * scale * env));
    right[i] = Math.max(-1, Math.min(1, right[i] * scale * env));
  }
}

function writeStereoWav(filePath, left, right) {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SR, 24);
  buffer.writeUInt32LE(SR * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buffer);
}

// 1. Triggered Metal Kick (tight punchy sub + bright plastic/wood beater click)
function synthMetalKick(vel, rr, isLeft = false) {
  const rng = createRng(1001 + Math.round(vel * 100) * 17 + rr * 31 + (isLeft ? 500 : 0));
  const dur = 0.36;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pitchJitter = 1 + (rng() - 0.5) * 0.015 + (isLeft ? 0.018 : 0);
  const fStart = (145 + vel * 55) * pitchJitter;
  const fEnd = (45 + (isLeft ? 1.5 : 0)) * pitchJitter;
  const pitchTau = 0.022 + (1 - vel) * 0.012;
  const bodyTau = 0.088 + vel * 0.04;

  const clickBp = createBiquad('bandpass', (2900 + vel * 1500) * pitchJitter, 1.4);
  const scoop = createBiquad('peaking', 380, 1.2, -7);
  const subBoost = createBiquad('peaking', 62, 0.9, 4.5);

  let phase = 0;
  let phase2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = fEnd + (fStart - fEnd) * Math.exp(-t / pitchTau);
    phase += (2 * Math.PI * freq) / SR;
    phase2 += (2 * Math.PI * freq * 2.01) / SR;

    const atk = Math.min(1, t / 0.0012);
    const bodyEnv = atk * Math.exp(-t / bodyTau);
    const body = (Math.sin(phase) * 0.92 + Math.sin(phase2) * 0.16 * vel) * bodyEnv;

    // Beater click: tight high-energy impulse + filtered noise
    const clickEnv = Math.exp(-t / (0.0038 + vel * 0.0022));
    const clickOsc = Math.sin(2 * Math.PI * (3400 + vel * 1100) * t) * Math.exp(-t / 0.0025);
    const clickNoise = clickBp((rng() * 2 - 1) * clickEnv);
    const click = (clickNoise * 1.4 + clickOsc * 0.45) * (0.28 + vel * 0.95);

    let sig = body + click;
    sig = scoop(sig);
    sig = subBoost(sig);
    sig = softClip(sig, 1.25 + vel * 0.95);

    L[i] = sig;
    R[i] = sig * (0.985 + (rng() - 0.5) * 0.01);
  }
  normalizeAndFade(L, R, 0.72 + vel * 0.24, 15);
  return { L, R };
}

// 2. Metal Snare (steel shell crack + snappy wire buzz + v4 rimshot)
function synthMetalSnare(vel, rr) {
  const rng = createRng(2002 + Math.round(vel * 100) * 23 + rr * 47);
  const dur = 0.48 + vel * 0.16;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pj = 1 + (rng() - 0.5) * 0.018;
  const fBase = 198 * pj;
  const wireHpL = createBiquad('highpass', 1100 + vel * 600, 0.75);
  const wireHpR = createBiquad('highpass', 1180 + vel * 600, 0.75);
  const wireLp = createBiquad('lowpass', 7200 + vel * 5500, 0.7);
  const crackPk = createBiquad('peaking', 210, 1.8, 4 + vel * 3);
  const rimBp = createBiquad('bandpass', 1650 * pj, 3.2);

  let p1 = 0, p2 = 0, pRing = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f1 = fBase + 170 * Math.exp(-t / 0.011);
    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * (f1 * 1.54)) / SR;
    pRing += (2 * Math.PI * (458 * pj)) / SR;

    const atk = Math.min(1, t / 0.0008);
    const shellEnv = atk * Math.exp(-t / (0.055 + vel * 0.035));
    const ringEnv = atk * Math.exp(-t / (0.14 + vel * 0.09));
    const shell = (Math.sin(p1) * 0.9 + Math.sin(p2) * 0.28) * shellEnv + Math.sin(pRing) * 0.14 * vel * ringEnv;

    const noiseL = rng() * 2 - 1;
    const noiseR = rng() * 2 - 1;
    const wireEnv = atk * (0.55 * Math.exp(-t / (0.06 + vel * 0.06)) + 0.45 * Math.exp(-t / (0.14 + vel * 0.12)));
    const wL = wireLp(wireHpL(noiseL)) * wireEnv * (0.55 + vel * 0.75);
    const wR = wireLp(wireHpR(noiseR)) * wireEnv * (0.55 + vel * 0.75);

    // Brutal rimshot ping on high velocity
    let rim = 0;
    if (vel > 0.65) {
      const rimAmt = (vel - 0.65) / 0.35;
      const rimEnv = Math.exp(-t / 0.016);
      rim = (Math.sin(2 * Math.PI * 1180 * pj * t) * 0.6 + Math.sin(2 * Math.PI * 2840 * pj * t) * 0.35 + rimBp(noiseL) * 0.8) * rimEnv * rimAmt * 0.7;
    }

    const sL = softClip(crackPk(shell * (0.65 + vel * 0.45) + wL + rim), 1.2 + vel * 1.4);
    const sR = softClip(crackPk(shell * (0.65 + vel * 0.45) + wR + rim), 1.2 + vel * 1.4);
    L[i] = sL;
    R[i] = sR;
  }
  normalizeAndFade(L, R, 0.55 + vel * 0.40, 20);
  return { L, R };
}

// 3. Punchy Metal Toms (High, Mid, Floor)
function synthMetalTom(vel, rr, baseHz, startHz, decayS, pan = 0) {
  const rng = createRng(3003 + Math.round(baseHz) * 13 + Math.round(vel * 100) * 19 + rr * 53);
  const dur = decayS * 3.2;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pj = 1 + (rng() - 0.5) * 0.014;
  const stickBp = createBiquad('bandpass', 2400 + vel * 1800, 1.3);
  const scoop = createBiquad('peaking', baseHz * 2.7, 1.3, -4.5);

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = (baseHz + (startHz - baseHz) * Math.exp(-t / 0.038)) * pj;
    p1 += (2 * Math.PI * f) / SR;
    p2 += (2 * Math.PI * f * 1.59) / SR; // drumhead circular mode
    p3 += (2 * Math.PI * f * 2.14) / SR;

    const atk = Math.min(1, t / 0.0014);
    const env = atk * Math.exp(-t / (decayS * (0.78 + vel * 0.32)));
    const overtoneEnv = atk * Math.exp(-t / (decayS * 0.42));

    const tone = Math.sin(p1) * env + (Math.sin(p2) * 0.24 + Math.sin(p3) * 0.12) * overtoneEnv * (0.4 + vel * 0.8);
    const stick = stickBp((rng() * 2 - 1) * Math.exp(-t / 0.0055)) * (0.25 + vel * 0.9);
    const sig = softClip(scoop(tone + stick), 1.15 + vel * 0.85);

    L[i] = sig * panL;
    R[i] = sig * panR;
  }
  normalizeAndFade(L, R, 0.58 + vel * 0.36, 25);
  return { L, R };
}

// 4. Metallic Cymbal/Hi-Hat Synthesis Engine
function synthCymbal(vel, rr, opts) {
  const { seedBase, dur, decayFast, decaySlow, hpHz, lpHz, bellMix, bellFreqs, trashMix, pan = 0, width = 0.5 } = opts;
  const rng = createRng(seedBase + Math.round(vel * 100) * 29 + rr * 67);
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const hpL = createBiquad('highpass', hpHz, 0.85);
  const hpR = createBiquad('highpass', hpHz * 1.03, 0.85);
  const lpL = createBiquad('lowpass', Math.min(17500, lpHz * (0.72 + vel * 0.38)), 0.7);
  const lpR = createBiquad('lowpass', Math.min(17500, lpHz * (0.72 + vel * 0.38)), 0.7);
  const trashBp = createBiquad('bandpass', 1450 + vel * 400, 1.1);

  // Inharmonic bronze plate ratios
  const plateFreqs = [312, 417, 563, 742, 987, 1319, 1742, 2267, 2911, 3683, 4591, 5813].map(
    (f) => f * (0.97 + rng() * 0.06)
  );
  const phasesL = plateFreqs.map(() => rng() * Math.PI * 2);
  const phasesR = plateFreqs.map(() => rng() * Math.PI * 2);

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0022);
    // Cymbal bloom envelope for crashes/china
    const bloom = 1 - 0.35 * Math.exp(-t / 0.018);
    const env = atk * bloom * (0.45 * Math.exp(-t / decayFast) + 0.55 * Math.exp(-t / (decaySlow * (0.75 + vel * 0.35))));

    let metalL = 0;
    let metalR = 0;
    for (let k = 0; k < plateFreqs.length; k++) {
      const f = plateFreqs[k];
      phasesL[k] += (2 * Math.PI * f) / SR;
      phasesR[k] += (2 * Math.PI * (f * 1.0031)) / SR;
      // Square-ish harsh bronze harmonics via clipped sine
      const w = 1 / (1 + k * 0.25);
      metalL += Math.tanh(Math.sin(phasesL[k]) * 2.2) * w;
      metalR += Math.tanh(Math.sin(phasesR[k]) * 2.2) * w;
    }

    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    const rawL = lpL(hpL(nL * 0.72 + metalL * 0.35)) * env;
    const rawR = lpR(hpR(nR * 0.72 + metalR * 0.35)) * env;

    // Ping / Bell layer (Ride ping, China clang, Hi-hat stick tip)
    let bell = 0;
    if (bellMix > 0) {
      const bellEnv = atk * Math.exp(-t / (0.09 + vel * 0.14));
      for (let b = 0; b < bellFreqs.length; b++) {
        bell += Math.sin(2 * Math.PI * bellFreqs[b] * t) / (b + 1);
      }
      bell *= bellEnv * bellMix * (0.35 + vel * 1.05);
    }

    // Trash layer for China
    let trash = 0;
    if (trashMix > 0) {
      const trashEnv = atk * Math.exp(-t / (decayFast * 1.6));
      trash = trashBp(nL * 0.6 + metalL * 0.6) * trashEnv * trashMix * (0.5 + vel * 0.8);
    }

    const midL = softClip((rawL + bell + trash) * panL, 1.05 + vel * 0.55);
    const midR = softClip((rawR + bell + trash) * panR, 1.05 + vel * 0.55);
    L[i] = midL * (1 - width * 0.15) + midR * (width * 0.15);
    R[i] = midR * (1 - width * 0.15) + midL * (width * 0.15);
  }
  normalizeAndFade(L, R, 0.50 + vel * 0.42, 45);
  return { L, R };
}

const VOICES = [
  {
    id: 'kick_r',
    label: 'Metal Kick R',
    gen: (vel, rr) => synthMetalKick(vel, rr, false),
  },
  {
    id: 'kick_l',
    label: 'Metal Kick L (Double Bass)',
    gen: (vel, rr) => synthMetalKick(vel, rr, true),
  },
  {
    id: 'snare',
    label: 'Metal Snare',
    gen: (vel, rr) => synthMetalSnare(vel, rr),
  },
  {
    id: 'hihat_closed',
    label: 'Hi-Hat Zamkniety',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 4100,
        dur: 0.14 + vel * 0.04,
        decayFast: 0.022,
        decaySlow: 0.048,
        hpHz: 5800,
        lpHz: 15500,
        bellMix: 0.25,
        bellFreqs: [4120, 6340],
        trashMix: 0,
        pan: -0.35,
        width: 0.2,
      }),
  },
  {
    id: 'hihat_open',
    label: 'Hi-Hat Otwarty',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 4200,
        dur: 1.25,
        decayFast: 0.14,
        decaySlow: 0.46,
        hpHz: 4600,
        lpHz: 16500,
        bellMix: 0.2,
        bellFreqs: [3890, 5910],
        trashMix: 0.15,
        pan: -0.35,
        width: 0.45,
      }),
  },
  {
    id: 'hihat_chick',
    label: 'Hi-Hat Pedal Chick',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 4300,
        dur: 0.12,
        decayFast: 0.018,
        decaySlow: 0.035,
        hpHz: 4200,
        lpHz: 14000,
        bellMix: 0.35,
        bellFreqs: [2680, 4920],
        trashMix: 0.2,
        pan: -0.35,
        width: 0.2,
      }),
  },
  {
    id: 'tom_high',
    label: 'High Tom',
    gen: (vel, rr) => synthMetalTom(vel, rr, 128, 225, 0.24, -0.25),
  },
  {
    id: 'tom_mid',
    label: 'Mid Tom',
    gen: (vel, rr) => synthMetalTom(vel, rr, 96, 170, 0.30, 0.12),
  },
  {
    id: 'tom_floor',
    label: 'Floor Tom',
    gen: (vel, rr) => synthMetalTom(vel, rr, 60, 118, 0.42, 0.45),
  },
  {
    id: 'crash',
    label: 'Metal Crash',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 5100,
        dur: 2.15,
        decayFast: 0.22,
        decaySlow: 0.78,
        hpHz: 2600,
        lpHz: 17000,
        bellMix: 0.18,
        bellFreqs: [2140, 3890, 5610],
        trashMix: 0.28,
        pan: -0.5,
        width: 0.75,
      }),
  },
  {
    id: 'ride',
    label: 'Heavy Ping Ride',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 5200,
        dur: 1.85,
        decayFast: 0.16,
        decaySlow: 0.65,
        hpHz: 3400,
        lpHz: 16200,
        bellMix: vel > 0.78 ? 0.95 : 0.62,
        bellFreqs: [1920, 3290, 5140],
        trashMix: 0.1,
        pan: 0.48,
        width: 0.55,
      }),
  },
  {
    id: 'china',
    label: 'Trash Metal China',
    gen: (vel, rr) =>
      synthCymbal(vel, rr, {
        seedBase: 5300,
        dur: 1.45,
        decayFast: 0.15,
        decaySlow: 0.44,
        hpHz: 1600,
        lpHz: 15500,
        bellMix: 0.45,
        bellFreqs: [980, 1640, 2790],
        trashMix: 0.95,
        pan: 0.52,
        width: 0.7,
      }),
  },
];

const VEL_LAYERS = [
  { id: 'v1', vel: 0.22, range: [0.0, 0.34] },
  { id: 'v2', vel: 0.50, range: [0.34, 0.62] },
  { id: 'v3', vel: 0.78, range: [0.62, 0.85] },
  { id: 'v4', vel: 1.00, range: [0.85, 1.01] },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const manifest = {
  sampleRate: SR,
  velocityLayers: VEL_LAYERS.map((v) => ({ id: v.id, min: v.range[0], max: v.range[1] })),
  voices: {},
};

let fileCount = 0;
const t0 = Date.now();

for (const voice of VOICES) {
  manifest.voices[voice.id] = {
    label: voice.label,
    layers: {},
  };
  for (const layer of VEL_LAYERS) {
    const files = [];
    for (let rr = 1; rr <= 2; rr++) {
      const filename = `${voice.id}_${layer.id}_rr${rr}.wav`;
      const { L, R } = voice.gen(layer.vel, rr);
      writeStereoWav(path.join(OUT_DIR, filename), L, R);
      files.push(`samples/${filename}`);
      fileCount++;
    }
    manifest.voices[voice.id].layers[layer.id] = files;
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Wygenerowano ${fileCount} probek WAV metalowej perkusji w ${Date.now() - t0} ms -> ${OUT_DIR}`);
