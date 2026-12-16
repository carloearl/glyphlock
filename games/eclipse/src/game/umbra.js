import * as THREE from 'three';

/*
 * The Umbra look (Round 10). Everything that comes through the rifts is made of the dark
 * sun's shadow: an obsidian body with veins of light running through it, a cold rim of
 * light around the silhouette, and it forms out of nothing when it spawns and burns away
 * into embers when it dies.
 *
 * It patches the models' own standard materials (onBeforeCompile), so it keeps their
 * textures, skinning and animation and costs a couple of noise lookups per pixel.
 * Original to Project Eclipse.
 */

/** One clock for every Umbra material; the engine sets it each frame. */
export const umbraClock = { value: 0 };

const OBSIDIAN = new THREE.Color(0x0b0c12);

/*
 * Armor detail (graphics pass, Dec 10): a CC0 metal-plate scan (ambientCG MetalPlates013,
 * normal in RGB, roughness in A) projected from three sides, so every body and armor piece
 * gets real panel seams, dents and worn spots without needing its own UVs.
 */
const umbraDetail = { value: null };
const umbraDetailOn = { value: 0 };
let detailRequested = false;
function requestDetail() {
  if (detailRequested || typeof document === 'undefined') return;
  detailRequested = true;
  new THREE.TextureLoader().load('/textures/armor-detail.webp', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    umbraDetail.value = tex;
    umbraDetailOn.value = 1;
  });
}

const VERT_HEAD = /* glsl */ `
varying vec3 vUmbraPos;
`;

// Position relative to the model's own origin, in world units, so the veins ride with the
// body instead of sliding across it as it walks.
const VERT_BODY = /* glsl */ `
#include <skinning_vertex>
vUmbraPos = (modelMatrix * vec4(transformed, 1.0)).xyz - modelMatrix[3].xyz;
`;

const FRAG_HEAD = /* glsl */ `
varying vec3 vUmbraPos;
uniform float uUmbraTime;
uniform float uDissolve;
uniform vec3 uSeam;
uniform vec3 uRim;
uniform vec3 uEdge;
uniform float uSeamGain;
uniform sampler2D uDetail;
uniform float uDetailOn;
uniform float uDetailScale;
float umbraHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float umbraNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(umbraHash(i), umbraHash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(umbraHash(i + vec3(0.0, 1.0, 0.0)), umbraHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(umbraHash(i + vec3(0.0, 0.0, 1.0)), umbraHash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(umbraHash(i + vec3(0.0, 1.0, 1.0)), umbraHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
`;

