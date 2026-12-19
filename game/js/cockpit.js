// The aircraft in frame: a detailed chase view of the Emberwing — cream and
// ember-orange, sun emblem on the tail, nav lights blinking — and a lit
// cockpit with six working gauges, a moving yoke and the prop blur ahead.

import { clamp } from './world.js';
import { headingDegrees } from './world.js';

function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// Chase view: we ride just above and behind her, so the top of the wing,
// the canopy glass, the nose and the spinning prop disc all read at once.
export function drawChasePlane(ctx, w, h, plane, time) {
  const cx = w / 2 - Math.sin(plane.roll) * w * 0.035;
  const cy = h * 0.665 + plane.pitch * h * 0.1 + Math.sin(time * 2.1) * 2.2
    + (plane.buffet > 0 ? Math.sin(time * 47) * 3.2 * plane.buffet : 0);
  const span = w * 0.46;              // wingtip to wingtip
  const u = span / 100;               // one design unit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.5);
  // Soft contact shadow of the airframe on the light below (aerial haze).
  ctx.fillStyle = 'rgba(40,20,50,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 26 * u * 0.14, span * 0.42, 9 * u * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main wing: tapered, slight dihedral, ember tips and cream inboard.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * span * 0.5, 0);
    wing.addColorStop(0, '#f6e7c8');
    wing.addColorStop(0.72, '#f2d9ae');
    wing.addColorStop(0.86, '#e8642e');
    wing.addColorStop(1, '#c94a22');
    ctx.fillStyle = wing;
    path(ctx, [
      [side * 4 * u, -2.5 * u], [side * 49 * u, -8.5 * u], [side * 50 * u, -5.5 * u],
      [side * 47 * u, 2.5 * u], [side * 5 * u, 6.5 * u],
    ]);
    ctx.fill();
    // Aileron hinge line and panel seams.
    ctx.strokeStyle = 'rgba(120,70,40,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(side * 26 * u, 3.4 * u);
    ctx.lineTo(side * 47 * u, -1.6 * u);
    ctx.moveTo(side * 18 * u, -3.4 * u);
    ctx.lineTo(side * 18 * u, 5.2 * u);
    ctx.stroke();
    // Registration letters on the right wing.
    if (side > 0) {
      ctx.fillStyle = 'rgba(90,45,30,0.75)';
      ctx.font = `800 ${4.6 * u}px "Avenir Next", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('EW-19', 33 * u, 1.6 * u);
    }
    // Navigation lights: red port, green starboard, strobing white tips.
    const blink = (time * 1.4) % 1 < 0.09;
    ctx.fillStyle = side < 0 ? '#ff4040' : '#38e07a';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(side * 49.4 * u, -6.6 * u, 1.5 * u, 0, Math.PI * 2);
    ctx.fill();
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.beginPath();
      ctx.arc(side * 49.4 * u, -6.6 * u, 1.1 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Landing-gear legs and spatted wheels when the gear is down.
    if (plane.gear) {
      ctx.strokeStyle = '#4a3a34';
      ctx.lineWidth = 2.2 * u * 0.55;
      ctx.beginPath();
      ctx.moveTo(side * 13 * u, 5 * u);
      ctx.lineTo(side * 15 * u, 11.5 * u);
      ctx.stroke();
      ctx.fillStyle = '#2c2422';
      ctx.beginPath();
      ctx.ellipse(side * 15.4 * u, 13 * u, 2.6 * u, 3.6 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8642e';
      ctx.beginPath();
      ctx.ellipse(side * 15.4 * u, 11.6 * u, 2.7 * u, 2.2 * u, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fuselage: a shaded teardrop from spinner to tail post.
  const body = ctx.createLinearGradient(-6 * u, 0, 6 * u, 0);
  body.addColorStop(0, '#d9b98c');
  body.addColorStop(0.38, '#f8ecd2');
  body.addColorStop(0.62, '#f3dfba');
  body.addColorStop(1, '#c79f72');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -30 * u);
  ctx.bezierCurveTo(4.6 * u, -26 * u, 5.6 * u, -12 * u, 5.2 * u, 0);
  ctx.bezierCurveTo(4.8 * u, 12 * u, 2.6 * u, 22 * u, 1.2 * u, 27 * u);
  ctx.lineTo(-1.2 * u, 27 * u);
  ctx.bezierCurveTo(-2.6 * u, 22 * u, -4.8 * u, 12 * u, -5.2 * u, 0);
  ctx.bezierCurveTo(-5.6 * u, -12 * u, -4.6 * u, -26 * u, 0, -30 * u);
  ctx.fill();
  // Ember cheatline sweeping to the tail.
  ctx.strokeStyle = '#e8642e';
  ctx.lineWidth = 1.7 * u;
  ctx.beginPath();
  ctx.moveTo(-4.9 * u, -16 * u);
  ctx.bezierCurveTo(-5.4 * u, -2 * u, -3.4 * u, 14 * u, -1.4 * u, 26 * u);
  ctx.moveTo(4.9 * u, -16 * u);
  ctx.bezierCurveTo(5.4 * u, -2 * u, 3.4 * u, 14 * u, 1.4 * u, 26 * u);
  ctx.stroke();

  // Canopy glass with a sunset streak and the pilot's silhouette.
  const glass = ctx.createLinearGradient(0, -19 * u, 0, -2 * u);
  glass.addColorStop(0, '#ffd9a0');
  glass.addColorStop(0.35, '#7d86b8');
  glass.addColorStop(1, '#2e3358');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -10.5 * u, 3.7 * u, 8.6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.75)';
  ctx.beginPath();
  ctx.ellipse(-1.3 * u, -14.5 * u, 1.1 * u, 4.4 * u, 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,24,40,0.85)';
  ctx.beginPath();
  ctx.arc(0, -7.5 * u, 1.9 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-2.3 * u, -6 * u, 4.6 * u, 3.4 * u);

  // Engine cowling, exhaust stubs and the blurred prop disc ahead.
  ctx.fillStyle = '#b94e26';
  ctx.beginPath();
  ctx.ellipse(0, -26.5 * u, 4.3 * u, 4.6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,240,245,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -30.5 * u, 15.5 * u, 3.1 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250,245,235,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -30.5 * u, 15.5 * u, 3.1 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  const bladeA = plane.propAngle;
  ctx.strokeStyle = 'rgba(60,44,40,0.34)';
  ctx.lineWidth = 1.7 * u * 0.6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * -14.5 * u, -30.5 * u + Math.sin(bladeA) * -2.8 * u);
  ctx.lineTo(Math.cos(bladeA) * 14.5 * u, -30.5 * u + Math.sin(bladeA) * 2.8 * u);
  ctx.stroke();
  ctx.fillStyle = '#f2d9ae';
  ctx.beginPath();
  ctx.arc(0, -30.5 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane and the fin with its rising-sun emblem.
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#ecd3a6' : '#f6e7c8';
    path(ctx, [
      [side * 1.4 * u, 21 * u], [side * 16.5 * u, 18.5 * u],
      [side * 16.5 * u, 22.5 * u], [side * 1.4 * u, 26.5 * u],
    ]);
    ctx.fill();
    ctx.fillStyle = '#e8642e';
    path(ctx, [
      [side * 13.5 * u, 19.1 * u], [side * 16.5 * u, 18.5 * u],
      [side * 16.5 * u, 22.5 * u], [side * 13.5 * u, 23 * u],
    ]);
    ctx.fill();
  }
  const fin = ctx.createLinearGradient(0, 10 * u, 0, 28 * u);
  fin.addColorStop(0, '#e8642e');
  fin.addColorStop(1, '#b94e26');
  ctx.fillStyle = fin;
  path(ctx, [[-1.1 * u, 27 * u], [-0.9 * u, 13 * u], [0.9 * u, 13 * u], [1.1 * u, 27 * u]]);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(0, 18.5 * u, 2.5 * u, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-2.5 * u, 18.2 * u, 5 * u, 0.8 * u);
  // Tail beacon.
  if ((time * 1.1) % 1 < 0.14) {
    ctx.fillStyle = '#ff5040';
    ctx.shadowColor = '#ff5040';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 27.4 * u, 1.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// One round gauge: bezel, lit face, ticks, needle, label.
function gauge(ctx, x, y, r, label, value01, text, dangerFrom = 2) {
  ctx.fillStyle = '#191423';
  ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,130,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const face = ctx.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
  face.addColorStop(0, '#3a3350');
  face.addColorStop(1, '#211c33');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const danger = i / 10 >= dangerFrom;
    ctx.strokeStyle = danger ? '#ff6a4d' : 'rgba(255,230,190,0.85)';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(value01, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255,180,90,0.8)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  ctx.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f4e3c2';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,0.9)';
  ctx.font = `700 ${Math.max(10, r * 0.3)}px "Avenir Next", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
  ctx.font = `800 ${Math.max(12, r * 0.42)}px "Avenir Next", sans-serif`;
  ctx.fillStyle = '#fff3da';
  ctx.fillText(text, x, y - r * 0.34);
}

// Artificial horizon: sky, ground, pitch ladder, fixed aircraft symbol.
function horizonGauge(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.15;
  const sky = ctx.createLinearGradient(0, -r * 1.6, 0, pitchPx);
  sky.addColorStop(0, '#46539e');
  sky.addColorStop(0.75, '#8a6aa8');
  sky.addColorStop(1, '#f2a35e');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 1.7 + pitchPx);
  ctx.fillStyle = '#6d4a33';
  ctx.fillRect(-r * 1.7, pitchPx, r * 3.4, r * 1.7);
  ctx.strokeStyle = 'rgba(255,244,214,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.7, pitchPx); ctx.lineTo(r * 1.7, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const step of [-2, -1, 1, 2]) {
    const ly = pitchPx - step * r * 0.24;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, ly); ctx.lineTo(r * 0.34, ly);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,200,130,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
}

