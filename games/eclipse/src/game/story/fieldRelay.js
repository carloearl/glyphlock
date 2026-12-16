import * as THREE from 'three';
import { buildFieldCargo } from './fieldCargo';
import { FIELD_JOBS } from './chapters.mjs';
import { createCrossing, bearing } from './crossing';
import { groundHeight } from '../world';

// The two pads share one charge. Crossing the arena earns one tactical effect per regular wave.
export function createFieldRelay(engine) {
  const group = new THREE.Group();
  engine.scene.add(group);
  group.visible = false;
  const resources = [],
    pads = [];
  function keep(v) {
    resources.push(v);
    return v;
  }
  const stand = keep(new THREE.MeshStandardMaterial({ color: 0x393f41, roughness: 0.53, metalness: 0.55 }));
  const body = keep(new THREE.CylinderGeometry(0.55, 0.7, 0.22, 8)),
    mast = keep(new THREE.CylinderGeometry(0.09, 0.15, 1.3, 8));
  const ring = keep(new THREE.TorusGeometry(1.65, 0.04, 5, 32)),
    lamp = keep(new THREE.OctahedronGeometry(0.25));
  function mesh(g, m, x, y, z, node) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    node.add(o);
    return o;
  }
  for (const [id, color] of [
    ['repair', 0x83ebbd],
    ['static', 0xffb36d],
  ]) {
    const node = new THREE.Group();
    group.add(node);
    const lit = keep(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh(body, stand, 0, 0.12, 0, node);
    const post = mesh(mast, stand, 0, 0.8, 0, node);
    const crystal = mesh(lamp, lit, 0, 1.55, 0, node);
    const halo = mesh(ring, lit, 0, 0.09, 0, node);
    halo.rotation.x = -Math.PI / 2;
    pads.push({ id, node, crystal, halo, post });
  }
  let crossing=null;
  let cargo = null;
  let cargoWorld = 0;
  let held = 0,
    active = '',
    spent = false,
    leg = 0,
    job = null;
  function place(wave, boss, assignment = 0) {
    crossing?.dispose();
    crossing=null;
    leg = 0;
    job = FIELD_JOBS[assignment - 1];
    const pickup = pads[0];
    const world = job ? assignment : 0;
    if (cargoWorld !== world) {
      cargo?.dispose();
      cargo = job ? buildFieldCargo(world) : null;
      if (cargo) {
        cargo.group.name = job.item;
        pickup.node.add(cargo.group);
      }
      cargoWorld = world;
    }
    pickup.crystal.visible = !job;
    pickup.post.scale.y = job ? 0.4 : 1;
    pickup.post.position.y = job ? 0.39 : 0.8;
    group.visible = Boolean(job) || (!boss && engine.mode !== 'training');
    held = 0;
    active = '';
    spent = false;
    if (!group.visible) return;
    pads.forEach((p, i) => {
      const dirs = [-0.59, 0.59];
      for (let j = 0; j < 36; j++) {
        const angle = dirs[i] + ((wave % 3) - 1) * 0.15 + Math.floor(j / 3) * 0.32 * (i ? 1 : -1),
          r = 9 + (j % 3) * 1.8;
        const x = Math.sin(angle) * r,
          z = -Math.cos(angle) * r;
        if (engine.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2)) continue;
        p.node.position.set(x, groundHeight(x, z), z);
        p.node.visible = true;
        p.crystal.scale.setScalar(1);
        return;
      }
      p.node.visible = false;
    });
    if (job) {
      // Obstacle generation can leave a tight sector. Always give the extraction route two reachable pads.
      for (let i = 0; i < 2; i++)
        if (!pads[i].node.visible) {
          let best = null;
          for (let z = -16; z <= 10; z += 2)
            for (let x = -16; x <= 16; x += 2) {
              if (
                Math.hypot(x, z) < 5 ||
                engine.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2)
              )
                continue;
              const clearance = Math.hypot(
                x - pads[1 - i].node.position.x,
                z - pads[1 - i].node.position.z,
              );
              if (!best || clearance > best.d) best = { x, z, d: clearance };
            }
          if (best) pads[i].node.position.set(best.x, groundHeight(best.x, best.z), best.z);
        }
      pads[0].node.visible = true;
      pads[1].node.visible = false;
      crossing=createCrossing(engine,group,world,pads);
    }
  }
  function info() {
    if (!job) return null;
    const stage=crossing?.info();
    if(stage)return stage;
    const pad=pads[leg], total=(crossing?.steps||0)+2;
    return {
      step: leg?total:1,
      total,clue:crossing?.clue(),
      title: job.name,
      hint: (leg ? 'Reach the amber ' + job.returnTo : 'Reach the green ' + job.item) + ' · ' + bearing(engine,pad.node.position),
      pct: Math.min(1, held / 1.6),
    };
  }
  function update(dt) {
    if (!group.visible || spent || (!job && engine.mode === 'training')) return;
    crossing?.update(dt);
    if(job&&leg===1&&!pads[1].node.visible)return;
    let near = null;
    for (const p of pads) {
      if (!p.node.visible) continue;
      p.crystal.rotation.y += dt * 1.4;
      p.halo.scale.setScalar(1 + Math.sin(engine.time * 2.3) * 0.06);
      if (Math.hypot(engine.pos.x - p.node.position.x, engine.pos.z - p.node.position.z) < 1.9) near = p;
    }
    if (!near) {
      active = '';
      held = 0;
      return;
    }
    if (active !== near.id) {
      held = 0;
      active = near.id;
      engine.fx('note', {
        text: job
          ? 'Stay on the pad'
          : active === 'repair'
            ? 'Hold for field repair'
            : 'Hold for static pulse',
      });
    }
    held += dt;
    near.crystal.scale.setScalar(1 + held * 0.35);
    if (held < 1.6) return;
    if (job && leg === 0) {
      pads[0].node.visible = false;
      crossing.start();
      leg = 1;
      held = 0;
      active = '';
      engine.sfx.ability();
      engine.emitState();
      return;
    }
    spent = true;
    group.visible = false;
    if (job) {
      engine.sfx.waveClear();
      engine.finishMatch();
      return;
    }
    if (active === 'repair') {
      engine.health = Math.min(engine.maxHealth, engine.health + 32);
      engine.refillAmmo();
      engine.fx('note', { text: 'Field repair · 32 HP and magazines replenished' });
    } else {
      let count = 0;
      for (const enemy of engine.enemies) {
        if (enemy.dead || enemy.group.position.distanceTo(near.node.position) > 21) continue;
        enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, engine.time + (enemy.boss ? 1.4 : 3.6));
        count++;
      }
      engine.fx('note', { text: 'Static pulse · ' + count + ' contacts disrupted' });
    }
    engine.spawnShock(
      near.node.position,
      active === 'repair' ? 4 : 13,
      active === 'repair' ? 0x83ebbd : 0xffb36d,
      true,
      0.6,
    );
    engine.sfx.ability();
    engine.emitState();
  }
  return {
    place,
    update,
    pads,
    group,
    get crossing(){return crossing;},
    info,
    dispose() {
      crossing?.dispose();
      group.removeFromParent();
      cargo?.dispose();
      resources.forEach((r) => r.dispose());
    },
  };
}
