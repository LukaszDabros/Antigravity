/**
 * Computer Vision Motion, Downward Strike Velocity & Colored Stick-Tip Tracker
 * Processes webcam or virtual-couch video frames at up to 60 FPS on a 192x108 offscreen buffer.
 */

const PROC_W = 192;
const PROC_H = 108;

// Preset HSV hue targets for colored tape on chopsticks/drumsticks
export const COLOR_TARGETS = {
  off: { label: 'Wyłączony (tylko ruch / optical flow)', hMin: 0, hMax: 0 },
  neon_green: { label: 'Neonowa zieleń (taśma)', hMin: 75, hMax: 155, sMin: 0.38, vMin: 0.35 },
  neon_pink: { label: 'Neonowy róż / czerwień', hMin: 310, hMax: 22, sMin: 0.38, vMin: 0.35, wrap: true },
  neon_yellow: { label: 'Neonowy żółty', hMin: 40, hMax: 74, sMin: 0.42, vMin: 0.42 },
  neon_cyan: { label: 'Neonowy cyjan / niebieski', hMin: 168, hMax: 235, sMin: 0.38, vMin: 0.35 },
};

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, v };
}

export class ComputerVisionEngine {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = PROC_W;
    this.canvas.height = PROC_H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    this.prevGray = new Uint8Array(PROC_W * PROC_H);
    this.hasPrev = false;
    this.lastTimeMs = 0;

    // Per-zone state for vertical velocity & bounce reversal tracking
    this.zoneState = new Map();

    // Colored stick-tip tracker state (tracks left-half & right-half or top 2 clusters)
    this.colorMode = 'off';
    this.prevSticks = [null, null];

    // Config
    this.mirror = true;
    this.pixelDiffThreshold = 20; // 10..48
    this.motionGain = 1.0;

