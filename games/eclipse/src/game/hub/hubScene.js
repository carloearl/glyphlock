import * as THREE from 'three';
import { cloneModel, findClip } from '../assets';
import { NEBULA_GLSL, nebulaTexture } from '../skyscape';
import { createStageLook } from '../stageLook';
import { buildHalcyon } from '../space/spaceArt';
import { buildMeridianCore, groundShade } from './meridianCore';
import { pbrSurface } from '../story/materials';
import { studioEnv } from '../gunskin';
import { createHubAudio } from './hubAudio';
import { vestments } from '../regalia';
import { addMeridianArchitecture } from './meridianArchitecture';

/*
 * Meridian Deck: the social hub. An open-air platform above a cloud sea at dusk, with the
 * dark sun overhead. You walk it in first person; service bays sit around a central spire.
 * The view borrows the engine's renderer (one WebGL context on phones) and takes over its
 * loop while it is mounted, the same way the story campaign's field does.
 */

import { towerLife, FACILITIES } from './towerLife';

export const KIOSKS = [
  { id: 'armory', name: 'Armory', line: 'Gear and loadouts', color: 0xffb254, angle: 0 },
  { id: 'forge', name: 'Forge', line: 'Tune and break down gear', color: 0xff6f4f, angle: Math.PI / 2 },
  { id: 'exchange', name: 'Exchange', line: 'Trade with other players', color: 0x6fd7ff, angle: Math.PI },
  { id: 'gate', name: 'Launch Gate', line: 'Campaign, runs and titans', color: 0x9dff8a, angle: (3 * Math.PI) / 2 },
  ...FACILITIES,
  { id: 'vault', name: 'Vault', line: 'Store and retrieve gear', color: 0xe2ca98, angle: Math.PI / 4 },
];

const DECK_RADIUS = 26;
const WALK_RADIUS = 24.3;
const KIOSK_RADIUS = 15;
const SPIRE_RADIUS = 3.4;
const EYE = 1.68;
const NEAR = 4.2;

const OP_COLORS = { vanguard: 0xffb254, phantom: 0x9a7bff, aegis: 0x6fd7ff, solaris: 0xffe27a };

