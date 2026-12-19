// Rendering the valley: a hand-rolled 3D projection on a 2D canvas.
// Golden-hour sky, painter-sorted heightfield terrain with patchwork fields
// and a glinting river, the lit runway, sky-rings, town and pine slopes.

import {
  groundHeight, isWater, riverCentreX, RINGS, RUNWAY, DROP_ZONE,
  HOUSES, TREES, CLOUDS, SUN, clamp, lerp,
} from './world.js';

const FOG = [238, 158, 110];
const FIELD_TONES = [
  [116, 158, 74], [146, 176, 82], [196, 168, 84], [104, 142, 66],
  [214, 186, 96], [128, 164, 92], [172, 150, 78],
];
function mix(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}
function cellHash(ix, iz) {
  let n = (ix * 2654435761 ^ iz * 40503) | 0;
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967295;
}

// Camera basis from heading/pitch/roll; chase damps pitch and roll so the
// horizon stays readable while the plane dances in front of it.
export function makeCamera(plane, mode, width, height) {
  const chase = mode !== 'cockpit';
  const pitch = chase ? plane.pitch * 0.52 + 0.045 : plane.pitch;
  const roll = chase ? plane.roll * 0.42 : plane.roll * 0.92;
  const h = plane.heading;
  const fwd = [Math.sin(h) * Math.cos(pitch), Math.sin(pitch), Math.cos(h) * Math.cos(pitch)];
  let right = [Math.cos(h), 0, -Math.sin(h)];
  let up = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = right.map((v, i) => v * cr - up[i] * sr);
  const u2 = right.map((v, i) => v * sr + up[i] * cr);
  right = r2; up = u2;
  const back = chase ? 30 : -1.5;
  const lift = chase ? 8.5 : 1.6;
  const pos = [
    plane.x - Math.sin(h) * back,
    plane.y + lift,
    plane.z - Math.cos(h) * back,
  ];
  return {
    pos, fwd, right, up,
    cx: width / 2, cy: height * (chase ? 0.455 : 0.5),
    focal: height * 1.08, heading: h,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  const zc = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (zc < 2) return null;
  const xc = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const yc = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: cam.cx + (xc / zc) * cam.focal, y: cam.cy - (yc / zc) * cam.focal, z: zc, s: cam.focal / zc };
}

