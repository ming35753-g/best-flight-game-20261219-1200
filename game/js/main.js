// Emberwing — Golden Hour Courier. Entry point: input, the sortie state
// machine, particles, and the render loop that ties world, plane and HUD.

import { RINGS, groundHeight, clamp, lerp } from './world.js';
import { newAircraft, stepAircraft } from './aircraft.js';
import { SORTIES, newSortieState, crossedRing, dropScore, finalScore } from './missions.js';
import { makeCamera, drawWorld, project } from './render.js';
import { drawChasePlane, drawCockpit } from './cockpit.js';
import { drawHud } from './hud.js';
import { EngineAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const audio = new EngineAudio();

const game = {
  phase: 'briefing',           // briefing | flying | debrief
  sortieIndex: 0,
  plane: null,
  state: null,
  view: 'chase',
  paused: false,
  time: 0,
  campaignScore: 0,
  parcel: null,                // { x, y, z, vy, landed }
  particles: [],
  toastUntil: 0,
  mouse: { x: 0, y: 0, active: false },
  keys: new Set(),
  controls: { pitch: 0, roll: 0, rudder: 0, throttleDelta: 0 },
};

function toast(text, seconds = 2.6) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  game.toastUntil = game.time + seconds;
}

function startSortie(index, { briefing = true } = {}) {
  game.sortieIndex = index;
  const sortie = SORTIES[index];
  game.plane = newAircraft({ ...sortie.start, fuel: sortie.fuel });
  game.state = newSortieState(sortie);
  game.parcel = null;
  game.particles = [];
  game.paused = false;
  if (briefing) {
    game.phase = 'briefing';
    document.getElementById('brief-title').textContent = sortie.title;
    document.getElementById('brief-body').textContent = sortie.body;
    document.getElementById('brief-goal').textContent = sortie.goal;
    document.getElementById('brief-par').textContent = sortie.par
      ? `${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}` : '—';
    document.getElementById('brief-fuel').textContent = `${sortie.fuel}%`;
    document.getElementById('brief-bonus').textContent = sortie.bonus;
    document.getElementById('briefing').classList.remove('hidden');
    document.getElementById('debrief').classList.add('hidden');
  } else {
    game.phase = 'flying';
    document.getElementById('briefing').classList.add('hidden');
    document.getElementById('debrief').classList.add('hidden');
  }
}

function finishSortie(headline) {
  const { total, lines } = finalScore(game.state, game.plane);
  game.state.score = total;
  game.state.finished = true;
  game.campaignScore += total;
  game.phase = 'debrief';
  document.getElementById('debrief-title').textContent = headline;
  document.getElementById('debrief-lines').innerHTML =
    lines.map(([a, b]) => `${a} — ${b}`).join('<br>')
    + `<br>Campaign total — <b>${game.campaignScore}</b>`;
  const next = document.getElementById('next');
  next.textContent = game.sortieIndex + 1 < SORTIES.length - 1
    ? 'Next sortie' : game.sortieIndex + 1 === SORTIES.length - 1
      ? 'Free flight' : 'Fly the campaign again';
  document.getElementById('debrief').classList.remove('hidden');
}

function spawnParticles(x, y, z, count, colour, spread = 6, rise = 3) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * spread,
      vy: Math.random() * rise,
      vz: (Math.random() - 0.5) * spread,
      life: 0.9 + Math.random() * 0.9,
      colour,
    });
  }
}