export function labelSprite(text, sub, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = sub ? 160 : 96;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = 'rgba(6,10,18,0.62)';
  g.beginPath();
  if (g.roundRect) g.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 22);
  else g.rect(8, 8, canvas.width - 16, canvas.height - 16);
  g.fill();
  g.strokeStyle = '#' + new THREE.Color(color).getHexString();
  g.lineWidth = 4;
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = '700 54px system-ui, sans-serif';
  g.fillText(text, canvas.width / 2, sub ? 70 : 66);
  if (sub) {
    g.fillStyle = 'rgba(220,235,255,0.8)';
    g.font = '500 32px system-ui, sans-serif';
    g.fillText(sub, canvas.width / 2, 122);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const w = sub ? 3.4 : 2.2;
  sprite.scale.set(w, (w * canvas.height) / canvas.width, 1);
  sprite.userData.dispose = () => {
    tex.dispose();
    mat.dispose();
  };
  return sprite;
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sunDir: { value: new THREE.Vector3(0.35, 0.42, -0.84).normalize() },
      time: { value: 0 },
      nebula: { value: nebulaTexture() },
      nebulaA: { value: new THREE.Color(0xffb070).multiplyScalar(0.55) },
      nebulaB: { value: new THREE.Color(0x1a1846).lerp(new THREE.Color(0x6a4cff), 0.5).multiplyScalar(2.2) },
      nebulaAmt: { value: 0.36 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir; uniform float time;
      ${NEBULA_GLSL}
      void main(){
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 top = vec3(0.016, 0.036, 0.095);
        vec3 mid = vec3(0.12, 0.13, 0.22);
        vec3 low = vec3(.84, .42, .24);
        vec3 col = mix(low, mid, smoothstep(-0.05, 0.25, h));
        col = mix(col, top, smoothstep(0.25, 0.85, h));
        float d = acos(clamp(dot(normalize(vDir), sunDir), -1.0, 1.0));
        float disc = 1.0 - smoothstep(0.075, 0.08, d);
        float corona = exp(-pow((d - 0.085) * 38.0, 2.0)) * (0.9 + 0.1 * sin(time * 1.7 + atan(vDir.x, vDir.z) * 9.0));
        float glow = exp(-d * 5.0) * 0.55;
        col += vec3(1.0, 0.72, 0.42) * (corona * 1.6 + glow);
        col = mix(col, vec3(0.01, 0.0, 0.03), disc);
        float s = fract(sin(dot(floor(vDir * 420.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        col += vec3(step(0.9985, s)) * smoothstep(0.35, 0.8, h) * 0.8;
        col += nebulaAt(normalize(vDir), h, max(dot(normalize(vDir), sunDir), 0.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export function figure(color, modelKey = 'trooper') {
  const root = new THREE.Group();
  const owned = [];
  const asset = cloneModel(modelKey, { ownMaterials: true });
  let mixer = null, regalia = null;
  if (asset) {
    root.add(asset.object);
    asset.materials.forEach((m) => {
      if (!m.color) return;
      if (/accent|eye|glow/i.test(m.name)) {
        m.color.set(color);
        m.emissive?.set(color);
      }
    });
    asset.object.traverse((o) => {
      if (/sword/i.test(o.name)) o.visible = false;
    });
    if (modelKey === 'trooper') {
      regalia = vestments(asset,color,color === 0xa1baff || color === OP_COLORS.aegis || color === OP_COLORS.vanguard);
    }
    mixer = new THREE.AnimationMixer(asset.object);
    const idle = findClip(asset.animations, 'Idle', 'Idle_Gun_Pointing', 'Walk');
    if (idle) mixer.clipAction(idle).play();
  } else {
    const body = new THREE.MeshStandardMaterial({ color: 0x2c3546, metalness: 0.6, roughness: 0.4 });
    const trim = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.8, 4, 10), body);
    torso.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), body);
    head.position.y = 1.6;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.1), trim);
    visor.position.set(0, 1.62, 0.2);
    root.add(torso, head, visor);
    owned.push(torso.geometry, head.geometry, visor.geometry, body, trim);
  }
  return {
    root,
    walk(on) {
      if (!asset || !mixer) return;
      const clip = findClip(asset.animations, on ? 'Walk' : 'Idle', on ? 'Run' : 'Idle_Gun_Pointing');
      if (!clip) return;
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
    },
    update(dt) {
      mixer?.update(dt);
      regalia?.update(dt);
    },
    dispose() {
      regalia?.dispose();
      root.removeFromParent();
      mixer?.stopAllAction();
      if (asset) {
        mixer.uncacheRoot(asset.object);
        asset.materials.forEach((m) => m.dispose());
        asset.object.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton.dispose();
        });
      }
      owned.forEach((x) => x.dispose());
    },
  };
}

/**
 * @param {any} engine
 * @param {{onNear?:(id:string|null)=>void, tuning?:object, progress?:object, config?:object, onFind?:(id:string)=>void}} [options]
 */
export function mountHub(engine, { onNear, tuning, progress, config, onFind } = {}) {
  const e = engine;
  e.pause?.();
  const renderer = e.renderer;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb78780, .0082);
  scene.environment = studioEnv(renderer);
  scene.environmentIntensity = .34;
  const camera = new THREE.PerspectiveCamera(74, 1, 0.1, 600);
  camera.rotation.order = 'YXZ';
  const disposables = [];
  const keep = (x) => {
    disposables.push(x);
    return x;
  };
  const sprites = [];

  // Sky and light
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(520, 32, 16)), keep(skyMaterial()));
  scene.add(sky);
  const look = createStageLook(e, scene, camera, { sunDir: sky.material.uniforms.sunDir.value });
  scene.add(new THREE.HemisphereLight(0xc2dbff, 0x936f67, 1.03));
  const sun = new THREE.DirectionalLight(0xffd6a5, 2.24);
  sun.position.set(17, 21, -34);
  if (!e.mobile && e.quality !== 'low') {
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(e.quality === 'high' ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left:-25, right:25, top:25, bottom:-25, near:.5, far:84 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .035;
    sun.shadow.bias = -.0003;
    keep(sun.shadow);
    renderer.shadowMap.needsUpdate = true;
  }
  const shade = groundShade(keep);
  scene.add(sun);

  // Cloud sea below the deck
  const cloudMat = keep(
    new THREE.MeshStandardMaterial({ color: 0x5b3550, roughness: 1, emissive: 0x2a1020, emissiveIntensity: 0.4 })
  );
  const clouds = new THREE.Mesh(keep(new THREE.CircleGeometry(420, 48)), cloudMat);
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = -18;
  scene.add(clouds);
  const puffGeo = keep(new THREE.IcosahedronGeometry(1, 1));
  const puffMat = keep(new THREE.MeshStandardMaterial({ color: 0x8a5a78, roughness: 1, flatShading: true }));
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, 90);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i += 1) {
    const a = (i / 90) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2;
    const r = 45 + ((i * 37) % 90);
    const s = 5 + ((i * 13) % 9);
    m4.compose(
      new THREE.Vector3(Math.cos(a) * r, -17 + ((i * 5) % 4), Math.sin(a) * r),
      new THREE.Quaternion(),
      new THREE.Vector3(s * 1.6, s * 0.55, s)
    );
    puffs.setMatrixAt(i, m4);
  }
  scene.add(puffs);

  // The deck
  const deckMat = keep(new THREE.MeshStandardMaterial({ color: 0xb9c8d7, metalness: 0.33, roughness: 0.78 }));
  const deck = new THREE.Mesh(keep(new THREE.CylinderGeometry(DECK_RADIUS, DECK_RADIUS - 3, 1.6, 64)), deckMat);
  deck.position.y = -0.8;
  deck.receiveShadow = true;
  scene.add(deck);
  const district = addMeridianArchitecture(scene, deckMat, DECK_RADIUS, e.mobile, keep);
  const underside = new THREE.Mesh(
    keep(new THREE.ConeGeometry(DECK_RADIUS - 3, 16, 32, 1, true)),
    keep(new THREE.MeshStandardMaterial({ color: 0x141824, metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }))
  );
  underside.rotation.x = Math.PI;
  underside.position.y = -9.6;
  scene.add(underside);
  const glowMat = (c) =>
    keep(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, toneMapped: false }));
  for (const [r, c] of [
    [6.2, 0xffb254],
    [KIOSK_RADIUS - 4.5, 0x70c5d5],
    [WALK_RADIUS, 0xffb254],
  ]) {
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(r - .027, r + .027, 96)), glowMat(c));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    scene.add(ring);
  }
  const stripGeo = keep(new THREE.PlaneGeometry(.034, KIOSK_RADIUS - 4.5 - 6.4));
  const stripMat = glowMat(0x9fb8ff);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const strip = new THREE.Mesh(stripGeo, stripMat);
    const mid = (6.3 + KIOSK_RADIUS - 4.5) / 2;
    strip.position.set(Math.sin(a) * mid, 0.011, Math.cos(a) * mid);
    strip.rotation.set(-Math.PI / 2, 0, -a);
    scene.add(strip);
  }
  // Railing
  const postGeo = keep(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6));
  const postMat = keep(new THREE.MeshStandardMaterial({ color: 0x8892a8, metalness: 0.8, roughness: 0.3 }));
  const posts = new THREE.InstancedMesh(postGeo, postMat, 72);
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    m4.makeTranslation(Math.cos(a) * (DECK_RADIUS - 0.4), 0.55, Math.sin(a) * (DECK_RADIUS - 0.4));
    posts.setMatrixAt(i, m4);
  }
  scene.add(posts);
  const rail = new THREE.Mesh(keep(new THREE.TorusGeometry(DECK_RADIUS - 0.4, 0.058, 6, 128)), postMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 1.1;
  scene.add(rail);

  // Central spire with floating rings
  const spire = new THREE.Group();
  const spireMat = keep(new THREE.MeshStandardMaterial({ color: 0x92a6b6, metalness: 0.4, roughness: 0.69 }));
  keep(pbrSurface('worn', .62, .62)).apply(spireMat, { normal:.42, rough:.86, metal:.61 });
  buildMeridianCore(spire, spireMat, keep);
  shade(spire, 10.6, 10.6);
  const halo = new THREE.Mesh(keep(new THREE.TorusGeometry(3.6, 0.12, 8, 64)), glowMat(0xffd7a0));
  halo.position.y = 13;
  spire.add(halo);
  const halo2 = new THREE.Mesh(keep(new THREE.TorusGeometry(2.6, 0.08, 8, 64)), glowMat(0x6fd7ff));
  halo2.position.y = 15.5;
  spire.add(halo2);
  const beacon = new THREE.PointLight(0xffb070, 30, 30, 2);
  beacon.position.y = 8;
  spire.add(beacon);
  scene.add(spire);

  // A service berth beyond the playable rail opposite the Exchange.
  const berth = new THREE.Group();
  berth.position.set(-21.8, -.7, -23.2);
  berth.rotation.y = -.76;
  scene.add(berth);
  const pad = new THREE.Mesh(keep(new THREE.CylinderGeometry(7.4, 6.45, 1.4, 12)), spireMat);
  pad.position.y = -.71;
  berth.add(pad);
  const threshold = new THREE.Mesh(keep(new THREE.TorusGeometry(6.5,.073,6,48)),glowMat(0xffaa49));
  threshold.rotation.x = Math.PI / 2;
  berth.add(threshold);
  const guide = keep(new THREE.BoxGeometry(.1,.038,1.35));
  const guideLight = glowMat(0xa6f4ff);
  for (const s of [-1,1]) {
    for (let n=0;n<5;n++) {
      const lamp = new THREE.Mesh(guide, guideLight);
      lamp.position.set(s*4.45,.025,(n-2)*1.9);
      berth.add(lamp);
    }
  }
  const docked = keep(buildHalcyon(0xd66730, tuning));
  docked.object.scale.setScalar(1.50);
  docked.object.rotation.y = -.63;
  berth.add(docked.object);
  shade(berth, 12, 9);
  const life=towerLife(scene,keep,shade,progress,config,onFind);
  // Kiosks
  const kiosks = KIOSKS.map((k) => {
    const g = new THREE.Group();
    const x = Math.sin(k.angle) * KIOSK_RADIUS;
    const z = Math.cos(k.angle) * KIOSK_RADIUS;
    g.position.set(x, 0, z);
    g.rotation.y = k.angle + Math.PI;
    if (FACILITIES.includes(k)) {
      life.station(g,k.id);
      const sign=labelSprite(k.name,k.line,k.color);
      sign.position.set(0,k.id==='dock'?7.35:4.35,0);
      sprites.push(sign);
      g.add(sign);
      scene.add(g);
      return {...k,group:g,vendor:null,pos:new THREE.Vector2(x,z),front:new THREE.Vector2(x*.78,z*.78)};
    }
    const marker = glowMat(k.color);
    const canopy = district.canopy(k.color);
    g.add(canopy);
    shade(g, 8.7, 6.8, -.24);
    shade(g, 5.2, 2.55, .86, .053);
    function box(w, h, d, x, y, z, material = spireMat) {
      const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), material);
      mesh.position.set(x, y, z);
      g.add(mesh);
    }
    box(4.8, .035, 3, 0, .025, .12, deckMat);
    let vendor = null;
    if (k.id === 'vault') {
      box(4.2, 3.15, 1.1, 0, 1.59, -.62);
      box(2.7, 2.64, .15, 0, 1.43, -.01, deckMat);
      const lock = new THREE.Mesh(keep(new THREE.CylinderGeometry(.53, .53, .18, 8)), spireMat);
      lock.rotation.x = Math.PI / 2;
      lock.position.set(0, 1.5, .13);
      g.add(lock);
      for (const side of [-1, 1]) box(.075, 2.2, .1, side * 1.2, 1.48, .12, marker);
    } else if (k.id === 'gate') {
      for (const side of [-1, 1]) {
        box(.61, 3.75, 1, side * 1.95, 1.89, -.65);
        box(.07, 2.9, .06, side * 1.59, 1.79, -.07, marker);
      }
      box(4.5, .46, 1.05, 0, 3.67, -.65);
    } else {
      const forge = k.id === 'forge';
      box(forge ? 2.45 : 3.72, .91, 1.1, 0, .48, 1.05);
      box(forge ? 2.35 : 3.62, .055, .06, 0, .95, 1.61, marker);
      if (forge) {
        box(3.7, .31, .84, 0, 2.89, -.6);
        for (const side of [-1, 1]) {
          box(.52, 2.8, .7, side * 1.56, 1.42, -.6);
          box(.14, 1.1, .08, side * 1.56, 1.86, -.22, marker);
        }
      } else {
        const armory = k.id === 'armory';
        for (const side of [-1, 1]) {
          box(1.19, armory ? 2.65 : 1.49, .21, side * 1.43, armory ? 1.44 : 2.04, -.68);
          for (let row = 0; row < 3; row += 1) {
            box(.85, .05, armory ? .48 : .04, side * 1.43, 1.43 + row * .31, -.52, armory ? deckMat : marker);
          }
        }
      }
      vendor = figure(k.color, forge ? 'sentinel' : k.id === 'exchange' ? 'lancer' : 'trooper');
      vendor.root.position.set(0, 0, -.08);
      g.add(vendor.root);
    }
    const sign = labelSprite(k.name, k.line, k.color);
    sign.position.set(0, 4.3, 0.6);
    g.add(sign);
    sprites.push(sign);
    g.traverse(o => {
      if (o.isMesh && o.material.isMeshStandardMaterial) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(g);
    return { ...k, group: g, vendor, pos: new THREE.Vector2(x, z), front: new THREE.Vector2(x * 0.82, z * 0.82) };
  });

  // Your crew from the story campaign hangs out by the gate
  const gate = kiosks.find((k) => k.id === 'gate');
  const crew = [
    ['Rill', 0x70e3ce, -2.2],
    ['Tovan', 0xa1baff, 2.2],
  ].map(([name, color, off]) => {
    const f = figure(color);
    const a = gate.angle;
    const r = KIOSK_RADIUS - 3.2;
    f.root.position.set(Math.sin(a) * r + Math.cos(a) * off, 0, Math.cos(a) * r - Math.sin(a) * off);
    f.root.rotation.y = a + Math.PI;
    shade(f.root, 1.44, 1.05);
    scene.add(f.root);
    const tag = labelSprite(name, null, color);
    tag.position.set(0, 2.25, 0);
    tag.scale.multiplyScalar(0.55);
    f.root.add(tag);
    sprites.push(tag);
    return f;
  });

  // Other players on the deck
  const peers = new Map();
  function clampNum(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(-WALK_RADIUS, Math.min(WALK_RADIUS, n)) : 0;
  }
  function setPeers(list = []) {
    const seen = new Set();
    list.forEach((p) => {
      seen.add(p.id);
      let peer = peers.get(p.id);
      if (!peer) {
        const color = OP_COLORS[p.op] || 0xffffff;
        const f = figure(color);
        const tag = labelSprite(String(p.name || 'Player').slice(0, 16), null, color);
        tag.position.set(0, 2.25, 0);
        tag.scale.multiplyScalar(0.6);
        f.root.add(tag);
        sprites.push(tag);
        f.root.position.set(clampNum(p.x), 0, clampNum(p.z));
        scene.add(f.root);
        peer = { f, tag, target: new THREE.Vector3(), yaw: 0, walking: false };
        peers.set(p.id, peer);
      }
      peer.target.set(clampNum(p.x), 0, clampNum(p.z));
      peer.yaw = Number(p.yaw) || 0;
    });
    for (const [id, peer] of peers) {
      if (seen.has(id)) continue;
      peer.f.dispose();
      peer.tag.userData.dispose();
      peers.delete(id);
    }
  }

  // You
  const me = { x: 0, z: -(KIOSK_RADIUS - 5.5), yaw: Math.PI - .32, pitch: .093 };
  const input = { mx: 0, mz: 0 };
  let nearId = null;
  let clock = 0;
  let disposed = false;

  function collide() {
    const r = Math.hypot(me.x, me.z);
    if (r > WALK_RADIUS) {
      me.x *= WALK_RADIUS / r;
      me.z *= WALK_RADIUS / r;
    }
    if (r < SPIRE_RADIUS) {
      const s = SPIRE_RADIUS / Math.max(r, 0.001);
      me.x *= s;
      me.z *= s;
    }
    kiosks.forEach((k) => {
      const dx = me.x - k.pos.x;
      const dz = me.z - k.pos.y;
      const d = Math.hypot(dx, dz);
      const clearance = k.id==='dock'?3.35:2.6;
      if (d < clearance) {
        me.x = k.pos.x + (dx / Math.max(d, 0.001)) * clearance;
        me.z = k.pos.y + (dz / Math.max(d, 0.001)) * clearance;
      }
    });
  }

  const audio = createHubAudio(e.sfx);

  function update(dt) {
    if (disposed) return;
    clock += dt;
    const w = e.canvas.clientWidth || window.innerWidth;
    const h = e.canvas.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.fov = w < h ? 84 : 72;
    camera.updateProjectionMatrix();

    // Move relative to where you look
    const speed = 5.2;
    const sin = Math.sin(me.yaw);
    const cos = Math.cos(me.yaw);
    me.x += (-sin * input.mz + cos * input.mx) * speed * dt;
    me.z += (-cos * input.mz - sin * input.mx) * speed * dt;
    collide();
    const moving = Math.abs(input.mx) + Math.abs(input.mz) > 0.05;
    const bob = moving ? Math.sin(clock * 9) * 0.035 : 0;
    audio.frame(dt, { moving });
    camera.position.set(me.x, EYE + bob, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);

    // Which kiosk is in front of you
    let best = null;
    let bestD = NEAR;
    kiosks.forEach((k) => {
      const d = Math.hypot(me.x - k.front.x, me.z - k.front.y);
      if (d < bestD) {
        best = k.id;
        bestD = d;
      }
    });
    if (best !== nearId) {
      nearId = best;
      audio.near(best);
      onNear?.(best);
    }

    // Animate the world
    sky.material.uniforms.time.value = clock;
    halo.rotation.x = Math.PI / 2 + Math.sin(clock * 0.4) * 0.12;
    halo.rotation.z = clock * 0.25;
    halo2.rotation.x = Math.PI / 2 + Math.cos(clock * 0.5) * 0.18;
    halo2.rotation.z = -clock * 0.4;
    beacon.intensity = 26 + Math.sin(clock * 2) * 6;
    district.update(clock);
    life.update(clock,me);
    docked.object.position.y = 3.48 + .13 * Math.sin(clock * 1.2);
    docked.object.rotation.z = .024 * Math.sin(clock * .72);
    puffs.rotation.y = clock * 0.004;
    kiosks.forEach((k) => {
      if (!k.vendor) return;
      k.vendor.update(dt);
      k.vendor.root.rotation.y = Math.sin(clock * 0.6 + k.angle) * 0.25;
    });
    crew.forEach((f) => f.update(dt));
    for (const peer of peers.values()) {
      const pos = peer.f.root.position;
      const gap = pos.distanceTo(peer.target);
      pos.lerp(peer.target, Math.min(1, dt * 4));
      peer.f.root.rotation.y = peer.yaw + Math.PI;
      const walking = gap > 0.15;
      if (walking !== peer.walking) {
        peer.walking = walking;
        peer.f.walk(walking);
      }
      peer.f.update(dt);
    }
    look.render(dt);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (e.hubView === view) e.hubView = null;
    audio.dispose();
    kiosks.forEach((k) => k.vendor?.dispose());
    crew.forEach((f) => f.dispose());
    for (const peer of peers.values()) peer.f.dispose();
    peers.clear();
    life.dispose();
    look.dispose();
    renderer.shadowMap.needsUpdate = true;
    sprites.forEach((s) => s.userData.dispose?.());
    puffs.dispose();
    posts.dispose();
    disposables.forEach((x) => x.dispose?.());
  }

  const view = {
    update,
    dispose,
    setPeers,
    refit:life.refit,
    visit(id) {
      const k=kiosks.find(it=>it.id===id);
      if(!k)return;
      const r=k.id==='dock'?7:9.6;
      Object.assign(me,{x:Math.sin(k.angle)*r,z:Math.cos(k.angle)*r,yaw:k.angle+Math.PI,pitch:k.id==='dock'?.17:.06});
    },
    setMove(mx, mz) {
      input.mx = Math.max(-1, Math.min(1, mx));
      input.mz = Math.max(-1, Math.min(1, mz));
    },
    look(dx, dy) {
      me.yaw -= dx;
      me.pitch = Math.max(-1.2, Math.min(1.2, me.pitch - dy));
    },
    pose() {
      const yaw = ((me.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return { x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100, yaw: Math.round(yaw * 100) / 100 };
    },
    near: () => nearId,
    /** Panel sounds: 'open', 'close' or 'confirm'. */
    ui: (kind) => audio.ui(kind),
  };
  e.hubView = view;
  return view;
}
