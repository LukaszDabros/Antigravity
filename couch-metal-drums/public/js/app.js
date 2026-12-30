import {
  LAYOUT_PRESETS,
  clampZoneBounds,
  createCustomZone,
  getVoicesForKit,
  isPointInZone,
  loadSavedZones,
  saveZones,
} from './zones.js';
import { DRUM_KITS, MetalDrumAudioEngine } from './audio-engine.js';
import { ComputerVisionEngine } from './cv-engine.js';
import { SensorFusionEngine } from './fusion-engine.js';
import { VirtualCouchSimulator } from './virtual-couch.js';
import { getDemoGrooveConfig } from './demo-grooves.js';

// Core engines
const audio = new MetalDrumAudioEngine();
const cv = new ComputerVisionEngine();
const fusion = new SensorFusionEngine();
const sim = new VirtualCouchSimulator();

// State
const KIT_STORAGE_KEY = 'couch_drums_kit_v3';
const KIT_ORDER = Object.keys(DRUM_KITS);
function loadInitialKit() {
  try {
    const saved = localStorage.getItem(KIT_STORAGE_KEY);
    if (saved && DRUM_KITS[saved]) return saved;
    const prev = localStorage.getItem('couch_drums_kit_v2');
    if (prev && DRUM_KITS[prev]) return prev;
    if (prev === 'studio_rock') return 'rock';
  } catch {
    // ignore storage errors
  }
  return 'studio_jazz';
}
let activeKit = loadInitialKit();
let zones = loadSavedZones();
let selectedZoneId = zones[5]?.id || zones[0]?.id; // default select Snare
let sourceMode = 'sim'; // 'sim' | 'live'
let editMode = false;
let webcamStream = null;
let latestCvFrame = null;

// Visual effects & telemetry
const hitFlashes = new Map(); // zoneId -> { intensity, color, velocity, layer }
const sparks = [];
const scopeHistory = Array.from({ length: 140 }, () => ({ metric: 0, threshold: 0.04, duck: 0, spike: false }));
let simTransientDecay = 0;

// Drag / resize state
let dragState = null; // { mode: 'move'|'resize', zone, offsetX, offsetY }
let lastPointer = { x: 0, y: 0, t: 0, speed: 0 };

// FPS counter
let fpsFrames = 0;
let fpsLastTime = performance.now();
let currentFps = 0;

// Demo groove & session recorder
let demoTimer = null;
let demoStep = 0;
let isRecording = false;
let recStartMs = 0;
let recordedHits = [];
let recordedAudioBlob = null;
let replayTimers = [];

// DOM refs
const $ = (id) => document.getElementById(id);
const stageCanvas = $('stageCanvas');
const stageCtx = stageCanvas.getContext('2d');
const scopeCanvas = $('scopeCanvas');
const scopeCtx = scopeCanvas.getContext('2d');
const webcamVideo = $('webcamVideo');

// --- Initialization ---
function init() {
  populateKitSelect();
  audio.activeKit = activeKit;
  syncKitUi(activeKit);
  populateVoiceSelect(activeKit);
  renderZoneList();
  syncZoneEditor();
  bindEvents();
  bindEngineCallbacks();

  // Pre-load active kit samples lazily on first click or immediately if allowed
  preloadSamples();
  requestAnimationFrame(mainLoop);
}

function populateKitSelect() {
  const sel = $('selDrumKit');
  if (!sel) return;
  sel.innerHTML = '';
  const groups = new Map();
  for (const kit of Object.values(DRUM_KITS)) {
    const gName = kit.group || 'Zestawy';
    if (!groups.has(gName)) groups.set(gName, []);
    groups.get(gName).push(kit);
  }
  for (const [gName, items] of groups.entries()) {
    const og = document.createElement('optgroup');
    og.label = gName;
    for (const k of items) {
      const opt = document.createElement('option');
      opt.value = k.id;
      opt.textContent = k.label;
      og.appendChild(opt);
    }
    sel.appendChild(og);
  }
  sel.value = activeKit;
}

async function preloadSamples(kitId = activeKit) {
  const pill = $('pillSamples');
  const kit = DRUM_KITS[kitId] || DRUM_KITS.rock;
  try {
    await audio.loadSamples((pct, done, total) => {
      pill.textContent = `Próbki (${kit.shortLabel}): ${done}/${total}`;
    }, kit.id);
    pill.textContent = `Próbki: ${kit.sampleCountLabel}`;
    pill.classList.add('ok');
    populateVoiceSelect(kit.id);
    syncZoneEditor();
  } catch (err) {
    console.error(err);
    pill.textContent = 'Próbki: kliknij aby odblokować audio';
  }
}

function syncKitUi(kitId) {
  const kit = DRUM_KITS[kitId] || DRUM_KITS.rock;
  document.body.dataset.theme = kit.theme || kit.style || 'metal';

  if ($('selDrumKit')) $('selDrumKit').value = kit.id;
  if ($('busDspTitle')) $('busDspTitle').textContent = kit.busTitle;
  if ($('lblBusPunch')) $('lblBusPunch').textContent = kit.punchLabel;
  if ($('lblBusReverb')) $('lblBusReverb').textContent = kit.reverbLabel;

  if (!demoTimer && $('btnAutoGroove')) {
    $('btnAutoGroove').textContent = `▶ ${kit.shortLabel} Demo`;
  }

  const z4 = zones.find((z) => z.id === 'ride');
  if (z4 && $('lblZone9Voice')) {
    $('lblZone9Voice').textContent = z4.voice === 'china' ? (kit.zone4Alt || 'Alt') : 'Ride';
  }
}

