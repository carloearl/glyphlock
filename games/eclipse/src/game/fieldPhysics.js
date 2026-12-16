import * as THREE from 'three';
import { groundHeight } from './world';
let ready;
export function preparePhysics() {
  return (ready ||= import('@dimforge/rapier3d-compat').then(async (mod) => {
    await mod.default.init();
    return mod.default;
  }));
}
export class FieldPhysics {
  constructor(scene, obs, api) {
    this.api = api;
    this.scene = scene;
    this.world = new api.World({ x: 0, y: -17, z: 0 });
    this.world.timestep = 1 / 60;
    this.static = new Map();
    this.parts = [];
    this.acc = 0;
    const cells = 52,
      span = 100,
      heights = new Float32Array((cells + 1) ** 2);
    for (let x = 0; x <= cells; x++)
      for (let z = 0; z <= cells; z++)
        heights[x * (cells + 1) + z] = groundHeight((x / cells - 0.5) * span, (z / cells - 0.5) * span);
    this.world.createCollider(
      api.ColliderDesc.heightfield(cells, cells, heights, { x: span, y: 1, z: span }),
    );
    for (const o of obs) {
      const half = Math.max(0.1, (o.h - o.base) * 0.5);
      const c = this.world.createCollider(
        api.ColliderDesc.cylinder(half, o.r * 0.85).setTranslation(o.x, o.base + half, o.z),
      );
      this.static.set(c.handle, o);
    }
    this.world.step();
    this.geo = new THREE.DodecahedronGeometry(0.35);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x6b6360, roughness: 0.9 });
  }
  trace(p, dir, range) {
    const api = this.api;
    const hit = this.world.castRay(new api.Ray(p, dir), range, true, api.QueryFilterFlags.EXCLUDE_DYNAMIC);
    return hit ? { distance: hit.timeOfImpact, ob: this.static.get(hit.collider.handle) } : null;
  }
  breakCover(o) {
    const api = this.api;
    for (const [h, ob] of this.static) {
      if (o === ob) {
        this.world.removeCollider(this.world.getCollider(h), true);
        this.static.delete(h);
        break;
      }
    }
    for (let i = 0; i < 5 && this.parts.length < 30; i++) {
      const x = o.x + (Math.random() - 0.5) * o.r,
        z = o.z + (Math.random() - 0.5) * o.r;
      const body = this.world.createRigidBody(
        api.RigidBodyDesc.dynamic()
          .setTranslation(x, o.h - 0.4, z)
          .setLinvel((x - o.x) * 3, 2 + Math.random() * 3, (z - o.z) * 3),
      );
      this.world.createCollider(api.ColliderDesc.ball(0.28), body);
      const mesh = new THREE.Mesh(this.geo, this.mat);
      this.scene.add(mesh);
      this.parts.push({ body, mesh, life: 2.5 });
    }
  }
  ragdoll(enemy) {
    const api = this.api;
    const bones = [];
    enemy.group.updateMatrixWorld(true);
    enemy.group.traverse((o) => {
      if (
        o.isBone &&
        /^(?:body|hips|torso|spine\d*|head|upperarm|upperleg|leg1|hull|thigh|shin|arm)/i.test(o.name) &&
        bones.length < 9
      )
        bones.push(o);
    });
    if (bones.length < 2) return null;
    const links = [],
      lookup = new Map();
    for (const bone of bones) {
      const p = bone.getWorldPosition(new THREE.Vector3()),
        q = bone.getWorldQuaternion(new THREE.Quaternion());
      const body = this.world.createRigidBody(
        api.RigidBodyDesc.dynamic()
          .setTranslation(p.x, p.y, p.z)
          .setRotation(q)
          .setLinearDamping(0.25)
          .setAngularDamping(0.75),
      );
      this.world.createCollider(
        api.ColliderDesc.ball(Math.min(0.26, enemy.def.height * 0.065)).setCollisionGroups(0x00020001),
        body,
      );
      let parent = bone.parent;
      while (parent && !lookup.has(parent)) parent = parent.parent;
      if (parent) {
        const prev = lookup.get(parent);
        const offset = p.clone().sub(prev.p).applyQuaternion(prev.q.clone().invert());
        this.world.createImpulseJoint(
          api.JointData.spherical(offset, { x: 0, y: 0, z: 0 }),
          prev.body,
          body,
          true,
        );
      }
      const link = { bone, body, p, q };
      lookup.set(bone, link);
      links.push(link);
    }
    links[0].body.applyImpulse({ x: 0.1, y: 0.22, z: -0.32 }, true);
    return {
      update() {
        for (const l of links) {
          const p = l.body.translation(),
            q = l.body.rotation();
          l.p.set(p.x, p.y, p.z);
          l.bone.parent.worldToLocal(l.p);
          l.bone.position.copy(l.p);
          l.bone.parent.getWorldQuaternion(l.q).invert();
          l.bone.quaternion.set(q.x, q.y, q.z, q.w).premultiply(l.q);
          l.bone.updateMatrixWorld(true);
        }
      },
      dispose: () => links.forEach((l) => this.world.removeRigidBody(l.body)),
    };
  }
  update(dt) {
    this.acc += Math.min(dt, 0.06);
    while (this.acc >= 1 / 60) {
      this.world.step();
      this.acc -= 1 / 60;
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      p.mesh.position.copy(p.body.translation());
      p.mesh.quaternion.copy(p.body.rotation());
      if (p.life <= 0) {
        p.mesh.removeFromParent();
        this.world.removeRigidBody(p.body);
        this.parts.splice(i, 1);
      }
    }
  }
  dispose() {
    this.parts.forEach((d) => d.mesh.removeFromParent());
    this.mat.dispose();
    this.geo.dispose();
    this.world.free();
  }
}
