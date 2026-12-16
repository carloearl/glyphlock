import { upgradeRank } from '../vehicleUpgrades.js';

import * as THREE from 'three';

/*
 * Skyline Sprint: a hover-bike race around a canyon loop under the eclipse.
 * This file is the pure part (track, bike physics, rival pilots, standings) so it can be
 * tested without a screen. Positions along the track are kept as distance travelled `s`
 * (it keeps counting up across laps) and side offset `d` from the centre line.
 */

export const LAPS = 3;
export const HALF_WIDTH = 7.5;
export const TOP_SPEED = 58;
export const BOOST_SPEED = 80;
const ACCEL = 24;
const TURN_RATE = 1.7;
const SAMPLES = 1400;

// A loop of canyon road: long straights, a hairpin, an S-bend and a sweeping climb.
const POINTS = [
  [0, 0, 0],
  [0, 0, -160],
  [30, 6, -260],
  [120, 14, -300],
  [200, 10, -250],
  [215, 4, -170],
  [170, 0, -120],
  [175, 2, -50],
  [240, 8, 10],
  [250, 12, 110],
  [180, 8, 170],
  [90, 2, 150],
  [40, 0, 90],
];

export function buildTrack(points = POINTS) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
  const pos = [];
  const tan = [];
  const side = [];
  const dist = [0];
  for (let i = 0; i < SAMPLES; i += 1) {
    const u = i / SAMPLES;
    pos.push(curve.getPointAt(u));
    const t = curve.getTangentAt(u);
    tan.push(t);
    side.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
    if (i) dist.push(dist[i - 1] + pos[i].distanceTo(pos[i - 1]));
  }
  const length = dist[SAMPLES - 1] + pos[0].distanceTo(pos[SAMPLES - 1]);
  // Signed curvature on the ground plane: how fast the heading turns per metre.
  const curv = pos.map((_, i) => {
    const a = tan[(i - 3 + SAMPLES) % SAMPLES];
    const b = tan[(i + 3) % SAMPLES];
    const ang = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);
    const span = (length / SAMPLES) * 6;
    return ang / span;
  });
  // Boost pads on the long straights, alternating sides.
  const pads = [0.06, 0.13, 0.42, 0.55, 0.78].map((f, i) => ({ s: f * length, d: i % 2 ? 3.5 : -3.5, half: 2.6 }));
  return { curve, pos, tan, side, dist, curv, length, pads, samples: SAMPLES };
}

function indexAt(track, s) {
  const m = ((s % track.length) + track.length) % track.length;
  return Math.min(track.samples - 1, Math.floor((m / track.length) * track.samples));
}

/** World position, forward and side vectors for a point on the track. */
export function frameAt(track, s, d = 0) {
  const i = indexAt(track, s);
  const j = (i + 1) % track.samples;
  const m = ((s % track.length) + track.length) % track.length;
  const f = (m / track.length) * track.samples - i;
  const p = track.pos[i].clone().lerp(track.pos[j], Math.min(1, Math.max(0, f)));
  const t = track.tan[i].clone().lerp(track.tan[j], f).normalize();
  const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
  p.addScaledVector(n, d);
  return { pos: p, tan: t, side: n };
}

export function curvatureAt(track, s) {
  return track.curv[indexAt(track, s)];
}

export function makeRacer({ id, name, color, slot = 0, ai = false, skill = 1, tuning = {} }) {
  // Grid: two columns, staggered back from the line.
  const row = Math.floor(slot / 2);
  return {
    id,
    name,
    color,
    ai,
    skill,
    s: -6 - row * 9,
    d: slot % 2 ? 2.8 : -2.8,
    v: 0,
    heading: 0,
    steer: 0,
    boost: 0.35,
    motor: upgradeRank(tuning, 'motor'),
    cell: upgradeRank(tuning, 'cell'),
    gyro: upgradeRank(tuning, 'gyro'),
    boosting: false,
    padTime: 0,
    scrape: 0,
    lapTimes: [],
    lapStart: 0,
    finished: false,
    finishTime: 0,
  };
}

/**
 * Moves one bike forward by dt. input: { steer: -1..1 (left negative), boost: bool }.
 * assist (0..1) quietly turns the bike with the road so touch steering stays fair.
 */
