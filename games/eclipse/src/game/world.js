import * as THREE from 'three';
import { flattenModel, hasModel, modelInfo } from './assets';
import { createCoronaArray } from './coronaArray';
import { relief,selectTerrain,makeCover,bakeGround } from './encounterTerrain';
import { WORLDS } from './campaign';
import { NEBULA_GLSL, createSkyscape, nebulaTexture } from './skyscape';
import { createScenery, waveMood } from './scenery';

/*
 * The battleground: a dusk valley under an eclipsed sun. Rolling meadow inside the fight
 * zone, forest and rising hills all around it, mountains on the horizon.
 * Everything is generated here or uses CC0 models (see CREDITS.md).
 */
export const ARENA_RADIUS = 40;
// Harder key light and less flat sky fill, so shapes read with real shadow and contrast.
const KEY_LIGHT = 1.18;
const SKY_FILL = 0.72;
const TERRAIN_SIZE = 340;

/* ---------- seeded noise ---------- */

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM = (() => {
  const r = mulberry(1337);
  const p = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i += 1) p[i] = base[i & 255];
  return p;
})();

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h, x, y) {
  const v = h & 3;
  return (v & 1 ? -x : x) + (v & 2 ? -y : y);
}
function perlin(x, y) {
  const xi = Math.floor(x) & 255;
  const yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const u = fade(xf);
  const v = fade(yf);
  const aa = PERM[PERM[xi] + yi];
  const ab = PERM[PERM[xi] + yi + 1];
  const ba = PERM[PERM[xi + 1] + yi];
  const bb = PERM[PERM[xi + 1] + yi + 1];
  const x1 = THREE.MathUtils.lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
  const x2 = THREE.MathUtils.lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
  return THREE.MathUtils.lerp(x1, x2, v);
}
function fbm(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += perlin(x * freq, y * freq) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Height of the ground (metres) at any x/z. Gentle inside the fight zone, hills beyond it. */
export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const gentle = fbm(x * 0.03 + 11, z * 0.03 - 7, 3) * 2.6;
  const center = smooth(4, 14, r); // flatter where you spawn
  const rim = smooth(ARENA_RADIUS - 6, ARENA_RADIUS + 16, r) * (9 + fbm(x * 0.05, z * 0.05, 3) * 9);
  const ridge = 1 - Math.abs(perlin(x * 0.012 + 3, z * 0.012 - 5));
  const mountains = smooth(80, 150, r) * (22 + ridge * ridge * 46);
  return relief(x,z) + gentle * (0.35 + center * 0.65) + rim + mountains;
}

/* ---------- textures ---------- */

function detailTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const r = mulberry(7);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n = fbm(x / 22, y / 22, 3) * 0.5 + 0.5;
      const v = 150 + n * 80 + (r() - 0.5) * 60;
      const i = (y * size + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(70, 70);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function cloudTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const r = mulberry(seed);
  for (let i = 0; i < 26; i += 1) {
    const x = 40 + r() * 176;
    const y = 50 + r() * 40 - Math.abs(x - 128) * 0.12;
    const rad = 18 + r() * 34;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function coronaTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 30, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,240,220,1)');
  grd.addColorStop(0.16, 'rgba(255,200,140,0.95)');
  grd.addColorStop(0.32, 'rgba(255,140,70,0.45)');
  grd.addColorStop(0.6, 'rgba(255,90,60,0.12)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  // streamers
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2 + Math.random() * 0.1;
    const len = 50 + Math.random() * 70;
    g.strokeStyle = `rgba(255,${170 + Math.random() * 60},120,${0.05 + Math.random() * 0.08})`;
    g.lineWidth = 2 + Math.random() * 4;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
    g.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Long light shafts fanning out from the eclipse, drawn once. */
function raysTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  const r = mulberry(7);
  for (let i = 0; i < 46; i += 1) {
    const a = r() * Math.PI * 2;
    const spread = 0.012 + r() * 0.05;
    const len = 150 + r() * 106;
    const grd = g.createRadialGradient(256, 256, 40, 256, 256, len);
    grd.addColorStop(0, `rgba(255,220,170,${0.16 + r() * 0.18})`);
    grd.addColorStop(1, 'rgba(255,160,90,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(256, 256);
    g.arc(256, 256, len, a - spread, a + spread);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- sky ---------- */

function skyMaterial(sunDir, palette = WORLDS[0].sky) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone() },
      zenith: { value: new THREE.Color(palette.zenith) },
      mid: { value: new THREE.Color(palette.mid) },
      horizon: { value: new THREE.Color(palette.horizon) },
      glow: { value: new THREE.Color(palette.glow) },
      nebula: { value: nebulaTexture() },
      nebulaA: { value: new THREE.Color(palette.glow).multiplyScalar(0.55) },
      nebulaB: { value: new THREE.Color(palette.zenith).lerp(new THREE.Color(0x6a4cff), 0.5).multiplyScalar(2.2) },
      nebulaAmt: { value: 0.75 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 sunDir; uniform vec3 zenith; uniform vec3 mid; uniform vec3 horizon; uniform vec3 glow;
      varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      ${NEBULA_GLSL}
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        float s = max(dot(vDir, normalize(sunDir)), 0.0);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.2, 0.75, h));
        // warm band toward the sun, cooler away from it
        col += glow * pow(s, 6.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, h));
        col = mix(col * vec3(0.55,0.5,0.75), col, smoothstep(-0.3, 0.6, dot(vDir.xz, normalize(sunDir.xz))));
        // faint stars high up
        vec3 q = floor(vDir * 380.0);
        float star = step(0.9975, hash(q)) * smoothstep(0.25, 0.7, h);
        col += vec3(star) * 0.8;
        // a second, finer star layer and the nebula over the upper sky
        vec3 q2 = floor(vDir * 900.0);
        float star2 = step(0.996, hash(q2 + 3.1)) * smoothstep(0.12, 0.6, h) * (0.3 + 0.7 * hash(q2 + 7.7));
        col += vec3(star2) * vec3(0.8, 0.88, 1.0) * 0.55;
        col += nebulaAt(normalize(vDir), h, s);
        if (h < 0.0) col = mix(col, horizon * 0.35, smoothstep(0.0, -0.2, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/**
 * Image-based light: the same dusk sky, pre-filtered so every surface picks up soft
 * sky colour and metal parts reflect something instead of rendering black.
 */
export function createEnvironment(renderer, sunDir, world = WORLDS[0]) {
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial(sunDir, world.sky));
  envScene.add(dome);
  // A warm patch where the sun sits, so reflections carry the key light's colour.
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(6, 16, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(world.sun.color).multiplyScalar(3) })
  );
  glow.position.copy(sunDir).multiplyScalar(40);
  envScene.add(glow);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  glow.geometry.dispose();
  glow.material.dispose();
  return target;
}

