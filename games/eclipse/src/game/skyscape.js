import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The big sky: a nebula baked once into a small texture, a ringed giant planet, original
 * capital ships hanging in the haze, an orbital ring, and small craft that streak across
 * now and then. All of it is far away, cheap to draw, and kept out of the fog.
 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- nebula texture: equirectangular, seamless left to right ---------- */

function valueNoise3(seed) {
  const r = rng(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    perm[i] = i;
    vals[i] = r();
  }
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < 256; i += 1) perm[i + 256] = perm[i];
  const h = (x, y, z) => vals[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const xf = s(x - xi);
    const yf = s(y - yi);
    const zf = s(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    const x00 = l(h(xi, yi, zi), h(xi + 1, yi, zi), xf);
    const x10 = l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf);
    const x01 = l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf);
    const x11 = l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf);
    return l(l(x00, x10, yf), l(x01, x11, yf), zf);
  };
}

let nebulaTex = null;

/** R: cloud density. G: a second, warped layer used to shift colour. B: dark dust lanes. */
export function nebulaTexture() {
  if (nebulaTex) return nebulaTex;
  const W = 512;
  const H = 256;
  const n1 = valueNoise3(7);
  const n2 = valueNoise3(19);
  const fbm = (fn, x, y, z, oct) => {
    let sum = 0;
    let amp = 0.5;
    let f = 1;
    for (let o = 0; o < oct; o += 1) {
      sum += amp * fn(x * f, y * f, z * f);
      f *= 2.03;
      amp *= 0.5;
    }
    return sum;
  };
  const data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j += 1) {
    const v = j / (H - 1);
    const lat = (v - 0.5) * Math.PI;
    const cy = Math.sin(lat);
    const cr = Math.cos(lat);
    for (let i = 0; i < W; i += 1) {
      const lon = (i / W) * Math.PI * 2;
      const x = Math.cos(lon) * cr * 2.2;
      const z = Math.sin(lon) * cr * 2.2;
      const y = cy * 2.2;
      const w = fbm(n2, x + 5.2, y + 1.3, z + 9.1, 3);
      const d = fbm(n1, x + w * 1.6, y + w * 1.2, z - w * 1.4, 5);
      const g = fbm(n2, x * 1.7 - 3, y * 1.7 + w, z * 1.7 + 2, 4);
      const lanes = fbm(n1, x * 3.1 + 11, y * 3.1, z * 3.1 - 7, 4);
      const k = (j * W + i) * 4;
      data[k] = Math.max(0, Math.min(255, (d - 0.36) * 2.6 * 255));
      data[k + 1] = Math.max(0, Math.min(255, g * 255));
      data[k + 2] = Math.max(0, Math.min(255, (lanes - 0.45) * 3.2 * 255));
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  nebulaTex = tex;
  return tex;
}

/** GLSL for the sky dome: nebula colour from a direction. Used by world.js's sky shader. */
export const NEBULA_GLSL = `
  uniform sampler2D nebula;
  uniform vec3 nebulaA;
  uniform vec3 nebulaB;
  uniform float nebulaAmt;
  vec3 nebulaAt(vec3 d, float h, float sunS){
    vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec4 n = texture2D(nebula, uv);
    float dens = n.r * (1.0 - n.b * 0.85);
    vec3 c = mix(nebulaA, nebulaB, n.g);
    float fade = smoothstep(0.04, 0.45, h) * (1.0 - smoothstep(0.55, 0.95, sunS));
    return c * dens * fade * nebulaAmt;
  }
`;

/* ---------- giant planet with rings ---------- */

function planetMaterial(sunDir, colors) {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone() },
      nebula: { value: nebulaTexture() },
      c1: { value: new THREE.Color(colors[0]) },
      c2: { value: new THREE.Color(colors[1]) },
      c3: { value: new THREE.Color(colors[2]) },
      atmo: { value: new THREE.Color(colors[3]) },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vL; varying vec3 vV;
      void main(){
        vL = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 sunDir; uniform sampler2D nebula; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 atmo;
      varying vec3 vN; varying vec3 vL; varying vec3 vV;
      void main(){
        float lat = vL.y;
        vec2 uv = vec2(atan(vL.z, vL.x) / 6.2831853 + 0.5, lat * 0.18 + 0.5);
        vec4 t = texture2D(nebula, uv);
        float band = sin(lat * 23.0 + t.g * 5.5) * 0.5 + 0.5;
        float fine = sin(lat * 71.0 + t.r * 9.0) * 0.5 + 0.5;
        vec3 col = mix(c1, c2, band);
        col = mix(col, c3, fine * 0.35 + t.b * 0.25);
        float ndl = dot(normalize(vN), normalize(sunDir));
        float light = smoothstep(-0.12, 0.55, ndl);
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
        vec3 outc = col * (0.04 + light * 0.95) + atmo * rim * (0.15 + light * 1.1);
        gl_FragColor = vec4(outc, 1.0);
      }`,
  });
}

function ringMaterial(sunDir, inner, outer, tint) {
  return new THREE.ShaderMaterial({
    fog: false,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      sunDir: { value: sunDir.clone() },
      inner: { value: inner },
      outer: { value: outer },
      tint: { value: new THREE.Color(tint) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float inner; uniform float outer; uniform vec3 tint;
      varying vec3 vP;
      float hash(float x){ return fract(sin(x * 91.7) * 43758.5453); }
      void main(){
        float r = (length(vP.xy) - inner) / (outer - inner);
        float b = floor(r * 90.0);
        float bands = 0.35 + 0.65 * hash(b) * (0.6 + 0.4 * sin(r * 40.0));
        float gap = smoothstep(0.52, 0.55, r) * (1.0 - smoothstep(0.58, 0.61, r));
        float edge = smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.9, 1.0, r));
        float a = bands * edge * (1.0 - gap * 0.9) * 0.55;
        gl_FragColor = vec4(tint * (0.55 + bands * 0.5), a);
      }`,
  });
}

