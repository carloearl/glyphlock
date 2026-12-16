import * as THREE from 'three';
import { ARENA_RADIUS, groundHeight } from './world';
import { ENEMY_DEFS } from './enemies';
import { threatOf } from './waves';

/*
 * Round 6: the Rift Director.
 *
 * Rifts: nothing walks onto the field unannounced any more. Every enemy arrives through a
 * rift, a small eclipse (a black disc with a hot amber rim, the same mark as the title
 * screen) that opens on the ground, grows for a moment, then lets the enemy through.
 * Bosses get a bigger, slower rift. Rifts show on the radar.
 *
 * Hazards: each world drops its own hazard from the eclipse on some waves (see
 * campaign.js, world.hazard). A ring glows on the ground, a shard falls, and anything
 * inside the ring when it lands is hit, enemies included, so you can lure them in.
 *
 * Ideas behind the pacing (threat budget, spawn warnings, timed spawn groups) come from
 * open-source shooters credited in CREDITS.md. The code and look here are Eclipse's own.
 */

const AMBER = 0xffb254;
const rand = (a, b) => a + Math.random() * (b - a);

let riftTex = null;
function riftTexture() {
  if (riftTex || typeof document === 'undefined') return riftTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const c = size / 2;
  // Corona: warm glow that fades out past the rim.
  const glow = ctx.createRadialGradient(c, c, size * 0.2, c, c, c);
  glow.addColorStop(0, 'rgba(255,190,110,0)');
  glow.addColorStop(0.36, 'rgba(255,178,84,0.95)');
  glow.addColorStop(0.42, 'rgba(255,140,50,0.55)');
  glow.addColorStop(0.7, 'rgba(255,110,30,0.16)');
  glow.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  // A thin hot arc on one side, like the spinning highlight on the title disc.
  ctx.strokeStyle = 'rgba(255,236,200,0.95)';
  ctx.lineWidth = size * 0.018;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.355, -0.5, 0.6);
  ctx.stroke();
  // The dark sun itself.
  ctx.fillStyle = '#050507';
  ctx.beginPath();
  ctx.arc(c, c, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
  riftTex = new THREE.CanvasTexture(canvas);
  riftTex.colorSpace = THREE.SRGBColorSpace;
  return riftTex;
}