function buildSky(scene, sunDir, mobile = false) {
  const geo = new THREE.SphereGeometry(520, 32, 16);
  const mat = skyMaterial(sunDir);
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -10;
  scene.add(sky);

  // Eclipsed sun: dark disc in front of a bright corona.
  const sunPos = sunDir.clone().multiplyScalar(460);
  const corona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: coronaTexture(),
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  corona.position.copy(sunPos);
  corona.scale.setScalar(150);
  scene.add(corona);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(18, 48),
    new THREE.MeshBasicMaterial({ color: 0x07060b, fog: false })
  );
  disc.position.copy(sunDir.clone().multiplyScalar(452));
  disc.lookAt(0, 0, 0);
  scene.add(disc);
  // The title screen's mark in the sky: a thin hot rim on the dark disc and a bright arc
  // that slowly travels round it.
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xffb254, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const rim = new THREE.Mesh(new THREE.RingGeometry(17.7, 18.7, 96), rimMat);
  rim.position.z = 0.3;
  disc.add(rim);
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xffe6c4, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const arc = new THREE.Mesh(new THREE.RingGeometry(17.9, 19.6, 48, 1, 0, 0.55), arcMat);
  arc.position.z = 0.4;
  disc.add(arc);
  // Light shafts fanning out of the eclipse; they strengthen as totality nears.
  const rays = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: raysTexture(), color: 0xffffff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  rays.position.copy(sunPos).multiplyScalar(1.01);
  rays.scale.setScalar(430);
  rays.renderOrder = -9;
  scene.add(rays);
  let eclipseNow = 0.7;

  // Drifting clouds.
  const clouds = [];
  const r = mulberry(99);
  for (let i = 0; i < 12; i += 1) {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTexture(10 + i),
        color: new THREE.Color().setHSL(0.06 + r() * 0.06, 0.5, 0.62 + r() * 0.15),
        transparent: true,
        opacity: 0.5 + r() * 0.3,
        depthWrite: false,
        fog: false,
      })
    );
    const a = r() * Math.PI * 2;
    const dist = 300 + r() * 150;
    m.position.set(Math.cos(a) * dist, 55 + r() * 80, Math.sin(a) * dist);
    m.scale.set(170 + r() * 120, 60 + r() * 40, 1);
    m.userData = { a, dist, speed: 0.004 + r() * 0.006 };
    scene.add(m);
    clouds.push(m);
  }

  const scape = createSkyscape(scene, sunDir, { mobile });
  let lastT = 0;

  let baseWorld = WORLDS[0];
  const baseDir = sunDir.clone();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const tint = new THREE.Color();
  return {
    /** Moves the eclipse and recolours the sky for a world. */
    apply(world, dir) {
      baseWorld = world;
      baseDir.copy(dir);
      const u = mat.uniforms;
      u.sunDir.value.copy(dir);
      u.zenith.value.setHex(world.sky.zenith);
      u.mid.value.setHex(world.sky.mid);
      u.horizon.value.setHex(world.sky.horizon);
      u.glow.value.setHex(world.sky.glow);
      u.nebulaA.value.setHex(world.sky.glow).multiplyScalar(0.55);
      u.nebulaB.value.setHex(world.sky.zenith).lerp(new THREE.Color(0x6a4cff), 0.5).multiplyScalar(2.2);
      scape.apply(world, dir);
      corona.position.copy(dir).multiplyScalar(460);
      corona.material.color.setHex(world.corona);
      rays.position.copy(dir).multiplyScalar(465);
      rays.material.color.setHex(world.corona);
      disc.position.copy(dir).multiplyScalar(452);
      disc.lookAt(0, 0, 0);
      const tint = new THREE.Color(world.sky.glow).lerp(new THREE.Color(0xffffff), 0.45);
      clouds.forEach((c, i) => c.material.color.copy(tint).offsetHSL(0, 0, (i % 3) * 0.04 - 0.04));
    },
    /**
     * A wave's mood on top of the world's sky: the moon slides over the sun wave by wave
     * (a crescent at wave 1, full totality at the boss), and the sky takes the wave's tint.
     */
    mood(m) {
      const w = baseWorld;
      const u = mat.uniforms;
      u.zenith.value.setHex(w.sky.zenith).multiplyScalar(m.dark ?? 1);
      u.mid.value.setHex(w.sky.mid).multiplyScalar(0.5 + 0.5 * (m.dark ?? 1));
      u.horizon.value.setHex(w.sky.horizon);
      u.glow.value.setHex(w.sky.glow);
      if (m.tint !== undefined) {
        tint.setHex(m.tint);
        const k = m.tintAmt ?? 0.5;
        u.mid.value.lerp(tint, k * 0.35);
        u.horizon.value.lerp(tint, k * 0.6);
        u.glow.value.lerp(tint, k * 0.7);
      }
      const e = m.eclipse ?? 0.7;
      side.crossVectors(baseDir, up).normalize();
      disc.position.copy(baseDir).multiplyScalar(452).addScaledVector(side, (1 - e) * 26);
      disc.lookAt(0, 0, 0);
      disc.scale.setScalar(0.9 + e * 0.95);
      corona.scale.setScalar(110 + e * 95);
      corona.material.color.setHex(m.corona ?? w.corona);
      rays.material.color.setHex(m.corona ?? w.corona);
      eclipseNow = e;
    },
    update(t) {
      scape.update(t, Math.min(0.1, Math.max(0, t - lastT)));
      lastT = t;
      for (let i = 0; i < clouds.length; i += 1) {
        const c = clouds[i];
        const a = c.userData.a + t * c.userData.speed;
        c.position.x = Math.cos(a) * c.userData.dist;
        c.position.z = Math.sin(a) * c.userData.dist;
      }
      corona.material.rotation = t * 0.01;
      arc.rotation.z = t * 0.12;
      rays.material.rotation = -t * 0.004;
      // Shafts breathe slowly and are strongest at full eclipse.
      rays.material.opacity = (0.18 + 0.32 * eclipseNow) * (0.85 + 0.15 * Math.sin(t * 0.4));
      rimMat.opacity = 0.75 + 0.2 * Math.sin(t * 1.3);
    },
  };
}

