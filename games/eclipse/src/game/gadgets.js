import * as THREE from 'three';
import { groundHeight, ARENA_RADIUS } from './world';
import { glowSprite } from './art';

/*
 * Field gadgets: grenades, the laser tripwire and the wave 7 beacon.
 * The engine owns one Gadgets and calls update(dt) every frame.
 */

export const GRENADES = {
  frag: {
    id: 'frag',
    name: 'Frag',
    color: 0xffa040,
    brief: 'Big blast, knocks enemies flat',
    fuse: 1.15,
    radius: 6.5,
    dmg: 260,
    knock: 16,
  },
  cryo: {
    id: 'cryo',
    name: 'Cryo',
    color: 0x8fe6ff,
    brief: 'Freezes everything nearby. Frozen enemies take +50%',
    impact: true,
    radius: 7,
    dmg: 50,
    freeze: 3.4,
  },
  plasma: {
    id: 'plasma',
    name: 'Plasma',
    color: 0x5dff8a,
    brief: 'Sticks to what it hits. Huge damage, cracks armor',
    fuse: 1.1,
    sticky: true,
    radius: 4.2,
    dmg: 520,
    armorMult: 1.2,
  },
  void: {
    id: 'void',
    name: 'Void',
    color: 0xa47bff,
    brief: 'Pulls a crowd together, then implodes',
    fuse: 0.8,
    pull: 2.2,
    pullRadius: 10,
    radius: 4.8,
    dmg: 200,
  },
};
export const GRENADE_ORDER = ['frag', 'cryo', 'plasma', 'void'];
export const GRENADE_MAX = 3;
const GRENADE_RECHARGE = 9;
const THROW_SPEED = 17;
const GRAVITY = 22;

const WIRE_MAX_LEN = 20;
const WIRE_MIN_LEN = 2.5;
const WIRE_LIFE = 30;
const WIRE_KILLS = 12;
const WIRE_COOLDOWN = 16;
const WIRE_COLOR = 0xff3355;
const ANCHOR_TIMEOUT = 12;

const BEACON_RADIUS = 4.5;
const BEACON_TIME = 18;

function dist2DToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2)) : 0;
  return Math.hypot(ax + abx * t - px, az + abz * t - pz);
}

/** Two 2D segments cross: catches a fast runner that steps over the wire between frames. */
function crosses(p1x, p1z, p2x, p2z, ax, az, bx, bz) {
  const d = (p2x - p1x) * (bz - az) - (p2z - p1z) * (bx - ax);
  if (Math.abs(d) < 1e-6) return false;
  const u = ((ax - p1x) * (bz - az) - (az - p1z) * (bx - ax)) / d;
  const v = ((ax - p1x) * (p2z - p1z) - (az - p1z) * (p2x - p1x)) / d;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}

export default class Gadgets {
  constructor(engine) {
    this.e = engine;
    this.scene = engine.scene;
    this.ballGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.postGeo = new THREE.CylinderGeometry(0.06, 0.09, 1.4, 8);
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.columnGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
    this.discGeo = new THREE.CircleGeometry(1, 40);
    this.mats = {};
    GRENADE_ORDER.forEach((id) => {
      this.mats[id] = new THREE.MeshBasicMaterial({ color: GRENADES[id].color, fog: false });
    });
    this.postMat = new THREE.MeshStandardMaterial({ color: 0x24262c, metalness: 0.8, roughness: 0.35, emissive: WIRE_COLOR, emissiveIntensity: 0.25 });
    this.reset();
  }

  reset() {
    this.clear();
    this.type = this.type || 'frag';
    this.grenades = GRENADE_MAX;
    this.nextCharge = 0;
    this.wireReadyAt = 0;
    this.thrown = 0;
    this.wireKills = 0;
  }

  clear() {
    (this.live || []).forEach((g) => this.removeGrenade(g));
    (this.wells || []).forEach((w) => this.scene.remove(w.sprite));
    this.live = [];
    this.wells = [];
    this.removeAnchor();
    this.removeWire();
    this.endBeacon();
  }

  /* ---------------- grenades ---------------- */

  cycle() {
    const i = GRENADE_ORDER.indexOf(this.type);
    this.type = GRENADE_ORDER[(i + 1) % GRENADE_ORDER.length];
    this.e.fx('note', { text: `Grenade: ${GRENADES[this.type].name} · ${GRENADES[this.type].brief}` });
    this.e.sfx.swap();
    this.e.emitState();
  }

