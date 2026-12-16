import * as THREE from 'three';
import { makeBattleSet } from '../story/battleSet';
import { worldFor } from '../campaign';
import { cloneModel, findClip } from '../assets';
import { groundHeight } from '../world';
import { CREW, currentUnit } from './rules.mjs';

function figure(model, color, ally) {
  const asset = cloneModel(model, { ownMaterials: true });
  const root = new THREE.Group();
  const owned = [],
    mixer = asset ? new THREE.AnimationMixer(asset.object) : null;
  const trim = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    metalness: 0.35,
    roughness: 0.38,
  });
  const shell = new THREE.MeshStandardMaterial({
    color: ally === 'rill' ? 0x426963 : 0x39495f,
    metalness: 0.5,
    roughness: 0.52,
  });
  function attach(geo, mat, x, y, z) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    root.add(mesh);
    owned.push(geo);
    return mesh;
  }
  if (asset) {
    root.add(asset.object);
    asset.materials.forEach((m) => {
      if (!m.color) return;
      if (/accent|eye|glow/i.test(m.name)) {
        m.color.set(color);
        m.emissive?.set(color);
      } else if (ally && /main/i.test(m.name)) m.color.copy(shell.color);
    });
    if (ally)
      asset.object.traverse((o) => {
        if (/sword/i.test(o.name)) o.visible = false;
      });
  } else {
    attach(new THREE.CapsuleGeometry(0.38, 0.72, 4, 7), shell, 0, 0.77, 0);
    attach(new THREE.IcosahedronGeometry(0.32, 0), trim, 0, 1.54, 0);
  }
  if (ally === 'rill') {
    for (const x of [-0.21, 0.21])
      attach(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 8), trim, x, 1.12, -0.23);
  } else if (ally === 'tovan') {
    const plate = attach(new THREE.CylinderGeometry(0.45, 0.35, 0.14, 6), shell, -0.43, 1, 0.16);
    plate.rotation.x = Math.PI / 2;
    plate.scale.x = 0.8;
    attach(new THREE.BoxGeometry(0.08, 0.42, 0.08), trim, -0.43, 1, 0.23);
  }
  const idle = asset && findClip(asset.animations, 'Idle_Gun_Pointing', 'Idle', 'Walk');
  if (idle) mixer.clipAction(idle).play();
  function animate(kind) {
    if (!asset) return;
    const names =
      kind === 'hit'
        ? ['HitRecieve', 'Hit', 'Attack']
        : kind === 'support'
          ? ['Interact', 'Pickup', 'Shoot']
          : ['Gun_Shoot', 'Shoot', 'Attack'];
    const clip = findClip(asset.animations, ...names);
    if (clip) mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1).play();
  }
  return {
    root,
    mixer,
    animate,
    dispose() {
      root.removeFromParent();
      mixer?.stopAllAction();
      if (asset) {
        mixer.uncacheRoot(asset.object);
        asset.materials.forEach((m) => m.dispose());
        asset.object.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton.dispose();
        });
      }
      owned.forEach((g) => g.dispose());
      trim.dispose();
      shell.dispose();
    },
  };
}