async function switchKit(kitId) {
  const kit = DRUM_KITS[kitId];
  if (!kit) return;
  const wasPlayingDemo = Boolean(demoTimer);
  if (wasPlayingDemo) stopDemoGroove();

  activeKit = kit.id;
  try {
    localStorage.setItem(KIT_STORAGE_KEY, activeKit);
  } catch {
    // ignore storage errors
  }

  // Apply genre's tailored default reverb mix (user can still adjust slider freely afterward)
  if (typeof kit.defaultReverb === 'number') {
    const revPct = Math.round(kit.defaultReverb * 100);
    if ($('rngReverb')) $('rngReverb').value = String(revPct);
    if ($('valReverb')) $('valReverb').textContent = `${revPct}%`;
    audio.setReverbMix(kit.defaultReverb);
  }

  syncKitUi(activeKit);

  const pill = $('pillSamples');
  pill.classList.remove('ok');
  pill.textContent = `Ładowanie: ${kit.shortLabel}…`;

  try {
    await audio.setKit(activeKit, (_pct, done, total) => {
      pill.textContent = `Próbki (${kit.shortLabel}): ${done}/${total}`;
    });
    pill.textContent = `Próbki: ${kit.sampleCountLabel}`;
    pill.classList.add('ok');
    populateVoiceSelect(activeKit);
    syncZoneEditor();
  } catch (err) {
    console.error(err);
    pill.textContent = 'Błąd ładowania próbek';
  }

  if (wasPlayingDemo) {
    toggleDemoGroove();
  }
}

function bindEngineCallbacks() {
  // AudioWorklet live mic transient -> Sensor Fusion
  audio.onTransient = (transient) => {
    // Push visual spike onto oscilloscope
    const last = scopeHistory[scopeHistory.length - 1];
    if (last) last.spike = true;
    fusion.ingestAudioTransient(transient, zones, performance.now());
  };

  audio.onMeter = (m) => {
    scopeHistory.push({
      metric: Math.min(1, m.metric * 2.6),
      threshold: Math.min(1, m.threshold * 2.6),
      duck: Math.min(1, m.duckLevel * 0.8),
      spike: false,
    });
    if (scopeHistory.length > 140) scopeHistory.shift();
  };

  audio.onCalibrated = ({ noiseFloor }) => {
    $('noiseFloorInfo').textContent = `Skalibrowano! Poziom szumu pokoju: ${(noiseFloor * 100).toFixed(2)}%`;
    $('btnCalibrateNoise').disabled = false;
    $('btnCalibrateNoise').textContent = '🎛️ Kalibruj szum tła (1.6s)';
  };

  audio.onMetroBeat = (beatIdx, isAccent) => {
    const leds = $('beatLeds').querySelectorAll('.led');
    leds.forEach((el, idx) => {
      el.classList.toggle('lit', idx === beatIdx);
      el.classList.toggle('accent', idx === beatIdx && isAccent);
    });
  };

  // Sensor Fusion confirmed hit -> Trigger Velocity-Layered Metal Sample + Visual FX + HUD
  fusion.onHit = (hit) => {
    const sampleMeta = audio.triggerHit(hit.voice, hit.velocity, {
      zoneId: hit.zone.id,
      gain: hit.zone.gain ?? 1.0,
    });

    const layerLabel = sampleMeta ? `${sampleMeta.layer} (RR${sampleMeta.rr})` : `V${Math.min(4, Math.ceil(hit.velocity * 4))}`;
    const midiVel = sampleMeta ? sampleMeta.midiVel : Math.round(hit.velocity * 127);

    // Visual impact flash & molten sparks
    hitFlashes.set(hit.zone.id, {
      intensity: 1.0,
      color: hit.zone.color,
      velocity: hit.velocity,
      layer: sampleMeta ? sampleMeta.layer : 'V2',
    });
    spawnImpactSparks(hit.zone.x * stageCanvas.width, hit.zone.y * stageCanvas.height, hit.zone.color, hit.velocity);

    // Update Hit Inspector HUD
    $('hitZoneName').textContent = `${hit.zone.name} → ${hit.voice.replace('_', ' ').toUpperCase()}`;
    $('hitSourceMeta').textContent = `${hit.source} • ${hit.zone.couchItem}`;
    $('hitLayerBadge').textContent = layerLabel;
    $('hitMidiVel').textContent = String(midiVel);

    const vPct = Math.round(Math.min(1, hit.visualVelocity) * 100);
    const aPct = Math.round(Math.min(1, hit.audioForce) * 100);
    const fPct = Math.round(Math.min(1, hit.velocity) * 100);
    $('barVisualVel').style.width = `${vPct}%`;
    $('pctVisualVel').textContent = `${vPct}%`;
    $('barAudioForce').style.width = `${aPct}%`;
    $('pctAudioForce').textContent = `${aPct}%`;
    $('barFusedVel').style.width = `${fPct}%`;
    $('pctFusedVel').textContent = `${fPct}%`;

    // Update Hi-Hat open/closed indicator if in hihat_pedal mode
    if (fusion.leftPedalMode === 'hihat_pedal') {
      $('lblPedalMode').textContent = fusion.hihatOpen ? 'Hi-Hat (OTWARTY)' : 'Hi-Hat (ZAMKNIĘTY)';
    }

    // Record hit event if recording
    if (isRecording) {
      recordedHits.push({
        tMs: Math.round(performance.now() - recStartMs),
        zoneId: hit.zone.id,
        zoneName: hit.zone.name,
        voice: hit.voice,
        velocity: Number(hit.velocity.toFixed(3)),
        midiVel,
        audioForce: Number(hit.audioForce.toFixed(3)),
        visualVelocity: Number(hit.visualVelocity.toFixed(3)),
        layer: sampleMeta ? sampleMeta.layer : 'V2',
        source: hit.source,
      });
      $('recStatus').textContent = `Nagrywanie… Zarejestrowane uderzenia: ${recordedHits.length}`;
    }
  };

  // Auto-calibration callbacks from CV engine
  cv.onCalibrationUpdate = (_zoneId, hits, total) => {
    $('calibrationText').textContent = `Wykryto uderzenie ${hits}/${total} — uderz ponownie w ten sam element…`;
  };

  cv.onCalibrationComplete = (zoneId, rect) => {
    const z = zones.find((item) => item.id === zoneId);
    if (z) {
      z.x = rect.x;
      z.y = rect.y;
      z.w = rect.w;
      z.h = rect.h;
      clampZoneBounds(z);
      saveZones(zones);
    }
    $('calibrationBanner').classList.add('hidden');
  };
}