/* ---------- capital ships: original shapes from boxes and wedges ---------- */

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** A long warship: wedge prow, spine, command tower, engine block, and a lot of small plating. */
function buildCapitalShip(seed, { length = 160, greebles = 160, style = 0 } = {}) {
  const r = rng(seed);
  const L = length;
  const hull = [];
  const lights = [];
  const W = L * (style === 1 ? 0.2 : 0.14);
  const H = L * 0.07;
  // Spine and lower keel.
  hull.push(box(W, H, L * 0.72, 0, 0, -L * 0.04));
  hull.push(box(W * 0.62, H * 0.8, L * 0.6, 0, -H * 0.75, -L * 0.02));
  // Wedge prow: a four-sided cone squashed flat.
  const prow = new THREE.CylinderGeometry(0, W * 0.72, L * 0.34, 4, 1);
  prow.rotateY(Math.PI / 4);
  prow.scale(1, 1, 0.45);
  prow.rotateX(-Math.PI / 2);
  prow.translate(0, 0, -L * 0.57);
  hull.push(prow);
  // Side sponsons.
  for (const s of [-1, 1]) {
    hull.push(box(W * 0.35, H * 0.7, L * 0.38, s * W * 0.62, -H * 0.1, L * 0.05));
    if (style === 1) hull.push(box(W * 0.8, H * 0.3, L * 0.18, s * W * 0.95, 0, L * 0.18));
  }
  // Command tower toward the stern.
  hull.push(box(W * 0.42, H * 1.6, L * 0.1, 0, H * 1.2, L * 0.16));
  hull.push(box(W * 0.7, H * 0.45, L * 0.06, 0, H * 2.05, L * 0.15));
  hull.push(box(W * 0.12, H * 1.4, W * 0.12, W * 0.15, H * 2.8, L * 0.16));
  // Engine block and nozzles.
  hull.push(box(W * 1.15, H * 1.5, L * 0.12, 0, -H * 0.1, L * 0.36));
  const nozzles = [];
  const nCount = style === 1 ? 4 : 3;
  for (let i = 0; i < nCount; i += 1) {
    const x = (i - (nCount - 1) / 2) * W * 0.36;
    const n = new THREE.CylinderGeometry(H * 0.42, H * 0.55, L * 0.05, 10, 1);
    n.rotateX(Math.PI / 2);
    n.translate(x, -H * 0.1, L * 0.44);
    hull.push(n);
    nozzles.push(new THREE.Vector3(x, -H * 0.1, L * 0.47));
  }
  // Plating and fittings scattered over the top and sides.
  for (let i = 0; i < greebles; i += 1) {
    const z = (r() - 0.5) * L * 0.7;
    const top = r() < 0.6;
    const side = r() < 0.5 ? -1 : 1;
    const w = W * (0.04 + r() * 0.16);
    const h = H * (0.08 + r() * 0.35);
    const d = L * (0.008 + r() * 0.05);
    if (top) hull.push(box(w, h, d, (r() - 0.5) * W * 0.85, H * 0.5 + h / 2, z));
    else hull.push(box(h, H * (0.1 + r() * 0.5), d, side * (W / 2 + h / 2), (r() - 0.5) * H * 0.6, z));
  }
  // Rows of lit windows down both flanks and along the tower.
  const win = L * 0.0045;
  for (const s of [-1, 1]) {
    for (let row = 0; row < 3; row += 1) {
      const y = -H * 0.25 + row * H * 0.22;
      for (let z = -L * 0.36; z < L * 0.3; z += win * (2.2 + r() * 5)) {
        if (r() < 0.55) lights.push(box(win * 0.5, win * 0.5, win * 1.4, s * (W / 2 + win * 0.2), y, z));
      }
    }
  }
  for (let i = 0; i < 40; i += 1) {
    lights.push(box(win * 0.4, win * 0.5, win * 0.4, (r() - 0.5) * W * 0.4, H * (0.6 + r() * 1.9), L * 0.11 + r() * L * 0.1));
  }
  const hullGeo = mergeGeometries(hull, false);
  const lightGeo = mergeGeometries(lights, false);
  hull.forEach((g) => g.dispose());
  lights.forEach((g) => g.dispose());
  return { hullGeo, lightGeo, nozzles, length: L, height: H };
}

