import * as THREE from 'three';

/*
 * Armor kits that dress the enemy soldiers in the look of the operator cards: dark
 * gunmetal plate, a sealed helmet and a visor that glows in the enemy's colour.
 *
 *  vanguard  rounded helm with a T-shaped visor, shoulder plates, chest core   (Raider)
 *  phantom   a deep hood over a sealed mask with a thin eye slit               (Stalker)
 *  marksman  a tall helm with a single eye band and a sensor mast              (Lancer)
 *  aegis     a heavy siege helm with a narrow slit, crest and big pauldrons    (Sentinel)
 *  ravager   the siege helm with horns and spiked shoulders                    (underboss)
 *  solaris   a crown of gold spikes over the head                              (Warden)
 *
 * Pieces are made in code and hang on the model's bones, so they follow every animation.
 */

const cache = new Map();
function mats(color) {
  const key = color >>> 0;
  if (!cache.has(key)) {
    cache.set(key, {
      plate: new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.72, roughness: 0.32, emissive: color, emissiveIntensity: 0.05 }),
      trim: new THREE.MeshStandardMaterial({ color: 0x3a3f4a, metalness: 0.8, roughness: 0.28 }),
      cloth: new THREE.MeshStandardMaterial({ color: 0x2d363c, roughness: 0.92, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ color, toneMapped: false }),
      gold: new THREE.MeshStandardMaterial({ color: 0xffc85a, metalness: 0.9, roughness: 0.22, emissive: 0xff9a2a, emissiveIntensity: 0.35 }),
    });
  }
  return cache.get(key);
}

const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

/** A band of a sphere facing +Z: width in radians around, from/to in radians down from the top. */
function band(r, width, from, to) {
  return new THREE.SphereGeometry(r, 18, 6, Math.PI / 2 - width / 2, width, from, to - from);
}

const tmpScale = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();

/**
 * Hangs a piece on a bone so it sits at `at` (model space, metres) with the model's
 * orientation and the given size, whatever the bone's own scale and rotation.
 */
function hang(body, boneName, piece, at, fit) {
  const bone = body.getObjectByName(boneName);
  if (!bone) return false;
  bone.getWorldScale(tmpScale);
  bone.getWorldQuaternion(tmpQuat);
  bone.add(piece);
  piece.position.copy(bone.worldToLocal(at.clone()));
  piece.quaternion.copy(tmpQuat.invert());
  piece.scale.multiplyScalar(fit / (tmpScale.x || 1));
  piece.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });
  return true;
}

function mesh(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}

