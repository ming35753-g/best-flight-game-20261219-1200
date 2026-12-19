// Three sorties over the valley, each a different kind of flying:
// thread the rings, drop the mail over the town, then bring her home
// onto the strip before the light goes. Free flight after the campaign.

import { RINGS, DROP_ZONE, RUNWAY } from './world.js';

export const SORTIES = [
  {
    id: 'rings',
    title: 'Sortie 1 — Ring Run',
    body: 'The valley fair opens at dusk and the Emberwing is the headline act. '
      + 'Thread all eight sky-rings in order, north up the river and home over the strip. '
      + 'Gold is next; the guide arrow keeps you honest.',
    goal: '8 rings in order', par: 195, fuel: 100, bonus: 'Clean lines',
    start: { x: 0, y: 420, z: -1350, heading: 0, speed: 64, throttle: 0.74 },
  },
  {
    id: 'mail',
    title: 'Sortie 2 — The Evening Mail',
    body: 'One parcel, one town, no second chances on the drop. Carry the mail '
      + 'north-west to the riverside town and release it inside the glowing '
      + 'circle — low and slow scores, high and fast scatters the post.',
    goal: 'Drop in the circle', par: 130, fuel: 78, bonus: 'Low & slow',
    start: { x: 0, y: 430, z: -1350, heading: 0, speed: 64, throttle: 0.74 },
  },
  {
    id: 'landing',
    title: 'Sortie 3 — Bring Her Home',
    body: 'Fuel is thin and the sun is on the ridge. You are south of the field, '
      + 'high and fast: manage the energy, line up on the lit strip, gear down, '
      + 'flaps out, and grease her on before the tank sighs empty.',
    goal: 'Land & stop', par: 170, fuel: 34, bonus: 'Soft touchdown',
    start: { x: 900, y: 980, z: -5200, heading: -0.16, speed: 88, throttle: 0.42 },
  },
  {
    id: 'free',
    title: 'Free Flight — Valley of the Long Light',
    body: 'The mail is delivered and the light is yours. Rings, river, town and '
      + 'strip are all still out there; fly her like you stole the sunset.',
    goal: 'Your call', par: 0, fuel: 100, bonus: 'Style',
    start: { x: 0, y: 460, z: -1350, heading: 0, speed: 66, throttle: 0.74 },
  },
];

export function newSortieState(sortie) {
  return {
    sortie, startedAt: 0, elapsed: 0, finished: false,
    ringIndex: 0, ringsHit: 0, parcelDropped: false, parcelScore: 0,
    touchdown: null, score: 0, lines: [],
  };
}

// Did the plane cross the ring plane inside the hoop this step?
export function crossedRing(prev, plane, ring) {
  const nx = Math.sin(ring.heading), nz = Math.cos(ring.heading);
  const before = (prev.x - ring.x) * nx + (prev.z - ring.z) * nz;
  const after = (plane.x - ring.x) * nx + (plane.z - ring.z) * nz;
  if (before === 0 || Math.sign(before) === Math.sign(after)) return false;
  const t = before / (before - after);
  const cx = prev.x + (plane.x - prev.x) * t;
  const cy = prev.y + (plane.y - prev.y) * t;
  const cz = prev.z + (plane.z - prev.z) * t;
  const dist = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  return dist < ring.r;
}

export function dropScore(plane) {
  const dist = Math.hypot(plane.x - DROP_ZONE.x, plane.z - DROP_ZONE.z);
  const agl = plane.y - 128;
  let score = 1000 - dist * 1.6 - Math.max(0, agl - 160) * 0.9 - Math.max(0, plane.speed - 46) * 7;
  if (dist > DROP_ZONE.radius) score = Math.min(score, 180);
  return { score: Math.max(0, Math.round(score)), dist: Math.round(dist), agl: Math.round(agl) };
}

export function finalScore(state, plane) {
  const lines = [];
  let total = 0;
  if (state.sortie.id === 'rings') {
    total += state.ringsHit * 400;
    lines.push(['Rings threaded', `${state.ringsHit} / ${RINGS.length} · <b>${state.ringsHit * 400}</b>`]);
  }
  if (state.sortie.id === 'mail') {
    total += state.parcelScore;
    lines.push(['Parcel drop', `<b>${state.parcelScore}</b>`]);
  }
  if (state.touchdown) {
    const landingPts = state.touchdown.score * 6;
    total += landingPts;
    lines.push([state.touchdown.verdict, `<b>${landingPts}</b>`]);
  }
  if (state.sortie.par > 0) {
    const timeBonus = Math.max(0, Math.round((state.sortie.par - state.elapsed) * 6));
    total += timeBonus;
    lines.push([`Time ${formatTime(state.elapsed)} (par ${formatTime(state.sortie.par)})`, `<b>+${timeBonus}</b>`]);
  }
  const fuelBonus = Math.round(plane.fuel * 2);
  total += fuelBonus;
  lines.push([`Fuel remaining ${Math.round(plane.fuel)}%`, `<b>+${fuelBonus}</b>`]);
  const damagePenalty = Math.round(plane.damage * 8);
  total -= damagePenalty;
  if (damagePenalty) lines.push([`Airframe damage ${Math.round(plane.damage)}%`, `<b>−${damagePenalty}</b>`]);
  lines.push(['Sortie score', `<b>${Math.max(0, total)}</b>`]);
  return { total: Math.max(0, total), lines };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export { RINGS, RUNWAY };
