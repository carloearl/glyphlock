import { CONTENT_ID } from './release';
import { ART_MODELS, loadArtManifest } from './artSlots';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/*
 * Free-license 3D models (all CC0: characters and guns by Quaternius, scenery by Poly Haven; see CREDITS.md and public/models/LICENSES.md).
 * Each one is normalised on load: feet at y = 0, centred on x/z, and scaled to a known height,
 * so the rest of the game can think in metres.
 */
const BASE = '/models/packed/';

export const MODEL_LIST = {
  // enemies (Raiders and Stalkers share one soldier model; see enemies.js)
  trooper: { file: 'char-trooper.glb', height: 1.8 },
  swarmer: {file:'enemy-swarmer.glb',height:1.72},
  // Wisp: the flying scout (Cyberpunk Game Kit drone).
  drone: { file: 'enemy-drone.glb', height: 1.1 },
  lancer: { file: 'enemy-lancer.glb', height: 1.9 },
  sentinel: { file: 'enemy-sentinel.glb', height: 2.0 },
  brute: { file: 'enemy-brute.glb', height: 3.2 },
  warden: { file: 'boss-mech.glb', height: 7.2 },
  // pickups
  lootbox: { file: 'lootbox.glb', height: 0.75 },
  medkit: { file: 'pickup-health.glb', height: 0.55 },
  // weapons (length normalised instead of height)
  'gun-rifle-1': { file: 'gun-rifle-1.glb', length: 0.78 },
  'gun-rifle-2': { file: 'gun-rifle-2.glb', length: 0.8 },
  'gun-rifle-3': { file: 'gun-rifle-3.glb', length: 0.82 },
  'gun-smg-1': { file: 'gun-smg-1.glb', length: 0.6 },
  'gun-smg-2': { file: 'gun-smg-2.glb', length: 0.66 },
  'gun-heavy-1': { file: 'gun-heavy-1.glb', length: 0.86 },
  'gun-heavy-2': { file: 'gun-heavy-2.glb', length: 0.9 },
  'gun-lance-1': { file: 'gun-lance-1.glb', length: 0.98 },
  'gun-lance-2': { file: 'gun-lance-2.glb', length: 1.02 },
  // nature
  // Scenery: Poly Haven photo-scanned CC0 models (see public/models/LICENSES.md).
  pine1: { file: 'ph-tree-a.glb', height: 7.5 },
  pine3: { file: 'ph-tree-b.glb', height: 8.5 },
  oak1: { file: 'ph-tree-c.glb', height: 7 },
  oak3: { file: 'ph-tree-d.glb', height: 8 },
  birch1: { file: 'ph-tree-e.glb', height: 7.5 },
  pine1Far: { file: 'ph-tree-a-far.glb', height: 7.5 },
  pine3Far: { file: 'ph-tree-b-far.glb', height: 8.5 },
  oak1Far: { file: 'ph-tree-c-far.glb', height: 7 },
  oak3Far: { file: 'ph-tree-d-far.glb', height: 8 },
  birch1Far: { file: 'ph-tree-e-far.glb', height: 7.5 },
  bush: { file: 'ph-shrub.glb', height: 1.3 },
  berries: { file: 'ph-fern.glb', height: 0.9 },
  rock1: { file: 'ph-rock-a.glb', height: 1 },
  rock2: { file: 'ph-rock-b.glb', height: 1 },
  grass1: { file: 'ph-fern-lite.glb', height: 0.55 },
  stump: { file: 'ph-stump.glb', height: 0.6 },
  log: { file: 'ph-branches.glb', height: 0.45 },
};

const cache = new Map();
let loading = null;

function normalise(key, gltf) {
  const spec = MODEL_LIST[key];
  const root = gltf.scene;
  // Some packs ship their scene lights; drop them so a spawn never adds lights (and shader rebuilds).
  const lights = [];
  root.traverse((o) => { if (o.isLight) lights.push(o); });
  lights.forEach((l) => l.parent?.remove(l));
  // Astra's guns are authored muzzle +Z; the stand-ins (and the viewmodel code) expect +X.
  if (spec.art && spec.gun) root.rotation.y += Math.PI / 2;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const size = box.getSize(new THREE.Vector3());

  let scale = 1;
  if (spec.native) scale = 1;
  else if (spec.length) scale = spec.length / Math.max(size.x, size.z, 0.0001);
  else if (spec.height) scale = spec.height / Math.max(size.y, 0.0001);

  // Wrap so callers can freely move, rotate and scale the outer group.
  const inner = new THREE.Group();
  inner.add(root);
  root.scale.multiplyScalar(scale);
  root.position.set(-(box.min.x + size.x / 2) * scale, -box.min.y * scale, -(box.min.z + size.z / 2) * scale);
  if (spec.length) root.position.y = -(box.min.y + size.y / 2) * scale;

  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = !o.isSkinnedMesh;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        // Keep models readable under the dusk light: no mirror-black metal, no blown-out shine.
        if ('metalness' in m) m.metalness = Math.min(m.metalness ?? 0, 0.6);
        if ('roughness' in m && m.metalness > 0.3) m.roughness = Math.max(m.roughness ?? 1, 0.38);
        if ('envMapIntensity' in m) m.envMapIntensity = 1;
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        // Leaf cards: cut-out instead of sorted transparency, so instanced foliage draws in one pass.
        if (m.transparent && m.alphaMap === null && m.map) {
          m.transparent = false;
          m.alphaTest = Math.max(m.alphaTest || 0, 0.5);
          m.depthWrite = true;
        }
        if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      });
      // Characters, weapons and props cast real shadows; the static scenery decides its own.
      if (!spec.length) o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    scene: inner,
    animations: gltf.animations || [],
    size: size.multiplyScalar(scale),
    skinned: (() => {
      let s = false;
      root.traverse((o) => {
        if (o.isSkinnedMesh) s = true;
      });
      return s;
    })(),
  };
}

