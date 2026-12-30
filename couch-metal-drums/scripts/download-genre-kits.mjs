import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAMPLES_ROOT = path.resolve(__dirname, '..', 'public', 'samples');
const LIB_ROOT = path.join(SAMPLES_ROOT, 'lib');
const KITS_ROOT = path.join(SAMPLES_ROOT, 'kits');

const ORAMICS_RAW = 'https://raw.githubusercontent.com/oramics/sampled/master/';
const TIDAL_RAW = 'https://raw.githubusercontent.com/ritchse/tidal-drum-machines/main/machines/';
const VIRT_RAW = 'https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/master/Samples/';

const VEL_LAYERS = [
  { id: 'v1', min: 0.0, max: 0.34 },
  { id: 'v2', min: 0.34, max: 0.62 },
  { id: 'v3', min: 0.62, max: 0.85 },
  { id: 'v4', min: 0.85, max: 1.01 },
];

// Helper to create 4 velocity layers from an array of 1..5+ file paths
function mapVel(list) {
  const pick = (i) => list[Math.min(list.length - 1, Math.max(0, i))];
  if (list.length >= 5) {
    return {
      v1: [pick(0), pick(1)],
      v2: [pick(1), pick(2)],
      v3: [pick(2), pick(3)],
      v4: [pick(3), pick(4)],
    };
  }
  if (list.length === 4) {
    return {
      v1: [pick(0)],
      v2: [pick(1)],
      v3: [pick(2)],
      v4: [pick(3)],
    };
  }
  if (list.length === 3) {
    return {
      v1: [pick(0)],
      v2: [pick(0), pick(1)],
      v3: [pick(1), pick(2)],
      v4: [pick(2)],
    };
  }
  if (list.length === 2) {
    return {
      v1: [pick(0)],
      v2: [pick(0), pick(1)],
      v3: [pick(1), pick(0)],
      v4: [pick(1)],
    };
  }
  return { v1: [pick(0)], v2: [pick(0)], v3: [pick(0)], v4: [pick(0)] };
}

// Track unique downloads: localRelPath (under samples/) -> remoteUrl
const downloads = new Map();

function reg(sourceBase, remoteRel, localSubDir, localFileName = null) {
  const cleanName = (localFileName || path.basename(remoteRel)).replace(/\s+/g, '_');
  const relUnderSamples = `samples/lib/${localSubDir}/${cleanName}`;
  const encodedRemote = remoteRel.split('/').map(encodeURIComponent).join('/');
  downloads.set(relUnderSamples, sourceBase + encodedRemote);
  return relUnderSamples;
}

function avlSeries(prefix, count = 5) {
  const out = [];
  for (let i = 1; i <= count; i++) {
    out.push(reg(ORAMICS_RAW, `DRUMS/avl-drumkits-1.1/${prefix}-${i}.wav`, 'avl'));
  }
  return out;
}

function pearl(name) {
  return reg(ORAMICS_RAW, `DRUMS/pearl-master-studio/samples/${name}`, 'pearl-studio');
}

function tr909(rel) {
  return reg(TIDAL_RAW, `RolandTR909/${rel}`, 'tr909');
}

function tr808(rel) {
  return reg(TIDAL_RAW, `RolandTR808/${rel}`, 'tr808');
}

function linn(rel) {
  return reg(TIDAL_RAW, `LinnDrum/${rel}`, 'linndrum');
}

function simmons(rel) {
  return reg(TIDAL_RAW, `SimmonsSDS5/${rel}`, 'simmons');
}

function mpc(rel) {
  return reg(TIDAL_RAW, `AkaiMPC60/${rel}`, 'mpc60');
}

function virtMic(mic, rel) {
  return reg(VIRT_RAW, `${mic}/${rel}`, `virtuosity-${mic}`);
}

// --- Register all real audio files ---
// AVL Drumkits (Red Zeppelin Ludwig 26" & Black Pearl 22")
const avlLudwigKick = avlSeries('36-Ludwig26Kick');
const avlPearlKick = avlSeries('36-Pearl22Kick');
const avlSideStick = avlSeries('37-SideStick');
const avlPearlSnare = avlSeries('38-PearlSnare');
const avlPearlSnare2 = avlSeries('38-PearlSnare2');
const avlPearlSnare2Edge = avlSeries('40-PearlSnare2Edge');
const avlPorkpieSnare = avlSeries('38-PorkpieSnare');
const avlPorkpieEdge = avlSeries('40-PorkpieSnareEdge');
const avlHandClap = avlSeries('39-HandClap');
const avlLudwig14Tom = avlSeries('45-Ludwig14Tom');
const avlLudwig16Floor = avlSeries('41-Ludwig16FloorTom');
const avlLudwig18Floor = avlSeries('43-Ludwig18FloorTom');
const avlPearl12Tom = avlSeries('45-Pearl12Tom');
const avlPearl13Tom = avlSeries('47-Pearl13Tom2');
const avlPearl16Floor = avlSeries('41-Pearl16FloorTom');
const avlHatClosed = avlSeries('42-SabianRockHatClosed');
const avlHatPedal = avlSeries('44-SabianRockHatPedal');
const avlHatSemiOpen = avlSeries('46-SabianRockHatSemiOpen');
const avlHatSwish = avlSeries('48-SabianRockHatSwish');
const avlSabian16Crash = avlSeries('49-SabianAA16Crash');
const avlSabian17Crash = avlSeries('57-SabianAAX17Crash');
const avlZildjian20Crash = avlSeries('49-ZildjianA20Crash');
const avlZildjianK17Crash = avlSeries('57-ZildjianK17Crash');
const avlSabianRide = avlSeries('51-SabianAAX20Ride');
const avlSabianRideBell = avlSeries('53-SabianAAX20RideBell');
const avlZildjianRide = avlSeries('51-ZildjianA24Ride');
const avlZildjianRideBell = avlSeries('53-ZildjianA24RideBell');
const avlPaiste2002 = avlSeries('60-Paiste2002-22');
const avlSplash = avlSeries('55-ZildjianA10Splash');
const avlCowbell = avlSeries('56-Cowbell');
const avlTambourine = avlSeries('54-Tambourine');