// --- Input ---------------------------------------------------------------
const KEYMAP = {
  ArrowUp: 'pitchDown', ArrowDown: 'pitchUp', ArrowLeft: 'bankLeft', ArrowRight: 'bankRight',
  KeyW: 'throttleUp', KeyS: 'throttleDown', KeyA: 'rudderLeft', KeyD: 'rudderRight',
  KeyB: 'brake',
};
window.addEventListener('keydown', (event) => {
  audio.ensureStarted();
  if (KEYMAP[event.code]) { game.keys.add(KEYMAP[event.code]); event.preventDefault(); }
  if (event.repeat) return;
  const plane = game.plane;
  if (event.code === 'KeyC') {
    game.view = game.view === 'chase' ? 'cockpit' : 'chase';
    toast(game.view === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.4);
  } else if (event.code === 'KeyF' && plane) {
    plane.flaps = plane.flaps >= 1 ? 0 : plane.flaps + 0.5;
    toast(`Flaps ${Math.round(plane.flaps * 100)}%`, 1.4);
  } else if (event.code === 'KeyG' && plane) {
    plane.gear = !plane.gear;
    toast(plane.gear ? 'Gear down' : 'Gear up', 1.4);
  } else if (event.code === 'KeyP') {
    game.paused = !game.paused;
    toast(game.paused ? 'Paused' : 'Flying', 1.4);
  } else if (event.code === 'KeyR') {
    startSortie(game.sortieIndex, { briefing: false });
    toast('Sortie restarted', 1.6);
  } else if (event.code === 'KeyM') {
    toast(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  } else if (event.code === 'Space') {
    event.preventDefault();
    dropParcel();
  } else if (event.code === 'Enter' && game.phase === 'briefing') {
    launch();
  }
});
window.addEventListener('keyup', (event) => {
  if (KEYMAP[event.code]) game.keys.delete(KEYMAP[event.code]);
});
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  game.mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  game.mouse.active = true;
});
canvas.addEventListener('mousedown', () => audio.ensureStarted());
canvas.addEventListener('wheel', (event) => {
  if (game.plane) {
    game.plane.throttle = clamp(game.plane.throttle - Math.sign(event.deltaY) * 0.06, 0, 1);
  }
  event.preventDefault();
}, { passive: false });

function launch() {
  audio.ensureStarted();
  document.getElementById('briefing').classList.add('hidden');
  game.phase = 'flying';
  toast(game.state.sortie.title, 2.2);
}
document.getElementById('launch').addEventListener('click', launch);
document.getElementById('next').addEventListener('click', () => {
  const nextIndex = game.sortieIndex + 1 < SORTIES.length ? game.sortieIndex + 1 : 0;
  if (nextIndex === 0) game.campaignScore = 0;
  startSortie(nextIndex);
});

function dropParcel() {
  const { state, plane } = game;
  if (game.phase !== 'flying' || state.sortie.id !== 'mail' || state.parcelDropped) return;
  const result = dropScore(plane);
  state.parcelDropped = true;
  state.parcelScore = result.score;
  state.score += result.score;
  game.parcel = { x: plane.x, y: plane.y - 3, z: plane.z, vy: plane.verticalSpeed, landed: false };
  audio.chime(2);
  toast(result.score > 700
    ? `Parcel away — right over the town! +${result.score}`
    : `Parcel away (${result.dist} m out) +${result.score}`, 3.2);
}

function readControls(dt) {
  const k = game.keys;
  let pitch = (k.has('pitchUp') ? 1 : 0) - (k.has('pitchDown') ? 1 : 0);
  let roll = (k.has('bankRight') ? 1 : 0) - (k.has('bankLeft') ? 1 : 0);
  if (game.mouse.active && pitch === 0 && roll === 0) {
    // Mouse steers like a yoke: right banks right, down pulls the nose up.
    roll = clamp(game.mouse.x * 1.5, -1, 1);
    pitch = clamp(game.mouse.y * 1.35, -1, 1);
    if (Math.abs(roll) < 0.07) roll = 0;
    if (Math.abs(pitch) < 0.07) pitch = 0;
  }
  const c = game.controls;
  const ease = 1 - Math.exp(-dt * 7);
  c.pitch = lerp(c.pitch, pitch, ease);
  c.roll = lerp(c.roll, roll, ease);
  c.rudder = (k.has('rudderRight') ? 1 : 0) - (k.has('rudderLeft') ? 1 : 0);
  c.throttleDelta = (k.has('throttleUp') ? 1 : 0) - (k.has('throttleDown') ? 1 : 0);
  if (game.plane) game.plane.brake = k.has('brake');
  return c;
}

