import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each station is [z, half-width, bottom, top]. Eight-sided sections give the hull
// a belly, two chine lines and a broad crown. Normals stay crisp across the chines.
export function hull(stations) {
  const rings = stations.map(([z, w, low, high]) => {
    const h = high - low;
    return [[-0.65*w, low], [0.65*w, low], [w, low+h*0.26], [w*0.95, high-h*0.30],
      [0.64*w, high], [-0.64*w, high], [-0.95*w, high-h*0.30], [-w, low+h*0.26]]
      .map(([x,y]) => [x,y,z]);
  });
  const positions = [];
  const tri = (a,b,c) => positions.push(...a,...b,...c);
  for (let i=1; i<rings.length; i++) {
    const a=rings[i-1], b=rings[i];
    for (let j=0; j<8; j++) {
      const k=(j+1)%8;
      tri(a[j],a[k],b[k]); tri(a[j],b[k],b[j]);
    }
  }
  const first=rings[0], last=rings[rings.length-1];
  for(let j=1;j<7;j++){ tri(first[0],first[j+1],first[j]); tri(last[0],last[j],last[j+1]); }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.computeVertexNormals();
  return geo;
}

// Bake stationary parts by finish. Hundreds of details can share a handful of draw calls.
export function metalwork() {
  const batches = new Map();
  const up = new THREE.Vector3(0,1,0);
  function put(material, source, position=[0,0,0], rotation=[0,0,0], scale=[1,1,1]) {
    const geo = source.index ? source.toNonIndexed() : source;
    if (geo !== source) source.dispose();
    const q = rotation.isQuaternion ? rotation : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position),q,new THREE.Vector3(...scale)));
    const p=geo.attributes.position, n=geo.attributes.normal;
    const uv=new Float32Array(p.count*2);
    for (let i=0;i<p.count;i++) {
      const x=Math.abs(n.getX(i)), y=Math.abs(n.getY(i)), z=Math.abs(n.getZ(i));
      uv[i*2]=x>=y && x>=z ? p.getZ(i) : p.getX(i);
      uv[i*2+1]=y>x && y>=z ? p.getZ(i) : p.getY(i);
    }
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    geo.clearGroups();
    if (!batches.has(material)) batches.set(material,[]);
    batches.get(material).push(geo);
  }
  function rod(material,a,b,r1,r2=r1,sides=12) {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
    const dir=end.clone().sub(start);
    put(material,new THREE.CylinderGeometry(r2,r1,dir.length(),sides),start.lerp(end,0.5).toArray(),
      new THREE.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  function plate(material,pos,size,rot=[0,0,0],bevel=0.07) {
    const radius=Math.min(bevel,...size.map(n=>n*.23));
    put(material,new RoundedBoxGeometry(...size,1,radius),pos,rot);
  }
  function line(material,points,radius) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    put(material,new THREE.TubeGeometry(path,12,radius,6,false));
  }
  function finish(name) {
    const group=new THREE.Group();
    group.name=name;
    for (const [mat,geos] of batches) {
      const mesh=new THREE.Mesh(mergeGeometries(geos),mat);
      mesh.castShadow=true;mesh.receiveShadow=true;
      group.add(mesh);
      geos.forEach(g=>g.dispose());
    }
    batches.clear();
    return group;
  }
  return {put,rod,plate,line,finish};
}
