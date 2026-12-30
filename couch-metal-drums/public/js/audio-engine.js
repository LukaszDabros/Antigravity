/**
 * Metal Drum Sample Engine + Live Microphone Transient Capture + Studio Bus DSP
 * Handles 4-layer velocity-mapped WAV playback, round-robin alternation,
 * hi-hat choke groups, custom user WAV loading, metal bus EQ/comp/reverb,
 * metronome, and audio/event recording.
 */
export const DRUM_KITS = {
  rock: {
    id: 'rock',
    group: 'Akustyczne Studyjne',
    label: '🎸 Rock (Ludwig 26")',
    shortLabel: 'Rock',
    style: 'rock',
    theme: 'rock',
    isRealStudio: true,
    reverbType: 'arena',
    defaultReverb: 0.28,
    manifestUrl: 'samples/kits/rock.json',
    sampleCountLabel: 'AVL Red Zeppelin • WAV',
    busTitle: '🎸 Classic Rock Arena Bus DSP',
    punchLabel: 'Rock Punch (Warm Low + Crunch Comp)',
    reverbLabel: 'Pogłos sali (Rock Arena Room)',
    zone4Alt: 'Paiste 2002',
  },
  studio_metal: {
    id: 'studio_metal',
    group: 'Akustyczne Studyjne',
    label: '🤘 Metal (Salamander Studio)',
    shortLabel: 'Metal',
    style: 'metal',
    theme: 'metal',
    isRealStudio: true,
    reverbType: 'metal',
    defaultReverb: 0.22,
    manifestUrl: 'samples/studio-rock/manifest.json',
    sampleCountLabel: '96 FLAC • Salamander Studio',
    busTitle: '🤘 Studio Metal Drum Bus DSP',
    punchLabel: 'Metal Punch (Tight Scoop + Bus Comp)',
    reverbLabel: 'Pogłos studia (Tight Studio Room)',
    zone4Alt: 'China',
  },
  studio_jazz: {
    id: 'studio_jazz',
    group: 'Akustyczne Studyjne',
    label: '🎷 Jazz (Virtuosity Studio)',
    shortLabel: 'Jazz',
    style: 'jazz',
    theme: 'jazz',
    isRealStudio: true,
    reverbType: 'jazz',
    defaultReverb: 0.26,
    manifestUrl: 'samples/studio-jazz/manifest.json',
    sampleCountLabel: '120 FLAC • Virtuosity Studio',
    busTitle: '🎷 Studio Jazz Club Bus DSP',
    punchLabel: 'Jazz Warmth (Wood EQ + Gentle Glue)',
    reverbLabel: 'Pogłos klubu (Jazz Club Room)',
    zone4Alt: 'Sizzle',
  },
  fusion: {
    id: 'fusion',
    group: 'Akustyczne Studyjne',
    label: '⚡ Fusion (Black Pearl)',
    shortLabel: 'Fusion',
    style: 'fusion',
    theme: 'fusion',
    isRealStudio: true,
    reverbType: 'tight',
    defaultReverb: 0.20,
    manifestUrl: 'samples/kits/fusion.json',
    sampleCountLabel: 'AVL Black Pearl • WAV',
    busTitle: '⚡ Fusion Studio Bus DSP',
    punchLabel: 'Fusion Snap (Clarity EQ + Fast Comp)',
    reverbLabel: 'Pogłos studia (Tight Live Booth)',
    zone4Alt: 'Splash',
  },
  gospel: {
    id: 'gospel',
    group: 'Akustyczne Studyjne',
    label: '🙏 Gospel (Chops Hybrid)',
    shortLabel: 'Gospel',
    style: 'gospel',
    theme: 'gospel',
    isRealStudio: true,
    reverbType: 'plate',
    defaultReverb: 0.28,
    manifestUrl: 'samples/kits/gospel.json',
    sampleCountLabel: 'AVL Gospel Chops • WAV',
    busTitle: '🙏 Gospel Chops Bus DSP',
    punchLabel: 'Gospel Fatness (Sub Punch + Heavy Glue)',
    reverbLabel: 'Pogłos (Gospel Plate / Hall)',
    zone4Alt: 'Splash',
  },
  pop: {
    id: 'pop',
    group: 'Akustyczne Studyjne',
    label: '🎤 Pop (Pearl Masters)',
    shortLabel: 'Pop',
    style: 'pop',
    theme: 'pop',
    isRealStudio: true,
    reverbType: 'plate',
    defaultReverb: 0.26,
    manifestUrl: 'samples/kits/pop.json',
    sampleCountLabel: 'Pearl Masters + Linn Clap',
    busTitle: '🎤 Modern Pop Bus DSP',
    punchLabel: 'Pop Polish (Air Sheen + Tight Comp)',
    reverbLabel: 'Pogłos (Pop Studio Plate)',
    zone4Alt: 'Splash',
  },
  ambient: {
    id: 'ambient',
    group: 'Akustyczne Studyjne',
    label: '✨ Ambient (Room Hall)',
    shortLabel: 'Ambient',
    style: 'ambient',
    theme: 'ambient',
    isRealStudio: true,
    reverbType: 'cathedral',
    defaultReverb: 0.56,
    manifestUrl: 'samples/kits/ambient.json',
    sampleCountLabel: 'Virtuosity Room Mics • FLAC',
    busTitle: '✨ Ambient Cinematic Bus DSP',
    punchLabel: 'Ambient Depth (Warm Dark Wash)',
    reverbLabel: 'Pogłos (3.6s Ambient Cathedral)',
    zone4Alt: 'Sizzle',
  },
  funk: {
    id: 'funk',
    group: 'Akustyczne Studyjne',
    label: '🔥 Funk / Soul (70s Dry)',
    shortLabel: 'Funk',
    style: 'funk',
    theme: 'funk',
    isRealStudio: true,
    reverbType: 'dry',
    defaultReverb: 0.12,
    manifestUrl: 'samples/kits/funk.json',
    sampleCountLabel: '70s Dry Funk + Cowbell',
    busTitle: '🔥 70s Dry Funk Bus DSP',
    punchLabel: 'Funk Bite (Mid Snap + Dry Punch)',
    reverbLabel: 'Pogłos (Tight 70s Dead Room)',
    zone4Alt: 'Cowbell',
  },
  disco: {
    id: 'disco',
    group: 'Klasyczne Maszyny & Elektronika',
    label: '🕺 Disco (LinnDrum + Simmons)',
    shortLabel: 'Disco',
    style: 'disco',
    theme: 'disco',
    isRealStudio: true,
    reverbType: 'plate',
    defaultReverb: 0.28,
    manifestUrl: 'samples/kits/disco.json',
    sampleCountLabel: 'LinnDrum LM-2 + Simmons SDS-5',
    busTitle: '🕺 Disco 80s Bus DSP',
    punchLabel: 'Disco Pump (4/4 Punch + Bright Top)',
    reverbLabel: 'Pogłos (80s Vintage Plate)',
    zone4Alt: 'Cowbell',
  },
  acid: {
    id: 'acid',
    group: 'Klasyczne Maszyny & Elektronika',
    label: '🧪 Acid / Techno (TR-909)',
    shortLabel: 'Acid 909',
    style: 'acid',
    theme: 'acid',
    isRealStudio: true,
    reverbType: 'tight',
    defaultReverb: 0.16,
    manifestUrl: 'samples/kits/acid.json',
    sampleCountLabel: 'Roland TR-909 Hardware • WAV',
    busTitle: '🧪 Acid 909 Club Bus DSP',
    punchLabel: '909 Drive (Club Sub + Analog Crunch)',
    reverbLabel: 'Pogłos (Warehouse Club Room)',
    zone4Alt: '909 Clap',
  },
  hiphop: {
    id: 'hiphop',
    group: 'Klasyczne Maszyny & Elektronika',
    label: '🎧 Hip-Hop / Trap (TR-808)',
    shortLabel: 'Hip-Hop 808',
    style: 'hiphop',
    theme: 'hiphop',
    isRealStudio: true,
    reverbType: 'tight',
    defaultReverb: 0.16,
    manifestUrl: 'samples/kits/hiphop.json',
    sampleCountLabel: 'Roland TR-808 Hardware • WAV',
    busTitle: '🎧 Trap / 808 Bus DSP',
    punchLabel: '808 Sub Boost (Deep Boom + Crisp Hat)',
    reverbLabel: 'Pogłos (Tight Trap Room)',
    zone4Alt: '808 Clap',
  },
  lofi: {
    id: 'lofi',
    group: 'Klasyczne Maszyny & Elektronika',
    label: '☕ Lo-Fi / Boom-Bap (MPC60)',
    shortLabel: 'Lo-Fi',
    style: 'lofi',
    theme: 'lofi',
    isRealStudio: true,
    reverbType: 'lofi',
    defaultReverb: 0.24,
    manifestUrl: 'samples/kits/lofi.json',
    sampleCountLabel: 'Virtuosity Ribbon + Akai MPC60',
    busTitle: '☕ Lo-Fi Vintage Tape Bus DSP',
    punchLabel: 'Tape Warmth (Dusty Lowpass + Glue)',
    reverbLabel: 'Pogłos (Warm Lo-Fi Room)',
    zone4Alt: 'Sizzle/Clap',
  },
  metal: {
    id: 'metal',
    group: 'Klasyczne Maszyny & Elektronika',
    label: '⚙️ Synth Metal (Trigger)',
    shortLabel: 'Synth Metal',
    style: 'metal',
    theme: 'metal',
    isRealStudio: false,
    reverbType: 'metal',
    defaultReverb: 0.24,
    manifestUrl: 'samples/manifest.json',
    sampleCountLabel: '96 WAV • Synth Trigger',
    busTitle: '⚡ Synth Metal Drum Bus DSP',
    punchLabel: 'Metal Punch (EQ Scoop + Bus Comp)',
    reverbLabel: 'Pogłos studia (Metal Room)',
    zone4Alt: 'China',
  },
};

