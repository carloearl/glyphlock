import * as THREE from 'three';
import { groundHeight, ARENA_RADIUS } from './world';
import { buildWalker } from './titanArt';

export const CHASSIS = {
  cairn: {
    name: 'Cairn',
    role: 'Siege',
    system: 'Brace field',
    color: 0xffbd70,
    hull: 740,
    speed: 0.72,
    height: 3.9,
    width: 1.45,
    cool: 18,
    cooldown: 12,
    shape: 6,
  },
  silt: {
    name: 'Siltwing',
    role: 'Scout',
    system: 'Slip drive',
    color: 0x67f4d5,
    hull: 340,
    speed: 1.3,
    height: 3.0,
    width: 0.83,
    cool: 24,
    cooldown: 8,
    shape: 3,
  },
  vesper: {
    name: 'Vesper Coil',
    role: 'Disruptor',
    system: 'Arc snare',
    color: 0xc0a3ff,
    hull: 440,
    speed: 1,
    height: 3.45,
    width: 0.98,
    cool: 21,
    cooldown: 10,
    shape: 8,
  },
  kiln: {
    name: 'Kilnback',
    role: 'Brawler',
    system: 'Furnace pulse',
    color: 0xff7857,
    hull: 570,
    speed: 0.9,
    height: 3.35,
    width: 1.22,
    cool: 16,
    cooldown: 9,
    shape: 5,
  },
};
export const MOUNTS = {
  spindle: {
    name: 'Spindle driver',
    damage: 115,
    interval: 0.27,
    heat: 8,
    pellets: 1,
    sound: 'heavy',
    pierce: 0,
  },
  fan: { name: 'Fan array', damage: 60, interval: 0.7, heat: 17, pellets: 6, sound: 'shotgun', pierce: 0 },
  prism: {
    name: 'Prism lance',
    damage: 330,
    interval: 1.08,
    heat: 28,
    pellets: 1,
    sound: 'lance',
    pierce: 2,
  },
};
export const MODULES = { fins: 'Cooling fins', plating: 'Hull plating', servo: 'Stride servos' };
export const FINISHES = {
  base: {name:'Foundry',color:'#716c61'},
  tide: {name:'Midnight rescue',color:'#336275',coat:0x2b5867,trim:0xb85e28},
  pearl: {name:'Ivory oath',color:'#cec8ad',coat:0xc1bba3,trim:0x455265},
  cinder: {name:'Cinder red',color:'#9e392b',coat:0x9e392b,trim:0x3e3439},
};
export function loadTitan(raw = {}) {
  return {
    finish: Object.hasOwn(FINISHES, raw?.finish) ? raw.finish : 'base',
    frame: Object.hasOwn(CHASSIS, raw?.frame) ? raw.frame : 'cairn',
    mount: Object.hasOwn(MOUNTS, raw?.mount) ? raw.mount : 'spindle',
    module: Object.hasOwn(MODULES, raw?.module) ? raw.module : 'fins',
  };
}
export function createTitanModel(config) {
  const spec = CHASSIS[config.frame];
  // Astra's hard-surface walker (titanArt.js). The block model below stays as a fallback.
  try {
    const walker = buildWalker(config, spec, FINISHES[config.finish]);
    walker.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return walker;
  } catch (err) {
    console.warn('Titan art fell back to the block model', err);
  }
  return blockTitan(config, spec);
}