function helm(style, R, M) {
  const g = new THREE.Group();
  if (style === 'aegis' || style === 'ravager') {
    // Siege helm: an eight-sided bucket with a flat crown.
    g.add(mesh(geo(`bucket${R}`, () => new THREE.CylinderGeometry(R * 0.95, R * 1.08, R * 1.9, 8)), M.plate));
    g.add(mesh(geo(`cap${R}`, () => new THREE.CylinderGeometry(R * 0.7, R * 0.95, R * 0.35, 8)), M.trim, 0, R * 1.1, 0));
    g.add(mesh(geo(`slit${R}`, () => new THREE.BoxGeometry(R * 1.35, R * 0.16, R * 0.12)), M.glow, 0, R * 0.12, R * 1.0));
    g.add(mesh(geo(`crest${R}`, () => new THREE.BoxGeometry(R * 0.14, R * 0.7, R * 1.7)), M.trim, 0, R * 1.35, -R * 0.1));
    if (style === 'ravager') {
      const horn = geo(`horn${R}`, () => new THREE.ConeGeometry(R * 0.2, R * 1.4, 6));
      g.add(mesh(horn, M.trim, -R * 0.9, R * 0.95, 0, 0, 0, 0.9));
      g.add(mesh(horn, M.trim, R * 0.9, R * 0.95, 0, 0, 0, -0.9));
    }
    return g;
  }
  // Rounded helm for everyone else.
  g.add(mesh(geo(`dome${R}`, () => new THREE.SphereGeometry(R, 18, 12)), M.plate));
  g.scale.set(1, 1.08, 1.12);
  if (style === 'vanguard' || style === 'marksman') {
    const hardware = geo('helmSide' + R, () => new THREE.CylinderGeometry(R * .28, R * .28, R * .22, 8));
    for (const side of [-1, 1]) {
      g.add(mesh(hardware, M.trim, side * R * .88, -R * .12, -R * .04, 0, 0, Math.PI / 2));
    }
  }
  if (style === 'vanguard') {
    g.add(mesh(geo(`tband${R}`, () => band(R * 1.03, 1.9, 1.32, 1.56)), M.glow));
    g.add(mesh(geo(`tstem${R}`, () => band(R * 1.035, 0.26, 1.5, 2.1)), M.glow));
    g.add(mesh(geo(`brow${R}`, () => band(R * 1.06, 2.2, 1.0, 1.22)), M.trim));
  } else if (style === 'phantom') {
    g.add(mesh(geo(`eye${R}`, () => band(R * 1.03, 1.1, 1.45, 1.58)), M.glow));
    // The hood: an open cone draped over the helm and down the back of the neck.
    const hood = mesh(geo(`hood${R}`, () => new THREE.ConeGeometry(R * 1.5, R * 2.7, 12, 1, true, Math.PI * 0.12, Math.PI * 1.76)), M.cloth, 0, R * 0.35, -R * 0.18, -0.22, Math.PI, 0);
    g.add(hood);
  } else if (style === 'marksman') {
    g.add(mesh(geo(`mband${R}`, () => band(R * 1.03, 1.5, 1.4, 1.62)), M.glow));
    g.add(mesh(geo(`mast${R}`, () => new THREE.CylinderGeometry(R * 0.04, R * 0.05, R * 1.6, 5)), M.trim, R * 0.75, R * 0.9, -R * 0.2, 0, 0, -0.15));
    g.add(mesh(geo(`tip${R}`, () => new THREE.SphereGeometry(R * 0.1, 8, 6)), M.glow, R * 0.87, R * 1.7, -R * 0.2));
  } else {
    g.add(mesh(geo(`vis${R}`, () => band(R * 1.03, 1.6, 1.3, 1.62)), M.glow));
  }
  return g;
}

function pauldron(style, s, M, side) {
  const g = new THREE.Group();
  const big = style === 'aegis' || style === 'ravager';
  const r = s * (big ? 0.2 : 0.13);
  const shell = mesh(geo(`pd${r}`, () => new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), M.plate);
  shell.scale.set(1.1, 0.8, 1.15);
  g.add(shell);
  g.add(mesh(geo(`pdl${r}`, () => new THREE.TorusGeometry(r * 0.95, r * 0.07, 4, 16)), M.glow, 0, r * 0.1, 0, Math.PI / 2, 0, 0));
  if (style === 'ravager') {
    const spike = geo(`spk${r}`, () => new THREE.ConeGeometry(r * 0.22, r * 1.3, 5));
    g.add(mesh(spike, M.trim, 0, r * 0.9, 0));
    g.add(mesh(spike, M.trim, side * r * 0.5, r * 0.6, 0, 0, 0, -side * 0.7));
  }
  return g;
}

/**
 * Dresses one cloned enemy. body is the model (already scaled to fit), def its definition,
 * height the model's height in metres. Returns the pieces added.
 */
