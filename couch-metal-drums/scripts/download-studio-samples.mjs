import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAMPLES_ROOT = path.resolve(__dirname, '..', 'public', 'samples');

const VIRT_RAW = 'https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/master/Samples/';
const SAL_RAW = 'https://raw.githubusercontent.com/studiorack/salamander-drumkit/master/Samples/';

const VEL_LAYERS = [
  { id: 'v1', min: 0.0, max: 0.34 },
  { id: 'v2', min: 0.34, max: 0.62 },
  { id: 'v3', min: 0.62, max: 0.85 },
  { id: 'v4', min: 0.85, max: 1.01 },
];

// 1. Real Studio Jazz Kit — Virtuosity Drums (CC0 1.0 Public Domain, Versilian Studios & Karoryfer Samples)
const STUDIO_JAZZ_SPEC = {
  dir: 'studio-jazz',
  kit: 'studio_jazz',
  baseUrl: VIRT_RAW,
  attribution: [
    'Virtuosity Drums (CC0 1.0 Universal - Public Domain)',
    'Recorded at Virtuosity Musical Instruments in Boston, MA.',
    'Performed by Austin McMahon. Produced by Versilian Studios & Karoryfer Samples.',
    'Source: https://github.com/sfzinstruments/virtuosity_drums',
  ].join('\n'),
  voices: {
    kick_r: {
      label: 'Virtuosity Jazz Kick (OH + Kick Mic)',
      gainBoost: 1.35,
      layers: {
        v1: ['oh/kick/oh_kick_snon_vl1_rr1.flac', 'oh/kick/oh_kick_snon_vl1_rr2.flac'],
        v2: ['oh/kick/oh_kick_snon_vl2_rr1.flac', 'oh/kick/oh_kick_snon_vl2_rr2.flac'],
        v3: ['oh/kick/oh_kick_snon_vl3_rr1.flac', 'oh/kick/oh_kick_snon_vl3_rr2.flac'],
        v4: ['oh/kick/oh_kick_snon_vl4_rr1.flac', 'oh/kick/oh_kick_snon_vl4_rr2.flac'],
      },
      closeLayers: {
        v1: ['kickmic/kick/kickmic_kick_snon_vl1_rr1.flac', 'kickmic/kick/kickmic_kick_snon_vl1_rr2.flac'],
        v2: ['kickmic/kick/kickmic_kick_snon_vl2_rr1.flac', 'kickmic/kick/kickmic_kick_snon_vl2_rr2.flac'],
        v3: ['kickmic/kick/kickmic_kick_snon_vl3_rr1.flac', 'kickmic/kick/kickmic_kick_snon_vl3_rr2.flac'],
        v4: ['kickmic/kick/kickmic_kick_snon_vl4_rr1.flac', 'kickmic/kick/kickmic_kick_snon_vl4_rr2.flac'],
      },
      closeGain: 0.9,
    },
    kick_l: {
      label: 'Virtuosity Soft Jazz Kick (Snares Off)',
      gainBoost: 1.3,
      layers: {
        v1: ['oh/kick/oh_kick_snoff_vl1_rr1.flac', 'oh/kick/oh_kick_snoff_vl1_rr2.flac'],
        v2: ['oh/kick/oh_kick_snoff_vl2_rr1.flac', 'oh/kick/oh_kick_snoff_vl2_rr2.flac'],
        v3: ['oh/kick/oh_kick_snoff_vl3_rr1.flac', 'oh/kick/oh_kick_snoff_vl3_rr2.flac'],
        v4: ['oh/kick/oh_kick_snoff_vl4_rr1.flac', 'oh/kick/oh_kick_snoff_vl4_rr2.flac'],
      },
      closeLayers: {
        v1: ['kickmic/kick/kickmic_kick_snoff_vl1_rr1.flac', 'kickmic/kick/kickmic_kick_snoff_vl1_rr2.flac'],
        v2: ['kickmic/kick/kickmic_kick_snoff_vl2_rr1.flac', 'kickmic/kick/kickmic_kick_snoff_vl2_rr2.flac'],
        v3: ['kickmic/kick/kickmic_kick_snoff_vl3_rr1.flac', 'kickmic/kick/kickmic_kick_snoff_vl3_rr2.flac'],
        v4: ['kickmic/kick/kickmic_kick_snoff_vl4_rr1.flac', 'kickmic/kick/kickmic_kick_snoff_vl4_rr2.flac'],
      },
      closeGain: 0.85,
    },
    snare: {
      label: 'Virtuosity Jazz Snare (OH + Close Mic + Rimshot)',
      gainBoost: 1.25,
      layers: {
        v1: ['oh/snare/oh_snare_center_vl6.flac', 'oh/snare/oh_snare_center_vl8.flac'],
        v2: ['oh/snare/oh_snare_center_vl16.flac', 'oh/snare/oh_snare_center_vl18.flac'],
        v3: ['oh/snare/oh_snare_center_vl28.flac', 'oh/snare/oh_snare_center_vl30.flac'],
        v4: ['oh/snare/oh_snare_rimshot_vl10.flac', 'oh/snare/oh_snare_rimshot_vl12.flac'],
      },
      closeLayers: {
        v1: ['snaremic/snare/snaremic_snare_center_vl6.flac', 'snaremic/snare/snaremic_snare_center_vl8.flac'],
        v2: ['snaremic/snare/snaremic_snare_center_vl16.flac', 'snaremic/snare/snaremic_snare_center_vl18.flac'],
        v3: ['snaremic/snare/snaremic_snare_center_vl28.flac', 'snaremic/snare/snaremic_snare_center_vl30.flac'],
        v4: ['snaremic/snare/snaremic_snare_rimshot_vl10.flac', 'snaremic/snare/snaremic_snare_rimshot_vl12.flac'],
      },
      closeGain: 0.72,
    },
    hihat_closed: {
      label: 'Virtuosity Jazz Hi-Hat (Closed)',
      gainBoost: 1.25,
      layers: {
        v1: ['oh/hh/oh_hh_closed_vl1_rr1.flac', 'oh/hh/oh_hh_closed_vl1_rr2.flac'],
        v2: ['oh/hh/oh_hh_closed_vl2_rr1.flac', 'oh/hh/oh_hh_closed_vl2_rr2.flac'],
        v3: ['oh/hh/oh_hh_closed_vl3_rr1.flac', 'oh/hh/oh_hh_closed_vl3_rr2.flac'],
        v4: ['oh/hh/oh_hh_closed_vl4_rr1.flac', 'oh/hh/oh_hh_closed_vl4_rr2.flac'],
      },
    },
    hihat_open: {
      label: 'Virtuosity Jazz Hi-Hat (Open)',
      gainBoost: 1.2,
      layers: {
        v1: ['oh/hh/oh_hh_open_vl1_rr1.flac', 'oh/hh/oh_hh_open_vl1_rr2.flac'],
        v2: ['oh/hh/oh_hh_open_vl2_rr1.flac', 'oh/hh/oh_hh_open_vl2_rr2.flac'],
        v3: ['oh/hh/oh_hh_open_vl3_rr1.flac', 'oh/hh/oh_hh_open_vl3_rr2.flac'],
        v4: ['oh/hh/oh_hh_open_vl4_rr1.flac', 'oh/hh/oh_hh_open_vl4_rr2.flac'],
      },
    },
    hihat_chick: {
      label: 'Virtuosity Jazz Hi-Hat Pedal (Chick)',
      gainBoost: 1.35,
      layers: {
        v1: ['oh/hh/oh_hh_pedal_vl1_rr1.flac', 'oh/hh/oh_hh_pedal_vl1_rr2.flac'],
        v2: ['oh/hh/oh_hh_pedal_vl2_rr1.flac', 'oh/hh/oh_hh_pedal_vl2_rr2.flac'],
        v3: ['oh/hh/oh_hh_pedal_vl3_rr1.flac', 'oh/hh/oh_hh_pedal_vl3_rr2.flac'],
        v4: ['oh/hh/oh_hh_pedal_vl3_rr3.flac', 'oh/hh/oh_hh_pedal_vl3_rr4.flac'],
      },
    },
    tom_high: {
      label: 'Virtuosity Rack Tom',
      gainBoost: 1.3,
      layers: {
        v1: ['oh/htom/oh_htom_center_vl3.flac', 'oh/htom/oh_htom_center_vl4.flac'],
        v2: ['oh/htom/oh_htom_center_vl7.flac', 'oh/htom/oh_htom_center_vl8.flac'],
        v3: ['oh/htom/oh_htom_center_vl11.flac', 'oh/htom/oh_htom_center_vl12.flac'],
        v4: ['oh/htom/oh_htom_center_vl15.flac', 'oh/htom/oh_htom_center_vl16.flac'],
      },
    },
    tom_mid: {
      label: 'Virtuosity Mid Tom (Tuned)',
      gainBoost: 1.3,
      pitchRate: 0.84,
      layers: {
        v1: ['oh/htom/oh_htom_offcenter_vl3.flac', 'oh/htom/oh_htom_offcenter_vl4.flac'],
        v2: ['oh/htom/oh_htom_offcenter_vl7.flac', 'oh/htom/oh_htom_offcenter_vl8.flac'],
        v3: ['oh/htom/oh_htom_offcenter_vl11.flac', 'oh/htom/oh_htom_offcenter_vl12.flac'],
        v4: ['oh/htom/oh_htom_offcenter_vl15.flac', 'oh/htom/oh_htom_offcenter_vl16.flac'],
      },
    },
    tom_floor: {
      label: 'Virtuosity Floor Tom',
      gainBoost: 1.35,
      layers: {
        v1: ['oh/ltom/oh_ltom_center_vl3.flac', 'oh/ltom/oh_ltom_center_vl4.flac'],
        v2: ['oh/ltom/oh_ltom_center_vl7.flac', 'oh/ltom/oh_ltom_center_vl8.flac'],
        v3: ['oh/ltom/oh_ltom_center_vl11.flac', 'oh/ltom/oh_ltom_center_vl12.flac'],
        v4: ['oh/ltom/oh_ltom_center_vl15.flac', 'oh/ltom/oh_ltom_center_vl16.flac'],
      },
    },
    crash: {
      label: 'Virtuosity Jazz Crash',
      gainBoost: 1.2,
      layers: {
        v1: ['oh/crash/oh_crash_crash_vl1_rr1.flac', 'oh/crash/oh_crash_crash_vl1_rr2.flac'],
        v2: ['oh/crash/oh_crash_crash_vl2_rr1.flac', 'oh/crash/oh_crash_crash_vl2_rr2.flac'],
        v3: ['oh/crash/oh_crash_crash_vl3_rr1.flac', 'oh/crash/oh_crash_crash_vl3_rr2.flac'],
        v4: ['oh/crash/oh_crash_crash_vl3_rr3.flac', 'oh/crash/oh_crash_crash_vl3_rr4.flac'],
      },
    },
    ride: {
      label: 'Virtuosity Jazz Ride (+ Real Bell on V4)',
      gainBoost: 1.25,
      layers: {
        v1: ['oh/ride/oh_ride_ride_vl1_rr1.flac', 'oh/ride/oh_ride_ride_vl1_rr2.flac'],
        v2: ['oh/ride/oh_ride_ride_vl2_rr1.flac', 'oh/ride/oh_ride_ride_vl2_rr2.flac'],
        v3: ['oh/ride/oh_ride_ride_vl3_rr1.flac', 'oh/ride/oh_ride_ride_vl3_rr2.flac'],
        v4: ['oh/ride/oh_ride_bell_vl3_rr1.flac', 'oh/ride/oh_ride_bell_vl3_rr2.flac'],
      },
    },
    china: {
      label: 'Virtuosity Sizzle Cymbal',
      gainBoost: 1.2,
      layers: {
        v1: ['oh/crash/oh_crash_sizzle_vl1_rr1.flac', 'oh/crash/oh_crash_sizzle_vl1_rr2.flac'],
        v2: ['oh/crash/oh_crash_sizzle_vl2_rr1.flac', 'oh/crash/oh_crash_sizzle_vl2_rr2.flac'],
        v3: ['oh/crash/oh_crash_sizzle_vl3_rr1.flac', 'oh/crash/oh_crash_sizzle_vl3_rr2.flac'],
        v4: ['oh/crash/oh_crash_sizzle_vl3_rr3.flac', 'oh/crash/oh_crash_sizzle_vl3_rr4.flac'],
      },
    },
  },
};