// Pearl Master Studio (Pop)
const pmKick = pearl('kick-01.wav');
const pmSnare1 = pearl('snare-01.wav');
const pmSnare2 = pearl('snare-02.wav');
const pmSnare3 = pearl('snare-03.wav');
const pmHatC = pearl('hihat-closed.wav');
const pmHatO = pearl('hihat-open.wav');
const pmTom1 = pearl('tom-01.wav');
const pmTom2 = pearl('tom-02.wav');
const pmTom3 = pearl('tom-03.wav');
const pmCrash1 = pearl('crash-01.wav');
const pmCrash2 = pearl('crash-02.wav');
const pmRide1 = pearl('ride-01.wav');
const pmRide2 = pearl('ride-02.wav');
const pmSplash1 = pearl('splash-01.wav');
const pmSplash2 = pearl('splash-02.wav');

// Roland TR-909 (Acid / Techno / House)
const r909Bd = ['rolandtr909-bd/Bassdrum-01.wav', 'rolandtr909-bd/Bassdrum-02.wav', 'rolandtr909-bd/Bassdrum-03.wav', 'rolandtr909-bd/Bassdrum-04.wav'].map(tr909);
const r909Sd = ['rolandtr909-sd/sd01.wav', 'rolandtr909-sd/sd02.wav', 'rolandtr909-sd/sd04.wav', 'rolandtr909-sd/naredrum.wav'].map(tr909);
const r909Cp = ['rolandtr909-cp/cp01.wav', 'rolandtr909-cp/cp02.wav', 'rolandtr909-cp/cp03.wav', 'rolandtr909-cp/Clap.wav'].map(tr909);
const r909Hh = ['rolandtr909-hh/hh01.wav', 'rolandtr909-hh/hh02.wav', 'rolandtr909-hh/hh03.wav', 'rolandtr909-hh/hh04.wav'].map(tr909);
const r909Oh = ['rolandtr909-oh/oh01.wav', 'rolandtr909-oh/oh02.wav', 'rolandtr909-oh/oh03.wav', 'rolandtr909-oh/Hat Open.wav'].map(tr909);
const r909Rim = ['rolandtr909-rim/rs01.wav', 'rolandtr909-rim/rs02.wav', 'rolandtr909-rim/Rimhot.wav'].map(tr909);
const r909Ht = ['rolandtr909-ht/ht01.wav', 'rolandtr909-ht/ht03.wav', 'rolandtr909-ht/ht05.wav', 'rolandtr909-ht/Tom H.wav'].map(tr909);
const r909Mt = ['rolandtr909-mt/mt01.wav', 'rolandtr909-mt/mt03.wav', 'rolandtr909-mt/mt05.wav', 'rolandtr909-mt/Tom M.wav'].map(tr909);
const r909Lt = ['rolandtr909-lt/lt01.wav', 'rolandtr909-lt/lt03.wav', 'rolandtr909-lt/lt05.wav', 'rolandtr909-lt/Tom L.wav'].map(tr909);
const r909Cr = ['rolandtr909-cr/cr01.wav', 'rolandtr909-cr/cr02.wav', 'rolandtr909-cr/cr03.wav', 'rolandtr909-cr/Crash.wav'].map(tr909);
const r909Rd = ['rolandtr909-rd/rd01.wav', 'rolandtr909-rd/rd02.wav', 'rolandtr909-rd/rd03.wav', 'rolandtr909-rd/Ride.wav'].map(tr909);

