import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '..', 'public', 'samples', 'jazz');

const SR = 44100;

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

function normalizeAndFade(left, right, targetPeak = 0.88, fadeOutMs = 22) {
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
  buffer.writeUInt16LE(1, 20);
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

// 1. Bebop 18" Open Jazz Kick (warm resonant woody tone, soft felt beater, musical sustain)
function synthJazzKick(vel, rr, isFeathered = false) {
  const rng = createRng(7001 + Math.round(vel * 100) * 19 + rr * 37 + (isFeathered ? 400 : 0));
  const dur = 0.56;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pj = 1 + (rng() - 0.5) * 0.016;
  // Bebop 18" bass drum tuned higher & open (~64-68 Hz fundamental)
  const fEnd = (isFeathered ? 60 : 66) * pj;
  const fStart = (isFeathered ? 105 : 118 + vel * 28) * pj;
  const pitchTau = 0.042;
  const bodyTau = isFeathered ? 0.19 : 0.165 + vel * 0.06;

  const feltLp = createBiquad('lowpass', 720 + vel * 680, 0.8);
  const woodBody = createBiquad('peaking', 145, 1.3, 3.2);
  const warmthLp = createBiquad('lowpass', 2400 + vel * 1600, 0.7);

  let p1 = 0, p2 = 0, pRes = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = fEnd + (fStart - fEnd) * Math.exp(-t / pitchTau);
    p1 += (2 * Math.PI * freq) / SR;
    p2 += (2 * Math.PI * freq * 1.58) / SR; // open resonant head mode
    pRes += (2 * Math.PI * (fEnd * 2.02)) / SR;

    // Soft felt beater attack (slightly rounder than plastic metal beater)
    const atk = Math.min(1, t / (isFeathered ? 0.0045 : 0.0028));
    const bodyEnv = atk * Math.exp(-t / bodyTau);
    const overEnv = atk * Math.exp(-t / (bodyTau * 0.58));

    const body =
      Math.sin(p1) * 0.88 * bodyEnv +
      Math.sin(p2) * 0.22 * overEnv +
      Math.sin(pRes) * 0.10 * vel * overEnv;

    const feltNoise = feltLp((rng() * 2 - 1) * Math.exp(-t / 0.011)) * (isFeathered ? 0.32 : 0.45 + vel * 0.45);

    let sig = warmthLp(woodBody(body + feltNoise));
    sig = softClip(sig, 1.0 + vel * 0.28);

    L[i] = sig * 0.99;
    R[i] = sig * (0.985 + (rng() - 0.5) * 0.012);
  }
  normalizeAndFade(L, R, (isFeathered ? 0.55 : 0.62) + vel * 0.28, 28);
  return { L, R };
}

// 2. Warm Vintage Maple Jazz Snare (delicate airy ghost/brush V1 -> crisp warm woody snap V2-V3 -> bright jazz rim accent V4)
function synthJazzSnare(vel, rr) {
  const rng = createRng(7202 + Math.round(vel * 100) * 29 + rr * 59);
  const dur = 0.52 + vel * 0.18;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pj = 1 + (rng() - 0.5) * 0.02;
  // Higher jazz tuning (~235 Hz coated maple head)
  const fBase = 232 * pj;

  const wireHpL = createBiquad('highpass', 1500 + vel * 450, 0.7);
  const wireHpR = createBiquad('highpass', 1620 + vel * 450, 0.7);
  const wireLp = createBiquad('lowpass', 6200 + vel * 4800, 0.65);
  const woodWarm = createBiquad('peaking', 245, 1.5, 3.0);
  const rimBp = createBiquad('bandpass', 1320 * pj, 3.8);

  let p1 = 0, p2 = 0, pWood = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f1 = fBase + 85 * Math.exp(-t / 0.015);
    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * (f1 * 1.59)) / SR; // singing coated head overtone
    pWood += (2 * Math.PI * (395 * pj)) / SR;

    // Softer attack on low vel (ghost/brush whisper), crisper wood tip on higher vel
    const atk = Math.min(1, t / (vel < 0.35 ? 0.004 : 0.0014));
    const shellEnv = atk * Math.exp(-t / (0.075 + vel * 0.045));
    const ringEnv = atk * Math.exp(-t / (0.19 + vel * 0.08));

    const shell =
      (Math.sin(p1) * 0.85 + Math.sin(p2) * 0.32) * shellEnv * (0.45 + vel * 0.55) +
      Math.sin(pWood) * 0.16 * ringEnv;

    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    // Silky, airy jazz snare wires (softer, slightly longer swish on ghost notes)
    const wireDecay = vel < 0.35 ? 0.11 : 0.085 + vel * 0.095;
    const wireEnv = atk * (0.5 * Math.exp(-t / 0.042) + 0.5 * Math.exp(-t / wireDecay));
    const wL = wireLp(wireHpL(nL)) * wireEnv * (0.48 + vel * 0.58);
    const wR = wireLp(wireHpR(nR)) * wireEnv * (0.48 + vel * 0.58);

    // Warm woody rim accent on strong hits (musical, not metallic harshness)
    let rim = 0;
    if (vel > 0.72) {
      const rimAmt = (vel - 0.72) / 0.28;
      const rimEnv = Math.exp(-t / 0.022);
      rim =
        (Math.sin(2 * Math.PI * 920 * pj * t) * 0.45 +
          Math.sin(2 * Math.PI * 1980 * pj * t) * 0.22 +
          rimBp(nL) * 0.55) *
        rimEnv *
        rimAmt *
        0.52;
    }

    const sL = softClip(woodWarm(shell * 0.75 + wL + rim), 1.02 + vel * 0.38);
    const sR = softClip(woodWarm(shell * 0.75 + wR + rim), 1.02 + vel * 0.38);
    L[i] = sL;
    R[i] = sR;
  }
  normalizeAndFade(L, R, 0.46 + vel * 0.44, 24);
  return { L, R };
}

