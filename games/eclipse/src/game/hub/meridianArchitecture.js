import * as THREE from 'three';
import { pbrSurface } from '../story/materials';
import { hull, metalwork } from '../hardSurface';

// One atlas for the entire skyline. Lit offices come in clusters with a
// dark mullion between panes and an occasional warm service floor.
function cityGlass(keep) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const g = canvas.getContext('2d');
  let seed = 317;
  const roll = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const sky = g.createLinearGradient(0, 0, 48, 1024);
  sky.addColorStop(0, '#687789');
  sky.addColorStop(.34, '#304455');
  sky.addColorStop(.7, '#182738');
  sky.addColorStop(1, '#11182b');
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 1024);
  for (let y = 0; y < 1024; y += 32) {
    g.fillStyle = '#0f1828';
    g.fillRect(0, y, 256, 8);
    g.fillStyle = '#8f9ba6';
    g.fillRect(0, y+7, 256, 1);
    const group = roll();
    for (let x = 0; x < 256; x += 16) {
      g.fillStyle = '#142333ab';
      g.fillRect(x, y, 2, 32);
      if (roll() > group*.74) continue;
      g.fillStyle = y % 224 === 0 || roll() > .69 ? '#edb780' : '#96cedb';
      g.globalAlpha = .25 + roll()*.72;
      g.fillRect(x+2, y+10, 14, 10 + roll()*8);
      g.globalAlpha = 1;
      g.fillStyle = '#e7faff66';
      g.fillRect(x+2, y+10, 14, 2);
    }
  }
  const map = keep(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return keep(new THREE.MeshStandardMaterial({ map, roughness:.32, metalness:.5, emissiveMap:map,
    emissive:0xfff1e4, emissiveIntensity:.53 }));
}

export function addMeridianArchitecture(scene, deck, radius, mobile, keep) {
  keep(pbrSurface('deck', 13, 13)).apply(deck, { normal: .95, rough: 1.18, metal: .23 });
  const steel = keep(new THREE.MeshStandardMaterial({ color: 0x43515b, metalness: .68, roughness: .51 }));
  const cladding = keep(new THREE.MeshStandardMaterial({ color: 0x566271, metalness: .45, roughness: .69 }));
  const towers = cityGlass(keep);
  const glass = keep(new THREE.MeshStandardMaterial({ color: 0x709ba8, metalness: .42, roughness: .27 }));
  const windowLight = keep(new THREE.MeshBasicMaterial({ color: 0xe8bb7e }));
  const panel = keep(new THREE.BoxGeometry(1, 1, 1));
  const transform = new THREE.Object3D();

  function instance(material, entries) {
    const batch = keep(new THREE.InstancedMesh(panel, material, entries.length));
    entries.forEach(([x, y, z, w, h, d, angle], index) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.set(0, angle, 0);
      transform.updateMatrix();
      batch.setMatrixAt(index, transform.matrix);
      if (material === towers) {
        batch.setColorAt(index, new THREE.Color([0x6f879a,0xe5d9ba,0x546a86,0xb6d4db,0x82737a][index%5]));
      }
    });
    batch.receiveShadow = true;
    if (material === towers) batch.name = 'Meridian skyline';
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
  const mullions = [];
  const beacons = [];
  const count = mobile ? 56 : 92;
  for (let i = 0; i < count; i += 1) {
    const a = i * Math.PI * 2 / count + .09 * Math.sin(i * 8.1);
    const r = 50 + (i * 37 % 109);
    const w = 4 + i * 7 % 12;
    const d = 6 + i * 3 % 8;
    const h = 23 + i * 19 % 34 + (i % 8 === 0 ? 31 : 0) + 9 * Math.sin(i*1.75);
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
    if (i % 4 === 2) {
      bodies.push([x,floor+h+4,z,w*.71,8,d*.62,inward]);
      roofs.push([x,floor+h+8,z,w*.75,.75,d*.68,inward]);
      roofs.push([x,floor+h+10.9,z,w*.26,5.2,d*.35,inward]);
    }
    if (i % 3 === 0) beacons.push([x,floor+h+5.1,z,.34,.27,.34,inward]);
    for (const sign of [-1,1]) {
      const u = sign*w*.46;
      const v = d*.5;
      mullions.push([x+sideX*u+frontX*v, floor+h*.5, z+sideZ*u+frontZ*v,
        .24,h+.45,.48,inward]);
    }
    if (i % 3 !== 0) roofs.push([x,floor+h*.78,z,w+.48,.49,d+.48,inward]);
    if (i % 4 === 1) {
      bodies.push([x+sideX*w*.55,floor+h*.34,z+sideZ*w*.55,w*.67,h*.68,d*.86,inward]);
      roofs.push([x+sideX*w*.55,floor+h*.68,z+sideZ*w*.55,w*.71,.59,d*.92,inward]);
    }
  }
  instance(towers, bodies);
  instance(cladding, roofs);
  instance(steel, mullions);
  instance(windowLight, beacons);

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
    // Brise-soleil slats, projecting awning and an inset service console.
    for (let n = 0; n < 7; n++) part(root, steel, 0, 1.04 + n*.33, -1.78, 3.9, .052, .18);
    part(root, steel, 0, 3.54, .49, 4.98, .21, 1.12);
    part(root, glow, 0, 3.48, 1.067, 4.51, .036, .035);
    for (const s of [-1,1]) {
      part(root, cladding, s*2.155, 1.76, -.38, .31, 3.41, 1.6);
      part(root, steel, s*2.155, 1.76, .437, .23, 3.08, .068);
      part(root, glow, s*2.155, 2.32, .48, .045, 1.73, .045);
      part(root, steel, s*2.155, .34, .08, .53, .66, 1.13);
    }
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
