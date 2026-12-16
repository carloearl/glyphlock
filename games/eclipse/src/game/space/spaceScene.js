import * as THREE from 'three';
import { nebulaTexture } from '@/game/skyscape';
import { createStageLook } from '@/game/stageLook';
import { createSpaceAudio } from './spaceAudio';
import { buildBelt, buildDust, buildGate, buildHalcyon, buildStation, buildVesper, buildWrecks, deepSkyMaterial, glowSprite, raiderKit } from './spaceArt';
import { ZONES, cargoUsed, credit, load, raiderCount, shipStats, wreck, zoneById } from './spaceLogic';

/*
 * The Corona Reach: fly the Halcyon through the star system around the eclipse.
 * Only the zone you are in is built (like a local grid); the others show as warp markers.
 * The rules (contracts, cargo, pay) are in spaceLogic.js; this file is flight, combat,
 * mining, salvage, docking, warp and the camera.
 */

const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, -1);
const BOLT_CAP = 90;
const SKY_R = 30000;

function arrival(zone) {
  if (zone.kind === 'station') return { pos: new THREE.Vector3(60, -30, 620), look: new THREE.Vector3(0, -40, 0) };
  if (zone.kind === 'planet') return { pos: new THREE.Vector3(400, 80, 380), look: new THREE.Vector3(120, 20, -260) };
  if (zone.kind === 'gate') return { pos: new THREE.Vector3(0, 40, 900), look: new THREE.Vector3(0, 0, 0) };
  return { pos: new THREE.Vector3(0, 30, 760), look: new THREE.Vector3(0, 0, 0) };
}

