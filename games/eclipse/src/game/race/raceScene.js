import * as THREE from 'three';
import { pbrSurface, surface } from '../story/materials';
import { makeHorizon } from '@/game/story/environment';
import { skyMaterial } from '@/game/hub/hubScene';
import { createStageLook } from '@/game/stageLook';
import { exhaustFalloff, makeBike } from './raceBike';
import { studioEnv } from '../gunskin';
import { createRaceAudio } from './raceAudio';
import {
  HALF_WIDTH,
  LAPS,
  BOOST_SPEED,
  buildTrack,
  frameAt,
  makeRacer,
  pilotInput,
  rubberBand,
  standings,
  stepRacer,
} from '@/game/race/raceLogic';

/*
 * Skyline Sprint renderer. Draws the canyon loop, the bikes and a chase camera,
 * and runs the race clock. The pure rules live in raceLogic.js.
 */

const RIVALS = [
  { id: 'rill', name: 'Rill', color: 0x6fd7ff, skill: 1.0 },
  { id: 'tovan', name: 'Tovan', color: 0x9a7bff, skill: 1.02 },
  { id: 'kesh', name: 'Kesh', color: 0x7dffb0, skill: 0.98 },
];
const COUNTDOWN = 3.2;

// A repeating 16 m section with brushed aggregate, drainage slots, joints and
// alternating reflective curbs. The normal and roughness come from a road scan.
function roadTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  let seed = 204;
  const roll = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  function rect(color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  rect('#44464c',0,0,1024,1024);
  for (let i = 0; i < 4000; i++) {
    rect(i % 3 === 0 ? '#1312180d' : '#fff5dd08',roll()*1024,roll()*1024,roll()*5,roll()*290);
  }
  for (let x = 0; x < 1024; x += 128) {
    rect('#17191e',x,0,2,1024);
    rect('#66666a',x+2,0,1,1024);
  }
  for (const x of [0, 972]) {
    rect('#25232a',x,0,52,1024);
    for (let i=0;i<16;i++) {
      rect(i%2 ? '#b64925':'#ddd1b2',x+3,64*i,32,62);
      for (let j=0;j<4;j++) rect('#080e18',x+38,64*i+16*j,12,8);
    }
  }
  for (const x of [60,952]) rect('#ebac4d',x,0,9,1024);
  for (const x of [284,734]) rect('#e7dfd4',x,32,7,216);
  for (const y of [0,512]) {
    rect('#202029',0,y,1024,5);
    rect('#898683',0,y+5,1024,1);
    for (let x=12;x<984;x+=32) rect('#15171b',x,y,16,5);
  }
  for (let i=0;i<62000;i++) rect(roll()<.5?'#0a0c1545':'#e5decc35',roll()*1024,roll()*1024,1+roll()*2,roll()*4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function chevronTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,140,40,0.25)';
  g.fillRect(0, 0, 64, 128);
  g.strokeStyle = '#ffd27a';
  g.lineWidth = 9;
  for (let k = 0; k < 3; k += 1) {
    const y = 18 + k * 38;
    g.beginPath();
    g.moveTo(8, y + 22);
    g.lineTo(32, y);
    g.lineTo(56, y + 22);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function textSprite(text, color = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 34px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(10,6,20,0.85)';
  g.strokeText(text, 128, 32);
  g.fillStyle = color;
  g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(3.2, 0.8, 1);
  s.userData.dispose = () => {
    tex.dispose();
    mat.dispose();
  };
  return s;
}

/** A strip of quads that follows the track. edge(i) returns [a, b] points for sample i. */
function strip(track, edge, step = 2, vScale = 8) {
  const verts = [];
  const uvs = [];
  const idx = [];
  const n = Math.ceil(track.samples / step);
  for (let k = 0; k <= n; k += 1) {
    const i = (k * step) % track.samples;
    const [a, b] = edge(i);
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const v = (k === n ? track.length : track.dist[i]) / vScale;
    uvs.push(0, v, 1, v);
    if (k < n) {
      const o = k * 2;
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Eroded ledges on a shared instanced mesh. The radius stays inside the old
// collision envelope, including the cap and apron.
function sandstone(mobile) {
  const geo = new THREE.CylinderGeometry(1,1,1,mobile ? 16 : 24,mobile ? 19 : 31);
  const p = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i) + .5;
    const a = Math.atan2(z,x);
    const crack = Math.sin(a*7+.56*Math.sin(y*6))*.042 + Math.sin(3*a+y)*.08;
    const layer = Math.cos(32*y + Math.sin(a*2)*.65);
    const lip = Math.sin(66*y+.29*Math.sin(a*3));
    const radius = Math.min(1,.91-.31*y + crack + layer*.052 + lip*.024 - .13*Math.pow(y,14));
    p.setXYZ(i,x*radius, y-.5 + .037*y*Math.sin(4*a)*Math.hypot(x,z),z*radius);
    const tone = .61 + layer*.13 + lip*.054 + .12*Math.sin(y*9.6) + .12*y;
    colors.push(tone,tone*(.85+.15*layer),tone*(.78+.22*layer));
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

export function mountRace(engine, { color = 0xffb254, tuning, onEvent } = {}) {
  const e = engine;
  e.pause?.();
  const renderer = e.renderer;
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  scene.environmentIntensity = 0.58;
  scene.fog = new THREE.FogExp2(0xca9070, .0076);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 1500);
  const disposables = [];
  const keep = (x) => {
    disposables.push(x);
    return x;
  };
  const sprites = [];
  const track = buildTrack();

  // Sky and light
  const skyMat = keep(skyMaterial());
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(900, 32, 16)), skyMat);
  scene.add(sky);
  const ridgeline = new THREE.Group();
  ridgeline.scale.setScalar(3);
  ridgeline.position.y = -68;
  scene.add(ridgeline);
  const horizon = makeHorizon(ridgeline);
  horizon.set(4);
  const look = createStageLook(e, scene, camera, { sunDir: skyMat.uniforms.sunDir.value, follow: true });
  scene.add(new THREE.HemisphereLight(0xc8ceeb, 0x514944, 1.25));
  const sun = new THREE.DirectionalLight(0xffc28a, 1.8);
  sun.position.set(300, 360, -700);
  scene.add(sun);

  // Canyon floor
  const floor = new THREE.Mesh(
    keep(new THREE.CircleGeometry(900, 48)),
    keep(new THREE.MeshStandardMaterial({ color: 0x5a2e2a, roughness: 1 }))
  );
  keep(surface('ballast', 80, 80)).apply(floor.material, .65);
  // Feather the far edge into the painted horizon instead of a hard seam.
  floor.material.transparent = true;
  floor.material.depthWrite = false;
  floor.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= 1.0 - smoothstep(86.0, 215.0, length(vViewPosition));\n#include <opaque_fragment>');
  };
  floor.renderOrder = -4;
  floor.material.color.set(0xb7927d);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(120, -4, -60);
  scene.add(floor);

  // Road, rails and boost pads
  const roadTex = keep(roadTexture());
  const W = HALF_WIDTH + 0.8;
  const road = new THREE.Mesh(
    keep(
      strip(track, (i) => {
        const p = track.pos[i];
        const s = track.side[i];
        return [p.clone().addScaledVector(s, -W), p.clone().addScaledVector(s, W)];
      })
    ),
    keep(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide }))
  );
  keep(pbrSurface('concrete', 4, 3)).apply(road.material, { keepMap:true, normal:.63, rough:1.04, metal:.06 });
  scene.add(road);
  const railMaterials = [0x46deff, 0xff994a].map((color) => keep(
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, side: THREE.DoubleSide, toneMapped: false })
  ));
  [-1, 1].forEach((sign) => {
    const rail = new THREE.Mesh(
      keep(
        strip(track, (i) => {
          const p = track.pos[i].clone().addScaledVector(track.side[i], sign * (W + 0.15));
          return [p, p.clone().add(new THREE.Vector3(0, .115, 0))];
        })
      ),
      railMaterials[sign < 0 ? 0 : 1]
    );
    rail.position.y = .65;
    scene.add(rail);
    const wall = new THREE.Mesh(
      keep(strip(track, i => {
        const pt = track.pos[i].clone().addScaledVector(track.side[i], sign * (W + .15));
        return [pt.clone().add(new THREE.Vector3(0,-.46,0)),pt.add(new THREE.Vector3(0,.65,0))];
      }, 2, 4)),
      keep(new THREE.MeshStandardMaterial({ color:0x94a2a9, side:THREE.DoubleSide }))
    );
    keep(surface('steel')).apply(wall.material,.68);
    scene.add(wall);
  });
  const padTex = keep(chevronTexture());
  const padMat = keep(
    new THREE.MeshBasicMaterial({ map: padTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  const padGeo = keep(new THREE.PlaneGeometry(4.6, 9).rotateX(-Math.PI / 2));
  const pads = track.pads.map((p) => {
    const f = frameAt(track, p.s + 4, p.d);
    const m = new THREE.Mesh(padGeo, padMat);
    m.position.copy(f.pos).add(new THREE.Vector3(0, 0.06, 0));
    m.rotation.y = Math.atan2(-f.tan.x, -f.tan.z);
    scene.add(m);
    return m;
  });

  // Pylons holding the road up
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pylonGeo = keep(new THREE.BoxGeometry(1, 1, 1));
  const pylonMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a3046, roughness: 0.8, metalness: 0.3 }));
  const pylonSpots = [];
  for (let i = 0; i < track.samples; i += 28) {
    const p = track.pos[i];
    if (p.y > -2) pylonSpots.push(p);
  }
  const pylons = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonSpots.length);
  pylonSpots.forEach((p, k) => {
    const h = p.y + 4;
    m4.compose(new THREE.Vector3(p.x, p.y - h / 2 - 0.1, p.z), q, new THREE.Vector3(1.6, h, 1.6));
    pylons.setMatrixAt(k, m4);
  });
  scene.add(pylons);

  // Mesas and spires around the loop, kept clear of the road
  const mesaGeo = keep(sandstone(e.mobile));
  const mesaMat = keep(new THREE.MeshStandardMaterial({ color: 0xffbd94, roughness: .99, vertexColors:true }));
  keep(surface('ballast', 6, 5)).apply(mesaMat,.87);
  const spots = [];
  for (let k = 0; k < 160 && spots.length < 90; k += 1) {
    const i = (k * 53) % track.samples;
    const sign = k % 2 ? 1 : -1;
    const off = 20 + ((k * 29) % 70);
    const p = track.pos[i].clone().addScaledVector(track.side[i], sign * off);
    let clear = true;
    for (let j = 0; j < track.samples; j += 8) {
      const t = track.pos[j];
      if ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 < 23 * 23) {
        clear = false;
        break;
      }
    }
    if (clear) spots.push({ p, h: 14 + ((k * 17) % 60), r: 5 + ((k * 7) % 10) });
  }
  const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, spots.length);
  spots.forEach(({ p, h, r }, k) => {
    m4.compose(
      new THREE.Vector3(p.x, -4 + h / 2, p.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k * 1.3, 0)),
      new THREE.Vector3(r, h, r * 0.9)
    );
    mesas.setMatrixAt(k, m4);
  });
  scene.add(mesas);

  // Glowing arches over the road, the first one is the start line
  const archGeo = keep(new THREE.TorusGeometry(W + 1.6, 0.13, 8, 32, Math.PI));
  const archMat = keep(new THREE.MeshBasicMaterial({ color: 0xffc070 }));
  const startMat = keep(new THREE.MeshBasicMaterial({ color: 0x6fd7ff, toneMapped: false }));
  const gantrySteel = keep(new THREE.MeshStandardMaterial({
    color: 0x293442, metalness: 0.68, roughness: 0.43,
  }));
  const gantryShell = keep(new THREE.TorusGeometry(W + 1.85, 0.67, 8, 32, Math.PI));
  const gantryFoot = keep(new THREE.BoxGeometry(1.9, 3.4, 3.6));
  const gantryLight = keep(new THREE.BoxGeometry(0.14, 2.4, 0.22));
  [0, 0.2, 0.37, 0.61, 0.83].forEach((f, k) => {
    const fr = frameAt(track, f * track.length);
    const arch = new THREE.Mesh(archGeo, k === 0 ? startMat : archMat);
    arch.position.copy(fr.pos);
    arch.rotation.y = Math.atan2(-fr.tan.x, -fr.tan.z);
    const gate = new THREE.Group();
    gate.position.copy(arch.position);
    gate.rotation.copy(arch.rotation);
    arch.position.set(0, 0, 0);
    arch.rotation.set(0, 0, 0);
    const shell = new THREE.Mesh(gantryShell, gantrySteel);
    shell.position.z = -0.58;
    gate.add(shell, arch);
    const housing = new THREE.Mesh(gantryShell, gantrySteel);
    housing.position.set(0, 0, .03);
    housing.scale.set(1.055,1.055,.7);
    gate.add(housing);
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(gantryFoot, gantrySteel);
      foot.position.set(side * (W + 2), 0.3, -0.4);
      const light = new THREE.Mesh(gantryLight, arch.material);
      light.position.set(side * (W + 2), 0.6, 1.5);
      gate.add(foot, light);
    }
    scene.add(gate);
  });
  const banner = textSprite('SKYLINE SPRINT', '#ffd27a');
  banner.scale.set(12, 3, 1);
  banner.position.copy(frameAt(track, 0).pos).add(new THREE.Vector3(0, W + 3.6, 0));
  scene.add(banner);
  sprites.push(banner);

  // Racers
  const falloff = keep(exhaustFalloff());
  const racers = [
    makeRacer({ id: 'you', name: 'You', color, slot: 3, tuning }),
    ...RIVALS.map((r, i) => makeRacer({ ...r, slot: i, ai: true })),
  ];
  const bikes = racers.map((r) => {
    const b = makeBike(falloff, r.color, r.motor, r.cell, r.gyro);
    const shade = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.7,5.4).rotateX(-Math.PI/2)),
      keep(new THREE.MeshBasicMaterial({map:falloff, color:0x100f19, transparent:true, opacity:.82, depthWrite:false})));
    shade.renderOrder = 1;
    b.under.renderOrder = 2;
    b.shadow = shade;
    scene.add(shade);
    scene.add(b.group);
    if (r.ai) {
      const tag = textSprite(r.name, '#' + new THREE.Color(r.color).getHexString());
      tag.position.set(0, 1.85, 0);
      tag.scale.multiplyScalar(0.58);
      b.nameTag = tag;
      b.group.add(tag);
      sprites.push(tag);
    }
    return b;
  });
  const me = racers[0];

  const input = { steer: 0, boost: false };
  let clock = 0;
  let raceClock = 0;
  let phase = 'countdown';
  let lastCount = 4;
  let finishSent = false;
  let finishedAt = 0;
  let disposed = false;
  let place = 1;
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let camReady = false;

  const emit = (ev) => onEvent?.(ev);
  const audio = createRaceAudio(e.sfx);
  let prevPad = 0;
  let prevScrape = 0;
  let prevPlace = 0;

  function separate() {
    for (let a = 0; a < racers.length; a += 1) {
      for (let b = a + 1; b < racers.length; b += 1) {
        const A = racers[a];
        const B = racers[b];
        const ds = A.s - B.s;
        const dd = A.d - B.d;
        if (Math.abs(ds) < 2.4 && Math.abs(dd) < 1.5) {
          const push = (1.5 - Math.abs(dd)) * 0.5 * (dd >= 0 ? 1 : -1);
          A.d = Math.max(-HALF_WIDTH, Math.min(HALF_WIDTH, A.d + push));
          B.d = Math.max(-HALF_WIDTH, Math.min(HALF_WIDTH, B.d - push));
          const rear = ds < 0 ? A : B;
          rear.v *= 0.985;
          if (rear === me || A === me || B === me) me.scrape = Math.max(me.scrape, 0.15);
        }
      }
    }
  }

  function placeBikes() {
    racers.forEach((r, i) => {
      const f = frameAt(track, r.s, r.d);
      const b = bikes[i];
      const bob = Math.sin(clock * 6 + i * 1.7) * 0.07;
      b.group.position.copy(f.pos).add(new THREE.Vector3(0, 0.95 + bob, 0));
      b.group.rotation.y = Math.atan2(-f.tan.x, -f.tan.z) - r.heading;
      b.group.rotation.x = Math.asin(Math.max(-1, Math.min(1, f.tan.y)));
      b.tilt.rotation.z = -r.steer * 0.42;
      b.shadow.position.copy(f.pos);
      b.shadow.position.y += .055;
      b.shadow.quaternion.copy(b.group.quaternion);
      b.glowMat.opacity = r.boosting ? 0.85 : 0.42 + Math.sin(clock * 20 + i) * 0.05;
      b.under.scale.z = r.boosting ? 1.6 : 1;
      b.flames?.update(clock, r.boosting, Math.min(1, (r.v || 0) / 58));
    });
  }

  function updateCamera(dt, w, h) {
    const f = frameAt(track, me.s, me.d);
    const yaw = Math.atan2(-f.tan.x, -f.tan.z) - me.heading * 0.6;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const bikePos = bikes[0].group.position;
    const portrait = w < h;
    const back = portrait ? 7 : 5.05;
    const want = bikePos.clone().addScaledVector(fwd, -back).add(new THREE.Vector3(0, portrait ? 3.22 : 2.26, 0));
    const look = bikePos.clone().addScaledVector(fwd, 7).add(new THREE.Vector3(0, 0.9, 0));
    const k = camReady ? 1 - Math.exp(-dt * 7) : 1;
    camPos.lerp(want, k);
    camLook.lerp(look, k);
    camReady = true;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    for (const bike of bikes) {
      if (bike.nameTag) bike.nameTag.visible = camera.position.distanceToSquared(bike.group.position) > 20;
    }
    const speedFov = Math.min(18, me.v * 0.18) + (me.boosting ? 7 : 0);
    const base = portrait ? 76 : 61;
    camera.fov += (base + speedFov - camera.fov) * Math.min(1, dt * 4);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (me.scrape > 0) camera.position.x += (Math.random() - 0.5) * me.scrape * 0.5;
  }

  function update(dt) {
    if (disposed) return;
    clock += dt;
    skyMat.uniforms.time.value = clock;
    sky.position.copy(camera.position);
    const w = e.canvas.clientWidth || window.innerWidth;
    const h = e.canvas.clientHeight || window.innerHeight;

    if (phase === 'countdown') {
      const n = Math.min(3, Math.ceil(COUNTDOWN - clock));
      if (n !== lastCount) {
        lastCount = n;
        emit({ type: 'countdown', n: Math.max(0, n) });
        if (n > 0) audio.countdown(n);
      }
      if (clock >= COUNTDOWN) {
        phase = 'race';
        emit({ type: 'go' });
        audio.go();
      }
    } else {
      raceClock += dt;
      const lead = standings(racers)[0];
      racers.forEach((r) => {
        const playerDriven = r === me && !me.finished;
        const inp = playerDriven ? input : pilotInput(r, track, lead);
        const lapsBefore = r.lapTimes.length;
        stepRacer(r, inp, dt, track, {
          assist: playerDriven ? 0.55 : 0,
          clock: raceClock,
          speedScale: r.ai ? rubberBand(r, me) : 1,
        });
        if (r === me && r.lapTimes.length > lapsBefore && !r.finished) {
          emit({ type: 'lap', lap: r.lapTimes.length + 1, time: r.lapTimes[r.lapTimes.length - 1] });
          audio.lap(r.lapTimes.length + 1 === LAPS);
        }
      });
      separate();
      if (!me.finished) place = standings(racers).indexOf(me) + 1;
      if (me.finished && !finishedAt) {
        finishedAt = clock;
        place = racers.filter((r) => r.finished && r !== me && r.finishTime <= me.finishTime).length + 1;
        audio.finish(place);
      }
      if (finishedAt && !finishSent && clock - finishedAt > 2.2) {
        finishSent = true;
        emit({
          type: 'finish',
          place,
          time: me.finishTime,
          bestLap: Math.min(...me.lapTimes),
          board: standings(racers).map((r) => ({ name: r.name, me: r === me, time: r.finished ? r.finishTime : null })),
        });
      }
    }

    if (phase === 'race') {
      if (me.padTime > prevPad + 0.5) audio.pad();
      if (me.scrape >= 0.29 && prevScrape < 0.2) audio.scrape();
      else if (me.scrape > prevScrape + 0.05 && me.scrape < 0.2) audio.bump();
      if (prevPlace && place !== prevPlace && !me.finished) audio.pass(place < prevPlace);
      prevPlace = place;
    }
    prevPad = me.padTime;
    prevScrape = me.scrape;
    let near = null;
    racers.forEach((r) => {
      if (r === me) return;
      const g = r.s - me.s;
      if (!near || Math.abs(g) < Math.abs(near.gap)) near = { gap: g, closing: g > 0 ? me.v - r.v : r.v - me.v };
    });
    audio.frame({ speed: me.v, top: BOOST_SPEED, boosting: me.boosting, scraping: me.scrape > 0.05 && Math.abs(me.d) >= HALF_WIDTH - 0.01, near });
    placeBikes();
    pads.forEach((p, i) => {
      p.material.opacity = 0.75 + Math.sin(clock * 6 + i) * 0.25;
    });
    updateCamera(dt, w, h);
    ridgeline.position.copy(camera.position);
    ridgeline.position.y -= 68;
    look.render(dt);
  }

  function hud() {
    return {
      phase,
      count: phase === 'countdown' ? Math.max(1, Math.min(3, Math.ceil(COUNTDOWN - clock))) : 0,
      lap: Math.min(LAPS, me.lapTimes.length + 1),
      laps: LAPS,
      time: raceClock - (me.finished ? raceClock - me.finishTime : 0),
      lapTime: me.finished ? me.lapTimes[me.lapTimes.length - 1] : raceClock - me.lapStart,
      place,
      racers: racers.length,
      speed: Math.round(me.v * 3.6),
      boost: me.boost,
      boosting: me.boosting,
      scrape: me.scrape > 0,
      finished: me.finished,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (e.raceView === view) e.raceView = null;
    audio.dispose();
    bikes.forEach((b) => b.dispose());
    horizon.dispose();
    look.dispose();
    sprites.forEach((s) => s.userData.dispose?.());
    pylons.dispose();
    mesas.dispose();
    disposables.forEach((x) => x.dispose?.());
  }

  const view = {
    update,
    dispose,
    hud,
    setInput(next) {
      if (typeof next.steer === 'number') input.steer = Math.max(-1, Math.min(1, next.steer));
      if (typeof next.boost === 'boolean') input.boost = next.boost;
    },
    racers: () => racers,
  };
  e.raceView = view;
  return view;
}