/* ---------- terrain ---------- */

function buildTerrain(scene, mobile) {
  const seg = mobile ? 150 : 210;
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color();
  const grassB = new THREE.Color();
  const dry = new THREE.Color();
  const dirt = new THREE.Color();
  const rock = new THREE.Color();
  const snow = new THREE.Color();
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeight(x, z));
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colorAttr = new THREE.BufferAttribute(colors, 3);

  // Ground colour from a world's palette. Runs once per world, so it can afford the noise.
  const paint = (ground) => {
  for(let i=0;i<pos.count;i++)pos.setY(i,groundHeight(pos.getX(i),pos.getZ(i)));
  pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  grassA.setHex(ground.grassA);
  grassB.setHex(ground.grassB);
  dry.setHex(ground.dry);
  dirt.setHex(ground.dirt);
  rock.setHex(ground.rock);
  snow.setHex(ground.snow);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, z);
    const slope = 1 - nrm.getY(i);
    const n = fbm(x * 0.08, z * 0.08, 3) * 0.5 + 0.5;
    c.copy(grassA).lerp(grassB, n);
    c.lerp(dry, smooth(0.55, 0.85, fbm(x * 0.02 + 40, z * 0.02, 2) * 0.5 + 0.5) * 0.6);
    // a worn trail circling the fight zone
    const trail = Math.abs(r - 19 - perlin(x * 0.05, z * 0.05) * 3);
    c.lerp(dirt, smooth(2.2, 0.6, trail) * 0.85);
    const patches = smooth(0.62, 0.75, fbm(x * 0.06 - 9, z * 0.06 + 4, 3) * 0.5 + 0.5);
    c.lerp(dirt, patches * 0.6);
    c.lerp(rock, smooth(0.18, 0.4, slope));
    c.lerp(rock, smooth(18, 34, y) * 0.8);
    c.lerp(snow, smooth(48, 62, y));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  colorAttr.needsUpdate = true;
  };
  paint(WORLDS[0].ground);
  geo.setAttribute('color', colorAttr);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTexture(),
    roughness: 0.96,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, paint };
}

/* ---------- scattering ---------- */

// Scattered scenery owns its materials (one per model part), so a world can tint them.
const tintable = [];

