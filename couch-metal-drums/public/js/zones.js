/**
 * 9-Zone Drum Kit Configuration, Couch Presets, Custom Elements & Geometry Helpers
 * Coordinates are normalized [0..1] relative to video/canvas dimensions.
 */

export const AVAILABLE_VOICES = [
  { id: 'kick_r', label: 'Metal Kick P (Stopa prawa)', jazzLabel: 'Bebop 18" Jazz Kick (Stopa)', group: 'Pedały' },
  { id: 'kick_l', label: 'Metal Kick L (Double Bass)', jazzLabel: 'Feathered Soft Jazz Kick', group: 'Pedały' },
  { id: 'hihat_chick', label: 'Hi-Hat Pedał (Chick / Open-Close)', jazzLabel: 'Jazz Hi-Hat Pedał (Chick 2 & 4)', group: 'Pedały' },
  { id: 'snare', label: 'Metal Snare (Werbel + Rimshot)', jazzLabel: 'Vintage Maple Jazz Snare (Ghost + Rim)', group: 'Bębny' },
  { id: 'tom_high', label: 'High Tom (Tom 1)', jazzLabel: 'Bebop High Tom (12")', group: 'Bębny' },
  { id: 'tom_mid', label: 'Mid Tom (Tom 2)', jazzLabel: 'Bebop Mid Tom (13")', group: 'Bębny' },
  { id: 'tom_floor', label: 'Floor Tom (Kocioł)', jazzLabel: 'Resonant Jazz Floor Tom (14")', group: 'Bębny' },
  { id: 'hihat_closed', label: 'Hi-Hat (Zamknięty / Pedał)', jazzLabel: 'Warm Jazz Hi-Hat (Zamknięty)', group: 'Talerze' },
  { id: 'hihat_open', label: 'Hi-Hat Otwarty (Wash)', jazzLabel: 'Lush Washy Jazz Hi-Hat (Otwarty)', group: 'Talerze' },
  { id: 'crash', label: 'Metal Crash', jazzLabel: 'Dark Thin Jazz Crash', group: 'Talerze' },
  { id: 'ride', label: 'Heavy Ping Ride', jazzLabel: 'Dark Hand-Hammered Jazz Ride', group: 'Talerze' },
  { id: 'china', label: 'Trash Metal China', jazzLabel: 'Sizzle Rivet Ride / Swish', group: 'Talerze' },
];

export function getVoicesForKit(kitId = 'rock', manifestLabels = null) {
  const isJazz = kitId === 'studio_jazz' || kitId === 'ambient';
  return AVAILABLE_VOICES.map((v) => ({
    id: v.id,
    group: v.group,
    label: (manifestLabels && manifestLabels[v.id]) || (isJazz && v.jazzLabel ? v.jazzLabel : v.label),
  }));
}