// Roland TR-808 (Hip-Hop / Trap)
const r808Bd = ['rolandtr808-bd/BD0025.WAV', 'rolandtr808-bd/BD2550.WAV', 'rolandtr808-bd/BD5075.WAV', 'rolandtr808-bd/BD7575.WAV'].map(tr808);
const r808BdShort = ['rolandtr808-bd/BD0000.WAV', 'rolandtr808-bd/BD1010.WAV', 'rolandtr808-bd/BD2510.WAV', 'rolandtr808-bd/BD5010.WAV'].map(tr808);
const r808Sd = ['rolandtr808-sd/SD0025.WAV', 'rolandtr808-sd/SD2550.WAV', 'rolandtr808-sd/SD5050.WAV', 'rolandtr808-sd/SD7575.WAV'].map(tr808);
const r808Cp = ['rolandtr808-cp/cp0.wav', 'rolandtr808-cp/cp1.wav', 'rolandtr808-cp/cp2.wav', 'rolandtr808-cp/cp3.wav'].map(tr808);
const r808Ch = tr808('rolandtr808-hh/CH.WAV');
const r808Oh = ['rolandtr808-oh/OH00.WAV', 'rolandtr808-oh/OH25.WAV', 'rolandtr808-oh/OH50.WAV', 'rolandtr808-oh/OH75.WAV'].map(tr808);
const r808Rim = tr808('rolandtr808-rim/RS.WAV');
const r808Ht = ['rolandtr808-ht/HT00.WAV', 'rolandtr808-ht/HT25.WAV', 'rolandtr808-ht/HT50.WAV', 'rolandtr808-ht/HT75.WAV'].map(tr808);
const r808Mt = ['rolandtr808-mt/MT00.WAV', 'rolandtr808-mt/MT25.WAV', 'rolandtr808-mt/MT50.WAV', 'rolandtr808-mt/MT75.WAV'].map(tr808);
const r808Lt = ['rolandtr808-lt/LT00.WAV', 'rolandtr808-lt/LT25.WAV', 'rolandtr808-lt/LT50.WAV', 'rolandtr808-lt/LT75.WAV'].map(tr808);
const r808Cy = ['rolandtr808-cr/CY0010.WAV', 'rolandtr808-cr/CY0025.WAV', 'rolandtr808-cr/CY0050.WAV', 'rolandtr808-cr/CY0075.WAV'].map(tr808);
const r808Cb = ['rolandtr808-cb/CB.WAV', 'rolandtr808-cb/Cowbell.wav'].map(tr808);

// LinnDrum LM-2 + Simmons SDS-5 (Disco)
const lBd = linn('linndrum-bd/Bassdrum.wav');
const lSd = ['linndrum-sd/0Snarderum-01.wav', 'linndrum-sd/0Snarderum-02.wav', 'linndrum-sd/0Snarderum-03.wav'].map(linn);
const lCp = linn('linndrum-cp/Clap.wav');
const lHh = ['linndrum-hh/Hat Closed-01.wav', 'linndrum-hh/Hat Closed-02.wav', 'linndrum-hh/Hat Closed-03.wav'].map(linn);
const lOh = linn('linndrum-oh/Hat Open.wav');
const lCr = linn('linndrum-cr/Crash.wav');
const lRd = linn('linndrum-rd/Ride.wav');
const lCb = linn('linndrum-cb/Cowbell.wav');
const lTb = linn('linndrum-tb/Tambourine.wav');
const sHt = ['simmonssds5-ht/Tom-01.wav', 'simmonssds5-ht/Tom-04.wav', 'simmonssds5-ht/Tom-05.wav'].map(simmons);
const sMt = ['simmonssds5-mt/Tom-02.wav', 'simmonssds5-mt/Tom-03.wav'].map(simmons);
const sLt = ['simmonssds5-lt/Tom-07.wav', 'simmonssds5-lt/Tom-10.wav', 'simmonssds5-lt/Tom-13.wav'].map(simmons);
const sBd = ['simmonssds5-bd/Bassdrum-02.wav', 'simmonssds5-bd/Bassdrum-05.wav', 'simmonssds5-bd/Bassdrum-08.wav'].map(simmons);

// Akai MPC60 (Lo-Fi / Boom-Bap)
const mpcBd = [mpc('akaimpc60-bd/0 Bassdrum.wav'), mpc('akaimpc60-bd/Bassdrum Gated.wav')];
const mpcSd = ['akaimpc60-sd/Snare 1.wav', 'akaimpc60-sd/Snare 2.wav', 'akaimpc60-sd/Snare 3.wav'].map(mpc);
const mpcCp = mpc('akaimpc60-cp/Clap.wav');
const mpcRim = mpc('akaimpc60-rim/Rim Gated.wav');

// Virtuosity Room Mics (Ambient)
const vRoomKick = [
  virtMic('room', 'kick/room_kick_snoff_vl1_rr1.flac'),
  virtMic('room', 'kick/room_kick_snoff_vl2_rr1.flac'),
  virtMic('room', 'kick/room_kick_snoff_vl3_rr1.flac'),
  virtMic('room', 'kick/room_kick_snoff_vl4_rr1.flac'),
];
const vRoomSnare = [
  virtMic('room', 'snare/room_snare_center_vl6.flac'),
  virtMic('room', 'snare/room_snare_center_vl16.flac'),
  virtMic('room', 'snare/room_snare_center_vl26.flac'),
  virtMic('room', 'snare/room_snare_crossstick_vl12.flac'),
];
const vRoomHatC = [1, 2, 3, 4].map((v) => virtMic('room', `hh/room_hh_closed_vl${v}_rr1.flac`));
const vRoomHatO = [1, 2, 3, 4].map((v) => virtMic('room', `hh/room_hh_open_vl${v}_rr1.flac`));
const vRoomHatP = [1, 2, 3].map((v) => virtMic('room', `hh/room_hh_pedal_vl${v}_rr1.flac`));
const vRoomHtom = [3, 7, 11, 15].map((v) => virtMic('room', `htom/room_htom_center_vl${v}.flac`));
const vRoomLtom = [3, 7, 11, 15].map((v) => virtMic('room', `ltom/room_ltom_center_vl${v}.flac`));
const vRoomCrash = [1, 2, 3].map((v) => virtMic('room', `crash/room_crash_crash_vl${v}_rr1.flac`));
const vRoomSizzle = [1, 2, 3].map((v) => virtMic('room', `crash/room_crash_sizzle_vl${v}_rr1.flac`));
const vRoomFlatRide = [1, 2, 3].map((v) => virtMic('room', `flatride/room_flatride_ride_vl${v}_rr1.flac`));