// 2. Real Studio Rock/Metal Kit — Salamander Drumkit (CC-BY 3.0 by Alexander Holm)
const STUDIO_ROCK_SPEC = {
  dir: 'studio-rock',
  kit: 'studio_rock',
  baseUrl: SAL_RAW,
  attribution: [
    'Salamander Drumkit (CC-BY 3.0) by Alexander Holm',
    'Source: https://github.com/studiorack/salamander-drumkit',
  ].join('\n'),
  voices: {
    kick_r: {
      label: 'Salamander Acoustic Kick R',
      gainBoost: 1.35,
      layers: {
        v1: ['kick_OH_P_2.flac', 'kick_OH_P_4.flac'],
        v2: ['kick_OH_F_3.flac', 'kick_OH_F_5.flac'],
        v3: ['kick_OH_F_9.flac', 'kick_OH_F_11.flac'],
        v4: ['kick_OH_FF_9.flac', 'kick_OH_FF_11.flac'],
      },
    },
    kick_l: {
      label: 'Salamander Acoustic Kick L (Double Bass)',
      gainBoost: 1.35,
      layers: {
        v1: ['kick2_OH_P_2.flac', 'kick2_OH_P_4.flac'],
        v2: ['kick2_OH_F_3.flac', 'kick2_OH_F_5.flac'],
        v3: ['kick2_OH_F_9.flac', 'kick2_OH_F_11.flac'],
        v4: ['kick2_OH_FF_9.flac', 'kick2_OH_FF_11.flac'],
      },
    },
    snare: {
      label: 'Salamander Acoustic Snare (Ghost -> FF)',
      gainBoost: 1.25,
      layers: {
        v1: ['snare_OH_Ghost_4.flac', 'snare_OH_Ghost_7.flac'],
        v2: ['snare_OH_MP_6.flac', 'snare_OH_MP_10.flac'],
        v3: ['snare_OH_F_7.flac', 'snare_OH_F_10.flac'],
        v4: ['snare_OH_FF_7.flac', 'snare_OH_FF_9.flac'],
      },
    },
    hihat_closed: {
      label: 'Salamander Closed Hi-Hat',
      gainBoost: 1.25,
      layers: {
        v1: ['hihatClosed_OH_P_4.flac', 'hihatClosed_OH_P_7.flac'],
        v2: ['hihatClosed_OH_P_14.flac', 'hihatClosed_OH_P_17.flac'],
        v3: ['hihatClosed_OH_F_6.flac', 'hihatClosed_OH_F_9.flac'],
        v4: ['hihatClosed_OH_F_15.flac', 'hihatClosed_OH_F_18.flac'],
      },
    },
    hihat_open: {
      label: 'Salamander Open Hi-Hat',
      gainBoost: 1.2,
      layers: {
        v1: ['hihatOpen_OH_P_2.flac', 'hihatOpen_OH_P_5.flac'],
        v2: ['hihatOpen_OH_F_2.flac', 'hihatOpen_OH_F_4.flac'],
        v3: ['hihatOpen_OH_FF_2.flac', 'hihatOpen_OH_FF_4.flac'],
        v4: ['hihatOpen_OH_FF_5.flac', 'hihatOpen_OH_FF_6.flac'],
      },
    },
    hihat_chick: {
      label: 'Salamander Hi-Hat Pedal Chick',
      gainBoost: 1.35,
      layers: {
        v1: ['hihatFoot_OH_MP_2.flac', 'hihatFoot_OH_MP_4.flac'],
        v2: ['hihatFoot_OH_MP_6.flac', 'hihatFoot_OH_MP_8.flac'],
        v3: ['hihatFoot_OH_MP_10.flac', 'hihatFoot_OH_MP_12.flac'],
        v4: ['hihatFootStomp_OH_MP_2.flac', 'hihatFootStomp_OH_MP_4.flac'],
      },
    },
    tom_high: {
      label: 'Salamander High Tom',
      gainBoost: 1.3,
      layers: {
        v1: ['hiTom_OH_P_3.flac', 'hiTom_OH_P_6.flac'],
        v2: ['hiTom_OH_F_3.flac', 'hiTom_OH_F_6.flac'],
        v3: ['hiTom_OH_FF_4.flac', 'hiTom_OH_FF_7.flac'],
        v4: ['hiTom_OH_FF_10.flac', 'hiTom_OH_FF_12.flac'],
      },
    },
    tom_mid: {
      label: 'Salamander Mid Tom (Tuned)',
      gainBoost: 1.3,
      pitchRate: 0.80,
      layers: {
        v1: ['hiTom_OH_P_4.flac', 'hiTom_OH_P_7.flac'],
        v2: ['hiTom_OH_F_4.flac', 'hiTom_OH_F_7.flac'],
        v3: ['hiTom_OH_FF_5.flac', 'hiTom_OH_FF_8.flac'],
        v4: ['hiTom_OH_FF_9.flac', 'hiTom_OH_FF_11.flac'],
      },
    },
    tom_floor: {
      label: 'Salamander Floor Tom',
      gainBoost: 1.35,
      layers: {
        v1: ['loTom_OH_PP_2.flac', 'loTom_OH_PP_5.flac'],
        v2: ['loTom_OH_MP_4.flac', 'loTom_OH_MP_8.flac'],
        v3: ['loTom_OH_FF_3.flac', 'loTom_OH_FF_5.flac'],
        v4: ['loTom_OH_FF_7.flac', 'loTom_OH_FF_8.flac'],
      },
    },
    crash: {
      label: 'Salamander Crash Cymbal',
      gainBoost: 1.2,
      layers: {
        v1: ['crash1_OH_P_1.flac', 'crash1_OH_P_3.flac'],
        v2: ['crash1_OH_P_4.flac', 'crash1_OH_P_5.flac'],
        v3: ['crash1_OH_FF_2.flac', 'crash1_OH_FF_5.flac'],
        v4: ['crash2_OH_FF_6.flac', 'crash2_OH_FF_8.flac'],
      },
    },
    ride: {
      label: 'Salamander Ride (+ Real Bell on V4)',
      gainBoost: 1.25,
      layers: {
        v1: ['ride1_OH_MP_2.flac', 'ride1_OH_MP_4.flac'],
        v2: ['ride1_OH_MP_6.flac', 'ride1_OH_MP_8.flac'],
        v3: ['ride1_OH_FF_2.flac', 'ride1_OH_FF_4.flac'],
        v4: ['ride1Bell_OH_F_4.flac', 'ride1Bell_OH_F_6.flac'],
      },
    },
    china: {
      label: 'Salamander China Cymbal',
      gainBoost: 1.2,
      layers: {
        v1: ['china1_OH_FF_1.flac', 'china1_OH_FF_2.flac'],
        v2: ['china1_OH_FF_3.flac', 'china1_OH_FF_4.flac'],
        v3: ['china1_OH_FF_5.flac', 'china1_OH_FF_6.flac'],
        v4: ['china1_OH_FF_7.flac', 'china1_OH_FF_8.flac'],
      },
    },
  },
};

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 2000) {
    return { skipped: true, bytes: fs.statSync(destPath).size };
  }
  const resp = await fetch(url, { headers: { 'User-Agent': 'couch-metal-drums-downloader' } });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${url}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return { skipped: false, bytes: buf.length };
}