export const DEFAULT_9_ZONES = [
  {
    id: 'crash',
    index: 1,
    name: 'Crash',
    couchItem: 'Podłokietnik lewy / wysoka poduszka',
    voice: 'crash',
    type: 'stick',
    shape: 'ellipse',
    x: 0.14,
    y: 0.22,
    w: 0.19,
    h: 0.19,
    color: '#ff9f1c',
    key: 'q',
    sensitivity: 1.0,
    gain: 0.95,
    builtin: true,
  },
  {
    id: 'tom_high',
    index: 2,
    name: 'High Tom',
    couchItem: 'Oparcie kanapy (lewa strona)',
    voice: 'tom_high',
    type: 'stick',
    shape: 'ellipse',
    x: 0.38,
    y: 0.28,
    w: 0.18,
    h: 0.18,
    color: '#38bdf8',
    key: 'w',
    sensitivity: 1.0,
    gain: 1.0,
    builtin: true,
  },
  {
    id: 'tom_mid',
    index: 3,
    name: 'Mid Tom',
    couchItem: 'Oparcie kanapy (prawa strona)',
    voice: 'tom_mid',
    type: 'stick',
    shape: 'ellipse',
    x: 0.61,
    y: 0.28,
    w: 0.18,
    h: 0.18,
    color: '#60a5fa',
    key: 'e',
    sensitivity: 1.0,
    gain: 1.0,
    builtin: true,
  },
  {
    id: 'ride',
    index: 4,
    name: 'Ride / China',
    couchItem: 'Podłokietnik prawy / pudełko',
    voice: 'ride',
    type: 'stick',
    shape: 'ellipse',
    x: 0.85,
    y: 0.22,
    w: 0.19,
    h: 0.19,
    color: '#fbbf24',
    key: 'r',
    sensitivity: 1.0,
    gain: 0.95,
    builtin: true,
  },
  {
    id: 'hihat',
    index: 5,
    name: 'Hi-Hat',
    couchItem: 'Poduszka boczna lewa',
    voice: 'hihat_closed',
    type: 'stick',
    shape: 'ellipse',
    x: 0.16,
    y: 0.52,
    w: 0.19,
    h: 0.18,
    color: '#a3e635',
    key: 'a',
    sensitivity: 1.05,
    gain: 0.92,
    builtin: true,
  },
  {
    id: 'snare',
    index: 6,
    name: 'Werbel (Snare)',
    couchItem: 'Główna poduszka na kolanach / środku',
    voice: 'snare',
    type: 'stick',
    shape: 'ellipse',
    x: 0.43,
    y: 0.55,
    w: 0.22,
    h: 0.20,
    color: '#ef4444',
    key: 's',
    sensitivity: 1.1,
    gain: 1.08,
    builtin: true,
  },
  {
    id: 'tom_floor',
    index: 7,
    name: 'Floor Tom (Kocioł)',
    couchItem: 'Gruba poduszka po prawej',
    voice: 'tom_floor',
    type: 'stick',
    shape: 'ellipse',
    x: 0.78,
    y: 0.54,
    w: 0.22,
    h: 0.20,
    color: '#c084fc',
    key: 'd',
    sensitivity: 1.0,
    gain: 1.05,
    builtin: true,
  },
  {
    id: 'kick_l',
    index: 8,
    name: 'Pedał L (Double Bass / HH)',
    couchItem: 'Lewa stopa (dywan / podnóżek)',
    voice: 'kick_l',
    type: 'pedal',
    shape: 'rect',
    x: 0.30,
    y: 0.86,
    w: 0.20,
    h: 0.18,
    color: '#f43f5e',
    key: 'z',
    sensitivity: 1.15,
    gain: 1.1,
    builtin: true,
  },
  {
    id: 'kick_r',
    index: 9,
    name: 'Pedał P (Stopa prawa)',
    couchItem: 'Prawa stopa (dywan / podnóżek)',
    voice: 'kick_r',
    type: 'pedal',
    shape: 'rect',
    x: 0.64,
    y: 0.86,
    w: 0.20,
    h: 0.18,
    color: '#ff2a55',
    key: ' ',
    sensitivity: 1.15,
    gain: 1.15,
    builtin: true,
  },
];