// --- Live Webcam + Mic Control ---
async function startLiveWebcamAndMic() {
  stopDemoGroove();
  await audio.ensureContext();
  if (!audio.samplesLoaded) await preloadSamples();

  try {
    // 1. Webcam
    if (webcamStream) {
      webcamStream.getTracks().forEach((t) => t.stop());
    }
    webcamStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } },
      audio: false,
    });
    webcamVideo.srcObject = webcamStream;
    await webcamVideo.play();

    // 2. Live Mic AudioWorklet Transient Detector
    try {
      await audio.startMicDetector();
      applyAudioWorkletConfig();
    } catch (micErr) {
      console.warn('Brak mikrofonu — przełączam na tryb Tylko Wizja CV:', micErr);
      $('selTriggerMode').value = 'cv_only';
      fusion.setConfig({ mode: 'cv_only' });
      updateModePill();
      $('noiseFloorInfo').textContent = 'Nie wykryto mikrofonu — włączono tryb Tylko Wizja (CV).';
    }

    sourceMode = 'live';
    cv.reset();
    $('btnStartLive').classList.add('active');
    $('btnSimMode').classList.remove('active');
    $('stageHint').textContent = 'Tryb NA ŻYWO: uderzaj pałeczkami w poduszki i tup stopami w strefy pedałów!';
  } catch (err) {
    alert(`Nie udało się uruchomić kamery (${err.message}). Możesz nadal grać w trybie Wirtualnej Kanapy!`);
  }
}

function switchToSimMode() {
  if (webcamStream) {
    webcamStream.getTracks().forEach((t) => t.stop());
    webcamStream = null;
  }
  audio.stopMicDetector();
  sourceMode = 'sim';
  cv.reset();
  $('btnSimMode').classList.add('active');
  $('btnStartLive').classList.remove('active');
  $('stageHint').textContent = 'Klikaj poduszki lub użyj klawiszy Q W E R A S D Z Spacja (szybszy ruch = mocniejsze uderzenie)';
}

// --- Simulation Strike (drives BOTH Virtual Couch CV motion AND synthetic Audio Transient!) ---
async function fireSimulatedStrike(zone, rawVelocity, sourceLabel = 'FUZJA (SYMULACJA)') {
  await audio.ensureContext();
  if (!audio.samplesLoaded) await preloadSamples();

  const vel = Math.max(0.12, Math.min(1.0, rawVelocity));
  sim.animateStrike(zone, vel);

  // Inject synthetic transient energy onto the oscilloscope so user sees real-time transient curve
  simTransientDecay = Math.max(simTransientDecay, vel * 0.92);
  scopeHistory.push({
    metric: Math.min(1, 0.25 + vel * 0.72),
    threshold: 0.22,
    duck: vel * 0.35,
    spike: true,
  });
  if (scopeHistory.length > 140) scopeHistory.shift();

  // Compute slightly varied visual vs audio velocity for realistic fusion telemetry
  const visVel = Math.max(0.1, Math.min(1, vel * (0.9 + Math.random() * 0.18)));
  const audVel = Math.max(0.1, Math.min(1, vel * (0.92 + Math.random() * 0.16)));
  const wA = fusion.audioWeight;
  const fused = Math.max(0.08, Math.min(1, audVel * wA + visVel * (1 - wA)));

  fusion.triggerDirectHit(zone, fused, {
    source: sourceLabel,
    audioForce: audVel,
    visualVelocity: visVel,
  });
}

// --- Authentic Genre Demo Grooves (all 13 kits!) ---
async function toggleDemoGroove() {
  if (demoTimer) {
    stopDemoGroove();
    return;
  }
  await audio.ensureContext();
  if (!audio.samplesLoaded) await preloadSamples(activeKit);
  if (sourceMode !== 'sim') switchToSimMode();

  $('btnAutoGroove').classList.add('active');
  $('btnAutoGroove').textContent = '⏹ Stop Demo';
  demoStep = 0;

  const kit = DRUM_KITS[activeKit] || DRUM_KITS.rock;
  const cfg = getDemoGrooveConfig(kit.style);
  const byId = (id) => zones.find((z) => z.id === id);

  const helpers = {
    hit: (zoneId, vel, label) => {
      const z = byId(zoneId);
      if (z) fireSimulatedStrike(z, vel, label);
    },
    hitVoice: (zoneId, voiceOverride, vel, label) => {
      const z = byId(zoneId) || zones[0];
      if (!z) return;
      sim.animateStrike(z, vel);
      simTransientDecay = Math.max(simTransientDecay, vel * 0.78);
      scopeHistory.push({
        metric: Math.min(1, 0.2 + vel * 0.65),
        threshold: 0.22,
        duck: vel * 0.25,
        spike: true,
      });
      if (scopeHistory.length > 140) scopeHistory.shift();
      fusion.triggerDirectHit(z, vel, {
        source: label,
        audioForce: vel,
        visualVelocity: vel,
        voiceOverride,
      });
    },
  };

  const tick = () => {
    cfg.onStep(demoStep % cfg.length, helpers);
    demoStep++;
  };

  tick();
  demoTimer = setInterval(tick, cfg.stepMs);
}

function stopDemoGroove() {
  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }
  const kit = DRUM_KITS[activeKit] || DRUM_KITS.rock;
  $('btnAutoGroove').classList.remove('active');
  $('btnAutoGroove').textContent = `▶ ${kit.shortLabel} Demo`;
}

// --- Main 60 FPS Render + CV Pipeline Loop ---
let prevFrameTime = performance.now();

