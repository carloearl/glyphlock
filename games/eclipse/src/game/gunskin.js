import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Gun finish shared by the first-person viewmodel and the loadout preview, so the gun
 * you pick is the gun you hold. The look follows the operator art: dark carbon-weave
 * plates under a clear lacquer, brushed gunmetal on the working parts, and thin panel
 * seams that glow in the operator's accent colour (bloom turns them into light strips).
 *
 * Everything is drawn on canvases at runtime (no texture downloads). The maps use a
 * box-projected second UV set (uv1), so they sit on any model without touching its own UVs.
 */

export const GUN_MODELS = {
  rifle: ['gun-rifle-1', 'gun-rifle-2', 'gun-rifle-3'],
  smg: ['gun-smg-1', 'gun-smg-2', 'gun-smg-2'],
  heavy: ['gun-heavy-1', 'gun-heavy-2', 'gun-heavy-2'],
  lance: ['gun-lance-1', 'gun-lance-2', 'gun-lance-2'],
};

/** Model key for a gun profile at a tier (1-3). */
export function gunModelKey(pd = {}, shape = 'rifle', tier = 1) {
  const list = GUN_MODELS[pd.model] || GUN_MODELS[shape] || GUN_MODELS.rifle;
  return list[Math.min(list.length, tier || 1) - 1];
}

let maps = null;

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/** A height field to a tangent-space normal map. */
function normalFrom(height, size, strength) {
  const out = canvas(size);
  const g = out.getContext('2d');
  const img = g.createImageData(size, size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return out;
}

function tex(c, repeat, color = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.channel = 1;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Carbon 2x2 twill, brushed metal grain and a sparse seam pattern. Built once. */
export function gunMaps() {
  if (maps) return maps;
  const S = 128;
  const cell = 8;

  // Carbon twill: tows alternate direction in a stepped diagonal.
  const h = new Float32Array(S * S);
  const rough = canvas(S);
  const rg = rough.getContext('2d');
  const rimg = rg.createImageData(S, S);
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const along = ((cx + cy) >> 1) % 2 === 0;
      const u = (along ? x % cell : y % cell) / cell;
      const v = (along ? y % cell : x % cell) / cell;
      const crown = Math.sin(Math.PI * v); // each tow is a rounded bundle
      const fibre = 0.08 * Math.sin(u * Math.PI * 10 + v * 3);
      h[y * S + x] = crown * 0.9 + fibre;
      const i = (y * S + x) * 4;
      const r = 120 + (along ? 0 : 40) - crown * 50;
      rimg.data[i] = r;
      rimg.data[i + 1] = r;
      rimg.data[i + 2] = r;
      rimg.data[i + 3] = 255;
    }
  }
  rg.putImageData(rimg, 0, 0);
  const carbonNormal = normalFrom(h, S, 2.2);

  // Carbon colour: a soft two-tone so the weave reads even in dim light.
  const col = canvas(S);
  const cg = col.getContext('2d');
  const cimg = cg.createImageData(S, S);
  for (let p = 0; p < S * S; p += 1) {
    const x = p % S;
    const y = (p / S) | 0;
    const along = ((Math.floor(x / cell) + Math.floor(y / cell)) >> 1) % 2 === 0;
    const k = 0.62 + h[p] * 0.38 + (along ? 0.06 : -0.06);
    const i = p * 4;
    cimg.data[i] = 255 * k;
    cimg.data[i + 1] = 255 * k;
    cimg.data[i + 2] = 255 * k;
    cimg.data[i + 3] = 255;
  }
  cg.putImageData(cimg, 0, 0);

  // Brushed metal: long streaks along one axis.
  const brushed = canvas(S);
  const bg = brushed.getContext('2d');
  bg.fillStyle = '#6a6a6a';
  bg.fillRect(0, 0, S, S);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 420; i += 1) {
    const g = 70 + rnd() * 90;
    bg.strokeStyle = `rgba(${g},${g},${g},0.55)`;
    bg.lineWidth = 0.5 + rnd();
    const y = rnd() * S;
    bg.beginPath();
    bg.moveTo(-4, y);
    bg.lineTo(S + 4, y + (rnd() - 0.5) * 2);
    bg.stroke();
  }

  // Seams: one panel line per tile plus a short notch, black elsewhere.
  const seam = canvas(S);
  const sg = seam.getContext('2d');
  sg.fillStyle = '#000';
  sg.fillRect(0, 0, S, S);
  sg.fillStyle = '#fff';
  sg.fillRect(0, S * 0.5 - 1, S * 0.72, 2);
  sg.fillRect(S * 0.72, S * 0.5 - 1, 2, S * 0.18);
  sg.fillRect(S * 0.2, S * 0.12, S * 0.16, 1.5);

  maps = {
    carbon: tex(col, 2.5, true),
    carbonRough: tex(rough, 2.5),
    carbonNormal: tex(carbonNormal, 2.5),
    brushedRough: tex(brushed, 3),
    seam: tex(seam, 1.6, true),
  };
  return maps;
}

