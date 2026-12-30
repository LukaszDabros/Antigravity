/**
 * Interactive Virtual Couch & Pillows Simulator
 * Renders a living-room couch with cushions, pillows, armrests, added box/book,
 * floor pedals, and animated drumsticks/feet directly onto an HTMLCanvasElement
 * that feeds into the exact same ComputerVisionEngine + SensorFusionEngine!
 */

const SIM_W = 960;
const SIM_H = 540;

export class VirtualCouchSimulator {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIM_W;
    this.canvas.height = SIM_H;
    this.ctx = this.canvas.getContext('2d');

    // Animated left & right sticks + left & right feet
    this.sticks = [
      { x: 0.34, y: 0.42, targetX: 0.34, targetY: 0.42, restX: 0.30, restY: 0.44, strikePhase: 0, active: false },
      { x: 0.62, y: 0.42, targetX: 0.62, targetY: 0.42, restX: 0.66, restY: 0.44, strikePhase: 0, active: false },
    ];
    this.feet = {
      left: { press: 0 },
      right: { press: 0 },
    };
    this.cushionSquash = new Map(); // zoneId -> 0..1 squash bounce
    this.hoverPos = null;
    this.useNeonTips = false;
    this.demoRunning = false;
    this.demoTimer = null;
    this.demoStep = 0;
  }

  setNeonTips(enabled) {
    this.useNeonTips = enabled;
  }

  setHover(nx, ny) {
    this.hoverPos = nx === null ? null : { x: nx, y: ny };
  }

  /**
   * Animates a physical downward drumstick or foot stomp onto a zone so that
   * both visual feedback AND the real CV optical-flow tracker see realistic motion!
   */
  animateStrike(zone, velocity = 0.8) {
    this.cushionSquash.set(zone.id, Math.min(1, 0.35 + velocity * 0.75));
    if (zone.type === 'pedal') {
      if (zone.x < 0.5) this.feet.left.press = 1.0;
      else this.feet.right.press = 1.0;
      return;
    }
    const stickIdx = zone.x < 0.5 ? 0 : 1;
    const s = this.sticks[stickIdx];
    // Start above the pillow and whip downward rapidly
    s.x = zone.x;
    s.y = Math.max(0.05, zone.y - 0.16 - velocity * 0.08);
    s.targetX = zone.x;
    s.targetY = zone.y + 0.02;
    s.strikePhase = 1.0;
    s.active = true;
  }

  render(zones, dtSec = 0.016) {
    const ctx = this.ctx;
    const w = SIM_W;
    const h = SIM_H;

    // 1. Living room ambient wall + hardwood/rug floor
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.76);
    wallGrad.addColorStop(0, '#141722');
    wallGrad.addColorStop(1, '#1d2231');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h * 0.76);

    // Subtle studio wall paneling lines
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 60; x < w; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * 0.74);
      ctx.stroke();
    }

    // Floor & dark rug
    const floorGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
    floorGrad.addColorStop(0, '#1b1715');
    floorGrad.addColorStop(1, '#0e0c0b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    // Rug under pedals
    ctx.fillStyle = '#242129';
    this._roundRect(ctx, w * 0.15, h * 0.75, w * 0.70, h * 0.23, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,159,28,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 2. Main Couch Frame (backrest + seat + armrests)
    // Backrest base
    const backGrad = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.56);
    backGrad.addColorStop(0, '#2c3447');
    backGrad.addColorStop(1, '#1e2433');
    ctx.fillStyle = backGrad;
    this._roundRect(ctx, w * 0.10, h * 0.17, w * 0.80, h * 0.36, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left & Right Armrests (Crash & Ride zones!)
    ctx.fillStyle = '#262d3f';
    this._roundRect(ctx, w * 0.05, h * 0.21, w * 0.13, h * 0.48, 22);
    ctx.fill();
    this._roundRect(ctx, w * 0.82, h * 0.21, w * 0.13, h * 0.48, 22);
    ctx.fill();

    // Seat Base
    const seatGrad = ctx.createLinearGradient(0, h * 0.46, 0, h * 0.74);
    seatGrad.addColorStop(0, '#30394e');
    seatGrad.addColorStop(1, '#202635');
    ctx.fillStyle = seatGrad;
    this._roundRect(ctx, w * 0.14, h * 0.46, w * 0.72, h * 0.27, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Draw tactile pillows, cushions, added box/book, and floor pedals matching zones
    for (const zone of zones) {
      let squash = this.cushionSquash.get(zone.id) || 0;
      if (squash > 0) {
        squash = Math.max(0, squash - dtSec * 5.2);
        this.cushionSquash.set(zone.id, squash);
      }

      const cx = zone.x * w;
      const cy = zone.y * h + squash * 9;
      const zw = zone.w * w * (1 + squash * 0.06);
      const zh = zone.h * h * (1 - squash * 0.09);

      if (zone.type === 'pedal') {
        const isLeft = zone.x < 0.5;
        const press = isLeft ? this.feet.left.press : this.feet.right.press;
        this._drawFootPedal(ctx, cx, cy, zw, zh, press, zone.color);
      } else {
        this._drawPillowOrElement(ctx, cx, cy, zw, zh, zone, squash);
      }
    }

    // Decay foot presses
    this.feet.left.press = Math.max(0, this.feet.left.press - dtSec * 6.5);
    this.feet.right.press = Math.max(0, this.feet.right.press - dtSec * 6.5);

    // 4. Animate and draw drumsticks (moving downward rapidly on strike for CV optical flow!)
    for (let i = 0; i < 2; i++) {
      const s = this.sticks[i];
      if (s.strikePhase > 0) {
        // Fast downward strike in first half, smooth lift back up
        if (s.strikePhase > 0.55) {
          const p = (1 - s.strikePhase) / 0.45;
          s.y = s.targetY - (1 - p) * 0.19;
        } else {
          const p = s.strikePhase / 0.55;
          s.y = s.restY + (s.targetY - s.restY) * p;
          s.x = s.restX + (s.targetX - s.restX) * p;
        }
        s.strikePhase = Math.max(0, s.strikePhase - dtSec * 5.8);
      } else if (this.hoverPos && i === (this.hoverPos.x < 0.5 ? 0 : 1)) {
        s.x += (this.hoverPos.x - s.x) * 0.35;
        s.y += (Math.min(0.75, this.hoverPos.y) - s.y) * 0.35;
      } else {
        s.x += (s.restX - s.x) * 0.12;
        s.y += (s.restY - s.y) * 0.12;
      }

      this._drawDrumstick(ctx, s.x * w, s.y * h, i === 0 ? -1 : 1, this.useNeonTips);
    }

    return this.canvas;
  }

  _drawPillowOrElement(ctx, cx, cy, zw, zh, zone, squash) {
    ctx.save();
    ctx.translate(cx, cy);

    // Soft drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, zh * 0.12, zw * 0.48, zh * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pillow / added object body
    const g = ctx.createRadialGradient(-zw * 0.15, -zh * 0.2, 6, 0, 0, Math.max(zw, zh) * 0.65);
    if (zone.id === 'snare') {
      g.addColorStop(0, '#5a3a43');
      g.addColorStop(1, '#311f26');
    } else if (zone.id === 'ride' || zone.id === 'crash') {
      g.addColorStop(0, '#4d4131');
      g.addColorStop(1, '#2b241c');
    } else if (!zone.builtin) {
      g.addColorStop(0, '#3a4f4a');
      g.addColorStop(1, '#1f2d2a');
    } else {
      g.addColorStop(0, '#3d4963');
      g.addColorStop(1, '#242c3d');
    }

    ctx.fillStyle = g;
    if (zone.shape === 'rect') {
      this._roundRect(ctx, -zw * 0.46, -zh * 0.44, zw * 0.92, zh * 0.88, 14);
      ctx.fill();
    } else {
      // Plump couch pillow silhouette
      this._roundRect(ctx, -zw * 0.46, -zh * 0.44, zw * 0.92, zh * 0.88, Math.min(zw, zh) * 0.34);
      ctx.fill();
    }

    // Fabric seam & impact highlight
    ctx.strokeStyle = squash > 0.05 ? zone.color : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = squash > 0.05 ? 3 : 1.5;
    ctx.stroke();

    // Center pillow button / tuft
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawFootPedal(ctx, cx, cy, zw, zh, press, accentColor) {
    ctx.save();
    ctx.translate(cx, cy + press * 14);

    // Floor pad / shoe silhouette
    ctx.fillStyle = '#1b1f2a';
    this._roundRect(ctx, -zw * 0.44, -zh * 0.42, zw * 0.88, zh * 0.84, 12);
    ctx.fill();
    ctx.strokeStyle = press > 0.1 ? accentColor : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = press > 0.1 ? 3 : 1.5;
    ctx.stroke();

    // Sneaker / foot shape moving down on stomp (high contrast for CV!)
    const footY = -10 + press * 16;
    ctx.fillStyle = press > 0.1 ? '#f1f5f9' : '#94a3b8';
    this._roundRect(ctx, -zw * 0.22, footY - zh * 0.26, zw * 0.44, zh * 0.52, 16);
    ctx.fill();

    // Shoe stripe
    ctx.fillStyle = accentColor;
    ctx.fillRect(-zw * 0.16, footY - 3, zw * 0.32, 6);

    ctx.restore();
  }

  _drawDrumstick(ctx, tipX, tipY, side, neonTip) {
    const handleX = tipX + side * 135;
    const handleY = Math.min(SIM_H - 12, tipY + 125);

    ctx.save();
    // Stick shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handleX + 6, handleY + 12);
    ctx.lineTo(tipX + 6, tipY + 12);
    ctx.stroke();

    // Hickory wooden drumstick shaft
    const grad = ctx.createLinearGradient(handleX, handleY, tipX, tipY);
    grad.addColorStop(0, '#a47148');
    grad.addColorStop(0.75, '#e6be8a');
    grad.addColorStop(1, '#f3d8b1');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(handleX, handleY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // High-contrast tip (neon green tape when color tracker is enabled)
    ctx.fillStyle = neonTip ? '#39ff14' : '#fff7ed';
    ctx.beginPath();
    ctx.arc(tipX, tipY, neonTip ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