function mainLoop(nowMs) {
  const dtSec = Math.max(0.004, Math.min(0.05, (nowMs - prevFrameTime) / 1000));
  prevFrameTime = nowMs;

  // FPS measurement
  fpsFrames++;
  if (nowMs - fpsLastTime >= 600) {
    currentFps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastTime));
    fpsFrames = 0;
    fpsLastTime = nowMs;
    $('pillFps').textContent = `CV: ${currentFps} FPS`;
  }

  const w = stageCanvas.width;
  const h = stageCanvas.height;

  // 1. Draw underlying video or virtual couch AND run real Computer Vision frame analysis
  if (sourceMode === 'live' && webcamVideo.readyState >= 2) {
    stageCtx.save();
    if (cv.mirror) {
      stageCtx.translate(w, 0);
      stageCtx.scale(-1, 1);
    }
    stageCtx.drawImage(webcamVideo, 0, 0, w, h);
    stageCtx.restore();

    latestCvFrame = cv.processFrame(webcamVideo, zones, nowMs);
    fusion.ingestCvFrame(latestCvFrame, zones);
  } else {
    const simCanvas = sim.render(zones, dtSec);
    stageCtx.drawImage(simCanvas, 0, 0, w, h);

    // Run real CV engine on the virtual couch canvas (unmirrored) so motion meters & stick tracking are live!
    const prevMirror = cv.mirror;
    cv.mirror = false;
    latestCvFrame = cv.processFrame(simCanvas, zones, nowMs);
    cv.mirror = prevMirror;

    // Update simulated idle oscilloscope baseline
    simTransientDecay *= 0.84;
    scopeHistory.push({
      metric: Math.max(0.02 + Math.random() * 0.015, simTransientDecay),
      threshold: 0.22,
      duck: simTransientDecay * 0.35,
      spike: false,
    });
    if (scopeHistory.length > 140) scopeHistory.shift();
  }

  // 2. Render 9+ interactive zones overlay, motion telemetry, velocity vectors, sparks
  renderZonesOverlay(stageCtx, w, h, dtSec);
  renderStickTrackers(stageCtx, w, h);
  renderSparks(stageCtx, dtSec);

  // 3. Render real-time Audio Transient Oscilloscope
  renderOscilloscope();

  requestAnimationFrame(mainLoop);
}

function renderZonesOverlay(ctx, w, h, dtSec) {
  for (const zone of zones) {
    const cx = zone.x * w;
    const cy = zone.y * h;
    const zw = zone.w * w;
    const zh = zone.h * h;
    const rx = zw * 0.5;
    const ry = zh * 0.5;

    const metric = latestCvFrame?.zones.get(zone.id);
    const motion = metric ? metric.motionEnergy : 0;
    const vy = metric ? metric.vy : 0;

    let flash = hitFlashes.get(zone.id);
    if (flash) {
      flash.intensity = Math.max(0, flash.intensity - dtSec * 3.8);
      if (flash.intensity <= 0) {
        hitFlashes.delete(zone.id);
        flash = null;
      }
    }

    const isSelected = zone.id === selectedZoneId;
    const glow = flash ? flash.intensity : 0;

    ctx.save();
    ctx.beginPath();
    if (zone.shape === 'rect') {
      drawRoundedRect(ctx, cx - rx, cy - ry, zw, zh, 12);
    } else {
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    }

    // Translucent tinted zone fill reacting to CV motion & hit intensity
    const fillAlpha = 0.08 + motion * 0.18 + glow * 0.42;
    ctx.fillStyle = hexToRgba(zone.color, Math.min(0.68, fillAlpha));
    ctx.fill();

    // Border ring
    ctx.lineWidth = glow > 0.1 ? 3.5 : isSelected && editMode ? 3 : 2;
    ctx.strokeStyle = glow > 0.1 ? '#ffffff' : isSelected && editMode ? '#ff9f1c' : hexToRgba(zone.color, 0.82);
    if (editMode) ctx.setLineDash([7, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanding shockwave ring on hit scaled by velocity
    if (flash && flash.intensity > 0.05) {
      const expand = 1 + (1 - flash.intensity) * (0.25 + flash.velocity * 0.45);
      ctx.beginPath();
      if (zone.shape === 'rect') {
        drawRoundedRect(ctx, cx - rx * expand, cy - ry * expand, zw * expand, zh * expand, 14);
      } else {
        ctx.ellipse(cx, cy, rx * expand, ry * expand, 0, 0, Math.PI * 2);
      }
      ctx.strokeStyle = hexToRgba(zone.color, flash.intensity * 0.85);
      ctx.lineWidth = 2 + flash.velocity * 4;
      ctx.stroke();
    }

    // Downward CV velocity vector arrow when striking
    if (metric && metric.downwardSpeed > 0.12) {
      const arrowLen = Math.min(44, metric.downwardSpeed * 48);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - arrowLen * 0.5);
      ctx.lineTo(cx, cy + arrowLen * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + arrowLen * 0.5 - 5);
      ctx.lineTo(cx + 5, cy + arrowLen * 0.5 - 5);
      ctx.lineTo(cx, cy + arrowLen * 0.5 + 3);
      ctx.closePath();
      ctx.fill();
    }

    // Zone number pill + name + shortcut key
    const labelText = `${zone.index}. ${zone.name}`;
    ctx.font = '700 13px "Inter", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
    const textW = Math.min(zw + 24, ctx.measureText(labelText).width + 16);
    drawRoundedRect(ctx, cx - textW / 2, cy - 11, textW, 22, 6);
    ctx.fill();

    ctx.fillStyle = glow > 0.25 ? '#ffffff' : '#f1f5f9';
    ctx.fillText(labelText, cx, cy);

    // Sub-tag (velocity layer on hit, or key / pedal tag)
    const subTag = flash
      ? `${flash.layer} • ${Math.round(flash.velocity * 100)}%`
      : zone.key
        ? `[${zone.key === ' ' ? 'SPACJA' : zone.key.toUpperCase()}]`
        : zone.type === 'pedal'
          ? 'PEDAŁ'
          : '';
    if (subTag) {
      ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = flash ? '#fde047' : 'rgba(226, 232, 240, 0.75)';
      ctx.fillText(subTag, cx, cy + 20);
    }

    // Live CV motion energy mini-bar under label
    const barW = Math.min(64, zw * 0.52);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cx - barW / 2, cy + ry - 11, barW, 4);
    ctx.fillStyle = vy > 0.25 ? '#38bdf8' : zone.color;
    ctx.fillRect(cx - barW / 2, cy + ry - 11, barW * Math.min(1, motion), 4);

    // Resize handle in Edit Mode
    if (editMode) {
      const hx = cx + rx - 6;
      const hy = cy + ry - 6;
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(hx - 6, hy - 6, 12, 12);
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hx - 6, hy - 6, 12, 12);
    }

    ctx.restore();
  }
}

