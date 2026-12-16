import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from './materials';

// Built to real metre dimensions. Merge by finish so every pickup costs at most three draws.
export function buildFieldCargo(assignment) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xd3d7ce, metalness: 0.48, roughness: 0.55 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xf8b877, metalness: 0.28, roughness: 0.58 });
  const light = new THREE.MeshBasicMaterial({ color: 0x88ffce, toneMapped: false });
  const skin = surface('steel'), enamel = surface('enamel');
  skin.apply(steel);
  enamel.apply(paint);
  const batches = new Map([[steel, []], [paint, []], [light, []]]);
  function part(material, geometry, x, y, z, tilt = 0) {
    geometry.rotateX(tilt);
    geometry.translate(x, y, z);
    batches.get(material).push(geometry);
  }
  const box = (m, w, h, d, x, y, z) => part(m, new THREE.BoxGeometry(w, h, d), x, y, z);
  const drum = (m, radius, length, x, y, z, tilt = 0) =>
    part(m, new THREE.CylinderGeometry(radius, radius, length, 16), x, y, z, tilt);
  switch (assignment) {
    case 1: // Impact recorder with a guarded carrying handle and three live channels.
      box(paint, 0.88, 0.46, 0.55, 0, 0.24, 0);
      for (const x of [-0.35, 0.35]) box(steel, 0.075, 0.64, 0.61, x, 0.33, 0);
      box(steel, 0.77, 0.07, 0.12, 0, 0.62, 0);
      for (const x of [-0.17, 0, 0.17]) box(light, 0.08, 0.09, 0.02, x, 0.28, 0.28);
      break;
    case 2: // Hinged freight folio with stacked leaves and luminous binding tabs.
      group.rotation.x = 0.28;
      box(steel, 0.94, 0.13, 0.65, 0, 0.14, 0);
      for (const y of [0.055, 0.24]) box(paint, 1.04, 0.055, 0.73, 0, y, 0);
      for (const x of [-0.28, 0, 0.28]) box(light, 0.07, 0.08, 0.14, x, 0.25, 0.31);
      box(steel, 0.1, 0.26, 0.74, -0.48, 0.15, 0);
      break;
    case 3: // Voice tape wound around a horizontal axle on an open transport.
      box(steel, 0.83, 0.09, 0.50, 0, 0.07, 0);
      drum(paint, 0.25, 0.29, 0, 0.42, 0, Math.PI / 2);
      for (const z of [-0.17, 0.17]) {
        part(steel, new THREE.TorusGeometry(0.32, 0.037, 6, 20), 0, 0.42, z);
        for (let i = 0; i < 3; i++) {
          const spoke = new THREE.BoxGeometry(0.64, 0.036, 0.052).rotateZ(i * Math.PI / 3);
          part(steel, spoke, 0, 0.42, z);
        }
      }
      drum(light, 0.073, 0.41, 0, 0.42, 0, Math.PI / 2);
      break;
    case 4: // Four reserve cells clamped between a carrying frame and terminal block.
      for (const x of [-0.20, 0.20]) for (const z of [-0.14, 0.14]) {
        drum(paint, 0.15, 0.50, x, 0.34, z);
        drum(light, 0.081, 0.08, x, 0.64, z);
      }
      for (const y of [0.075, 0.55]) box(steel, 0.82, 0.085, 0.62, 0, y, 0);
      break;
    case 5: // A split-tooth pilot key with an open enamel bow.
      part(paint, new THREE.TorusGeometry(0.23, 0.075, 8, 20), -0.31, 0.33, 0);
      box(steel, 0.79, 0.12, 0.13, 0.26, 0.33, 0);
      for (const [x, h] of [[0.36, 0.16], [0.57, 0.22]]) box(light, 0.09, h, 0.14, x, 0.28 - h / 2, 0);
      break;
  }
  for (const [material, parts] of batches) {
    if (!parts.length) continue;
    const geometry = mergeGeometries(parts);
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = object.receiveShadow = true;
    group.add(object);
    parts.forEach(partGeometry => partGeometry.dispose());
  }
  group.position.y = 0.64;
  group.rotation.y = -0.28;
  return {
    group,
    dispose() {
      group.removeFromParent();
      group.children.forEach(mesh => mesh.geometry.dispose());
      batches.forEach((_, material) => material.dispose());
      skin.dispose();
      enamel.dispose();
    },
  };
}