  setType(id) {
    if (!GRENADES[id]) return;
    this.type = id;
    this.e.emitState();
  }

  refill() {
    this.grenades = GRENADE_MAX;
    this.nextCharge = 0;
  }

  throwGrenade() {
    const e = this.e;
    if (!e.active || e.paused || e.dead) return;
    if (this.grenades <= 0) {
      e.fx('note', { text: 'No grenades · one recharges every 9s' });
      return;
    }
    this.grenades -= 1;
    if (!this.nextCharge) this.nextCharge = e.time + GRENADE_RECHARGE;
    this.thrown += 1;
    const def = GRENADES[this.type];
    const cam = e.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const start = cam.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.6);
    start.y -= 0.15;
    const vel = dir.clone().multiplyScalar(THROW_SPEED);
    vel.y += 4.2;
    vel.x += e.vel.x * 0.5;
    vel.z += e.vel.z * 0.5;
    const mesh = new THREE.Mesh(this.ballGeo, this.mats[def.id]);
    mesh.position.copy(start);
    const glow = glowSprite(def.color, 0.9, 0.85);
    mesh.add(glow);
    this.scene.add(mesh);
    this.live.push({ def, mesh, vel, fuse: def.impact ? 4 : def.fuse, stuck: null, offset: new THREE.Vector3(), landed: false });
    e.sfx.grenadeThrow();
    e.kick = Math.max(e.kick, 0.4);
    e.fx('grenade', { type: def.id });
    e.emitState();
  }

  removeGrenade(g) {
    this.scene.remove(g.mesh);
    g.mesh.children.forEach((c) => c.material?.dispose());
  }

  updateGrenades(dt) {
    const e = this.e;
    if (this.grenades < GRENADE_MAX && this.nextCharge && e.time >= this.nextCharge) {
      this.grenades += 1;
      this.nextCharge = this.grenades < GRENADE_MAX ? e.time + GRENADE_RECHARGE : 0;
      e.emitState();
    }

    for (let i = this.live.length - 1; i >= 0; i -= 1) {
      const g = this.live[i];
      const p = g.mesh.position;
      g.fuse -= dt;
      if (g.stuck) {
        if (g.stuck.dead) g.stuck = null;
        else p.copy(g.stuck.center).add(g.offset);
      } else {
        g.vel.y -= GRAVITY * dt;
        p.addScaledVector(g.vel, dt);
        const gy = groundHeight(p.x, p.z) + 0.11;
        if (p.y <= gy) {
          p.y = gy;
          if (g.def.impact) g.fuse = 0;
          if (!g.landed) e.sfx.grenadeBounce();
          g.landed = true;
          g.vel.y = Math.abs(g.vel.y) * 0.32;
          g.vel.x *= 0.55;
          g.vel.z *= 0.55;
          if (g.vel.y < 1) g.vel.y = 0;
        }
        // Rocks and trees stop it.
        for (let o = 0; o < e.obstacles.length; o += 1) {
          const ob = e.obstacles[o];
          if (p.y > ob.h) continue;
          const ox = p.x - ob.x;
          const oz = p.z - ob.z;
          const od = Math.hypot(ox, oz);
          if (od < ob.r && od > 1e-4) {
            p.x = ob.x + (ox / od) * ob.r;
            p.z = ob.z + (oz / od) * ob.r;
            const nx = ox / od;
            const nz = oz / od;
            const dot = g.vel.x * nx + g.vel.z * nz;
            g.vel.x = (g.vel.x - 2 * dot * nx) * 0.45;
            g.vel.z = (g.vel.z - 2 * dot * nz) * 0.45;
          }
        }
        const r = Math.hypot(p.x, p.z);
        if (r > ARENA_RADIUS - 1) p.multiplyScalar((ARENA_RADIUS - 1) / r);
        // Contact with an enemy: plasma sticks, cryo bursts, frag cooks off fast.
        for (let k = 0; k < e.enemies.length; k += 1) {
          const enemy = e.enemies[k];
          if (enemy.dead) continue;
          if (enemy.center.distanceTo(p) > enemy.def.hitR + 0.35) continue;
          if (g.def.sticky) {
            g.stuck = enemy;
            g.offset.copy(p).sub(enemy.center);
            e.fx('note', { text: `Plasma stuck on ${enemy.name}` });
          } else if (g.def.impact) g.fuse = 0;
          else g.fuse = Math.min(g.fuse, 0.15);
          break;
        }
      }
      g.mesh.children[0]?.scale.setScalar(0.8 + Math.sin(e.time * (g.fuse < 0.4 ? 40 : 14)) * 0.25);
      if (g.fuse <= 0) {
        this.removeGrenade(g);
        this.live.splice(i, 1);
        this.detonate(g.def, p.clone());
      }
    }

    // Void wells: pull, then implode.
    for (let i = this.wells.length - 1; i >= 0; i -= 1) {
      const w = this.wells[i];
      w.life -= dt;
      w.sprite.scale.setScalar(2 + Math.sin(e.time * 12) * 0.4 + (1 - w.life / w.max) * 2.5);
      for (let k = 0; k < e.enemies.length; k += 1) {
        const enemy = e.enemies[k];
        if (enemy.dead || enemy.def.boss) continue;
        const gp = enemy.group.position;
        const dx = w.at.x - gp.x;
        const dz = w.at.z - gp.z;
        const d = Math.hypot(dx, dz);
        if (d > w.def.pullRadius || d < 0.6) continue;
        const pull = enemy.def.miniBoss ? 3 : 11;
        enemy.knock.x += (dx / d) * pull * dt * 6;
        enemy.knock.z += (dz / d) * pull * dt * 6;
        enemy.staggerUntil = Math.max(enemy.staggerUntil, e.time + 0.2);
      }
      if (w.life <= 0) {
        this.scene.remove(w.sprite);
        w.sprite.material.dispose();
        this.wells.splice(i, 1);
        this.blast(w.def, w.at, w.def.dmg, w.def.radius);
      }
    }
  }

  detonate(def, at) {
    const e = this.e;
    if (def.pull) {
      const sprite = glowSprite(def.color, 2, 0.9);
      sprite.position.copy(at).setY(at.y + 0.8);
      this.scene.add(sprite);
      this.wells.push({ def, at, sprite, life: def.pull, max: def.pull });
      e.spawnShock(at, def.pullRadius, def.color, true, 0.6);
      e.sfx.voidWell();
      return;
    }
    this.blast(def, at, def.dmg, def.radius);
  }

  blast(def, at, dmg, radius) {
    const e = this.e;
    const scale = (e.diff?.hp || 1) * e.mods.dmgMult;
    e.spawnShock(at, radius, def.color, true, 0.5);
    e.spawnShock(at, radius * 0.7, def.color, false, 0.4);
    e.spawnBurst(at, def.color, 30);
    e.sfx.grenadeBlast(def.id);
    const pd = Math.hypot(e.pos.x - at.x, e.pos.z - at.z);
    e.shake = Math.min(1.2, e.shake + Math.max(0.15, 0.8 - pd / 20));
    e.buzz(pd < 10 ? 45 : 20);
    let hit = 0;
    const list = e.enemies.slice();
    for (const enemy of list) {
      if (enemy.dead) continue;
      const d = enemy.center.distanceTo(at);
      if (d > radius + enemy.def.hitR) continue;
      hit += 1;
      const k = 1 - Math.min(1, d / (radius + enemy.def.hitR)) * 0.5;
      if (def.freeze) {
        const freeze = enemy.def.boss ? def.freeze * 0.35 : enemy.def.miniBoss ? def.freeze * 0.5 : def.freeze;
        enemy.frozenUntil = e.time + freeze;
        enemy.flash = freeze;
        enemy.model.setFlash(0x8fe6ff);
      }
      if (def.knock && !enemy.def.boss && !enemy.def.miniBoss && d > 0.01) {
        const gp = enemy.group.position;
        const n = Math.hypot(gp.x - at.x, gp.z - at.z) || 1;
        enemy.knock.set(((gp.x - at.x) / n) * def.knock * k, 0, ((gp.z - at.z) / n) * def.knock * k);
        enemy.staggerUntil = e.time + 0.6;
      }
      e.damageEnemy(enemy, dmg * k * scale, { silent: true, armorMult: def.armorMult || 0.7 });
    }
    // Grenades never hurt you, but standing in the blast still rocks the camera.
    if (hit >= 4) e.fx('note', { text: `${def.name} caught ${hit}` });
  }

  /* ---------------- laser tripwire ---------------- */

  /** Where the crosshair meets the ground, out to 24 m. */
  aimGround() {
    const e = this.e;
    const cam = e.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const p = cam.getWorldPosition(new THREE.Vector3());
    const step = dir.clone().multiplyScalar(0.4);
    for (let i = 0; i < 60; i += 1) {
      p.add(step);
      if (p.y <= groundHeight(p.x, p.z)) break;
    }
    const flat = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
    if (flat < 2) {
      p.x = e.pos.x - Math.sin(e.yaw) * 4;
      p.z = e.pos.z - Math.cos(e.yaw) * 4;
    }
    const r = Math.hypot(p.x, p.z);
    if (r > ARENA_RADIUS - 2) p.multiplyScalar((ARENA_RADIUS - 2) / r);
    p.y = groundHeight(p.x, p.z);
    return p;
  }

  buildPost(at) {
    const group = new THREE.Group();
    const post = new THREE.Mesh(this.postGeo, this.postMat);
    post.position.y = 0.7;
    post.castShadow = true;
    group.add(post);
    const tip = glowSprite(WIRE_COLOR, 0.7, 1);
    tip.position.y = 1.42;
    group.add(tip);
    const base = new THREE.Mesh(
      this.discGeo,
      new THREE.MeshBasicMaterial({ color: WIRE_COLOR, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.04;
    base.scale.setScalar(0.6);
    group.add(base);
    group.position.copy(at);
    this.scene.add(group);
    return group;
  }

  disposeGroup(group) {
    if (!group) return;
    this.scene.remove(group);
    group.traverse((c) => {
      if (c.material && c.material !== this.postMat) c.material.dispose();
    });
  }

  removeAnchor() {
    if (this.anchor) this.disposeGroup(this.anchor.post);
    this.anchor = null;
  }

  removeWire() {
    if (!this.wire) return;
    this.disposeGroup(this.wire.postA);
    this.disposeGroup(this.wire.postB);
    this.wire.beams.forEach((b) => {
      this.scene.remove(b);
      b.material.dispose();
    });
    this.wire = null;
  }

  placeWire() {
    const e = this.e;
    if (!e.active || e.paused || e.dead) return;
    if (this.wire) {
      e.fx('note', { text: `Tripwire live · ${Math.ceil(this.wire.life)}s left` });
      return;
    }
    if (e.time < this.wireReadyAt) {
      e.fx('note', { text: `Tripwire recharging · ${Math.ceil(this.wireReadyAt - e.time)}s` });
      return;
    }
    const at = this.aimGround();
    if (!this.anchor) {
      this.anchor = { at, post: this.buildPost(at), until: e.time + ANCHOR_TIMEOUT };
      e.sfx.wireArm(false);
      e.fx('note', { text: 'First post down · aim and place the second' });
      e.emitState();
      return;
    }
    const a = this.anchor.at;
    let dx = at.x - a.x;
    let dz = at.z - a.z;
    let len = Math.hypot(dx, dz);
    if (len < WIRE_MIN_LEN) {
      e.fx('note', { text: 'Too close · place the second post further away' });
      return;
    }
    if (len > WIRE_MAX_LEN) {
      at.x = a.x + (dx / len) * WIRE_MAX_LEN;
      at.z = a.z + (dz / len) * WIRE_MAX_LEN;
      at.y = groundHeight(at.x, at.z);
      dx = at.x - a.x;
      dz = at.z - a.z;
      len = WIRE_MAX_LEN;
    }
    const postA = this.anchor.post;
    this.anchor = null;
    const postB = this.buildPost(at);
    const beams = [0.45, 1.1].map((h) => {
      const mat = new THREE.MeshBasicMaterial({
        color: WIRE_COLOR,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const beam = new THREE.Mesh(this.beamGeo, mat);
      const ay = a.y + h;
      const by = at.y + h;
      beam.position.set((a.x + at.x) / 2, (ay + by) / 2, (a.z + at.z) / 2);
      const span = new THREE.Vector3(dx, by - ay, dz);
      beam.scale.set(0.035, span.length(), 0.035);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
      this.scene.add(beam);
      return beam;
    });
    this.wire = { a: a.clone(), b: at.clone(), postA, postB, beams, life: WIRE_LIFE, kills: 0 };
    e.sfx.wireArm(true);
    e.spawnShock(at, 1.6, WIRE_COLOR, true, 0.4);
    e.spawnShock(a, 1.6, WIRE_COLOR, true, 0.4);
    e.fx('note', { text: 'Tripwire armed · anything that crosses it is erased' });
    e.emitState();
  }

  disintegrate(enemy) {
    const e = this.e;
    const at = enemy.center.clone();
    const ground = enemy.group.position.clone();
    e.damageEnemy(enemy, enemy.hp + enemy.armor * 3 + 1, { silent: true, armorMult: 1 });
    if (!enemy.dead) return;
    // Erased, not killed: the body goes up in a column of sparks instead of falling.
    enemy.group.visible = false;
    if (enemy.shadow) enemy.shadow.visible = false;
    e.spawnBurst(at, WIRE_COLOR, 26);
    e.spawnBurst(at.setY(at.y + 0.8), 0xffd0d8, 16);
    e.spawnShock(ground.setY(ground.y + 0.05), 1.8, WIRE_COLOR, true, 0.35);
    e.sfx.disintegrate();
    this.wireKills += 1;
  }

  updateWire(dt) {
    const e = this.e;
    if (this.anchor && e.time > this.anchor.until) {
      this.removeAnchor();
      e.fx('note', { text: 'Tripwire cancelled' });
    }
    const w = this.wire;
    if (!w) return;
    w.life -= dt;
    const flicker = 0.75 + Math.sin(e.time * 30) * 0.12 + Math.sin(e.time * 7.3) * 0.1;
    const fade = w.life < 3 ? (Math.sin(e.time * 20) > 0 ? 0.3 : 1) : 1;
    w.beams.forEach((b) => {
      b.material.opacity = flicker * fade;
    });
    const list = e.enemies.slice();
    for (const enemy of list) {
      if (enemy.dead || enemy.dummy) continue;
      const gp = enemy.group.position;
      const px = enemy.wireX ?? gp.x;
      const pz = enemy.wireZ ?? gp.z;
      enemy.wireX = gp.x;
      enemy.wireZ = gp.z;
      const touching =
        dist2DToSegment(gp.x, gp.z, w.a.x, w.a.z, w.b.x, w.b.z) < enemy.def.hitR * 0.7 ||
        crosses(px, pz, gp.x, gp.z, w.a.x, w.a.z, w.b.x, w.b.z);
      if (!touching) continue;
      if (enemy.def.boss || enemy.def.miniBoss) {
        // Too big to erase: the wire burns them and burns out faster.
        e.damageEnemy(enemy, 700 * dt * (e.diff?.hp || 1) * e.mods.dmgMult, { silent: true, armorMult: 1 });
        enemy.staggerUntil = e.time + 0.15;
        w.life -= dt * 3;
        if (Math.random() < dt * 20) e.spawnBurst(enemy.center, WIRE_COLOR, 6);
      } else {
        this.disintegrate(enemy);
        w.kills += 1;
      }
    }
    if (w.life <= 0 || w.kills >= WIRE_KILLS) {
      const kills = w.kills;
      this.removeWire();
      this.wireReadyAt = e.time + WIRE_COOLDOWN;
      e.fx('note', { text: kills ? `Tripwire burned out · ${kills} erased` : 'Tripwire burned out' });
      e.emitState();
    }
  }

  /* ---------------- wave 7: hold the beacon ---------------- */

  startBeacon() {
    const e = this.e;
    this.endBeacon();
    // About 14 m ahead of where you're looking, a little to one side.
    const ang = e.yaw + (Math.random() - 0.5) * 1.6;
    let x = e.pos.x - Math.sin(ang) * 14;
    let z = e.pos.z - Math.cos(ang) * 14;
    const r = Math.hypot(x, z);
    if (r > ARENA_RADIUS - 8) {
      x *= (ARENA_RADIUS - 8) / r;
      z *= (ARENA_RADIUS - 8) / r;
    }
    const gy = groundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, gy, z);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4fffd0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(this.discGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.scale.setScalar(BEACON_RADIUS);
    group.add(ring);
    const colMat = new THREE.MeshBasicMaterial({ color: 0x4fffd0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const column = new THREE.Mesh(this.columnGeo, colMat);
    column.scale.set(BEACON_RADIUS, 40, BEACON_RADIUS);
    column.position.y = 20;
    group.add(column);
    const core = glowSprite(0x4fffd0, 2.4, 1);
    core.position.y = 1.6;
    group.add(core);
    this.scene.add(group);
    this.beacon = { x, z, group, ring, column, core, charge: 0, done: false };
    e.objective = { id: 'beacon', label: 'Hold the beacon', goal: BEACON_TIME, progress: 0, done: false, failed: false, startedAt: e.time };
  }

  endBeacon() {
    if (!this.beacon) return;
    this.disposeGroup(this.beacon.group);
    this.beacon = null;
  }

  updateBeacon(dt) {
    const b = this.beacon;
    if (!b || b.done) return;
    const e = this.e;
    const inside = Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < BEACON_RADIUS;
    b.charge = Math.max(0, Math.min(BEACON_TIME, b.charge + (inside ? dt : -dt * 0.25)));
    const k = b.charge / BEACON_TIME;
    b.ring.material.opacity = (inside ? 0.55 : 0.3) + Math.sin(e.time * 6) * 0.08;
    b.column.material.opacity = 0.08 + k * 0.28;
    b.core.scale.setScalar(2 + k * 3 + Math.sin(e.time * 8) * 0.3);
    if (e.objective?.id === 'beacon') e.objective.progress = b.charge;
    if (inside && Math.random() < dt * 3) e.spawnBurst(e.tmpA.set(b.x, groundHeight(b.x, b.z) + 0.4, b.z), 0x4fffd0, 6);
    if (b.charge >= BEACON_TIME) {
      b.done = true;
      this.beaconPulse(b);
    }
  }

  /** Full charge: a shockwave erases every regular enemy and calls the underboss. */
  beaconPulse(b) {
    const e = this.e;
    const at = new THREE.Vector3(b.x, groundHeight(b.x, b.z) + 1, b.z);
    e.spawnShock(at, 60, 0x4fffd0, true, 1.2);
    e.spawnShock(at, 18, 0x4fffd0, false, 0.8);
    e.spawnBurst(at, 0x4fffd0, 48);
    e.sfx.beaconPulse();
    e.shake = 1;
    e.buzz(120);
    let erased = 0;
    e.enemies.slice().forEach((enemy) => {
      if (enemy.dead || enemy.def.boss || enemy.def.miniBoss) return;
      e.damageEnemy(enemy, enemy.hp + 1, { silent: true, armorMult: 1 });
      if (enemy.dead) {
        enemy.group.visible = false;
        if (enemy.shadow) enemy.shadow.visible = false;
        e.spawnBurst(enemy.center, 0x4fffd0, 12);
        erased += 1;
      }
    });
    // Only the underboss is left in this wave.
    e.queue = e.queue.filter((type) => type === 'brute');
    if (e.objective?.id === 'beacon') e.completeObjective(true);
    const bossLeft = e.queue.length > 0 || e.enemies.some((en) => !en.dead && (en.def.boss || en.def.miniBoss));
    e.setBanner('Beacon charged', bossLeft ? `${erased} erased · the underboss is all that's left` : `${erased} erased · field clear`, 'good');
    this.endBeacon();
  }

  /* ---------------- frame ---------------- */

  update(dt) {
    this.updateGrenades(dt);
    this.updateWire(dt);
    this.updateBeacon(dt);
  }

  snapshot() {
    const e = this.e;
    return {
      type: this.type,
      name: GRENADES[this.type].name,
      color: `#${GRENADES[this.type].color.toString(16).padStart(6, '0')}`,
      count: this.grenades,
      max: GRENADE_MAX,
      chargePct: this.nextCharge ? 1 - Math.max(0, this.nextCharge - e.time) / GRENADE_RECHARGE : 1,
      wire: this.wire ? 'live' : this.anchor ? 'anchor' : e.time < this.wireReadyAt ? 'cooldown' : 'ready',
      wirePct: this.wire
        ? Math.max(0, this.wire.life / WIRE_LIFE)
        : e.time < this.wireReadyAt
          ? 1 - (this.wireReadyAt - e.time) / WIRE_COOLDOWN
          : 1,
      wireSeconds: this.wire ? Math.ceil(this.wire.life) : Math.max(0, Math.ceil(this.wireReadyAt - e.time)),
      beacon: this.beacon ? { pct: this.beacon.charge / BEACON_TIME, inside: Math.hypot(e.pos.x - this.beacon.x, e.pos.z - this.beacon.z) < BEACON_RADIUS } : null,
    };
  }

  dispose() {
    this.clear();
    [this.ballGeo, this.postGeo, this.beamGeo, this.columnGeo, this.discGeo].forEach((g) => g.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    this.postMat.dispose();
  }
}