export class MetalDrumAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.busCompressor = null;
    this.subEq = null;
    this.scoopEq = null;
    this.biteEq = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.dryGain = null;
    this.masterAnalyser = null;

    // Multi-kit sample library: kitId -> Map(voiceId -> { layers, closeLayers, gainBoost, pitchRate, closeGain, label })
    this.activeKit = 'studio_jazz';
    this.kitBuffers = new Map();
    this.kitManifests = new Map();
    this.loadedKits = new Set();
    this.buffers = new Map();
    this.reverbBuffers = new Map();
    // Custom single-file overrides per zoneId: zoneId -> AudioBuffer
    this.customZoneBuffers = new Map();
    this.rrIndex = new Map();
    this.activeOpenHats = [];
    this.manifest = null;
    this.samplesLoaded = false;

    // Live mic transient worklet
    this.micStream = null;
    this.micSource = null;
    this.transientNode = null;
    this.onTransient = null;
    this.onMeter = null;
    this.onCalibrated = null;

    // Metronome
    this.metroRunning = false;
    this.metroBpm = 140;
    this.metroBeatsPerBar = 4;
    this.metroBeat = 0;
    this.metroNextTime = 0;
    this.metroTimer = null;
    this.onMetroBeat = null;

    // Audio Recorder (MediaStreamDestination)
    this.recordDest = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecordingAudio = false;

    // Settings
    this.reverbMix = 0.24;
    this.masterVolume = 0.9;
    this.metalDrive = 0.55;
    this.bleedGuard = 0.45;
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this._buildMasterBus();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  _buildMasterBus() {
    const ctx = this.ctx;
    this.subEq = ctx.createBiquadFilter();
    this.subEq.type = 'lowshelf';
    this.subEq.frequency.value = 80;
    this.subEq.gain.value = 3.2;

    this.scoopEq = ctx.createBiquadFilter();
    this.scoopEq.type = 'peaking';
    this.scoopEq.frequency.value = 380;
    this.scoopEq.Q.value = 1.1;
    this.scoopEq.gain.value = -3.0;

    this.biteEq = ctx.createBiquadFilter();
    this.biteEq.type = 'highshelf';
    this.biteEq.frequency.value = 3600;
    this.biteEq.gain.value = 2.8;

    this.busCompressor = ctx.createDynamicsCompressor();
    this.busCompressor.threshold.value = -14;
    this.busCompressor.knee.value = 10;
    this.busCompressor.ratio.value = 4.5;
    this.busCompressor.attack.value = 0.004;
    this.busCompressor.release.value = 0.095;

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 1 - this.reverbMix * 0.35;

    this.reverbNode = ctx.createConvolver();
    const initialKit = DRUM_KITS[this.activeKit] || DRUM_KITS.rock;
    this.reverbNode.buffer = this._getReverbIR(initialKit.reverbType || 'metal');
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = this.reverbMix;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;

    this.recordDest = ctx.createMediaStreamDestination();

    // Signal chain: Voices -> subEq -> scoopEq -> biteEq -> busCompressor -> (dry + reverb) -> masterGain -> destination + recorder
    this.subEq.connect(this.scoopEq);
    this.scoopEq.connect(this.biteEq);
    this.biteEq.connect(this.busCompressor);

    this.busCompressor.connect(this.dryGain);
    this.dryGain.connect(this.masterGain);

    this.busCompressor.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(this.masterGain);

    this.masterGain.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);
    this.masterGain.connect(this.recordDest);

    this._applyKitBusProfile();
  }

  _getReverbIR(type = 'metal') {
    if (this.reverbBuffers.has(type)) return this.reverbBuffers.get(type);
    const presets = {
      dry:       { dur: 0.36, decay: 4.2, lp: 0.65, warm: true },
      tight:     { dur: 0.72, decay: 3.4, lp: 0.56, warm: false },
      metal:     { dur: 1.05, decay: 2.9, lp: 0.55, warm: false },
      jazz:      { dur: 1.38, decay: 2.35, lp: 0.74, warm: true },
      lofi:      { dur: 1.15, decay: 2.7, lp: 0.84, warm: true },
      plate:     { dur: 1.65, decay: 2.2, lp: 0.42, warm: false },
      arena:     { dur: 2.05, decay: 2.1, lp: 0.62, warm: true },
      cathedral: { dur: 3.60, decay: 1.65, lp: 0.78, warm: true },
    };
    const p = presets[type] || presets.metal;
    const ir = this._createStudioRoomIR(this.ctx, p.dur, p.decay, p.warm, p.lp);
    this.reverbBuffers.set(type, ir);
    return ir;
  }

  _createStudioRoomIR(ctx, durationSec = 1.05, decay = 2.9, warmWood = false, lpOverride = null) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    const lpCoeff = lpOverride !== null ? lpOverride : warmWood ? 0.74 : 0.55;
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const noise = Math.random() * 2 - 1;
        lp = lp * lpCoeff + noise * (1 - lpCoeff);
        let early = 0;
        if (warmWood) {
          if (i === 520 || i === 1120 || i === 1890 || i === 2650) early = ch === 0 ? 0.42 : -0.38;
        } else {
          if (i === 420 || i === 890 || i === 1520) early = ch === 0 ? 0.55 : -0.48;
        }
        data[i] = (lp * env * 0.65 + early) * (i < 60 ? i / 60 : 1);
      }
    }
    return ir;
  }

  getActiveVoiceLabels() {
    const m = this.kitManifests.get(this.activeKit);
    if (!m || !m.voices) return null;
    const out = {};
    for (const [id, data] of Object.entries(m.voices)) {
      if (data?.label) out[id] = data.label;
    }
    return out;
  }

  async loadSamples(onProgress, kitId = this.activeKit) {
    await this.ensureContext();
    const kit = DRUM_KITS[kitId] || DRUM_KITS.rock;

    if (this.loadedKits.has(kit.id)) {
      if (kit.id === this.activeKit) {
        this.buffers = this.kitBuffers.get(kit.id);
        this.manifest = this.kitManifests.get(kit.id) || this.manifest;
        this.samplesLoaded = true;
      }
      return true;
    }

    const resp = await fetch(kit.manifestUrl);
    if (!resp.ok) throw new Error(`Nie udalo sie zaladowac ${kit.manifestUrl}`);
    const manifest = await resp.json();
    this.kitManifests.set(kit.id, manifest);
    if (kit.id === this.activeKit) this.manifest = manifest;

    const kitMap = new Map();
    const tasks = [];
    for (const [voiceId, voiceData] of Object.entries(manifest.voices)) {
      const voiceEntry = {
        label: voiceData.label || voiceId,
        layers: {},
        closeLayers: voiceData.closeLayers ? {} : null,
        gainBoost: typeof voiceData.gainBoost === 'number' ? voiceData.gainBoost : 1.0,
        pitchRate: typeof voiceData.pitchRate === 'number' ? voiceData.pitchRate : 1.0,
        closeGain: typeof voiceData.closeGain === 'number' ? voiceData.closeGain : 0,
      };
      kitMap.set(voiceId, voiceEntry);

      for (const [layerId, urls] of Object.entries(voiceData.layers)) {
        voiceEntry.layers[layerId] = new Array(urls.length);
        urls.forEach((url, idx) => {
          tasks.push({ voiceId, target: 'layers', layerId, idx, url });
        });
      }

      if (voiceData.closeLayers) {
        for (const [layerId, urls] of Object.entries(voiceData.closeLayers)) {
          voiceEntry.closeLayers[layerId] = new Array(urls.length);
          urls.forEach((url, idx) => {
            tasks.push({ voiceId, target: 'closeLayers', layerId, idx, url });
          });
        }
      }
    }

    // Deduplicate identical URLs within the same kit so shared samples decode only once!
    const urlBufferCache = new Map();
    let done = 0;
    const concurrency = 8;
    const queue = [...tasks];

    const worker = async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        let buf = urlBufferCache.get(item.url);
        if (!buf) {
          const r = await fetch(item.url);
          if (!r.ok) throw new Error(`HTTP ${r.status} przy ladowaniu ${item.url}`);
          const arr = await r.arrayBuffer();
          buf = await this.ctx.decodeAudioData(arr);
          urlBufferCache.set(item.url, buf);
        }
        kitMap.get(item.voiceId)[item.target][item.layerId][item.idx] = buf;
        done++;
        if (onProgress) onProgress(done / tasks.length, done, tasks.length);
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    this.kitBuffers.set(kit.id, kitMap);
    this.loadedKits.add(kit.id);
    if (kit.id === this.activeKit) {
      this.buffers = kitMap;
      this.samplesLoaded = true;
    }
    return true;
  }

  async setKit(kitId, onProgress) {
    const kit = DRUM_KITS[kitId];
    if (!kit) return false;
    await this.ensureContext();
    this.activeKit = kit.id;
    this._applyKitBusProfile();
    if (!this.loadedKits.has(kit.id)) {
      this.samplesLoaded = false;
      await this.loadSamples(onProgress, kit.id);
    } else {
      this.buffers = this.kitBuffers.get(kit.id);
      this.samplesLoaded = true;
    }
    return true;
  }

  async loadCustomZoneSample(zoneId, file) {
    await this.ensureContext();
    const arr = await file.arrayBuffer();
    const buf = await this.ctx.decodeAudioData(arr);
    this.customZoneBuffers.set(zoneId, { buffer: buf, name: file.name });
    return file.name;
  }

  clearCustomZoneSample(zoneId) {
    this.customZoneBuffers.delete(zoneId);
  }

  selectVelocityLayer(velocity) {
    if (velocity < 0.34) return 'v1';
    if (velocity < 0.62) return 'v2';
    if (velocity < 0.85) return 'v3';
    return 'v4';
  }

  /**
   * Triggers a velocity-sensitive metal drum sample.
   * Returns metadata about the triggered layer and sample for HUD telemetry.
   */
  triggerHit(voiceId, velocity, options = {}) {
    if (!this.ctx || !this.samplesLoaded) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const v = Math.max(0.06, Math.min(1.0, velocity));
    const layer = this.selectVelocityLayer(v);
    const zoneId = options.zoneId || voiceId;
    const now = this.ctx.currentTime;

    // Choke open hi-hat when closed hat or pedal chick is struck
    if (voiceId === 'hihat_closed' || voiceId === 'hihat_chick') {
      this._chokeOpenHats(now);
    }

    let buffer = null;
    let closeBuffer = null;
    let voiceMeta = null;
    let isCustom = false;
    let rrPicked = 0;

    if (this.customZoneBuffers.has(zoneId)) {
      buffer = this.customZoneBuffers.get(zoneId).buffer;
      isCustom = true;
    } else {
      voiceMeta = this.buffers.get(voiceId);
      if (!voiceMeta || !voiceMeta.layers || !voiceMeta.layers[layer]) return null;
      const arr = voiceMeta.layers[layer];
      const rrKey = `${this.activeKit}_${voiceId}_${layer}`;
      rrPicked = (this.rrIndex.get(rrKey) || 0) % arr.length;
      this.rrIndex.set(rrKey, rrPicked + 1);
      buffer = arr[rrPicked];
      if (voiceMeta.closeLayers && voiceMeta.closeLayers[layer]) {
        const closeArr = voiceMeta.closeLayers[layer];
        closeBuffer = closeArr[rrPicked % closeArr.length] || null;
      }
    }

    if (!buffer) return null;

    const kit = DRUM_KITS[this.activeKit] || DRUM_KITS.rock;
    const basePitch = voiceMeta ? voiceMeta.pitchRate : 1.0;
    const gainBoost = voiceMeta ? voiceMeta.gainBoost : 1.0;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    // Tiny organic pitch drift (kept subtle on real studio recordings)
    const drift = kit.isRealStudio ? 0.006 : 0.012;
    const velPitch = kit.isRealStudio ? 0.004 : 0.014;
    const microPitch = basePitch * (1 + (Math.random() - 0.5) * drift + (v - 0.5) * velPitch);
    src.playbackRate.setValueAtTime(microPitch, now);

    // Velocity-sensitive tone brightness filter
    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    if (kit.style === 'lofi') {
      // Warm dusty vintage vinyl/tape high-frequency rolloff
      toneFilter.frequency.setValueAtTime(3400 + v * 3600, now);
    } else if (kit.style === 'ambient') {
      toneFilter.frequency.setValueAtTime(5200 + v * 8500, now);
    } else if (kit.isRealStudio) {
      toneFilter.frequency.setValueAtTime(8500 + v * 11500, now);
    } else {
      toneFilter.frequency.setValueAtTime(4200 + v * 14500, now);
    }

    // Dynamic amplitude shaping
    const gainNode = this.ctx.createGain();
    const zoneGain = typeof options.gain === 'number' ? options.gain : 1.0;
    const velCurve = kit.style === 'jazz' ? 1.15 : kit.isRealStudio ? 1.05 : 1.18;
    // Real studio recordings have softer low-velocity recordings already baked into WAV/FLAC; keep floor musical
    const dynScale = kit.isRealStudio ? 0.34 + 0.66 * Math.pow(v, velCurve) : Math.pow(v, velCurve);
    const amp = dynScale * zoneGain * gainBoost;
    gainNode.gain.setValueAtTime(amp, now);

    src.connect(toneFilter);
    toneFilter.connect(gainNode);
    gainNode.connect(this.subEq);
    src.start(now);

    // Optional studio close-mic layer (e.g., Virtuosity Kick Mic / Snare Mic blended with Overhead stereo!)
    if (closeBuffer && voiceMeta && voiceMeta.closeGain > 0) {
      const closeSrc = this.ctx.createBufferSource();
      closeSrc.buffer = closeBuffer;
      closeSrc.playbackRate.setValueAtTime(microPitch, now);
      const closeGainNode = this.ctx.createGain();
      closeGainNode.gain.setValueAtTime(amp * voiceMeta.closeGain, now);
      closeSrc.connect(closeGainNode);
      closeGainNode.connect(this.subEq);
      closeSrc.start(now);
    }

    if (voiceId === 'hihat_open') {
      const entry = { src, gainNode };
      this.activeOpenHats.push(entry);
      src.onended = () => {
        this.activeOpenHats = this.activeOpenHats.filter((e) => e !== entry);
      };
    }

    // Inform mic transient worklet to duck speaker bleed proportionally
    if (this.transientNode && this.bleedGuard > 0) {
      this.transientNode.port.postMessage({
        type: 'duck',
        amount: Math.min(1.0, amp * this.masterVolume),
      });
    }

    return {
      voiceId,
      layer: isCustom ? 'CUSTOM' : layer.toUpperCase(),
      rr: rrPicked + 1,
      velocity: v,
      midiVel: Math.max(1, Math.min(127, Math.round(v * 127))),
    };
  }

  _chokeOpenHats(now) {
    for (const entry of this.activeOpenHats) {
      try {
        entry.gainNode.gain.cancelScheduledValues(now);
        entry.gainNode.gain.setValueAtTime(entry.gainNode.gain.value, now);
        entry.gainNode.gain.exponentialRampToValueAtTime(0.0005, now + 0.022);
        entry.src.stop(now + 0.026);
      } catch {
        // already stopped
      }
    }
    this.activeOpenHats = [];
  }

  async startMicDetector(deviceId = '') {
    await this.ensureContext();
    this.stopMicDetector();

    const audioConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
      latency: 0.005,
    };
    if (deviceId) {
      audioConstraints.deviceId = { exact: deviceId };
    }

    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
    await this.ctx.audioWorklet.addModule('worklets/transient-processor.js');

    this.micSource = this.ctx.createMediaStreamSource(this.micStream);
    this.transientNode = new AudioWorkletNode(this.ctx, 'transient-detector-processor');

    // Connect to a silent sink so Web Audio keeps pumping the AudioWorklet
    const silentGain = this.ctx.createGain();
    silentGain.gain.value = 0;
    this.micSource.connect(this.transientNode);
    this.transientNode.connect(silentGain);
    silentGain.connect(this.ctx.destination);

    this.transientNode.port.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'transient' && this.onTransient) {
        this.onTransient(msg);
      } else if (msg.type === 'meter' && this.onMeter) {
        this.onMeter(msg);
      } else if (msg.type === 'calibrated' && this.onCalibrated) {
        this.onCalibrated(msg);
      }
    };

    return this.micStream;
  }

  stopMicDetector() {
    if (this.transientNode) {
      this.transientNode.disconnect();
      this.transientNode = null;
    }
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  updateTransientConfig(cfg) {
    if (typeof cfg.bleedGuard === 'number') this.bleedGuard = cfg.bleedGuard;
    if (this.transientNode) {
      this.transientNode.port.postMessage({ type: 'config', ...cfg });
    }
  }

  calibrateNoiseFloor(durationMs = 1600) {
    if (this.transientNode) {
      this.transientNode.port.postMessage({ type: 'calibrate', durationMs });
      return true;
    }
    return false;
  }

  setMasterVolume(val) {
    this.masterVolume = val;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
  }

  setReverbMix(val) {
    this.reverbMix = val;
    if (this.reverbGain && this.dryGain) {
      this.reverbGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
      this.dryGain.gain.setTargetAtTime(1 - val * 0.35, this.ctx.currentTime, 0.02);
    }
  }

  setMetalPunch(val) {
    this.metalDrive = val;
    this._applyKitBusProfile();
  }

  _applyKitBusProfile() {
    if (!this.subEq || !this.ctx) return;
    const now = this.ctx.currentTime;
    const val = this.metalDrive;
    const kit = DRUM_KITS[this.activeKit] || DRUM_KITS.rock;

    // Genre-tailored EQ + Bus Compressor table
    const profiles = {
      jazz:      { subF: 100, subG: 0.4 + val * 1.8, midF: 260, midQ: 0.9, midG: 0.5 + val * 1.6, hiF: 5500, hiG: -0.8 + val * 1.2, thr: -16 - val * 5, rat: 1.4 + val * 1.1, atk: 0.016, rel: 0.15 },
      rock:      { subF: 90,  subG: 1.2 + val * 3.0, midF: 320, midQ: 1.0, midG: -0.4 - val * 1.8, hiF: 4400, hiG: 0.8 + val * 2.4, thr: -13 - val * 8, rat: 2.2 + val * 2.8, atk: 0.010, rel: 0.12 },
      fusion:    { subF: 85,  subG: 0.8 + val * 2.4, midF: 420, midQ: 1.2, midG: -0.5 - val * 2.0, hiF: 5200, hiG: 1.2 + val * 2.8, thr: -12 - val * 8, rat: 2.4 + val * 2.6, atk: 0.006, rel: 0.085 },
      gospel:    { subF: 75,  subG: 1.8 + val * 4.0, midF: 360, midQ: 1.1, midG: -0.8 - val * 2.4, hiF: 4800, hiG: 1.4 + val * 3.2, thr: -16 - val * 10, rat: 3.0 + val * 3.8, atk: 0.012, rel: 0.095 },
      pop:       { subF: 85,  subG: 1.0 + val * 2.8, midF: 350, midQ: 1.1, midG: -0.6 - val * 2.0, hiF: 6200, hiG: 1.4 + val * 3.0, thr: -13 - val * 8, rat: 2.4 + val * 2.6, atk: 0.008, rel: 0.10 },
      ambient:   { subF: 95,  subG: 0.8 + val * 2.2, midF: 240, midQ: 0.8, midG: 0.6 + val * 1.5, hiF: 4200, hiG: -1.8 + val * 1.0, thr: -18 - val * 4, rat: 1.4 + val * 0.9, atk: 0.020, rel: 0.18 },
      funk:      { subF: 105, subG: 0.8 + val * 2.2, midF: 680, midQ: 1.1, midG: 0.8 + val * 2.2, hiF: 4600, hiG: 0.8 + val * 2.0, thr: -12 - val * 9, rat: 2.6 + val * 3.0, atk: 0.007, rel: 0.075 },
      disco:     { subF: 95,  subG: 1.4 + val * 3.2, midF: 400, midQ: 1.0, midG: -0.4 - val * 1.6, hiF: 6500, hiG: 1.5 + val * 3.0, thr: -13 - val * 8, rat: 2.5 + val * 2.8, atk: 0.008, rel: 0.09 },
      acid:      { subF: 72,  subG: 2.0 + val * 4.2, midF: 900, midQ: 1.0, midG: 0.6 + val * 2.4, hiF: 5200, hiG: 1.2 + val * 2.8, thr: -15 - val * 11, rat: 3.2 + val * 4.0, atk: 0.005, rel: 0.08 },
      hiphop:    { subF: 58,  subG: 2.4 + val * 4.6, midF: 320, midQ: 1.1, midG: -0.6 - val * 2.0, hiF: 7000, hiG: 1.2 + val * 2.8, thr: -14 - val * 10, rat: 2.8 + val * 3.5, atk: 0.008, rel: 0.11 },
      lofi:      { subF: 110, subG: 1.4 + val * 2.6, midF: 300, midQ: 0.9, midG: 1.2 + val * 2.0, hiF: 3200, hiG: -3.2 - val * 2.2, thr: -16 - val * 8, rat: 2.5 + val * 2.5, atk: 0.015, rel: 0.16 },
      metal:     kit.isRealStudio
        ? { subF: 85, subG: 1.0 + val * 3.2, midF: 360, midQ: 1.1, midG: -0.6 - val * 2.8, hiF: 4200, hiG: 0.8 + val * 2.6, thr: -12 - val * 9, rat: 2.0 + val * 3.2, atk: 0.008, rel: 0.11 }
        : { subF: 80, subG: 1.5 + val * 4.5, midF: 380, midQ: 1.1, midG: -1.0 - val * 4.5, hiF: 3600, hiG: 1.0 + val * 4.2, thr: -8 - val * 12, rat: 2.5 + val * 4.5, atk: 0.004, rel: 0.095 },
    };

    const p = profiles[kit.style] || profiles.rock;
    this.subEq.frequency.setTargetAtTime(p.subF, now, 0.03);
    this.subEq.gain.setTargetAtTime(p.subG, now, 0.03);

    this.scoopEq.frequency.setTargetAtTime(p.midF, now, 0.03);
    this.scoopEq.Q.setTargetAtTime(p.midQ, now, 0.03);
    this.scoopEq.gain.setTargetAtTime(p.midG, now, 0.03);

    this.biteEq.frequency.setTargetAtTime(p.hiF, now, 0.03);
    this.biteEq.gain.setTargetAtTime(p.hiG, now, 0.03);

    this.busCompressor.threshold.setTargetAtTime(p.thr, now, 0.03);
    this.busCompressor.ratio.setTargetAtTime(p.rat, now, 0.03);
    this.busCompressor.attack.setTargetAtTime(p.atk, now, 0.03);
    this.busCompressor.release.setTargetAtTime(p.rel, now, 0.03);

    const ir = this._getReverbIR(kit.reverbType || 'metal');
    if (this.reverbNode && ir && this.reverbNode.buffer !== ir) {
      this.reverbNode.buffer = ir;
    }
  }

  // --- Metal Metronome ---
  async toggleMetronome(bpm = this.metroBpm, beatsPerBar = this.metroBeatsPerBar) {
    await this.ensureContext();
    this.metroBpm = bpm;
    this.metroBeatsPerBar = beatsPerBar;
    if (this.metroRunning) {
      this.stopMetronome();
      return false;
    }
    this.metroRunning = true;
    this.metroBeat = 0;
    this.metroNextTime = this.ctx.currentTime + 0.04;
    this.metroTimer = setInterval(() => this._scheduleMetronome(), 25);
    return true;
  }

  setMetronomeBpm(bpm) {
    this.metroBpm = Math.max(50, Math.min(260, bpm));
  }

  stopMetronome() {
    this.metroRunning = false;
    if (this.metroTimer) {
      clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
  }

  _scheduleMetronome() {
    if (!this.metroRunning || !this.ctx) return;
    while (this.metroNextTime < this.ctx.currentTime + 0.1) {
      const beatIdx = this.metroBeat % this.metroBeatsPerBar;
      const isAccent = beatIdx === 0;
      const t = this.metroNextTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isAccent ? 1560 : 980, t);
      g.gain.setValueAtTime(isAccent ? 0.28 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.05);

      if (this.onMetroBeat) {
        const delayMs = Math.max(0, (t - this.ctx.currentTime) * 1000);
        setTimeout(() => this.onMetroBeat && this.onMetroBeat(beatIdx, isAccent), delayMs);
      }

      this.metroBeat++;
      this.metroNextTime += 60 / this.metroBpm;
    }
  }

  // --- Audio Stream Recording ---
  startAudioRecording() {
    if (!this.recordDest || typeof MediaRecorder === 'undefined') return false;
    this.recordedChunks = [];
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';
    this.mediaRecorder = new MediaRecorder(this.recordDest.stream, { mimeType: mime });
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.start(100);
    this.isRecordingAudio = true;
    return true;
  }

  stopAudioRecording() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || !this.isRecordingAudio) {
        resolve(null);
        return;
      }
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: this.mediaRecorder.mimeType || 'audio/webm' });
        this.isRecordingAudio = false;
        resolve(blob);
      };
      this.mediaRecorder.stop();
    });
  }
}
