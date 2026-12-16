import * as THREE from 'three';
import { metalwork } from '../hardSurface';
import { pbrSurface } from '../story/materials';

// Ground the buildings and crew even with shadow maps disabled on small GPUs.
export function groundShade(keep) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#040912ef');
  gradient.addColorStop(.48, '#040912ae');
  gradient.addColorStop(.78, '#04091248');
  gradient.addColorStop(1, '#04091200');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  const geo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const mat = keep(new THREE.MeshBasicMaterial({
    map: keep(new THREE.CanvasTexture(canvas)), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  return (root, w, d, z = 0, y = .009) => {
    const shadow = new THREE.Mesh(geo, mat);
    shadow.scale.set(w, 1, d);
    shadow.position.set(0, y, z);
    root.add(shadow);
  };
}

export function buildMeridianCore(spire, steel, keep) {
  const rig = metalwork();
  const shell = keep(new THREE.MeshStandardMaterial({ color: 0xd5d7ce }));
  keep(pbrSurface('plate', .52, .52)).apply(shell, { normal: .42, metal: .6, rough: .85 });
  const carbon = keep(new THREE.MeshStandardMaterial({ color: 0x1c2c39, roughness: .44, metalness: .52 }));
  const brass = keep(new THREE.MeshStandardMaterial({ color: 0xbc7641, roughness: .34, metalness: .78 }));
  const arc = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6beaff).multiplyScalar(1.6) }));
  const lamp = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffac51).multiplyScalar(1.8) }));
  const band = (mat, r, top, y, h, sides = 32) =>
    rig.rod(mat, [0,y,0], [0,y+h,0], r, top, sides);

  // Stepped plinth, turbine housing and a separate suspended upper assembly.
  band(carbon,3.22,3.17,0,.24);
  band(brass,3.15,3.12,.24,.075);
  band(steel,3.1,2.64,.315,.56);
  band(carbon,2.63,2.63,.875,.15);
  band(arc,2.58,2.58,1.025,.048);
  band(carbon,2.43,2.22,1.073,3.52,16);
  band(steel,2.36,2.52,4.59,.42);
  band(brass,2.53,2.53,5.01,.16);
  band(carbon,2.43,1.83,5.17,.62);
  band(arc,.67,.67,5.79,3.26);
  band(steel,1.68,2.12,9.05,.64);
  band(carbon,2.12,.91,9.69,6.4);
  band(brass,.91,.32,16.09,3.8);
  band(lamp,.12,.055,19.89,1.3);
  for (let i = 0; i < 6; i++) {
    const y = 5.94 + i * .52;
    band(brass,1.14,1.14,y,.08);
    band(steel,1.05,1.02,y+.08,.11);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const p = (x,y,z) => [Math.cos(a)*x+Math.sin(a)*z, y, Math.cos(a)*z-Math.sin(a)*x];
    const plate = (mat,x,y,z,w,h,d,tilt = 0) =>
      rig.plate(mat, p(x,y,z), [w,h,d], [tilt,a,0,'YXZ']);
    plate(steel,0,2.86,2.315,1.62,3.42,.24,-.05);
    plate(carbon,0,2.88,2.456,1.39,3.11,.12,-.05);
    for (const s of [-1,1]) {
      rig.rod(brass,p(s*.79,1,2.62),p(s*.79,4.67,2.36),.046);
      plate(arc,s*.61,2.1,2.57,.024,1.14,.035,-.05);
      plate(shell,s*.96,2.64,2.46,.23,4.24,.5,-.095);
    }
    for (let n = 0; n < 7; n++) plate(brass,0,1.54+n*.105,2.59,.84,.043,.09,.2);
    // A recessed eclipse crest with a brass meridian crossing the illuminated limb.
    rig.put(lamp, new THREE.TorusGeometry(.415,.033,6,40),p(0,3.36,2.54),[0,a,0]);
    rig.put(brass, new THREE.TorusGeometry(.52,.014,5,40),p(0,3.36,2.54),[0,a,0]);
    rig.rod(shell,p(-.54,3.13,2.59),p(.54,3.59,2.59),.023);
    plate(lamp,0,4.21,2.47,.76,.052,.064);
    plate(steel,0,7.4,2.12,.42,4.98,.55,-.07);
    plate(shell,0,7.5,2.43,.28,4.05,.14,-.07);
    plate(arc,0,7.14,2.52,.047,2.73,.042,-.07);
    rig.rod(shell,p(0,9.65,2.05),p(0,16.2,1.01),.33,.13,6);
    rig.rod(lamp,p(0,9.71,2.39),p(0,15.95,1.19),.023,.017,6);
  }
  const object = rig.finish('Meridian • orbital elevator');
  object.children.forEach(mesh => {
    keep(mesh.geometry);
    if (mesh.material === arc || mesh.material === lamp) mesh.userData.bloom = true;
  });
  spire.add(object);
}
