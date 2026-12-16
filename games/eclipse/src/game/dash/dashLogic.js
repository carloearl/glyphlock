import { DASH_POWERUPS, LEVEL_H, STAGES, buildStage } from './dashLevels.js';

/*
 * Lightfall Dash rules: a fast side-scrolling run. Units are tiles; y grows downward.
 * The player and walkers use x = centre and y = feet. Kept free of any drawing so it can
 * be tested on its own.
 */

const RUN = 8.6;
const JUMP_V = 14;
const DOUBLE_V = 12.4;
const DASH_V = 22;
const DASH_T = 0.18;
const GRAV_UP = 36;
const GRAV_DOWN = 60;
const SHOT_V = 21;

const SIZES = {
  crawler: { w: 0.95, h: 0.8, hp: 2 },
  drone: { w: 0.85, h: 0.6, hp: 1 },
  turret: { w: 0.95, h: 0.95, hp: 3 },
  warden: { w: 1.7, h: 2.3, hp: 14 },
};

export function tileAt(lv, tx, ty) {
  if (tx < 0 || tx >= lv.width) return '#';
  if (ty < 0 || ty >= lv.height) return '.';
  return lv.grid[ty][tx];
}

const solid = (c) => c === '#' || c === '^';

function box(o) {
  return { l: o.x - o.w / 2, r: o.x + o.w / 2, t: o.y - o.h, b: o.y };
}

function overlap(a, b) {
  const A = box(a);
  const B = box(b);
  return A.l < B.r && A.r > B.l && A.t < B.b && A.b > B.t;
}

export function createRun(stageNo) {
  const lv = buildStage(stageNo);
  return {
    stageNo,
    lv,
    t: 0,
    player: spawnPlayer(lv.start),
    checkpoint: { ...lv.start },
    enemies: lv.enemies.map((e, i) => {
      const s = SIZES[e.type];
      return { ...e, ...s, id: i, maxHp: s.hp, vx: e.type === 'crawler' ? -2 : 0, cd: 1 + (i % 3) * 0.4, alive: true, baseY: e.y, phase: i * 1.7, flash: 0, dashHit: -1 };
    }),
    powerups: lv.powerups.map((item) => ({ ...item, got: false })),
    motes: lv.motes.map((m) => ({ ...m, got: false })),
    beaconsLit: lv.beacons.map(() => false),
    shots: [],
    foeShots: [],
    collected: 0,
    kills: 0,
    deaths: 0,
    hits: 0,
    done: false,
    events: [],
    dashId: 0,
  };
}

function spawnPlayer(at) {
  return { x: at.x, y: at.y, w: 0.7, h: 1.4, vx: 0, vy: 0, onGround: false, coyote: 0, jumpBuf: 0, jumps: 0, facing: 1, dashT: 0, dashCd: 0, inv: 1, hp: 3, fireCd: 0, weapon: null, weaponUntil: 0, aegisUntil: 0, run: 0, landed: 0 };
}

function moveX(lv, o, dx) {
  o.x += dx;
  const b = box(o);
  const y0 = Math.floor(b.t + 0.01);
  const y1 = Math.floor(b.b - 0.01);
  if (dx > 0) {
    const tx = Math.floor(b.r);
    for (let ty = y0; ty <= y1; ty += 1) {
      if (solid(tileAt(lv, tx, ty))) {
        o.x = tx - o.w / 2 - 0.001;
        return true;
      }
    }
  } else if (dx < 0) {
    const tx = Math.floor(b.l);
    for (let ty = y0; ty <= y1; ty += 1) {
      if (solid(tileAt(lv, tx, ty))) {
        o.x = tx + 1 + o.w / 2 + 0.001;
        return true;
      }
    }
  }
  return false;
}

/** Moves vertically; returns the tile landed on ('' if none) and whether a ceiling was hit. */
function moveY(lv, o, dy) {
  const prevBottom = o.y;
  o.y += dy;
  const b = box(o);
  const x0 = Math.floor(b.l + 0.01);
  const x1 = Math.floor(b.r - 0.01);
  if (dy > 0) {
    const ty = Math.floor(b.b);
    for (let tx = x0; tx <= x1; tx += 1) {
      const c = tileAt(lv, tx, ty);
      if (solid(c) || (c === '=' && prevBottom <= ty + 0.02)) {
        o.y = ty;
        return { land: c, ceil: false };
      }
    }
  } else if (dy < 0) {
    const ty = Math.floor(b.t);
    for (let tx = x0; tx <= x1; tx += 1) {
      if (solid(tileAt(lv, tx, ty))) {
        o.y = ty + 1 + o.h;
        return { land: '', ceil: true };
      }
    }
  }
  return { land: '', ceil: false };
}