// Virtuosity Lo-Fi Vintage Ribbon Mic (Lo-Fi / Boom-Bap)
const vLofiKick = [1, 2, 3, 4].map((v) => virtMic('lofi', `kick/lofi_kick_snon_vl${v}_rr1.flac`));
const vLofiSnare = [
  virtMic('lofi', 'snare/lofi_snare_center_vl8.flac'),
  virtMic('lofi', 'snare/lofi_snare_center_vl18.flac'),
  virtMic('lofi', 'snare/lofi_snare_center_vl28.flac'),
  virtMic('lofi', 'snare/lofi_snare_rimshot_vl10.flac'),
];
const vLofiHatC = [1, 2, 3, 4].map((v) => virtMic('lofi', `hh/lofi_hh_closed_vl${v}_rr1.flac`));
const vLofiHatO = [1, 2, 3, 4].map((v) => virtMic('lofi', `hh/lofi_hh_open_vl${v}_rr1.flac`));
const vLofiHatP = [1, 2, 3].map((v) => virtMic('lofi', `hh/lofi_hh_pedal_vl${v}_rr1.flac`));
const vLofiHtom = [3, 7, 11, 15].map((v) => virtMic('lofi', `htom/lofi_htom_center_vl${v}.flac`));
const vLofiLtom = [3, 7, 11, 15].map((v) => virtMic('lofi', `ltom/lofi_ltom_center_vl${v}.flac`));
const vLofiCrash = [1, 2, 3].map((v) => virtMic('lofi', `crash/lofi_crash_crash_vl${v}_rr1.flac`));
const vLofiRide = [1, 2, 3].map((v) => virtMic('lofi', `ride/lofi_ride_ride_vl${v}_rr1.flac`));
const vLofiSizzle = [1, 2, 3].map((v) => virtMic('lofi', `crash/lofi_crash_sizzle_vl${v}_rr1.flac`));