/** A broken orbital ring: a wide flat band in segments with lit seams. */
function buildOrbitalRing(radius, seed) {
  const r = rng(seed);
  const parts = [];
  const lights = [];
  const segs = 56;
  for (let i = 0; i < segs; i += 1) {
    if (r() < 0.16) continue; // missing sections
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 0.86) / segs) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(radius, radius, radius * 0.035, 6, 1, true, a0, a1 - a0);
    parts.push(g);
    const mid = (a0 + a1) / 2;
    const lg = new THREE.BoxGeometry(radius * 0.01, radius * 0.006, radius * 0.01);
    lg.translate(Math.sin(mid) * radius * 1.002, radius * 0.019, Math.cos(mid) * radius * 1.002);
    lights.push(lg);
  }
  const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()), false);
  const lgeo = mergeGeometries(lights.map((g) => g.toNonIndexed()), false);
  parts.forEach((g) => g.dispose());
  lights.forEach((g) => g.dispose());
  return { geo, lgeo };
}

/** A small craft for fly-bys: arrow body, two fins. */
function buildFighter() {
  const body = new THREE.CylinderGeometry(0, 0.55, 4.2, 4, 1);
  body.rotateY(Math.PI / 4);
  body.scale(1, 0.4, 1);
  body.rotateX(-Math.PI / 2);
  const finL = box(2.6, 0.08, 1.1, -1.1, 0, 1.1);
  const finR = box(2.6, 0.08, 1.1, 1.1, 0, 1.1);
  const tail = box(0.1, 0.9, 0.9, 0, 0.45, 1.5);
  const g = mergeGeometries([body.toNonIndexed(), finL.toNonIndexed(), finR.toNonIndexed(), tail.toNonIndexed()], false);
  [body, finL, finR, tail].forEach((x) => x.dispose());
  return g;
}

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  s.scale.setScalar(size);
  s.userData.bloom = true;
  return s;
}