export const LAYOUT_PRESETS = {
  couch_classic: {
    name: 'Kanapa Standard (9 stref)',
    zones: () => structuredClone(DEFAULT_9_ZONES),
  },
  metal_double_bass: {
    name: 'Thrash / Metalcore (China + Double Bass)',
    kit: 'studio_metal',
    leftPedalMode: 'double_bass',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const ride = z.find((item) => item.id === 'ride');
      if (ride) {
        ride.voice = 'china';
        ride.name = 'Trash China';
      }
      const kickL = z.find((item) => item.id === 'kick_l');
      if (kickL) {
        kickL.voice = 'kick_l';
        kickL.name = 'Double Bass L';
      }
      return z;
    },
  },
  rock_arena: {
    name: 'Classic Rock (Ludwig 26" + Paiste)',
    kit: 'rock',
    leftPedalMode: 'hihat_pedal',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const ride = z.find((item) => item.id === 'ride');
      if (ride) { ride.voice = 'ride'; ride.name = 'Zildjian 24" Ride'; }
      const kickL = z.find((item) => item.id === 'kick_l');
      if (kickL) { kickL.voice = 'hihat_chick'; kickL.name = 'Pedał L (Hi-Hat)'; }
      const kickR = z.find((item) => item.id === 'kick_r');
      if (kickR) { kickR.name = 'Ludwig 26" Kick'; }
      return z;
    },
  },
  gospel_chops: {
    name: 'Gospel Chops (Fat Kick + Splash)',
    kit: 'gospel',
    leftPedalMode: 'double_bass',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const ride = z.find((item) => item.id === 'ride');
      if (ride) { ride.voice = 'china'; ride.name = 'Gospel Splash'; }
      const snare = z.find((item) => item.id === 'snare');
      if (snare) { snare.name = 'Gospel Crack Snare'; }
      return z;
    },
  },
  club_909: {
    name: 'Acid / Disco / 808 (Elektronika)',
    kit: 'acid',
    leftPedalMode: 'hihat_pedal',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const ride = z.find((item) => item.id === 'ride');
      if (ride) { ride.voice = 'china'; ride.name = 'Clap / Cowbell'; }
      const kickL = z.find((item) => item.id === 'kick_l');
      if (kickL) { kickL.voice = 'hihat_chick'; kickL.name = 'Rim / Shake'; }
      return z;
    },
  },
  jazz_club: {
    name: 'Jazz Club (Dark Ride + Hi-Hat Pedał)',
    kit: 'studio_jazz',
    leftPedalMode: 'hihat_pedal',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const ride = z.find((item) => item.id === 'ride');
      if (ride) {
        ride.voice = 'ride';
        ride.name = 'Dark Jazz Ride';
      }
      const crash = z.find((item) => item.id === 'crash');
      if (crash) {
        crash.name = 'Dark Crash';
      }
      const snare = z.find((item) => item.id === 'snare');
      if (snare) {
        snare.name = 'Jazz Snare (Maple)';
      }
      const kickL = z.find((item) => item.id === 'kick_l');
      if (kickL) {
        kickL.voice = 'hihat_chick';
        kickL.name = 'Pedał L (Hi-Hat 2 & 4)';
      }
      const kickR = z.find((item) => item.id === 'kick_r');
      if (kickR) {
        kickR.name = 'Bebop Kick (18")';
      }
      return z;
    },
  },
  compact_armchair: {
    name: 'Kompaktowy Fotel + Poduszki',
    zones: () => {
      const z = structuredClone(DEFAULT_9_ZONES);
      const map = {
        crash: { x: 0.18, y: 0.24, w: 0.16, h: 0.16 },
        tom_high: { x: 0.40, y: 0.30, w: 0.16, h: 0.16 },
        tom_mid: { x: 0.60, y: 0.30, w: 0.16, h: 0.16 },
        ride: { x: 0.82, y: 0.24, w: 0.16, h: 0.16 },
        hihat: { x: 0.22, y: 0.54, w: 0.17, h: 0.16 },
        snare: { x: 0.48, y: 0.57, w: 0.20, h: 0.18 },
        tom_floor: { x: 0.76, y: 0.55, w: 0.18, h: 0.18 },
        kick_l: { x: 0.35, y: 0.86, w: 0.18, h: 0.16 },
        kick_r: { x: 0.63, y: 0.86, w: 0.18, h: 0.16 },
      };
      for (const item of z) {
        if (map[item.id]) Object.assign(item, map[item.id]);
      }
      return z;
    },
  },
};

const STORAGE_KEY = 'couch_metal_drums_zones_v1';

export function loadSavedZones() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_9_ZONES);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 1) return structuredClone(DEFAULT_9_ZONES);
    return parsed;
  } catch {
    return structuredClone(DEFAULT_9_ZONES);
  }
}

export function saveZones(zones) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(zones));
  } catch {
    // ignore storage errors
  }
}

export function createCustomZone(zones, voice = 'china', name = 'Dodany element') {
  const palette = ['#fb7185', '#2dd4bf', '#facc15', '#818cf8', '#fb923c', '#34d399'];
  const idx = zones.length + 1;
  return {
    id: `custom_${Date.now().toString(36)}`,
    index: idx,
    name: `${name} #${idx}`,
    couchItem: 'Dowolny dodany przedmiot (książka / karton / poduszka)',
    voice,
    type: 'stick',
    shape: 'ellipse',
    x: 0.5 + ((idx % 3) - 1) * 0.12,
    y: 0.42,
    w: 0.16,
    h: 0.16,
    color: palette[idx % palette.length],
    key: idx <= 9 ? String(idx) : '',
    sensitivity: 1.0,
    gain: 1.0,
    builtin: false,
  };
}

export function isPointInZone(nx, ny, zone) {
  const dx = (nx - zone.x) / Math.max(0.01, zone.w * 0.5);
  const dy = (ny - zone.y) / Math.max(0.01, zone.h * 0.5);
  if (zone.shape === 'rect') {
    return Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
  }
  return dx * dx + dy * dy <= 1;
}

export function clampZoneBounds(zone) {
  zone.w = Math.max(0.07, Math.min(0.45, zone.w));
  zone.h = Math.max(0.07, Math.min(0.45, zone.h));
  zone.x = Math.max(zone.w * 0.5, Math.min(1 - zone.w * 0.5, zone.x));
  zone.y = Math.max(zone.h * 0.5, Math.min(1 - zone.h * 0.5, zone.y));
}