// Stage the turn battle on the existing arena and renderer from the operator's eye.
export function mountPartyField(e) {
  e.pause();
  e.clearTitan();
  e.clearEffects();
  e.director?.reset();
  e.clearCorpses();
  for (const enemy of [...e.enemies]) e.removeEnemy(enemy);
  const prior = e.world,
    eye = e.camera.position.clone(),
    rotation = e.camera.quaternion.clone();
  const group = new THREE.Group();
  group.name = 'Party Expedition formation';
  e.scene.add(group);
  let battleSet = null,
    clock = 0;
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2(),
    projected = new THREE.Vector3();
  const chargeGeo = new THREE.TorusGeometry(0.38, 0.023, 6, 36);
  const charges = new Map();
  function targetAt(px, py, ids) {
    const rect = e.canvas.getBoundingClientRect();
    pointer.set(((px - rect.left) / rect.width) * 2 - 1, 1 - ((py - rect.top) / rect.height) * 2);
    ray.setFromCamera(pointer, e.camera);
    let closest = null,
      distance = Infinity,
      soft = null,
      offset = 32;
    for (const id of ids) {
      const root = cast.get(id)?.root;
      if (!root?.visible) continue;
      const hits = ray.intersectObject(root, true);
      if (hits.length && hits[0].distance < distance) {
        distance = hits[0].distance;
        closest = id;
      }
      projected.copy(root.position);
      projected.y += 1;
      projected.project(e.camera);
      const d = Math.hypot(
        (projected.x - pointer.x) * rect.width * 0.5,
        (projected.y - pointer.y) * rect.height * 0.5,
      );
      if (d < offset) {
        offset = d;
        soft = id;
      }
    }
    return closest || soft;
  }
  function clearCharges() {
    for (const m of charges.values()) {
      m.removeFromParent();
      m.material.dispose();
    }
    charges.clear();
  }
  const cast = new Map(),
    ringGeo = new THREE.RingGeometry(0.55, 0.63, 36),
    ringMat = new THREE.MeshBasicMaterial({ color: 0xffc775, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  const beamGeo = new THREE.CylinderGeometry(0.035, 0.055, 1, 6),
    beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.visible = false;
  group.add(beam);
  const up = new THREE.Vector3(0, 1, 0),
    dir = new THREE.Vector3();
  let stage = -1,
    sceneId = '',
    lastRevision = 0,
    fade = 0,
    disposed = false,
    layoutKey = '',
    current = null,
    highlightedId = '';
  function add(id, model, color, ally = false) {
    const f = figure(model, color, ally ? id : false);
    cast.set(id, f);
    group.add(f.root);
    if (!ally) {
      const m = new THREE.Mesh(
        chargeGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffbc77,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      f.root.add(m);
      m.position.set(0, 1.25, 0.2);
      charges.set(id, m);
    }
    f.root.scale.setScalar(id === 'foe0' && model === 'warden' ? 0.55 : ally && id === 'tovan' ? 1.13 : 1);
  }
  function coords(id) {
    if (id === 'pilot') return e.camera.position.clone().add(new THREE.Vector3(0.16, -0.18, -0.32));
    const p = cast.get(id).root.position.clone();
    p.y += 1.1;
    return p;
  }
  function positionRing() {
    const target = cast.get(highlightedId);
    if (!target) return;
    ring.position.copy(target.root.position);
    ring.position.y += 0.08;
  }
  function layout() {
    const width = e.canvas.clientWidth || 1,
      height = e.canvas.clientHeight || 1;
    const key = width + 'x' + height;
    if (layoutKey === key) return;
    layoutKey = key;
    const spread = Math.min(1, Math.max(0.43, width / height));
    const floor = groundHeight(0, 1.8);
    e.camera.position.set(0, floor + 1.68, 1.8);
    e.camera.rotation.set(-0.026, 0, 0);
    e.camera.setViewOffset(width, height, 0, Math.round(height * 0.09), width, height);
    for (const [id, f] of cast) {
      const ally = id === 'rill' || id === 'tovan',
        left = id === 'rill' || id === 'foe0';
      const x = (left ? -1 : 1) * spread * (ally ? 2.1 : 2.4);
      const z = ally ? -1.55 : id === 'foe0' ? -7.4 : -8.5;
      f.root.position.set(x, floor - 0.112, z);
      f.root.rotation.y = ally
        ? current
          ? Math.PI + (left ? -0.3 : 0.3)
          : left
            ? 0.34
            : -0.34
        : Math.atan2(-x, 1.8 - z);
    }
    positionRing();
  }
  function sync(profile) {
    const b = profile.battle,
      nextStage = b?.stage ?? Math.min(9, profile.cleared),
      id = b?.id || 'camp';
    current = b;
    if (id !== sceneId || stage !== nextStage) {
      clearCharges();
      for (const f of cast.values()) f.dispose();
      cast.clear();
      stage = nextStage;
      sceneId = id;
      lastRevision = b?.revision ?? 0;
      const worldIndex = Math.floor(stage / 2);
      e.applyWorld(worldFor(worldIndex + 1));
      battleSet?.dispose();
      battleSet = makeBattleSet(e, group, worldIndex, groundHeight(0, 1.8));
      e.renderer.shadowMap.needsUpdate = true;
      add('rill', 'trooper', CREW.rill.color, true);
      add('tovan', 'trooper', CREW.tovan.color, true);
      if (b)
        for (const foe of b.units.filter((u) => u.side === 'foe'))
          add(foe.id, foe.model, foe.boss ? 0xff8c45 : 0xf09278);
      layoutKey = '';
      layout();
    }
    for (const [id, f] of cast) {
      const unit = b?.units.find((u) => u.id === id);
      f.root.visible = !unit || unit.hp > 0;
      const charge = charges.get(id);
      if (charge) {
        charge.visible =
          unit?.hp > 0 && b.status === 'active' && unit.intent?.kind !== 'shot' && !unit.disrupted;
        charge.material.color.set(unit?.intent?.kind === 'sweep' ? 0xdb92ff : 0xffb763);
      }
    }
    const actor = b?.status === 'active' ? currentUnit(b) : null;
    const highlighted = actor?.id === 'pilot' ? b.units.find((u) => u.side === 'foe' && u.hp > 0) : actor;
    highlightedId = highlighted?.id || '';
    ring.visible = !!highlighted && cast.has(highlighted.id);
    if (ring.visible) {
      positionRing();
      ringMat.color.set(highlighted.side === 'foe' ? 0xff9975 : CREW[highlighted.id].color);
    }
    const event = b?.events.at(-1);
    if (!event || event.revision <= lastRevision) return;
    lastRevision = event.revision;
    const support = ['mend', 'revive', 'surge', 'guard', 'intercept'].includes(event.skill);
    cast.get(event.actor)?.animate(support ? 'support' : 'attack');
    const to = event.affected[0];
    if (to && to !== event.actor) {
      const fromPos = coords(event.actor),
        toPos = coords(to);
      dir.subVectors(toPos, fromPos);
      beam.position.copy(fromPos).lerp(toPos, 0.5);
      beam.scale.y = dir.length();
      beam.quaternion.setFromUnitVectors(up, dir.normalize());
      beamMat.color.set(support ? 0x7bffd3 : 0xffbe78);
      fade = 0.27;
      cast.get(to)?.animate(support ? 'support' : 'hit');
    }
    if (support) e.sfx.ability();
    else if (event.skill !== 'interrupt') e.sfx.shoot(event.actor === 'pilot' ? 'rifle' : 'blaster');
  }
  function update(dt) {
    if (disposed) return;
    layout();
    clock += dt;
    for (const m of charges.values())
      if (m.visible) {
        m.rotation.z = clock * 1.3;
        m.scale.setScalar(0.85 + 0.18 * Math.sin(clock * 6));
      }
    for (const f of cast.values()) if (f.root.visible) f.mixer?.update(dt);
    fade = Math.max(0, fade - dt);
    beam.visible = fade > 0;
    beamMat.opacity = fade / 0.27;
    battleSet?.render(dt, cast);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    e.partyField = null;
    clearCharges();
    chargeGeo.dispose();
    for (const f of cast.values()) f.dispose();
    cast.clear();
    battleSet?.dispose();
    group.removeFromParent();
    ringGeo.dispose();
    ringMat.dispose();
    beamGeo.dispose();
    beamMat.dispose();
    e.camera.clearViewOffset();
    e.camera.position.copy(eye);
    e.camera.quaternion.copy(rotation);
    if (e.running && prior) e.applyWorld(prior);
  }
  const view = { sync, update, targetAt, dispose };
  e.partyField = view;
  return view;
}