// Cockpit view: windshield frame, glareshield, lit panel, yoke and throttle.
export function drawCockpit(ctx, w, h, plane, time) {
  // Nose and prop disc over the glareshield.
  ctx.fillStyle = 'rgba(240,240,245,0.07)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.52, w * 0.155, h * 0.145, 0, 0, Math.PI * 2);
  ctx.fill();
  const bladeA = plane.propAngle * 1.7;
  ctx.strokeStyle = 'rgba(50,38,36,0.3)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - Math.cos(bladeA) * w * 0.165, h * 0.52 - Math.sin(bladeA) * h * 0.155);
  ctx.lineTo(w / 2 + Math.cos(bladeA) * w * 0.165, h * 0.52 + Math.sin(bladeA) * h * 0.155);
  ctx.stroke();
  const nose = ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  nose.addColorStop(0, '#a8441f');
  nose.addColorStop(0.5, '#e8642e');
  nose.addColorStop(1, '#96401e');
  ctx.fillStyle = nose;
  path(ctx, [[w * 0.452, h * 0.72], [w * 0.484, h * 0.545], [w * 0.516, h * 0.545], [w * 0.548, h * 0.72]]);
  ctx.fill();

  // Panel slab with a warm instrument glow.
  const panelY = h * 0.7;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#342a4a');
  panel.addColorStop(0.14, '#241d38');
  panel.addColorStop(1, '#171226');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, panelY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.055, w, panelY + h * 0.05);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.055, w, panelY + h * 0.05);
  ctx.stroke();

  const gy = h * 0.845, gr = h * 0.082;
  horizonGauge(ctx, w * 0.5, gy, gr * 1.12, plane);
  gauge(ctx, w * 0.335, gy, gr, 'KNOTS', plane.speed / 118, String(Math.round(plane.speed * 1.94)), 0.92);
  gauge(ctx, w * 0.665, gy, gr, 'ALT FT', (plane.y * 3.281 % 10000) / 10000, String(Math.round(plane.y * 3.281)));
  gauge(ctx, w * 0.185, gy, gr * 0.92, 'HEADING', headingDegrees(plane.heading) / 360,
    `${String(Math.round(headingDegrees(plane.heading))).padStart(3, '0')}°`);
  gauge(ctx, w * 0.815, gy, gr * 0.92, 'RPM x100', 0.12 + plane.throttle * 0.8,
    String(Math.round(6 + plane.throttle * 19)), 0.94);
  gauge(ctx, w * 0.055, gy, gr * 0.8, 'FUEL', plane.fuel / 100, `${Math.round(plane.fuel)}%`, 0.0);
  gauge(ctx, w * 0.945, gy, gr * 0.8, 'DAMAGE', plane.damage / 100, `${Math.round(plane.damage)}%`, 0.55);

  // Warning lamps row.
  const lamps = [
    ['STALL', plane.stalled, '#ff5040'],
    ['GEAR', plane.gear, '#58e08a'],
    ['FLAPS', plane.flaps > 0, '#ffd98a'],
    ['FUEL LOW', plane.fuel < 18, '#ffb03c'],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const lx = w * (0.41 + i * 0.06), ly = h * 0.725;
    ctx.fillStyle = lit ? colour : 'rgba(120,105,130,0.35)';
    if (lit) { ctx.shadowColor = colour; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,232,196,0.85)';
    ctx.font = '700 10px "Avenir Next", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx, ly + 20);
  });

  // Yoke that turns and pushes with the controls, throttle quadrant at right.
  ctx.save();
  ctx.translate(w * 0.5, h * 1.02);
  ctx.rotate(plane.roll * 0.85);
  ctx.strokeStyle = '#120e20';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.085, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,140,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.085, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();
  const tqx = w * 0.735, tqy = h * 0.965;
  ctx.fillStyle = '#120e20';
  ctx.fillRect(tqx - 9, tqy - h * 0.075, 18, h * 0.085);
  ctx.fillStyle = '#e8642e';
  ctx.beginPath();
  ctx.arc(tqx, tqy - plane.throttle * h * 0.068, 11, 0, Math.PI * 2);
  ctx.fill();

  // Windshield pillars and header, riveted.
  ctx.fillStyle = '#241b38';
  path(ctx, [[0, 0], [w * 0.055, 0], [w * 0.135, h * 0.72], [0, h * 0.78]]);
  ctx.fill();
  path(ctx, [[w, 0], [w * 0.945, 0], [w * 0.865, h * 0.72], [w, h * 0.78]]);
  ctx.fill();
  path(ctx, [[0, 0], [w, 0], [w, h * 0.045], [w * 0.72, h * 0.085], [w * 0.28, h * 0.085], [0, h * 0.045]]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,215,160,0.7)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(w * (0.1 + i * 0.1), h * 0.032, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}