/** Point on the sky at an azimuth (degrees from the sun's bearing) and elevation, at a distance. */
function skyPoint(sunDir, azDeg, elDeg, dist) {
  const base = Math.atan2(sunDir.z, sunDir.x);
  const az = base + (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.sin(az) * Math.cos(el) * dist);
}

export function createSkyscape(scene, sunDir, { mobile = false } = {}) {
  const root = new THREE.Group();
  root.name = 'skyscape';
  scene.add(root);

  /* Planet and rings, well away from the eclipse. */
  const planetGroup = new THREE.Group();
  const planetR = 62;
  const pMat = planetMaterial(sunDir, [0x5a4a6e, 0xb89a7c, 0x2c2a44, 0x8fb8ff]);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(planetR, mobile ? 48 : 72, mobile ? 32 : 48), pMat);
  planet.frustumCulled = false;
  planetGroup.add(planet);
  const rMat = ringMaterial(sunDir, planetR * 1.35, planetR * 2.3, 0xd8c3a5);
  const ring = new THREE.Mesh(new THREE.RingGeometry(planetR * 1.35, planetR * 2.3, 160, 1), rMat);
  ring.rotation.x = -Math.PI / 2 + 0.32;
  ring.rotation.y = 0.18;
  planetGroup.add(ring);
  planetGroup.rotation.z = 0.35;
  root.add(planetGroup);

  /* Capital ships in the haze. */
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3a4150, metalness: 0.55, roughness: 0.5, fog: false, envMapIntensity: 0.6 });
  const lightMatWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false, toneMapped: false });
  const lightMatCool = new THREE.MeshBasicMaterial({ color: 0x9fd4ff, fog: false, toneMapped: false });
  const shipDefs = [
    { seed: 41, length: 190, greebles: mobile ? 140 : 260, style: 0, az: 112, el: 17, dist: 400, yaw: 0.9, roll: 0.05, drift: 0.35, lights: lightMatWarm, engine: 0x7fc8ff },
    { seed: 77, length: 120, greebles: mobile ? 90 : 170, style: 1, az: -128, el: 24, dist: 430, yaw: -2.2, roll: -0.08, drift: 0.25, lights: lightMatCool, engine: 0xffa860 },
  ];
  if (!mobile) shipDefs.push({ seed: 93, length: 80, greebles: 110, style: 0, az: 160, el: 31, dist: 445, yaw: 2.6, roll: 0.12, drift: 0.45, lights: lightMatWarm, engine: 0x7fc8ff });
  const ships = shipDefs.map((d) => {
    const built = buildCapitalShip(d.seed, d);
    const g = new THREE.Group();
    const hullMesh = new THREE.Mesh(built.hullGeo, hullMat);
    const lightMesh = new THREE.Mesh(built.lightGeo, d.lights);
    lightMesh.userData.bloom = true;
    g.add(hullMesh, lightMesh);
    built.nozzles.forEach((p) => {
      const s = glowSprite(d.engine, built.height * 1.9, 0.95);
      s.position.copy(p);
      g.add(s);
    });
    g.rotation.order = 'YXZ';
    g.rotation.y = d.yaw;
    g.rotation.z = d.roll;
    root.add(g);
    return { g, d, built };
  });

  /* Orbital ring arcing over one side of the sky. */
  const orbit = buildOrbitalRing(380, 5);
  const orbitMat = new THREE.MeshStandardMaterial({ color: 0x4b5364, metalness: 0.6, roughness: 0.45, fog: false, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  const orbitMesh = new THREE.Mesh(orbit.geo, orbitMat);
  const orbitLights = new THREE.Mesh(orbit.lgeo, lightMatCool);
  orbitLights.userData.bloom = true;
  const orbitGroup = new THREE.Group();
  orbitGroup.add(orbitMesh, orbitLights);
  orbitGroup.rotation.set(1.18, 0.4, 0.25);
  orbitGroup.position.y = -60;
  root.add(orbitGroup);

  /* Small craft that cross the sky now and then. */
  const fighterGeo = buildFighter();
  const fighterMat = new THREE.MeshStandardMaterial({ color: 0x5b6474, metalness: 0.6, roughness: 0.4 });
  const flyers = [];
  for (let i = 0; i < (mobile ? 2 : 3); i += 1) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(fighterGeo, fighterMat));
    const trail = glowSprite(i % 2 ? 0xffb070 : 0x8fd0ff, 2.6, 0.9);
    trail.position.z = 2.3;
    g.add(trail);
    const streak = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 14),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb070 : 0x8fd0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    streak.rotation.x = Math.PI / 2;
    streak.position.z = 9;
    g.add(streak);
    g.visible = false;
    root.add(g);
    flyers.push({ g, t: 0, dur: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), wait: 6 + i * 7 });
  }
  const frand = rng(311);
  const launch = (f) => {
    const a = frand() * Math.PI * 2;
    const off = 50 + frand() * 110;
    const alt = 38 + frand() * 45;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(off);
    f.from.copy(side).addScaledVector(dir, -420).setY(alt);
    f.to.copy(side).addScaledVector(dir, 420).setY(alt + (frand() - 0.5) * 30);
    f.dur = 7 + frand() * 5;
    f.t = 0;
    f.g.visible = true;
    f.g.position.copy(f.from);
    f.g.lookAt(f.to);
    f.g.rotateY(Math.PI);
  };

  const place = (dir) => {
    planetGroup.position.copy(skyPoint(dir, -62, 26, 470));
    pMat.uniforms.sunDir.value.copy(dir);
    rMat.uniforms.sunDir.value.copy(dir);
    ships.forEach((s) => {
      s.home = skyPoint(dir, s.d.az, s.d.el, s.d.dist);
      s.g.position.copy(s.home);
    });
  };
  place(sunDir);

  return {
    root,
    apply(world, dir) {
      place(dir);
      const glow = new THREE.Color(world.sky?.glow ?? 0xffa060);
      const zen = new THREE.Color(world.sky?.zenith ?? 0x1a1a3a);
      pMat.uniforms.atmo.value.copy(glow).lerp(new THREE.Color(0x9cc4ff), 0.55);
      pMat.uniforms.c1.value.copy(zen).lerp(new THREE.Color(0x6a5a80), 0.6);
      hullMat.color.setHex(0x3a4150).lerp(zen, 0.25);
    },
    update(t, dt = 0.016) {
      ships.forEach((s, i) => {
        if (!s.home) return;
        s.g.position.y = s.home.y + Math.sin(t * 0.05 + i) * 2.5;
        s.g.rotation.y = s.d.yaw + Math.sin(t * 0.01 + i * 2) * 0.03;
        s.g.position.x = s.home.x + Math.sin(t * 0.008 * s.d.drift + i) * 6;
      });
      planet.rotation.y = t * 0.004;
      orbitGroup.rotation.y = 0.4 + t * 0.0015;
      flyers.forEach((f) => {
        if (!f.g.visible) {
          f.wait -= dt;
          if (f.wait <= 0) launch(f);
          return;
        }
        f.t += dt / f.dur;
        if (f.t >= 1) {
          f.g.visible = false;
          f.wait = 10 + frand() * 18;
          return;
        }
        f.g.position.lerpVectors(f.from, f.to, f.t);
      });
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => {
        o.geometry?.dispose?.();
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
    },
  };
}
