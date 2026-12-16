import * as THREE from 'three';
import { ARENA_RADIUS, groundHeight } from './world';

/*
 * AI teammates for strikes: Rill (medic) and Tovan (shield) from the story crew follow the
 * player, shoot the nearest foe and can be knocked down. Stand next to a downed teammate
 * to revive them; if nobody comes they get back up on their own after a while.
 *  - Rill patches the player up when their health drops low.
 *  - Tovan throws a barrier that halves the damage the player takes for a few seconds.
 */

export const ALLY_DEFS = [
  { id: 'rill', name: 'Rill', role: 'Medic', color: 0x6fd7ff, side: -1, hp: 120, dmg: 9, every: [0.5, 0.75] },
  { id: 'tovan', name: 'Tovan', role: 'Shield', color: 0x9a7bff, side: 1, hp: 200, dmg: 12, every: [0.7, 1.0] },
];

const RANGE = 30;
const THREAT_RANGE = 9;
const REVIVE_RANGE = 2.8;
const REVIVE_TIME = 2;
const SELF_REVIVE = 18;
const HEAL_EVERY = 14;
const BARRIER_EVERY = 18;
const BARRIER_TIME = 4;

const rand = (a, b) => a + Math.random() * (b - a);

function buildFigure(color) {
  const group = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: 0x2a3040, roughness: 0.55, metalness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.8, 4, 10), armor);
  body.position.y = 0.95;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), armor);
  head.position.y = 1.62;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.12), trim);
  visor.position.set(0, 1.64, -0.16);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.2), armor);
  pack.position.set(0, 1.12, 0.3);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.22), trim);
  stripe.position.set(0, 1.3, 0.3);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.7), armor);
  gun.position.set(0.28, 1.1, -0.35);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.28, 1.12, -0.72);
  group.add(body, head, visor, pack, stripe, gun, muzzle);
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.7, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);
  return { group, muzzle, ring, mats: [armor, trim, ring.material] };
}

export class AllySquad {
  constructor(engine) {
    this.e = engine;
    this.tracers = [];
    this.healAt = engine.time + 6;
    this.barrierAt = engine.time + 8;
    this.list = ALLY_DEFS.map((def, i) => {
      const fig = buildFigure(def.color);
      const ally = { def, ...fig, hp: def.hp, maxHp: def.hp, downed: false, downedAt: 0, revive: 0, nextShot: engine.time + 1 + i * 0.3, yaw: 0 };
      const p = this.slot(def.side);
      fig.group.position.set(p.x, groundHeight(p.x, p.z), p.z);
      engine.scene.add(fig.group);
      return ally;
    });
  }

  /** Formation spot behind and to one side of the player. */
  slot(side) {
    const e = this.e;
    const yaw = e.yaw || 0;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    let x = e.pos.x + rx * side * 2.6 - fx * 2.4;
    let z = e.pos.z + rz * side * 2.6 - fz * 2.4;
    const r = Math.hypot(x, z);
    const max = ARENA_RADIUS - 3;
    if (r > max) {
      x *= max / r;
      z *= max / r;
    }
    return { x, z };
  }

  nearestFoe(from) {
    let best = null;
    let bestD = RANGE;
    for (const enemy of this.e.enemies) {
      if (enemy.dead || !enemy.group) continue;
      const d = enemy.group.position.distanceTo(from);
      if (d < bestD) {
        best = enemy;
        bestD = d;
      }
    }
    return best;
  }

  levelScale() {
    return 1 + 0.35 * Math.max(0, (this.e.level || 1) - 1);
  }

  /** Damage multiplier for the player while Tovan's barrier is up. */
  guard() {
    return this.e.time < (this.barrierUntil || 0) ? 0.5 : 1;
  }

  tracer(from, to, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
    const line = new THREE.Line(geo, mat);
    this.e.scene.add(line);
    this.tracers.push({ line, until: this.e.time + 0.09 });
  }

