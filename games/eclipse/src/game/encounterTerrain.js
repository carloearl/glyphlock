import * as THREE from 'three';
import { pbrSurface } from './story/materials';

// Survey coordinates in metres. Ramps connect each elevation change to the arena floor.
const layouts = {
  valley: {
    hills: [[-17, 8, 9, 2.4]],
    sites: [
      [-13, -8],
      [13, 10],
      [8, -17],
    ],
    sides: 6,
  },
  ashfall: {
    hills: [
      [-12, -9, 10, 4.8],
      [16, 8, 9, 3.4],
    ],
    sites: [
      [-16, -16],
      [-8, -14],
      [12, 8],
      [18, 5],
    ],
    sides: 5,
  },
  frost: {
    hills: [
      [0, -18, 12, 6],
      [2, 18, 11, 3],
    ],
    sites: [
      [-14, -9],
      [13, -9],
      [-13, 9],
      [14, 9],
    ],
    sides: 3,
  },
  mire: {
    hills: [
      [-17, -6, 9, 3.2],
      [2, -17, 8, 2.9],
      [15, 12, 9, 3.6],
    ],
    sites: [
      [-12, -7],
      [4, -16],
      [16, 11],
      [-7, 16],
    ],
    sides: 8,
  },
  dunes: {
    hills: [
      [-15, 0, 13, 5.8],
      [17, 0, 13, 4.6],
    ],
    sites: [
      [-12, -14],
      [-14, 0],
      [-13, 13],
      [12, -13],
      [14, 0],
      [13, 13],
    ],
    sides: 4,
  },
};
let active = layouts.valley;
export function selectTerrain(id) {
  active = layouts[id] || layouts.valley;
}
export function relief(x, z) {
  let y = 0;
  for (const [cx, cz, r, h] of active.hills) {
    const t = Math.max(0, 1 - ((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
    y += h * t * t;
  }
  return y;
}
// A common collision envelope surrounds five landmarks. Radii run from base to cap.
const coverFinishes = {
  valley: { skin: 'steel', rings: [[1, -0.5], [1, -0.42], [0.77, -0.38], [0.77, 0.4], [0.63, 0.5]] },
  ashfall: { skin: 'tread', rings: [[0.9, -0.5], [1, -0.42], [0.88, -0.32], [0.81, 0.19], [0.64, 0.32], [0.64, 0.5]] },
  frost: { skin: 'enamel', rings: [[1, -0.5], [0.96, -0.29], [0.75, 0.1], [0.46, 0.45], [0.27, 0.5]] },
  mire: { skin: 'steel', rings: [[0.79, -0.5], [1, -0.42], [0.7, -0.34], [0.7, 0.14], [0.93, 0.22], [0.93, 0.39], [0.71, 0.5]] },
  dunes: { skin: 'ballast', rings: [[1, -0.5], [1, -0.25], [0.84, -0.23], [0.84, 0.13], [0.67, 0.15], [0.67, 0.5]] },
};

export function makeCover(scene, world, baseHeight, obstacles) {
  const layout = layouts[world.id] || layouts.valley,
    root = new THREE.Group(),
    objects = [];
  root.name = 'Field cover';
  const finish = coverFinishes[world.id] || coverFinishes.valley;
  // Each world's cover wears a scanned finish (ambientCG, CC0) instead of a painted pattern.
  const scanned = { steel: 'plate', tread: 'deck', enamel: 'paint', ballast: 'concrete' };
  const skin = pbrSurface(scanned[finish.skin] || 'worn', 3, 1);
  const tint = new THREE.Color(world.ground.rock).lerp(new THREE.Color(0xffffff), 0.7);
  const armor = new THREE.MeshStandardMaterial({ color: tint, flatShading: true });
  skin.apply(armor, { normal: 1.2, metal: world.id === 'dunes' ? 0.2 : 1 });
  const rim = new THREE.MeshStandardMaterial({
    color: world.motes,
    emissive: world.motes,
    emissiveIntensity: 1.2,
  });
  const profile = [[0, -0.5], ...finish.rings, [0, 0.5]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), layout.sides);
  const upper = finish.rings.findIndex(([, y]) => y >= 0.3);
  const [r0, y0] = finish.rings[upper - 1];
  const [r1, y1] = finish.rings[upper];
  const bandRadius = r0 + ((0.3 - y0) / (y1 - y0)) * (r1 - r0) + 0.023;
  const cap = new THREE.CylinderGeometry(bandRadius, bandRadius, 0.075, layout.sides);
  const farGeo = new THREE.CylinderGeometry(0.8, 1, 1, Math.min(4, layout.sides));
  for (const [i, [x, z]] of layout.sites.entries()) {
    const r = i % 2 ? 1.25 : 1.85,
      h = i % 2 ? 2 : 3.2,
      y = baseHeight(x, z),
      lod = new THREE.LOD();
    const near = new THREE.Group(),
      block = new THREE.Mesh(geo, armor),
      seam = new THREE.Mesh(cap, rim);
    block.castShadow = true;
    block.receiveShadow = true;
    block.scale.set(r, h, r);
    seam.position.y = h * 0.3;
    seam.scale.set(r, 1, r);
    near.add(block, seam);
    const far = new THREE.Mesh(farGeo, armor);
    far.scale.copy(block.scale);
    lod.addLevel(near, 0);
    lod.addLevel(far, 27, 0.12);
    lod.position.set(x, y + h * 0.5, z);
    root.add(lod);
    const ob = { x, z, r, base: y - 0.4, h: y + h, hp: i % 2 ? 210 : Infinity, mesh: lod };
    objects.push(ob);
    obstacles.push(ob);
  }
  scene.add(root);
  return () => {
    root.removeFromParent();
    for (const ob of objects) {
      const i = obstacles.indexOf(ob);
      if (i >= 0) obstacles.splice(i, 1);
    }
    skin.dispose();
    [geo, cap, farGeo, armor, rim].forEach((a) => a.dispose());
  };
}
// Bake local direct-sky occlusion into terrain UVs when the world loads.
export function bakeGround(terrain, obs, sun) {
  const size = 192,
    data = new Uint8Array(size * size * 4);
  data.fill(255);
  for (const ob of obs) {
    const u = (ob.x / 340 + 0.5) * size,
      v = (0.5 - ob.z / 340) * size;
    const sy = Math.max(0.2, sun.y),
      dx = (((-sun.x * (ob.h - ob.base)) / sy) * size) / 340,
      dy = (((sun.z * (ob.h - ob.base)) / sy) * size) / 340;
    const radius = Math.max(1, (ob.r * size) / 340),
      len = Math.max(1, dx * dx + dy * dy);
    for (
      let py = Math.max(0, Math.floor(v + Math.min(0, dy) - radius - 2));
      py <= Math.min(size - 1, v + Math.max(0, dy) + radius + 2);
      py++
    )
      for (
        let px = Math.max(0, Math.floor(u + Math.min(0, dx) - radius - 2));
        px <= Math.min(size - 1, u + Math.max(0, dx) + radius + 2);
        px++
      ) {
        const t = Math.max(0, Math.min(1, ((px - u) * dx + (py - v) * dy) / len));
        const shade = Math.max(0, 1 - Math.hypot(px - u - t * dx, py - v - t * dy) / (radius + 1));
        const j = (py * size + px) * 4,
          k = Math.min(data[j], Math.round(255 - 170 * shade * (1 - 0.4 * t)));
        data[j] = data[j + 1] = data[j + 2] = k;
      }
  }
  terrain.material.lightMap?.dispose();
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  terrain.material.lightMap = map;
  terrain.material.lightMapIntensity = 0.8;
  terrain.material.needsUpdate = true;
}
