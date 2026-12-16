import * as THREE from 'three';
import { pbrSurface } from '../story/materials';
import { hull, metalwork } from '../hardSurface';

export function addMeridianArchitecture(scene, deck, radius, mobile, keep) {
  keep(pbrSurface('deck', 19, 19)).apply(deck, { normal: .66, rough: .88, metal: .70 });
  const steel = keep(new THREE.MeshStandardMaterial({ color: 0x43515b, metalness: .68, roughness: .51 }));
  const cladding = keep(new THREE.MeshStandardMaterial({ color: 0x566271, metalness: .45, roughness: .69 }));
  const concrete = keep(new THREE.MeshStandardMaterial({ color: 0x556578, roughness: .86 }));
  const glass = keep(new THREE.MeshStandardMaterial({ color: 0x709ba8, metalness: .42, roughness: .27 }));
  const windowLight = keep(new THREE.MeshBasicMaterial({ color: 0xe8bb7e }));
  const panel = keep(new THREE.BoxGeometry(1, 1, 1));
  const transform = new THREE.Object3D();

  function instance(material, entries) {
    const batch = keep(new THREE.InstancedMesh(panel, material, entries.length));
    entries.forEach(([x, y, z, w, h, d, angle], index) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.set(0, angle);
      transform.updateMatrix();
      batch.setMatrixAt(index, transform.matrix);
    });
    batch.receiveShadow = true;
    scene.add(batch);
  }

  const foundations = [];
  const balustrade = [];
  const footlights = [];
  for (let i = 0; i < 48; i += 1) {
    const a = (i + .5) * Math.PI / 24;
    const x = Math.sin(a) * (radius - .40);
    const z = Math.cos(a) * (radius - .40);
    foundations.push([x, .14, z, 3.22, .28, .46, a]);
    balustrade.push([x, .60, z, 3.15, .67, .088, a]);
    if (i % 3 === 0) footlights.push([x * .958, .037, z * .958, .88, .055, .14, a]);
  }
  instance(steel, foundations);
  instance(glass, balustrade);
  instance(windowLight, footlights);

  // Lit towers and stepped roofs form the skyline beyond the walkable deck.
  const bodies = [];
  const roofs = [];
  const windows = [];
  const count = mobile ? 22 : 36;
  for (let i = 0; i < count; i += 1) {
    const a = i * Math.PI * 2 / count + .09 * Math.sin(i * 8.1);
    const r = 46 + (i * 13 % 67);
    const w = 5 + i * 7 % 9;
    const d = 6 + i * 3 % 8;
    const h = 17 + i * 11 % 37;
    const floor = -32;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const inward = a + Math.PI;
    const sideX = Math.cos(inward);
    const sideZ = -Math.sin(inward);
    const frontX = Math.sin(inward);
    const frontZ = Math.cos(inward);
    bodies.push([x, floor + h / 2, z, w, h, d, inward]);
    roofs.push([x, floor + h + .9, z, w * .75, 1.8, d * .68, inward]);
    if (i % 3 === 0) roofs.push([x, floor + h + 2.8, z, .22, 4.4, .22, inward]);
    for (let row = 0; row < Math.floor(h / 2.5); row += 1) {
      for (let col = -1; col <= 1; col += 1) {
        if ((i * 5 + row * 7 + col * 3) % 4 === 0) continue;
        const offset = w * .27 * col;
        const depth = d / 2 + .022;
        windows.push([x + sideX * offset + frontX * depth, floor + 1.8 + row * 2.5,
          z + sideZ * offset + frontZ * depth, w * .16, .58, .055, inward]);
      }
    }
  }
  instance(concrete, bodies);
  instance(cladding, roofs);
  instance(windowLight, windows);

  const rig = metalwork();
  rig.put(steel, hull([[-1.9,.05,-.08,.08],[-.7,.36,-.17,.23],[.5,.56,-.22,.21],[1.4,.29,-.10,.09]]));
  rig.plate(cladding, [0,-.1,.37], [2.5,.13,.64]);
  rig.plate(glass, [0,.2,-.38], [.42,.16,.54]);
  rig.plate(windowLight, [-.78,-.035,.64], [.34,.07,.055]);
  rig.plate(windowLight, [.78,-.035,.64], [.34,.07,.055]);
  const shuttle = rig.finish('Meridian transit shuttle');
  shuttle.traverse((object) => { if (object.isMesh) keep(object.geometry); });
  const traffic = [shuttle, shuttle.clone()];
  traffic.forEach((vehicle) => scene.add(vehicle));

  function part(root, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(panel, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  function canopy(color) {
    const root = new THREE.Group();
    const glow = keep(new THREE.MeshBasicMaterial({ color }));
    part(root, cladding, 0, 3.58, -1.04, 4.45, .22, 1.97);
    part(root, glass, 0, 2.22, -1.90, 3.98, 2.4, .12);
    part(root, steel, 0, 3.37, -.95, 4.22, .14, 1.92);
    part(root, glow, 0, 3.29, -.14, 3.92, .04, .07);
    for (const x of [-2.04, 2.04]) part(root, steel, x, 1.7, -1.80, .19, 3.4, .23);
    return root;
  }

  return {
    canopy,
    update(time) {
      traffic.forEach((vehicle, index) => {
        const a = time * (index ? -.069 : .086) + index * 2.48;
        const r = 34 + index * 16;
        vehicle.position.set(Math.sin(a) * r, 3.5 + index * 6 + Math.sin(a * 2) * 2.6, Math.cos(a) * r);
        vehicle.rotation.set(.025, a + (index ? -1 : 1) * Math.PI / 2 + Math.PI, index ? -.12 : .12);
      });
    },
  };
}