async function processKit(spec) {
  const outDir = path.join(SAMPLES_ROOT, spec.dir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'ATTRIBUTION.txt'), spec.attribution + '\n');

  const tasks = [];
  const manifest = {
    kit: spec.kit,
    attribution: spec.attribution,
    velocityLayers: VEL_LAYERS,
    voices: {},
  };

  for (const [voiceId, vSpec] of Object.entries(spec.voices)) {
    const voiceEntry = {
      label: vSpec.label,
      gainBoost: vSpec.gainBoost || 1.0,
      pitchRate: vSpec.pitchRate || 1.0,
      closeGain: vSpec.closeGain || 0,
      layers: {},
    };
    if (vSpec.closeLayers) voiceEntry.closeLayers = {};

    for (const [layerId, relUrls] of Object.entries(vSpec.layers)) {
      voiceEntry.layers[layerId] = [];
      relUrls.forEach((rel, idx) => {
        const localName = `${voiceId}_${layerId}_rr${idx + 1}.flac`;
        voiceEntry.layers[layerId].push(`samples/${spec.dir}/${localName}`);
        tasks.push({ url: spec.baseUrl + rel, dest: path.join(outDir, localName) });
      });
    }

    if (vSpec.closeLayers) {
      for (const [layerId, relUrls] of Object.entries(vSpec.closeLayers)) {
        voiceEntry.closeLayers[layerId] = [];
        relUrls.forEach((rel, idx) => {
          const localName = `${voiceId}_close_${layerId}_rr${idx + 1}.flac`;
          voiceEntry.closeLayers[layerId].push(`samples/${spec.dir}/${localName}`);
          tasks.push({ url: spec.baseUrl + rel, dest: path.join(outDir, localName) });
        });
      }
    }

    manifest.voices[voiceId] = voiceEntry;
  }

  let done = 0;
  let totalBytes = 0;
  const queue = [...tasks];
  const concurrency = 8;

  const worker = async () => {
    while (queue.length > 0) {
      const t = queue.shift();
      const res = await downloadFile(t.url, t.dest);
      done++;
      totalBytes += res.bytes;
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`[${spec.dir}] Pobrano/zweryfikowano ${done} plikow FLAC (${(totalBytes / 1024 / 1024).toFixed(1)} MB)`);
}

const t0 = Date.now();
await processKit(STUDIO_JAZZ_SPEC);
await processKit(STUDIO_ROCK_SPEC);
console.log(`Zakonczono w ${((Date.now() - t0) / 1000).toFixed(1)} s!`);