// --- Simulation ----------------------------------------------------------
function update(dt) {
  const { plane, state } = game;
  if (game.phase === 'briefing') {
    // Attract mode behind the briefing card: a lazy autopilot circuit.
    const targetHeading = Math.sin(game.time * 0.07) * 0.55;
    let dh = targetHeading - plane.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    stepAircraft(plane, {
      pitch: clamp((470 - plane.y) * 0.004, -0.4, 0.5),
      roll: clamp(dh * 1.6, -0.65, 0.65),
      rudder: 0, throttleDelta: clamp((0.72 - plane.throttle) * 2, -1, 1),
    }, dt);
    return;
  }
  if (game.phase !== 'flying' || game.paused) return;
  state.elapsed += dt;
  const prev = { x: plane.x, y: plane.y, z: plane.z };
  const touchdown = stepAircraft(plane, readControls(dt), dt);

  // Exhaust wisps and wingtip vapour in hard turns.
  if (Math.random() < dt * 26) {
    spawnParticles(plane.x - Math.sin(plane.heading) * 8, plane.y - 1,
      plane.z - Math.cos(plane.heading) * 8, 1, 'rgba(255,230,210,0.5)', 1.6, 0.6);
  }
  if (Math.abs(plane.roll) > 0.75 && plane.speed > 55 && Math.random() < dt * 40) {
    spawnParticles(plane.x, plane.y, plane.z, 2, 'rgba(255,250,245,0.65)', 9, 0.4);
  }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Rings in order.
  if (state.sortie.id === 'rings' && state.ringIndex < RINGS.length) {
    if (crossedRing(prev, plane, RINGS[state.ringIndex])) {
      state.ringIndex += 1;
      state.ringsHit += 1;
      state.score += 400;
      audio.chime(state.ringsHit);
      spawnParticles(plane.x, plane.y, plane.z, 42, 'rgba(255,205,110,0.95)', 16, 7);
      toast(state.ringIndex >= RINGS.length
        ? 'All eight rings — now land her on the strip!'
        : `Ring ${state.ringsHit} of ${RINGS.length}  +400`, 2.4);
    }
  }

  // The parcel falls under its little parachute.
  if (game.parcel && !game.parcel.landed) {
    const p = game.parcel;
    p.vy = Math.max(p.vy - 9.81 * dt, -7);
    p.y += p.vy * dt;
    p.x += Math.sin(game.time * 1.7) * dt * 2.2;
    if (p.y <= groundHeight(p.x, p.z) + 2) {
      p.landed = true;
      spawnParticles(p.x, p.y + 2, p.z, 26, 'rgba(255,215,150,0.9)', 8, 5);
      toast('Parcel down in the town — bring her home to the strip', 3);
    }
  }

  if (touchdown) {
    audio.thud(clamp(1 - touchdown.score / 100, 0.15, 1));
    spawnParticles(plane.x, plane.y, plane.z, touchdown.score > 70 ? 14 : 44,
      'rgba(232,210,180,0.85)', 10, 4);
    if (touchdown.score >= 35) {
      toast(`${touchdown.verdict} (${touchdown.score}/100)`, 3.2);
    }
    if (touchdown.score < 35 || plane.damage >= 100) {
      finishSortie('She is down — roughly');
      return;
    }
    state.touchdown = touchdown;
  }

  // Sortie completion: stopped on the ground after the objective.
  const objectiveDone =
    (state.sortie.id === 'rings' && state.ringsHit >= RINGS.length)
    || (state.sortie.id === 'mail' && state.parcelDropped)
    || state.sortie.id === 'landing';
  if (objectiveDone && plane.onGround && plane.speed < 3 && state.touchdown) {
    const headlines = {
      rings: 'Ring Run complete — the fair crowd roars',
      mail: 'Mail delivered before dark',
      landing: 'Home before the light went',
    };
    finishSortie(headlines[state.sortie.id] ?? 'Sortie complete');
  }
  if (plane.damage >= 100) finishSortie('The Emberwing needs the workshop');
}

