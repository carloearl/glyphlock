import {pbrSurface} from './story/materials';
import { cloneModel, hasModel } from './assets';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// A unique, worn service apron. The mesh follows the same height function used
// by movement and physics, so the painted deck can be crossed at any angle.
function makeApron(ground) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  let seed = 747;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = '#333d40';
  c.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 128)
    for (let x = 0; x < 512; x += 128) {
      const n = Math.floor(random() * 15);
      c.fillStyle = 'rgb(' + [62 + n, 69 + n, 70 + n].join(',') + ')';
      c.fillRect(x + 1, y + 1, 126, 126);
      c.strokeStyle = '#666d69';
      c.strokeRect(x + 2, y + 2, 123, 123);
      for (const dx of [6, 122])
        for (const dy of [6, 122]) {
          c.fillStyle = '#293133';
          c.fillRect(x + dx, y + dy, 3, 3);
        }
    }
  for (const x of [72, 436]) {
    c.fillStyle = '#b9a368';
    c.fillRect(x, 0, 4, 1024);
    for (let y = 0; y < 1024; y += 62) {
      c.fillStyle = '#bfaf80';
      c.fillRect(x + 7, y, 4, 33);
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = (i % 2) * 410 + 17,
      y = 41 + Math.floor(i / 2) * 83;
    c.save();
    c.translate(x, y);
    c.rotate(-0.55);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = j % 2 ? '#a79970' : '#313e41';
      c.fillRect(j * 9, 0, 9, 17);
    }
    c.restore();
  }
  c.save();
  c.translate(250, 475);
  c.rotate(-Math.PI / 2);
  c.font = 'bold 56px sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#a4a99a';
  c.fillText('CORONA', 0, 0);
  c.restore();
  c.font = 'bold 28px monospace';
  c.fillStyle = '#b6a475';
  c.fillText('07', 293, 744);
  for (let i = 0; i < 17500; i++) {
    c.fillStyle = random() > 0.42 ? 'rgba(23,29,29,.20)' : 'rgba(199,185,149,.14)';
    c.fillRect(random() * 512, random() * 1024, 0.6 + random() * 3, 0.5 + random() * 2.3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(16, 36, 24, 48);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)) + 0.14);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.9,
    metalness: 0.16,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  // Real concrete relief and wear under the painted markings.
  const relief = pbrSurface('concrete', 4, 9);
  relief.apply(mat, { normal: 1.4, rough: 1, metal: 0, keepMap: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.userData.relief = relief;
  return mesh;
}

// A ruined solar collector at the entrance to the valley. Batch its stationary
// pieces by finish so all the struts, louvers and seams cost five draw calls.
export function createCoronaArray(scene, ground, obstacles) {
  const root = new THREE.Group();
  root.name = 'Corona Array';
  const frame = new THREE.MeshStandardMaterial({ color: 0x394856, metalness: 0.58, roughness: 0.54 });
  const enamel = new THREE.MeshStandardMaterial({ color: 0xadb1a4, metalness: 0.32, roughness: 0.6 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xac5332, metalness: 0.53, roughness: 0.42 });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x182731, metalness: 0.44, roughness: 0.49 });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffc77a,
    emissive: 0xff8e37,
    emissiveIntensity: 1.9,
  });
  // Scanned finishes: weathered steel frame, quilted dark panels, scuffed enamel, tread plate.
  const plates=pbrSurface('worn'),cladding=pbrSurface('plate',2,2),steps=pbrSurface('deck'),panels=pbrSurface('plate');
  frame.color.set(0xc4cad0);graphite.color.set(0x7d8a98);enamel.color.set(0xb9c4d2);copper.color.set(0xd88a5e);
  plates.apply(frame,{normal:1.1});panels.apply(graphite,{normal:1.2,rough:0.9});cladding.apply(enamel,{normal:1.3,rough:0.8});steps.apply(copper,{normal:1.3,metal:0.9,rough:0.85});
  const groups = new Map();
  const tmp = new THREE.Object3D();
  function place(mat, input, x, y, z, rz = 0, rx = 0, ry = 0) {
    // Bevelled boxes come without an index; drop every index so all parts merge together.
    const geometry = input.index ? input.toNonIndexed() : input;
    if (geometry !== input) input.dispose();
    tmp.position.set(x, y, z);
    tmp.rotation.set(rx, ry, rz);
    tmp.updateMatrix();
    geometry.applyMatrix4(tmp.matrix);
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(geometry);
  }
  // Bevelled edges catch the light the way machined steel does; hard 90-degree boxes read as toys.
  function box(mat, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    const edge = Math.min(w, h, d);
    const geo = edge > 0.14 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(edge * 0.12, 0.09)) : new THREE.BoxGeometry(w, h, d);
    place(mat, geo, x, y, z, rz, rx, ry);
  }
  const apron = makeApron(ground);
  root.add(apron);
  const structures = [];
  function footing(x, z, r, h) {
    const y = ground(x, z);
    const ob = { x, z, r, base: y - 0.55, h: y + h };
    obstacles.push(ob);
    structures.push(ob);
    return y;
  }
  const z = -23,
    center = ground(0, z) + 8.1;
  // Asymmetric breaks in the collector ring expose the inner copper heat exchanger.
  for (let i = 0; i < 18; i++) {
    if (i === 3 || i === 4 || i === 12) continue;
    const angle = (i * Math.PI) / 9;
    const radius = 5.7;
    const x = Math.cos(angle) * radius,
      y = center + Math.sin(angle) * radius;
    box(i % 3 === 0 ? copper : enamel, x, y, z, 1.88, 1, 1.32, angle + Math.PI / 2);
    box(
      graphite,
      x * 0.91,
      center + (y - center) * 0.91,
      z + 0.13,
      1.62,
      0.52,
      1.05,
      angle + Math.PI / 2,
    );
    box(lamp, x, y, z + 0.69, 1.2, 0.09, 0.045, angle + Math.PI / 2);
    for (const offset of [-0.55, 0.55]) {
      box(
        frame,
        x - Math.sin(angle) * offset,
        y + Math.cos(angle) * offset,
        z + 0.74,
        0.1,
        0.92,
        0.1,
        angle + Math.PI / 2,
      );
    }
  }
  for (const {r, t, m} of [
    {r:4.76, t:0.15, m:copper},
    {r:6.16, t:0.11, m:graphite},
  ]) {
    place(m, new THREE.TorusGeometry(r, t, 5, 64, Math.PI * 1.68), 0, center, z, Math.PI * 0.42);
  }
  for (const side of [-1, 1]) {
    const x = side * 7,
      y = footing(x, z, 1.55, 8.2);
    box(frame, x, y + 4, z, 1.55, 8.5, 2.1, side * -0.09);
    box(enamel, x + side * 0.3, y + 4, z + 0.99, 0.82, 6.7, 0.23, side * -0.09);
    box(graphite, x, y + 0.65, z, 2.7, 1.5, 3.1);
    box(copper, side * 5.8, center - 3.2, z, 1, 4.6, 1.6, -side * 0.68);
    for (let j = 0; j < 5; j++) box(copper, x, y + 1.4 + j * 0.55, z + 1.14, 1.45, 0.15, 0.3);
    const bx = side * 10,
      bz = side === 1 ? -16 : -18,
      by = footing(bx, bz, 2.15, 3.8);
    // Astra's bld_bunker.glb (art slot) replaces the built bunker when listed in art.json.
    if (hasModel('bld_bunker')) {
      const art = cloneModel('bld_bunker');
      art.object.position.set(bx, by, bz);
      art.object.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      root.add(art.object);
      continue;
    }
    box(graphite, bx, by + 1.45, bz, 3.8, 3, 3.3);
    box(enamel, bx, by + 3.15, bz, 4.1, 0.68, 3.7);
    for (let j = -2; j <= 2; j++) {
      box(frame, bx + j * 0.59, by + 1.9, bz + 1.69, 0.42, 1.47, 0.17);
      box(lamp, bx + j * 0.59, by + 1.45, bz + 1.8, 0.25, 0.07, 0.04);
    }
  }
  // Twin switchgear housings frame the short approach to the firing lanes.
  // The interior is deliberately open to keep the first targets in view.
  for (const side of [-1, 1]) {
    const x = side * 5.8,
      dz = side === 1 ? -7.8 : -6.4,
      gy = footing(x, dz, 1.15, 4.1);
    box(graphite, x, gy + 1.1, dz, 1.65, 2.4, 2);
    box(enamel, x, gy + 2.25, dz + 0.08, 1.58, 2.2, 1.8, -side * 0.08);
    box(frame, x + 0.56 * side, gy + 3.45, dz, 0.51, 2.1, 0.88, -side * 0.25);
    box(copper, x, gy + 3.52, dz, 1.9, 0.45, 2.0);
    box(lamp, x - 0.35 * side, gy + 2.75, dz + 0.99, 0.7, 0.12, 0.08);
    for (let j = 0; j < 5; j++) box(graphite, x, gy + 0.45 + j * 0.32, dz + 1.03, 1.28, 0.115, 0.08);
    for (let j = 0; j < 5; j++)
      box(copper, x + side * 0.79, gy + 0.6 + j * 0.52, dz - 0.44, 0.18, 0.33, 0.7);
  }
  // A suspended gantry connects the far switchhouse to the solar collector.
  const walkwayY = ground(-10, -17) + 4.45;
  box(frame, -12.1, walkwayY, -20.5, 2.1, 0.4, 11.8);
  for (const dx of [-0.91, 0.91]) {
    box(copper, -12.1 + dx, walkwayY + 1.04, -20.5, 0.09, 0.09, 11.8);
    for (let i = 0; i < 8; i++)
      box(frame, -12.1 + dx, walkwayY + 0.48, -15.1 - i * 1.52, 0.1, 1.05, 0.1);
  }
  // Embedded service tracks mark the clear path between the two charge cells.
  for (const side of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const dz = -3 - i * 1.72,
        x = side * 2.35;
      box(frame, x, ground(x, dz) + 0.16, dz, 0.25, 0.095, 1.48);
      if (i % 2 === 0) box(lamp, x, ground(x, dz) + 0.225, dz, 0.1, 0.04, 0.46);
    }
  // Equipment bays flank the collector. Their grilles, couplings and pipe elbows batch with the frame.
  for(const side of [-1,1]){
    const x=side*5.8,z=side===1?-7.8:-6.4,y=ground(x,z);
    for(let i=0;i<2;i++){
      const cx=x+side*(.45-i*.85);
      place(copper,new THREE.CylinderGeometry(.115,.115,1.9,10),cx,y+1.16,z+1.13);
      for(const h of [.34,1.32,1.95])place(frame,new THREE.CylinderGeometry(.155,.155,.10,10),cx,y+h,z+1.13);
    }
    box(frame,x,y+2.05,z+1.08,.78,.55,.16);
    for(const sx of [-.31,.31])for(const sy of [1.86,2.24])
      place(copper,new THREE.CylinderGeometry(.042,.042,.035,6),x+sx,y+sy,z+1.19,0,Math.PI/2);
  }
  const cells = [];
  const targetGeo = new THREE.IcosahedronGeometry(0.94, 1);
  const activeMat = new THREE.MeshStandardMaterial({
    color: 0x53d8dd,
    emissive: 0x16a3b0,
    emissiveIntensity: 1.65,
    metalness: 0.36,
    roughness: 0.28,
  });
  const spentMat = new THREE.MeshStandardMaterial({ color: 0x223339, metalness: 0.6, roughness: 0.65 });
  for (const [x, dz] of [
    [-4.8, -12],
    [5.6, -15],
  ]) {
    const y = footing(x, dz, 1.04, 1.25);
    place(graphite, new THREE.CylinderGeometry(0.83, 1.22, 1.35, 8), x, y + 0.55, dz);
    place(copper, new THREE.CylinderGeometry(1.04, 0.88, 0.27, 8), x, y + 1.22, dz);
    const cell = new THREE.Mesh(targetGeo, activeMat);
    cell.position.set(x, y + 2.32, dz);
    root.add(cell);
    cells.push(cell);
    place(
      graphite,
      new THREE.TorusGeometry(0.88, 0.1, 5, 16),
      x,
      y + 2.32,
      dz,
      Math.PI / 7,
      Math.PI / 2,
    );
    for (const side of [-1, 1])
      box(enamel, x + 0.96 * side, y + 1.7, dz, 0.16, 1.21, 0.28, -side * 0.14);
  }
  for (const [material, geos] of groups) {
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    const part = new THREE.Mesh(merged, material);
    part.castShadow = material !== lamp;
    part.receiveShadow = material !== lamp;
    root.add(part);
  }
  scene.add(root);
  root.updateMatrixWorld(true);
  return {
    cells,
    reset() {
      for (const c of cells) c.material = activeMat;
    },
    target(raycaster) {
      return raycaster.intersectObjects(cells, false).find((h) => h.object.material === activeMat);
    },
    discharge(cell) {
      cell.material = spentMat;
    },
    update(t) {
      for (const cell of cells) if (cell.material === activeMat) cell.rotation.y = t * 0.76;
    },
    dispose() {
      root.removeFromParent();
      for (const ob of structures) {
        const i = obstacles.indexOf(ob);
        if (i >= 0) obstacles.splice(i, 1);
      }
      root.children.forEach((mesh) => {
        if (mesh instanceof THREE.Mesh && mesh.geometry !== targetGeo) mesh.geometry.dispose();
      });
      plates.dispose();cladding.dispose();steps.dispose();panels.dispose();
      apron.material.map.dispose();
      apron.userData.relief?.dispose();
      apron.material.dispose();
      targetGeo.dispose();
      activeMat.dispose();
      spentMat.dispose();
      for (const mat of groups.keys()) mat.dispose();
    },
  };
}
