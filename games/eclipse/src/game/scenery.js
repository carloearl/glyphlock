import * as THREE from 'three';

/*
 * What makes each world and each wave look different.
 *
 *  Worlds  every level travels to a new world, and each world brings its own landscape:
 *          lava fissures and charred spires (Ashfall), ice crystal fields (Frostline),
 *          glowing pools and mushrooms (Violet Mire), sandstone ruins (Gilded Dunes).
 *  Waves   inside a level the eclipse closes in wave by wave. The sun goes from a thin
 *          crescent at wave 1 to full totality at the boss, and each wave brings its own
 *          weather and sky: wind, rain, golden hour, blackout, a blood sky, aurora,
 *          a lightning storm, then the red totality of the boss fight.
 *
 * All geometry here is generated in code (no downloaded art).
 */

/** The nine moods of a level. eclipse: 0 = open sun, 1 = full totality. */
export const WAVE_MOODS = {
  1: { label: 'First light', eclipse: 0.5, sun: 1.15, hemi: 1.08, exposure: 1.06 },
  2: { label: 'Wind picks up', eclipse: 0.58, sun: 1.05, weather: 'wind' },
  3: { label: 'Rain moves in', eclipse: 0.66, sun: 0.82, hemi: 0.92, exposure: 0.96, weather: 'rain', fogNear: 0.7, tint: 0x8aa0c0, tintAmt: 0.5 },
  4: { label: 'Golden hour', eclipse: 0.72, sun: 1.1, tint: 0xffa04a, tintAmt: 0.6 },
  5: { label: 'The light dies', eclipse: 0.8, sun: 0.7, hemi: 0.8 },
  6: { label: 'Blood sky', eclipse: 0.85, sun: 0.85, tint: 0xff3020, tintAmt: 0.75, weather: 'ash', dark: 0.8 },
  7: { label: 'Aurora over the beacon', eclipse: 0.9, sun: 0.8, tint: 0x46e0c0, tintAmt: 0.55, weather: 'aurora', dark: 0.75 },
  8: { label: 'Storm front', eclipse: 0.95, sun: 0.6, hemi: 0.82, exposure: 0.92, weather: 'storm', fogNear: 0.6, tint: 0x6a7a9a, tintAmt: 0.6, dark: 0.6 },
  9: { label: 'Totality', eclipse: 1, sun: 0.55, hemi: 0.72, exposure: 0.94, tint: 0xff2a14, tintAmt: 0.7, weather: 'ember', dark: 0.45, corona: 0xff5a3a },
};

export function waveMood(levelWave = 1) {
  return WAVE_MOODS[Math.max(1, Math.min(9, levelWave))] || WAVE_MOODS[1];
}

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

