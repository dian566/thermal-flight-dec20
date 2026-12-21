// THERMAL renderer: pseudo-3D chase view on one canvas. The glider is big in
// frame, the next golden thermal column is the brightest thing on screen,
// the storm wall eats in from the top corners, and the HUD carries altitude,
// speed, heading, variometer and storm distance at a glance.

import { THERMALS, RUNWAY, objectiveFor } from './world.js';

const W = 1280, H = 720;

function project(state, x, z, altFt = 0) {
  const dz = z - state.z;
  const scale = 950 / Math.max(40, dz + 150);
  return {
    x: W / 2 + (x - state.x) * scale * 2.6,
    y: state.horizon + (state.alt - altFt) * scale * 0.16,
    scale,
    dz,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function label(ctx, text, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,32,44,0.55)';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, state.horizon + 60);
  g.addColorStop(0, '#2e7fb8');
  g.addColorStop(0.55, '#79c7e3');
  g.addColorStop(1, '#dff3f2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, state.horizon + 60);
  // Sun with a warm halo, upper right — the source of every thermal.
  const sun = ctx.createRadialGradient(1060, 96, 8, 1060, 96, 190);
  sun.addColorStop(0, 'rgba(255,244,190,0.95)');
  sun.addColorStop(0.25, 'rgba(255,214,110,0.55)');
  sun.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(830, 0, 450, 330);
  ctx.beginPath(); ctx.arc(1060, 96, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3c4'; ctx.fill();
  // Distant ridge line, snow on the far peaks.
  ctx.beginPath();
  ctx.moveTo(0, state.horizon + 4);
  const peaks = [70, 150, 96, 205, 128, 240, 150, 190, 105, 225, 140, 175, 88, 160, 110];
  peaks.forEach((p, i) => ctx.lineTo((i / (peaks.length - 1)) * W, state.horizon - p * 0.62));
  ctx.lineTo(W, state.horizon + 4);
  ctx.closePath();
  const mg = ctx.createLinearGradient(0, state.horizon - 160, 0, state.horizon);
  mg.addColorStop(0, '#5d84a6'); mg.addColorStop(1, '#3f6d8e');
  ctx.fillStyle = mg; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  peaks.forEach((p, i) => {
    if (p < 185) return;
    const x = (i / (peaks.length - 1)) * W, y = state.horizon - p * 0.62;
    poly(ctx, [{ x: x - 26, y: y + 24 }, { x, y }, { x: x + 26, y: y + 24 }, { x: x + 8, y: y + 15 }, { x: x - 6, y: y + 20 }], 'rgba(255,255,255,0.9)');
  });
}

function drawGround(ctx, state, valley) {
  const g = ctx.createLinearGradient(0, state.horizon, 0, H);
  g.addColorStop(0, '#8fbf6f'); g.addColorStop(1, '#4e8f4e');
  ctx.fillStyle = g;
  ctx.fillRect(0, state.horizon, W, H - state.horizon);
  // Patchwork fields, far to near.
  const fields = valley.fields
    .filter((f) => f.z + f.d > state.z - 60 && f.z < state.z + 2600)
    .sort((a, b) => b.z - a.z);
  for (const f of fields) {
    const a = project(state, f.x, f.z + f.d), b = project(state, f.x + f.w, f.z + f.d);
    const c = project(state, f.x + f.w, f.z), d = project(state, f.x, f.z);
    poly(ctx, [a, b, c, d], f.color);
  }
  // The lake under thermal 1: a bright mirror that births the lift.
  const lake = project(state, -235, 1320);
  if (lake.dz > -300 && lake.dz < 2600) {
    ctx.beginPath();
    ctx.ellipse(lake.x, lake.y, Math.min(230, 300 * lake.scale), Math.min(48, 62 * lake.scale), 0, 0, Math.PI * 2);
    const lg = ctx.createLinearGradient(lake.x, lake.y - 60 * lake.scale, lake.x, lake.y + 60 * lake.scale);
    lg.addColorStop(0, '#bfe9f7'); lg.addColorStop(1, '#3d9bc4');
    ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, 3 * lake.scale);
    ctx.stroke();
  }
  // River ribbon winding down the valley floor.
  ctx.beginPath();
  for (let z = state.z + 2400; z >= state.z - 80; z -= 160) {
    const p = project(state, -118 + Math.sin(z / 480) * 42, z);
    if (z === state.z + 2400) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = 'rgba(94,178,214,0.85)';
  ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(220,245,255,0.7)'; ctx.lineWidth = 5; ctx.stroke();
}

function drawTownAndTrees(ctx, state, valley) {
  const houses = valley.houses.filter((h) => h.z > state.z - 40 && h.z < state.z + 2400).sort((a, b) => b.z - a.z);
  for (const h of houses) {
    const base = project(state, h.x, h.z);
    const w = h.w * base.scale * 1.45, hh = h.h * base.scale * 1.45;
    if (w < 2) continue;
    ctx.fillStyle = h.hue;
    ctx.fillRect(base.x - w / 2, base.y - hh, w, hh);
    poly(ctx, [
      { x: base.x - w * 0.62, y: base.y - hh },
      { x: base.x, y: base.y - hh - w * 0.42 },
      { x: base.x + w * 0.62, y: base.y - hh },
    ], h.roof);
    ctx.fillStyle = 'rgba(255,214,110,0.95)';
    ctx.fillRect(base.x - w * 0.28, base.y - hh * 0.62, w * 0.18, hh * 0.24);
    ctx.fillRect(base.x + w * 0.12, base.y - hh * 0.62, w * 0.18, hh * 0.24);
  }
  const trees = valley.trees.filter((t) => t.z > state.z - 40 && t.z < state.z + 2200).sort((a, b) => b.z - a.z);
  for (const t of trees) {
    const base = project(state, t.x, t.z);
    const s = t.s * base.scale * 26;
    if (s < 2) continue;
    ctx.fillStyle = '#5b4632';
    ctx.fillRect(base.x - s * 0.06, base.y - s * 0.35, s * 0.12, s * 0.35);
    poly(ctx, [{ x: base.x - s * 0.42, y: base.y - s * 0.3 }, { x: base.x, y: base.y - s * 1.25 }, { x: base.x + s * 0.42, y: base.y - s * 0.3 }], '#2e6b3e');
    poly(ctx, [{ x: base.x - s * 0.3, y: base.y - s * 0.72 }, { x: base.x, y: base.y - s * 1.5 }, { x: base.x + s * 0.3, y: base.y - s * 0.72 }], '#38854e');
  }
}

function drawRunway(ctx, state) {
  const dz = RUNWAY.z - state.z;
  if (dz < -260 || dz > 3200) return;
  const near = RUNWAY.z + 330, far = RUNWAY.z;
  const a = project(state, RUNWAY.x - RUNWAY.halfWidth, far);
  const b = project(state, RUNWAY.x + RUNWAY.halfWidth, far);
  const c = project(state, RUNWAY.x + RUNWAY.halfWidth, near);
  const d = project(state, RUNWAY.x - RUNWAY.halfWidth, near);
  poly(ctx, [a, b, c, d], '#3c4650');
  poly(ctx, [project(state, RUNWAY.x - RUNWAY.halfWidth - 7, far), project(state, RUNWAY.x - RUNWAY.halfWidth, far),
             project(state, RUNWAY.x - RUNWAY.halfWidth, near), project(state, RUNWAY.x - RUNWAY.halfWidth - 7, near)], '#f4f6f8');
  poly(ctx, [project(state, RUNWAY.x + RUNWAY.halfWidth, far), project(state, RUNWAY.x + RUNWAY.halfWidth + 7, far),
             project(state, RUNWAY.x + RUNWAY.halfWidth + 7, near), project(state, RUNWAY.x + RUNWAY.halfWidth, near)], '#f4f6f8');
  for (let i = 0; i < 7; i++) {
    const z0 = far + 18 + i * 44;
    poly(ctx, [project(state, -3.4, z0), project(state, 3.4, z0), project(state, 3.4, z0 + 24), project(state, -3.4, z0 + 24)], '#ffd94d');
  }
  // Threshold piano keys + approach lights.
  for (let i = -2; i <= 2; i++) {
    poly(ctx, [project(state, i * 11 - 3.6, far + 4), project(state, i * 11 + 3.6, far + 4),
               project(state, i * 11 + 3.6, far + 34), project(state, i * 11 - 3.6, far + 34)], '#ffffff');
  }
  for (let i = 0; i < 6; i++) {
    const p = project(state, 0, far - 40 - i * 55);
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 7 * p.scale), 0, Math.PI * 2);
    ctx.fillStyle = '#ffe27a'; ctx.fill();
  }
  if (dz > 60 && dz < 3000) {
    const p = project(state, RUNWAY.x, RUNWAY.z, 420);
    label(ctx, `HOME STRIP ${Math.max(0, Math.round(dz))} m`, p.x, p.y, Math.max(13, Math.min(26, 30 * p.scale)), '#ffffff');
  }
}

function drawThermal(ctx, state, thermal, index, t, isNext) {
  const dz = thermal.z - state.z;
  if (dz < -160 || dz > 3000) return;
  const done = state.ridden[index];
  const base = project(state, thermal.x, thermal.z, 0);
  const top = project(state, thermal.x, thermal.z, 3400);
  const halfW = Math.min(215, thermal.radius * base.scale * 2.6);
  const gold = done ? '120,220,170' : '255,190,60';
  // Translucent column body.
  const grad = ctx.createLinearGradient(base.x - halfW, 0, base.x + halfW, 0);
  grad.addColorStop(0, `rgba(${gold},0)`);
  grad.addColorStop(0.5, `rgba(${gold},${done ? 0.16 : 0.34})`);
  grad.addColorStop(1, `rgba(${gold},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(base.x - halfW, top.y, halfW * 2, base.y - top.y);
  // Spiral rings climbing the column — the twist, readable at a glance.
  for (let i = 0; i < 9; i++) {
    const phase = ((t * 0.00022 + i / 9) % 1);
    const y = base.y - phase * (base.y - top.y);
    const w = halfW * (0.55 + 0.45 * Math.sin(phase * Math.PI));
    const alpha = (done ? 0.35 : 0.9) * (1 - phase * 0.55);
    ctx.beginPath();
    ctx.ellipse(base.x, y, w, w * 0.16, 0, Math.PI * (0.05 + phase * 0.6), Math.PI * (1.25 + phase * 0.6));
    ctx.strokeStyle = `rgba(${gold},${alpha})`;
    ctx.lineWidth = Math.max(3, Math.min(9, 11 * base.scale));
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // Rising spark motes.
  for (let i = 0; i < 22; i++) {
    const phase = ((t * 0.00035 + i * 0.173) % 1);
    const ang = i * 2.4 + phase * 9;
    const x = base.x + Math.cos(ang) * halfW * 0.72;
    const y = base.y - phase * (base.y - top.y);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.4, 4.5 * base.scale), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,226,140,${0.95 - phase * 0.6})`;
    ctx.fill();
  }

  // Birds circling in the lift — the oldest thermal marker there is.
  if (!done) {
    ctx.strokeStyle = 'rgba(38,44,66,0.9)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const phase = ((t * 0.00016 + i / 5) % 1);
      const ang = phase * Math.PI * 2 + i;
      const bx = base.x + Math.cos(ang) * halfW * 0.85;
      const by = base.y - (0.35 + 0.45 * phase) * (base.y - top.y) + Math.sin(ang) * 14;
      const flap = Math.sin(t * 0.012 + i * 2.1) * 5;
      const bs = Math.max(10, Math.min(22, 24 * base.scale));
      ctx.lineWidth = Math.max(2, bs * 0.22);
      ctx.beginPath();
      ctx.moveTo(bx - bs, by + flap);
      ctx.quadraticCurveTo(bx - bs * 0.35, by - bs * 0.55, bx, by);
      ctx.quadraticCurveTo(bx + bs * 0.35, by - bs * 0.55, bx + bs, by + flap);
      ctx.stroke();
    }
  }
  // Cumulus cap where the thermal tops out.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [dx, dy, r] of [[-0.55, 0.1, 0.5], [0, -0.16, 0.72], [0.55, 0.08, 0.52], [0.1, 0.22, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(base.x + dx * halfW, Math.max(120, top.y) + dy * halfW * 0.5, r * halfW * 0.8, r * halfW * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground glow + label.
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, halfW * 1.05, halfW * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${gold},0.4)`;
  ctx.fill();
  if (!done && isNext && dz > 180) {
    const size = Math.max(15, Math.min(27, 34 * base.scale));
    const ly = Math.max(262, Math.min(318, base.y - 170));
    ctx.font = `bold ${size}px Verdana, Geneva, sans-serif`;
    const tw = ctx.measureText(`▲ ${thermal.name} ▲`).width + 44;
    roundRect(ctx, base.x - tw / 2, ly - size * 0.95, tw, size * 1.9, size * 0.95, 'rgba(90,55,0,0.85)');
    label(ctx, `▲ ${thermal.name} ▲`, base.x, ly - size * 0.34, size, '#ffe9a8');
    label(ctx, 'RIDE IT UP', base.x, ly + size * 0.52, size * 0.7, '#ffffff');
  }
  if (done) label(ctx, '✓ RIDDEN', base.x, top.y - 26, 20, '#b8ffd9');
}

function drawClouds(ctx, state, valley) {
  for (const c of valley.clouds) {
    const p = project(state, c.x, c.z, c.y);
    if (p.dz < 420 || p.dz > 3400) continue;
    const w = Math.min(250, 190 * c.s * p.scale);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const [dx, dy, r] of [[-0.5, 0.12, 0.42], [0, -0.14, 0.6], [0.52, 0.1, 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + dx * w, p.y + dy * w * 0.5, r * w, r * w * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStorm(ctx, state, t) {
  // The storm is BEHIND you: it eats in from the top corners, closer = darker,
  // with rain streaks and lightning. The gauge says exactly how close.
  const closeness = Math.max(0, Math.min(1, 1 - state.stormGap / 900));
  const depth = 150 + closeness * 380;
  for (const side of [0, 1]) {
    const x0 = side ? W : 0;
    const grad = ctx.createRadialGradient(x0, -40, 40, x0, -40, depth + 320);
    grad.addColorStop(0, `rgba(24,28,44,${0.55 + closeness * 0.42})`);
    grad.addColorStop(0.7, `rgba(38,44,66,${0.28 + closeness * 0.3})`);
    grad.addColorStop(1, 'rgba(38,44,66,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(side ? W - depth - 340 : 0, 0, depth + 340, depth + 260);
    // Boiling cloud lumps along the front.
    ctx.fillStyle = `rgba(30,36,56,${0.5 + closeness * 0.45})`;
    for (let i = 0; i < 7; i++) {
      const cx = side ? W - i * (depth / 6) - 20 : i * (depth / 6) + 20;
      const cy = 6 + Math.sin(t * 0.001 + i * 1.7 + side * 3) * 10 + i * 7;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 135 - i * 9, 62 - i * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Rain streaks at the edges, denser as it closes.
  ctx.strokeStyle = `rgba(190,220,245,${0.25 + closeness * 0.5})`;
  ctx.lineWidth = 2;
  const drops = Math.floor(14 + closeness * 60);
  for (let i = 0; i < drops; i++) {
    const side = i % 2;
    const x = side ? W - ((i * 137 + t * 0.35) % (180 + closeness * 260)) : ((i * 149 + t * 0.35) % (180 + closeness * 260));
    const y = (i * 211 + t * 0.9) % 460;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30); ctx.stroke();
  }
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(240,246,255,${state.lightning * 0.22})`;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#fff7c0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    let x = state.lightningX, y = 30;
    ctx.moveTo(x, y);
    for (let i = 0; i < 6; i++) { x += (i % 2 ? -26 : 30); y += 52; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

function drawGlider(ctx, state, t) {
  const cx = W / 2 + state.bank * 26;
  const cy = 478 - state.pitch * 34 + Math.sin(t * 0.0022) * 4;
  // Ground shadow: altitude you can see.
  const shadowY = Math.min(H - 26, cy + 92 + state.alt * 0.045);
  ctx.beginPath();
  ctx.ellipse(cx + 34, shadowY, 250, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(20,50,30,${Math.max(0.08, 0.34 - state.alt / 9000)})`;
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bank * 0.34);
  const span = 392; // half-span: a sailplane wing is LONG, that is the read
  // Wings: long tapered, white top, teal underside shade, orange tips.
  for (const side of [-1, 1]) {
    poly(ctx, [
      { x: side * 26, y: -6 }, { x: side * span, y: -34 }, { x: side * span, y: -20 },
      { x: side * 120, y: 12 }, { x: side * 26, y: 16 },
    ], side < 0 ? '#eef6f8' : '#ffffff');
    poly(ctx, [
      { x: side * 26, y: 10 }, { x: side * 120, y: 12 }, { x: side * span, y: -20 },
      { x: side * span, y: -13 }, { x: side * 30, y: 20 },
    ], '#9fd3dd');
    poly(ctx, [
      { x: side * (span - 58), y: -29 }, { x: side * span, y: -34 },
      { x: side * span, y: -20 }, { x: side * (span - 58), y: -17 },
    ], '#ff7a29');
    ctx.strokeStyle = 'rgba(20,70,90,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 30, -2); ctx.lineTo(side * (span - 8), -28); ctx.stroke();
  }
  // Tailplane + fin.
  poly(ctx, [{ x: -86, y: 66 }, { x: 86, y: 66 }, { x: 70, y: 82 }, { x: -70, y: 82 }], '#eef6f8');
  poly(ctx, [{ x: -8, y: 30 }, { x: 10, y: 30 }, { x: 16, y: 78 }, { x: -14, y: 78 }], '#0e7c86');
  poly(ctx, [{ x: -8, y: 30 }, { x: 10, y: 30 }, { x: 12, y: 48 }, { x: -10, y: 48 }], '#ff7a29');
  // Fuselage: slim teardrop, teal cheatline.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#cfdde2'); body.addColorStop(0.5, '#ffffff'); body.addColorStop(1, '#b9ccd4');
  ctx.beginPath();
  ctx.ellipse(0, 18, 33, 74, 0, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 34, 33, 56, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.fillStyle = '#0e7c86'; ctx.fill();
  // Canopy with a lit pilot silhouette + instrument glow.
  ctx.beginPath();
  ctx.ellipse(0, -26, 24, 40, 0, 0, Math.PI * 2);
  const canopy = ctx.createLinearGradient(-24, -66, 24, 14);
  canopy.addColorStop(0, '#bfe9ff'); canopy.addColorStop(0.5, '#2e7fb8'); canopy.addColorStop(1, '#123c5c');
  ctx.fillStyle = canopy; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -34, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c49b'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -40, 11.5, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#ff7a29'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-9, -44, 5, 16, 0.35, 0, Math.PI * 2); ctx.fill();
  // The parcel, slung under the belly: the reason for the flight.
  ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, 58); ctx.lineTo(-20, 86); ctx.moveTo(16, 58); ctx.lineTo(20, 86); ctx.stroke();
  roundRect(ctx, -27, 84, 54, 40, 5, '#c98d4b');
  ctx.fillStyle = '#a96f33'; ctx.fillRect(-27, 100, 54, 7); ctx.fillRect(-4, 84, 8, 40);
  label(ctx, '✉', 0, 96, 17, '#fff3d6');
  ctx.restore();
  // Lift streamers when inside a thermal: gold spirals wrap the glider.
  if (state.inThermal >= 0) {
    for (let i = 0; i < 3; i++) {
      const phase = ((t * 0.0011 + i / 3) % 1);
      ctx.beginPath();
      ctx.ellipse(cx, cy + 90 - phase * 240, 210 - phase * 60, 30, 0, Math.PI * 0.1, Math.PI * 1.15);
      ctx.strokeStyle = `rgba(255,196,64,${0.85 - phase * 0.5})`;
      ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.stroke();
    }
  }
}

function drawGuide(ctx, state) {
  const next = THERMALS.findIndex((th, i) => !state.ridden[i]);
  const target = next >= 0 ? THERMALS[next] : RUNWAY;
  const p = project(state, target.x, target.z, next >= 0 ? 1500 : 300);
  if (p.dz < 30) return;
  ctx.save();
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = 'rgba(255,217,77,0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(W / 2, 430);
  ctx.quadraticCurveTo(W / 2 + (p.x - W / 2) * 0.4, 400, p.x, p.y);
  ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, state) {
  // Top-left instruments: ALT / SPD / HDG, big and lit.
  roundRect(ctx, 22, 20, 318, 132, 14, 'rgba(8,38,54,0.78)');
  ctx.strokeStyle = 'rgba(140,220,240,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(22, 20, 318, 132, 14); ctx.stroke();
  const sink = state.vario < 0;
  label(ctx, `ALT ${Math.max(0, Math.round(state.alt))} ft ${sink ? '▼' : '▲'}`, 42, 52, 34, sink ? '#ffb3a0' : '#a8ffc9', 'left');
  label(ctx, `SPD ${Math.round(state.speed)} kt`, 42, 94, 27, '#ffffff', 'left');
  label(ctx, `HDG ${String(Math.round(((state.heading % 360) + 360) % 360)).padStart(3, '0')}°`, 196, 94, 27, '#ffffff', 'left');
  label(ctx, `VARIO ${state.vario >= 0 ? '+' : ''}${Math.round(state.vario)} fpm`, 42, 130, 21, sink ? '#ff9d7a' : '#7dffb0', 'left');
  // Compass strip, top centre.
  roundRect(ctx, 470, 20, 340, 44, 12, 'rgba(8,38,54,0.72)');
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let i = -3; i <= 3; i++) {
    const deg = Math.round(state.heading / 45) * 45 + i * 45;
    const name = points[((deg / 45) % 8 + 8) % 8];
    label(ctx, name, 640 + i * 46, 43, i === 0 ? 25 : 18, i === 0 ? '#ffd94d' : '#cfe8f2');
  }
  ctx.fillStyle = '#ffd94d';
  poly(ctx, [{ x: 632, y: 66 }, { x: 648, y: 66 }, { x: 640, y: 76 }], '#ffd94d');
  // Top-right: storm gauge + thermal pips + parcel.
  roundRect(ctx, 918, 20, 340, 132, 14, 'rgba(24,26,44,0.8)');
  ctx.strokeStyle = 'rgba(255,150,120,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(918, 20, 340, 132, 14); ctx.stroke();
  label(ctx, `⛈ STORM ${Math.max(0, Math.round(state.stormGap))} m BEHIND`, 938, 50, 23, state.stormGap < 320 ? '#ff8f6b' : '#ffd9a8', 'left');
  roundRect(ctx, 938, 70, 300, 16, 8, 'rgba(255,255,255,0.18)');
  const frac = Math.max(0, Math.min(1, state.stormGap / 900));
  roundRect(ctx, 938, 70, 300 * frac, 16, 8, frac < 0.35 ? '#ff5f45' : '#ffb84d');
  THERMALS.forEach((th, i) => {
    const x = 950 + i * 54;
    ctx.beginPath(); ctx.arc(x, 116, 17, 0, Math.PI * 2);
    ctx.fillStyle = state.ridden[i] ? '#37d67a' : (state.inThermal === i ? '#ffd94d' : 'rgba(255,255,255,0.2)');
    ctx.fill();
    label(ctx, state.ridden[i] ? '✓' : '▲', x, 117, 19, state.ridden[i] ? '#ffffff' : '#8a5a00');
  });
  label(ctx, '✉ PARCEL', 1240, 117, 19, '#ffe9a8', 'right');
  // Objective banner, bottom centre — the twist in one line.
  const objective = objectiveFor(state);
  ctx.font = 'bold 25px Verdana, Geneva, sans-serif';
  const tw = ctx.measureText(objective).width + 56;
  roundRect(ctx, W / 2 - tw / 2, H - 62, tw, 46, 23, 'rgba(8,38,54,0.82)');
  ctx.strokeStyle = 'rgba(255,217,77,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, H - 62, tw, 46, 23); ctx.stroke();
  label(ctx, objective, W / 2, H - 38, 25, '#ffe9a8');
  // Thermal charge ring while riding.
  if (state.inThermal >= 0) {
    const charge = state.charge[state.inThermal];
    roundRect(ctx, W / 2 - 170, 92, 340, 40, 20, 'rgba(90,55,0,0.82)');
    roundRect(ctx, W / 2 - 158, 102, 316 * Math.min(1, charge), 20, 10, '#ffc440');
    label(ctx, `CLIMBING +${Math.round(state.vario)} fpm`, W / 2, 113, 20, '#ffffff');
  }
  if (state.message && state.messageUntil > performance.now()) {
    ctx.font = 'bold 34px Verdana, Geneva, sans-serif';
    const mw = ctx.measureText(state.message).width + 52;
    roundRect(ctx, W / 2 - mw / 2, 140, mw, 54, 27, 'rgba(8,38,54,0.85)');
    label(ctx, state.message, W / 2, 168, 34, '#ffffff');
  }
}

function drawOverlay(ctx, state) {
  if (state.mode === 'play') return;
  ctx.fillStyle = 'rgba(6,28,42,0.42)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 290, 128, 700, 452, 22, 'rgba(8,38,54,0.9)');
  ctx.strokeStyle = 'rgba(255,217,77,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(290, 128, 700, 452, 22); ctx.stroke();
  if (state.mode === 'title') {
    label(ctx, 'THERMAL', W / 2, 208, 84, '#ffd94d');
    label(ctx, 'NO ENGINE. RIDE THE RISING AIR.', W / 2, 268, 29, '#ffffff');
    label(ctx, 'Your glider only ever sinks — the gold columns are the only way up.', W / 2, 322, 21, '#cfe8f2');
    label(ctx, 'Ride 3 thermals, deliver the parcel, land before the storm eats you.', W / 2, 354, 21, '#cfe8f2');
    label(ctx, '◀ ▶ / A D steer · ▲ ▼ pitch · mouse steers too', W / 2, 414, 22, '#ffe9a8');
    label(ctx, 'SHIFT dive for speed · SPACE airbrake · P pause · M mute', W / 2, 448, 22, '#ffe9a8');
    roundRect(ctx, W / 2 - 170, 486, 340, 56, 28, '#ff7a29');
    label(ctx, 'ENTER — LAUNCH', W / 2, 515, 27, '#ffffff');
  } else if (state.mode === 'win') {
    label(ctx, '✉ DELIVERED!', W / 2, 222, 68, '#7dffb0');
    label(ctx, `Parcel home with the storm ${Math.max(0, Math.round(state.stormGap))} m behind you.`, W / 2, 292, 24, '#ffffff');
    label(ctx, `Touchdown ${Math.round(state.speed)} kt · 3 thermals ridden · no engine, ever.`, W / 2, 332, 22, '#cfe8f2');
    label(ctx, `Score ${state.score} — altitude is money, spend it well.`, W / 2, 386, 24, '#ffe9a8');
    roundRect(ctx, W / 2 - 170, 452, 340, 56, 28, '#0e7c86');
    label(ctx, 'R — FLY AGAIN', W / 2, 481, 27, '#ffffff');
  } else if (state.mode === 'lose') {
    label(ctx, state.loseTitle || 'DOWN', W / 2, 222, 62, '#ff8f6b');
    label(ctx, state.loseText || '', W / 2, 296, 24, '#ffffff');
    label(ctx, `Thermals ridden: ${state.ridden.filter(Boolean).length} / 3`, W / 2, 344, 23, '#cfe8f2');
    label(ctx, 'Tip: dive through sink, circle patiently in the gold.', W / 2, 392, 21, '#ffe9a8');
    roundRect(ctx, W / 2 - 170, 452, 340, 56, 28, '#ff7a29');
    label(ctx, 'R — TRY AGAIN', W / 2, 481, 27, '#ffffff');
  } else if (state.mode === 'pause') {
    label(ctx, 'PAUSED', W / 2, 300, 64, '#ffffff');
    label(ctx, 'P — resume · R — restart', W / 2, 372, 25, '#ffe9a8');
  }
}

export function drawScene(ctx, state, valley, t) {
  drawSky(ctx, state);
  drawGround(ctx, state, valley);
  drawRunway(ctx, state);
  drawTownAndTrees(ctx, state, valley);
  drawClouds(ctx, state, valley);
  // Thermals far to near so the next one owns the frame.
  THERMALS.map((th, i) => [th, i]).sort((a, b) => b[0].z - a[0].z)
    .forEach(([th, i]) => drawThermal(ctx, state, th, i, t, i === THERMALS.findIndex((x, j) => !state.ridden[j])));
  drawGuide(ctx, state);
  drawGlider(ctx, state, t);
  drawStorm(ctx, state, t);
  drawHUD(ctx, state);
  drawOverlay(ctx, state);
}