function scatter(scene, key, transforms, { tint = null, cast = true, receive = true, kind = 'foliage' } = {}) {
  if (!hasModel(key) || transforms.length === 0) return [];
  const parts = flattenModel(key);
  const meshes = [];
  const m = new THREE.Matrix4();
  parts.forEach(({ geometry, material }) => {
    const mat = material.clone();
    if (tint) mat.color.multiply(tint);
    if (mat.color) tintable.push({ mat, base: mat.color.clone(), kind });
    const inst = new THREE.InstancedMesh(geometry, mat, transforms.length);
    transforms.forEach((t, i) => {
      m.compose(t.position, t.quaternion, t.scale);
      inst.setMatrixAt(i, m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = cast;
    inst.receiveShadow = receive;
    scene.add(inst);
    meshes.push(inst);
  });
  return meshes;
}

function makeTransform(x, z, s, yaw, sink = 0.05, tilt = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.6));
  return {
    position: new THREE.Vector3(x, groundHeight(x, z) - sink * s, z),
    quaternion: q,
    scale: new THREE.Vector3(s, s, s),
  };
}

export function createArena(scene, { mobile = false } = {}) {
  selectTerrain(WORLDS[0].id);
  const obstacles = [];
  const rand = mulberry(2024);
  tintable.length = 0;
  const first = WORLDS[0];
  const sunDir = new THREE.Vector3(...first.sunDir).normalize();

  // Haze matches the sky at the horizon, so distant hills fade into the dusk instead of a flat purple wall.
  scene.fog = new THREE.Fog(first.fog, first.fogNear, mobile ? 250 : 320);
  scene.background = new THREE.Color(first.background);

  // Lighting: the sun sits behind the spawn (the player starts facing -Z), so enemies walking
  // in are lit from the front instead of standing as dark silhouettes against the eclipse.
  // A hemisphere light gives sky and ground bounce, a cool fill comes from the opposite side,
  // and the sky itself is the environment map (see createEnvironment).
  const hemi = new THREE.HemisphereLight(first.hemi.sky, first.hemi.ground, first.hemi.intensity * SKY_FILL);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(first.sun.color, first.sun.intensity * KEY_LIGHT);
  sun.position.copy(sunDir).multiplyScalar(80);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.045;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(first.fill.color, first.fill.intensity);
  fill.position.set(-sunDir.x * 60, 40, -sunDir.z * 60);
  scene.add(fill);

  const terrain = buildTerrain(scene, mobile);
  const sky = buildSky(scene, sunDir, mobile);

  const taken = [];
  const free = (x, z, gap) => taken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + gap);
  const place = (x, z, r) => taken.push({ x, z, r });
  place(0, -18, 9); // Reserve the approach to the collector and its two feed cells.
  place(0, 0, 7); // keep the spawn clear

  // Boulders: the main cover inside the fight zone.
  const rockT = { rock1: [], rock2: [] };
  const rockCount = mobile ? 16 : 20;
  for (let i = 0, tries = 0; i < rockCount && tries < 600; tries += 1) {
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * (ARENA_RADIUS - 11);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 2.2 + rand() * 2.6;
    const key = rand() < 0.5 ? 'rock1' : 'rock2';
    const info = modelInfo(key);
    const foot = info ? (Math.max(info.size.x, info.size.z) / 2) * s : 0.6 * s;
    if (!free(x, z, foot + 3)) continue;
    place(x, z, foot);
    rockT[key].push(makeTransform(x, z, s, rand() * Math.PI * 2, 0.12));
    obstacles.push({ x, z, r: foot * 0.95, base: groundHeight(x, z) - 1, h: groundHeight(x, z) + (info ? info.size.y * s * 0.85 : 1.6) });
    i += 1;
  }
  scatter(scene, 'rock1', rockT.rock1, { kind: 'rock' });
  scatter(scene, 'rock2', rockT.rock2, { kind: 'rock' });

  // Outposts: Astra's building modules (art slots, 1 unit = 1 m) as ruined strongpoints on the
  // edge of the fight zone, plus low cover inside it. Skipped piece by piece when a slot is empty.
  const builtT = {};
  const put = (key, x, z, yaw, r, h) => {
    if (!hasModel(key)) return false;
    (builtT[key] ||= []).push(makeTransform(x, z, 1, yaw, 0.08));
    obstacles.push({ x, z, r, base: groundHeight(x, z) - 1, h: groundHeight(x, z) + h });
    return true;
  };
  const outposts = mobile ? 4 : 6;
  for (let i = 0, tries = 0; i < outposts && tries < 200; tries += 1) {
    const a = (i / outposts) * Math.PI * 2 + 0.45 + rand() * 0.3;
    const rr = ARENA_RADIUS - 9 + rand() * 4;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (!free(x, z, 6)) continue;
    place(x, z, 5);
    const face = Math.atan2(-x, -z); // fronts look at the middle of the field
    const side = (d) => [x + Math.cos(face) * d, z - Math.sin(face) * d];
    put(i % 2 ? 'bld_spire' : 'bld_tower', x, z, face, 2.3, 7.8);
    const [lx, lz] = side(4.1);
    const [rx, rz] = side(-4.1);
    put('bld_wall', lx, lz, face, 2, 3);
    if (!put(i % 3 === 0 ? 'bld_gate' : 'bld_corner', rx, rz, face, 2, 3)) put('bld_wall', rx, rz, face, 2, 3);
    const [wx, wz] = side(rand() < 0.5 ? 7.5 : -7.5);
    put('prop_wreckage', wx + Math.sin(face) * 2, wz + Math.cos(face) * 2, rand() * Math.PI * 2, 1.2, 1);
    i += 1;
  }
  for (let i = 0, tries = 0; i < (mobile ? 6 : 9) && tries < 300; tries += 1) {
    const a = rand() * Math.PI * 2;
    const rr = 11 + rand() * (ARENA_RADIUS - 20);
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (!free(x, z, 3)) continue;
    if (!put('prop_cover', x, z, a + Math.PI / 2, 1.3, 1.2)) break;
    place(x, z, 1.4);
    i += 1;
  }
  Object.keys(builtT).forEach((k) => scatter(scene, k, builtT[k], { kind: 'rock' }));

  // Trees: a few inside the fight zone, a forest beyond it, more on the hills.
  const treeKeys = ['pine1', 'pine3', 'oak1', 'oak3', 'birch1'];
  const treeT = Object.fromEntries(treeKeys.map((k) => [k, []]));
  const inner = mobile ? 14 : 20;
  const outer = mobile ? 120 : 220;
  const addTree = (x, z, s, inside) => {
    // Trees beyond the fight zone use the lighter far-away copies of the same scans.
    const key = treeKeys[Math.floor(rand() * treeKeys.length)] + (inside ? '' : 'Far');
    (treeT[key] ||= []).push(makeTransform(x, z, s, rand() * Math.PI * 2, 0.02));
    if (inside) obstacles.push({ x, z, r: 0.45 * s, base: groundHeight(x, z) - 1, h: groundHeight(x, z) + 7 * s });
  };
  for (let i = 0, tries = 0; i < inner && tries < 500; tries += 1) {
    const a = rand() * Math.PI * 2;
    const r = 13 + rand() * (ARENA_RADIUS - 15);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!free(x, z, 3.5)) continue;
    place(x, z, 1.2);
    addTree(x, z, 0.85 + rand() * 0.4, true);
    i += 1;
  }
  for (let i = 0, tries = 0; i < outer && tries < 4000; tries += 1) {
    const a = rand() * Math.PI * 2;
    const r = ARENA_RADIUS + 1 + Math.pow(rand(), 0.8) * 95;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (groundHeight(x, z) > 40) continue;
    if (!free(x, z, 1.6)) continue;
    place(x, z, 1.4);
    addTree(x, z, 0.9 + rand() * 0.8, false);
    i += 1;
  }
  Object.keys(treeT).forEach((k) => scatter(scene, k, treeT[k], { cast: !(mobile && k.endsWith('Far')) }));

  // Undergrowth: bushes, logs, stumps, grass.
  const bushT = { bush: [], berries: [], stump: [], log: [] };
  const bushCount = mobile ? 55 : 95;
  for (let i = 0; i < bushCount; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 6 + rand() * (ARENA_RADIUS + 20);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!free(x, z, 0.6)) continue;
    const roll = rand();
    const key = roll < 0.55 ? 'bush' : roll < 0.8 ? 'berries' : roll < 0.9 ? 'stump' : 'log';
    bushT[key].push(makeTransform(x, z, 0.9 + rand() * 0.8, rand() * Math.PI * 2, 0.05));
  }
  const groups = { bush: [], grass: [] };
  // Phones skip undergrowth shadows: the scanned shrubs are dense and the ground relief carries the depth.
  Object.entries(bushT).forEach(([k, list]) => groups.bush.push(...scatter(scene, k, list, { cast: !mobile })));

  // Ground cover: low photo-scanned ferns in clumps (replaces the old cartoon grass tufts).
  const grassT = { grass1: [] };
  const grassCount = mobile ? 90 : 220;
  for (let i = 0; i < grassCount; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 3 + Math.sqrt(rand()) * (ARENA_RADIUS + 12);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(r - 19) < 1.5) continue; // keep the trail bare
    grassT.grass1.push(makeTransform(x, z, 0.8 + rand() * 0.9, rand() * Math.PI * 2, 0.02, (rand() - 0.5) * 0.25));
  }
  groups.grass.push(...scatter(scene, 'grass1', grassT.grass1, { cast: false, receive: false }));

  // Floating pollen / embers in the low sun.
  const motes = mobile ? 140 : 300;
  const moteGeo = new THREE.BufferGeometry();
  const mp = new Float32Array(motes * 3);
  for (let i = 0; i < motes; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = rand() * ARENA_RADIUS;
    mp[i * 3] = Math.cos(a) * r;
    mp[i * 3 + 1] = groundHeight(Math.cos(a) * r, Math.sin(a) * r) + 0.5 + rand() * 6;
    mp[i * 3 + 2] = Math.sin(a) * r;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motesMesh = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false })
  );
  scene.add(motesMesh);

  // Each world's own landscape (lava, ice, pools, ruins) and the weather.
  const scenery = createScenery(scene, { mobile, groundHeight, arenaRadius: ARENA_RADIUS, taken });
  scenery.setWorld(first, groups);
  scenery.setWeather(first.weather, first.weather);
  let activeWorld = first;
  let lights = { sun: first.sun.intensity * KEY_LIGHT, hemi: first.hemi.intensity * SKY_FILL };
  const tintColor = new THREE.Color();

  // Re-seat instanced props and collision bounds after a terrain change.
  const bases=[];
  scene.traverse(o=>{if(o.isInstancedMesh && o.parent===scene){const rows=[];const m=new THREE.Matrix4();
    for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);const [x,y,z]=m.elements.slice(12,15);rows.push(y-groundHeight(x,z))}
    bases.push({o,rows})}});
  const original=obstacles.map(o=>({o,ground:groundHeight(o.x,o.z),low:o.base,high:o.h}));
  let removeCover=makeCover(scene,first,groundHeight,obstacles);
  let array = createCoronaArray(scene,groundHeight,obstacles);
  bakeGround(terrain.mesh,obstacles,sunDir);
  let worldId = first.id;
  /** Restyles the valley as another world: sky, sun, fog, lights, ground and foliage. */
  const applyWorld = (world) => {
    if (!world || world.id === worldId) return false;
    array?.dispose(); array=null;
    removeCover();selectTerrain(world.id);
    for(const {o,ground,low,high} of original){const d=groundHeight(o.x,o.z)-ground;o.base=low+d;o.h=high+d}
    const m=new THREE.Matrix4();
    for(const {o,rows} of bases){for(let i=0;i<rows.length;i++){o.getMatrixAt(i,m);m.elements[13]=groundHeight(m.elements[12],m.elements[14])+rows[i];o.setMatrixAt(i,m)}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere()}
    removeCover=makeCover(scene,world,groundHeight,obstacles);
    if(world.id==='valley') array=createCoronaArray(scene,groundHeight,obstacles);
    worldId = world.id;
    sunDir.set(...world.sunDir).normalize();
    scene.fog.color.setHex(world.fog);
    scene.fog.near = world.fogNear;
    scene.background.setHex(world.background);
    hemi.color.setHex(world.hemi.sky);
    hemi.groundColor.setHex(world.hemi.ground);
    hemi.intensity = world.hemi.intensity * SKY_FILL;
    sun.color.setHex(world.sun.color);
    sun.intensity = world.sun.intensity * KEY_LIGHT;
    fill.color.setHex(world.fill.color);
    fill.intensity = world.fill.intensity;
    fill.position.set(-sunDir.x * 60, 40, -sunDir.z * 60);
    sky.apply(world, sunDir);
    terrain.paint(world.ground);
    bakeGround(terrain.mesh,obstacles,sunDir);
    // Scanned scenery already carries real colour, so a world only nudges its hue.
    const foliage = new THREE.Color(world.foliage).lerp(new THREE.Color(0xffffff), 0.62);
    const rockTint = new THREE.Color(world.ground.rock).lerp(new THREE.Color(0xffffff), 0.68);
    tintable.forEach(({ mat, base, kind }) => mat.color.copy(base).multiply(kind === 'rock' ? rockTint : foliage));
    motesMesh.material.color.setHex(world.motes);
    activeWorld = world;
    lights = { sun: world.sun.intensity * KEY_LIGHT, hemi: world.hemi.intensity * SKY_FILL };
    scenery.setWorld(world, groups);
    scenery.setWeather(world.weather, world.weather);
    return true;
  };

  /** Sets one wave's look inside the current world. Returns what the engine needs to match. */
  const setMood = (levelWave) => {
    const w = activeWorld;
    const m = waveMood(levelWave);
    sky.mood(m);
    lights = { sun: w.sun.intensity * KEY_LIGHT * (m.sun ?? 1), hemi: w.hemi.intensity * SKY_FILL * (m.hemi ?? 1) };
    sun.intensity = lights.sun;
    hemi.intensity = lights.hemi;
    sun.color.setHex(w.sun.color);
    scene.fog.color.setHex(w.fog);
    scene.fog.near = w.fogNear * (m.fogNear ?? 1);
    if (m.tint !== undefined) {
      tintColor.setHex(m.tint);
      sun.color.lerp(tintColor, (m.tintAmt ?? 0.5) * 0.4);
      scene.fog.color.lerp(tintColor, (m.tintAmt ?? 0.5) * 0.35);
    }
    scene.fog.color.multiplyScalar(0.6 + 0.4 * (m.dark ?? 1));
    scenery.setWeather(m.weather || w.weather, w.weather);
    return { exposure: m.exposure ?? 1, label: m.label, weather: m.weather || null };
  };

  return {
    obstacles,
    terrainMaterial:terrain.mesh.material,
    get array(){return array;},
    dispose(){array?.dispose();removeCover();},
    sunDir,
    sun,
    hemi,
    applyWorld,
    setMood,
    groundHeight,
    update(t, dt = 0.016) {
      sky.update(t);
      array?.update(t);
      scenery.update(t, dt);
      const f = scenery.flash();
      hemi.intensity = lights.hemi + f * 2.4;
      sun.intensity = lights.sun + f * 1.2;
      motesMesh.position.y = Math.sin(t * 0.3) * 0.4;
      motesMesh.rotation.y = t * 0.01;
    },
  };
}

/** Kept for the engine's old call; the sky is now part of the arena. */
export function createSky() {
  return { update() {} };
}
