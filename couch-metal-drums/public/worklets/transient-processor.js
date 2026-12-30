/**
 * Real-time AudioWorkletProcessor for low-latency acoustic transient detection
 * Optimized for couch cushions, pillows, cardboard boxes, armrests, and floor stomps.
 * Runs on the audio rendering thread in 128-sample blocks (~2.67 ms @ 48 kHz).
 */
class TransientDetectorProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sensitivity = 0.55;      // 0..1 user slider
    this.threshold = 0.032;       // base detection threshold
    this.noiseFloor = 0.008;      // calibrated ambient RMS floor
    this.cooldownMs = 42;         // minimum ms between audio transients (allows 16th notes @ 240 BPM)
    this.bleedGuard = 0.45;       // 0..1 speaker self-ducking strength
    this.duckLevel = 0;           // decays exponentially when drum sample plays
    this.lastTriggerMs = -1000;

    // Envelopes & filter states
    this.prevSample = 0;
    this.lpState = 0;
    this.sta = 0;
    this.lta = 0.008;
    this.prevMetric = 0;
    this.peakHold = 0;

    // Calibration state
    this.calibrating = false;
    this.calSamples = [];
    this.calTargetBlocks = 0;

    // Metering throttle (~30 Hz)
    this.blocksSinceMeter = 0;
    this.waveRing = new Float32Array(64);
    this.waveIdx = 0;

    this.port.onmessage = (e) => {
      const msg = e.data || {};
      if (msg.type === 'config') {
        if (typeof msg.sensitivity === 'number') this.sensitivity = msg.sensitivity;
        if (typeof msg.threshold === 'number') this.threshold = msg.threshold;
        if (typeof msg.cooldownMs === 'number') this.cooldownMs = msg.cooldownMs;
        if (typeof msg.bleedGuard === 'number') this.bleedGuard = msg.bleedGuard;
      } else if (msg.type === 'duck') {
        const boost = Math.min(1.0, Math.max(0, msg.amount || 0.5));
        this.duckLevel = Math.max(this.duckLevel, boost);
      } else if (msg.type === 'calibrate') {
        this.calibrating = true;
        this.calSamples = [];
        this.calTargetBlocks = Math.round(((msg.durationMs || 1500) / 1000) * (sampleRate / 128));
      }
    };
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const ch = input[0];
    const len = ch.length;
    const nowMs = currentTime * 1000;

    let sumSq = 0;
    let sumHfc = 0;
    let sumLow = 0;
    let peak = 0;

    // Single-pole LPF ~220 Hz to distinguish pillow/stomp thump from sharp stick click
    const lpAlpha = (2 * Math.PI * 220) / (sampleRate + 2 * Math.PI * 220);

    for (let i = 0; i < len; i++) {
      const x = ch[i];
      const ax = Math.abs(x);
      if (ax > peak) peak = ax;
      sumSq += x * x;

      const diff = x - this.prevSample;
      this.prevSample = x;
      sumHfc += diff * diff;

      this.lpState += lpAlpha * (x - this.lpState);
      sumLow += this.lpState * this.lpState;
    }

    const rms = Math.sqrt(sumSq / len);
    const hfc = Math.sqrt(sumHfc / len);
    const lowRms = Math.sqrt(sumLow / len);

    // Combined impact metric: sensitive to both muffled pillow thumps (RMS) and crisp taps (HFC)
    const metric = rms * 0.68 + hfc * 0.72 + peak * 0.18;

    // Calibration mode: sample room noise floor
    if (this.calibrating) {
      this.calSamples.push(metric);
      if (this.calSamples.length >= this.calTargetBlocks) {
        this.calibrating = false;
        this.calSamples.sort((a, b) => a - b);
        const p90 = this.calSamples[Math.floor(this.calSamples.length * 0.9)] || 0.01;
        this.noiseFloor = Math.max(0.004, Math.min(0.18, p90 * 1.45));
        this.lta = this.noiseFloor;
        this.port.postMessage({
          type: 'calibrated',
          noiseFloor: this.noiseFloor,
        });
      }
      return true;
    }

    // Update short-term & long-term adaptive envelopes
    this.sta = this.sta * 0.45 + metric * 0.55;
    const ltaAlpha = metric > this.lta ? 0.008 : 0.035;
    this.lta = Math.max(this.noiseFloor, this.lta * (1 - ltaAlpha) + metric * ltaAlpha);

    // Decay speaker-bleed self-ducking envelope (~55 ms time constant)
    this.duckLevel *= 0.935;
    if (this.duckLevel < 0.001) this.duckLevel = 0;

    // Positive novelty flux (sharp attack rising edge)
    const flux = Math.max(0, metric - this.prevMetric);
    this.prevMetric = metric;

    // Dynamic threshold combines user threshold, calibrated noise floor, and speaker bleed guard
    const sensScale = 1.65 - this.sensitivity * 1.25; // higher sensitivity = lower threshold
    const baseThresh = Math.max(this.threshold * sensScale, this.noiseFloor * (1.8 + (1 - this.sensitivity) * 1.6));
    const duckBoost = this.duckLevel * this.bleedGuard * 0.32;
    const effectiveThreshold = baseThresh + duckBoost;

    const staLtaRatio = this.sta / Math.max(this.lta, 0.004);
    const minRatio = 1.65 + (1 - this.sensitivity) * 1.5;

    const elapsed = nowMs - this.lastTriggerMs;
    const isSharpOnset =
      metric > effectiveThreshold &&
      (flux > effectiveThreshold * 0.28 || staLtaRatio > minRatio) &&
      elapsed >= this.cooldownMs;

    if (isSharpOnset) {
      this.lastTriggerMs = nowMs;

      // Estimate normalized impact force (0.08 .. 1.0) using logarithmic compression
      const above = Math.max(0.0001, (metric - effectiveThreshold * 0.55) / Math.max(0.06, 0.48 - this.sensitivity * 0.22));
      const logForce = Math.log1p(above * 7.5) / Math.log1p(8.5);
      const force = Math.max(0.08, Math.min(1.0, logForce));

      const lowRatio = lowRms / Math.max(rms + 1e-5, 1e-5);
      const sharpness = hfc / Math.max(rms + 1e-5, 1e-5);

      this.port.postMessage({
        type: 'transient',
        audioTimeMs: nowMs,
        force,
        peak,
        rms,
        hfc,
        flux,
        lowRatio,
        sharpness,
        threshold: effectiveThreshold,
      });
    }

    // Store downsampled waveform envelope for HUD oscilloscope
    this.waveRing[this.waveIdx] = Math.min(1, metric * 2.4);
    this.waveIdx = (this.waveIdx + 1) % this.waveRing.length;
    this.peakHold = Math.max(this.peakHold * 0.92, metric);

    this.blocksSinceMeter++;
    if (this.blocksSinceMeter >= 12) {
      this.blocksSinceMeter = 0;
      this.port.postMessage({
        type: 'meter',
        rms,
        peak,
        metric,
        flux,
        threshold: effectiveThreshold,
        noiseFloor: this.noiseFloor,
        duckLevel: this.duckLevel,
        staLtaRatio,
      });
    }

    return true;
  }
}

registerProcessor('transient-detector-processor', TransientDetectorProcessor);
