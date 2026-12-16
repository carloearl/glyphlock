import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  additive,
  beamTexture,
  glowTexture,
  hullTextures,
  plumeTexture,
  ringTexture,
  shadowTexture,
  shieldMaterial,
} from './art';

/*
 * Detailed enemy ships and pickups, built from merged geometry so each ship is
 * only a handful of draw calls. Front of every ship is +Z (the engine turns the
 * group to face the player).
 */

const tmpMatrix = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

function place(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  tmpEuler.set(r[0], r[1], r[2]);
  tmpQuat.setFromEuler(tmpEuler);
  tmpMatrix.compose(new THREE.Vector3(...p), tmpQuat, new THREE.Vector3(...s));
  g.applyMatrix4(tmpMatrix);
  g.clearGroups();
  return g;
}

/** Mirror across X and fix the triangle winding so faces still point outward. */
function mirrorX(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(-1, 1, 1);
  ['position', 'normal', 'uv'].forEach((name) => {
    const attr = g.getAttribute(name);
    if (!attr) return;
    const size = attr.itemSize;
    const arr = attr.array;
    for (let i = 0; i < attr.count; i += 3) {
      for (let k = 0; k < size; k += 1) {
        const a = (i + 1) * size + k;
        const b = (i + 2) * size + k;
        const t = arr[a];
        arr[a] = arr[b];
        arr[b] = t;
      }
    }
  });
  return g;
}

function merge(list) {
  const clean = list.filter(Boolean).map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    Object.keys(out.attributes).forEach((key) => {
      if (!['position', 'normal', 'uv'].includes(key)) out.deleteAttribute(key);
    });
    return out;
  });
  if (!clean.length) return null;
  const merged = mergeGeometries(clean, false);
  clean.forEach((g) => g.dispose());
  return merged;
}

/** Profile points are [radius, height]; the result runs along +Z (height -> forward). */
function lathe(points, segments = 14, alongZ = true) {
  const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
  if (alongZ) g.rotateX(Math.PI / 2);
  return g;
}