function renderStickTrackers(ctx, w, h) {
  if (!latestCvFrame || cv.colorMode === 'off') return;
  for (const s of latestCvFrame.sticks) {
    if (!s) continue;
    const x = s.x * w;
    const y = s.y * h;
    ctx.save();
    ctx.strokeStyle = '#39ff14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x, y + 18);
    ctx.stroke();
    ctx.font = '700 10px monospace';
    ctx.fillStyle = '#39ff14';
    ctx.fillText(`PAŁKA ${s.id + 1}`, x + 15, y - 10);
    ctx.restore();
  }
}

function spawnImpactSparks(x, y, color, velocity) {
  const count = Math.round(6 + velocity * 18);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (55 + Math.random() * 190) * (0.45 + velocity * 0.9);
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 35,
      life: 1.0,
      size: 1.8 + Math.random() * 2.6 * velocity,
      color: velocity > 0.84 && i % 2 === 0 ? '#fde047' : color,
    });
  }
}

function renderSparks(ctx, dtSec) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.vy += 320 * dtSec;
    p.life -= dtSec * 2.8;
    if (p.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function renderOscilloscope() {
  const ctx = scopeCtx;
  const w = scopeCanvas.width;
  const h = scopeCanvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle horizontal grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let y = 26; y < h; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const n = scopeHistory.length;
  const dx = w / Math.max(1, n - 1);

  // 1. Ducking guard band (crimson)
  ctx.fillStyle = 'rgba(255, 46, 76, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i < n; i++) {
    const y = h - scopeHistory[i].duck * (h - 10);
    ctx.lineTo(i * dx, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 2. Energy / HFC signal curve (cyan)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const y = h - 4 - scopeHistory[i].metric * (h - 12);
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * dx, y);
  }
  ctx.stroke();

  // 3. Adaptive threshold dashed line (amber)
  ctx.strokeStyle = '#ff9f1c';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const y = h - 4 - scopeHistory[i].threshold * (h - 12);
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * dx, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Detected transient spikes
  for (let i = 0; i < n; i++) {
    if (scopeHistory[i].spike) {
      const x = i * dx;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x, h - 4);
      ctx.stroke();
    }
  }
}