/** Adds a box-projected uv1 (about 1 unit per model metre) to every mesh that lacks one. */
export function addBoxUv(object) {
  object.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.geometry.getAttribute('uv1')) return;
    const g = o.geometry;
    const pos = g.getAttribute('position');
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const nor = g.getAttribute('normal');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      let u;
      let v;
      if (ax >= ay && ax >= az) {
        u = pos.getZ(i);
        v = pos.getY(i);
      } else if (ay >= az) {
        u = pos.getX(i);
        v = pos.getZ(i);
      } else {
        u = pos.getX(i);
        v = pos.getY(i);
      }
      uv[i * 2] = u * 4;
      uv[i * 2 + 1] = v * 4;
    }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  });
}

const studios = new WeakMap();

/**
 * A soft studio reflection (three's RoomEnvironment, pre-filtered once per renderer).
 * Guns use it in place of the sky so they catch the same highlights in the field as on
 * the loadout screen, whatever the world's light.
 */
export function studioEnv(renderer) {
  if (!renderer) return null;
  if (studios.has(renderer)) return studios.get(renderer);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  room.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  pmrem.dispose();
  studios.set(renderer, env);
  return env;
}

const tmp = new THREE.Color();
const luminance = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/**
 * Re-finishes a cloned gun model in place.
 * @param {{object: THREE.Object3D, materials: THREE.Material[]}} gun result of cloneModel(..., { ownMaterials: true })
 * @param {object} o accentHex, tint (field-weapon colour or null), tier 1-3, wrap (WRAPS entry or null), rich (physical lacquer, off on low quality)
 * @returns {THREE.Material[]} the gun's materials after the swap
 */
export function dressGun(gun, { accentHex = 0xffb254, tint = null, tier = 1, wrap = null, rich = true, env = null } = {}) {
  const m = gunMaps();
  addBoxUv(gun.object);
  const swapped = new Map();
  const finish = wrapAlbedo(wrap);
  const seamGlow = tier === 3 ? 3.2 : tier === 2 ? 2.4 : 1.7;
  const make = (src) => {
    if (swapped.has(src)) return swapped.get(src);
    if (src.name === 'Eclipse field finish' && src.map && src.normalMap && src.emissiveMap) {
      const fieldFinish = src.clone();
      fieldFinish.color.multiplyScalar(0.46);
      if (tint) fieldFinish.color.lerp(tmp.setHex(tint), 0.24);
      if (wrap && wrap.color != null) fieldFinish.color.lerp(tmp.setHex(wrap.color), 0.48);
      if (wrap?.glow != null) fieldFinish.emissive.setHex(wrap.glow);
      if (wrap?.metal != null) fieldFinish.metalness = wrap.metal;
      if (wrap?.rough != null) fieldFinish.roughness = wrap.rough;
      if (finish) {
        fieldFinish.map = finish;
        fieldFinish.color.set(0xe0e0e0);
      }
      if (env) fieldFinish.envMap = env;
      fieldFinish.userData.seam = true;
      swapped.set(src, fieldFinish);
      return fieldFinish;
    }
    const base = src.color ? src.color.clone() : new THREE.Color(0x333333);
    if (tint) base.lerp(tmp.setHex(tint), 0.45);
    if (wrap && wrap.color !== null && wrap.color !== undefined) base.lerp(tmp.setHex(wrap.color), 0.72);
    const dark = luminance(base) < 0.32;
    const Mat = rich ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const mat = new Mat({
      color: finish ? 0xe0e0e0 : dark ? base.clone().multiplyScalar(0.55).addScalar(0.03) : base,
      map: finish || (dark ? m.carbon : null),
      roughness: dark ? 0.5 : 0.34,
      roughnessMap: dark ? m.carbonRough : m.brushedRough,
      normalMap: dark ? m.carbonNormal : null,
      normalScale: new THREE.Vector2(0.45, 0.45),
      metalness: dark ? 0.35 : 0.88,
      emissive: new THREE.Color(wrap?.glow ?? accentHex),
      emissiveMap: dark ? m.seam : null,
      emissiveIntensity: dark ? seamGlow : tier > 1 || tint ? 0.1 : 0,
      envMap: env,
      envMapIntensity: env ? 0.95 : 1.35,
      vertexColors: !!src.vertexColors,
      transparent: !!src.transparent,
      opacity: src.opacity ?? 1,
      side: src.side,
    });
    if (rich) {
      mat.clearcoat = dark ? 0.9 : 0.25;
      mat.clearcoatRoughness = dark ? 0.12 : 0.3;
    }
    if (wrap && wrap.metal !== undefined && !dark) mat.metalness = wrap.metal;
    if (wrap && wrap.rough !== undefined) mat.roughness = Math.max(wrap.rough, dark ? 0.35 : 0.15);
    mat.userData.seam = dark;
    swapped.set(src, mat);
    return mat;
  };
  gun.object.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(make) : make(o.material);
  });
  gun.materials.forEach((x) => x.dispose());
  gun.materials = [...swapped.values()];
  return gun.materials;
}