// --- Build Genre Kit Manifests ---
const KIT_MANIFESTS = {
  rock: {
    kit: 'rock',
    attribution: 'AVL Red Zeppelin Drumkit (Ludwig 26", Porkpie Snare, Zildjian A, Paiste 2002) via Oramics/sampled',
    voices: {
      kick_r: { label: 'Ludwig 26" Rock Kick', gainBoost: 1.25, layers: mapVel(avlLudwigKick) },
      kick_l: { label: 'Ludwig 26" Kick L', gainBoost: 1.2, pitchRate: 1.03, layers: mapVel(avlLudwigKick) },
      snare: {
        label: 'Porkpie Rock Snare (+ Edge V4)',
        gainBoost: 1.2,
        layers: {
          v1: [avlPorkpieSnare[0], avlPorkpieSnare[1]],
          v2: [avlPorkpieSnare[1], avlPorkpieSnare[2]],
          v3: [avlPorkpieSnare[3], avlPorkpieSnare[4]],
          v4: [avlPorkpieEdge[3], avlPorkpieEdge[4]],
        },
      },
      hihat_closed: { label: 'Sabian Rock Hat Closed', gainBoost: 1.15, layers: mapVel(avlHatClosed) },
      hihat_open: { label: 'Sabian Rock Hat Open/Swish', gainBoost: 1.15, layers: mapVel(avlHatSwish) },
      hihat_chick: { label: 'Sabian Rock Hat Pedal', gainBoost: 1.25, layers: mapVel(avlHatPedal) },
      tom_high: { label: 'Ludwig 14" Rack Tom', gainBoost: 1.25, layers: mapVel(avlLudwig14Tom) },
      tom_mid: { label: 'Ludwig 16" Mid/Floor Tom', gainBoost: 1.25, layers: mapVel(avlLudwig16Floor) },
      tom_floor: { label: 'Ludwig 18" Thunder Floor Tom', gainBoost: 1.3, layers: mapVel(avlLudwig18Floor) },
      crash: { label: 'Zildjian A 20" Rock Crash', gainBoost: 1.15, layers: mapVel(avlZildjian20Crash) },
      ride: {
        label: 'Zildjian A 24" Ride (+ Bell V4)',
        gainBoost: 1.15,
        layers: {
          v1: [avlZildjianRide[0], avlZildjianRide[1]],
          v2: [avlZildjianRide[2], avlZildjianRide[3]],
          v3: [avlZildjianRide[3], avlZildjianRide[4]],
          v4: [avlZildjianRideBell[3], avlZildjianRideBell[4]],
        },
      },
      china: { label: 'Paiste 2002 22" Crash/Ride', gainBoost: 1.15, layers: mapVel(avlPaiste2002) },
    },
  },

  fusion: {
    kit: 'fusion',
    attribution: 'AVL Black Pearl Drumkit (Pearl 22", Pearl Snare 2, Sabian AAX, Zildjian K & Splash) via Oramics/sampled',
    voices: {
      kick_r: { label: 'Pearl 22" Tight Fusion Kick', gainBoost: 1.25, pitchRate: 1.04, layers: mapVel(avlPearlKick) },
      kick_l: { label: 'Pearl 22" Fusion Kick L', gainBoost: 1.2, pitchRate: 1.07, layers: mapVel(avlPearlKick) },
      snare: {
        label: 'Pearl Tight Fusion Snare (+ Rim Edge)',
        gainBoost: 1.22,
        pitchRate: 1.06,
        layers: {
          v1: [avlPearlSnare2[0], avlPearlSnare2[1]],
          v2: [avlPearlSnare2[2], avlPearlSnare2[3]],
          v3: [avlPearlSnare2[3], avlPearlSnare2[4]],
          v4: [avlPearlSnare2Edge[3], avlPearlSnare2Edge[4]],
        },
      },
      hihat_closed: { label: 'Sabian Crisp Fusion Hat', gainBoost: 1.15, pitchRate: 1.04, layers: mapVel(avlHatClosed) },
      hihat_open: { label: 'Sabian Semi-Open Fusion Hat', gainBoost: 1.15, layers: mapVel(avlHatSemiOpen) },
      hihat_chick: { label: 'Sabian Tight Pedal Chick', gainBoost: 1.25, layers: mapVel(avlHatPedal) },
      tom_high: { label: 'Pearl 12" Singing Fusion Tom', gainBoost: 1.25, pitchRate: 1.06, layers: mapVel(avlPearl12Tom) },
      tom_mid: { label: 'Pearl 13" Singing Fusion Tom', gainBoost: 1.25, pitchRate: 1.04, layers: mapVel(avlPearl13Tom) },
      tom_floor: { label: 'Pearl 16" Fusion Floor Tom', gainBoost: 1.25, pitchRate: 1.04, layers: mapVel(avlPearl16Floor) },
      crash: { label: 'Zildjian K 17" Dark Crash', gainBoost: 1.15, layers: mapVel(avlZildjianK17Crash) },
      ride: {
        label: 'Sabian AAX 20" Articulated Ride (+ Bell)',
        gainBoost: 1.18,
        layers: {
          v1: [avlSabianRide[0], avlSabianRide[1]],
          v2: [avlSabianRide[2], avlSabianRide[3]],
          v3: [avlSabianRide[3], avlSabianRide[4]],
          v4: [avlSabianRideBell[3], avlSabianRideBell[4]],
        },
      },
      china: { label: 'Zildjian A 10" Fusion Splash', gainBoost: 1.2, layers: mapVel(avlSplash) },
    },
  },

  gospel: {
    kit: 'gospel',
    attribution: 'AVL Pearl/Ludwig Gospel Chops Hybrid (Fat Kick, High-Crack Porkpie Snare + Clap, Zildjian K & Splash)',
    voices: {
      kick_r: { label: 'Fat Gospel 22" Punch Kick', gainBoost: 1.35, pitchRate: 0.94, layers: mapVel(avlPearlKick) },
      kick_l: { label: 'Deep Gospel 26" Sub Kick', gainBoost: 1.3, pitchRate: 0.95, layers: mapVel(avlLudwigKick) },
      snare: {
        label: 'Gospel Chops High-Crack Snare (+ Rim/Clap)',
        gainBoost: 1.28,
        pitchRate: 1.12,
        layers: {
          v1: [avlPorkpieSnare[0], avlPorkpieSnare[1]],
          v2: [avlPorkpieSnare[2], avlPorkpieSnare[3]],
          v3: [avlPorkpieSnare[4], avlPorkpieEdge[2]],
          v4: [avlPorkpieEdge[3], avlPorkpieEdge[4]],
        },
        closeLayers: {
          v1: [avlHandClap[0]],
          v2: [avlHandClap[1]],
          v3: [avlHandClap[3]],
          v4: [avlHandClap[4]],
        },
        closeGain: 0.28,
      },
      hihat_closed: { label: 'Crisp Gospel Chops Hi-Hat', gainBoost: 1.18, layers: mapVel(avlHatClosed) },
      hihat_open: { label: 'Explosive Gospel Open Hat', gainBoost: 1.2, layers: mapVel(avlHatSwish) },
      hihat_chick: { label: 'Gospel Pedal Chick', gainBoost: 1.25, layers: mapVel(avlHatPedal) },
      tom_high: { label: 'Gospel 12" Deep-Tuned Tom', gainBoost: 1.3, pitchRate: 0.92, layers: mapVel(avlPearl12Tom) },
      tom_mid: { label: 'Gospel 13" Fat Mid Tom', gainBoost: 1.3, pitchRate: 0.90, layers: mapVel(avlPearl13Tom) },
      tom_floor: { label: 'Gospel 18" Booming Floor Tom', gainBoost: 1.35, pitchRate: 0.92, layers: mapVel(avlLudwig18Floor) },
      crash: { label: 'Sabian AAX 17" Explosive Crash', gainBoost: 1.2, layers: mapVel(avlSabian17Crash) },
      ride: {
        label: 'Sabian AAX Ride (+ Gospel Bell)',
        gainBoost: 1.2,
        layers: {
          v1: [avlSabianRide[0], avlSabianRide[1]],
          v2: [avlSabianRide[2], avlSabianRide[3]],
          v3: [avlSabianRideBell[1], avlSabianRideBell[2]],
          v4: [avlSabianRideBell[3], avlSabianRideBell[4]],
        },
      },
      china: { label: 'Zildjian A 10" Gospel Splash Stack', gainBoost: 1.25, layers: mapVel(avlSplash) },
    },
  },

  pop: {
    kit: 'pop',
    attribution: 'Pearl Master Studio + LinnDrum Clap + AVL Tambourine via Oramics/sampled & tidal-drum-machines',
    voices: {
      kick_r: { label: 'Pearl Studio Punchy Pop Kick', gainBoost: 1.3, layers: mapVel([pmKick]) },
      kick_l: { label: 'LinnDrum Layered Pop Kick', gainBoost: 1.25, layers: mapVel([lBd, pmKick]) },
      snare: {
        label: 'Pearl Pop Snare (+ Studio Clap Layer)',
        gainBoost: 1.25,
        layers: {
          v1: [pmSnare3],
          v2: [pmSnare2],
          v3: [pmSnare1],
          v4: [pmSnare1, pmSnare2],
        },
        closeLayers: {
          v1: [avlHandClap[0]],
          v2: [avlHandClap[2]],
          v3: [lCp],
          v4: [lCp],
        },
        closeGain: 0.36,
      },
      hihat_closed: { label: 'Pearl Crisp Pop Hi-Hat', gainBoost: 1.18, layers: mapVel([pmHatC]) },
      hihat_open: { label: 'Pearl Bright Open Hi-Hat', gainBoost: 1.18, layers: mapVel([pmHatO]) },
      hihat_chick: { label: 'Studio Pop Pedal / Tambourine', gainBoost: 1.2, layers: mapVel(avlTambourine) },
      tom_high: { label: 'Pearl Studio High Tom', gainBoost: 1.25, layers: mapVel([pmTom1]) },
      tom_mid: { label: 'Pearl Studio Mid Tom', gainBoost: 1.25, layers: mapVel([pmTom2]) },
      tom_floor: { label: 'Pearl Studio Floor Tom', gainBoost: 1.3, layers: mapVel([pmTom3]) },
      crash: { label: 'Pearl Studio Pop Crash', gainBoost: 1.15, layers: mapVel([pmCrash1, pmCrash2]) },
      ride: { label: 'Pearl Studio Pop Ride', gainBoost: 1.15, layers: mapVel([pmRide1, pmRide2]) },
      china: { label: 'Pearl Studio Splash Accent', gainBoost: 1.2, layers: mapVel([pmSplash1, pmSplash2]) },
    },
  },

  ambient: {
    kit: 'ambient',
    attribution: 'Virtuosity Drums Room Microphones (CC0 1.0 Public Domain, Versilian Studios & Karoryfer Samples)',
    voices: {
      kick_r: { label: 'Ambient Room Open Kick', gainBoost: 1.4, pitchRate: 0.90, layers: mapVel(vRoomKick) },
      kick_l: { label: 'Deep Resonant Ambient Sub', gainBoost: 1.35, pitchRate: 0.78, layers: mapVel(vRoomKick) },
      snare: { label: 'Ambient Room Snare (+ Cross-Stick)', gainBoost: 1.35, layers: mapVel(vRoomSnare) },
      hihat_closed: { label: 'Room Shimmer Hi-Hat', gainBoost: 1.25, layers: mapVel(vRoomHatC) },
      hihat_open: { label: 'Ambient Wash Open Hat', gainBoost: 1.25, layers: mapVel(vRoomHatO) },
      hihat_chick: { label: 'Soft Room Pedal Chick', gainBoost: 1.3, layers: mapVel(vRoomHatP) },
      tom_high: { label: 'Cinematic Room High Tom', gainBoost: 1.35, pitchRate: 0.92, layers: mapVel(vRoomHtom) },
      tom_mid: { label: 'Cinematic Room Mid Tom', gainBoost: 1.35, pitchRate: 0.78, layers: mapVel(vRoomHtom) },
      tom_floor: { label: 'Cinematic Room Deep Tom', gainBoost: 1.4, pitchRate: 0.86, layers: mapVel(vRoomLtom) },
      crash: { label: 'Ambient Dark Wash Crash', gainBoost: 1.25, layers: mapVel(vRoomCrash) },
      ride: { label: 'Ambient Flat Ride Shimmer', gainBoost: 1.3, layers: mapVel(vRoomFlatRide) },
      china: { label: 'Ambient Sizzle Swell Cymbal', gainBoost: 1.25, layers: mapVel(vRoomSizzle) },
    },
  },

  disco: {
    kit: 'disco',
    attribution: 'LinnDrum LM-2 + Simmons SDS-5 Electronic Toms (tidal-drum-machines)',
    voices: {
      kick_r: { label: 'LinnDrum 4-on-the-Floor Kick', gainBoost: 1.3, layers: mapVel([lBd]) },
      kick_l: { label: 'Simmons SDS-5 Disco Kick', gainBoost: 1.25, layers: mapVel(sBd) },
      snare: {
        label: 'LinnDrum Snare (+ Disco HandClap)',
        gainBoost: 1.25,
        layers: mapVel(lSd),
        closeLayers: { v1: [lCp], v2: [lCp], v3: [lCp], v4: [lCp] },
        closeGain: 0.45,
      },
      hihat_closed: { label: 'LinnDrum Disco Closed Hat', gainBoost: 1.2, layers: mapVel(lHh) },
      hihat_open: { label: 'LinnDrum Offbeat Open Hat', gainBoost: 1.22, layers: mapVel([lOh]) },
      hihat_chick: { label: 'LinnDrum Tambourine / Shake', gainBoost: 1.2, layers: mapVel([lTb]) },
      tom_high: { label: 'Simmons SDS-5 High Disco Tom', gainBoost: 1.22, layers: mapVel(sHt) },
      tom_mid: { label: 'Simmons SDS-5 Mid Disco Tom', gainBoost: 1.22, layers: mapVel(sMt) },
      tom_floor: { label: 'Simmons SDS-5 Low Disco Tom', gainBoost: 1.25, layers: mapVel(sLt) },
      crash: { label: 'LinnDrum Bright Disco Crash', gainBoost: 1.15, layers: mapVel([lCr]) },
      ride: { label: 'LinnDrum Disco Ride', gainBoost: 1.15, layers: mapVel([lRd]) },
      china: { label: 'LinnDrum Disco Cowbell', gainBoost: 1.22, layers: mapVel([lCb]) },
    },
  },

  acid: {
    kit: 'acid',
    attribution: 'Roland TR-909 Hardware Recordings (tidal-drum-machines)',
    voices: {
      kick_r: { label: 'TR-909 Acid Punch Kick', gainBoost: 1.32, layers: mapVel(r909Bd) },
      kick_l: { label: 'TR-909 Sub Drive Kick', gainBoost: 1.28, pitchRate: 0.92, layers: mapVel(r909Bd) },
      snare: {
        label: 'TR-909 Snare (+ 909 Clap on V4)',
        gainBoost: 1.25,
        layers: mapVel(r909Sd),
        closeLayers: mapVel(r909Cp),
        closeGain: 0.35,
      },
      hihat_closed: { label: 'TR-909 Metallic Closed Hat', gainBoost: 1.2, layers: mapVel(r909Hh) },
      hihat_open: { label: 'TR-909 Iconic Open Hat', gainBoost: 1.22, layers: mapVel(r909Oh) },
      hihat_chick: { label: 'TR-909 Rimshot Accent', gainBoost: 1.22, layers: mapVel(r909Rim) },
      tom_high: { label: 'TR-909 Analog High Tom', gainBoost: 1.22, layers: mapVel(r909Ht) },
      tom_mid: { label: 'TR-909 Analog Mid Tom', gainBoost: 1.22, layers: mapVel(r909Mt) },
      tom_floor: { label: 'TR-909 Analog Low Tom', gainBoost: 1.25, layers: mapVel(r909Lt) },
      crash: { label: 'TR-909 Acid Crash', gainBoost: 1.15, layers: mapVel(r909Cr) },
      ride: { label: 'TR-909 Techno Ride', gainBoost: 1.18, layers: mapVel(r909Rd) },
      china: { label: 'TR-909 Hand Clap Solo', gainBoost: 1.25, layers: mapVel(r909Cp) },
    },
  },

  hiphop: {
    kit: 'hiphop',
    attribution: 'Roland TR-808 Hardware Recordings (tidal-drum-machines)',
    voices: {
      kick_r: { label: 'TR-808 Booming Sub Kick', gainBoost: 1.38, layers: mapVel(r808Bd) },
      kick_l: { label: 'TR-808 Tight Punch Kick', gainBoost: 1.3, layers: mapVel(r808BdShort) },
      snare: {
        label: 'TR-808 Crispy Snare (+ 808 Clap)',
        gainBoost: 1.25,
        layers: mapVel(r808Sd),
        closeLayers: mapVel(r808Cp),
        closeGain: 0.42,
      },
      hihat_closed: { label: 'TR-808 Trap Ticking Hat', gainBoost: 1.22, layers: mapVel([r808Ch]) },
      hihat_open: { label: 'TR-808 Open Hat', gainBoost: 1.2, layers: mapVel(r808Oh) },
      hihat_chick: { label: 'TR-808 Rimshot', gainBoost: 1.25, layers: mapVel([r808Rim]) },
      tom_high: { label: 'TR-808 High Tom', gainBoost: 1.22, layers: mapVel(r808Ht) },
      tom_mid: { label: 'TR-808 Mid Tom', gainBoost: 1.22, layers: mapVel(r808Mt) },
      tom_floor: { label: 'TR-808 Low Tom', gainBoost: 1.25, layers: mapVel(r808Lt) },
      crash: { label: 'TR-808 Analog Cymbal', gainBoost: 1.15, layers: mapVel(r808Cy) },
      ride: { label: 'TR-808 Iconic Cowbell', gainBoost: 1.25, layers: mapVel(r808Cb) },
      china: { label: 'TR-808 Hand Clap', gainBoost: 1.28, layers: mapVel(r808Cp) },
    },
  },

  funk: {
    kit: 'funk',
    attribution: 'AVL Black Pearl 70s Dry Funk Selection (Pearl Snare + SideStick, Pearl 22", Cowbell)',
    voices: {
      kick_r: { label: '70s Dry Punchy Funk Kick', gainBoost: 1.3, pitchRate: 1.08, layers: mapVel(avlPearlKick) },
      kick_l: { label: 'Funk Ghost Kick L', gainBoost: 1.2, pitchRate: 1.1, layers: mapVel(avlPearlKick) },
      snare: {
        label: '70s Funk Tight Snare (SideStick V1 -> Crack V4)',
        gainBoost: 1.25,
        pitchRate: 1.1,
        layers: {
          v1: [avlSideStick[1], avlSideStick[2]],
          v2: [avlPearlSnare[1], avlPearlSnare[2]],
          v3: [avlPearlSnare[3], avlPearlSnare[4]],
          v4: [avlPearlSnare2Edge[3], avlPearlSnare2Edge[4]],
        },
      },
      hihat_closed: { label: 'Tight 70s Funk Closed Hat', gainBoost: 1.2, layers: mapVel(avlHatClosed) },
      hihat_open: { label: 'Barky Funk Semi-Open Hat', gainBoost: 1.18, layers: mapVel(avlHatSemiOpen) },
      hihat_chick: { label: 'Funk Pedal Chick', gainBoost: 1.25, layers: mapVel(avlHatPedal) },
      tom_high: { label: 'Dry Funk 12" Tom', gainBoost: 1.22, layers: mapVel(avlPearl12Tom) },
      tom_mid: { label: 'Dry Funk 13" Tom', gainBoost: 1.22, layers: mapVel(avlPearl13Tom) },
      tom_floor: { label: 'Dry Funk 16" Floor Tom', gainBoost: 1.25, layers: mapVel(avlPearl16Floor) },
      crash: { label: 'Sabian AA 16" Fast Funk Crash', gainBoost: 1.15, layers: mapVel(avlSabian16Crash) },
      ride: { label: 'Sabian AAX Dry Funk Ride', gainBoost: 1.15, layers: mapVel(avlSabianRide) },
      china: { label: '70s Funk Cowbell', gainBoost: 1.25, layers: mapVel(avlCowbell) },
    },
  },

  lofi: {
    kit: 'lofi',
    attribution: 'Virtuosity Drums Vintage Lo-Fi Ribbon Mic (CC0) + Akai MPC60 (tidal-drum-machines)',
    voices: {
      kick_r: {
        label: 'Lo-Fi Ribbon + MPC60 Dusty Kick',
        gainBoost: 1.38,
        pitchRate: 0.94,
        layers: mapVel(vLofiKick),
        closeLayers: mapVel(mpcBd),
        closeGain: 0.45,
      },
      kick_l: { label: 'Akai MPC60 Boom-Bap Kick', gainBoost: 1.3, pitchRate: 0.92, layers: mapVel(mpcBd) },
      snare: {
        label: 'Lo-Fi Ribbon + MPC60 Dusty Snare',
        gainBoost: 1.32,
        pitchRate: 0.95,
        layers: mapVel(vLofiSnare),
        closeLayers: mapVel(mpcSd),
        closeGain: 0.4,
      },
      hihat_closed: { label: 'Vintage Ribbon Closed Hat', gainBoost: 1.22, layers: mapVel(vLofiHatC) },
      hihat_open: { label: 'Vintage Ribbon Open Hat', gainBoost: 1.2, layers: mapVel(vLofiHatO) },
      hihat_chick: { label: 'MPC60 Rim / Lo-Fi Pedal', gainBoost: 1.25, layers: mapVel([vLofiHatP[0], vLofiHatP[1], mpcRim]) },
      tom_high: { label: 'Lo-Fi Vintage Rack Tom', gainBoost: 1.3, layers: mapVel(vLofiHtom) },
      tom_mid: { label: 'Lo-Fi Vintage Mid Tom', gainBoost: 1.3, pitchRate: 0.84, layers: mapVel(vLofiHtom) },
      tom_floor: { label: 'Lo-Fi Vintage Floor Tom', gainBoost: 1.32, layers: mapVel(vLofiLtom) },
      crash: { label: 'Lo-Fi Dusty Crash', gainBoost: 1.2, layers: mapVel(vLofiCrash) },
      ride: { label: 'Lo-Fi Warm Tape Ride', gainBoost: 1.22, layers: mapVel(vLofiRide) },
      china: { label: 'Lo-Fi Sizzle / MPC Clap', gainBoost: 1.22, layers: mapVel([vLofiSizzle[0], vLofiSizzle[1], mpcCp]) },
    },
  },
};

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 1500) {
    return { skipped: true, bytes: fs.statSync(destPath).size };
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const resp = await fetch(url, { headers: { 'User-Agent': 'couch-drums-genre-downloader' } });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${url}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return { skipped: false, bytes: buf.length };
}