// 3. Singing High-Tuned Bebop Maple Toms (musical pitch sustain, warm coated-head attack)
function synthJazzTom(vel, rr, baseHz, startHz, decayS, pan = 0) {
  const rng = createRng(7403 + Math.round(baseHz) * 17 + Math.round(vel * 100) * 23 + rr * 61);
  const dur = decayS * 3.8;
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const pj = 1 + (rng() - 0.5) * 0.015;
  const tipBp = createBiquad('bandpass', 1750 + vel * 1100, 1.4);
  const warmPk = createBiquad('peaking', baseHz * 1.05, 1.8, 3.0);

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // Gentle pitch bend (classic resonant jazz tom sings cleanly at pitch)
    const f = (baseHz + (startHz - baseHz) * Math.exp(-t / 0.028)) * pj;
    p1 += (2 * Math.PI * f) / SR;
    p2 += (2 * Math.PI * f * 1.593) / SR;
    p3 += (2 * Math.PI * f * 2.135) / SR;

    const atk = Math.min(1, t / 0.0022);
    const env = atk * Math.exp(-t / (decayS * (0.85 + vel * 0.25)));
    const overEnv = atk * Math.exp(-t / (decayS * 0.55));

    const tone =
      Math.sin(p1) * env +
      (Math.sin(p2) * 0.28 + Math.sin(p3) * 0.11) * overEnv * (0.45 + vel * 0.55);
    const stick = tipBp((rng() * 2 - 1) * Math.exp(-t / 0.006)) * (0.2 + vel * 0.52);

    const sig = softClip(warmPk(tone + stick), 1.0 + vel * 0.26);
    L[i] = sig * panL;
    R[i] = sig * panR;
  }
  normalizeAndFade(L, R, 0.52 + vel * 0.36, 35);
  return { L, R };
}