// --- Frame ---------------------------------------------------------------
function drawParticles(cam) {
  for (const p of game.particles) {
    const s = project(cam, p.x, p.y, p.z);
    if (!s) continue;
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = clamp(p.life, 0, 1) * 0.8;
    ctx.beginPath();
    ctx.arc(s.x, s.y, clamp(2.4 * s.s, 1, 7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawParcel(cam) {
  const p = game.parcel;
  if (!p) return;
  const s = project(cam, p.x, p.y, p.z);
  if (!s) return;
  const u = clamp(s.s, 0.04, 2.4);
  ctx.fillStyle = '#e8642e';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - 14 * u, 15 * u, 7 * u, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,215,0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(s.x - 14 * u, s.y - 14 * u); ctx.lineTo(s.x, s.y);
  ctx.moveTo(s.x + 14 * u, s.y - 14 * u); ctx.lineTo(s.x, s.y);
  ctx.stroke();
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(s.x - 5 * u, s.y, 10 * u, 8 * u);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - (frame.last ?? now)) / 1000, 0, 0.05);
  frame.last = now;
  if (!game.paused) {
    game.time += dt;
    update(dt);
  }
  const cam = makeCamera(game.plane, game.view, W, H);
  drawWorld(ctx, W, H, cam, game.plane, game.state, game.time);
  drawParcel(cam);
  drawParticles(cam);
  if (game.view === 'cockpit') drawCockpit(ctx, W, H, game.plane, game.time);
  else drawChasePlane(ctx, W, H, game.plane, game.time);
  if (game.phase === 'flying') drawHud(ctx, W, H, game.plane, game.state, game.view, game.time);
  if (game.time > game.toastUntil) document.getElementById('toast').classList.add('hidden');
  audio.update(game.plane, game.phase === 'flying' && !game.paused);
}

// Photo mode for the maker's screenshots: ?shot=cover|cockpit|rings|landing
// stages a deterministic moment of real gameplay (also a nice demo link).
function stageShot(name) {
  const scenes = {
    cover: { sortie: 0, view: 'chase', ringIndex: 1,
      plane: { x: -705, y: 505, z: 2560, heading: -0.36, pitch: 0.03, roll: -0.3, speed: 68, throttle: 0.78, gear: false } },
    rings: { sortie: 0, view: 'chase', ringIndex: 3,
      plane: { x: -980, y: 700, z: 5280, heading: 0.38, pitch: 0.06, roll: 0.42, speed: 72, throttle: 0.82, gear: false } },
    cockpit: { sortie: 2, view: 'cockpit', ringIndex: 0,
      plane: { x: 310, y: 300, z: -1520, heading: -0.19, pitch: -0.035, roll: 0.1, speed: 47, throttle: 0.34, gear: true, flaps: 1 } },
    landing: { sortie: 2, view: 'chase', ringIndex: 0,
      plane: { x: 540, y: 292, z: -1620, heading: -0.31, pitch: -0.04, roll: -0.16, speed: 44, throttle: 0.3, gear: true, flaps: 1 } },
  };
  const scene = scenes[name];
  if (!scene) return false;
  startSortie(scene.sortie, { briefing: false });
  Object.assign(game.plane, scene.plane);
  game.state.ringIndex = scene.ringIndex;
  game.state.ringsHit = scene.ringIndex;
  game.state.score = scene.ringIndex * 400;
  game.state.elapsed = 47;
  game.view = scene.view;
  game.time = 12.4;
  // Freeze the staged instant; the render loop still draws every frame.
  game.paused = true;
  return true;
}

const shot = new URLSearchParams(location.search).get('shot');
if (!stageShot(shot)) startSortie(0);
requestAnimationFrame(frame);