function dotTexture(soft = true) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(soft ? 0.35 : 0.6, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** A flat strip that hugs the ground along a path of [x, z] points. */
function ribbonGeometry(paths, groundHeight, lift = 0.05) {
  const pos = [];
  const idx = [];
  paths.forEach(({ points, width }) => {
    const start = pos.length / 3;
    for (let i = 0; i < points.length; i += 1) {
      const [x, z] = points[i];
      const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
      const [px, pz] = points[Math.max(0, i - 1)];
      let dx = nx - px;
      let dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      // Narrow at the ends, widest in the middle.
      const w = width * Math.sin((i / (points.length - 1)) * Math.PI) * 0.5 + 0.04;
      const ax = x - dz * w;
      const az = z + dx * w;
      const bx = x + dz * w;
      const bz = z - dx * w;
      pos.push(ax, groundHeight(ax, az) + lift, az, bx, groundHeight(bx, bz) + lift, bz);
      if (i > 0) {
        const a = start + (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Instanced copies of one geometry, each with its own position, scale and rotation. */
function instanced(geo, mat, items, { cast = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  items.forEach((it, i) => {
    q.setFromEuler(new THREE.Euler(it.rx || 0, it.ry || 0, it.rz || 0));
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx ?? it.s, it.sy ?? it.s, it.sz ?? it.s));
    mesh.setMatrixAt(i, m);
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

export function createScenery(scene, { mobile = false, groundHeight, arenaRadius, taken = [] }) {
  const owned = [];
  const own = (...things) => {
    things.forEach((t) => owned.push(t));
    return things[0];
  };
  const free = (x, z, gap) => taken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + gap) && Math.hypot(x, z) > 7;
  const ringPoint = (rand, min, max) => {
    const a = rand() * Math.PI * 2;
    const r = min + rand() * (max - min);
    return [Math.cos(a) * r, Math.sin(a) * r];
  };

  /* ---------- world landscapes, built the first time each world is visited ---------- */

  const builders = {
    ashfall() {
      const g = new THREE.Group();
      const rand = mulberry(71);
      // Lava fissures snaking across the ground, glowing hot in the middle.
      const paths = [];
      const count = mobile ? 14 : 22;
      for (let i = 0; i < count; i += 1) {
        let [x, z] = ringPoint(rand, 6, arenaRadius + 30);
        let heading = rand() * Math.PI * 2;
        const pts = [];
        const steps = 10 + Math.floor(rand() * 14);
        for (let s = 0; s < steps; s += 1) {
          pts.push([x, z]);
          heading += (rand() - 0.5) * 0.9;
          x += Math.cos(heading) * 1.4;
          z += Math.sin(heading) * 1.4;
        }
        paths.push({ points: pts, width: 0.35 + rand() * 0.5 });
      }
      const glowGeo = own(ribbonGeometry(paths.map((p) => ({ ...p, width: p.width * 3.2 })), groundHeight, 0.04));
      const glowMat = own(new THREE.MeshBasicMaterial({ color: 0xff4a10, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false }));
      g.add(new THREE.Mesh(glowGeo, glowMat));
      const coreGeo = own(ribbonGeometry(paths, groundHeight, 0.06));
      const coreMat = own(new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }));
      g.add(new THREE.Mesh(coreGeo, coreMat));
      g.userData.pulse = coreMat;

      // Charred spires beyond the fight zone.
      const spires = [];
      for (let i = 0; i < (mobile ? 26 : 44); i += 1) {
        const [x, z] = ringPoint(rand, arenaRadius + 2, arenaRadius + 85);
        const h = 5 + rand() * 16;
        spires.push({ x, y: groundHeight(x, z) + h * 0.45, z, s: 1, sx: 1 + rand() * 1.6, sy: h, sz: 1 + rand() * 1.6, rx: (rand() - 0.5) * 0.25, ry: rand() * 6, rz: (rand() - 0.5) * 0.25 });
      }
      const spireGeo = own(new THREE.ConeGeometry(1, 1, 6));
      const spireMat = own(new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.92, emissive: 0x3a0e04, emissiveIntensity: 0.6 }));
      g.add(instanced(spireGeo, spireMat, spires));
      return g;
    },

    frost() {
      const g = new THREE.Group();
      const rand = mulberry(83);
      const geo = own(new THREE.OctahedronGeometry(1, 0));
      const mat = own(
        new THREE.MeshStandardMaterial({
          color: 0xa8dcff,
          emissive: 0x2a74c8,
          emissiveIntensity: 0.55,
          roughness: 0.12,
          metalness: 0.1,
          transparent: true,
          opacity: 0.88,
          flatShading: true,
        })
      );
      const crystals = [];
      // Small clusters inside the fight zone (too small to hide behind) ...
      for (let i = 0, tries = 0; i < (mobile ? 24 : 40) && tries < 400; tries += 1) {
        const [cx, cz] = ringPoint(rand, 8, arenaRadius - 3);
        if (!free(cx, cz, 1.5)) continue;
        i += 1;
        const n = 3 + Math.floor(rand() * 4);
        for (let k = 0; k < n; k += 1) {
          const x = cx + (rand() - 0.5) * 1.6;
          const z = cz + (rand() - 0.5) * 1.6;
          const h = 0.4 + rand() * 0.9;
          crystals.push({ x, y: groundHeight(x, z) + h * 0.4, z, s: 1, sx: 0.18 + rand() * 0.15, sy: h, sz: 0.18 + rand() * 0.15, rx: (rand() - 0.5) * 0.9, ry: rand() * 6, rz: (rand() - 0.5) * 0.9 });
        }
      }
      // ... and towering ice spires on the hills around it.
      for (let i = 0; i < (mobile ? 34 : 60); i += 1) {
        const [x, z] = ringPoint(rand, arenaRadius + 3, arenaRadius + 80);
        const h = 3 + rand() * 9;
        crystals.push({ x, y: groundHeight(x, z) + h * 0.35, z, s: 1, sx: 0.6 + rand() * 1.1, sy: h, sz: 0.6 + rand() * 1.1, rx: (rand() - 0.5) * 0.5, ry: rand() * 6, rz: (rand() - 0.5) * 0.5 });
      }
      g.add(instanced(geo, mat, crystals));
      return g;
    },

    mire() {
      const g = new THREE.Group();
      const rand = mulberry(97);
      // Shallow glowing pools that follow the ground.
      const poolMat = own(
        new THREE.MeshStandardMaterial({
          color: 0x0b2e2c,
          emissive: 0x16b892,
          emissiveIntensity: 0.55,
          roughness: 0.05,
          metalness: 0.4,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
        })
      );
      g.userData.pulse = poolMat;
      for (let i = 0, tries = 0; i < (mobile ? 9 : 14) && tries < 300; tries += 1) {
        const [x, z] = ringPoint(rand, 9, arenaRadius + 18);
        const r = 1.6 + rand() * 3.2;
        if (!free(x, z, r * 0.6)) continue;
        i += 1;
        const geo = own(new THREE.CircleGeometry(r, 28));
        geo.rotateX(-Math.PI / 2);
        const p = geo.attributes.position;
        for (let v = 0; v < p.count; v += 1) {
          const vx = p.getX(v) * (1 + Math.sin(v * 1.7) * 0.18);
          const vz = p.getZ(v) * (1 + Math.cos(v * 1.3) * 0.18);
          p.setXYZ(v, x + vx, groundHeight(x + vx, z + vz) + 0.07, z + vz);
        }
        geo.computeVertexNormals();
        const pool = new THREE.Mesh(geo, poolMat);
        pool.receiveShadow = true;
        g.add(pool);
      }
      // Glowing mushrooms.
      const stems = [];
      const caps = [];
      for (let i = 0; i < (mobile ? 70 : 130); i += 1) {
        const [x, z] = ringPoint(rand, 6, arenaRadius + 30);
        if (Math.hypot(x, z) < arenaRadius && !free(x, z, 0.4)) continue;
        const big = Math.hypot(x, z) > arenaRadius ? 1 + rand() * 2.5 : 0.4 + rand() * 0.6;
        const y = groundHeight(x, z);
        stems.push({ x, y: y + big * 0.5, z, s: 1, sx: big * 0.12, sy: big, sz: big * 0.12 });
        caps.push({ x, y: y + big, z, s: 1, sx: big * 0.45, sy: big * 0.28, sz: big * 0.45, ry: rand() * 6 });
      }
      const stemGeo = own(new THREE.CylinderGeometry(1, 1.3, 1, 6));
      const stemMat = own(new THREE.MeshStandardMaterial({ color: 0xd8d0e8, roughness: 0.8 }));
      g.add(instanced(stemGeo, stemMat, stems, { cast: false }));
      const capGeo = own(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
      const capMat = own(new THREE.MeshStandardMaterial({ color: 0x7a3aff, emissive: 0xb06aff, emissiveIntensity: 0.9, roughness: 0.5 }));
      g.add(instanced(capGeo, capMat, caps, { cast: false }));
      return g;
    },

    dunes() {
      const g = new THREE.Group();
      const rand = mulberry(109);
      const stone = own(new THREE.MeshStandardMaterial({ color: 0xc9a066, roughness: 0.9 }));
      const box = own(new THREE.BoxGeometry(1, 1, 1));
      const blocks = [];
      // A broken ring of sandstone pillars, some toppled, around the fight zone.
      const pillars = mobile ? 22 : 34;
      for (let i = 0; i < pillars; i += 1) {
        const a = (i / pillars) * Math.PI * 2 + (rand() - 0.5) * 0.08;
        const r = arenaRadius + 4 + rand() * 6;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const y = groundHeight(x, z);
        const toppled = rand() < 0.3;
        const h = 6 + rand() * 7;
        if (toppled) blocks.push({ x, y: y + 0.6, z, s: 1, sx: 1.3, sy: 1.3, sz: h, ry: a + (rand() - 0.5) * 0.8 });
        else blocks.push({ x, y: y + h * 0.5 - 0.5, z, s: 1, sx: 1.4, sy: h, sz: 1.4, ry: a });
        if (!toppled && rand() < 0.4) blocks.push({ x, y: y + h - 0.2, z, s: 1, sx: 2.2, sy: 0.6, sz: 2.2, ry: a });
      }
      // Great obelisks on the far dunes.
      for (let i = 0; i < (mobile ? 8 : 14); i += 1) {
        const [x, z] = ringPoint(rand, arenaRadius + 30, arenaRadius + 90);
        const h = 18 + rand() * 22;
        blocks.push({ x, y: groundHeight(x, z) + h * 0.5 - 1, z, s: 1, sx: 2.6, sy: h, sz: 2.6, ry: rand() * 3 });
      }
      g.add(instanced(box, stone, blocks));
      // Gold caps that catch the noon sun.
      const capGeo = own(new THREE.ConeGeometry(1, 1, 4));
      const capMat = own(new THREE.MeshStandardMaterial({ color: 0xffd36a, metalness: 0.85, roughness: 0.25, emissive: 0x6a4a10, emissiveIntensity: 0.4 }));
      const caps = blocks.filter((b) => b.sy > 15).map((b) => ({ x: b.x, y: b.y + b.sy * 0.5 + 1.6, z: b.z, s: 1, sx: 1.9, sy: 3.2, sz: 1.9, ry: b.ry + Math.PI / 4 }));
      g.add(instanced(capGeo, capMat, caps));
      return g;
    },
  };

  const built = {};
  let current = null;

  /* ---------- weather ---------- */

  const dot = own(dotTexture());
  const COUNT = mobile ? 420 : 900;
  const box = { r: arenaRadius + 6, h: 22 };
  const flakeGeo = own(new THREE.BufferGeometry());
  const fp = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT);
  const r0 = mulberry(5);
  for (let i = 0; i < COUNT; i += 1) {
    const a = r0() * Math.PI * 2;
    const r = Math.sqrt(r0()) * box.r;
    fp[i * 3] = Math.cos(a) * r;
    fp[i * 3 + 1] = r0() * box.h;
    fp[i * 3 + 2] = Math.sin(a) * r;
    seeds[i] = r0();
  }
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const flakeMat = own(new THREE.PointsMaterial({ map: dot, size: 0.12, transparent: true, depthWrite: false, opacity: 0.9, color: 0xffffff }));
  const flakes = new THREE.Points(flakeGeo, flakeMat);
  flakes.frustumCulled = false;
  flakes.visible = false;
  scene.add(flakes);

  // Rain as short falling streaks.
  const DROPS = mobile ? 380 : 800;
  const rainGeo = own(new THREE.BufferGeometry());
  const rp = new Float32Array(DROPS * 6);
  for (let i = 0; i < DROPS; i += 1) {
    const a = r0() * Math.PI * 2;
    const r = Math.sqrt(r0()) * box.r;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = r0() * box.h;
    rp.set([x, y, z, x + 0.05, y + 0.7, z + 0.03], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainMat = own(new THREE.LineBasicMaterial({ color: 0xb8c8e0, transparent: true, opacity: 0.45, depthWrite: false }));
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  // Aurora curtains for the beacon wave.
  const auroraMat = own(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: { t: { value: 0 }, color: { value: new THREE.Color(0x46e0c0) }, color2: { value: new THREE.Color(0x9a6aff) } },
      vertexShader: `varying vec2 vUv; uniform float t; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.02 + t * 0.3) * 18.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float t; uniform vec3 color; uniform vec3 color2;
        void main(){
          float band = sin(vUv.x * 40.0 + t * 0.8) * 0.5 + 0.5;
          band *= sin(vUv.x * 13.0 - t * 0.5) * 0.5 + 0.5;
          float fade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          vec3 c = mix(color, color2, vUv.y);
          gl_FragColor = vec4(c * (0.35 + band * 0.9), fade * (0.25 + band * 0.45));
        }`,
    })
  );
  const auroraGeo = own(new THREE.PlaneGeometry(520, 70, 64, 1));
  const aurora = new THREE.Group();
  [0, 1.9, 3.6].forEach((yaw, i) => {
    const m = new THREE.Mesh(auroraGeo, auroraMat);
    m.position.set(Math.cos(yaw) * 230, 95 + i * 12, Math.sin(yaw) * 230);
    m.lookAt(0, 95 + i * 12, 0);
    aurora.add(m);
  });
  aurora.visible = false;
  scene.add(aurora);

  const STYLE = {
    snow: { color: 0xffffff, size: 0.11, opacity: 0.9, fall: 1.4, sway: 0.6, blend: THREE.NormalBlending },
    ember: { color: 0xff7a2a, size: 0.13, opacity: 1, fall: -1.2, sway: 0.5, blend: THREE.AdditiveBlending },
    ash: { color: 0x6a5a58, size: 0.1, opacity: 0.85, fall: 0.7, sway: 0.9, blend: THREE.NormalBlending },
    fireflies: { color: 0x9affd0, size: 0.17, opacity: 1, fall: 0, sway: 1.2, blend: THREE.AdditiveBlending },
    dust: { color: 0xe8cc96, size: 0.09, opacity: 0.65, fall: 0.1, wind: 7, sway: 0.4, blend: THREE.NormalBlending },
    wind: { color: 0xd8e0b0, size: 0.07, opacity: 0.55, fall: 0.2, wind: 9, sway: 0.5, blend: THREE.NormalBlending },
  };
  let weather = 'none';
  let flakeStyle = null;
  let storm = false;
  let flash = 0;
  let nextBolt = 0;

  function setWeather(kind, worldDefault) {
    weather = kind || 'none';
    // Rain and storms also keep the world's own particles going (snow stays snow in the frost).
    const particle = weather === 'rain' || weather === 'storm' || weather === 'aurora' || weather === 'none' ? worldDefault : weather;
    flakeStyle = STYLE[particle] || null;
    flakes.visible = Boolean(flakeStyle);
    if (flakeStyle) {
      flakeMat.color.setHex(flakeStyle.color);
      flakeMat.size = flakeStyle.size;
      flakeMat.opacity = flakeStyle.opacity;
      flakeMat.blending = flakeStyle.blend;
      flakeMat.needsUpdate = true;
    }
    const wet = weather === 'rain' || weather === 'storm';
    rain.visible = wet && worldDefault !== 'snow';
    rainMat.opacity = weather === 'storm' ? 0.6 : 0.42;
    // In the frost a storm is a blizzard instead of rain.
    if (wet && worldDefault === 'snow' && flakeStyle) {
      flakeMat.size = 0.14;
    }
    storm = weather === 'storm';
    aurora.visible = weather === 'aurora';
  }

  return {
    /** Shows this world's landscape and hides the parts it doesn't have. */
    setWorld(world, groups) {
      if (current) current.visible = false;
      const id = world?.id;
      if (id && builders[id]) {
        if (!built[id]) {
          built[id] = builders[id]();
          scene.add(built[id]);
        }
        current = built[id];
        current.visible = true;
      } else current = null;
      const hide = new Set(world?.hide || []);
      Object.entries(groups || {}).forEach(([kind, meshes]) => meshes.forEach((m) => (m.visible = !hide.has(kind))));
    },
    setWeather,
    /** Lightning: 0..1 brightness of the current flash, for the lights to add. */
    flash: () => flash,
    update(t, dt) {
      if (current?.userData.pulse) {
        const m = current.userData.pulse;
        const k = 0.75 + Math.sin(t * 1.6) * 0.25;
        if (m.isMeshBasicMaterial) m.color.setRGB(1, 0.5 + k * 0.2, 0.16 + k * 0.1);
        else m.emissiveIntensity = 0.4 + k * 0.35;
      }
      if (flakes.visible && flakeStyle) {
        const p = flakeGeo.attributes.position;
        const fall = flakeStyle.fall * (storm ? 2.2 : 1);
        const wind = (flakeStyle.wind || 0) + (storm ? 6 : 0);
        for (let i = 0; i < COUNT; i += 1) {
          const s = seeds[i];
          let x = p.getX(i) + (Math.sin(t * (0.6 + s) + s * 20) * flakeStyle.sway + wind) * dt;
          let y = p.getY(i) - fall * (0.6 + s * 0.8) * dt;
          let z = p.getZ(i) + Math.cos(t * (0.5 + s) + s * 13) * flakeStyle.sway * dt;
          if (flakeStyle === STYLE.fireflies) y += Math.sin(t * (1 + s) + s * 9) * 0.4 * dt;
          if (y < 0) y += box.h;
          if (y > box.h) y -= box.h;
          if (x > box.r) x -= box.r * 2;
          if (x < -box.r) x += box.r * 2;
          if (z > box.r) z -= box.r * 2;
          if (z < -box.r) z += box.r * 2;
          p.setXYZ(i, x, y, z);
        }
        p.needsUpdate = true;
        if (flakeStyle === STYLE.fireflies) flakeMat.opacity = 0.6 + Math.sin(t * 3) * 0.3;
      }
      if (rain.visible) {
        const p = rainGeo.attributes.position;
        const speed = storm ? 30 : 22;
        const slant = storm ? 5 : 1.5;
        for (let i = 0; i < DROPS; i += 1) {
          let y = p.getY(i * 2) - speed * dt;
          let x = p.getX(i * 2) + slant * dt;
          if (y < 0) y += box.h;
          if (x > box.r) x -= box.r * 2;
          const z = p.getZ(i * 2);
          p.setXYZ(i * 2, x, y, z);
          p.setXYZ(i * 2 + 1, x + slant * 0.03, y + 0.75, z + 0.02);
        }
        p.needsUpdate = true;
      }
      if (aurora.visible) auroraMat.uniforms.t.value = t;
      // Lightning: a double flash every few seconds in a storm.
      if (storm) {
        if (t > nextBolt) {
          flash = 1;
          nextBolt = t + 3 + Math.random() * 5;
          if (Math.random() < 0.6) setTimeout(() => (flash = 0.8), 130);
        }
      }
      flash = Math.max(0, flash - dt * 4.5);
    },
    dispose() {
      Object.values(built).forEach((g) => scene.remove(g));
      scene.remove(flakes, rain, aurora);
      owned.forEach((o) => o.dispose?.());
    },
  };
}