function hurt(run, dmg, { pit = false } = {}) {
  const p = run.player;
  if (!pit && (p.inv > 0 || p.dashT > 0)) return;
  if (!pit && p.aegisUntil > run.t) return;
  p.hp -= dmg;
  run.hits += 1;
  p.inv = 1.2;
  run.events.push({ type: 'hurt', x: p.x, y: p.y - 0.7 });
  if (p.hp <= 0 || pit) {
    if (p.hp <= 0) {
      run.deaths += 1;
      run.events.push({ type: 'down' });
    }
    const hp = p.hp <= 0 ? 3 : p.hp;
    Object.assign(p, spawnPlayer(run.checkpoint), { hp, inv: 1.5 });
    return;
  }
  p.vx = -p.facing * 7;
  p.vy = -7;
}

function damage(run, e, n, x, y) {
  e.hp -= n;
  e.flash = 0.12;
  if (e.hp <= 0 && e.alive) {
    e.alive = false;
    run.kills += 1;
    run.events.push({ type: 'kill', x, y, big: e.type === 'warden' });
  } else {
    run.events.push({ type: 'hit', x, y });
  }
}

function fire(run, trigger) {
  const p = run.player;
  if (p.fireCd > 0) return;
  const px = p.x;
  const py = p.y - 0.85;
  let best = null;
  let bestD = 11;
  run.enemies.forEach((e) => {
    if (!e.alive) return;
    const ex = e.x;
    const ey = e.y - e.h / 2;
    const dx = (ex - px) * p.facing;
    if (dx < 0.2 || Math.abs(ey - py) > 3) return;
    const d = Math.hypot(ex - px, ey - py);
    if (d < bestD) {
      bestD = d;
      best = { ex, ey };
    }
  });
  if (!best && !trigger) return;
  const dx = best ? best.ex - px : p.facing;
  const dy = best ? best.ey - py : 0;
  const kind = p.weaponUntil > run.t ? p.weapon : null;
  const angles = kind === 'F' ? [-0.18, 0, 0.18] : [0];
  const aim = Math.atan2(dy, dx);
  const speed = kind === 'A' ? SHOT_V * 1.42 : SHOT_V;
  for (const offset of angles) {
    const a = aim + offset;
    run.shots.push({ x: px + p.facing * 0.5, y: py, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: 0.7, kind, damage: kind === 'A' ? 2 : 1, pierces: kind === 'A' ? 2 : 0, hit: new Set() });
  }
  p.fireCd = kind === 'R' ? .085 : kind === 'F' ? 0.27 : kind === 'A' ? 0.30 : 0.19;
  run.events.push({ type: 'fire', x: px + p.facing * 0.55, y: py });
}

/**
 * Advances the run. input: { left, right, jumpHeld, jump (pressed this step), dash (pressed this step) }.
 */