  update(dt) {
    const e = this.e;
    if (!e.active || e.dead) return;
    const now = e.time;
    const playerPos = new THREE.Vector3(e.pos.x, e.pos.y, e.pos.z);
    for (const a of this.list) {
      const pos = a.group.position;
      if (a.downed) {
        const near = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z) < REVIVE_RANGE;
        a.revive = near ? a.revive + dt : Math.max(0, a.revive - dt * 0.5);
        a.ring.material.opacity = 0.35 + 0.4 * Math.abs(Math.sin(now * 5));
        if (a.revive >= REVIVE_TIME || now - a.downedAt > SELF_REVIVE) this.getUp(a, a.revive >= REVIVE_TIME ? 0.5 : 0.35);
        continue;
      }
      // Move toward the formation spot.
      const spot = this.slot(a.def.side);
      const dx = spot.x - pos.x;
      const dz = spot.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        const step = Math.min(dist, (dist > 8 ? 11 : 7.5) * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
      }
      if (dist > 22) {
        pos.x = spot.x;
        pos.z = spot.z;
      }
      pos.y = groundHeight(pos.x, pos.z);
      // Shoot the nearest foe.
      const target = this.nearestFoe(pos);
      const face = target ? target.group.position : dist > 0.6 ? { x: spot.x, z: spot.z } : null;
      if (face) a.yaw = Math.atan2(-(face.x - pos.x), -(face.z - pos.z));
      a.group.rotation.y = a.yaw;
      if (target && now >= a.nextShot) {
        a.nextShot = now + rand(a.def.every[0], a.def.every[1]);
        e.damageEnemy(target, a.def.dmg * this.levelScale(), { silent: true });
        const from = a.muzzle.getWorldPosition(new THREE.Vector3());
        const to = target.group.position.clone();
        to.y += 1.1;
        this.tracer(from, to, a.def.color);
      }
      // Foes close by wear the teammate down.
      let threat = 0;
      for (const enemy of e.enemies) {
        if (enemy.dead || !enemy.group) continue;
        if (enemy.group.position.distanceTo(pos) < THREAT_RANGE) threat += 1;
        if (threat >= 3) break;
      }
      if (threat) {
        a.hp -= threat * 5 * (e.diff?.dmg || 1) * dt;
        if (a.hp <= 0) this.knockDown(a);
      }
    }
    this.roles(now);
    this.tracers = this.tracers.filter((t) => {
      if (now < t.until) return true;
      e.scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      return false;
    });
  }

  roles(now) {
    const e = this.e;
    const rill = this.list.find((a) => a.def.id === 'rill');
    if (rill && !rill.downed && now >= this.healAt && e.health > 0 && e.health < e.maxHealth * 0.6) {
      const heal = Math.round(e.maxHealth * 0.25);
      e.health = Math.min(e.maxHealth, e.health + heal);
      this.healAt = now + HEAL_EVERY;
      e.fx('note', { text: `Rill patched you up +${heal}` });
    }
    const tovan = this.list.find((a) => a.def.id === 'tovan');
    if (tovan && !tovan.downed && now >= this.barrierAt) {
      const close = e.enemies.filter((en) => !en.dead && en.group && Math.hypot(en.group.position.x - e.pos.x, en.group.position.z - e.pos.z) < 12).length;
      if (close >= 3) {
        this.barrierUntil = now + BARRIER_TIME;
        this.barrierAt = now + BARRIER_EVERY;
        e.fx('note', { text: 'Tovan barrier up: half damage' });
      }
    }
  }

  knockDown(a) {
    a.hp = 0;
    a.downed = true;
    a.downedAt = this.e.time;
    a.revive = 0;
    a.group.rotation.x = -Math.PI / 2.4;
    a.group.position.y += 0.25;
    this.e.fx('note', { text: `${a.def.name} is down. Stand next to them to revive.` });
  }

  getUp(a, share) {
    a.downed = false;
    a.revive = 0;
    a.hp = Math.round(a.maxHp * share);
    a.group.rotation.x = 0;
    a.ring.material.opacity = 0.5;
    this.e.fx('note', { text: `${a.def.name} is back up` });
  }

  status() {
    return this.list.map((a) => ({
      id: a.def.id,
      name: a.def.name,
      role: a.def.role,
      color: `#${a.def.color.toString(16).padStart(6, '0')}`,
      hp: Math.max(0, Math.round(a.hp)),
      maxHp: a.maxHp,
      downed: a.downed,
      revive: a.downed ? Math.min(1, a.revive / REVIVE_TIME) : 0,
    }));
  }

  dispose() {
    for (const a of this.list) {
      this.e.scene.remove(a.group);
      a.group.traverse((o) => o.geometry?.dispose());
      a.mats.forEach((m) => m.dispose());
    }
    for (const t of this.tracers) {
      this.e.scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
    }
    this.list = [];
    this.tracers = [];
  }
}
