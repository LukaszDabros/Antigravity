/**
 * Multi-Modal Sensor Fusion Engine (Computer Vision + Audio Transient Detection)
 *
 * Bridges low-latency acoustic transients (~2.6 ms AudioWorklet) with 30-60 FPS
 * visual strike trajectories & downward velocity across 9+ customizable couch/pillow/pedal zones.
 */
export class SensorFusionEngine {
  constructor() {
    // Rolling ring buffer of recent CV snapshots (last 180 ms)
    this.cvHistory = [];
    this.maxHistoryMs = 180;

    // Per-zone retrigger cooldown timestamps
    this.lastZoneHitMs = new Map();
    this.lastGlobalAudioMs = 0;

    // Left pedal hi-hat open/close state
    this.leftPedalMode = 'double_bass'; // 'double_bass' | 'hihat_pedal'
    this.hihatOpen = false;
    this.lastPedalPressMs = 0;

    // Fusion parameters
    this.mode = 'fusion';          // 'fusion' | 'hybrid' | 'cv_only'
    this.audioWeight = 0.55;       // 0..1 (1 - audioWeight = visual velocity weight)
    this.retriggerMs = 58;         // per-zone bounce suppression
    this.cvTriggerThreshold = 0.34;// threshold for cv_only / hybrid / pedal fallback
    this.pedalCvAssist = true;     // allow quiet sock/rug pedal stomps to trigger via CV
    this.minCvGateForAudio = 0.06; // minimum visual motion in zone to accept audio routing

    // Callback when a fused drum hit is confirmed
    this.onHit = null;
    this.onRejectedTransient = null;
  }

  setConfig(cfg) {
    if (cfg.mode) this.mode = cfg.mode;
    if (typeof cfg.audioWeight === 'number') this.audioWeight = cfg.audioWeight;
    if (typeof cfg.retriggerMs === 'number') this.retriggerMs = cfg.retriggerMs;
    if (typeof cfg.cvTriggerThreshold === 'number') this.cvTriggerThreshold = cfg.cvTriggerThreshold;
    if (typeof cfg.pedalCvAssist === 'boolean') this.pedalCvAssist = cfg.pedalCvAssist;
    if (typeof cfg.leftPedalMode === 'string') this.leftPedalMode = cfg.leftPedalMode;
    if (typeof cfg.hihatOpen === 'boolean') this.hihatOpen = cfg.hihatOpen;
  }

  /**
   * Pushes a fresh CV frame into the rolling buffer and evaluates CV-driven triggers
   * (for CV-Only mode, Hybrid mode, or quiet Pedal CV-Assist).
   */
  ingestCvFrame(cvFrame, zones) {
    const nowMs = cvFrame.timeMs;
    this.cvHistory.push(cvFrame);
    const cutoff = nowMs - this.maxHistoryMs;
    while (this.cvHistory.length > 0 && this.cvHistory[0].timeMs < cutoff) {
      this.cvHistory.shift();
    }

    // Check CV-initiated triggers when applicable
    for (const zone of zones) {
      const m = cvFrame.zones.get(zone.id);
      if (!m) continue;

      const isPedal = zone.type === 'pedal';
      const allowCvHere =
        this.mode === 'cv_only' ||
        (this.mode === 'hybrid' && m.strikeScore > this.cvTriggerThreshold * 1.28) ||
        (this.mode === 'fusion' && this.pedalCvAssist && isPedal);

      if (!allowCvHere) continue;

      // Avoid duplicating a hit that audio just fired
      const sinceLastZone = nowMs - (this.lastZoneHitMs.get(zone.id) || 0);
      if (sinceLastZone < this.retriggerMs * (isPedal ? 1.35 : 1.15)) continue;

      // In fusion pedal assist, wait briefly if audio just fired globally
      if (this.mode === 'fusion' && isPedal && nowMs - this.lastGlobalAudioMs < 45) continue;

      const thresh = isPedal ? this.cvTriggerThreshold * 0.88 : this.cvTriggerThreshold;
      if (m.bounceImpact && m.strikeScore >= thresh) {
        const visualVel = Math.max(0.14, Math.min(1.0, (m.visualVelocity - thresh * 0.35) / (1 - thresh * 0.35)));
        this._emitHit({
          zone,
          nowMs,
          source: this.mode === 'cv_only' ? 'CV' : isPedal ? 'CV-PEDAŁ' : 'HYBRID-CV',
          audioForce: 0,
          visualVelocity: visualVel,
          fusedVelocity: visualVel,
          cvMetric: m,
        });
      }
    }
  }