export function step(run, input, dt) {
  if (run.done) return run;
  run.t += dt;
  const { lv } = run;
  const p = run.player;
  p.inv = Math.max(0, p.inv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.jumpBuf = Math.max(0, p.jumpBuf - dt);
  p.landed = Math.max(0, p.landed - dt);

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir) p.facing = dir;
  if (input.dash && p.dashCd <= 0) {
    p.dashT = DASH_T;
    p.dashCd = 0.55;
    run.dashId += 1;
    run.events.push({ type: 'dash', x: p.x, y: p.y - 0.7 });
  }
  if (input.jump) p.jumpBuf = 0.13;

  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.facing * DASH_V;
    p.vy = 0;
  } else {
    const target = dir * RUN;
    const accel = p.onGround ? (dir ? 60 : 45) : 34;
    if (p.vx < target) p.vx = Math.min(target, p.vx + accel * dt);
    else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * dt);
  }

  if (p.jumpBuf > 0) {
    if (p.onGround || p.coyote > 0) {
      p.vy = -JUMP_V;
      p.jumps = 1;
      p.jumpBuf = 0;
      p.coyote = 0;
      p.onGround = false;
      run.events.push({ type: 'jump', x: p.x, y: p.y });
    } else if (p.jumps < 2) {
      p.vy = -DOUBLE_V;
      p.jumps = 2;
      p.jumpBuf = 0;
      run.events.push({ type: 'jump2', x: p.x, y: p.y });
    }
  }
  if (p.dashT <= 0) {
    const g = p.vy < 0 && input.jumpHeld ? GRAV_UP : GRAV_DOWN;
    p.vy = Math.min(24, p.vy + g * dt);
  }

  // Sub-steps keep fast dashes and falls from passing through thin tiles.
  const n = Math.max(1, Math.ceil((Math.abs(p.vx) + Math.abs(p.vy)) * dt / 0.3));
  const wasGround = p.onGround;
  p.onGround = false;
  let landedOn = '';
  for (let i = 0; i < n; i += 1) {
    if (moveX(lv, p, (p.vx * dt) / n)) p.vx = 0;
    const r = moveY(lv, p, (p.vy * dt) / n);
    if (r.land) {
      p.vy = 0;
      p.onGround = true;
      landedOn = r.land;
    }
    if (r.ceil) p.vy = 0;
  }
  if (p.onGround) {
    p.coyote = 0.1;
    p.jumps = 0;
    if (!wasGround) {
      p.landed = 0.12;
      run.events.push({ type: 'land', x: p.x, y: p.y });
    }
  } else {
    p.coyote = Math.max(0, p.coyote - dt);
    if (wasGround && p.jumps === 0) p.jumps = 1;
  }
  if (landedOn === '^') hurt(run, 1);
  p.run += Math.abs(p.vx) * dt;

  // Springs
  lv.springs.forEach((s) => {
    if (p.vy >= 0 && Math.abs(p.x - s.x) < 0.75 && Math.abs(p.y - s.y) < 0.35) {
      p.vy = -21;
      p.jumps = 1;
      p.onGround = false;
      run.events.push({ type: 'spring', x: s.x, y: s.y });
    }
  });

  if (p.y - p.h > LEVEL_H + 1) hurt(run, 1, { pit: true });

  for (const item of run.powerups) {
    if (item.got || Math.abs(item.x - p.x) >= 0.82 || item.y < p.y - p.h - 0.38 || item.y > p.y + 0.35) continue;
    item.got = true;
    const end = run.t + DASH_POWERUPS[item.kind].duration;
    if (item.kind === 'B') p.aegisUntil = end;
    else {
      p.weapon = item.kind;
      p.weaponUntil = end;
    }
    run.events.push({ type: 'mote', x: item.x, y: item.y });
  }

  // Motes, beacons, gate
  run.motes.forEach((m) => {
    if (!m.got && Math.abs(m.x - p.x) < 0.7 && m.y > p.y - p.h - 0.3 && m.y < p.y + 0.3) {
      m.got = true;
      run.collected += 1;
      run.events.push({ type: 'mote', x: m.x, y: m.y });
    }
  });
  lv.beacons.forEach((b, i) => {
    if (!run.beaconsLit[i] && Math.abs(b.x - p.x) < 0.8 && Math.abs(b.y - p.y) < 2) {
      run.beaconsLit[i] = true;
      run.checkpoint = { x: b.x, y: b.y };
      p.hp = 3;
      run.events.push({ type: 'beacon', x: b.x, y: b.y });
    }
  });
  const guardian = run.enemies.find((e) => e.type === 'warden');
  const gateOpen = !guardian || !guardian.alive;
  run.gateOpen = gateOpen;
  if (lv.goal && !gateOpen && p.x > lv.goal.x - 1.3) {
    // The sealed gate is a wall until the Warden falls.
    p.x = lv.goal.x - 1.3;
    p.vx = Math.min(0, p.vx);
  }
  if (lv.goal && gateOpen && Math.abs(lv.goal.x - p.x) < 0.9 && Math.abs(lv.goal.y - p.y) < 2.5) {
    run.done = true;
    run.events.push({ type: 'clear' });
    return run;
  }

  fire(run, input.fire || input.firePressed);

  // Player shots
  run.shots = run.shots.filter((s) => {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0 || solid(tileAt(lv, Math.floor(s.x), Math.floor(s.y)))) return false;
    for (const e of run.enemies) {
      if (!e.alive) continue;
      const b = box(e);
      if (s.x > b.l && s.x < b.r && s.y > b.t && s.y < b.b) {
        if (s.hit.has(e.id)) continue;
        s.hit.add(e.id);
        damage(run, e, s.damage, s.x, s.y);
        if (s.pierces <= 0) return false;
        s.pierces -= 1;
      }
    }
    return true;
  });

  // Enemies
  run.enemies.forEach((e) => {
    if (!e.alive) return;
    e.flash = Math.max(0, e.flash - dt);
    const dx = p.x - e.x;
    if (Math.abs(dx) > 18) return;
    e.cd -= dt;
    if (e.type === 'crawler' || e.type === 'warden') {
      if (e.type === 'warden') e.vx = Math.abs(dx) > 1 ? Math.sign(dx) * 1.5 : 0;
      const ahead = e.x + Math.sign(e.vx || -1) * (e.w / 2 + 0.05);
      const wall = solid(tileAt(lv, Math.floor(ahead), Math.floor(e.y - 0.2)));
      const floor = solid(tileAt(lv, Math.floor(ahead), Math.floor(e.y + 0.1))) || tileAt(lv, Math.floor(ahead), Math.floor(e.y + 0.1)) === '=';
      if (wall || !floor) e.vx = e.type === 'warden' ? 0 : -e.vx;
      else e.x += e.vx * dt;
    } else if (e.type === 'drone') {
      e.phase += dt * 2.2;
      e.y = e.baseY + Math.sin(e.phase) * 0.6;
      if (Math.abs(dx) < 9) e.x += Math.sign(dx) * 2.3 * dt;
    }
    if ((e.type === 'turret' || e.type === 'warden') && e.cd <= 0 && Math.abs(dx) < 13) {
      const ox = e.x;
      const oy = e.y - e.h * 0.7;
      const ang = Math.atan2(p.y - 0.7 - oy, p.x - ox);
      const spread = e.type === 'warden' ? [-0.22, 0, 0.22] : [0];
      spread.forEach((a) => run.foeShots.push({ x: ox, y: oy, vx: Math.cos(ang + a) * 9, vy: Math.sin(ang + a) * 9, life: 2.2 }));
      e.cd = e.type === 'warden' ? 2.1 : 1.8;
      run.events.push({ type: 'foefire', x: ox, y: oy });
    }

    // Contact
    if (overlap(p, e)) {
      if (p.dashT > 0) {
        if (e.dashHit !== run.dashId) {
          e.dashHit = run.dashId;
          damage(run, e, 2, e.x, e.y - e.h / 2);
        }
      } else if (p.vy > 2 && p.y - box(e).t < 0.5 && (e.type === 'crawler' || e.type === 'drone')) {
        damage(run, e, 9, e.x, e.y - e.h / 2);
        p.vy = -11;
        p.jumps = 1;
      } else {
        hurt(run, 1);
      }
    }
  });

  run.foeShots = run.foeShots.filter((s) => {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0 || solid(tileAt(lv, Math.floor(s.x), Math.floor(s.y)))) return false;
    const b = box(p);
    if (s.x > b.l && s.x < b.r && s.y > b.t && s.y < b.b) {
      hurt(run, 1);
      return false;
    }
    return true;
  });
  return run;
}

