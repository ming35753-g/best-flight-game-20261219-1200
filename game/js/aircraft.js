// The Emberwing herself: a sprightly single-prop courier plane.
// Arcade-honest physics — throttle, drag, gravity on the flight path, a real
// stall, flaps and gear that cost speed, fuel that runs out, and landings
// graded on sink rate, alignment and touchdown speed.

import { groundHeight, RUNWAY, clamp, lerp } from './world.js';

export const STALL_SPEED = 27;      // m/s, clean wing
export const MAX_SPEED = 118;       // m/s, flat out downhill
export const CRUISE = 62;

export function newAircraft(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: start.pitch ?? 0, roll: 0,
    speed: start.speed ?? CRUISE, throttle: start.throttle ?? 0.72,
    fuel: start.fuel ?? 100, damage: 0,
    flaps: 0, gear: true, brake: false,
    verticalSpeed: 0, gForce: 1, stalled: false, onGround: false,
    propAngle: 0, buffet: 0,
  };
}

// controls: { pitch: -1..1 (pull positive), roll: -1..1, rudder: -1..1,
//             throttleDelta: -1..1 } — already smoothed by the input layer.
export function stepAircraft(plane, controls, dt) {
  const stallAt = STALL_SPEED - plane.flaps * 6;
  const authority = clamp(plane.speed / 46, 0.25, 1.15); // controls bite with airflow
  plane.stalled = plane.speed < stallAt && !plane.onGround;

  if (!plane.onGround) {
    const targetRoll = controls.roll * 1.15;
    plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-dt * 3.4));
    // A banked wing turns the nose; rudder trims and slips.
    const turnRate = Math.tan(plane.roll) * 9.81 / Math.max(plane.speed, 24);
    plane.heading += (turnRate + controls.rudder * 0.14 * authority) * dt;
    let pitchRate = controls.pitch * 0.62 * authority;
    if (plane.stalled) pitchRate -= 0.55;                 // nose drops in the stall
    plane.pitch = clamp(plane.pitch + pitchRate * dt, -0.85, 0.72);
    if (Math.abs(controls.pitch) < 0.05 && !plane.stalled) {
      plane.pitch = lerp(plane.pitch, 0.015, 1 - Math.exp(-dt * 0.55)); // gentle trim
    }
    plane.gForce = 1 / Math.max(Math.cos(plane.roll), 0.35) + controls.pitch * 0.7;
  } else {
    plane.roll = lerp(plane.roll, 0, 1 - Math.exp(-dt * 6));
    plane.pitch = lerp(plane.pitch, 0.02, 1 - Math.exp(-dt * 5));
    plane.heading += controls.rudder * 0.35 * clamp(plane.speed / 18, 0, 1) * dt;
    plane.gForce = 1;
  }

  // Longitudinal: thrust against drag and the gravity component of the path.
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const thrust = plane.fuel > 0 ? plane.throttle * 15.5 : 0;
  const dragK = 0.00155 + plane.flaps * 0.0011 + (plane.gear ? 0.00045 : 0);
  const drag = dragK * plane.speed * plane.speed + (plane.brake && plane.onGround ? 6.5 : 0);
  const gravityAlongPath = plane.onGround ? 0 : 9.81 * Math.sin(plane.pitch);
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, 0, MAX_SPEED);
  if (plane.fuel > 0) plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.42);
  plane.propAngle += dt * (6 + plane.throttle * 46);

  // Integrate along the flight path; a stalled wing also sinks.
  const cosP = Math.cos(plane.pitch);
  const vx = Math.sin(plane.heading) * cosP * plane.speed;
  const vz = Math.cos(plane.heading) * cosP * plane.speed;
  let vy = Math.sin(plane.pitch) * plane.speed;
  if (plane.stalled) vy -= (stallAt - plane.speed) * 0.85;
  plane.verticalSpeed = vy;
  plane.x += vx * dt;
  plane.z += vz * dt;
  plane.y += vy * dt;
  plane.buffet = plane.stalled ? Math.min(1, plane.buffet + dt * 3) : Math.max(0, plane.buffet - dt * 2);

  // Ground contact: the runway forgives, the hillside does not.
  const ground = groundHeight(plane.x, plane.z);
  const gearHeight = plane.gear ? 2.6 : 1.1;
  let touchdown = null;
  if (plane.y <= ground + gearHeight) {
    const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.width / 2 + 14
      && Math.abs(plane.z - RUNWAY.z) < RUNWAY.length / 2;
    if (!plane.onGround) {
      touchdown = gradeTouchdown(plane, onRunway);
      plane.damage = clamp(plane.damage + touchdown.damage, 0, 100);
    }
    plane.y = ground + gearHeight;
    plane.onGround = true;
    if (plane.speed < 4 && plane.throttle < 0.25) plane.speed = Math.max(0, plane.speed - dt * 3);
  } else if (plane.y > ground + gearHeight + 1.5) {
    plane.onGround = false;
  }
  return touchdown;
}

// A landing is a small exam: sink, speed, alignment, surface, gear.
export function gradeTouchdown(plane, onRunway) {
  const sink = -plane.verticalSpeed;
  const aligned = Math.abs(Math.sin(plane.heading - RUNWAY.heading)) < 0.22
    || Math.abs(Math.sin(plane.heading - RUNWAY.heading - Math.PI)) < 0.22;
  let score = 100, notes = [];
  if (!onRunway) { score -= 45; notes.push('off the strip'); }
  if (!aligned && onRunway) { score -= 25; notes.push('crossed-up'); }
  if (!plane.gear) { score -= 40; notes.push('belly landing'); }
  if (sink > 2.2) { score -= (sink - 2.2) * 9; notes.push('firm arrival'); }
  if (sink > 6.5) { score -= 35; notes.push('heavy impact'); }
  if (plane.speed > 58) { score -= (plane.speed - 58) * 0.8; notes.push('hot and fast'); }
  if (Math.abs(plane.roll) > 0.3) { score -= 18; notes.push('wing low'); }
  score = clamp(Math.round(score), 0, 100);
  const damage = score >= 85 ? 0 : score >= 60 ? 6 : score >= 35 ? 22 : 55;
  const verdict = score >= 92 ? 'Greased it — barely a chirp'
    : score >= 80 ? 'A tidy touchdown'
    : score >= 60 ? 'Down, with a thump'
    : score >= 35 ? 'Rough — the airframe felt that'
    : 'A crash, more than a landing';
  return { score, damage, verdict, notes, onRunway };
}

export function altitudeAgl(plane) {
  return plane.y - groundHeight(plane.x, plane.z);
}