export function stepRacer(r, input, dt, track, { assist = 0, clock = 0, speedScale = 1 } = {}) {
  if (r.finished) {
    r.v = Math.max(18, r.v - 20 * dt);
    r.s += r.v * dt;
    r.heading *= 0.95;
    return r;
  }
  const k = curvatureAt(track, r.s);
  const steer = Math.max(-1, Math.min(1, input.steer || 0));
  r.steer += (steer - r.steer) * Math.min(1, dt * 10);

  // Boost: a pad fires it straight away, the button spends the meter.
  r.padTime = Math.max(0, r.padTime - dt);
  r.boosting = r.padTime > 0 || (input.boost && r.boost > 0.02);
  if (input.boost && r.padTime <= 0 && r.boosting) r.boost = Math.max(0, r.boost - (0.45 - r.cell * 0.055) * dt);
  r.boost = Math.min(1, r.boost + (0.05 + r.cell * 0.012) * dt);

  const top = (r.boosting ? BOOST_SPEED + 5 * r.motor : TOP_SPEED + 2 * r.motor) * r.skill * speedScale;
  const accel = r.v < top ? ACCEL * (r.boosting ? 1.8 : 1) : -ACCEL * 0.7;
  r.v = Math.max(0, r.v + accel * dt);
  if (r.v > top && !r.boosting) r.v = Math.max(top, r.v - ACCEL * dt);

  // Steering turns the bike; the road bending away turns it relative to the road.
  const grip = 1 - Math.min(0.45, r.v / (BOOST_SPEED * 2.2));
  r.heading += r.steer * TURN_RATE * grip * (1 + r.gyro * 0.08) * dt;
  r.heading -= k * r.v * dt * (1 - assist) * (1 - r.gyro * 0.07);
  r.heading *= 1 - Math.min(0.9, dt * 0.6);
  r.heading = Math.max(-0.9, Math.min(0.9, r.heading));

  r.d += r.v * Math.sin(r.heading) * dt;
  r.s += r.v * Math.cos(r.heading) * dt;

  const wasScraping = r.scrape > 0;
  r.scrape = Math.max(0, r.scrape - dt);
  if (Math.abs(r.d) > HALF_WIDTH) {
    const side = Math.sign(r.d);
    r.d = side * HALF_WIDTH;
    // A fresh hit costs speed; sliding along the rail only drags a little.
    if (!wasScraping) r.v *= 0.86 + r.gyro * 0.024;
    else r.v = Math.min(r.v, TOP_SPEED * 0.72);
    r.heading = -side * Math.min(0.12, Math.abs(r.heading) * 0.35 + 0.04);
    r.scrape = 0.3;
  }

  // Boost pads
  const lapPos = ((r.s % track.length) + track.length) % track.length;
  track.pads.forEach((p) => {
    const ds = lapPos - p.s;
    if (ds >= 0 && ds < r.v * dt + 0.5 && Math.abs(r.d - p.d) < p.half) {
      r.padTime = 1.3;
      r.boost = Math.min(1, r.boost + 0.2);
    }
  });

  // Laps
  const laps = Math.floor(Math.max(0, r.s) / track.length);
  if (laps > r.lapTimes.length && r.s > 0) {
    r.lapTimes.push(clock - r.lapStart);
    r.lapStart = clock;
    if (r.lapTimes.length >= LAPS) {
      r.finished = true;
      r.finishTime = clock;
    }
  }
  return r;
}

/** Steering and boost for a rival pilot: hold the inside line, boost on straights. */
export function pilotInput(r, track, leader) {
  const ahead = r.s + Math.max(12, r.v * 0.55);
  const k = curvatureAt(track, ahead);
  const line = Math.max(-5.2, Math.min(5.2, k * 420));
  const target = line + Math.sin(r.s * 0.013 + r.skill * 9) * 1.2;
  const steer = (target - r.d) * 0.28 - r.heading * 2.4 + k * r.v * 0.55;
  const straight = Math.abs(k) < 0.004 && Math.abs(curvatureAt(track, ahead + 60)) < 0.006;
  const behind = leader && leader !== r && leader.s - r.s > 60;
  return { steer: Math.max(-1, Math.min(1, steer)), boost: (straight && r.boost > 0.5) || (behind && r.boost > 0.2) };
}

/** Rivals push when they trail the player and ease off when far ahead, so races stay close. */
export function rubberBand(r, player) {
  if (!player) return 1;
  const gap = player.s - r.s;
  if (gap > 40) return 1.06;
  if (gap < -90) return 0.94;
  return 1;
}

export function standings(racers) {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.s - a.s;
  });
}

/** Parts (the forge's currency) for a finishing place, 1st to 4th. */
export const PRIZE_PARTS = [12, 8, 5, 3];

export function formatTime(sec) {
  const t = Math.max(0, sec);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/** Adds a race result to a progress object: parts for the place, best time and race count. */
export function applyRaceResult(data, place, time) {
  const prize = PRIZE_PARTS[place - 1] || 0;
  const races = data.races || {};
  const best = races.best && races.best > 0 ? Math.min(races.best, time) : time;
  return {
    data: {
      ...data,
      parts: Math.floor(data.parts || 0) + prize,
      races: { ...races, best, wins: (races.wins || 0) + (place === 1 ? 1 : 0), runs: (races.runs || 0) + 1 },
    },
    prize,
    newBest: !(races.best > 0) || time < races.best,
  };
}