// --- UI Events & Zone Editing ---
function bindEvents() {
  // Header buttons & Kit Module
  $('selDrumKit')?.addEventListener('change', (e) => switchKit(e.target.value));
  $('btnKitPrev')?.addEventListener('click', () => {
    const idx = KIT_ORDER.indexOf(activeKit);
    const nextIdx = (idx - 1 + KIT_ORDER.length) % KIT_ORDER.length;
    switchKit(KIT_ORDER[nextIdx]);
  });
  $('btnKitNext')?.addEventListener('click', () => {
    const idx = KIT_ORDER.indexOf(activeKit);
    const nextIdx = (idx + 1) % KIT_ORDER.length;
    switchKit(KIT_ORDER[nextIdx]);
  });
  $('btnStartLive').addEventListener('click', startLiveWebcamAndMic);
  $('btnSimMode').addEventListener('click', () => {
    stopDemoGroove();
    switchToSimMode();
  });
  $('btnAutoGroove').addEventListener('click', toggleDemoGroove);

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Toolbar quick actions
  $('btnEditZones').addEventListener('click', () => {
    editMode = !editMode;
    $('btnEditZones').classList.toggle('active', editMode);
    stageCanvas.style.cursor = editMode ? 'move' : 'crosshair';
    $('stageHint').textContent = editMode
      ? 'TRYB EDYCJI: przeciągaj strefy na poduszki/elementy, łap pomarańczowy narożnik aby zmienić rozmiar.'
      : 'Klikaj poduszki lub użyj klawiszy Q W E R A S D Z Spacja (siła zależy od szybkości ruchu)';
  });

  const handleAddZone = () => {
    const newZ = createCustomZone(zones, 'china', 'Dodany element');
    zones.push(newZ);
    selectedZoneId = newZ.id;
    saveZones(zones);
    renderZoneList();
    syncZoneEditor();
    if (!editMode) $('btnEditZones').click();
  };
  $('btnAddZone').addEventListener('click', handleAddZone);
  $('btnAddZone2').addEventListener('click', handleAddZone);

  $('btnQuickPedal').addEventListener('click', () => {
    const next = fusion.leftPedalMode === 'double_bass' ? 'hihat_pedal' : 'double_bass';
    fusion.setConfig({ leftPedalMode: next, hihatOpen: false });
    const zL = zones.find((z) => z.id === 'kick_l');
    if (zL) {
      zL.voice = next === 'double_bass' ? 'kick_l' : 'hihat_chick';
      zL.name = next === 'double_bass' ? 'Pedał L (Double Bass)' : 'Pedał L (Hi-Hat Pedał)';
      saveZones(zones);
      renderZoneList();
      syncZoneEditor();
    }
    $('lblPedalMode').textContent = next === 'double_bass' ? 'Double Bass' : 'Hi-Hat (ZAMKNIĘTY)';
  });

  $('btnQuickRideChina').addEventListener('click', () => {
    const z9 = zones.find((z) => z.id === 'ride');
    if (!z9) return;
    const isRide = z9.voice === 'ride';
    const kit = DRUM_KITS[activeKit] || DRUM_KITS.rock;
    const altLabel = kit.zone4Alt || 'China';
    z9.voice = isRide ? 'china' : 'ride';
    z9.name = isRide ? altLabel : 'Ride';
    $('lblZone9Voice').textContent = isRide ? altLabel : 'Ride';
    saveZones(zones);
    renderZoneList();
    syncZoneEditor();
  });

  // Fusion & CV sliders
  $('selTriggerMode').addEventListener('change', (e) => {
    fusion.setConfig({ mode: e.target.value });
    updateModePill();
  });

  $('rngFusionWeight').addEventListener('input', (e) => {
    const audioPct = Number(e.target.value);
    const cvPct = 100 - audioPct;
    $('valFusionWeight').textContent = `${cvPct}% CV / ${audioPct}% Audio`;
    fusion.setConfig({ audioWeight: audioPct / 100 });
  });

  $('rngMicSens').addEventListener('input', (e) => {
    $('valMicSens').textContent = `${e.target.value}%`;
    applyAudioWorkletConfig();
  });

  $('rngBleedGuard').addEventListener('input', (e) => {
    $('valBleedGuard').textContent = `${e.target.value}%`;
    applyAudioWorkletConfig();
  });

  $('rngRetrigger').addEventListener('input', (e) => {
    const ms = Number(e.target.value);
    $('valRetrigger').textContent = `${ms} ms`;
    fusion.setConfig({ retriggerMs: ms });
    applyAudioWorkletConfig();
  });

  $('btnCalibrateNoise').addEventListener('click', () => {
    if (audio.calibrateNoiseFloor(1600)) {
      $('btnCalibrateNoise').disabled = true;
      $('btnCalibrateNoise').textContent = '⏳ Mierzę ciszę w pokoju…';
      $('noiseFloorInfo').textContent = 'Nie uderzaj przez 1.6 sekundy — mierzę tło akustyczne…';
    } else {
      $('noiseFloorInfo').textContent = 'Najpierw uruchom „Kamera + Mikrofon”, aby skalibrować szum mikrofonu.';
    }
  });

  $('rngCvSens').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    $('valCvSens').textContent = `${val.toFixed(1)}×`;
    cv.setConfig({ motionGain: val });
  });

  $('rngCvThresh').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    $('valCvThresh').textContent = `${e.target.value}%`;
    fusion.setConfig({ cvTriggerThreshold: val });
  });

  $('selColorTrack').addEventListener('change', (e) => {
    cv.setConfig({ colorMode: e.target.value });
    sim.setNeonTips(e.target.value === 'neon_green');
  });

  $('chkPedalAssist').addEventListener('change', (e) => {
    fusion.setConfig({ pedalCvAssist: e.target.checked });
  });

  $('chkMirror').addEventListener('change', (e) => {
    cv.setConfig({ mirror: e.target.checked });
  });

  // Zone Presets & Import/Export
  $('btnApplyPreset').addEventListener('click', async () => {
    const key = $('selPreset').value;
    const preset = LAYOUT_PRESETS[key];
    if (!preset) return;
    zones = preset.zones();
    selectedZoneId = zones[0].id;

    if (preset.leftPedalMode) {
      fusion.setConfig({ leftPedalMode: preset.leftPedalMode, hihatOpen: false });
      $('lblPedalMode').textContent =
        preset.leftPedalMode === 'double_bass' ? 'Double Bass' : 'Hi-Hat (ZAMKNIĘTY)';
    }
    if (preset.kit && preset.kit !== activeKit) {
      await switchKit(preset.kit);
    }

    saveZones(zones);
    renderZoneList();
    syncZoneEditor();
    syncKitUi(activeKit);
  });

  $('btnExportZones').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(zones, null, 2)], { type: 'application/json' });
    downloadBlob(blob, 'couch-metal-drums-zones.json');
  });

  $('inpImportZones').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed) && parsed.length > 0) {
        zones = parsed;
        selectedZoneId = zones[0].id;
        saveZones(zones);
        renderZoneList();
        syncZoneEditor();
      }
    } catch {
      alert('Nieprawidłowy plik JSON ze strefami.');
    }
    e.target.value = '';
  });

  // Selected Zone Editor controls
  const updateSelected = (mutator) => {
    const z = zones.find((item) => item.id === selectedZoneId);
    if (!z) return;
    mutator(z);
    saveZones(zones);
    renderZoneList();
  };

  $('edZoneName').addEventListener('input', (e) => updateSelected((z) => { z.name = e.target.value; $('edZoneTitle').textContent = z.name; }));
  $('edCouchItem').addEventListener('input', (e) => updateSelected((z) => { z.couchItem = e.target.value; }));
  $('edZoneVoice').addEventListener('change', (e) => updateSelected((z) => { z.voice = e.target.value; }));
  $('edZoneType').addEventListener('change', (e) => updateSelected((z) => { z.type = e.target.value; }));
  $('edZoneShape').addEventListener('change', (e) => updateSelected((z) => { z.shape = e.target.value; }));
  $('edZoneSens').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    $('valEdSens').textContent = `${val.toFixed(1)}×`;
    updateSelected((z) => { z.sensitivity = val; });
  });
  $('edZoneGain').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    $('valEdGain').textContent = `${e.target.value}%`;
    updateSelected((z) => { z.gain = val; });
  });

  $('btnTestZone').addEventListener('click', () => {
    const z = zones.find((item) => item.id === selectedZoneId);
    if (z) fireSimulatedStrike(z, 0.88, 'TEST STREFY');
  });

  $('btnAutoCalibZone').addEventListener('click', () => {
    const z = zones.find((item) => item.id === selectedZoneId);
    if (!z) return;
    cv.startZoneAutoCalibration(z.id);
    $('calibrationText').textContent = `Auto-kalibracja „${z.name}”: uderz 3 razy w ten element kanapy… (0/3)`;
    $('calibrationBanner').classList.remove('hidden');
  });

  $('btnCancelCalib').addEventListener('click', () => {
    cv.cancelZoneAutoCalibration();
    $('calibrationBanner').classList.add('hidden');
  });

  $('inpCustomSample').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedZoneId) return;
    try {
      const name = await audio.loadCustomZoneSample(selectedZoneId, file);
      $('lblCustomSample').textContent = `Własna próbka: ${name}`;
      $('btnClearCustomSample').classList.remove('hidden');
    } catch {
      alert('Nie udało się zdekodować pliku audio.');
    }
    e.target.value = '';
  });

  $('btnClearCustomSample').addEventListener('click', () => {
    if (!selectedZoneId) return;
    audio.clearCustomZoneSample(selectedZoneId);
    syncZoneEditor();
  });

  $('btnDeleteZone').addEventListener('click', () => {
    const z = zones.find((item) => item.id === selectedZoneId);
    if (!z || z.builtin) return;
    zones = zones.filter((item) => item.id !== z.id);
    zones.forEach((item, i) => { item.index = i + 1; });
    selectedZoneId = zones[0]?.id;
    saveZones(zones);
    renderZoneList();
    syncZoneEditor();
  });

  // Sound Bus & Metronome & Recorder
  $('rngMasterVol').addEventListener('input', (e) => {
    $('valMasterVol').textContent = `${e.target.value}%`;
    audio.setMasterVolume(Number(e.target.value) / 100);
  });
  $('rngMetalPunch').addEventListener('input', (e) => {
    $('valMetalPunch').textContent = `${e.target.value}%`;
    audio.setMetalPunch(Number(e.target.value) / 100);
  });
  $('rngReverb').addEventListener('input', (e) => {
    $('valReverb').textContent = `${e.target.value}%`;
    audio.setReverbMix(Number(e.target.value) / 100);
  });

  $('btnMetronome').addEventListener('click', async () => {
    const bpm = Number($('inpBpm').value) || 145;
    const beats = Number($('selTimeSig').value) || 4;
    rebuildBeatLeds(beats);
    const active = await audio.toggleMetronome(bpm, beats);
    $('btnMetronome').textContent = active ? '⏹ Stop' : '▶ Start';
    $('btnMetronome').classList.toggle('active', active);
  });

  $('inpBpm').addEventListener('change', (e) => audio.setMetronomeBpm(Number(e.target.value) || 145));
  $('selTimeSig').addEventListener('change', (e) => {
    const beats = Number(e.target.value) || 4;
    rebuildBeatLeds(beats);
    if (audio.metroRunning) {
      audio.stopMetronome();
      audio.toggleMetronome(Number($('inpBpm').value) || 145, beats);
    }
  });

  $('btnRecord').addEventListener('click', async () => {
    await audio.ensureContext();
    if (!isRecording) {
      recordedHits = [];
      recordedAudioBlob = null;
      recStartMs = performance.now();
      isRecording = true;
      audio.startAudioRecording();
      $('btnRecord').textContent = '⏹ Zatrzymaj';
      $('btnRecord').classList.add('active');
      $('recStatus').textContent = 'Nagrywanie aktywne…';
    } else {
      isRecording = false;
      recordedAudioBlob = await audio.stopAudioRecording();
      $('btnRecord').textContent = '● Nagrywaj';
      $('btnRecord').classList.remove('active');
      $('recStatus').textContent = `Zakończono! Zarejestrowano ${recordedHits.length} uderzeń.`;
      $('btnReplayLog').disabled = recordedHits.length === 0;
      $('btnDownloadLog').disabled = recordedHits.length === 0;
      $('btnDownloadAudio').disabled = !recordedAudioBlob;
    }
  });

  $('btnReplayLog').addEventListener('click', () => {
    replayTimers.forEach(clearTimeout);
    replayTimers = [];
    for (const h of recordedHits) {
      const id = setTimeout(() => {
        const z = zones.find((item) => item.id === h.zoneId);
        if (z) fireSimulatedStrike(z, h.velocity, 'ODTWARZANIE LOGU');
      }, h.tMs);
      replayTimers.push(id);
    }
  });

  $('btnDownloadAudio').addEventListener('click', () => {
    if (recordedAudioBlob) downloadBlob(recordedAudioBlob, 'couch-metal-drums-session.webm');
  });

  $('btnDownloadLog').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ recordedAt: new Date().toISOString(), hits: recordedHits }, null, 2)], {
      type: 'application/json',
    });
    downloadBlob(blob, 'couch-metal-drums-hits.json');
  });

  // Canvas Pointer Interaction (Edit drag/resize OR Velocity-sensitive strike on Virtual Couch!)
  stageCanvas.addEventListener('pointerdown', (e) => {
    const { nx, ny } = getCanvasNormCoords(e);
    stageCanvas.setPointerCapture(e.pointerId);

    if (editMode) {
      // Check resize handles first
      for (let i = zones.length - 1; i >= 0; i--) {
        const z = zones[i];
        const hx = z.x + z.w * 0.5;
        const hy = z.y + z.h * 0.5;
        if (Math.hypot(nx - hx, ny - hy) < 0.032) {
          selectedZoneId = z.id;
          dragState = { mode: 'resize', zone: z };
          renderZoneList();
          syncZoneEditor();
          return;
        }
      }
      // Then check zone bodies for dragging
      for (let i = zones.length - 1; i >= 0; i--) {
        const z = zones[i];
        if (isPointInZone(nx, ny, z)) {
          selectedZoneId = z.id;
          dragState = { mode: 'move', zone: z, offsetX: nx - z.x, offsetY: ny - z.y };
          renderZoneList();
          syncZoneEditor();
          return;
        }
      }
      return;
    }

    // Play Mode: strike the clicked zone with velocity based on pointer movement speed & center distance!
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (isPointInZone(nx, ny, z)) {
        selectedZoneId = z.id;
        syncZoneEditor();
        renderZoneList();
        // Estimate hit force from pointer approach speed + center proximity + shift/alt modifiers
        const distNorm = Math.hypot((nx - z.x) / (z.w * 0.5), (ny - z.y) / (z.h * 0.5));
        const centerFactor = 1 - Math.min(0.45, distNorm * 0.4);
        const speedBoost = Math.min(0.55, lastPointer.speed * 0.25);
        let vel = Math.min(1.0, Math.max(0.22, 0.42 * centerFactor + speedBoost + (e.shiftKey ? 0.35 : 0)));
        if (e.altKey) vel = 0.2;
        fireSimulatedStrike(z, vel, 'FUZJA (WIRTUALNA KANAPA)');
        return;
      }
    }
  });

  stageCanvas.addEventListener('pointermove', (e) => {
    const { nx, ny } = getCanvasNormCoords(e);
    const now = performance.now();
    const dt = Math.max(0.005, (now - lastPointer.t) / 1000);
    const spd = Math.hypot(nx - lastPointer.x, ny - lastPointer.y) / dt;
    lastPointer = { x: nx, y: ny, t: now, speed: lastPointer.speed * 0.4 + spd * 0.6 };

    if (sourceMode === 'sim') {
      sim.setHover(nx, ny);
    }

    if (editMode && dragState) {
      const z = dragState.zone;
      if (dragState.mode === 'move') {
        z.x = nx - dragState.offsetX;
        z.y = ny - dragState.offsetY;
      } else if (dragState.mode === 'resize') {
        z.w = Math.max(0.08, (nx - z.x) * 2);
        z.h = Math.max(0.08, (ny - z.y) * 2);
      }
      clampZoneBounds(z);
    }
  });

  const endDrag = () => {
    if (dragState) {
      saveZones(zones);
      dragState = null;
    }
  };
  stageCanvas.addEventListener('pointerup', endDrag);
  stageCanvas.addEventListener('pointercancel', endDrag);
  stageCanvas.addEventListener('pointerleave', () => sim.setHover(null, null));

  // Keyboard shortcuts for immediate jamming
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const key = e.key.toLowerCase();
    const matched = zones.find((z) => z.key && z.key.toLowerCase() === key);
    if (matched) {
      e.preventDefault();
      const vel = e.shiftKey ? 0.98 : e.altKey ? 0.22 : 0.72 + Math.random() * 0.14;
      fireSimulatedStrike(matched, vel, 'KLAWIATURA + SYMULACJA');
    }
  });
}

