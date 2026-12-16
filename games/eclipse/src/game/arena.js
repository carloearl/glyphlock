import * as THREE from 'three';
import { cloneModel, hasModel } from './assets';
import {
  additive,
  beamTexture,
  floorTextures,
  glowTexture,
  hullTextures,
  padTexture,
  rng,
  skyTexture,
  sparkTexture,
  towerTextures,
  wallTextures,
} from './art';

export const ARENA_RADIUS = 27;

const AMBER = 0xffb254;

/*
 * The arena sits on a platform in orbit above a night city. Layers, front to back:
 * textured deck and cover, the bay wall with light strips, mega-towers rising behind
 * the wall, a ring of floating platforms, then the nebula sky with the eclipse and
 * its orbital ring. Every layer is one or two draw calls so phones stay smooth.
 */
export function createArena(scene, { mobile = false } = {}) {
  const obstacles = [];
  const rand = rng(2077);
  const animated = [];

  /* deck */
  const floorTex = floorTextures();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA_RADIUS + 1, 72),
    new THREE.MeshStandardMaterial({
      map: floorTex.map,
      emissiveMap: floorTex.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      color: 0xb4bfd4,
      roughness: 0.62,
      metalness: 0.45,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 64),
    new THREE.MeshBasicMaterial({
      map: padTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.02;
  scene.add(pad);
  animated.push((t) => {
    pad.rotation.z = t * 0.05;
  });

  /* bay wall */
  const wallTex = wallTextures();
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS, 16, 72, 1, true),
    new THREE.MeshStandardMaterial({
      map: wallTex.map,
      emissiveMap: wallTex.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 1.4,
      color: 0x9aa6bf,
      roughness: 0.7,
      metalness: 0.5,
      side: THREE.BackSide,
    })
  );
  wall.position.y = 8;
  scene.add(wall);

  // lip around the top of the wall and a glowing kick-strip at the base
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(ARENA_RADIUS - 0.2, 0.35, 6, 72),
    new THREE.MeshStandardMaterial({ color: 0x1a2232, metalness: 0.8, roughness: 0.4 })
  );
  lip.rotation.x = -Math.PI / 2;
  lip.position.y = 16;
  scene.add(lip);

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(ARENA_RADIUS - 0.5, 0.09, 8, 96),
    new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.6, fog: false })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.5;
  scene.add(baseRing);

  /* cover: armoured cargo blocks with trim */
  const hull = hullTextures(1);
  const crateMat = new THREE.MeshStandardMaterial({
    map: hull.map,
    emissiveMap: hull.emissiveMap,
    emissive: AMBER,
    emissiveIntensity: 0.8,
    color: 0x6b7488,
    metalness: 0.7,
    roughness: 0.42,
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.55, fog: false });
  const crateGeo = new THREE.BoxGeometry(1.8, 1.8, 1.8);
  const frameGeo = new THREE.BoxGeometry(1.96, 0.12, 1.96);
  const stripGeo = new THREE.BoxGeometry(1.84, 0.05, 0.05);

  const crateSpots = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.35;
    const radius = 9 + (i % 2) * 4;
    crateSpots.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 1.1;
    crateSpots.push([Math.cos(angle) * 5.2, Math.sin(angle) * 5.2]);
  }

  crateSpots.forEach(([x, z], index) => {
    const height = index % 3 === 0 ? 2.6 : 1.8;
    const yaw = rand() * Math.PI;
    const block = new THREE.Group();
    block.position.set(x, 0, z);
    block.rotation.y = yaw;

    // Astra's prop_crate.glb (art slot) stands in for the built crate when listed in art.json.
    if (hasModel('prop_crate')) {
      const art = cloneModel('prop_crate');
      block.add(art.object);
      scene.add(block);
      obstacles.push({ x, z, r: Math.max(art.size.x, art.size.z) * 0.6, h: art.size.y });
      return;
    }
    const crate = new THREE.Mesh(crateGeo, crateMat);
    crate.scale.y = height / 1.8;
    crate.position.y = height / 2;
    const foot = new THREE.Mesh(frameGeo, crateMat);
    foot.position.y = 0.06;
    const cap = new THREE.Mesh(frameGeo, crateMat);
    cap.position.y = height + 0.04;
    const strip = new THREE.Mesh(stripGeo, trimMat);
    strip.position.set(0, height * 0.62, 0.92);
    const stripB = strip.clone();
    stripB.position.z = -0.92;
    block.add(crate, foot, cap, strip, stripB);
    scene.add(block);

    obstacles.push({ x, z, r: 1.45, h: height });
  });

  /* pylons with energy rings */
  const pillarMat = new THREE.MeshStandardMaterial({
    map: hull.map,
    emissiveMap: hull.emissiveMap,
    emissive: 0x5aa0ff,
    emissiveIntensity: 1.1,
    color: 0x55607a,
    metalness: 0.75,
    roughness: 0.38,
  });
  const pillarGeo = new THREE.CylinderGeometry(0.85, 1.05, 13, 12);
  const collarGeo = new THREE.CylinderGeometry(1.25, 1.25, 0.5, 12);
  const ringGeo = new THREE.TorusGeometry(1.1, 0.06, 6, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.7, fog: false });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x141b29, metalness: 0.85, roughness: 0.35 });

  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.cos(angle) * 20;
    const z = Math.sin(angle) * 20;

    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(x, 6.5, z);
    const collarLow = new THREE.Mesh(collarGeo, darkMat);
    collarLow.position.set(x, 0.25, z);
    const collarHigh = new THREE.Mesh(collarGeo, darkMat);
    collarHigh.position.set(x, 12.6, z);
    scene.add(pillar, collarLow, collarHigh);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 11.5, z);
    scene.add(ring);
    const phase = i * 1.3;
    animated.push((t) => {
      ring.position.y = 7.5 + Math.sin(t * 0.8 + phase) * 4;
    });

    obstacles.push({ x, z, r: 1.15, h: 13 });
  }

  /* light shafts falling from the floodlights onto the deck */
  const beamMat = additive(0xffb070, beamTexture(), mobile ? 0.12 : 0.16);
  const beamGeo = new THREE.CylinderGeometry(1.2, 3.6, 18, 16, 1, true);
  const lampCount = mobile ? 2 : 3;
  for (let i = 0; i < lampCount; i += 1) {
    const angle = (i / lampCount) * Math.PI * 2 + 0.5;
    const x = Math.cos(angle) * 13;
    const z = Math.sin(angle) * 13;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(x, 9, z);
    scene.add(beam);

    const lamp = new THREE.PointLight(0xff9a4d, mobile ? 26 : 22, 30, 1.7);
    lamp.position.set(x, 6, z);
    scene.add(lamp);
  }

  /* lights */
  scene.add(new THREE.HemisphereLight(0x5068a0, 0x0a0710, 1.25));
  const key = new THREE.DirectionalLight(0xffd6a5, 1.5);
  key.position.set(-16, 24, -26);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6a7cff, 0.8);
  rim.position.set(18, 12, 22);
  scene.add(rim);

  /* mega-towers behind the wall (one instanced draw call) */
  const towerTex = towerTextures();
  const towerCount = mobile ? 34 : 56;
  const towers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      map: towerTex.map,
      emissiveMap: towerTex.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 1.6,
      color: 0x4a5470,
      metalness: 0.6,
      roughness: 0.5,
    }),
    towerCount
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < towerCount; i += 1) {
    const a = (i / towerCount) * Math.PI * 2 + rand() * 0.08;
    const r = 36 + rand() * 30;
    const h = 22 + rand() * rand() * 70;
    const w = 4 + rand() * 9;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + rand() * 0.4);
    m.compose(new THREE.Vector3(Math.cos(a) * r, h / 2 - 8, Math.sin(a) * r), q, new THREE.Vector3(w, h, w * (0.6 + rand() * 0.8)));
    towers.setMatrixAt(i, m);
  }
  scene.add(towers);

  /* rooftop beacons on the towers (points, one draw call) */
  const beaconPos = new Float32Array(towerCount * 3);
  const tmp = new THREE.Vector3();
  const scale = new THREE.Vector3();
  for (let i = 0; i < towerCount; i += 1) {
    towers.getMatrixAt(i, m);
    m.decompose(tmp, q, scale);
    beaconPos.set([tmp.x, tmp.y + scale.y / 2 + 0.6, tmp.z], i * 3);
  }
  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute('position', new THREE.BufferAttribute(beaconPos, 3));
  const beaconMat = new THREE.PointsMaterial({
    color: 0xff4a3a,
    map: sparkTexture(),
    size: 2.2,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  scene.add(new THREE.Points(beaconGeo, beaconMat));
  animated.push((t) => {
    beaconMat.opacity = 0.45 + Math.max(0, Math.sin(t * 2.2)) * 0.55;
  });

  /* floating dust in the arena air: cheap parallax that sells depth */
  const dustCount = mobile ? 120 : 240;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (ARENA_RADIUS - 2);
    dustPos.set([Math.cos(a) * r, 0.3 + rand() * 9, Math.sin(a) * r], i * 3);
    dustSeed[i] = rand() * 100;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xffd9a8,
      map: sparkTexture(),
      size: 0.09,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(dust);
  animated.push((t, dt) => {
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i += 1) {
      const s = dustSeed[i];
      arr[i * 3] += Math.sin(t * 0.3 + s) * dt * 0.25;
      arr[i * 3 + 1] += dt * (0.08 + (s % 1) * 0.12);
      arr[i * 3 + 2] += Math.cos(t * 0.27 + s) * dt * 0.25;
      if (arr[i * 3 + 1] > 9.5) arr[i * 3 + 1] = 0.3;
    }
    dustGeo.attributes.position.needsUpdate = true;
  });

  const update = (t, dt) => {
    for (let i = 0; i < animated.length; i += 1) animated[i](t, dt);
  };

  return { obstacles, update };
}

