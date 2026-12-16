import * as THREE from 'three';
import { hull, metalwork } from '../hardSurface';
import { addJetFlames, addRim } from '../heroFinish';

export function exhaustFalloff() {
  const c=document.createElement('canvas');c.width=64;c.height=128;
  const g=c.getContext('2d');
  g.scale(32,64);const light=g.createRadialGradient(1,1,0,1,1,1);
  light.addColorStop(0,'rgba(255,255,255,.92)');light.addColorStop(.22,'rgba(255,255,255,.48)');
  light.addColorStop(.62,'rgba(255,255,255,.12)');light.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=light;g.fillRect(0,0,2,2);
  return new THREE.CanvasTexture(c);
}

export function makeBike(falloff,color,motor=0,cell=0,gyro=0) {
  // Slipjack interceptor: a jet motorcycle. One narrow body on the centre line with a long
  // nose, a raised tail seat, a rider tucked over the tank, hover rings where the wheels
  // would be, and two jet nozzles under the tail. Front is -z, rear is +z.
  const group=new THREE.Group();group.rotation.order='YXZ';
  const rig=metalwork();
  const paint=new THREE.MeshStandardMaterial({color:new THREE.Color(color).lerp(new THREE.Color(0x626a73),.38),metalness:.47,roughness:.36});
  const ceramic=new THREE.MeshStandardMaterial({color:0x353b42,metalness:.25,roughness:.72});
  const alloy=new THREE.MeshStandardMaterial({color:0x4e5b62,metalness:.45,roughness:.55});
  const suit=new THREE.MeshStandardMaterial({color:0x30343d,metalness:.22,roughness:.68});
  const glass=new THREE.MeshStandardMaterial({color:0x3d6c72,metalness:.55,roughness:.18,transparent:true,opacity:.82});
  const lens=new THREE.MeshBasicMaterial({color:new THREE.Color(color).lerp(new THREE.Color(0xffedd3),.56)});
  const heatShield=new THREE.MeshStandardMaterial({color:0x827465,metalness:.74,roughness:.43});
  const darkFastener=new THREE.MeshStandardMaterial({color:0x1f2528,metalness:.63,roughness:.48});
  const ring=new THREE.MeshBasicMaterial({color:new THREE.Color(color).lerp(new THREE.Color(0xffffff),.35)});

  // Main body: long pointed nose, fairing, fuel tank, dipped seat, tail that kicks up.
  rig.put(ceramic,hull([[-2.42,.02,-.02,.03],[-2.05,.12,-.10,.14],[-1.55,.23,-.20,.30],[-1.05,.28,-.26,.38],
    [-.50,.30,-.30,.40],[-.05,.25,-.28,.25],[.45,.22,-.24,.30],[.95,.18,-.16,.42],[1.30,.10,-.06,.40],[1.42,.04,.08,.34]]));
  // Painted upper fairing and tank, and the painted tail cowl.
  rig.put(paint,hull([[-2.36,.025,.0,.05],[-2.00,.125,.0,.16],[-1.52,.235,.02,.32],[-1.02,.285,.05,.40],[-.52,.305,.08,.42],[-.20,.26,.06,.30]]),[0,.005,0]);
  rig.put(paint,hull([[.38,.205,.10,.32],[.92,.185,.14,.44],[1.30,.105,.16,.42],[1.43,.045,.18,.36]]),[0,.005,0]);
  // Seat pad and belly pan.
  rig.put(suit,hull([[-.32,.18,.18,.24],[.10,.21,.20,.30],[.55,.18,.24,.36],[.80,.12,.30,.40]]));
  rig.put(alloy,hull([[-1.05,.12,-.46,-.20],[-.55,.20,-.52,-.22],[.15,.19,-.50,-.22],[.55,.12,-.40,-.20]]));
  // Swept windscreen over the bars.
  rig.put(glass,hull([[-1.48,.17,.30,.34],[-1.25,.20,.34,.50],[-1.02,.19,.38,.58]]));
  // Headlight and chin fin.
  rig.rod(lens,[0,.03,-2.44],[0,.03,-2.40],.035,.035,12);
  rig.put(ceramic,hull([[-2.10,.02,-.24,-.10],[-1.70,.03,-.36,-.14],[-1.30,.02,-.34,-.20]]));
  // Hover rings where the wheels would be, each with a glowing inner disc.
  for(const [z,r] of [[-1.62,.36],[.98,.40]]){
    rig.put(alloy,new THREE.TorusGeometry(r,.075,10,32),[0,-.30,z],[0,Math.PI/2,0]);
    rig.put(ring,new THREE.TorusGeometry(r-.06,.02,6,32),[0,-.30,z],[0,Math.PI/2,0]);
    rig.rod(ceramic,[-.08,-.30,z],[.08,-.30,z],.11,.11,14);
  }
  const nozzles=[[-.22,.02,1.57],[.22,.02,1.57]];
  for(const s of [-1,1]){
    const P=(x,y,z)=>[s*x,y,z];
    // Front fork, rear swingarm, handlebars and grips.
    rig.rod(alloy,P(.13,.18,-1.30),P(.13,-.30,-1.62),.045,.04);
    rig.rod(alloy,P(.14,-.24,.15),P(.13,-.30,.98),.05,.04);
    rig.rod(alloy,P(.06,.44,-1.06),P(.36,.47,-1.02),.025,.025);
    rig.rod(suit,P(.36,.47,-1.02),P(.46,.47,-1.00),.035,.035);
    // Twin jet nozzles under the tail.
    rig.rod(alloy,P(.20,-.02,.88),P(.22,.02,1.50),.10,.12,16);
    rig.rod(suit,P(.22,.02,1.49),P(.22,.02,1.56),.10,.10,16);
    rig.rod(lens,P(.22,.02,1.555),P(.22,.02,1.565),.07,.07,16);
    // Running-light strips along the fairing and tail.
    rig.rod(lens,P(.255,.05,-1.75),P(.30,.10,-.70),.012,.012);
    rig.rod(lens,P(.19,.30,.55),P(.14,.33,1.20),.010,.010);
    // Intake ducting, suspension links, ceramic heat shields and fasteners.
    rig.plate(heatShield,P(.31,-.11,1.05),[.071,.23,.67],[.03,s*.06,s*.08],.04);
    rig.plate(darkFastener,P(.28,.05,-1.27),[.073,.16,.48],[0,s*.12,0],.025);
    for (let vane=0;vane<4;vane+=1) {
      rig.plate(alloy,P(.322,.057,-1.45+vane*.106),[.035,.12,.027],[.22,0,0],.006);
    }
    for (const z of [.78,1.25]) {
      rig.rod(darkFastener,P(.341,-.10,z),P(.35,-.10,z),.023,.023,6);
    }
    rig.rod(heatShield,P(.22,-.21,-1.61),P(.15,.05,-1.04),.026,.026,10);
    if (motor > 0) {
      const z = 1.43 + motor*.05;
      rig.rod(heatShield,P(.39,-.12,.82),P(.45,-.12,z),.092,.08,16);
      rig.rod(darkFastener,P(.45,-.12,z),P(.45,-.12,z+.065),.083,.083,16);
      rig.rod(lens,P(.45,-.12,z+.065),P(.45,-.12,z+.078),.052,.052,16);
      nozzles.push(P(.45,-.12,z+.08));
    }
    // The waist fairing, ceramic expansion joints and swept stabilizers
    // stay with the tilting body. A light strip marks each installed cell.
    rig.plate(paint,P(.365,.04,.89),[.12,.18,.87],[.08,s*.22,s*.29],.042);
    rig.plate(alloy,P(.407,.02,1.12),[.07,.12,.56],[.11,s*.21,s*.27],.02);
    rig.plate(ceramic,P(.36,.11,.68),[.16,.09,.64],[.04,s*.15,s*.14],.018);
    rig.plate(paint,P(.47,.13,1.0),[.19+gyro*.058,.045,.72],[-.2,s*.27,s*.44],.02);
    rig.plate(lens,P(.52+gyro*.022,.21,1.34),[.14+gyro*.044,.036,.038],[0,0,s*.44],.014);
    for (let i=0; i<cell; i++) rig.plate(ring,P(.44,.155,.62+i*.12),[.046,.036,.071],[.03,0,0]);
    for (let i=0; i<motor; i++) {
      rig.put(heatShield,new THREE.TorusGeometry(.094,.012,5,16),P(.45,-.12,1.28+i*.08));
    }
    rig.plate(paint,P(.204,.704,-.43),[.16,.16,.24],[.22,s*-.18,s*-.44],.065);
    rig.plate(ceramic,P(.249,.60,-.62),[.155,.14,.18],[.21,0,0],.05);
    // Rider: knees tucked against the tank, boots on the rear pegs, hands on the grips.
    rig.rod(suit,P(.17,.40,.12),P(.27,.24,-.36),.11,.09);
    rig.rod(ceramic,P(.27,.24,-.36),P(.25,-.04,.14),.085,.065);
    rig.plate(suit,P(.25,-.08,.24),[.12,.10,.24],[-.10,0,0],.04);
    rig.rod(suit,P(.18,.70,-.42),P(.30,.54,-.74),.08,.065);
    rig.rod(suit,P(.30,.54,-.74),P(.40,.48,-1.00),.06,.05);
  }
  // Rider's back, low over the tank, and helmet.
  const shell=(mat,pos,size,rot=0)=>rig.put(mat,new THREE.SphereGeometry(1,16,10),pos,[rot,0,0],size);
  shell(suit,[0,.55,-.12],[.23,.34,.20],-1.05);
  rig.put(ceramic,hull([[-.48,.09,.58,.66],[-.20,.15,.60,.78],[.10,.12,.50,.68],[.22,.05,.44,.52]]),[0,0,0],[.15,0,0]);
  shell(paint,[0,.80,-.64],[.17,.17,.21],-.35);
  shell(glass,[0,.79,-.76],[.15,.10,.12],-.35);
  for (let i=0;i<4;i++) {
    rig.plate(i===0 ? paint : alloy,[0,.78-i*.046,-.34+i*.123],[.32-i*.029,.061,.14],[.36,0,0],.027);
  }
  rig.plate(lens,[0,.86,-.456],[.17,.026,.032],[.27,0,0],.01);
  const tilt=rig.finish('Slipjack interceptor');group.add(tilt);
  // Ship look: glossy clear-coated paint, dark carbon fairings, a faint cool rim on the edges,
  // running lights that bloom, and twin jet flames out of the back (heroFinish.js).
  paint.metalness=.7;paint.roughness=.26;paint.envMapIntensity=1.3;addRim(paint,{color:0x9fe0ff,strength:.22,power:3.2});
  ceramic.color.set(0x23272d);ceramic.metalness=.55;ceramic.roughness=.38;addRim(ceramic,{color:0x9fe0ff,strength:.16,power:3.2});
  alloy.metalness=.88;alloy.roughness=.28;alloy.envMapIntensity=1.3;
  suit.roughness=.5;addRim(suit,{color:0x9fe0ff,strength:.12,power:3.2});
  glass.roughness=.15;glass.metalness=.48;
  tilt.traverse(o=>{if(o.isMesh&&(o.material===lens||o.material===ring))o.userData.bloom=true;});
  const flames=addJetFlames(tilt,nozzles,{core:new THREE.Color(color).lerp(new THREE.Color(0xffffff),.65).getHex(),outer:0xff6a1e});
  flames.update(0,false,.6);
  const glowMat=new THREE.MeshBasicMaterial({map:falloff,color,transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false});
  const under=new THREE.Mesh(new THREE.PlaneGeometry(1.0,3.8).rotateX(-Math.PI/2),glowMat);
  under.position.set(0,-.70,-.3);tilt.add(under);
  return {group,tilt,under,glowMat,flames,dispose(){
    flames.dispose();
    tilt.traverse(o=>o.geometry?.dispose());
    [paint,ceramic,alloy,suit,glass,lens,ring,heatShield,darkFastener,glowMat].forEach(m=>m.dispose());
  }};
}