export function dressEnemy(body, def, height, fit = 1) {
  const style = def.armor;
  if (!style) return [];
  const M = mats(def.emissive);
  body.updateMatrixWorld(true);
  const added = [];
  const head = body.getObjectByName('Head');
  if (!head) return added;
  const headPos = head.getWorldPosition(new THREE.Vector3());
  const top = height * fit;

  if (style === 'solaris') {
    // A crown of gold spikes on the boss's head.
    const crown = new THREE.Group();
    const r = 0.66;
    crown.add(mesh(geo('crownring', () => new THREE.TorusGeometry(r, 0.07, 6, 24)), M.gold, 0, 0, 0, Math.PI / 2, 0, 0));
    const spike = geo('crownspike', () => new THREE.ConeGeometry(0.11, 0.75, 5));
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const tall = i % 2 === 0 ? 1.25 : 0.8;
      const s = mesh(spike, M.gold, Math.cos(a) * r, 0.36 * tall, Math.sin(a) * r);
      s.scale.y = tall;
      crown.add(s);
    }
    crown.add(mesh(geo('crowngem', () => new THREE.OctahedronGeometry(0.16, 0)), M.glow, 0, 0.1, r + 0.04));
    const at = new THREE.Vector3(headPos.x, top - 0.12 * fit, headPos.z);
    if (hang(body, 'Head', crown, at, fit)) added.push(crown);
    return added;
  }

  // Helm: sized to the head, from the neck bone to the top of the model, so it covers it.
  const neck = body.getObjectByName('Neck');
  const tip = body.getObjectByName('Head_end') || body.getObjectByName('HeadEnd');
  const neckY = neck ? neck.getWorldPosition(new THREE.Vector3()).y : headPos.y - 0.1 * fit;
  const tipPos = tip ? tip.getWorldPosition(new THREE.Vector3()) : headPos;
  const span = Math.max(0.2 * fit, top - neckY);
  const R = THREE.MathUtils.clamp(span * 0.49, 0.13 * fit, 0.28 * fit) / fit;
  const h = helm(style, Math.round(R * 1000) / 1000, M);
  const helmAt = new THREE.Vector3((headPos.x + tipPos.x) / 2, (top + neckY) / 2 + 0.03 * fit, (headPos.z + tipPos.z) / 2 + 0.01 * fit);
  if (hang(body, 'Head', h, helmAt, fit)) added.push(h);

  // Shoulders.
  [
    ['Shoulder.L', 1],
    ['Shoulder.R', -1],
  ].forEach(([name, side]) => {
    const b = body.getObjectByName(name.replace('.', '')) || body.getObjectByName(name);
    if (!b) return;
    const p = b.getWorldPosition(new THREE.Vector3());
    const out = p.clone().add(new THREE.Vector3(side * 0.08 * fit, 0.07 * fit, 0.01 * fit));
    const piece = pauldron(style, 1, M, side);
    if (hang(body, b.name, piece, out, fit)) added.push(piece);
  });

  // Reinforced cloth and ammunition pouches move with the torso.
  const torso = body.getObjectByName('Abdomen');
  if (torso) {
    const p = torso.getWorldPosition(new THREE.Vector3());
    const harness = new THREE.Group();
    const pouch = geo('fieldpouch', () => new THREE.BoxGeometry(.085, .135, .055));
    const fastener = geo('fieldfastener', () => new THREE.BoxGeometry(.038, .026, .01));
    const width = style === 'phantom' ? 2 : 3;
    for (let i = 0; i < width; i += 1) {
      const x = (i - (width - 1) / 2) * .094;
      harness.add(mesh(pouch, M.cloth, x, 0, 0));
      harness.add(mesh(fastener, M.trim, x, .035, .031));
    }
    const at = p.add(new THREE.Vector3(0, .035 * fit, .166 * fit));
    if (hang(body, torso.name, harness, at, fit)) added.push(harness);
  }

  // A glowing core on the chest.
  const chest = body.getObjectByName('Chest');
  if (chest && style !== 'phantom') {
    const p = chest.getWorldPosition(new THREE.Vector3());
    const core = new THREE.Group();
    core.add(mesh(geo('coreplate', () => new THREE.BoxGeometry(0.26, 0.2, 0.06)), M.plate));
    core.add(mesh(geo('coreglow', () => new THREE.CircleGeometry(0.045, 16)), M.glow, 0, 0, 0.032));
    const at = p.add(new THREE.Vector3(0, 0.03 * fit, 0.2 * fit));
    if (hang(body, 'Chest', core, at, fit)) added.push(core);
  }
  return added;
}

/** Glowing materials a hit flash can brighten. */
export function armorGlow(def) {
  return def.armor ? mats(def.emissive).glow : null;
}
