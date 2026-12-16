import * as THREE from 'three';
import { metalwork, hull } from '../hardSurface';
import { createTitanModel, loadTitan } from '../titans';
import { TOWER_MARKS } from '../story/signals.mjs';

export const FACILITIES = [
  {id:'dock',name:'Titan Dock',line:'Refit your walker',angle:-Math.PI/4,color:0xf5ad5c},
  {id:'archive',name:'Signal Archive',line:'Clues and crew orders',angle:Math.PI*.75,color:0x76ede2},
  {id:'dial',name:'Observatory',line:'Decode the departure',angle:-Math.PI*.75,color:0xceafff}
];

export function markModel(keep) {
  const brass=keep(new THREE.MeshStandardMaterial({color:0xf7b763,metalness:.58,roughness:.31}));
  const light=keep(new THREE.MeshBasicMaterial({color:0xffd579}));
  const rig=metalwork();
  rig.put(brass,new THREE.TorusGeometry(.177,.018,7,30));
  rig.put(light,new THREE.TorusGeometry(.132,.009,6,24),[0,0,0],[.31,-.65,0]);
  rig.put(light,new THREE.OctahedronGeometry(.066));
  rig.rod(brass,[-.195,-.116,0],[.195,.116,0],.009);
  const mark=rig.finish('Unclaimed fare');
  mark.children.forEach(m=>{if(!(m instanceof THREE.Mesh))return;keep(m.geometry);m.userData.bloom=m.material===light;});
  return mark;
}

export function passengerCar({brass,glass,strip,cream,steel}){
  const carRig=metalwork();
  carRig.put(brass,hull([[-5.32,.71,-.71,.24],[-4.26,1.07,-1.16,1.12],[4.27,1.07,-1.16,1.12],[5.32,.74,-.5,.38]]));
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const z=-3.65+j*1.03;
      carRig.plate(steel,[s*1.066,.29,z],[.065,.86,.96]);
      carRig.plate(glass,[s*1.094,.29,z],[.054,.73,.84]);
      carRig.plate(strip,[s*1.123,.56,z],[.013,.056,.77]);
      if(j%3===0)carRig.plate(cream,[s*1.129,.19,z],[.013,.61,.018]);
      for(const y of [-.93,-.85,-.77])carRig.plate(steel,[s*.98,y,z],[.055,.019,.8]);
    }
    for (let i=0;i<3;i++){
      const z=s*(3.7-i*.63);
      carRig.rod(steel,[-.91,-1.14,z],[.91,-1.14,z],.31,.31,16);
      carRig.rod(brass,[-.95,-1.14,z],[.95,-1.14,z],.175,.175,12);
    }
    carRig.plate(steel,[0,1.1,s*2.1],[.95,.2,3.28]);
    carRig.plate(cream,[s*1.067,-.56,0],[.044,.116,8.3]);
    carRig.rod(strip,[s*.56,-.18,5.27],[s*.56,-.18,5.34],.086);
    carRig.rod(strip,[s*.56,-.18,-5.27],[s*.56,-.18,-5.34],.086);
  }
  return carRig;
}