// Triplanar plate detail: whiteout-blended normals and roughness from the armor scan.
const FRAG_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
if (uDetailOn > 0.5) {
  vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 bw = pow(abs(wN), vec3(4.0));
  bw /= (bw.x + bw.y + bw.z);
  vec3 dp = vUmbraPos * uDetailScale;
  vec4 sx = texture2D(uDetail, dp.zy);
  vec4 sy = texture2D(uDetail, dp.xz);
  vec4 sz = texture2D(uDetail, dp.xy);
  vec3 tx = sx.xyz * 2.0 - 1.0;
  vec3 ty = sy.xyz * 2.0 - 1.0;
  vec3 tz = sz.xyz * 2.0 - 1.0;
  tx = vec3(tx.xy + wN.zy, abs(tx.z) * wN.x);
  ty = vec3(ty.xy + wN.xz, abs(ty.z) * wN.y);
  tz = vec3(tz.xy + wN.xy, abs(tz.z) * wN.z);
  vec3 dn = normalize(tx.zyx * bw.x + ty.xzy * bw.y + tz.xyz * bw.z);
  normal = normalize(mix(normal, (viewMatrix * vec4(dn, 0.0)).xyz, 0.9));
  float plateRough = sx.a * bw.x + sy.a * bw.y + sz.a * bw.z;
  roughnessFactor = clamp(roughnessFactor * (0.55 + plateRough * 0.9), 0.08, 1.0);
}
`;

const FRAG_BODY = /* glsl */ `
#include <emissivemap_fragment>
{
  vec3 up = vUmbraPos;
  // Forming or burning away: pixels past the noise threshold are cut, the cut edge glows.
  if (uDissolve < 0.999) {
    float d = uDissolve * 1.15 - umbraNoise(up * 4.5);
    if (d < 0.0) discard;
    totalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.09, d)) * 4.0;
  }
  // Veins of light: thin lines where a slow noise field crosses its midpoint, pulsing upward.
  float n = umbraNoise(up * 2.6 + vec3(0.0, uUmbraTime * 0.15, 0.0));
  float vein = 1.0 - smoothstep(0.0, 0.045, abs(n - 0.5));
  float pulse = 0.55 + 0.45 * sin(uUmbraTime * 2.4 - up.y * 3.5);
  totalEmissiveRadiance += uSeam * vein * pulse * uSeamGain;
  // Rim light so the silhouette reads against any sky.
  float facing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += uRim * pow(1.0 - facing, 3.0) * 0.85;
}
`;

/**
 * Turns one standard material into Umbra. Returns its uniforms (dissolve 0..1, seam, rim
 * and edge colours) or null if the material can't take it.
 */
export function applyUmbra(material, { seam = 0xff5a2a, rim = 0x9ab8ff, edge = 0xffd9a0, seamGain = 1.6, darken = 0.62, detailScale = 1.7 } = {}) {
  if (!material || !material.isMeshStandardMaterial) return null;
  const hasFieldFinish = material.name === 'Eclipse field finish' && !!material.normalMap;
  const uniforms = {
    uUmbraTime: umbraClock,
    uDissolve: { value: 1 },
    uSeam: { value: new THREE.Color(seam) },
    uRim: { value: new THREE.Color(rim) },
    uEdge: { value: new THREE.Color(edge) },
    uSeamGain: { value: seamGain },
    uDetail: umbraDetail,
    uDetailOn: hasFieldFinish ? { value: 0 } : umbraDetailOn,
    uDetailScale: { value: detailScale },
  };
  requestDetail();
  // Obsidian body: darker, more metal, a little glossier. Textures still show through.
  if (material.color) material.color.lerp(OBSIDIAN, darken);
  if (!hasFieldFinish) {
    material.metalness = Math.max(material.metalness ?? 0, 0.55);
    material.roughness = Math.min(material.roughness ?? 1, 0.42);
  }
  material.onBeforeCompile = (shader) => {
    if (!shader.fragmentShader.includes('#include <emissivemap_fragment>')) return;
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <skinning_vertex>', VERT_BODY);
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader.replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_BODY);
  };
  material.customProgramCacheKey = () => 'eclipse-umbra-2';
  material.needsUpdate = true;
  return uniforms;
}

/**
 * Applies Umbra to every mesh under a model. Shared materials (armor pieces) are cloned so
 * each enemy can form and burn away on its own; plain glow materials are switched off while
 * the body is incomplete. Returns a controller.
 */
export function umbraModel(root, opts = {}) {
  const sets = [];
  const owned = [];
  const glows = [];
  const done = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.material || o.material.visible === false) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const next = list.map((m) => {
      if (done.has(m)) return done.get(m);
      if (m.isMeshStandardMaterial) {
        const mine = opts.ownMaterials?.has(m) ? m : m.clone();
        if (mine !== m) owned.push(mine);
        const u = applyUmbra(mine, { ...opts, darken: opts.ownMaterials?.has(m) ? opts.darken ?? 0.62 : 0.25 });
        if (u) sets.push(u);
        done.set(m, mine);
        return mine;
      }
      glows.push(o);
      done.set(m, m);
      return m;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
  let level = 1;
  return {
    /** 0 = gone, 1 = whole. */
    setDissolve(v) {
      const x = Math.max(0, Math.min(1, v));
      if (x === level) return;
      level = x;
      sets.forEach((u) => {
        u.uDissolve.value = x;
      });
      const on = x > 0.85;
      glows.forEach((g) => {
        g.visible = on;
      });
    },
    setEdge(hex) {
      sets.forEach((u) => u.uEdge.value.setHex(hex));
    },
    setRim(hex) {
      sets.forEach((u) => u.uRim.value.setHex(hex));
    },
    dispose() {
      owned.forEach((m) => m.dispose());
    },
  };
}