/** Summary of a cleared stage, with 1 to 3 stars. */
export function resultOf(run) {
  const total = run.motes.length;
  const share = total ? run.collected / total : 1;
  let stars = 1;
  if (run.deaths === 0) stars += 1;
  if (share >= 0.7 && run.hits <= 2) stars += 1;
  return { stage: run.stageNo, name: STAGES[run.stageNo - 1].name, time: run.t, motes: run.collected, total, kills: run.kills, deaths: run.deaths, stars };
}

/** Adds a cleared stage to progress: parts for the forge, best time and stars per stage. */
export function applyDashResult(data, res) {
  const dash = data.dash || {};
  const stages = { ...(dash.stages || {}) };
  const prev = stages[res.stage];
  const first = !prev;
  stages[res.stage] = {
    best: prev && prev.best ? Math.min(prev.best, res.time) : res.time,
    stars: Math.max(prev?.stars || 0, res.stars),
  };
  const prize = 4 + Math.floor(res.motes / 5) + (res.deaths === 0 ? 3 : 0) + (first ? 6 : 0);
  return {
    data: {
      ...data,
      parts: Math.floor(data.parts || 0) + prize,
      dash: { cleared: Math.max(dash.cleared || 0, res.stage), stages },
    },
    prize,
    first,
  };
}