const finishes = new Map();

export function wrapAlbedo(wrap) {
  if (!wrap?.pattern) return null;
  if (finishes.has(wrap.id)) return finishes.get(wrap.id);
  const size = 256;
  const tile = canvas(size);
  const ctx = tile.getContext('2d');
  const [base, panel, stripe] = wrap.pattern;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (const offset of [-256, 0, 256]) {
    ctx.save();
    ctx.translate(offset, 0);
    ctx.fillStyle = panel;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(152, 0);
    ctx.lineTo(258, size);
    ctx.lineTo(138, size);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = stripe;
    ctx.lineWidth = wrap.id === 'basalt' ? 6 : 15;
    ctx.beginPath();
    ctx.moveTo(172, 0);
    ctx.lineTo(278, size);
    ctx.stroke();
    ctx.restore();
  }
  if (wrap.id === 'emberwave' || wrap.id === 'ionweave') {
    ctx.fillStyle = base;
    ctx.fillRect(0,0,size,size);
    for (let row = -1; row <= 16; row++) {
      ctx.beginPath();
      for (let x=0; x<=size; x+=2) {
        const phase = x*Math.PI/64 + row*.22;
        const curve = wrap.id === 'emberwave' ? Math.sin(phase)*15 + Math.sin(phase*2)*4 :
          Math.abs(((x+(row%2)*16)%32)-16)*.7;
        ctx.lineTo(x, row*16+curve);
      }
      ctx.strokeStyle = row%4 === 0 ? stripe : panel;
      ctx.lineWidth = row%4 === 0 ? 3 : 9;
      ctx.stroke();
    }
  }
  for (let i = 0; i < 680; i += 1) {
    const x = (i * 103 + Math.floor(i / 9) * 13) % size;
    const y = (i * 47 + Math.floor(i / 11) * 5) % size;
    ctx.fillStyle = i % 6 === 0 ? '#fff3d966' : '#111b2630';
    ctx.fillRect(x, y, i % 5 + 1, 1);
  }
  const map = new THREE.CanvasTexture(tile);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.channel = 1;
  map.anisotropy = 4;
  finishes.set(wrap.id, map);
  return map;
}

/** Carbon armour for the forearm and glove, with a seam glow in the accent. */
export function armorMaterials(accentHex, rich = true, env = null) {
  const m = gunMaps();
  const Mat = rich ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const plate = new Mat({
    color: 0x2a2d33,
    map: m.carbon,
    roughnessMap: m.carbonRough,
    normalMap: m.carbonNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.48,
    metalness: 0.4,
    envMap: env,
    envMapIntensity: env ? 0.9 : 1.3,
  });
  if (rich) {
    plate.clearcoat = 0.85;
    plate.clearcoatRoughness = 0.14;
  }
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a404a, roughnessMap: m.brushedRough, roughness: 0.36, metalness: 0.85, envMap: env, envMapIntensity: env ? 0.95 : 1.3 });
  const glow = new THREE.MeshBasicMaterial({ color: accentHex, fog: false, toneMapped: false });
  return { plate, metal, glow };
}

/**
 * The armoured forearm and glove that hold the gun: carbon plates, a brushed bracer
 * and glowing seam rings like the operator art. Returns a group in viewmodel space.
 */