// 4. Hand-Hammered Dark Turkish Jazz Cymbals (warm complex wash, woody stick ping, optional sizzle rivets)
function synthJazzCymbal(vel, rr, opts) {
  const {
    seedBase,
    dur,
    decayFast,
    decaySlow,
    hpHz,
    lpHz,
    woodTipMix = 0,
    woodTipHz = 3200,
    bellMix = 0,
    bellFreqs = [],
    sizzleMix = 0,
    pan = 0,
    width = 0.55,
  } = opts;
  const rng = createRng(seedBase + Math.round(vel * 100) * 31 + rr * 73);
  const n = Math.floor(SR * dur);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const hpL = createBiquad('highpass', hpHz, 0.75);
  const hpR = createBiquad('highpass', hpHz * 1.04, 0.75);
  const lpL = createBiquad('lowpass', Math.min(13500, lpHz * (0.76 + vel * 0.30)), 0.68);
  const lpR = createBiquad('lowpass', Math.min(13500, lpHz * (0.76 + vel * 0.30)), 0.68);
  const darkWarmth = createBiquad('peaking', 680, 0.9, 3.2);
  const tipBp = createBiquad('bandpass', woodTipHz, 2.8);
  const sizzleHp = createBiquad('highpass', 5800, 0.9);

  // Darker, warmer hand-hammered B20 bronze plate modes
  const plateFreqs = [228, 319, 437, 581, 769, 1021, 1347, 1789, 2311, 2963, 3727, 4643].map(
    (f) => f * (0.96 + rng() * 0.08)
  );
  const phasesL = plateFreqs.map(() => rng() * Math.PI * 2);
  const phasesR = plateFreqs.map(() => rng() * Math.PI * 2);

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.003);
    const bloom = 1 - 0.32 * Math.exp(-t / 0.032);
    const env =
      atk *
      bloom *
      (0.38 * Math.exp(-t / decayFast) + 0.62 * Math.exp(-t / (decaySlow * (0.78 + vel * 0.35))));

    let bronzeL = 0;
    let bronzeR = 0;
    for (let k = 0; k < plateFreqs.length; k++) {
      const f = plateFreqs[k];
      phasesL[k] += (2 * Math.PI * f) / SR;
      phasesR[k] += (2 * Math.PI * (f * 1.0024)) / SR;
      const w = 1 / (1 + k * 0.32);
      // Softer, warmer bronze harmonics than harsh metal cymbals
      bronzeL += Math.tanh(Math.sin(phasesL[k]) * 1.35) * w;
      bronzeR += Math.tanh(Math.sin(phasesR[k]) * 1.35) * w;
    }

    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    const washL = darkWarmth(lpL(hpL(nL * 0.56 + bronzeL * 0.48))) * env;
    const washR = darkWarmth(lpR(hpR(nR * 0.56 + bronzeR * 0.48))) * env;

    // Woody acorn-tip stick articulation ("tah-ting-tah")
    let woodTip = 0;
    if (woodTipMix > 0) {
      const tipEnv = Math.exp(-t / (0.012 + vel * 0.008));
      const tipTone =
        Math.sin(2 * Math.PI * (woodTipHz * 0.58) * t) * 0.45 +
        Math.sin(2 * Math.PI * woodTipHz * t) * 0.35;
      woodTip = (tipBp(nL) * 0.85 + tipTone) * tipEnv * woodTipMix * (0.45 + vel * 0.85);
    }

    // Warm dark jazz bell
    let bell = 0;
    if (bellMix > 0) {
      const bellEnv = atk * Math.exp(-t / (0.14 + vel * 0.18));
      for (let b = 0; b < bellFreqs.length; b++) {
        bell += Math.sin(2 * Math.PI * bellFreqs[b] * t) / (b + 1.15);
      }
      bell *= bellEnv * bellMix * (0.3 + vel * 0.85);
    }

    // Rivet sizzle shimmer (classic jazz sizzle ride / swish)
    let sizzle = 0;
    if (sizzleMix > 0) {
      const sizzlePulse = 0.55 + 0.45 * Math.sin(2 * Math.PI * 19 * t + Math.sin(2 * Math.PI * 7.3 * t));
      const sizzleEnv = Math.min(1, t / 0.04) * Math.exp(-t / (decaySlow * 1.45));
      sizzle = sizzleHp(nR) * sizzleEnv * sizzlePulse * sizzleMix * (0.45 + vel * 0.6);
    }

    const midL = softClip((washL + woodTip + bell + sizzle) * panL, 1.0 + vel * 0.22);
    const midR = softClip((washR + woodTip + bell + sizzle) * panR, 1.0 + vel * 0.22);
    L[i] = midL * (1 - width * 0.15) + midR * (width * 0.15);
    R[i] = midR * (1 - width * 0.15) + midL * (width * 0.15);
  }
  normalizeAndFade(L, R, 0.46 + vel * 0.42, 60);
  return { L, R };
}