export function towerLife(scene, keep, shade, progress, config, onFind) {
  const steel=keep(new THREE.MeshStandardMaterial({color:0x394959,metalness:.62,roughness:.46}));
  const dark=keep(new THREE.MeshStandardMaterial({color:0x101d25,roughness:.67}));
  const brass=keep(new THREE.MeshStandardMaterial({color:0xc2854d,metalness:.58,roughness:.46}));
  const cream=keep(new THREE.MeshStandardMaterial({color:0xb8c0bc,metalness:.36,roughness:.52}));
  const glass=keep(new THREE.MeshStandardMaterial({color:0x174459,roughness:.17,metalness:.56}));
  const strip=keep(new THREE.MeshBasicMaterial({color:0xffba6d}));
  const mint=keep(new THREE.MeshBasicMaterial({color:0x7de6de}));
  const modes=[];
  function finish(group,rig,name) {
    const stage=rig.finish(name);
    stage.children.forEach(m=>{keep(m.geometry);if(m.material===strip||m.material===mint)m.userData.bloom=true;});
    group.add(stage);
    return stage;
  }
  const status=markModel(keep);
  const marks=TOWER_MARKS.map(mark=>{
    const obj=status.clone();
    obj.visible=!progress?.meridian?.marks?.[mark.id];
    obj.position.set(mark.x,.84,mark.z);
    scene.add(obj);
    return {obj,mark};
  });
  let walker=null,dock=null,kit=loadTitan(config);
  function refit(next) {
    kit=loadTitan(next);
    if (!dock) return;
    walker?.dispose();
    walker=createTitanModel(kit);
    walker.root.scale.multiplyScalar(1.41);
    walker.root.position.set(0,.22,-.56);
    walker.root.rotation.y=-.23;
    dock.add(walker.root);
  }
  function station(group,id) {
    const rig=metalwork(),r=id==='dock'?3.26:2.33;
    shade(group,r*3.4,r*3.4);
    rig.rod(dark,[0,0,0],[0,.19,0],r,r-.1,36);
    rig.rod(steel,[0,.19,0],[0,.205,0],r-.17,r-.21,36);
    rig.put(id==='dock'?strip:mint,new THREE.TorusGeometry(r-.32,.023,6,60),[0,.212,0],[Math.PI/2,0,0]);
    for(const s of [-1,1]){
      const h=id==='dock'?6.54:3.71;
      rig.plate(dark,[s*(r-.37),h/2,-.85],[.32,h,.63]);
      rig.plate(brass,[s*(r-.36),h/2,-.51],[.14,h*.97,.09]);
      rig.rod(steel,[s*(r-.41),.2,.45],[s*(r-.41),h*.59,-.83],.11);
      for(const y of [.39,.64,1.09,h-.25]){
        rig.plate(cream,[s*(r-.365),y,-.85],[.45,.11,.72]);
      }
    }
    if(id==='dock'){
      dock=group;
      rig.plate(steel,[0,6.69,-.87],[6.4,.4,.9]);
      rig.plate(strip,[0,6.59,-.405],[5.72,.056,.05]);
      for(const s of [-1,1]){
        rig.line(dark,[[s*1.67,6.6,-.92],[s*1.99,5.1,-1.31],[s*2.35,3.5,-1.62],[s*2.77,3.32,-.86]],.079);
        rig.plate(brass,[s*2.56,5.68,-.22],[.11,1.74,1.58],[-.23,0,.26*s]);
        for(let i=0;i<6;i++)rig.plate(strip,[s*(1.1+.195*i),.231,1.44],[.083,.018,.33],[0,-.42,0]);
      }
      refit(kit);
    }else if(id==='archive'){
      for(let i=-2;i<=2;i++){
        const y=1.35+(2-Math.abs(i))*.19;
        rig.plate(glass,[i*.64,y,-.6+.09*i*i],[.6,2*y-.42,.34],[0,-.19*i,0]);
        for(let j=0;j<8;j++)rig.plate((j+i)%3?steel:mint,[i*.64,.72+j*.242,-.39+.09*i*i],[.44,.047,.047],[0,-.19*i,0]);
      }
      rig.plate(dark,[0,.59,1.08],[2,.94,.68]);
      rig.plate(mint,[0,1.1,1.1],[1.89,.051,.54],[.26,0,0]);
      const relic=status.clone();relic.position.set(0,1.66,1.1);group.add(relic);
      modes.push(t=>{relic.rotation.y=t;});
    }else{
      rig.rod(steel,[0,.2,0],[0,1.06,0],.85,.32,18);
      rig.put(strip,new THREE.SphereGeometry(.27,24,16),[0,2.04,0]);
      for(let i=0;i<4;i++){
        const orbit=new THREE.Group(), orbitRig=metalwork(),radius=.68+.248*i;
        orbit.position.y=2.04;
        orbitRig.put(i===3?mint:brass,new THREE.TorusGeometry(radius,.017,6,64));
        orbitRig.put(i%2?cream:glass,new THREE.SphereGeometry(.09+i*.028,16,10),[radius,0,0]);
        finish(orbit,orbitRig,'Transit clock');
        group.add(orbit);
        modes.push(t=>orbit.rotation.set(.65+i*.53,i*.83+t*.16,(i%2?1:-1)*t*(.52-.08*i)));
      }
    }
    finish(group,rig,id);
  }
  // The last service car travels a circular guideway outside the playable deck.
  const line=metalwork();
  for(const r of [35.25,36.75])line.put(steel,new THREE.TorusGeometry(r,.155,6,144),[0,-.42,0],[Math.PI/2,0,0]);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20, x=36*Math.sin(a),z=36*Math.cos(a);
    line.plate(steel,[x,-.63,z],[.3,.24,2.89],[0,a,0]);
    if(i%2===0) line.rod(steel,[x,-16,z],[x,-.62,z],.56,.32,8);
    line.plate(strip,[x,-.31,z],[.25,.055,.34],[0,a,0]);
  }
  finish(scene,line,'Meridian orbital rail');
  const route=new THREE.Group();
  scene.add(route);
  const car=finish(route,passengerCar({brass,glass,strip,cream,steel}),'Car nine');
  car.position.set(36,1.18,0);
  return {
    station,refit,
    update(t,me) {
      route.rotation.y=-t*.121;
      for(const fn of modes)fn(t);
      walker?.tick?.(t);
      for (const {obj,mark} of marks) {
        if(!obj.visible)continue;
        const d=Math.hypot(me.x-mark.x,me.z-mark.z);
        obj.position.y=.91+.11*Math.sin(t*2.18+mark.x);
        obj.rotation.y=t*1.44;
        obj.scale.setScalar(d<5?1.4:.83);
        if(d<1.52){obj.visible=false;onFind?.(mark.id);}
      }
    },
    dispose(){walker?.dispose();}
  };
}