const t0 = Date.now();
const entries = [...downloads.entries()];
let done = 0;
let totalBytes = 0;
const queue = [...entries];
const concurrency = 10;

const worker = async () => {
  while (queue.length > 0) {
    const [relUnderSamples, url] = queue.shift();
    const dest = path.resolve(SAMPLES_ROOT, '..', relUnderSamples);
    const res = await downloadFile(url, dest);
    done++;
    totalBytes += res.bytes;
  }
};

await Promise.all(Array.from({ length: concurrency }, () => worker()));

fs.mkdirSync(KITS_ROOT, { recursive: true });
for (const [kitId, data] of Object.entries(KIT_MANIFESTS)) {
  const manifest = {
    kit: data.kit,
    attribution: data.attribution,
    velocityLayers: VEL_LAYERS,
    voices: data.voices,
  };
  fs.writeFileSync(path.join(KITS_ROOT, `${kitId}.json`), JSON.stringify(manifest, null, 2));
}

console.log(`Pobrano/zweryfikowano ${done} realnych plikow audio (${(totalBytes / 1024 / 1024).toFixed(1)} MB) i zapisano ${Object.keys(KIT_MANIFESTS).length} manifestow gatunkowych w ${((Date.now() - t0) / 1000).toFixed(1)} s!`);