const JAZZ_VOICES = [
  {
    id: 'kick_r',
    label: 'Bebop 18" Jazz Kick',
    gen: (vel, rr) => synthJazzKick(vel, rr, false),
  },
  {
    id: 'kick_l',
    label: 'Feathered Soft Jazz Kick',
    gen: (vel, rr) => synthJazzKick(vel, rr, true),
  },
  {
    id: 'snare',
    label: 'Vintage Maple Jazz Snare',
    gen: (vel, rr) => synthJazzSnare(vel, rr),
  },
  {
    id: 'hihat_closed',
    label: 'Warm Jazz Hi-Hat',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8100,
        dur: 0.16 + vel * 0.05,
        decayFast: 0.025,
        decaySlow: 0.058,
        hpHz: 4200,
        lpHz: 11800,
        woodTipMix: 0.55,
        woodTipHz: 3600,
        bellMix: 0.14,
        bellFreqs: [2850, 4410],
        pan: -0.35,
        width: 0.22,
      }),
  },
  {
    id: 'hihat_open',
    label: 'Lush Washy Jazz Hi-Hat',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8200,
        dur: 1.45,
        decayFast: 0.18,
        decaySlow: 0.54,
        hpHz: 3200,
        lpHz: 12500,
        woodTipMix: 0.35,
        woodTipHz: 3200,
        bellMix: 0.12,
        bellFreqs: [2420, 3980],
        pan: -0.35,
        width: 0.48,
      }),
  },
  {
    id: 'hihat_chick',
    label: 'Crisp Jazz Foot Chick (2 & 4)',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8300,
        dur: 0.13,
        decayFast: 0.020,
        decaySlow: 0.040,
        hpHz: 3400,
        lpHz: 11500,
        woodTipMix: 0.65,
        woodTipHz: 2950,
        bellMix: 0.26,
        bellFreqs: [2180, 3650],
        pan: -0.35,
        width: 0.2,
      }),
  },
  {
    id: 'tom_high',
    label: 'Bebop High Tom (12")',
    gen: (vel, rr) => synthJazzTom(vel, rr, 178, 232, 0.36, -0.24),
  },
  {
    id: 'tom_mid',
    label: 'Bebop Mid Tom (13")',
    gen: (vel, rr) => synthJazzTom(vel, rr, 138, 182, 0.42, 0.14),
  },
  {
    id: 'tom_floor',
    label: 'Resonant Jazz Floor Tom (14")',
    gen: (vel, rr) => synthJazzTom(vel, rr, 98, 132, 0.54, 0.44),
  },
  {
    id: 'crash',
    label: 'Dark Thin Jazz Crash',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8500,
        dur: 2.35,
        decayFast: 0.26,
        decaySlow: 0.88,
        hpHz: 1750,
        lpHz: 12800,
        woodTipMix: 0.24,
        woodTipHz: 2600,
        bellMix: 0.15,
        bellFreqs: [1480, 2690, 4120],
        pan: -0.48,
        width: 0.72,
      }),
  },
  {
    id: 'ride',
    label: 'Dark Hand-Hammered Jazz Ride',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8600,
        dur: 2.45,
        decayFast: 0.22,
        decaySlow: 0.92,
        hpHz: 1950,
        lpHz: 12400,
        woodTipMix: 0.88,
        woodTipHz: 2950,
        bellMix: vel > 0.82 ? 0.65 : 0.28,
        bellFreqs: [1320, 2240, 3580],
        pan: 0.46,
        width: 0.58,
      }),
  },
  {
    id: 'china',
    label: 'Sizzle Rivet Ride / Swish',
    gen: (vel, rr) =>
      synthJazzCymbal(vel, rr, {
        seedBase: 8700,
        dur: 2.6,
        decayFast: 0.24,
        decaySlow: 0.98,
        hpHz: 1450,
        lpHz: 12200,
        woodTipMix: 0.62,
        woodTipHz: 2550,
        bellMix: 0.22,
        bellFreqs: [980, 1790, 2940],
        sizzleMix: 0.52,
        pan: 0.50,
        width: 0.68,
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
  kit: 'jazz',
  sampleRate: SR,
  velocityLayers: VEL_LAYERS.map((v) => ({ id: v.id, min: v.range[0], max: v.range[1] })),
  voices: {},
};

let fileCount = 0;
const t0 = Date.now();

for (const voice of JAZZ_VOICES) {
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
      files.push(`samples/jazz/${filename}`);
      fileCount++;
    }
    manifest.voices[voice.id].layers[layer.id] = files;
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Wygenerowano ${fileCount} probek WAV perkusji jazzowej w ${Date.now() - t0} ms -> ${OUT_DIR}`);