    // Zone auto-calibration accumulator
    this.calibratingZoneId = null;
    this.calHeatmap = new Float32Array(PROC_W * PROC_H);
    this.calFrames = 0;
    this.calMotionHits = 0;
    this.calCooldownUntil = 0;
    this.onCalibrationUpdate = null;
    this.onCalibrationComplete = null;
  }

  reset() {
    this.hasPrev = false;
    this.zoneState.clear();
    this.prevSticks = [null, null];
  }

  setConfig({ mirror, pixelDiffThreshold, colorMode, motionGain }) {
    if (typeof mirror === 'boolean') this.mirror = mirror;
    if (typeof pixelDiffThreshold === 'number') this.pixelDiffThreshold = pixelDiffThreshold;
    if (typeof colorMode === 'string') this.colorMode = colorMode;
    if (typeof motionGain === 'number') this.motionGain = motionGain;
  }

  startZoneAutoCalibration(zoneId) {
    this.calibratingZoneId = zoneId;
    this.calHeatmap.fill(0);
    this.calFrames = 0;
    this.calMotionHits = 0;
    this.calCooldownUntil = 0;
  }

  cancelZoneAutoCalibration() {
    this.calibratingZoneId = null;
  }

  /**
   * Processes one video/canvas frame and returns per-zone motion, downward strike velocity,
   * bounce detection, and optional colored stick-tip tracks.
   */
  processFrame(source, zones, nowMs = performance.now()) {
    const ctx = this.ctx;
    ctx.save();
    if (this.mirror) {
      ctx.translate(PROC_W, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, PROC_W, PROC_H);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, PROC_W, PROC_H).data;
    const currGray = new Uint8Array(PROC_W * PROC_H);
    const diffMap = new Uint8Array(PROC_W * PROC_H);

    // Optional color mask points for stick tips (split by left/right cluster)
    const colorCfg = COLOR_TARGETS[this.colorMode] || COLOR_TARGETS.off;
    const trackColor = this.colorMode !== 'off';
    const colorPts = [];

    const diffThresh = this.pixelDiffThreshold;
    let globalDiffSum = 0;

    for (let i = 0, p = 0; i < currGray.length; i++, p += 4) {
      const r = imgData[p];
      const g = imgData[p + 1];
      const b = imgData[p + 2];
      // Fast perceptual luminance
      const y = (r * 77 + g * 150 + b * 29) >> 8;
      currGray[i] = y;

      if (this.hasPrev) {
        const d = Math.abs(y - this.prevGray[i]);
        if (d > diffThresh) {
          diffMap[i] = d;
          globalDiffSum += d;
        }
      }

      if (trackColor) {
        // Quick saturation/brightness pre-filter before full HSV
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        if (maxC > 90 && maxC - minC > 48) {
          const hsv = rgbToHsv(r, g, b);
          const hueMatch = colorCfg.wrap
            ? hsv.h >= colorCfg.hMin || hsv.h <= colorCfg.hMax
            : hsv.h >= colorCfg.hMin && hsv.h <= colorCfg.hMax;
          if (hueMatch && hsv.s >= colorCfg.sMin && hsv.v >= colorCfg.vMin) {
            colorPts.push(i);
          }
        }
      }
    }

    const dtSec = this.hasPrev ? Math.max(0.008, Math.min(0.1, (nowMs - this.lastTimeMs) / 1000)) : 0.016;
    this.prevGray.set(currGray);
    this.hasPrev = true;
    this.lastTimeMs = nowMs;

    // 1. Track up to 2 colored stick tips using simple 1D X-split clustering
    const sticks = this._trackStickTips(colorPts, dtSec);

    // 2. If auto-calibrating a zone, accumulate motion hotspot
    if (this.calibratingZoneId) {
      this._updateAutoCalibration(diffMap, globalDiffSum, nowMs);
    }

    // 3. Analyze every zone
    const zoneMetrics = new Map();

    for (const zone of zones) {
      const halfW = zone.w * 0.5;
      const halfH = zone.h * 0.5;
      const x0 = Math.max(0, Math.floor((zone.x - halfW) * PROC_W));
      const x1 = Math.min(PROC_W - 1, Math.ceil((zone.x + halfW) * PROC_W));
      const y0 = Math.max(0, Math.floor((zone.y - halfH) * PROC_H));
      const y1 = Math.min(PROC_H - 1, Math.ceil((zone.y + halfH) * PROC_H));

      const cxPx = zone.x * PROC_W;
      const cyPx = zone.y * PROC_H;
      const rxPx = Math.max(1, halfW * PROC_W);
      const ryPx = Math.max(1, halfH * PROC_H);
      const isRect = zone.shape === 'rect';

      let totalPixels = 0;
      let activePixels = 0;
      let weightedDiff = 0;
      let sumX = 0;
      let sumY = 0;
      let bottomHalfDiff = 0;
      let topHalfDiff = 0;

      for (let py = y0; py <= y1; py++) {
        const dy = (py - cyPx) / ryPx;
        const dy2 = dy * dy;
        const rowOffset = py * PROC_W;
        for (let px = x0; px <= x1; px++) {
          if (!isRect) {
            const dx = (px - cxPx) / rxPx;
            if (dx * dx + dy2 > 1) continue;
          }
          totalPixels++;
          const d = diffMap[rowOffset + px];
          if (d > 0) {
            activePixels++;
            weightedDiff += d;
            sumX += px * d;
            sumY += py * d;
            if (py >= cyPx) bottomHalfDiff += d;
            else topHalfDiff += d;
          }
        }
      }

      const activeRatio = totalPixels > 0 ? activePixels / totalPixels : 0;
      const avgIntensity = totalPixels > 0 ? weightedDiff / (totalPixels * 75) : 0;
      const motionEnergy = Math.min(1.0, (activeRatio * 1.45 + avgIntensity * 1.15) * this.motionGain * (zone.sensitivity || 1));

      let prev = this.zoneState.get(zone.id);
      if (!prev) {
        prev = {
          centroidY: zone.y,
          centroidX: zone.x,
          vy: 0,
          peakDownVy: 0,
          prevMotion: 0,
          wasFalling: false,
          hasCentroid: false,
        };
        this.zoneState.set(zone.id, prev);
      }

      let centroidX = prev.centroidX;
      let centroidY = prev.centroidY;
      let rawVy = 0;

      if (weightedDiff > 90) {
        centroidX = sumX / weightedDiff / PROC_W;
        centroidY = sumY / weightedDiff / PROC_H;
        if (prev.hasCentroid) {
          rawVy = (centroidY - prev.centroidY) / dtSec; // positive = downward strike
        }
        prev.hasCentroid = true;
      } else {
        prev.hasCentroid = false;
      }

      // Smooth vertical velocity & keep short peak-hold of downward strike speed
      const vy = prev.vy * 0.35 + rawVy * 0.65;
      // Bias downward energy when motion shifts into lower half of the pillow/pedal
      const verticalBias = bottomHalfDiff >= topHalfDiff * 0.72 ? 1.0 : 0.62;
      const downwardSpeedNorm = Math.max(0, Math.min(1.0, (Math.max(0, vy) / 2.2) * verticalBias));

      // Check colored stick-tip presence & speed inside or just entering the zone
      let stickBonus = 0;
      let stickSpeed = 0;
      for (const s of sticks) {
        if (!s) continue;
        const dx = (s.x - zone.x) / Math.max(0.02, halfW * 1.18);
        const dy = (s.y - zone.y) / Math.max(0.02, halfH * 1.18);
        if (dx * dx + dy * dy <= 1) {
          const sp = Math.min(1.0, Math.max(0, s.vy) / 2.4 + s.speed / 4.2);
          if (sp > stickSpeed) stickSpeed = sp;
          stickBonus = Math.max(stickBonus, 0.35 + sp * 0.65);
        }
      }

      const combinedVisualVel = Math.min(
        1.0,
        Math.max(
          downwardSpeedNorm * 0.65 + motionEnergy * 0.55,
          stickSpeed * 0.85 + motionEnergy * 0.25
        )
      );

      // Peak downward strike speed tracker + impact bounce/deceleration detection
      const prevPeakDown = prev.peakDownVy;
      const isDecelerating = prevPeakDown > 0.22 && (vy < prev.vy * 0.45 || motionEnergy < prev.prevMotion * 0.78);
      const sharpImpulse = motionEnergy > 0.24 && motionEnergy - prev.prevMotion > 0.12 && vy >= -0.25;
      const bounceImpact =
        (isDecelerating && prev.prevMotion > 0.16) ||
        (sharpImpulse && downwardSpeedNorm > 0.16) ||
        (stickBonus > 0.45 && stickSpeed > 0.3);

      const strikeScore = Math.min(
        1.2,
        motionEnergy * 0.58 + Math.max(downwardSpeedNorm, prevPeakDown * 0.8) * 0.52 + stickBonus * 0.45
      );

      prev.centroidX = centroidX;
      prev.centroidY = centroidY;
      prev.vy = vy;
      prev.peakDownVy = downwardSpeedNorm > prevPeakDown ? downwardSpeedNorm : prevPeakDown * 0.78;
      prev.prevMotion = motionEnergy;

      zoneMetrics.set(zone.id, {
        zoneId: zone.id,
        motionEnergy,
        vy,
        downwardSpeed: downwardSpeedNorm,
        visualVelocity: combinedVisualVel,
        stickBonus,
        strikeScore,
        bounceImpact,
        centroidX,
        centroidY,
      });
    }

    return {
      timeMs: nowMs,
      zones: zoneMetrics,
      sticks,
      globalMotion: Math.min(1, globalDiffSum / (PROC_W * PROC_H * 14)),
    };
  }

  _trackStickTips(colorPts, dtSec) {
    if (colorPts.length < 6) {
      this.prevSticks = [null, null];
      return [null, null];
    }

    // Find mean X to separate left stick and right stick
    let meanX = 0;
    for (let i = 0; i < colorPts.length; i++) {
      meanX += colorPts[i] % PROC_W;
    }
    meanX /= colorPts.length;

    const clusters = [
      { sumX: 0, sumY: 0, count: 0 },
      { sumX: 0, sumY: 0, count: 0 },
    ];
    for (let i = 0; i < colorPts.length; i++) {
      const px = colorPts[i] % PROC_W;
      const py = (colorPts[i] / PROC_W) | 0;
      const c = px <= meanX ? clusters[0] : clusters[1];
      c.sumX += px;
      c.sumY += py;
      c.count++;
    }

    const result = [null, null];
    for (let idx = 0; idx < 2; idx++) {
      const c = clusters[idx];
      if (c.count < 4) {
        this.prevSticks[idx] = null;
        continue;
      }
      const x = c.sumX / c.count / PROC_W;
      const y = c.sumY / c.count / PROC_H;
      const prev = this.prevSticks[idx];
      let vx = 0, vy = 0, speed = 0;
      if (prev) {
        vx = (x - prev.x) / dtSec;
        vy = (y - prev.y) / dtSec;
        speed = Math.hypot(vx, vy);
      }
      const track = { id: idx, x, y, vx, vy, speed, mass: c.count };
      result[idx] = track;
      this.prevSticks[idx] = track;
    }
    return result;
  }

  _updateAutoCalibration(diffMap, globalDiffSum, nowMs) {
    this.calFrames++;
    // Detect distinct strike bursts to accumulate 3 strikes on the target pillow/element
    const frameEnergy = globalDiffSum / (PROC_W * PROC_H);
    if (frameEnergy > 0.65) {
      for (let i = 0; i < diffMap.length; i++) {
        if (diffMap[i] > 0) this.calHeatmap[i] += diffMap[i];
      }
      if (nowMs > this.calCooldownUntil) {
        this.calMotionHits++;
        this.calCooldownUntil = nowMs + 380;
        if (this.onCalibrationUpdate) {
          this.onCalibrationUpdate(this.calibratingZoneId, this.calMotionHits, 3);
        }
      }
    }

    if (this.calMotionHits >= 3 && nowMs > this.calCooldownUntil - 120) {
      // Compute weighted bounding box of top hotspot
      let maxVal = 0;
      for (let i = 0; i < this.calHeatmap.length; i++) {
        if (this.calHeatmap[i] > maxVal) maxVal = this.calHeatmap[i];
      }
      const cutoff = maxVal * 0.32;
      let sumX = 0, sumY = 0, sumW = 0;
      let minX = PROC_W, maxX = 0, minY = PROC_H, maxY = 0;
      for (let i = 0; i < this.calHeatmap.length; i++) {
        const v = this.calHeatmap[i];
        if (v >= cutoff) {
          const px = i % PROC_W;
          const py = (i / PROC_W) | 0;
          sumX += px * v;
          sumY += py * v;
          sumW += v;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
      const zoneId = this.calibratingZoneId;
      this.calibratingZoneId = null;

      if (sumW > 0 && this.onCalibrationComplete) {
        const cx = sumX / sumW / PROC_W;
        const cy = sumY / sumW / PROC_H;
        const w = Math.max(0.12, Math.min(0.32, ((maxX - minX) / PROC_W) * 1.15));
        const h = Math.max(0.12, Math.min(0.32, ((maxY - minY) / PROC_H) * 1.15));
        this.onCalibrationComplete(zoneId, { x: cx, y: cy, w, h });
      }
    }
  }
}