function drawSky(ctx, w, h, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, '#2c3566');
  grad.addColorStop(0.34, '#6a4a7d');
  grad.addColorStop(0.58, '#c65f6e');
  grad.addColorStop(0.8, '#f28a52');
  grad.addColorStop(1, '#ffc06a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Early stars in the indigo band.
  ctx.fillStyle = 'rgba(255,244,214,0.75)';
  for (let i = 0; i < 70; i++) {
    const sx = cellHash(i, 91) * w, sy = cellHash(i, 57) * h * 0.3;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / (h * 0.32));
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  // The sun itself, low over the western ridge, with a fat warm halo.
  const sunDir = [
    Math.sin(SUN.azimuth) * Math.cos(SUN.elevation),
    Math.sin(SUN.elevation),
    Math.cos(SUN.azimuth) * Math.cos(SUN.elevation),
  ];
  const sp = project(cam,
    cam.pos[0] + sunDir[0] * 9000, cam.pos[1] + sunDir[1] * 9000, cam.pos[2] + sunDir[2] * 9000);
  if (sp) {
    const halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, h * 0.62);
    halo.addColorStop(0, 'rgba(255,214,140,0.95)');
    halo.addColorStop(0.12, 'rgba(255,170,90,0.55)');
    halo.addColorStop(0.45, 'rgba(244,120,80,0.18)');
    halo.addColorStop(1, 'rgba(244,120,80,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, h * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3cf';
    ctx.fill();
  }
  // Clouds: flat-bottomed puffs lit pink from beneath.
  const clouds = CLOUDS
    .map((c) => ({ c, p: project(cam, c.x, c.y, c.z) }))
    .filter((e) => e.p && e.p.z < 16000)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of clouds) {
    const wdt = c.s * p.s;
    if (wdt < 14 || p.x < -wdt || p.x > w + wdt) continue;
    for (let i = 0; i < c.puff; i++) {
      const ox = (cellHash(i, c.seed | 0) - 0.5) * wdt * 0.85;
      const oy = (cellHash(i, 31 + (c.seed | 0)) - 0.5) * wdt * 0.16;
      const r = wdt * (0.2 + cellHash(i, 77) * 0.16);
      ctx.save();
      ctx.translate(p.x + ox, p.y + oy);
      ctx.scale(1.9, 0.42);
      const g = ctx.createRadialGradient(0, -r * 0.3, r * 0.08, 0, 0, r);
      g.addColorStop(0, 'rgba(255,230,205,0.52)');
      g.addColorStop(0.62, 'rgba(247,165,145,0.3)');
      g.addColorStop(1, 'rgba(214,110,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function terrainColour(x, z, hgt, slope, sunFace) {
  let base;
  if (isWater(x, z, hgt)) {
    const glint = Math.max(0, Math.sin(z * 0.045 + x * 0.11)) ** 6;
    base = mix([52, 104, 138], [255, 176, 96], 0.34 + glint * 0.55);
  } else if (hgt < 265 && slope < 0.16) {
    const cell = FIELD_TONES[(cellHash(Math.floor(x / 330), Math.floor(z / 330)) * FIELD_TONES.length) | 0];
    const furrow = 0.95 + 0.05 * Math.sin((x + z) * 0.14);
    base = cell.map((v) => v * furrow);
  } else if (hgt < 640) {
    base = mix([84, 130, 70], [54, 100, 64], clamp((hgt - 265) / 375, 0, 1));
  } else if (hgt < 1020) {
    base = mix([60, 96, 68], [104, 92, 96], clamp((hgt - 640) / 380, 0, 1));
  } else if (hgt < 1320) {
    base = mix([108, 94, 98], [164, 138, 140], clamp((hgt - 1020) / 300, 0, 1));
  } else {
    base = mix([186, 162, 166], [255, 238, 226], clamp((hgt - 1320) / 420, 0, 1));
  }
  const light = clamp(0.74 + sunFace * 0.5, 0.56, 1.14);
  const warmed = [base[0] * light * 1.04, base[1] * light * 0.97, base[2] * light * 0.9];
  return warmed;
}

function drawTerrain(ctx, w, h, cam, plane) {
  const rows = [];
  let dist = -70;
  while (dist < 11500) { rows.push(dist); dist = dist < 300 ? dist + 36 : dist * 1.13 + 22; }
  const cols = 45;
  const fwdH = [Math.sin(cam.heading), Math.cos(cam.heading)];
  const rightH = [Math.cos(cam.heading), -Math.sin(cam.heading)];
  const sunH = [Math.sin(SUN.azimuth), Math.cos(SUN.azimuth)];
  const grid = rows.map((d) => {
    const half = d * 1.02 + 260;
    const row = [];
    for (let i = 0; i < cols; i++) {
      const lat = (i / (cols - 1) * 2 - 1) * half;
      const x = plane.x + fwdH[0] * d + rightH[0] * lat;
      const z = plane.z + fwdH[1] * d + rightH[1] * lat;
      const y = groundHeight(x, z);
      row.push({ x, y, z, p: project(cam, x, y, z) });
    }
    return row;
  });
  // Painter: far rows first.
  for (let r = grid.length - 2; r >= 0; r--) {
    const near = grid[r], far = grid[r + 1];
    const dMid = rows[r];
    const fogT = clamp(1 - Math.exp(-Math.max(dMid, 0) / 8200), 0, 0.8);
    for (let c = 0; c < cols - 1; c++) {
      const a = near[c], b = near[c + 1], e = far[c + 1], f = far[c];
      if (!a.p || !b.p || !e.p || !f.p) continue;
      if (a.p.y > h + 80 && b.p.y > h + 80 && e.p.y > h + 80) continue;
      const cx = (a.x + e.x) / 2, cz = (a.z + e.z) / 2, ch = (a.y + b.y + e.y + f.y) / 4;
      const slope = Math.abs(b.y - a.y) / Math.max(30, Math.hypot(b.x - a.x, b.z - a.z))
        + Math.abs(f.y - a.y) / Math.max(30, Math.hypot(f.x - a.x, f.z - a.z));
      const gradX = (b.y - a.y), gradZ = (f.y - a.y);
      const sunFace = clamp(-(gradX * sunH[0] + gradZ * sunH[1]) / 90, -0.6, 0.6);
      let colour = terrainColour(cx, cz, ch, slope, sunFace);
      colour = mix(colour, FOG, fogT);
      ctx.fillStyle = css(colour);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y); ctx.lineTo(f.p.x, f.p.y);
      ctx.closePath();
      ctx.fill();
      // A hairline of the same colour kills seams between quads.
      ctx.strokeStyle = css(colour);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function quad(ctx, cam, pts, fill) {
  const ps = pts.map(([x, y, z]) => project(cam, x, y, z));
  if (ps.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ps.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  return ps;
}

function drawRunway(ctx, cam, time) {
  const { x, z, length, width, elevation } = RUNWAY;
  const y = elevation + 1.2, hw = width / 2, hl = length / 2;
  // Apron and strip.
  quad(ctx, cam, [[x - hw - 46, y - 0.4, z - hl - 60], [x + hw + 130, y - 0.4, z - hl - 60],
    [x + hw + 130, y - 0.4, z + hl + 60], [x - hw - 46, y - 0.4, z + hl + 60]], '#8a7a68');
  quad(ctx, cam, [[x - hw, y, z - hl], [x + hw, y, z - hl], [x + hw, y, z + hl], [x - hw, y, z + hl]], '#3d3a44');
  // Threshold piano keys at both ends.
  for (const end of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const bx = x - hw + 6 + i * ((width - 12) / 6);
      const bz = z + end * (hl - 46);
      quad(ctx, cam, [[bx, y + 0.3, bz], [bx + 6.5, y + 0.3, bz],
        [bx + 6.5, y + 0.3, bz + end * 40], [bx, y + 0.3, bz + end * 40]], '#f4ead2');
    }
  }
  // Centreline dashes and edge lines.
  for (let d = -hl + 90; d < hl - 90; d += 92) {
    quad(ctx, cam, [[x - 1.6, y + 0.3, z + d], [x + 1.6, y + 0.3, z + d],
      [x + 1.6, y + 0.3, z + d + 46], [x - 1.6, y + 0.3, z + d + 46]], '#ffe9bd');
  }
  for (const side of [-1, 1]) {
    quad(ctx, cam, [[x + side * (hw - 2.4), y + 0.25, z - hl], [x + side * hw, y + 0.25, z - hl],
      [x + side * hw, y + 0.25, z + hl], [x + side * (hw - 2.4), y + 0.25, z + hl]], '#f7e3b8');
  }
  // Edge lights and a sequenced approach rabbit, all lit for dusk.
  for (let d = -hl; d <= hl; d += 125) {
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (hw + 7), y + 2, z + d);
      if (!p) continue;
      const r = clamp(2.6 * p.s, 1.2, 5);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      glow.addColorStop(0, 'rgba(255,214,140,0.95)');
      glow.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 7; i++) {
    const flash = (time * 1.6 + i * 0.14) % 1 < 0.16;
    const p = project(cam, x, y + 2, z - hl - 60 - i * 85);
    if (!p) continue;
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(255,220,170,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.s, 1.4, 6), 0, Math.PI * 2); ctx.fill();
  }
  // Hangar and windsock beside the apron.
  const hx = x + hw + 92, hz = z - 260;
  quad(ctx, cam, [[hx - 42, y, hz], [hx + 42, y, hz], [hx + 42, y + 30, hz], [hx - 42, y + 30, hz]], '#7a4a3a');
  quad(ctx, cam, [[hx - 48, y + 30, hz - 6], [hx + 48, y + 30, hz - 6], [hx, y + 52, hz - 6]], '#5d3a34');
  const sock = project(cam, x - hw - 34, y + 26, z - 420);
  const sockBase = project(cam, x - hw - 34, y, z - 420);
  if (sock && sockBase) {
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - 4);
    ctx.lineTo(sock.x + 26 * sock.s * 8, sock.y + 2 + Math.sin(time * 3) * 2);
    ctx.lineTo(sock.x, sock.y + 5);
    ctx.closePath(); ctx.fill();
  }
}

function drawTownAndTrees(ctx, cam, plane) {
  const houses = HOUSES
    .map((house) => ({ house, d: Math.hypot(house.x - plane.x, house.z - plane.z) }))
    .filter((e) => e.d < 4600)
    .sort((a, b) => b.d - a.d);
  for (const { house } of houses) {
    const c = Math.cos(house.rot), s = Math.sin(house.rot);
    const corner = (lx, lz, ly) => [
      house.x + lx * c - lz * s, house.y + ly, house.z + lx * s + lz * c,
    ];
    const hw = house.w / 2, hd = house.d / 2;
    quad(ctx, cam, [corner(-hw, -hd, 0), corner(hw, -hd, 0), corner(hw, -hd, house.h), corner(-hw, -hd, house.h)], house.wall);
    quad(ctx, cam, [corner(hw, -hd, 0), corner(hw, hd, 0), corner(hw, hd, house.h), corner(hw, -hd, house.h)], shade(house.wall, 0.78));
    quad(ctx, cam, [corner(-hw - 3, -hd - 3, house.h), corner(hw + 3, -hd - 3, house.h),
      corner(hw + 3, hd + 3, house.h + house.h * 0.42), corner(-hw - 3, hd + 3, house.h + house.h * 0.42)], house.roof);
    const win = project(cam, house.x, house.y + house.h * 0.55, house.z - hd - 1);
    if (win && win.z < 2400) {
      ctx.fillStyle = 'rgba(255,205,110,0.95)';
      const r = clamp(2.2 * win.s, 0.8, 3.4);
      ctx.fillRect(win.x - r, win.y - r, r * 2, r * 2.4);
    }
  }
  const trees = TREES
    .map((tree) => ({ tree, d: Math.hypot(tree.x - plane.x, tree.z - plane.z) }))
    .filter((e) => e.d < 3400 && e.d > 40)
    .sort((a, b) => b.d - a.d);
  for (const { tree } of trees) {
    const base = project(cam, tree.x, tree.y, tree.z);
    const tip = project(cam, tree.x, tree.y + tree.s, tree.z);
    if (!base || !tip) continue;
    const halfW = Math.max(1.2, tree.s * 0.34 * base.s);
    const tone = 0.75 + tree.tone * 0.5;
    ctx.fillStyle = `rgb(${(38 * tone) | 0},${(84 * tone) | 0},${(52 * tone) | 0})`;
    ctx.beginPath();
    ctx.moveTo(base.x - halfW, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(base.x + halfW, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,166,92,0.35)';
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(base.x + halfW, base.y);
    ctx.lineTo(base.x + halfW * 0.25, base.y);
    ctx.closePath(); ctx.fill();
  }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${((n >> 16) * f) | 0},${(((n >> 8) & 255) * f) | 0},${((n & 255) * f) | 0})`;
}

function drawRings(ctx, cam, state, time) {
  const showRings = !state || state.sortie.id === 'rings' || state.sortie.id === 'free';
  if (showRings) RINGS.forEach((ring, i) => {
    const isNext = state && state.sortie.id === 'rings' && i === state.ringIndex && !state.finished;
    const done = state && state.sortie.id === 'rings' && i < state.ringIndex;
    const centre = project(cam, ring.x, ring.y, ring.z);
    if (!centre || centre.z > 9000) return;
    // Guide beam for the next ring: a column of light you can steer by.
    if (isNext) {
      const ground = project(cam, ring.x, groundHeight(ring.x, ring.z), ring.z);
      if (ground) {
        const beam = ctx.createLinearGradient(0, centre.y, 0, ground.y);
        beam.addColorStop(0, 'rgba(255,205,110,0.2)');
        beam.addColorStop(1, 'rgba(255,160,80,0.01)');
        ctx.fillStyle = beam;
        const bw = Math.max(2, ring.r * 0.07 * centre.s);
        ctx.fillRect(centre.x - bw, centre.y, bw * 2, ground.y - centre.y);
      }
    }
    const nx = Math.cos(ring.heading), nz = -Math.sin(ring.heading);
    const pts = [];
    for (let k = 0; k <= 44; k++) {
      const a = (k / 44) * Math.PI * 2;
      const px = ring.x + nx * Math.cos(a) * ring.r;
      const pz = ring.z + nz * Math.cos(a) * ring.r;
      const py = ring.y + Math.sin(a) * ring.r;
      pts.push(project(cam, px, py, pz));
    }
    if (pts.some((p) => !p)) return;
    const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.16 : 1;
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    if (isNext) {
      ctx.fillStyle = 'rgba(255,196,96,0.13)';
      ctx.fill();
    }
    ctx.strokeStyle = done ? 'rgba(150,220,170,0.4)'
      : isNext ? 'rgba(255,205,96,0.98)' : 'rgba(110,225,220,0.66)';
    ctx.lineWidth = clamp((isNext ? 7.5 : 4.5) * centre.s * pulse, 2, 13);
    ctx.shadowColor = isNext ? 'rgba(255,170,60,0.9)' : 'rgba(80,200,210,0.7)';
    ctx.shadowBlur = isNext ? 22 : 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Cardinal lamps on the hoop.
    for (let k = 0; k < 8; k++) {
      const p = pts[k * 5 + 2];
      ctx.fillStyle = isNext ? '#fff0c8' : 'rgba(200,250,248,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(2.6 * centre.s, 1.2, 5), 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // The mail drop circle over the town.
  if (state && state.sortie.id === 'mail' && !state.parcelDropped) {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const x = DROP_ZONE.x + Math.cos(a) * DROP_ZONE.radius;
      const z = DROP_ZONE.z + Math.sin(a) * DROP_ZONE.radius;
      pts.push(project(cam, x, groundHeight(x, z) + 6, z));
    }
    if (!pts.some((p) => !p)) {
      ctx.beginPath();
      pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,205,110,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,205,96,0.95)';
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = -time * 60;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

export function drawWorld(ctx, w, h, cam, plane, state, time) {
  drawSky(ctx, w, h, cam, time);
  drawTerrain(ctx, w, h, cam, plane);
  drawRunway(ctx, cam, time);
  drawTownAndTrees(ctx, cam, plane);
  drawRings(ctx, cam, state, time);
  void riverCentreX;
}