// --- Helpers ---
function applyAudioWorkletConfig() {
  audio.updateTransientConfig({
    sensitivity: Number($('rngMicSens').value) / 100,
    bleedGuard: Number($('rngBleedGuard').value) / 100,
    cooldownMs: Math.max(30, Number($('rngRetrigger').value) - 12),
  });
}

function updateModePill() {
  const labels = {
    fusion: 'Tryb: FUZJA CV+AUDIO',
    hybrid: 'Tryb: HYBRYDOWY',
    cv_only: 'Tryb: TYLKO WIZJA CV',
  };
  $('pillMode').textContent = labels[fusion.mode] || fusion.mode;
}

function populateVoiceSelect(kitId = activeKit) {
  const sel = $('edZoneVoice');
  const prevVal = sel.value;
  sel.innerHTML = '';
  const manifestLabels = audio.getActiveVoiceLabels();
  for (const v of getVoicesForKit(kitId, manifestLabels)) {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = `[${v.group}] ${v.label}`;
    sel.appendChild(opt);
  }
  if (prevVal) sel.value = prevVal;
}

function renderZoneList() {
  const list = $('zoneList');
  $('zoneCountBadge').textContent = String(zones.length);
  list.innerHTML = '';
  for (const z of zones) {
    const row = document.createElement('div');
    row.className = `zone-item ${z.id === selectedZoneId ? 'selected' : ''}`;
    row.innerHTML = `
      <div class="zone-item-left">
        <span class="zone-swatch" style="background:${z.color}"></span>
        <span class="zone-item-name">${z.index}. ${z.name}</span>
      </div>
      <span class="zone-item-tag">${z.type === 'pedal' ? 'PEDAŁ' : z.voice}</span>
    `;
    row.addEventListener('click', () => {
      selectedZoneId = z.id;
      renderZoneList();
      syncZoneEditor();
      if (!editMode) fireSimulatedStrike(z, 0.78, 'PODGLĄD STREFY');
    });
    list.appendChild(row);
  }
}