export function createSky(scene, { mobile = false } = {}) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 48, 24),
    new THREE.MeshBasicMaterial({ map: skyTexture(mobile), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.rotation.y = 1.2;
  scene.add(sky);

  // the eclipse: a black disc with a hot corona and a slow orbital ring
  const eclipse = new THREE.Group();
  eclipse.position.set(0, 40, -128);
  scene.add(eclipse);

  const disc = new THREE.Mesh(new THREE.CircleGeometry(17, 64), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  eclipse.add(disc);

  const corona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: coronaTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  corona.scale.set(118, 118, 1);
  corona.position.z = -2;
  eclipse.add(corona);

  const bloom = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xff7a3d,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  bloom.scale.set(190, 190, 1);
  bloom.position.z = -4;
  eclipse.add(bloom);

  const ringGroup = new THREE.Group();
  ringGroup.rotation.set(1.15, 0.2, 0.35);
  eclipse.add(ringGroup);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(34, 0.5, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.45, fog: false })
  );
  ringGroup.add(ring);
  const ringOuter = new THREE.Mesh(
    new THREE.TorusGeometry(40, 0.18, 4, 160),
    new THREE.MeshBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 0.3, fog: false })
  );
  ringGroup.add(ringOuter);

  // drifting orbital stations: dark silhouettes with blinking lights
  const stations = new THREE.Group();
  scene.add(stations);
  const stationMat = new THREE.MeshStandardMaterial({ color: 0x1a2030, metalness: 0.7, roughness: 0.5, fog: false });
  const lightMat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: 0xff5a40,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const rand = rng(99);
  for (let i = 0; i < (mobile ? 3 : 5); i += 1) {
    const s = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 8), stationMat);
    core.rotation.z = Math.PI / 2;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(4, 0.6, 6, 24), stationMat);
    wheel.rotation.y = Math.PI / 2;
    const panelL = new THREE.Mesh(new THREE.BoxGeometry(6, 0.2, 2.4), stationMat);
    panelL.position.x = 8;
    const panelR = panelL.clone();
    panelR.position.x = -8;
    const blink = new THREE.Sprite(lightMat);
    blink.scale.setScalar(4);
    blink.position.x = 11;
    s.add(core, wheel, panelL, panelR, blink);
    const a = rand() * Math.PI * 2;
    s.position.set(Math.cos(a) * 140, 50 + rand() * 40, Math.sin(a) * 140);
    s.lookAt(0, 0, 0);
    s.scale.setScalar(0.8 + rand() * 0.8);
    stations.add(s);
  }

  // faint far stars as points so they shimmer with parallax as you turn
  const count = mobile ? 220 : 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(rand() * 2 - 1);
    const r = 150 + rand() * 30;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.7 + 20;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xcfdcff,
    map: sparkTexture(),
    size: 1.4,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  return {
    update(t) {
      ringGroup.rotation.z = t * 0.02;
      sky.rotation.y = 1.2 + t * 0.002;
      stations.rotation.y = t * 0.006;
      lightMat.opacity = Math.sin(t * 3) > 0.6 ? 1 : 0.15;
      starMat.opacity = 0.65 + Math.sin(t * 1.7) * 0.15;
    },
  };
}

function coronaTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.33, 'rgba(0,0,0,1)');
  g.addColorStop(0.355, 'rgba(255,214,150,1)');
  g.addColorStop(0.4, 'rgba(255,140,60,0.6)');
  g.addColorStop(0.5, 'rgba(255,100,35,0.2)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // solar flare streaks
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const len = 0.38 + Math.random() * 0.12;
    ctx.strokeStyle = `rgba(255,170,90,${0.08 + Math.random() * 0.12})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(a) * size * 0.34, size / 2 + Math.sin(a) * size * 0.34);
    ctx.lineTo(size / 2 + Math.cos(a) * size * len, size / 2 + Math.sin(a) * size * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