export default class RiftDirector {
  constructor(engine) {
    this.e = engine;
    this.rifts = [];
    this.strikes = [];
    this.gates = [];
    this.gateTurn = 0;
    this.hazard = null;
    this.nextStrikeAt = 0;
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 48);
    this.discGeo = new THREE.CircleGeometry(1, 40);
    this.pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, true);
    this.shardGeo = new THREE.ConeGeometry(0.28, 3.2, 6);
  }

  /** Rifts still opening. The wave isn't over while any are left. */
  get pending() {
    return this.rifts.length;
  }

  /** Threat on the field: live grunts plus the rifts about to open. Bosses aren't counted. */
  fieldThreat() {
    let sum = 0;
    const list = this.e.enemies;
    for (let i = 0; i < list.length; i += 1) {
      const en = list[i];
      if (en.dead || en.def.boss || en.def.miniBoss) continue;
      sum += threatOf(en.type);
    }
    for (let i = 0; i < this.rifts.length; i += 1) {
      const r = this.rifts[i];
      if (!r.heavy) sum += threatOf(r.type);
    }
    return sum;
  }

  /** True while a boss or underboss is up or on its way in. */
  heavyUp() {
    return this.e.enemies.some((en) => !en.dead && (en.def.boss || en.def.miniBoss)) || this.rifts.some((r) => r.heavy);
  }

  /* ---------------- waves ---------------- */

  beginWave(plan) {
    this.gates = [];
    this.gateTurn = 0;
    if (plan?.gates) {
      const base = Math.random() * Math.PI * 2;
      for (let i = 0; i < plan.gates; i += 1) this.gates.push(base + (i * Math.PI * 2) / plan.gates);
    }
  }

  /** Where a new enemy comes in. */
  pickPoint(def, opts = {}) {
    const p = this.e.pos;
    let x;
    let z;
    if (opts.breach) {
      [x,z]=opts.breach;
    } else if (this.gates.length && !def.boss) {
      const a = this.gates[this.gateTurn % this.gates.length] + rand(-0.22, 0.22);
      this.gateTurn += opts.packStart ? 1 : 0;
      const r = rand(ARENA_RADIUS - 9, ARENA_RADIUS - 5);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    } else if (opts.close && !def.boss && !def.miniBoss) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(8, 13);
      x = p.x + Math.cos(a) * r;
      z = p.z + Math.sin(a) * r;
    } else {
      // Out in the field on the far side from the player, so nothing pops in on top of you.
      const away = Math.atan2(-p.z, -p.x);
      const angle = (Math.hypot(p.x, p.z) > 1 ? away : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * Math.PI * 1.3;
      const radius = def.boss ? 26 : opts.far ? rand(ARENA_RADIUS - 9, ARENA_RADIUS - 4) : rand(22, ARENA_RADIUS - 5);
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;
    }
    // Stay inside the arena and out of rocks and walls.
    const limit = ARENA_RADIUS - 4;
    const rr = Math.hypot(x, z);
    if (rr > limit) {
      x *= limit / rr;
      z *= limit / rr;
    }
    const obstacles = this.e.obstacles || [];
    for (let o = 0; o < obstacles.length; o += 1) {
      const ob = obstacles[o];
      const ox = x - ob.x;
      const oz = z - ob.z;
      const od = Math.hypot(ox, oz);
      const min = ob.r + 1.2;
      if (od < min) {
        const k = od > 0.001 ? min / od : 1;
        x = ob.x + (od > 0.001 ? ox : min) * k;
        z = ob.z + (od > 0.001 ? oz : 0) * k;
      }
    }
    return { x, z };
  }

  /** Opens a rift; the enemy steps through when it has grown. */
  open(type, opts = {}) {
    const e = this.e;
    const def = ENEMY_DEFS[type] || ENEMY_DEFS.drone;
    const heavy = Boolean(def.boss || def.miniBoss);
    const point = this.pickPoint(def, opts);
    const gy = groundHeight(point.x, point.z);
    const size = def.boss ? 5.2 : heavy ? 3.6 : 1.5 + def.scale * 0.9;
    const dur = def.boss ? 2.0 : heavy ? 1.5 : opts.close ? 1.1 : 0.85;

    const group = new THREE.Group();
    group.position.set(point.x, gy, point.z);

    const tex = riftTexture();
    const spriteMat = new THREE.SpriteMaterial({ map: tex, color: tex ? 0xffffff : 0x050507, transparent: true, depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.y = size * 0.62;
    sprite.scale.setScalar(0.01);
    group.add(sprite);

    const ringMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.scale.setScalar(0.01);
    group.add(ring);

    const pillarMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
    pillar.scale.set(size * 0.35, 14, size * 0.35);
    pillar.position.y = 7;
    group.add(pillar);

    e.scene.add(group);
    this.rifts.push({ type, opts, heavy, point, group, sprite, spriteMat, ring, ringMat, pillarMat, size, born: e.time, dur });
    if (heavy || opts.packStart) e.sfx.rift?.(heavy);
  }

  /* ---------------- hazards ---------------- */

  startHazard(hazard, level = 1, levelWave = 1) {
    this.hazard = hazard || null;
    if (!this.hazard) return;
    this.hazardLevel = level;
    this.hazardWave = levelWave;
    this.nextStrikeAt = this.e.time + rand(4, 6);
  }

  stopHazard() {
    this.hazard = null;
  }

  strikeInterval() {
    return Math.max(2.2, 5.4 - this.hazardLevel * 0.35 - this.hazardWave * 0.12);
  }

  /** A ring on the ground, then a shard of the eclipse lands on it. */
  strike(x, z, hz = this.hazard) {
    if (!hz) return;
    const e = this.e;
    const radius = ({sunfall:2.6,emberfall:2.2,icefall:2.7,sporeburst:4.2,glassfall:1.9})[hz.id] || 2.6;
    const delay = ({sunfall:1.55,emberfall:1.15,icefall:1.5,sporeburst:2,glassfall:.95})[hz.id] || 1.35;
    const gy = groundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, gy + 0.07, z);

    const ringMat = new THREE.MeshBasicMaterial({ color: hz.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(radius);
    group.add(ring);

    const fillMat = new THREE.MeshBasicMaterial({ color: hz.color, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const fill = new THREE.Mesh(this.discGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.setScalar(0.01);
    group.add(fill);

    const shardMat = new THREE.MeshBasicMaterial({ color: hz.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const shard = new THREE.Mesh(this.shardGeo, shardMat);
    shard.rotation.x = Math.PI;
    shard.position.y = 30;
    group.add(shard);

    e.scene.add(group);
    this.strikes.push({ hz, x, z, radius, group, ringMat, fillMat, shardMat, fill, shard, born: e.time, delay });
  }

  land(s) {
    const e = this.e;
    const p = this.tmp || (this.tmp = new THREE.Vector3());
    p.set(s.x, groundHeight(s.x, s.z) + 0.1, s.z);
    e.spawnShock(p, s.radius * 1.5, s.hz.color, true, 0.55);
    e.spawnShock(p, s.radius * 0.9, 0xffffff, false, 0.3);
    e.spawnBurst?.(p, s.hz.color, 22);
    e.sfx.strike?.();
    const icy = s.hz.id === 'icefall';
    const dPlayer = Math.hypot(e.pos.x - s.x, e.pos.z - s.z);
    if (dPlayer < s.radius && !e.dead) {
      e.damagePlayer(13, { x: s.x, z: s.z });
      if (icy) e.slowUntil = e.time + 1.6;
      e.shake = Math.min(1.2, (e.shake || 0) + 0.3);
    } else if (dPlayer < s.radius * 3) {
      e.shake = Math.min(1.2, (e.shake || 0) + 0.15);
    }
    // The eclipse doesn't pick sides: enemies inside the ring are hit too.
    const list = e.enemies.slice();
    let caught = 0;
    for (let i = 0; i < list.length; i += 1) {
      const en = list[i];
      if (en.dead) continue;
      const d = Math.hypot(en.group.position.x - s.x, en.group.position.z - s.z);
      if (d > s.radius + en.def.scale * 0.4) continue;
      const heavy = en.def.boss || en.def.miniBoss;
      const amount = heavy ? en.maxHp * 0.04 : Math.max(30, en.maxHp * 0.45);
      e.damageEnemy(en, amount, { silent: true, armorMult: 1 });
      if (icy && !en.dead) en.frozenUntil = e.time + 1.2;
      caught += 1;
    }
    if (caught >= 2) e.fx('note', { text: `${s.hz.name} caught ${caught} hostiles` });
  }

  /* ---------------- per frame ---------------- */

  update() {
    const e = this.e;
    const t = e.time;

    for (let i = this.rifts.length - 1; i >= 0; i -= 1) {
      const r = this.rifts[i];
      const k = Math.min(1, (t - r.born) / r.dur);
      const grow = 1 - (1 - Math.min(1, k * 1.5)) ** 3;
      r.sprite.scale.setScalar(Math.max(0.01, r.size * grow));
      r.spriteMat.rotation = t * 0.6;
      r.ring.scale.setScalar(Math.max(0.01, r.size * (0.4 + 0.8 * k)));
      r.ringMat.opacity = 0.9 * (0.6 + 0.4 * Math.sin(t * 18));
      r.pillarMat.opacity = 0.12 * grow;
      if (k >= 1) {
        this.rifts.splice(i, 1);
        e.scene.remove(r.group);
        r.spriteMat.dispose();
        r.ringMat.dispose();
        r.pillarMat.dispose();
        if (!e.dead) e.spawnEnemy(r.type, null, { ...r.opts, at: r.point });
      }
    }

    for (let i = this.strikes.length - 1; i >= 0; i -= 1) {
      const s = this.strikes[i];
      const k = (t - s.born) / s.delay;
      if (k < 1) {
        s.fill.scale.setScalar(Math.max(0.01, s.radius * k));
        s.fillMat.opacity = 0.1 + 0.25 * k;
        s.ringMat.opacity = 0.55 + 0.4 * Math.sin(t * (10 + k * 20));
        s.shard.position.y = 0.8 + 30 * (1 - k) * (1 - k);
        continue;
      }
      this.strikes.splice(i, 1);
      e.scene.remove(s.group);
      s.ringMat.dispose();
      s.fillMat.dispose();
      s.shardMat.dispose();
      this.land(s);
    }

    if (this.hazard && !e.dead && t > this.nextStrikeAt) {
      this.nextStrikeAt = t + this.strikeInterval();
      // Aim where you're heading, so standing still or running straight both get punished.
      const lead = 0.9;
      let x = e.pos.x + (e.vel?.x || 0) * lead + rand(-2, 2);
      let z = e.pos.z + (e.vel?.z || 0) * lead + rand(-2, 2);
      const lim = ARENA_RADIUS - 5;
      const rr = Math.hypot(x, z);
      if (rr > lim) {
        x *= lim / rr;
        z *= lim / rr;
      }
      this.strike(x, z);
      if(this.hazard.id==='emberfall')this.strike(x+3,z-2);
      if(this.hazard.id==='glassfall'){this.strike(x-3,z);this.strike(x+3,z)}
      // From level 3 a second shard lands in the thick of the enemies: bait for you to use.
      if (this.hazardLevel >= 3) {
        const alive = e.enemies.filter((en) => !en.dead && !en.def.boss);
        if (alive.length) {
          const target = alive[Math.floor(Math.random() * alive.length)].group.position;
          this.strike(target.x, target.z);
        }
      }
    }
  }

  /** For the radar: rifts that are about to open. */
  contacts(out, pos, yaw) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let i = 0; i < this.rifts.length; i += 1) {
      const r = this.rifts[i];
      const dx = r.point.x - pos.x;
      const dz = r.point.z - pos.z;
      const right = dx * cos - dz * sin;
      const ahead = -dx * sin - dz * cos;
      out.push({ a: Math.atan2(right, ahead), d: Math.hypot(dx, dz), k: 'rift', c: false });
    }
  }

  reset() {
    this.rifts.forEach((r) => {
      this.e.scene.remove(r.group);
      r.spriteMat.dispose();
      r.ringMat.dispose();
      r.pillarMat.dispose();
    });
    this.strikes.forEach((s) => {
      this.e.scene.remove(s.group);
      s.ringMat.dispose();
      s.fillMat.dispose();
      s.shardMat.dispose();
    });
    this.rifts = [];
    this.strikes = [];
    this.hazard = null;
    this.gates = [];
  }

  dispose() {
    this.reset();
    this.ringGeo.dispose();
    this.discGeo.dispose();
    this.pillarGeo.dispose();
    this.shardGeo.dispose();
  }
}
