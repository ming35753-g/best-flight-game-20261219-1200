// The glass HUD over both views: compass tape, speed and altitude tapes,
// mission card, fuel and damage, a guide arrow to the next objective, and
// warnings a pilot can read at a glance in a thumbnail.

import { headingDegrees, compassPoint, clamp, RINGS, DROP_ZONE, RUNWAY } from './world.js';
import { altitudeAgl } from './aircraft.js';
import { formatTime } from './missions.js';

const INK = '#fff3da';
const AMBER = '#ffbe6e';
const PANEL = 'rgba(24,17,44,0.62)';
const EDGE = 'rgba(255,190,110,0.55)';

function card(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}
function label(ctx, text, x, y, size = 12, colour = AMBER, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.shadowColor = 'rgba(20,10,34,0.85)';
  ctx.shadowBlur = 4;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

function compassTape(ctx, w, plane) {
  const tapeW = Math.min(560, w * 0.46), x0 = w / 2 - tapeW / 2, y = 16;
  card(ctx, x0, y, tapeW, 46, 10);
  const hdg = headingDegrees(plane.heading);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0 + 4, y + 3, tapeW - 8, 40, 8);
  ctx.clip();
  const pxPerDeg = tapeW / 110;
  for (let d = Math.floor((hdg - 60) / 5) * 5; d <= hdg + 60; d += 5) {
    const deg = ((d % 360) + 360) % 360;
    const x = w / 2 + (d - hdg) * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : 'rgba(255,240,210,0.55)';
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 34);
    ctx.lineTo(x, y + (major ? 22 : 28));
    ctx.stroke();
    if (major) {
      const text = deg % 90 === 0 ? compassPoint(deg) : String(deg / 10).padStart(2, '0');
      label(ctx, text, x, y + 18, deg % 90 === 0 ? 16 : 12.5, deg === 0 ? AMBER : INK, 'center', 800);
    }
  }
  ctx.restore();
  // Lubber line and digital readout.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 46);
  ctx.lineTo(w / 2 + 7, y + 46);
  ctx.lineTo(w / 2, y + 56);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${String(Math.round(hdg)).padStart(3, '0')}° ${compassPoint(hdg)}`, w / 2, y + 78, 17, INK, 'center', 800);
}

function tape(ctx, x, y, hgt, title, value, unit, step, fmt) {
  card(ctx, x, y, 96, hgt, 12);
  label(ctx, title, x + 48, y + 22, 11.5, AMBER, 'center', 800);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 28, 88, hgt - 58, 8);
  ctx.clip();
  const pxPerUnit = (hgt - 66) / (step * 4);
  const first = Math.floor((value - step * 2.4) / step) * step;
  for (let v = first; v <= value + step * 2.4; v += step) {
    if (v < 0) continue;
    const yy = y + hgt / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,240,210,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 62, yy);
    ctx.lineTo(x + 84, yy);
    ctx.stroke();
    label(ctx, fmt(v), x + 56, yy + 5, 14.5, INK, 'right', 700);
  }
  ctx.restore();
  // Current-value window.
  ctx.fillStyle = 'rgba(255,150,60,0.92)';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + hgt / 2 - 17, 80, 34, 8);
  ctx.fill();
  label(ctx, `${fmt(value)} ${unit}`, x + 48, y + hgt / 2 + 7, 18, '#2a1608', 'center', 900);
}

function objective(state, plane) {
  if (!state || state.finished) return null;
  if (state.sortie.id === 'rings' && state.ringIndex < RINGS.length) {
    const ring = RINGS[state.ringIndex];
    return { x: ring.x, y: ring.y, z: ring.z, text: `RING ${state.ringIndex + 1} / ${RINGS.length}` };
  }
  if (state.sortie.id === 'mail' && !state.parcelDropped) {
    return { x: DROP_ZONE.x, y: 300, z: DROP_ZONE.z, text: 'DROP ZONE — SPACE' };
  }
  if (state.sortie.id === 'landing' || (state.sortie.id !== 'free' && state.ringsHit >= RINGS.length)) {
    return { x: RUNWAY.x, y: RUNWAY.elevation + 60, z: RUNWAY.z - 500, text: 'RUNWAY 36' };
  }
  return null;
}

export function drawHud(ctx, w, h, plane, state, mode, time) {
  compassTape(ctx, w, plane);
  const knots = plane.speed * 1.94;
  const altFt = plane.y * 3.281;
  tape(ctx, 22, h * 0.3, h * 0.36, 'SPEED', knots, 'KT', 20, (v) => String(Math.round(v)));
  tape(ctx, w - 118, h * 0.3, h * 0.36, 'ALTITUDE', altFt, 'FT', 500, (v) => String(Math.round(v)));
  // Vertical speed and height above ground under the altitude tape.
  const vsi = Math.round(plane.verticalSpeed * 196.85);
  label(ctx, `${vsi >= 0 ? '▲' : '▼'} ${Math.abs(vsi)} FT/MIN`, w - 70, h * 0.3 + h * 0.36 + 24, 13,
    Math.abs(vsi) > 900 ? '#ff9a6a' : INK, 'center', 800);
  label(ctx, `AGL ${Math.max(0, Math.round(altitudeAgl(plane) * 3.281))} FT`, w - 70,
    h * 0.3 + h * 0.36 + 44, 12.5, AMBER, 'center', 700);

  // Flight-path marker and boresight.
  const fx = w / 2 + Math.sin(plane.roll) * 26;
  const fy = h * 0.455 - Math.sin(plane.pitch) * h * 0.16;
  ctx.strokeStyle = 'rgba(140,255,190,0.95)';
  ctx.lineWidth = 2.6;
  ctx.shadowColor = 'rgba(60,220,140,0.8)';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(fx, fy, 13, 0, Math.PI * 2);
  ctx.moveTo(fx - 30, fy); ctx.lineTo(fx - 15, fy);
  ctx.moveTo(fx + 15, fy); ctx.lineTo(fx + 30, fy);
  ctx.moveTo(fx, fy - 13); ctx.lineTo(fx, fy - 22);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Guide arrow to the objective, with range.
  const target = objective(state, plane);
  if (target) {
    const dx = target.x - plane.x, dz = target.z - plane.z;
    const dist = Math.hypot(dx, dz, target.y - plane.y);
    let rel = Math.atan2(dx, dz) - plane.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const ax = w / 2 + clamp(Math.sin(rel), -1, 1) * w * 0.3;
    const ay = h * 0.19;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(rel);
    ctx.fillStyle = AMBER;
    ctx.shadowColor = 'rgba(255,160,60,0.9)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(12, 12); ctx.lineTo(0, 5); ctx.lineTo(-12, 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, `${target.text} · ${(dist / 1000).toFixed(1)} KM`, ax, ay + 38, 15, INK, 'center', 800);
  }

  // Mission card, bottom left (the cockpit panel carries its own gauges).
  if (state && mode !== 'cockpit') {
    const cw = 300, chh = 104, cx0 = 22, cy0 = h - chh - 22;
    card(ctx, cx0, cy0, cw, chh, 14);
    label(ctx, state.sortie.title.toUpperCase(), cx0 + 18, cy0 + 30, 14.5, AMBER, 'left', 900);
    const progress = state.sortie.id === 'rings'
      ? `Rings ${state.ringsHit} / ${RINGS.length}   ·   ${formatTime(state.elapsed)}`
      : state.sortie.id === 'mail'
        ? (state.parcelDropped ? 'Parcel away — bring her home' : `Parcel aboard   ·   ${formatTime(state.elapsed)}`)
        : state.sortie.id === 'landing'
          ? `Gear ${plane.gear ? 'DOWN' : 'UP'} · Flaps ${Math.round(plane.flaps * 100)}%   ·   ${formatTime(state.elapsed)}`
          : `Free flight   ·   ${formatTime(state.elapsed)}`;
    label(ctx, progress, cx0 + 18, cy0 + 58, 16.5, INK, 'left', 700);
    label(ctx, `SCORE ${state.score}   ·   ${mode === 'cockpit' ? 'COCKPIT' : 'CHASE'} VIEW (C)`,
      cx0 + 18, cy0 + 84, 13, 'rgba(255,225,185,0.85)', 'left', 700);
  }

  // Fuel, throttle and damage, bottom right.
  const bw = 252, bx = w - bw - 22, by = h - 126;
  if (mode !== 'cockpit') card(ctx, bx, by, bw, 104, 14);
  const bars = [
    ['THROTTLE', plane.throttle, '#ffb03c'],
    ['FUEL', plane.fuel / 100, plane.fuel < 18 ? '#ff6a4d' : '#58c8e0'],
    ['DAMAGE', plane.damage / 100, '#ff5040'],
  ];
  if (mode !== 'cockpit') bars.forEach(([name, frac, colour], i) => {
    const yy = by + 24 + i * 30;
    label(ctx, name, bx + 16, yy + 5, 12, AMBER, 'left', 800);
    ctx.fillStyle = 'rgba(255,240,220,0.16)';
    ctx.beginPath(); ctx.roundRect(bx + 96, yy - 8, 104, 14, 7); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(bx + 96, yy - 8, Math.max(4, 104 * clamp(frac, 0, 1)), 14, 7); ctx.fill();
    label(ctx, `${Math.round(frac * 100)}%`, bx + 208, yy + 5, 13, INK, 'left', 800);
  });

  // Warnings that must survive a thumbnail.
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, POWER ON', '#ff5040']);
  else if (plane.fuel <= 0) warnings.push(['ENGINE STARVED — GLIDE HOME', '#ff9a3c']);
  else if (plane.fuel < 15) warnings.push(['FUEL LOW', '#ffb03c']);
  if (altitudeAgl(plane) < 55 && plane.verticalSpeed < -7 && !plane.onGround) {
    warnings.push(['PULL UP', '#ff5040']);
  }
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    if (Math.sin(time * 7) < -0.35 && colour === '#ff5040') return;
    const tw = ctx.measureText(text).width;
    void tw;
    label(ctx, text, w / 2, h * 0.3 + i * 34, 25, colour, 'center', 900);
  });
  // Gear/flap state chips near the speed tape.
  label(ctx, plane.gear ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP', 70, h * 0.3 + h * 0.36 + 24, 13,
    plane.gear ? '#58e08a' : AMBER, 'center', 800);
  label(ctx, `FLAPS ${Math.round(plane.flaps * 100)}%`, 70, h * 0.3 + h * 0.36 + 44, 12.5, AMBER, 'center', 700);
}