  /**
   * Called immediately when the AudioWorklet detects an acoustic transient (pillow thump,
   * stick slap, armrest knock, or foot stomp). Searches the CV ring buffer (0..110 ms lookback)
   * to identify which of the 9+ zones was struck and fuses audio impact force + visual speed.
   */
  ingestAudioTransient(transient, zones, nowMs = performance.now()) {
    if (this.mode === 'cv_only') return null;

    this.lastGlobalAudioMs = nowMs;
    const lookbackStart = nowMs - 115;

    let bestZone = null;
    let bestScore = 0;
    let bestVisualVel = 0;
    let bestMetric = null;

    for (const zone of zones) {
      let peakScore = 0;
      let peakVisualVel = 0;
      let peakMetric = null;

      for (let i = this.cvHistory.length - 1; i >= 0; i--) {
        const snap = this.cvHistory[i];
        if (snap.timeMs < lookbackStart) break;
        const m = snap.zones.get(zone.id);
        if (!m) continue;

        // Slight recency weighting (recent frames closest to acoustic impact score highest)
        const ageMs = Math.max(0, nowMs - snap.timeMs);
        const recency = 1 - (ageMs / 135) * 0.32;
        const weightedScore = m.strikeScore * recency;

        if (weightedScore > peakScore) {
          peakScore = weightedScore;
          peakVisualVel = m.visualVelocity;
          peakMetric = m;
        }
      }

      if (peakScore < this.minCvGateForAudio) continue;

      // Subtle acoustic-spectral hint (muffled low thump favors pedals/floor tom; sharp crack favors snare/cymbals)
      let spectralHint = 1.0;
      if (transient.lowRatio > 0.62 && (zone.type === 'pedal' || zone.voice === 'tom_floor')) {
        spectralHint = 1.14;
      } else if (transient.sharpness > 0.9 && zone.type === 'stick') {
        spectralHint = 1.08;
      }

      // Penalize a zone still inside its bounce cooldown window
      const sinceHit = nowMs - (this.lastZoneHitMs.get(zone.id) || 0);
      if (sinceHit < this.retriggerMs) continue;

      const finalZoneScore = peakScore * spectralHint;
      if (finalZoneScore > bestScore) {
        bestScore = finalZoneScore;
        bestZone = zone;
        bestVisualVel = peakVisualVel;
        bestMetric = peakMetric;
      }
    }

    if (!bestZone) {
      if (this.onRejectedTransient) {
        this.onRejectedTransient({ reason: 'Brak ruchu CV w żadnej strefie', transient });
      }
      return null;
    }

    // Fuse audio impact force + visual downward velocity into expressive hit velocity
    const wA = this.audioWeight;
    const wV = 1 - wA;
    const rawFused = transient.force * wA + Math.max(0.12, bestVisualVel) * wV;
    // Slight S-curve boost for responsive metal dynamics
    const fusedVelocity = Math.max(0.08, Math.min(1.0, Math.pow(rawFused, 0.92) * 1.06));

    return this._emitHit({
      zone: bestZone,
      nowMs,
      source: 'FUZJA CV+AUDIO',
      audioForce: transient.force,
      visualVelocity: bestVisualVel,
      fusedVelocity,
      cvMetric: bestMetric,
      transient,
    });
  }

  /**
   * Direct manual / keyboard / virtual-couch click hit routed through the same voice & pedal logic.
   */
  triggerDirectHit(zone, velocity, meta = {}) {
    const nowMs = performance.now();
    return this._emitHit({
      zone,
      nowMs,
      source: meta.source || 'SYMULACJA',
      audioForce: meta.audioForce ?? velocity,
      visualVelocity: meta.visualVelocity ?? velocity,
      fusedVelocity: velocity,
      cvMetric: meta.cvMetric || null,
      voiceOverride: meta.voiceOverride || null,
    });
  }

  _resolveVoice(zone) {
    // Handle Left Pedal dual-mode (Double Bass Kick L vs Hi-Hat Foot Pedal)
    if (zone.id === 'kick_l') {
      if (this.leftPedalMode === 'hihat_pedal') {
        this.hihatOpen = !this.hihatOpen;
        this.lastPedalPressMs = performance.now();
        return 'hihat_chick';
      }
      return 'kick_l';
    }

    // If Hi-Hat zone is struck while Hi-Hat Pedal is set to open, play hihat_open!
    if (zone.id === 'hihat' && zone.voice === 'hihat_closed') {
      if (this.leftPedalMode === 'hihat_pedal' && this.hihatOpen) {
        return 'hihat_open';
      }
    }

    return zone.voice;
  }

  _emitHit({ zone, nowMs, source, audioForce, visualVelocity, fusedVelocity, cvMetric, transient, voiceOverride }) {
    this.lastZoneHitMs.set(zone.id, nowMs);
    const resolvedVoice = voiceOverride || this._resolveVoice(zone);

    const payload = {
      zone,
      voice: resolvedVoice,
      timestamp: nowMs,
      source,
      audioForce,
      visualVelocity,
      velocity: fusedVelocity,
      cvMetric,
      transient,
      hihatOpen: this.hihatOpen,
    };

    if (this.onHit) this.onHit(payload);
    return payload;
  }
}