/** Swept wing lying flat: span along +X, chord along Z (front is +Z). */
function wing(span, rootChord, tipChord, sweep, thick = 0.05) {
  const s = new THREE.Shape();
  s.moveTo(0, rootChord / 2);
  s.lineTo(span, rootChord / 2 - sweep);
  s.lineTo(span, rootChord / 2 - sweep - tipChord);
  s.lineTo(0, -rootChord / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  g.translate(0, 0, -thick / 2);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Crossed exhaust quads. dir 'back' points along -Z, 'down' along -Y. Nozzle at the origin. */
function plume(width, length, dir = 'back') {
  const a = new THREE.PlaneGeometry(width, length);
  a.translate(0, -length / 2, 0);
  const b = a.clone();
  if (dir === 'back') {
    a.rotateX(Math.PI / 2);
    b.rotateX(Math.PI / 2);
    b.rotateZ(Math.PI / 2);
  } else {
    b.rotateY(Math.PI / 2);
  }
  const g = merge([a, b]);
  return g;
}

function plumeSet(list) {
  // list of { at:[x,y,z], w, l, dir }
  return merge(list.map(({ at, w, l, dir }) => place(plume(w, l, dir), { p: at })));
}

const HULL_TINT = {
  drone: 0x9fabc2,
  swarmer: 0xb894ad,
  lancer: 0x9690c4,
  sentinel: 0xb3a487,
  warden: 0x7a7686,
};

function blueprint(type) {
  if (type === 'swarmer') {
    const wingR = wing(0.72, 0.9, 0.12, 0.55, 0.04);
    const canard = wing(0.26, 0.22, 0.08, 0.12, 0.03);
    const edge = new THREE.BoxGeometry(0.03, 0.03, 0.88);
    const fin = wing(0.3, 0.42, 0.1, 0.26, 0.03);
    return {
      roll: 4,
      hull: merge([lathe([[0, -0.72], [0.15, -0.64], [0.26, -0.25], [0.25, 0.25], [0.13, 0.72], [0, 0.96]], 10)]),
      dark: merge([
        place(wingR, { p: [0.12, 0, -0.2] }),
        mirrorX(place(wingR, { p: [0.12, 0, -0.2] })),
        place(canard, { p: [0.12, 0.02, 0.48] }),
        mirrorX(place(canard, { p: [0.12, 0.02, 0.48] })),
        place(fin, { p: [0, 0.08, -0.35], r: [0, 0, Math.PI / 2] }),
        place(new THREE.CylinderGeometry(0.12, 0.16, 0.24, 10), { p: [0, 0, -0.66], r: [Math.PI / 2, 0, 0] }),
      ]),
      accent: merge([
        place(edge, { p: [0.47, 0.03, -0.025], r: [0, 2.237, 0] }),
        mirrorX(place(edge, { p: [0.47, 0.03, -0.025], r: [0, 2.237, 0] })),
      ]),
      core: merge([place(new THREE.SphereGeometry(0.12, 12, 8), { p: [0, 0.1, 0.62], s: [1, 0.8, 1.7] })]),
      glows: [{ p: [0, 0.08, 0.8], s: 0.8 }],
      plumes: { geo: plumeSet([{ at: [0, 0, 0], w: 0.34, l: 1.4 }]), pos: [0, 0, -0.78], axis: 'z', amp: 0.35, speed: 26 },
    };
  }

  if (type === 'lancer') {
    const blade = wing(0.46, 0.95, 0.22, 0.32, 0.035);
    const blades = [];
    for (let i = 0; i < 3; i += 1) {
      blades.push(place(blade, { p: [0, 0, 0], r: [-Math.PI / 2, 0, 0] }));
      const last = blades[blades.length - 1];
      last.translate(0.2, 0, 0);
      last.rotateY((i / 3) * Math.PI * 2);
    }
    return {
      hull: merge([lathe([[0, -1.05], [0.17, -0.55], [0.3, -0.05], [0.2, 0.5], [0, 1.08]], 6, false)]),
      accent: merge([
        place(new THREE.TorusGeometry(0.34, 0.02, 6, 32), { p: [0, -0.05, 0], r: [Math.PI / 2, 0, 0] }),
        place(new THREE.TorusGeometry(0.2, 0.016, 6, 24), { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }),
      ]),
      core: merge([place(new THREE.OctahedronGeometry(0.17, 0), { p: [0, 0.02, 0.27], s: [0.8, 1.2, 0.8] })]),
      spin: [
        { kind: 'dark', geo: merge(blades), axis: 'y', speed: 0.9 },
        { kind: 'accent', geo: place(new THREE.TorusGeometry(0.66, 0.018, 6, 48), { r: [Math.PI / 2, 0, 0] }), axis: 'y', speed: -1.6, p: [0, 0.12, 0] },
      ],
      glows: [{ p: [0, 0.02, 0.38], s: 1.0 }, { p: [0, -1.08, 0], s: 0.6 }],
      plumes: { geo: plumeSet([{ at: [0, 0, 0], w: 0.3, l: 1.1, dir: 'down' }]), pos: [0, -1.02, 0], axis: 'y', amp: 0.3, speed: 14 },
    };
  }

  if (type === 'sentinel') {
    const plates = [];
    for (let i = 0; i < 4; i += 1) {
      const plate = new THREE.SphereGeometry(0.82, 8, 6, 0, Math.PI / 2.7, Math.PI * 0.18, Math.PI * 0.64);
      plate.rotateY((i / 4) * Math.PI * 2);
      plates.push(plate);
    }
    const barrel = new THREE.CylinderGeometry(0.065, 0.085, 0.62, 10);
    return {
      hull: merge([new THREE.SphereGeometry(0.62, 18, 12)]),
      dark: merge([
        place(barrel, { p: [0.22, -0.14, 0.72], r: [Math.PI / 2, 0, 0] }),
        place(barrel, { p: [-0.22, -0.14, 0.72], r: [Math.PI / 2, 0, 0] }),
        place(new THREE.BoxGeometry(0.62, 0.14, 0.3), { p: [0, -0.14, 0.52] }),
        place(new THREE.TorusGeometry(0.42, 0.09, 8, 24), { p: [0, -0.6, 0], r: [Math.PI / 2, 0, 0] }),
      ]),
      accent: merge([
        place(new THREE.TorusGeometry(0.635, 0.02, 6, 48), { r: [Math.PI / 2, 0, 0] }),
        place(new THREE.TorusGeometry(0.085, 0.018, 6, 16), { p: [0.22, -0.14, 1.03] }),
        place(new THREE.TorusGeometry(0.085, 0.018, 6, 16), { p: [-0.22, -0.14, 1.03] }),
      ]),
      core: merge([place(new THREE.SphereGeometry(0.2, 14, 10), { p: [0, 0.12, 0.54] })]),
      spin: [{ kind: 'hull', geo: merge(plates), axis: 'y', speed: 0.7 }],
      glows: [{ p: [0, 0.12, 0.7], s: 1.15 }],
      shield: 1.08,
      plumes: { geo: plumeSet([{ at: [0, 0, 0], w: 0.55, l: 1.0, dir: 'down' }]), pos: [0, -0.64, 0], axis: 'y', amp: 0.25, speed: 12 },
    };
  }

  if (type === 'warden') {
    const ring = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const seg = place(new THREE.BoxGeometry(0.42, 0.16, 0.3), { p: [1.02, 0, 0] });
      seg.rotateZ(a);
      const spike = place(new THREE.ConeGeometry(0.07, 0.55, 6), { p: [1.48, 0, 0], r: [0, 0, -Math.PI / 2] });
      spike.rotateZ(a + Math.PI / 8);
      ring.push(seg, spike);
    }
    const nacelle = new THREE.CylinderGeometry(0.16, 0.22, 0.6, 12);
    return {
      hull: merge([new THREE.IcosahedronGeometry(0.74, 2)]),
      dark: merge([
        place(nacelle, { p: [0, 0.38, -0.62], r: [Math.PI / 2, 0, 0] }),
        place(nacelle, { p: [0.36, -0.22, -0.62], r: [Math.PI / 2, 0, 0] }),
        place(nacelle, { p: [-0.36, -0.22, -0.62], r: [Math.PI / 2, 0, 0] }),
      ]),
      void: merge([place(new THREE.CircleGeometry(0.46, 40), { p: [0, 0, 0.745] })]),
      core: merge([place(new THREE.TorusGeometry(0.5, 0.045, 8, 48), { p: [0, 0, 0.74] })]),
      spin: [
        { kind: 'hull', geo: merge(ring), axis: 'z', speed: 0.6 },
        { kind: 'accent', geo: new THREE.TorusGeometry(1.75, 0.02, 6, 64), axis: 'y', speed: 1.1 },
        { kind: 'accent', geo: place(new THREE.TorusGeometry(2.05, 0.016, 6, 64), { r: [Math.PI / 2.6, 0, 0] }), axis: 'z', speed: -0.8 },
      ],
      glows: [{ p: [0, 0, 0.3], s: 3.4, o: 0.45 }],
      corona: { p: [0, 0, 0.78], s: 2.1 },
      shield: 1.25,
      plumes: {
        geo: plumeSet([
          { at: [0, 0.38, 0], w: 0.5, l: 1.8 },
          { at: [0.36, -0.22, 0], w: 0.5, l: 1.8 },
          { at: [-0.36, -0.22, 0], w: 0.5, l: 1.8 },
        ]),
        pos: [0, 0, -0.92],
        axis: 'z',
        amp: 0.3,
        speed: 18,
      },
    };
  }

  // drone (default)
  const wingR = wing(0.6, 0.5, 0.22, 0.26, 0.045);
  const nacelle = new THREE.CylinderGeometry(0.085, 0.11, 0.44, 10);
  const fin = wing(0.3, 0.32, 0.12, 0.2, 0.03);
  return {
    hull: merge([lathe([[0, -0.62], [0.22, -0.58], [0.42, -0.3], [0.5, 0], [0.46, 0.25], [0.32, 0.5], [0.12, 0.62], [0, 0.64]], 16)]),
    dark: merge([
      place(wingR, { p: [0.3, -0.02, -0.04] }),
      mirrorX(place(wingR, { p: [0.3, -0.02, -0.04] })),
      place(nacelle, { p: [0.86, -0.02, -0.12], r: [Math.PI / 2, 0, 0] }),
      place(nacelle, { p: [-0.86, -0.02, -0.12], r: [Math.PI / 2, 0, 0] }),
      place(fin, { p: [0, 0.36, -0.22], r: [0, 0, Math.PI / 2] }),
    ]),
    accent: merge([
      place(new THREE.BoxGeometry(0.03, 0.03, 0.36), { p: [0.94, 0.06, -0.08] }),
      place(new THREE.BoxGeometry(0.03, 0.03, 0.36), { p: [-0.94, 0.06, -0.08] }),
      place(new THREE.BoxGeometry(0.32, 0.035, 0.04), { p: [0, 0.22, 0.5] }),
    ]),
    core: merge([place(new THREE.SphereGeometry(0.15, 14, 10), { p: [0, 0, 0.58] })]),
    spin: [{ kind: 'accent', geo: new THREE.TorusGeometry(0.6, 0.016, 6, 40), axis: 'z', speed: 1.8 }],
    glows: [{ p: [0, 0, 0.7], s: 0.95 }],
    plumes: {
      geo: plumeSet([
        { at: [0.86, 0, 0], w: 0.26, l: 0.95 },
        { at: [-0.86, 0, 0], w: 0.26, l: 0.95 },
      ]),
      pos: [0, -0.02, -0.34],
      axis: 'z',
      amp: 0.35,
      speed: 22,
    },
  };
}

export function createEnemyFactory() {
  const hull = hullTextures(0);
  const hullB = hullTextures(1);

  const hitGeo = new THREE.SphereGeometry(1, 10, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture(),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });

  const blueprints = {};
  const typeMats = {};
  /** @type {Array<{dispose: () => void}>} */
  const owned = [hitGeo, hitMat, voidMat, shadowGeo, shadowMat];

  function matsFor(type, def) {
    if (typeMats[type]) return typeMats[type];
    const m = {
      hull: new THREE.MeshStandardMaterial({
        map: hull.map,
        emissiveMap: hull.emissiveMap,
        color: HULL_TINT[type] || 0x9aa4b8,
        emissive: def.emissive,
        emissiveIntensity: 1.2,
        metalness: 0.62,
        roughness: 0.42,
      }),
      dark: new THREE.MeshStandardMaterial({
        map: hullB.map,
        emissiveMap: hullB.emissiveMap,
        color: 0x3a4152,
        emissive: def.emissive,
        emissiveIntensity: 0.9,
        metalness: 0.78,
        roughness: 0.34,
      }),
      plume: additive(def.emissive, plumeTexture(), 0.95),
      glow: new THREE.SpriteMaterial({
        map: glowTexture(),
        color: def.emissive,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
      corona: new THREE.SpriteMaterial({
        map: ringTexture(),
        color: 0xffb070,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
      shield: shieldMaterial(def.shell, type === 'warden' ? 0.7 : 0.85),
    };
    typeMats[type] = m;
    owned.push(...Object.values(m));
    return m;
  }

  function bp(type) {
    if (!blueprints[type]) {
      blueprints[type] = blueprint(type);
      const b = blueprints[type];
      ['hull', 'dark', 'accent', 'core', 'void'].forEach((k) => b[k] && owned.push(b[k]));
      (b.spin || []).forEach((s) => owned.push(s.geo));
      if (b.plumes) owned.push(b.plumes.geo);
      if (b.shield) {
        b.shieldGeo = new THREE.SphereGeometry(b.shield, 20, 14);
        owned.push(b.shieldGeo);
      }
    }
    return blueprints[type];
  }

  function build(type, def, hitScale = 1) {
    const b = bp(type);
    const m = matsFor(type, def);
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x200a10,
      emissive: def.emissive,
      emissiveIntensity: 2.4,
      metalness: 0.3,
      roughness: 0.3,
    });
    const shellMat = new THREE.MeshBasicMaterial({ color: def.shell, fog: false });
    const matFor = { hull: m.hull, dark: m.dark, accent: shellMat };

    if (b.hull) body.add(new THREE.Mesh(b.hull, m.hull));
    if (b.dark) body.add(new THREE.Mesh(b.dark, m.dark));
    if (b.accent) body.add(new THREE.Mesh(b.accent, shellMat));
    if (b.void) body.add(new THREE.Mesh(b.void, voidMat));
    if (b.core) body.add(new THREE.Mesh(b.core, coreMat));

    const spinners = [];
    (b.spin || []).forEach((s) => {
      const mesh = new THREE.Mesh(s.geo, matFor[s.kind]);
      if (s.p) mesh.position.set(...s.p);
      body.add(mesh);
      spinners.push({ obj: mesh, axis: s.axis, speed: s.speed });
    });
    if (b.roll) spinners.push({ obj: body, axis: 'z', speed: b.roll });

    (b.glows || []).forEach((g) => {
      const sprite = new THREE.Sprite(g.o ? m.glow.clone() : m.glow);
      if (g.o) {
        sprite.material.opacity = g.o;
        owned.push(sprite.material);
      }
      sprite.position.set(...g.p);
      sprite.scale.setScalar(g.s);
      body.add(sprite);
    });
    if (b.corona) {
      const corona = new THREE.Sprite(m.corona);
      corona.position.set(...b.corona.p);
      corona.scale.setScalar(b.corona.s);
      body.add(corona);
    }

    const pulsers = [];
    if (b.plumes) {
      const mesh = new THREE.Mesh(b.plumes.geo, m.plume);
      mesh.position.set(...b.plumes.pos);
      body.add(mesh);
      pulsers.push({ obj: mesh, axis: b.plumes.axis, amp: b.plumes.amp, speed: b.plumes.speed, phase: Math.random() * 6 });
    }

    let shield = null;
    if (b.shieldGeo) {
      shield = new THREE.Mesh(b.shieldGeo, m.shield);
      group.add(shield);
    }

    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.scale.setScalar(def.hitR * hitScale);
    group.add(hitbox);
    group.scale.setScalar(def.scale);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.renderOrder = -1;

    return { group, coreMat, shellMat, hitbox, spinners, pulsers, shadow, shield };
  }

  /* ---------- pickups: glowing canisters with a light pillar so they read from across the arena ---------- */

  const pickupGeos = {
    cap: new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12),
    cell: new THREE.CylinderGeometry(0.1, 0.1, 0.3, 12),
    cage: new THREE.CylinderGeometry(0.16, 0.16, 0.32, 6, 1, true),
    crystal: new THREE.OctahedronGeometry(0.2, 0),
    crate: new THREE.BoxGeometry(0.62, 0.26, 0.3),
    crateStripe: new THREE.BoxGeometry(0.64, 0.05, 0.32),
    ring: new THREE.TorusGeometry(0.3, 0.014, 6, 32),
    beam: plume(0.5, 2.6, 'down'),
  };
  pickupGeos.beam.rotateX(Math.PI); // point the pillar up
  owned.push(...Object.values(pickupGeos));
  const pickupDark = new THREE.MeshStandardMaterial({ map: hullB.map, color: 0x5a6276, metalness: 0.8, roughness: 0.3 });
  const cageMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.3, fog: false });
  owned.push(pickupDark, cageMat);
  const pickupMats = {};

  function pickupMatsFor(color) {
    if (pickupMats[color]) return pickupMats[color];
    const set = {
      glowCore: new THREE.MeshBasicMaterial({ color, fog: false }),
      ring: new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, fog: false }),
      beam: additive(color, beamTexture(), 0.4),
      glow: new THREE.SpriteMaterial({
        map: glowTexture(),
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    };
    pickupMats[color] = set;
    owned.push(...Object.values(set));
    return set;
  }

  function buildPickup(kind, color) {
    const mats = pickupMatsFor(color);
    const group = new THREE.Group();
    const spinner = new THREE.Group();
    group.add(spinner);

    const big = kind === 'loot' || kind === 'crate' || kind === 'core';
    if (kind === 'flux' || kind === 'shard' || kind === 'light') {
      // Flux and shards are cut crystals; a Last Light is a tall white spire.
      const crystal = new THREE.Mesh(pickupGeos.crystal, mats.glowCore);
      if (kind === 'light') crystal.scale.set(0.7, 2.4, 0.7);
      else if (kind === 'shard') crystal.scale.set(1.1, 1.1, 1.1);
      else crystal.scale.set(0.9, 1.5, 0.9);
      spinner.add(crystal);
    } else if (kind === 'core') {
      // Eclipse Core: a dark disc inside a bright ring, the eclipse in your hand.
      const disc = new THREE.Mesh(pickupGeos.cap, pickupDark);
      disc.rotation.x = Math.PI / 2;
      disc.scale.set(1.5, 1, 1.5);
      const halo = new THREE.Mesh(pickupGeos.ring, mats.glowCore);
      halo.scale.setScalar(0.85);
      spinner.add(disc, halo);
    } else if (kind === 'crate') {
      // Weapon crate: a long armored case with a glowing band in the gun's colour.
      const box = new THREE.Mesh(pickupGeos.crate, pickupDark);
      const stripe = new THREE.Mesh(pickupGeos.crateStripe, mats.glowCore);
      spinner.add(box, stripe);
    } else {
      const top = new THREE.Mesh(pickupGeos.cap, pickupDark);
      top.position.y = 0.19;
      const bottom = new THREE.Mesh(pickupGeos.cap, pickupDark);
      bottom.position.y = -0.19;
      const cell = new THREE.Mesh(pickupGeos.cell, mats.glowCore);
      const cage = new THREE.Mesh(pickupGeos.cage, cageMat);
      spinner.add(top, bottom, cell, cage);
    }

    const ring = new THREE.Mesh(pickupGeos.ring, mats.ring);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const glow = new THREE.Sprite(mats.glow);
    glow.scale.setScalar(big ? 1.6 : 1.1);
    group.add(glow);

    const beam = new THREE.Mesh(pickupGeos.beam, mats.beam);
    beam.position.y = -0.9;
    beam.scale.set(big ? 1.4 : 1, big ? 1.8 : 1, big ? 1.4 : 1);
    group.add(beam);

    return { group, spinner, ring };
  }

  function dispose() {
    owned.forEach((item) => item?.dispose?.());
  }

  return { build, buildPickup, dispose };
}