/** Loads every model once. onProgress(0..1). Resolves even if a few fail (those fall back to shapes). */
/** Points every filled art slot at Astra's file (public/models/<name>.glb), keeping the key's sizing. */
function applyArtSlots(art) {
  for (const name of art.models) {
    const slot = ART_MODELS[name];
    for (const key of slot.keys) {
      const prev = MODEL_LIST[key] || {};
      // Phone-ready copy (meshopt + WebP, made by scripts/optimize-art.sh); the source file is the fallback.
      const spec = { url: '/models/art/' + name + '.glb', source: '/models/' + name + '.glb', art: true, gun: !!slot.gun };
      if (slot.native) spec.native = true;
      else if (slot.gun) spec.length = slot.length || prev.length || 0.8;
      else spec.height = slot.height || prev.height || 2;
      MODEL_LIST[key] = spec;
    }
  }
}

export function preloadAssets(onProgress = () => {}) {
  if (loading) return loading;
  loading = loadArtManifest().then((art) => {
    applyArtSlots(art);
    return loadModels(onProgress);
  });
  return loading;
}

function loadModels(onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const keys = Object.keys(MODEL_LIST);
  let done = 0;
  return Promise.all(
    keys.map(
      (key) =>
        new Promise((resolve) => {
          const load = (url, retry) => loader.load(
            url + '?v=' + CONTENT_ID,
            (gltf) => {
              try {
                cache.set(key, normalise(key, gltf));
              } catch (err) {
                console.warn('model failed to prepare', key, err);
              }
              done += 1;
              onProgress(done / keys.length);
              resolve();
            },
            undefined,
            (err) => {
              // An art slot whose optimised copy is missing falls back to the source file.
              if (retry) return load(retry, null);
              console.warn('model failed to load', key, err);
              done += 1;
              onProgress(done / keys.length);
              resolve();
            }
          );
          const spec = MODEL_LIST[key];
          load(spec.url || BASE + spec.file, spec.source || null);
        })
    )
  );
}

export function hasModel(key) {
  return cache.has(key);
}

export function modelInfo(key) {
  return cache.get(key) || null;
}

/** A fresh copy of a model. Skinned models get their own skeleton; materials are shared unless ownMaterials. */
export function cloneModel(key, { ownMaterials = false } = {}) {
  const entry = cache.get(key);
  if (!entry) return null;
  const object = entry.skinned ? cloneSkinned(entry.scene) : entry.scene.clone(true);
  const materials = [];
  if (ownMaterials) {
    const seen = new Map();
    object.traverse((o) => {
      if (!o.isMesh) return;
      const swap = (m) => {
        if (!seen.has(m)) {
          const c = m.clone();
          seen.set(m, c);
          materials.push(c);
        }
        return seen.get(m);
      };
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
  }
  return { object, animations: entry.animations, size: entry.size.clone(), materials };
}

/**
 * Flattens a static model into a list of { geometry, material } in model space,
 * for InstancedMesh scattering (trees, rocks, grass).
 */
export function flattenModel(key) {
  const entry = cache.get(key);
  if (!entry) return [];
  entry.scene.updateMatrixWorld(true);
  const parts = [];
  entry.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.length === 1) {
      parts.push({ geometry: g, material: mats[0] });
    } else {
      // Multi-material mesh: split by group.
      g.groups.forEach((grp) => {
        const sub = g.clone();
        sub.clearGroups();
        if (sub.index) {
          const idx = sub.index.array.slice(grp.start, grp.start + grp.count);
          sub.setIndex(Array.from(idx));
        }
        parts.push({ geometry: sub, material: mats[grp.materialIndex] || mats[0] });
      });
    }
  });
  return parts;
}

/** Find an animation clip by loose name ("Run", "Death"...). */
export function findClip(animations, ...names) {
  for (const name of names) {
    const lower = name.toLowerCase();
    const clip = animations.find((a) => {
      const n = a.name.toLowerCase().split('|').pop();
      return n === lower;
    });
    if (clip) return clip;
  }
  for (const name of names) {
    const clip = animations.find((a) => a.name.toLowerCase().includes(name.toLowerCase()));
    if (clip) return clip;
  }
  return null;
}