export function buildForearm(accentHex, rich = true, { radius = 0.07, length = 0.46, env = null } = {}) {
  const { plate, metal, glow } = armorMaterials(accentHex, rich, env);
  const arm = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.95, radius * 1.15, length, 14), plate);
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.z = length * 0.43;
  // Two raised plates over the top of the forearm.
  for (let i = 0; i < 2; i += 1) {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.18, length * 0.3, 14, 1, true, -1.2, 2.4),
      plate
    );
    p.rotation.x = Math.PI / 2;
    p.position.z = length * (0.18 + i * 0.34);
    arm.add(p);
  }
  const bracer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.2, radius * 1.25, length * 0.28, 14), metal);
  bracer.rotation.x = Math.PI / 2;
  bracer.position.z = length * 0.15;
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.24, 0.005, 6, 28), glow);
  ringA.position.z = length * 0.31;
  const ringB = ringA.clone();
  ringB.position.z = length * 0.02;
  // A thin light strip along the outer edge of the forearm.
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, length * 0.5), glow);
  strip.position.set(radius * 0.95, radius * 0.55, length * 0.55);
  const knuckles = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.45, radius * 1.15, radius * 1.6), plate);
  knuckles.position.set(0, radius * 0.3, -radius * 0.85);
  const knuckleGlow = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.2, 0.006, 0.006), glow);
  knuckleGlow.position.set(0, radius * 0.9, -radius * 1.5);
  arm.add(sleeve, bracer, ringA, ringB, strip, knuckles, knuckleGlow);
  addBoxUv(arm);
  return arm;
}

/* ---------------- Eclipse signature parts: sight, flash, power cells ---------------- */

const texCache = new Map();

function cachedTexture(key, draw, size = 256) {
  if (texCache.has(key)) return texCache.get(key);
  const c = canvas(size);
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

/**
 * The Eclipse sight: a thin ring of corona light around an open centre, four short
 * ticks, and the bright "diamond ring" bead where the sun breaks past the moon's edge.
 * Drawn white; the sprite tints it with the operator's accent.
 */
export function eclipseSightTexture() {
  return cachedTexture('sight', (g, S) => {
    const c = S / 2;
    const r = S * 0.3;
    const halo = g.createRadialGradient(c, c, r * 0.86, c, c, r * 1.32);
    halo.addColorStop(0, 'rgba(255,255,255,0)');
    halo.addColorStop(0.18, 'rgba(255,255,255,0.75)');
    halo.addColorStop(0.32, 'rgba(255,255,255,0.22)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(c, c, r * 1.32, 0, Math.PI * 2);
    g.arc(c, c, r * 0.86, 0, Math.PI * 2, true);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = S * 0.008;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
    // Ticks at the four quarters, inside the ring.
    g.lineWidth = S * 0.01;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r * 0.7, c + Math.sin(a) * r * 0.7);
      g.lineTo(c + Math.cos(a) * r * 0.86, c + Math.sin(a) * r * 0.86);
      g.stroke();
    }
    // Centre point.
    g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath();
    g.arc(c, c, S * 0.012, 0, Math.PI * 2);
    g.fill();
    // Diamond-ring bead, upper right.
    const a = -Math.PI / 4;
    const bx = c + Math.cos(a) * r;
    const by = c + Math.sin(a) * r;
    const bead = g.createRadialGradient(bx, by, 0, bx, by, S * 0.09);
    bead.addColorStop(0, 'rgba(255,255,255,1)');
    bead.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    bead.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = bead;
    g.fillRect(bx - S * 0.1, by - S * 0.1, S * 0.2, S * 0.2);
  });
}

/** Muzzle corona: a dark core with uneven rays, like the eclipsed sun, for the second flash layer. */
export function coronaFlashTexture() {
  return cachedTexture('corona', (g, S) => {
    const c = S / 2;
    let seed = 5;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    g.translate(c, c);
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.2;
      const len = S * (0.22 + rnd() * 0.26);
      const w = S * (0.018 + rnd() * 0.03);
      const grad = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w);
      g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      g.lineTo(Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w);
      g.fill();
    }
    const ring = g.createRadialGradient(0, 0, S * 0.05, 0, 0, S * 0.16);
    ring.addColorStop(0, 'rgba(255,255,255,0)');
    ring.addColorStop(0.55, 'rgba(255,255,255,1)');
    ring.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = ring;
    g.beginPath();
    g.arc(0, 0, S * 0.16, 0, Math.PI * 2);
    g.fill();
  });
}

/**
 * A power cell: a short carbon capsule with brushed caps and a glowing core band.
 * Used as the magazine that swaps on reload and, smaller, as the spent cells each
 * shot ejects. Returns { mesh, glow } so the caller can fade the glow.
 */
export function buildCell(accentHex, { radius = 0.018, length = 0.07, env = null, rich = true } = {}) {
  const { plate, metal } = armorMaterials(accentHex, rich, env);
  const glow = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 1, toneMapped: false, fog: false });
  const cell = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length * 0.7, 10), plate);
  const capA = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 0.9, length * 0.15, 10), metal);
  capA.position.y = length * 0.42;
  const capB = capA.clone();
  capB.position.y = -length * 0.42;
  capB.rotation.z = Math.PI;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, length * 0.16, 10), glow);
  cell.add(body, capA, capB, core);
  addBoxUv(cell);
  return { mesh: cell, glow };
}