export function mountSpace(engine, { accent = 0xffb254, reach: startReach, onEvent } = {}) {
  const e = engine;
  e.pause?.();
  const renderer = e.renderer;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 1, SKY_R * 2.2);
  const emit = (ev) => onEvent?.(ev);
  const audio = createSpaceAudio(e.sfx);
  const mobile = !!e.mobile;
  let disposed = false;
  let clock = 0;

  // Sky, sun and the shared post look.
  const sunDir = new THREE.Vector3(0.35, 0.42, -0.84).normalize();
  const skyMat = deepSkyMaterial(sunDir, nebulaTexture());
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  const look = createStageLook(e, scene, camera, { sunDir, follow: true, scale: 28 });
  scene.add(new THREE.HemisphereLight(0x8e96c8, 0x1c1418, 0.55));
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.6);
  sun.position.copy(sunDir).multiplyScalar(1000);
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x6f9dff, 1.05);
  fill.position.copy(sunDir).multiplyScalar(-1000);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x49cfff, 1.35);
  rim.position.set(-800, 260, -500);
  scene.add(rim);

  // The player ship.
  const halcyon = buildHalcyon(accent, startReach.tuning);
  scene.add(halcyon.object);
  const dust = buildDust(mobile ? 380 : 700, 260);
  scene.add(dust.object);

  // Bolts (instanced), explosions and sparks (pooled sprites), debris (instanced).
  const boltGeo = new THREE.BoxGeometry(0.22, 0.22, 7);
  const pBoltMat = new THREE.MeshBasicMaterial({ color: 0xbfeaff, toneMapped: false });
  const eBoltMat = new THREE.MeshBasicMaterial({ color: 0xff3848, toneMapped: false });
  pBoltMat.userData.bloom = true;
  eBoltMat.userData.bloom = true;
  const pBoltMesh = new THREE.InstancedMesh(boltGeo, pBoltMat, BOLT_CAP);
  const eBoltMesh = new THREE.InstancedMesh(boltGeo, eBoltMat, BOLT_CAP);
  pBoltMesh.frustumCulled = false;
  eBoltMesh.frustumCulled = false;
  scene.add(pBoltMesh, eBoltMesh);
  const pBolts = [];
  const eBolts = [];
  const fxPool = Array.from({ length: 28 }, () => {
    const s = glowSprite(0xffffff, 1, 0);
    s.visible = false;
    scene.add(s);
    return { s, t: 0, life: 0, from: 1, to: 1, op: 1, color: new THREE.Color() };
  });
  const debrisGeo = new THREE.TetrahedronGeometry(1, 0);
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, emissive: 0xff5a1a, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.5 });
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, 80);
  debrisMesh.frustumCulled = false;
  scene.add(debrisMesh);
  const debris = [];
  const dummy = new THREE.Object3D();

  // Beams for mining and salvage.
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffa33a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  beamMat.userData.bloom = true;
  const beamGeo = new THREE.CylinderGeometry(0.35, 0.35, 1, 8, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, -0.5);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.visible = false;
  scene.add(beam);
  const beamTip = glowSprite(0xffb254, 10, 0.9);
  beamTip.visible = false;
  scene.add(beamTip);

  // Warp streaks.
  const streakCount = mobile ? 140 : 240;
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(streakCount * 6), 3));
  const streakMat = new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streakSeed = Array.from({ length: streakCount }, () => ({ a: Math.random() * Math.PI * 2, r: 8 + Math.random() * 60, z: Math.random() * 600 }));

  const kit = raiderKit();

  // Ship state.
  let reach = startReach;
  let stats = shipStats(reach.standing, reach.tuning);
  const ship = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(),
    hull: stats.hull,
    shield: stats.shield,
    sinceHit: 9,
    fuel: 1,
    boosting: false,
    thrust: 1,
    bank: 0,
    gunSide: 1,
    fireT: 0,
  };
  const input = { x: 0, y: 0, fire: false, boost: false, action: false };
  let mode = 'docked';
  let zone = zoneById('deck');
  let content = null;
  let raiders = [];
  let waveTimer = 0;
  let warp = null;
  let autodock = null;
  let deadT = 0;
  let shake = 0;
  let actionTarget = null;
  let actionLabel = null;
  let mineProgress = 0;
  let lastAction = false;
  let flash = 0;
  let edgeWarned = -99;
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const camUp = new THREE.Vector3(0, 1, 0);
  let camReady = false;

  function setReach(next, quiet = false) {
    reach = next;
    halcyon.setTuning(reach.tuning);
    stats = shipStats(reach.standing, reach.tuning);
    if (mode === 'docked') {
      ship.hull = stats.hull;
      ship.shield = stats.shield;
    }
    if (!quiet) emit({ type: 'reach', reach });
  }
  const say = (text, tone = 'info') => emit({ type: 'msg', text, tone });

  /* ---------------- Zones ---------------- */

  function clearZone() {
    if (!content) return;
    scene.remove(content.root);
    content.parts.forEach((p) => p.dispose());
    content = null;
    raiders.forEach((r) => {
      scene.remove(r.g);
    });
    raiders = [];
    pBolts.length = 0;
    eBolts.length = 0;
  }

  function buildZone(z) {
    clearZone();
    zone = z;
    const root = new THREE.Group();
    const parts = [];
    const c = { root, parts, colliders: [], kind: z.kind };
    if (z.kind === 'station') {
      const st = buildStation();
      root.add(st.object);
      parts.push(st);
      c.station = st;
      c.bay = st.bayLocal.clone();
      c.colliders.push({ kind: 'cyl', at: new THREE.Vector3(), r: 32, h: 240 }, { kind: 'torusY', at: new THREE.Vector3(), R: 170, r: 18 });
    } else if (z.kind === 'asteroids') {
      const belt = buildBelt(mobile ? 60 : 84, 4);
      root.add(belt.object);
      parts.push(belt);
      c.belt = belt;
    } else if (z.kind === 'wrecks') {
      const w = buildWrecks(8);
      root.add(w.object);
      parts.push(w);
      c.wrecks = w;
      w.hulks.forEach((k) => c.colliders.push({ kind: 'sphere', obj: k.h, r: k.r * 0.55 }));
    } else if (z.kind === 'gate') {
      const gt = buildGate();
      gt.object.position.set(0, 0, -200);
      root.add(gt.object);
      parts.push(gt);
      c.gate = gt;
      c.colliders.push({ kind: 'torusZ', at: gt.object.position.clone(), R: 300, r: 34 });
      // A few rocks round the gate for cover.
      const belt = buildBelt(mobile ? 22 : 30, 19);
      root.add(belt.object);
      parts.push(belt);
      c.belt = belt;
      belt.rocks.forEach((k) => {
        k.ore = 0;
        k.rich = false;
      });
    } else if (z.kind === 'planet') {
      const v = buildVesper(sunDir);
      root.add(v.object);
      root.add(v.beacon);
      parts.push(v);
      c.vesper = v;
      c.colliders.push({ kind: 'sphere', obj: v.object, r: 1120 });
    }
    scene.add(root);
    content = c;
    waveTimer = z.threat ? 5 : 0;
  }

  function spawnRaider(near) {
    const g = kit.build();
    const dir = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.5, Math.random() - 0.5).normalize();
    const pos = near.clone().addScaledVector(dir, 650 + Math.random() * 350);
    g.position.copy(pos);
    g.lookAt(near);
    scene.add(g);
    raiders.push({
      g,
      pos,
      quat: g.quaternion.clone(),
      hp: 40 + (zone.threat || 1) * 14,
      fireT: 2 + Math.random() * 2,
      orbit: Math.random() * Math.PI * 2,
      orbitR: 60 + Math.random() * 80,
      speed: 62 + Math.random() * 16 + (zone.threat || 1) * 4,
      flash: 0,
    });
  }

  /* ---------------- Effects ---------------- */

  function fx(pos, { color = 0xffffff, from = 2, to = 20, life = 0.5, op = 1 } = {}) {
    const p = fxPool.find((f) => !f.s.visible) || fxPool[0];
    p.s.visible = true;
    p.s.position.copy(pos);
    p.s.material.color.setHex(color);
    p.t = 0;
    p.life = life;
    p.from = from;
    p.to = to;
    p.op = op;
  }

  function explode(pos, big = false) {
    const k = big ? 2.2 : 1;
    fx(pos, { color: 0xffffff, from: 4 * k, to: 40 * k, life: 0.25, op: 1 });
    fx(pos, { color: 0xff8a2a, from: 8 * k, to: 60 * k, life: 0.9, op: 0.9 });
    fx(pos, { color: 0xff3a1a, from: 12 * k, to: 80 * k, life: 1.4, op: 0.5 });
    fx(pos, { color: 0x6fb8ff, from: 2 * k, to: 30 * k, life: 0.4, op: 0.6 });
    const fragments = big ? 30 : 12;
    for (let i = 0; i < fragments; i += 1) {
      if (debris.length >= 80) debris.shift();
      debris.push({
        pos: pos.clone(),
        vel: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(20 + Math.random() * 75 * k),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0),
        spin: (Math.random() - 0.5) * 8,
        size: 0.4 + Math.random() * 1.4 * k,
        t: 0,
        life: 1.6 + Math.random(),
      });
    }
    audio.boom(big);
    const d = pos.distanceTo(ship.pos);
    shake = Math.max(shake, Math.max(0, 1.2 - d / 250) * k);
  }

  /* ---------------- Combat ---------------- */

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  function forward(q = ship.quat, out = new THREE.Vector3()) {
    return out.copy(FWD).applyQuaternion(q);
  }

  function aimTarget() {
    const f = forward();
    let best = null;
    let bestDot = Math.cos(0.17);
    raiders.forEach((r) => {
      tmp.copy(r.pos).sub(ship.pos);
      const d = tmp.length();
      if (d > 950) return;
      const dot = tmp.normalize().dot(f);
      if (dot > bestDot) {
        bestDot = dot;
        best = r;
      }
    });
    return best;
  }

  function firePlayer() {
    const f = forward();
    const right = tmp2.set(1, 0, 0).applyQuaternion(ship.quat);
    const muzzle = ship.pos.clone().addScaledVector(right, ship.gunSide * 0.72).addScaledVector(f, 3).add(new THREE.Vector3(0, -0.38, 0).applyQuaternion(ship.quat));
    ship.gunSide *= -1;
    const speed = 700;
    let dir = f.clone();
    const t = aimTarget();
    if (t) {
      const dist = t.pos.distanceTo(muzzle);
      const lead = t.pos.clone().addScaledVector(forward(t.quat), t.speed * (dist / speed));
      dir = lead.sub(muzzle).normalize();
    }
    if (pBolts.length >= BOLT_CAP) pBolts.shift();
    pBolts.push({ pos: muzzle, vel: dir.multiplyScalar(speed).add(ship.vel), t: 0 });
    fx(muzzle, { color: 0xe6f8ff, from: 3.4, to: 0.45, life: 0.095, op: 1 });
    audio.laser();
  }

  function fireRaider(r) {
    const f = forward(r.quat);
    const muzzle = r.pos.clone().addScaledVector(f, 3);
    const dist = ship.pos.distanceTo(muzzle);
    const speed = 330;
    const lead = ship.pos.clone().addScaledVector(ship.vel, (dist / speed) * 0.7);
    const dir = lead.sub(muzzle).normalize();
    dir.x += (Math.random() - 0.5) * 0.04;
    dir.y += (Math.random() - 0.5) * 0.04;
    dir.normalize();
    if (eBolts.length >= BOLT_CAP) eBolts.shift();
    eBolts.push({ pos: muzzle, vel: dir.multiplyScalar(speed), t: 0 });
    audio.enemyLaser(dist);
  }

  function damagePlayer(n) {
    if (mode !== 'flight') return;
    ship.sinceHit = 0;
    if (ship.shield > 0) {
      ship.shield = Math.max(0, ship.shield - n);
      audio.shieldHit();
      flash = Math.max(flash, 0.25);
    } else {
      ship.hull = Math.max(0, ship.hull - n);
      audio.hullHit();
      shake = Math.max(shake, 0.6);
      flash = Math.max(flash, 0.5);
      if (ship.hull < stats.hull * 0.3) audio.alarm();
    }
    if (ship.hull <= 0) die();
  }

  function die() {
    mode = 'dead';
    deadT = 0;
    explode(ship.pos, true);
    halcyon.object.visible = false;
    audio.mining(false);
    const lost = cargoUsed(reach) - (reach.crate ? 1 : 0);
    setReach(wreck(reach));
    emit({ type: 'destroyed', lost });
  }

  function killRaider(r) {
    explode(r.pos, false);
    scene.remove(r.g);
    raiders = raiders.filter((x) => x !== r);
    const res = credit(reach, { unit: 'kill', zone: zone.id });
    setReach(res.reach);
    res.met.forEach((c) => say(`Contract done: ${c.title}. Dock to collect.`, 'good'));
    if (res.met.length) audio.contract();
    emit({ type: 'kill' });
    if (!raiders.length && zone.threat) {
      waveTimer = 28;
      say('Area clear. More raiders will come.', 'info');
    }
  }

  /* ---------------- Docking and warp ---------------- */

  function placeDocked() {
    mode = 'docked';
    halcyon.object.visible = true;
    ship.vel.set(0, 0, 0);
    ship.hull = stats.hull;
    ship.shield = stats.shield;
    ship.fuel = 1;
    if (content?.bay) {
      ship.pos.copy(content.bay).add(new THREE.Vector3(0, 0, 18));
      ship.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(ship.pos, ship.pos.clone().add(new THREE.Vector3(0, 0, 1)), UP));
    }
  }

  function undock() {
    if (mode !== 'docked') return;
    if (zone.id !== 'deck') buildZone(zoneById('deck'));
    mode = 'flight';
    ship.pos.copy(content.bay).add(new THREE.Vector3(0, 0, 40));
    ship.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(ship.pos, ship.pos.clone().add(new THREE.Vector3(0, 0, 1)), UP));
    ship.vel.set(0, 0, 30);
    halcyon.object.visible = true;
    camReady = false;
    audio.warpIn();
    emit({ type: 'undock' });
  }

  function warpTo(id) {
    const target = zoneById(id);
    if (target.id === zone.id && mode !== 'docked') return;
    if (mode === 'dead' || mode === 'warp') return;
    if (mode === 'docked') undock();
    const dir = new THREE.Vector3(...target.pos).sub(new THREE.Vector3(...zone.pos)).normalize();
    if (target.id === zone.id) dir.set(0, 0, -1);
    warp = { target, phase: 'align', t: 0, dir, from: ship.quat.clone(), to: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, UP)) };
    mode = 'warp';
    audio.mining(false);
    audio.warpSpool();
    say(`Warping to ${target.name}`, 'info');
    emit({ type: 'warp', zone: target.id });
  }

  /* ---------------- Context action ---------------- */

  function findAction() {
    actionTarget = null;
    actionLabel = null;
    if (mode !== 'flight' || !content) return;
    const f = forward();
    if (content.kind === 'station' && content.bay) {
      if (ship.pos.distanceTo(content.bay) < 420) {
        actionLabel = 'Dock';
        actionTarget = { kind: 'dock' };
      }
      return;
    }
    if (content.vesper && reach.crate && reach.active.some((c) => c.kind === 'courier' && c.have < c.need)) {
      if (ship.pos.distanceTo(content.vesper.beacon.position) < 160) {
        actionLabel = 'Deliver crate';
        actionTarget = { kind: 'courier' };
        return;
      }
    }
    if (content.wrecks) {
      let best = null;
      let bestD = 110;
      content.wrecks.cores.forEach((c) => {
        if (!c.alive) return;
        const d = c.pos.distanceTo(ship.pos);
        if (d < bestD && tmp.copy(c.pos).sub(ship.pos).normalize().dot(f) > 0.5) {
          bestD = d;
          best = c;
        }
      });
      if (best) {
        actionLabel = 'Salvage core';
        actionTarget = { kind: 'core', core: best };
        return;
      }
    }
    if (content.belt) {
      let best = null;
      let bestScore = -1;
      content.belt.rocks.forEach((k) => {
        if (!k.alive || k.ore <= 0) return;
        const d = k.pos.distanceTo(ship.pos) - k.size;
        if (d > 170) return;
        const dot = tmp.copy(k.pos).sub(ship.pos).normalize().dot(f);
        if (dot < 0.82) return;
        const score = dot - d / 400;
        if (score > bestScore) {
          bestScore = score;
          best = k;
        }
      });
      if (best) {
        actionLabel = 'Mine ore';
        actionTarget = { kind: 'rock', rock: best };
      }
    }
  }

  function runAction(dt) {
    const pressed = input.action && !lastAction;
    lastAction = input.action;
    let beamTo = null;
    let beamColor = 0xffa33a;
    if (actionTarget && input.action) {
      if (actionTarget.kind === 'dock' && pressed) {
        mode = 'autodock';
        autodock = { t: 0, from: ship.pos.clone(), fromQ: ship.quat.clone() };
        audio.click();
        say('Docking clamps engaged', 'info');
      } else if (actionTarget.kind === 'courier' && pressed) {
        const res = credit(reach, { unit: 'drop', zone: zone.id });
        setReach({ ...res.reach, crate: false });
        res.met.forEach((c) => say(`Contract done: ${c.title}. Dock to collect.`, 'good'));
        audio.contract();
      } else if (actionTarget.kind === 'rock') {
        const k = actionTarget.rock;
        beamTo = k.pos.clone().addScaledVector(tmp.copy(ship.pos).sub(k.pos).normalize(), k.size * 0.9);
        mineProgress += dt * 1.7;
        if (mineProgress >= 1) {
          mineProgress = 0;
          const res = load(reach, 'ore', 1, stats.cargo);
          if (!res.fit) {
            say('Cargo hold full. Dock at the Meridian Deck to sell.', 'warn');
          } else {
            k.ore -= 1;
            setReach(res.reach);
            audio.pickup('ore');
            fx(beamTo, { color: 0xffc070, from: 6, to: 1, life: 0.35 });
            if (k.ore <= 0) {
              say('Rock tapped out', 'info');
              fx(k.pos, { color: 0xffa040, from: k.size, to: k.size * 2.5, life: 0.6, op: 0.4 });
            }
          }
        }
      } else if (actionTarget.kind === 'core') {
        const c = actionTarget.core;
        beamTo = c.pos;
        beamColor = 0x5ff4ff;
        c.progress += dt / 1.3;
        if (c.progress >= 1) {
          const res = load(reach, 'core', 1, stats.cargo);
          if (!res.fit) {
            c.progress = 0.9;
            say('Cargo hold full. Dock at the Meridian Deck to sell.', 'warn');
          } else {
            c.alive = false;
            c.m.visible = false;
            setReach(res.reach);
            audio.pickup('core');
            fx(c.pos, { color: 0x5ff4ff, from: 10, to: 40, life: 0.5 });
          }
        }
      }
    }
    if (beamTo) {
      const nose = ship.pos.clone().addScaledVector(forward(), 4.5);
      const len = nose.distanceTo(beamTo);
      beam.visible = true;
      beam.position.copy(nose);
      beam.lookAt(beamTo);
      beam.rotateY(Math.PI);
      beam.scale.set(1 + Math.sin(clock * 40) * 0.25, 1 + Math.sin(clock * 37) * 0.25, len);
      beamMat.color.setHex(beamColor);
      beamTip.visible = true;
      beamTip.position.copy(beamTo);
      beamTip.material.color.setHex(beamColor);
      beamTip.scale.setScalar(8 + Math.sin(clock * 30) * 2);
      audio.mining(true);
    } else {
      beam.visible = false;
      beamTip.visible = false;
      audio.mining(false);
      if (!input.action) mineProgress = 0;
    }
    return !!beamTo;
  }

  /* ---------------- Collisions ---------------- */

  function collide() {
    if (!content) return;
    const R = 3.2;
    const push = (normal, depth) => {
      ship.pos.addScaledVector(normal, depth);
      const vn = ship.vel.dot(normal);
      if (vn < 0) {
        ship.vel.addScaledVector(normal, -vn * 1.5);
        if (-vn > 25) damagePlayer(Math.min(40, (-vn - 20) * 0.6));
        shake = Math.max(shake, Math.min(1, -vn / 60));
      }
    };
    const n = new THREE.Vector3();
    content.colliders.forEach((c) => {
      if (c.kind === 'sphere') {
        const at = c.obj.position;
        n.copy(ship.pos).sub(at);
        const d = n.length();
        if (d < c.r + R) push(n.normalize(), c.r + R - d);
      } else if (c.kind === 'cyl') {
        n.set(ship.pos.x - c.at.x, 0, ship.pos.z - c.at.z);
        const d = n.length();
        if (d < c.r + R && Math.abs(ship.pos.y - c.at.y) < c.h / 2) push(n.normalize(), c.r + R - d);
      } else if (c.kind === 'torusY' || c.kind === 'torusZ') {
        const p = ship.pos.clone().sub(c.at);
        const planar = c.kind === 'torusY' ? new THREE.Vector3(p.x, 0, p.z) : new THREE.Vector3(p.x, p.y, 0);
        const len = planar.length() || 1;
        const onRing = planar.multiplyScalar(c.R / len);
        n.copy(p).sub(onRing);
        const d = n.length();
        if (d < c.r + R) push(n.normalize(), c.r + R - d);
      }
    });
    if (content.belt) {
      content.belt.rocks.forEach((k) => {
        if (!k.alive) return;
        n.copy(ship.pos).sub(k.pos);
        const d = n.length();
        const rr = k.size * 0.95 + R;
        if (d < rr) push(n.normalize(), rr - d);
      });
    }
  }

  /* ---------------- Main update ---------------- */

  function steer(dt) {
    const yawRate = -input.x * 1.55;
    const pitchRate = input.y * 1.25;
    const qy = new THREE.Quaternion().setFromAxisAngle(UP.clone().applyQuaternion(ship.quat), yawRate * dt);
    const qp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quat), pitchRate * dt);
    ship.quat.premultiply(qy).premultiply(qp).normalize();
    // Ease the wings back level with the system's plane.
    const f = forward();
    if (Math.abs(f.y) < 0.92) {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quat);
      const roll = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1));
      const qr = new THREE.Quaternion().setFromAxisAngle(f, roll * Math.min(1, dt * 2.2));
      ship.quat.premultiply(qr).normalize();
    }
    ship.bank += (-input.x * 0.55 - ship.bank) * Math.min(1, dt * 5);
  }

  function flight(dt) {
    steer(dt);
    const busy = input.action && actionTarget && actionTarget.kind !== 'dock';
    ship.thrust += ((busy ? 0.18 : 1) - ship.thrust) * Math.min(1, dt * 2.5);
    ship.boosting = input.boost && ship.fuel > 0.02 && !busy;
    if (ship.boosting) ship.fuel = Math.max(0, ship.fuel - dt * stats.fuelBurn);
    else ship.fuel = Math.min(1, ship.fuel + dt * 0.16);
    const speed = ship.boosting ? stats.boost : stats.speed * ship.thrust;
    const want = forward().multiplyScalar(speed);
    ship.vel.lerp(want, Math.min(1, dt * (ship.boosting ? 2.2 : 1.6)));
    ship.pos.addScaledVector(ship.vel, dt);
    ship.sinceHit += dt;
    if (ship.sinceHit > 3.2) ship.shield = Math.min(stats.shield, ship.shield + dt * stats.shield * 0.18);
    if (input.fire) {
      ship.fireT -= dt;
      if (ship.fireT <= 0) {
        ship.fireT = 0.11;
        firePlayer();
      }
    } else ship.fireT = Math.min(ship.fireT, 0);
    collide();
    findAction();
    runAction(dt);
    // Leaving the zone: a soft wall pushes you back.
    const out = ship.pos.length() - (zone.kind === 'planet' ? 2400 : 1500);
    if (out > 0) {
      ship.vel.addScaledVector(ship.pos.clone().normalize(), -out * dt * 2);
      if (clock - edgeWarned > 6) {
        edgeWarned = clock;
        say('Edge of the grid. Warp to travel further.', 'warn');
      }
    }
  }

  function updateRaiders(dt) {
    raiders.forEach((r) => {
      r.orbit += dt * 0.6;
      const toP = tmp.copy(ship.pos).sub(r.pos);
      const dist = toP.length();
      const target = ship.pos.clone().add(new THREE.Vector3(Math.cos(r.orbit) * r.orbitR, Math.sin(r.orbit * 0.7) * r.orbitR * 0.4, Math.sin(r.orbit) * r.orbitR));
      const m = new THREE.Matrix4().lookAt(r.pos, target, UP);
      const want = new THREE.Quaternion().setFromRotationMatrix(m);
      r.quat.slerp(want, Math.min(1, dt * 1.6));
      const sp = dist > 600 ? r.speed * 1.5 : r.speed;
      r.pos.addScaledVector(forward(r.quat), sp * dt);
      if (dist < 24) r.pos.addScaledVector(toP.normalize(), -(24 - dist));
      r.g.position.copy(r.pos);
      r.g.quaternion.copy(r.quat);
      r.fireT -= dt;
      if (mode === 'flight' && r.fireT <= 0 && dist < 560) {
        const facing = forward(r.quat).dot(tmp.copy(ship.pos).sub(r.pos).normalize());
        if (facing > 0.85) {
          fireRaider(r);
          r.fireT = 0.55 + Math.random() * 0.9;
          if (Math.random() < 0.35) r.fireT = 0.14;
        }
      }
      r.flash = Math.max(0, r.flash - dt * 6);
      r.g.scale.setScalar(1 + r.flash * 0.12);
    });
    if (zone.threat && mode === 'flight' && !raiders.length) {
      waveTimer -= dt;
      if (waveTimer <= 0) {
        const n = raiderCount(zone, stats.rank);
        for (let i = 0; i < n; i += 1) spawnRaider(ship.pos);
        say(`${n} Umbra raiders inbound`, 'warn');
        audio.alarm();
        waveTimer = 999;
      }
    }
  }

  function updateBolts(dt) {
    const step = (list, mesh, hitTest) => {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const b = list[i];
        const prev = b.pos.clone();
        b.pos.addScaledVector(b.vel, dt);
        b.t += dt;
        if (b.t > 1.5 || hitTest(b, prev)) list.splice(i, 1);
      }
      list.forEach((b, i) => {
        dummy.position.copy(b.pos);
        dummy.lookAt(tmp.copy(b.pos).add(b.vel));
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    };
    const seg = new THREE.Line3();
    const closest = new THREE.Vector3();
    step(pBolts, pBoltMesh, (b, prev) => {
      seg.set(prev, b.pos);
      for (const r of raiders) {
        seg.closestPointToPoint(r.pos, true, closest);
        if (closest.distanceTo(r.pos) < 5.5) {
          r.hp -= stats.gunDmg;
          r.flash = 1;
          fx(closest, { color: 0xbfeaff, from: 5, to: 1, life: 0.15 });
          if (r.hp <= 0) killRaider(r);
          return true;
        }
      }
      if (content?.belt) {
        for (const k of content.belt.rocks) {
          if (k.alive && b.pos.distanceTo(k.pos) < k.size) {
            fx(b.pos, { color: 0xffd0a0, from: 3, to: 0.5, life: 0.15 });
            return true;
          }
        }
      }
      return false;
    });
    step(eBolts, eBoltMesh, (b, prev) => {
      if (mode !== 'flight') return false;
      seg.set(prev, b.pos);
      seg.closestPointToPoint(ship.pos, true, closest);
      if (closest.distanceTo(ship.pos) < 3.8) {
        damagePlayer(5 + (zone.threat || 1) * 1.6);
        fx(closest, { color: ship.shield > 0 ? 0x7fd0ff : 0xff7a3a, from: 6, to: 1, life: 0.2 });
        return true;
      }
      return false;
    });
  }

  function updateFx(dt) {
    fxPool.forEach((p) => {
      if (!p.s.visible) return;
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) {
        p.s.visible = false;
        return;
      }
      p.s.scale.setScalar(p.from + (p.to - p.from) * (1 - (1 - k) ** 2));
      p.s.material.opacity = p.op * (1 - k);
    });
    for (let i = debris.length - 1; i >= 0; i -= 1) {
      const d = debris[i];
      d.t += dt;
      if (d.t > d.life) debris.splice(i, 1);
    }
    debris.forEach((d, i) => {
      d.pos.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(1 - dt * 0.3);
      d.rot.x += d.spin * dt;
      d.rot.y += d.spin * 0.7 * dt;
      dummy.position.copy(d.pos);
      dummy.rotation.copy(d.rot);
      dummy.scale.setScalar(d.size * (1 - d.t / d.life));
      dummy.updateMatrix();
      debrisMesh.setMatrixAt(i, dummy.matrix);
    });
    debrisMesh.count = debris.length;
    debrisMesh.instanceMatrix.needsUpdate = true;
    debrisMat.emissiveIntensity = 0.6 + Math.sin(clock * 9) * 0.3;
  }

  function updateWarp(dt) {
    warp.t += dt;
    if (warp.phase === 'align') {
      const k = Math.min(1, warp.t / 1.3);
      ship.quat.slerpQuaternions(warp.from, warp.to, k * k * (3 - 2 * k));
      ship.vel.lerp(forward().multiplyScalar(stats.speed * 0.6), dt * 2);
      ship.pos.addScaledVector(ship.vel, dt);
      if (warp.t >= 1.3) {
        warp.phase = 'transit';
        warp.t = 0;
        audio.warpOut();
        flash = 0.6;
      }
    } else if (warp.phase === 'transit') {
      ship.pos.addScaledVector(forward(), 900 * dt);
      if (warp.t > 0.4 && zone.id !== warp.target.id) {
        buildZone(warp.target);
        const a = arrival(warp.target);
        ship.pos.copy(a.pos).addScaledVector(forward(), -1500);
        warp.arrive = a;
      }
      if (warp.t >= 1.9) {
        const a = warp.arrive || arrival(warp.target);
        ship.pos.copy(a.pos);
        ship.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(a.pos, a.look, UP));
        ship.vel.copy(forward()).multiplyScalar(stats.speed);
        mode = 'flight';
        warp = null;
        camReady = false;
        flash = 0.5;
        audio.warpIn();
        emit({ type: 'arrive', zone: zone.id });
        say(zone.name, 'zone');
      }
    }
  }

  function updateAutodock(dt) {
    autodock.t += dt;
    const k = Math.min(1, autodock.t / 2.6);
    const s = k * k * (3 - 2 * k);
    const goal = content.bay.clone().add(new THREE.Vector3(0, 0, 18));
    const mid = content.bay.clone().add(new THREE.Vector3(0, 0, 140));
    const a = autodock.from.clone().lerp(mid, s);
    const b = mid.clone().lerp(goal, s);
    ship.pos.copy(a.lerp(b, s));
    const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ship.pos, content.bay, UP));
    ship.quat.slerpQuaternions(autodock.fromQ, face, Math.min(1, s * 1.5));
    if (k >= 1) {
      placeDocked();
      audio.dock();
      emit({ type: 'dock' });
    }
  }

  function placeShipMesh() {
    halcyon.object.position.copy(ship.pos);
    halcyon.object.quaternion.copy(ship.quat);
    halcyon.object.rotateZ(ship.bank);
    const burn = mode === 'warp' && warp?.phase === 'transit' ? 3 : ship.boosting ? 2.2 : 0.7 + ship.thrust * 0.6;
    halcyon.flames.forEach((f) => {
      f.s.scale.set(1.4 * burn, 1.4 * burn, 1);
      f.core.scale.setScalar(0.6 + burn * 0.3);
      f.s.material.opacity = 0.75 + Math.sin(clock * 50) * 0.15;
    });
    halcyon.lights.forEach((l, i) => {
      l.material.opacity = Math.sin(clock * 3 + i * Math.PI) > 0.6 ? 1 : 0.15;
    });
  }

  function updateCamera(dt, w, h) {
    const portrait = w < h;
    const f = forward();
    const up = UP.clone().applyQuaternion(ship.quat);
    let want;
    let lookAt;
    if (mode === 'docked' && content) {
      const a = clock * 0.06;
      want = new THREE.Vector3(Math.cos(a) * 520, 60 + Math.sin(clock * 0.1) * 40, Math.sin(a) * 520);
      lookAt = new THREE.Vector3(0, -20, 0);
      camUp.lerp(UP, Math.min(1, dt * 2));
    } else {
      const back = portrait ? 17 : 14;
      want = ship.pos.clone().addScaledVector(f, -back).addScaledVector(up, portrait ? 5.2 : 4.2);
      lookAt = ship.pos.clone().addScaledVector(f, 30).addScaledVector(up, 1.5);
      camUp.lerp(up, Math.min(1, dt * 4));
    }
    const k = camReady ? 1 - Math.exp(-dt * (mode === 'docked' ? 1.5 : 7)) : 1;
    camPos.lerp(want, k);
    camLook.lerp(lookAt, k);
    camReady = true;
    camera.position.copy(camPos);
    camera.up.copy(camUp);
    camera.lookAt(camLook);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 1.6;
      camera.position.y += (Math.random() - 0.5) * shake * 1.6;
      shake = Math.max(0, shake - dt * 2.5);
    }
    const transit = mode === 'warp' && warp?.phase === 'transit';
    const base = portrait ? 78 : 68;
    const fovWant = base + (transit ? 38 : ship.boosting ? 14 : Math.min(8, ship.vel.length() * 0.08));
    camera.fov += (fovWant - camera.fov) * Math.min(1, dt * 4);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function updateStreaks() {
    const transit = mode === 'warp' && warp?.phase === 'transit';
    const aligning = mode === 'warp' && warp?.phase === 'align';
    const want = transit ? 0.9 : aligning ? Math.min(0.35, warp.t * 0.25) : 0;
    streakMat.opacity += (want - streakMat.opacity) * 0.15;
    streaks.visible = streakMat.opacity > 0.01;
    if (!streaks.visible) return;
    const f = forward();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quat);
    const up = UP.clone().applyQuaternion(ship.quat);
    const a = streakGeo.attributes.position;
    const len = transit ? 90 : 12;
    const spd = transit ? 3200 : 260;
    streakSeed.forEach((s, i) => {
      s.z -= spd * 0.016;
      if (s.z < -100) s.z += 700;
      const base = camera.position.clone().addScaledVector(right, Math.cos(s.a) * s.r).addScaledVector(up, Math.sin(s.a) * s.r).addScaledVector(f, s.z);
      const tail = base.clone().addScaledVector(f, -len);
      a.setXYZ(i * 2, base.x, base.y, base.z);
      a.setXYZ(i * 2 + 1, tail.x, tail.y, tail.z);
    });
    a.needsUpdate = true;
  }

  function animateZone(dt) {
    if (!content) return;
    if (content.station) {
      content.station.ringGroup.rotation.y += dt * 0.03;
      content.station.guides.forEach((g) => {
        g.s.material.opacity = 0.3 + 0.7 * Math.max(0, Math.sin(clock * 4 - g.i * 0.6));
      });
      content.station.mastLight.material.opacity = Math.sin(clock * 2) > 0.7 ? 1 : 0.1;
      content.station.traffic.forEach((t) => {
        const a = clock * t.speed + t.phase;
        t.sh.position.set(Math.cos(a) * t.r, t.y, Math.sin(a) * t.r);
        t.sh.lookAt(Math.cos(a + 0.05) * t.r, t.y, Math.sin(a + 0.05) * t.r);
      });
    }
    if (content.belt) content.belt.place(dt);
    if (content.wrecks) {
      content.wrecks.hulks.forEach((k) => {
        k.h.rotation.y += k.h.userData.spin * dt;
      });
      content.wrecks.cores.forEach((c, i) => {
        if (!c.alive) return;
        c.m.rotation.y += dt;
        c.glow.material.opacity = 0.6 + Math.sin(clock * 3 + i) * 0.25;
      });
    }
    if (content.gate) content.gate.veil.rotation.z += dt * 0.08;
    if (content.vesper) {
      content.vesper.mat.uniforms.time.value = clock;
      content.vesper.dish.rotation.z += dt * 0.4;
      content.vesper.strobe.material.opacity = Math.sin(clock * 2.4) > 0.85 ? 1 : 0.08;
    }
  }

  function update(dt) {
    if (disposed) return;
    clock += dt;
    skyMat.uniforms.time.value = clock;
    sky.position.copy(camera.position);
    const w = e.canvas?.clientWidth || window.innerWidth;
    const h = e.canvas?.clientHeight || window.innerHeight;
    if (mode === 'flight') flight(dt);
    else if (mode === 'warp') updateWarp(dt);
    else if (mode === 'autodock') updateAutodock(dt);
    else if (mode === 'dead') {
      deadT += dt;
      if (deadT > 2.8) {
        buildZone(zoneById('deck'));
        placeDocked();
        emit({ type: 'dock', rescued: true });
      }
    }
    if (mode !== 'flight') {
      beam.visible = false;
      beamTip.visible = false;
      audio.mining(false);
    }
    updateRaiders(dt);
    updateBolts(dt);
    updateFx(dt);
    animateZone(dt);
    placeShipMesh();
    updateCamera(dt, w, h);
    updateStreaks();
    dust.update(camera.position);
    dust.object.visible = mode !== 'docked';
    audio.engine(mode === 'docked' ? 0 : ship.thrust, ship.boosting, mode === 'warp' && warp?.phase === 'transit');
    flash = Math.max(0, flash - dt * 1.6);
    look.render(dt);
  }

  /* ---------------- HUD ---------------- */

  const proj = new THREE.Vector3();
  function marker(pos, kind, label, extra = {}) {
    proj.copy(pos).project(camera);
    const behind = proj.z > 1;
    let x = proj.x;
    let y = proj.y;
    if (behind) {
      x = -x;
      y = -y;
    }
    const on = !behind && Math.abs(x) <= 1 && Math.abs(y) <= 1;
    if (!on) {
      const m = Math.max(Math.abs(x), Math.abs(y)) || 1;
      x /= m;
      y /= m;
    }
    return { kind, label, x: (x + 1) / 2, y: (1 - y) / 2, on, dist: Math.round(pos.distanceTo(ship.pos)), ...extra };
  }

  function hud() {
    const markers = [];
    if (mode === 'flight' || mode === 'autodock') {
      raiders.forEach((r, i) => markers.push(marker(r.pos, 'hostile', 'Raider', { id: `r${i}`, hp: r.hp })));
      if (content?.bay) markers.push(marker(content.bay, 'dock', 'Dock'));
      if (content?.vesper && reach.crate) markers.push(marker(content.vesper.beacon.position, 'beacon', 'Relay beacon'));
      if (content?.wrecks)
        content.wrecks.cores.forEach((c, i) => {
          if (c.alive) markers.push(marker(c.pos, 'core', 'Core', { id: `c${i}` }));
        });
      if (actionTarget?.kind === 'rock') markers.push(marker(actionTarget.rock.pos, 'target', `Ore ${actionTarget.rock.ore}`));
      ZONES.forEach((z) => {
        if (z.id === zone.id) return;
        const dir = new THREE.Vector3(...z.pos).sub(new THREE.Vector3(...zone.pos));
        const km = Math.round(dir.length() / 10) / 10;
        markers.push({ ...marker(ship.pos.clone().addScaledVector(dir.normalize(), 3000), 'zone', z.name), dist: km, zone: z.id });
      });
    }
    return {
      mode,
      zone: zone.id,
      zoneName: zone.name,
      speed: Math.round(ship.vel.length()),
      hull: Math.round(ship.hull),
      hullMax: stats.hull,
      shield: Math.round(ship.shield),
      shieldMax: stats.shield,
      fuel: ship.fuel,
      boosting: ship.boosting,
      cargo: cargoUsed(reach),
      cargoMax: stats.cargo,
      action: actionLabel,
      mining: beam.visible,
      hostiles: raiders.length,
      warpTo: warp?.target?.name || null,
      warpPhase: warp?.phase || null,
      flash,
      rank: stats.rank,
      markers,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (e.spaceView === view) e.spaceView = null;
    clearZone();
    audio.dispose();
    look.dispose();
    halcyon.dispose();
    kit.dispose();
    dust.dispose();
    fxPool.forEach((p) => p.s.material.dispose());
    [skyMat, sky.geometry, boltGeo, pBoltMat, eBoltMat, debrisGeo, debrisMat, beamMat, beamGeo, beamTip.material, streakGeo, streakMat].forEach((x) => x.dispose?.());
    [pBoltMesh, eBoltMesh, debrisMesh].forEach((m) => m.dispose());
  }

  buildZone(zoneById('deck'));
  placeDocked();

  const view = {
    update,
    dispose,
    hud,
    undock,
    warpTo,
    setReach(r) {
      setReach(r, true);
    },
    click() {
      audio.click();
    },
    setInput(next) {
      if (typeof next.x === 'number') input.x = THREE.MathUtils.clamp(next.x, -1, 1);
      if (typeof next.y === 'number') input.y = THREE.MathUtils.clamp(next.y, -1, 1);
      if (typeof next.fire === 'boolean') input.fire = next.fire;
      if (typeof next.boost === 'boolean') input.boost = next.boost;
      if (typeof next.action === 'boolean') input.action = next.action;
    },
    /** For tests: the live state. */
    debug: () => ({ mode, zone: zone.id, ship, raiders, content, reach }),
  };
  e.spaceView = view;
  return view;
}