function blockTitan(config, spec) {
  const root = new THREE.Group();
  const cockpit = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: 0x394650, roughness: 0.49, metalness: 0.72 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x18232a, roughness: 0.7, metalness: 0.6 });
  const lamp = new THREE.MeshStandardMaterial({
    color: spec.color,
    emissive: spec.color,
    emissiveIntensity: 2.4,
  });
  const pane = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.18, metalness: 0.78 });
  const box = new THREE.BoxGeometry(),
    pin = new THREE.CylinderGeometry(0.5, 0.65, 1, spec.shape);
  const point = new THREE.ConeGeometry(0.7, 1, 4);
  function part(parent, geo, mat, x, y, z, sx, sy, sz, tilt = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.z = tilt;
    m.castShadow = parent === root;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const w = spec.width,
    h = spec.height;
  part(root, pin, armor, 0, h * 0.73, 0, 2.45 * w, h * 0.49, 1.95);
  part(root, box, pane, 0, h * 0.84, 0.81, 1.32 * w, 0.46, 0.26);
  for (const side of [-1, 1]) {
    part(root, box, inner, side * 0.64 * w, h * 0.38, 0, 0.46, h * 0.42, 0.58, -side * 0.18);
    part(root, pin, armor, side * 0.86 * w, h * 0.16, 0.13, 0.64, h * 0.27, 0.8, side * 0.09);
    part(root, box, armor, side * 0.9 * w, 0.18, 0.27, 0.66, 0.35, 1.12);
    part(root, pin, armor, side * 1.27 * w, h * 0.64, 0.22, 0.59, 1.0, 0.63, side * 0.12);
    part(root, box, lamp, side * 0.94 * w, h * 0.86, 0.64, 0.17, 0.08, 0.54);
    if (config.frame === 'silt')
      part(root, point, armor, side * 0.95, h * 0.95, -0.25, 0.38, 1.55, 0.72, -side * 0.52);
    if (config.frame === 'cairn') part(root, box, armor, side * 1.38, h * 0.85, 0, 1.2, 0.68, 1.34);
    if (config.frame === 'vesper')
      for (let k = 0; k < 3; k++)
        part(root, pin, lamp, side * 0.94, h * 0.92 + k * 0.2, -0.26, 0.55, 0.075, 0.55);
    if (config.frame === 'kiln')
      for (let k = 0; k < 3; k++)
        part(root, box, lamp, side * 0.9, h * 0.65 + k * 0.17, 0.82, 0.5, 0.07, 0.1);
    part(
      cockpit,
      box,
      inner,
      side * 0.53,
      -0.08,
      -0.66,
      0.042,
      0.86,
      0.1,
      -side * (config.frame === 'cairn' ? 0.22 : 0.42),
    );
    part(cockpit, box, lamp, side * 0.51, -0.13, -0.64, 0.009, 0.25, 0.015, -side * 0.25);
    part(cockpit, box, armor, side * 0.35, -0.32, -0.52, 0.46, 0.17, 0.24, side * 0.17);
    for (let k = 0; k < spec.shape; k++)
      part(cockpit, box, lamp, side * (0.19 + 0.035 * k), -0.241, -0.54, 0.018, 0.006, 0.04);
  }
  // Canopy shapes identify a frame even when two pilots choose the same gun.
  for (const side of [-1, 1]) {
    if (config.frame === 'cairn') {
      part(cockpit, box, armor, side * 0.45, 0.17, -0.59, 0.16, 0.1, 0.18, side * 0.24);
      part(cockpit, box, lamp, side * 0.45, 0.12, -0.62, 0.13, 0.012, 0.06);
      part(root, box, inner, side * 0.92, h * 0.97, -0.55, 0.44, 0.65, 0.44);
    } else if (config.frame === 'silt') {
      part(cockpit, point, pane, side * 0.37, -0.21, -0.66, 0.13, 0.2, 0.09, -side * 0.8);
      part(root, point, inner, side * 0.72, h * 0.62, -0.98, 0.63, 0.45, 1.34);
    } else if (config.frame === 'vesper') {
      for (let k = 0; k < 3; k++)
        part(cockpit, pin, k === 1 ? lamp : inner, side * 0.42, -0.12 - k * 0.045, -0.65, 0.14, 0.024, 0.14);
      part(root, pin, lamp, side * 0.5, h * 1.04, -0.35, 0.17, 0.65, 0.17);
    } else {
      for (let k = 0; k < 4; k++) {
        part(cockpit, box, lamp, side * (0.27 + 0.038 * k), -0.19, -0.56, 0.018, 0.067 - 0.008 * k, 0.04);
        part(root, box, inner, side * (0.5 + 0.28 * k), h * 0.89, -0.65, 0.18, 0.7, 0.45, side * 0.1);
      }
    }
  }
  const barrels = config.mount === 'fan' ? 3 : config.mount === 'spindle' ? 2 : 1;
  for (let k = 0; k < barrels; k++) {
    part(root, box, inner, w * 1.22 + (k - (barrels - 1) / 2) * 0.21, h * 0.63, 1.02, 0.2, 0.22, 1.65);
    part(
      cockpit,
      box,
      armor,
      0.33 + k * 0.05,
      -0.25,
      -0.91,
      0.045,
      0.05,
      config.mount === 'prism' ? 0.95 : 0.52,
    );
  }
  return {
    root,
    cockpit,
    dispose() {
      root.removeFromParent();
      cockpit.removeFromParent();
      [box, pin, point, armor, inner, lamp, pane].forEach((v) => v.dispose());
    },
  };
}
export class TitanDrop {
  constructor(engine, config) {
    this.e = engine;
    this.config = loadTitan(config);
    this.spec = CHASSIS[this.config.frame];
    this.art = createTitanModel(this.config);
    this.mount = this.art.cockpit.getObjectByName('Titan weapon mount') || this.art.cockpit;
    this.maxHull = Math.round(this.spec.hull * (this.config.module === 'plating' ? 1.35 : 1));
    this.hull = this.maxHull;
    this.heat = 0;
    this.travel = 0;
    this.lastShot = -10;
    this.readyAt = 0;
    this.powerUntil = 0;
    this.speed = this.spec.speed * (this.config.module === 'servo' ? 1.18 : 1);
    this.dir = new THREE.Vector3();
    this.origin = new THREE.Vector3();
    this.muzzle = new THREE.Vector3();
    this.scatter = new THREE.Vector3();
    const p = engine.pos;
    let x = p.x,
      z = p.z;
    for (let i = 0; i < 16; i++) {
      const a = engine.yaw + (Math.floor((i + 1) / 2) * (i % 2 ? -1 : 1) * Math.PI) / 8;
      const tx = p.x - Math.sin(a) * 4,
        tz = p.z - Math.cos(a) * 4;
      if (
        Math.hypot(tx, tz) < ARENA_RADIUS - 2 &&
        !engine.obstacles.some((o) => Math.hypot(o.x - tx, o.z - tz) < o.r + 1.5)
      ) {
        x = tx;
        z = tz;
        break;
      }
    }
    this.floor = groundHeight(x, z);
    this.art.root.position.set(x, this.floor + 10, z);
    this.art.root.rotation.y = Math.atan2(p.x - x, p.z - z);
    this.landsAt = engine.time + 1.25;
    engine.scene.add(this.art.root);
    engine.camera.add(this.art.cockpit);
    this.art.cockpit.visible = false;
  }
  get distance() {
    const p = this.e.pos,
      q = this.art.root.position;
    return Math.hypot(p.x - q.x, p.z - q.z);
  }
  toggle() {
    if (
      this.e.paused ||
      this.e.dead ||
      this.hull <= 0 ||
      (!this.piloted && (this.distance > 6 || this.e.time < this.landsAt))
    )
      return false;
    this.piloted = !this.piloted;
    if (this.piloted) {
      this.e.pos.x = this.art.root.position.x;
      this.e.pos.z = this.art.root.position.z;
      this.e.pos.y = groundHeight(this.e.pos.x, this.e.pos.z);
      this.e.vel.set(0, 0, 0);
      this.e.vy = 0;
      this.e.sliding = false;
      this.e.dashEnd = this.e.time;
      this.e.jumpQueuedAt = -10;
      this.e.landDip = 0;
      this.e.aimT = 0;
      this.e.aiming = false;
    } else this.art.root.position.set(this.e.pos.x, groundHeight(this.e.pos.x, this.e.pos.z), this.e.pos.z);
    this.art.root.visible = !this.piloted;
    this.art.cockpit.visible = this.piloted;
    this.e.firing = false;
    this.e.charge = 0;
    this.e.burstLeft = 0;
    this.e.showWeapon();
    if (!this.piloted || !this.e.sfx.sample('titan-brace', { gain: 0.42, jitter: 0.02 })) this.e.sfx.swap();
    this.e.emitState();
    return true;
  }
  update(dt) {
    this.art.tick?.(this.e.time);
    const left = Math.max(0, this.landsAt - this.e.time);
    if (!this.piloted && left > 0) this.art.root.position.y = this.floor + 10 * (left / 1.25) ** 2;
    else if (!this.piloted)
      this.art.root.position.y = groundHeight(this.art.root.position.x, this.art.root.position.z);
    this.heat = Math.max(0, this.heat - dt * this.spec.cool * (this.config.module === 'fins' ? 1.4 : 1));
    if (this.heat < 32) this.locked = false;
    this.mount.position.z *= Math.exp(-15 * dt);
    if (this.piloted && this.e.onGround) {
      this.travel += Math.hypot(this.e.vel.x, this.e.vel.z) * dt;
      const stride = this.spec.height * 0.65;
      if (this.travel >= stride) {
        this.travel %= stride;
        this.e.sfx.titanStep(this.config.frame);
      }
    }
  }
  fire() {
    const e = this.e,
      gun = MOUNTS[this.config.mount];
    if (this.locked || e.time - this.lastShot < gun.interval) return;
    this.lastShot = e.time;
    this.heat = Math.min(100, this.heat + gun.heat);
    this.locked = this.heat >= 99;
    const heavy = this.config.mount !== 'spindle';
    this.mount.position.z = heavy ? 0.11 : 0.065;
    e.recoil = Math.min(0.055, (e.recoil || 0) + (heavy ? 0.034 : 0.019));
    e.sfx.titanCannon(gun.sound);
    this.origin.copy(e.camera.position);
    this.muzzle.set(0.39, -0.287, -1.21);
    this.mount.localToWorld(this.muzzle);
    const prism = this.config.mount === 'prism';
    const wp = {
      ...gun, armorMult: 1.3, tracerHex: this.spec.color,
      tracerWidth: prism ? 2.6 : heavy ? 1.25 : 1.7,
      tracerLife: prism ? 0.15 : 0.075,
    };
    if (this.locked) e.sfx.titanVent();
    e.shots++;
    let landed = false;
    for (let i = 0; i < gun.pellets; i++) {
      e.camera.getWorldDirection(this.dir);
      if (gun.pellets > 1) {
        this.scatter.set((Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.09, 0);
        this.scatter.applyQuaternion(e.camera.quaternion);
        this.dir.add(this.scatter);
        this.dir.normalize();
      }
      const hit = e.castShot(this.origin, this.dir, gun.damage, wp);
      landed ||= hit.landed;
      if (this.origin.distanceToSquared(hit.end) > 1.6) {
        e.spawnTracer(this.muzzle, hit.end, wp, i > 1);
      }
      e.spawnImpact(hit.end, wp, hit.landed);
      if (prism && hit.landed) e.spawnBurst(hit.end, wp.tracerHex, 9);
    }
    if (landed) e.hits++;
  }
  activate() {
    const e = this.e;
    if (!this.piloted || e.paused || e.dead || e.time < this.readyAt) return;
    this.readyAt = e.time + this.spec.cooldown;
    this.powerUntil = e.time + 3;
    if (['vesper', 'kiln'].includes(this.config.frame)) {
      const snare = this.config.frame === 'vesper',
        radius = snare ? 16 : 9;
      for (const en of [...e.enemies])
        if (e.pos.distanceTo(en.group.position) < radius) {
          if (snare) en.staggerUntil = e.time + 2.5;
          e.damageEnemy(en, snare ? 85 : 300, { silent: true });
        }
      e.spawnShock(e.pos, radius, this.spec.color, true, 0.55);
    }
    e.sfx.ability();
    e.fx('note', { text: this.spec.system });
    e.emitState();
  }
  absorb(amount) {
    this.hull = Math.max(
      0,
      this.hull - amount * (this.config.frame === 'cairn' && this.powerUntil > this.e.time ? 0.18 : 1),
    );
    if (!this.hull) {
      this.piloted = false;
      this.art.cockpit.visible = false;
      this.art.root.visible = false;
      this.e.showWeapon();
      this.e.invulnEnd = this.e.time + 1.2;
      this.e.sfx.blast();
      this.e.fx('note', { text: 'Hull breached · emergency ejection' });
    }
  }
  snapshot() {
    return {
      name: this.spec.name,
      system: this.spec.system,
      gun: MOUNTS[this.config.mount].name,
      piloted: !!this.piloted,
      hull: Math.ceil(this.hull),
      maxHull: this.maxHull,
      heat: Math.ceil(this.heat),
      locked: !!this.locked,
      distance: Math.ceil(this.distance),
      canBoard: this.distance <= 6 && this.e.time >= this.landsAt,
      wait: Math.max(0, Math.ceil(this.readyAt - this.e.time)),
    };
  }
  dispose() {
    this.art.dispose();
  }
}
