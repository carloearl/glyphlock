import * as THREE from 'three';
import { hull, metalwork } from './hardSurface';

// A sweep of non-circular cross-sections. The cut opens toward the face,
// widening from collar to hem. Folds and edging follow the same surface.
function drape(rows, pleats, edges) {
  const verts = [], indices = [];
  const N = 36;
  rows.forEach(([y, width, depth, cut, setback, fall], i) => {
    const arc = [];
    for (let j=0;j<=N;j++) {
      const t=j/N, a=cut+t*(Math.PI*2-2*cut);
      const fold = 1+pleats*(Math.sin(9*a+i*.19)+.4*Math.sin(16*a-i*.32));
      const xyz = [width*Math.sin(a)*fold, y+fall*(.65*Math.cos(a)+.35*Math.sin(3*a)),
        depth*Math.cos(a)*fold+setback];
      verts.push(...xyz);
      arc.push(xyz);
      if (i&&j) {
        const k=i*(N+1)+j;
        indices.push(k-1,k-N-2,k,k,k-N-2,k-N-1);
      }
    }
    edges[0].push(arc[0]);
    edges[1].push(arc[N]);
    if (i===rows.length-1) edges.push(arc);
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function vestments(asset, color, heavy=false) {
  const body=asset.object;
  body.updateMatrixWorld(true);
  const point=name=>body.getObjectByName(name)?.getWorldPosition(new THREE.Vector3());
  const head=point('Head'), neck=point('Neck');
  if (!head || !neck || !point('Chest')) return null;
  const tint=new THREE.Color(color).getHex();
  const weave=({0xffb254:0x372438,0x9a7bff:0x382451,0x6fd7ff:0x14374c,0xffe27a:0x8a3023})[tint];
  const cloth = new THREE.MeshStandardMaterial({color:weave??(heavy?0x183549:0x651e32),side:THREE.DoubleSide,roughness:.92});
  const cowl = new THREE.MeshStandardMaterial({color:0x18222d,side:THREE.DoubleSide,roughness:.8});
  const trim = new THREE.MeshStandardMaterial({color:0xd59953,metalness:.68,roughness:.37});
  const plate = new THREE.MeshStandardMaterial({color:heavy?0x465a63:0x454053,metalness:.57,roughness:.39});
  const obsidian = new THREE.MeshStandardMaterial({color:0x0d1822,metalness:.58,roughness:.21});
  const light = new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(1.65)});
  const pieces=[];
  for (const mat of asset.materials) {
    if (!mat.color) continue;
    if (/^main$/i.test(mat.name)) mat.color.set(heavy?0x324653:0x2a2637);
    if (/^accent/i.test(mat.name)) mat.color.set(0xbc844a);
  }
  function bind(part,bone,position) {
    const b=body.getObjectByName(bone);
    if (!b) return;
    part.position.copy(position);
    body.add(part);
    body.updateMatrixWorld(true);
    b.attach(part);
    part.traverse(m=>{
      if(m.isMesh){m.castShadow=true;m.frustumCulled=false;m.userData.bloom=m.material===light;}
    });
    pieces.push(part);
  }
  function fabric(rig, mat, rows, fold, hem) {
    const edges=[[],[]];
    rig.put(mat,drape(rows,fold,edges));
    for (const line of edges.slice(0,hem?3:2)) rig.line(trim,line,.005);
  }
  const mask=metalwork();
  const anchor=new THREE.Vector3(head.x,(asset.size.y+neck.y)*.5,head.z);
  fabric(mask, cowl, [
    [.235,.024,.036,.012,-.07,0],[.195,.129,.144,.12,-.028,0],
    [.132,.18,.235,.28,.006,.012],[.068,.195,.232,.59,0,.014],
    [-.055,.209,.23,.79,-.013,.013],[-.175,.213,.228,.39,-.014,.028],
    [-.24,.245,.23,.08,-.02,.02]
  ],.029,false);
  mask.put(obsidian,hull([[-.095,.128,-.135,.109],[.095,.156,-.134,.135],
    [.171,.11,-.125,.087],[.20,.028,-.097,.057]]));
  mask.plate(light,[0,-.008,.202],[.018,.135,.012]);
  for (const side of [-1,1]) {
    mask.line(trim,[[.095*side,.068,.179],[.077*side,.01,.188],[.034*side,-.097,.203]],.006);
    mask.plate(plate,[.119*side,-.046,.13],[.048,.137,.054],[.03,.38*side,.25*side]);
    if(tint===0x9a7bff)mask.line(trim,[[.178*side,-.02,.075],[.216*side,.161,.018],[.169*side,.288,-.079]],.015);
    if(tint===0xffe27a)for(let j=0;j<4;j++)mask.plate(trim,[side*(.14-.026*j),.163+j*.026,-.061],[.018,.102,.023],[0,0,-side*(.71-.15*j)]);
    if (heavy) mask.plate(trim,[.167*side,.025,.127],[.037,.224,.06],[-.31,0,side*.12]);
  }
  bind(mask.finish('Night watch · sealed veil'),'Head',anchor);
  const cape=metalwork();
  fabric(cape,cloth,[
    [.168,.216,.22,.08,-.028,.008],[.088,.341,.243,.38,-.006,.025],
    [-.049,.322,.278,.72,-.014,.06],[-.19,.298,.268,1.05,-.039,.067],
    [-.48,.305,.281,1.23,-.083,.066],[-.77,.337,.267,1.35,-.133,.059],
    [heavy?-.91:-1.13,.416,.249,1.25,-.193,.104],
  ],.058,true);
  // A split tabard with a brass border, open to clear the running stride.
  for (const s of [-1,1]) {
    const x=s*.087;
    cape.put(cowl,hull([[-.01,.064,-.94,-.31],[.015,.07,-.91,-.33]]),[x,0,.217],[-.082,0,s*.046]);
    cape.rod(trim,[x,-.35,.246],[x*1.27,-.9,.306],.005);
    cape.put(plate,hull([[-.15,.084,-.052,.08],[.016,.132,-.058,.098],[.17,.066,-.04,.035]]),
      [s*.256,.056,.01],[0,0,-s*.32],[heavy?1.28:1,heavy?1.35:1,1]);
    for (let i=0;i<3;i++) {
      cape.plate(i===1?trim:obsidian,[s*(.249+i*.034),.063-i*.044,.157],[.145,.028,.057],[.25,0,-s*.34]);
    }
    for(let i=0;i<4;i++){
      cape.plate(plate,[s*.144,-.166-i*.053,.221-i*.003],[.149,.046,.057],[0,s*.27,s*.115]);
      cape.rod(trim,[s*.034,-.39-i*.117,.262+i*.006],[s*.131,-.42-i*.117,.25+i*.006],.006);
    }
    if(heavy)cape.plate(plate,[s*.331,.079,-.013],[.151,.223,.285],[.057,0,s*-.34]);
    cape.line(trim,[[s*.208,.091,.166],[s*.149,.027,.214],[0,-.07,.27]],.009);
  }
  cape.put(trim,new THREE.TorusGeometry(.062,.01,6,24),[0,-.074,.269]);
  cape.put(light,new THREE.OctahedronGeometry(.035),[0,-.074,.274]);
  const mantle=cape.finish('Rescue order · mantle');
  bind(mantle,'Chest',point('Chest'));
  const dial=new THREE.Group();
  for(const [r,tilt] of [[.157,0],[.115,.87],[.088,-.93]]) {
    const band=new THREE.Mesh(new THREE.TorusGeometry(r,.004,5,40),r<.1?light:trim);
    band.rotation.y=tilt;
    dial.add(band);
  }
  dial.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.029,1),light));
  const hand=point('Hand.L');
  if (hand) bind(dial,'Hand.L',hand.add(new THREE.Vector3(.11,.091,.12)));
  let clock=0;
  const rest=dial.quaternion.clone();
  const turn=new THREE.Quaternion(),axis=new THREE.Vector3(.56,.77,.31).normalize();
  return {
    update(dt){clock+=dt;dial.quaternion.copy(rest).multiply(turn.setFromAxisAngle(axis,clock*.9));},
    dispose(){
      for(const part of pieces){part.removeFromParent();part.traverse(m=>m.geometry?.dispose());}
      for(const mat of [cloth,cowl,trim,plate,obsidian,light])mat.dispose();
    },
  };
}