function syncZoneEditor() {
  const z = zones.find((item) => item.id === selectedZoneId);
  if (!z) return;
  $('edZoneTitle').textContent = z.name;
  $('edZoneName').value = z.name;
  $('edCouchItem').value = z.couchItem || '';
  $('edZoneVoice').value = z.voice;
  $('edZoneType').value = z.type;
  $('edZoneShape').value = z.shape || 'ellipse';
  $('edZoneSens').value = String(Math.round((z.sensitivity || 1) * 100));
  $('valEdSens').textContent = `${(z.sensitivity || 1).toFixed(1)}×`;
  $('edZoneGain').value = String(Math.round((z.gain ?? 1) * 100));
  $('valEdGain').textContent = `${Math.round((z.gain ?? 1) * 100)}%`;

  const custom = audio.customZoneBuffers.get(z.id);
  $('lblCustomSample').textContent = custom ? `Własna próbka: ${custom.name}` : 'Domyślne 4 warstwy velocity';
  $('btnClearCustomSample').classList.toggle('hidden', !custom);
  $('btnDeleteZone').classList.toggle('hidden', Boolean(z.builtin));
}

function rebuildBeatLeds(count) {
  const wrap = $('beatLeds');
  wrap.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'led';
    wrap.appendChild(s);
  }
}

function getCanvasNormCoords(e) {
  const rect = stageCanvas.getBoundingClientRect();
  return {
    nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
    ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

init();
