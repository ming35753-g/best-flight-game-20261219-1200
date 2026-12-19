// The valley of the long light: one analytic heightfield, a winding river,
// patchwork fields, a riverside town, one runway and a course of sky-rings.
// Everything is a pure function of (x, z) so the world is identical every run.

export const SUN = { azimuth: -0.62, elevation: 0.16 }; // low in the west-northwest
export const RUNWAY = { x: 0, z: 0, heading: 0, length: 1500, width: 64, elevation: 118 };
export const TOWN = { x: -1150, z: 3400, radius: 620 };
export const DROP_ZONE = { x: -1150, z: 3400, radius: 330 };

// Deterministic hash noise: value noise from integer lattice points.
function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const u = smooth(fx), v = smooth(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, octaves) {
  let sum = 0, amp = 0.55, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    norm += amp; amp *= 0.5; freq *= 2.13;
  }
  return sum / norm;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// The river meanders down the valley floor; its centre line is a sine braid.
export function riverCentreX(z) {
  return -950 + Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.00135 + 1.7) * 190;
}

// Height in metres. Valley floor near z-axis, ridge walls east and west,
// a high snow shoulder far north, carved river, flattened airfield bench.
export function groundHeight(x, z) {
  const valley = Math.pow(clamp(Math.abs(x + 500) / 5800, 0, 1.6), 2.3);
  let h = 96 + valley * 1250;
  h += fbm(x * 0.00016 + 7.3, z * 0.00016 - 2.1, 4) * (130 + valley * 680);
  h += fbm(x * 0.0011, z * 0.0011, 3) * 34;
  const north = clamp((z - 9000) / 7000, 0, 1);
  h += north * north * 900;
  const south = clamp((-z - 7000) / 7000, 0, 1);
  h += south * south * 520;
  // Carve the river channel into the valley floor.
  const riverDist = Math.abs(x - riverCentreX(z));
  const channel = Math.exp(-(riverDist * riverDist) / (2 * 150 * 150));
  h = lerp(h, 84, channel * 0.92);
  // Flatten the airfield bench and the town terrace.
  const bench = Math.exp(-(((x - RUNWAY.x) / 980) ** 2 + ((z - RUNWAY.z) / 1500) ** 2));
  h = lerp(h, RUNWAY.elevation, clamp(bench * 1.35, 0, 1));
  const terrace = Math.exp(-(((x - TOWN.x) / 900) ** 2 + ((z - TOWN.z) / 900) ** 2));
  h = lerp(h, 128, clamp(terrace * 1.2, 0, 1) * 0.85);
  return h;
}

export function isWater(x, z, h) {
  return h < 92 && Math.abs(x - riverCentreX(z)) < 210;
}

// Eight rings threading the valley north, then home over the runway.
// heading is the direction of travel through the ring (radians, 0 = north).
export const RINGS = [
  { x: -260, z: 1750, y: 430, r: 95, heading: -0.12 },
  { x: -880, z: 3050, y: 520, r: 90, heading: -0.34 },
  { x: -1420, z: 4450, y: 640, r: 88, heading: -0.18 },
  { x: -620, z: 5850, y: 760, r: 86, heading: 0.42 },
  { x: 420, z: 6900, y: 700, r: 84, heading: 0.55 },
  { x: 980, z: 5450, y: 560, r: 86, heading: 2.75 },
  { x: 640, z: 3600, y: 470, r: 90, heading: 3.02 },
  { x: 60, z: 1650, y: 400, r: 96, heading: 3.12 },
];

// Seeded scatter: pines on the slopes, houses in the town, clouds aloft.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const TREES = (() => {
  const rnd = seededRandom(20261219);
  const out = [];
  for (let i = 0; i < 2600 && out.length < 1500; i++) {
    const x = -6500 + rnd() * 13000, z = -4500 + rnd() * 14500;
    const h = groundHeight(x, z);
    if (h < 150 || h > 980) continue;
    if (Math.abs(x) < 260 && Math.abs(z) < 1150) continue; // keep the strip clear
    out.push({ x, z, y: h, s: 13 + rnd() * 17, tone: rnd() });
  }
  return out;
})();
export const HOUSES = (() => {
  const rnd = seededRandom(777001);
  const out = [];
  const roofs = ['#b5523c', '#8f4438', '#c46a44', '#7d5a4a', '#a34a52'];
  const walls = ['#f2dfc2', '#e8cfb0', '#f6ead2', '#e2c9a4'];
  for (let i = 0; i < 130; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * TOWN.radius;
    const x = TOWN.x + Math.cos(a) * d, z = TOWN.z + Math.sin(a) * d * 0.8;
    if (Math.abs(x - riverCentreX(z)) < 190) continue;
    out.push({
      x, z, y: groundHeight(x, z), w: 26 + rnd() * 30, d: 22 + rnd() * 26,
      h: 15 + rnd() * 22, rot: rnd() * Math.PI,
      roof: roofs[(rnd() * roofs.length) | 0], wall: walls[(rnd() * walls.length) | 0],
    });
  }
  return out;
})();
export const CLOUDS = (() => {
  const rnd = seededRandom(424242);
  const out = [];
  for (let i = 0; i < 46; i++) {
    out.push({
      x: -9000 + rnd() * 18000, z: -5000 + rnd() * 19000,
      y: 1250 + rnd() * 950, s: 420 + rnd() * 900, puff: 3 + (rnd() * 4 | 0), seed: rnd() * 10,
    });
  }
  return out;
})();

// Compass helpers shared by HUD, physics and the ring guide.
export function headingDegrees(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function compassPoint(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(deg / 45) % 8];
}
export { clamp, lerp };
