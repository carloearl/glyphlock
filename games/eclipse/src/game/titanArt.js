import * as THREE from 'three';
import { hull, metalwork } from './hardSurface';
import { pbrSurface } from './story/materials';
import { finishTitan } from './heroFinish';

const liveries = {
  cairn: { coat: 0x52534a, trim: 0x73533b, id: '04', width: 1.26 },
  silt: { coat: 0x384b48, trim: 0x375853, id: '12', width: 0.81 },
  vesper: { coat: 0x343a46, trim: 0x53506d, id: '09', width: 0.98 },
  kiln: { coat: 0x573b31, trim: 0x5e4940, id: '27', width: 1.16 },
};
const finish = (name,color,metalness,roughness) => Object.assign(
  new THREE.MeshStandardMaterial({color,metalness,roughness}), {name}
);

function stencil(spec, id) {
  const c=document.createElement('canvas');c.width=512;c.height=192;
  const g=c.getContext('2d');
  g.fillStyle='#98948a';g.font='bold 100px sans-serif';g.fillText(id,8,108);
  g.fillRect(155,30,3,79);g.font='bold 29px monospace';
  g.fillText(spec.name.toUpperCase(),181,61);g.font='20px monospace';g.fillText('G L Y P H L O C K',182,94);
  g.fillStyle='#e7ac62';
  for(let x=12;x<479;x+=34){g.beginPath();g.moveTo(x,141);g.lineTo(x+11,141);g.lineTo(x+3,157);g.lineTo(x-8,157);g.fill();}
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
}

function landingGear(rig,m,side) {
  const s=side, yOff=s===1?.045:0, stride=s===1?-.12:.11;
  const P=(x,y,z)=>[s*x,y+yOff,z+stride];
  const hip=P(.56,2.34,-.10),knee=P(.88,1.42,.30),heel=P(.87,.45,-.20);
  rig.rod(m.joint,hip,knee,.22,.17);
  rig.put(m.dark,hull([[-.3,.15,-.14,.17],[-.07,.25,-.21,.21],[.26,.18,-.14,.11]]),P(.53,2.21,.094),[.24,0,-s*.28]);
  for(const dir of [-1,1]){
    rig.rod(m.steel,P(.57+dir*.177,2.21,.095),P(.82+dir*.177,1.6,.36),.058,.043);
    rig.rod(m.dark,P(.88+dir*.18,1.18,.33),P(.87+dir*.19,.51,.02),.089,.11);
    rig.plate(m.trim,P(.87+dir*.206,.77,.177),[.094,.495,.34],[.293,.06,0]);
  }
  for(let j=0;j<4;j++)rig.plate(m.steel,P(.875,.92-j*.075,.433-j*.028),[.215,.027,.045],[.31,0,0]);
  rig.put(m.coat,hull([[-.14,.22,-.19,.13],[.045,.285,-.18,.195],[.235,.21,-.08,.06]]),P(.88,.4,.066));
  rig.plate(m.lamp,P(.88,1.51,.843),[.112,.029,.025]);
  rig.rod(m.joint,knee,heel,.16,.12);
  // Load-bearing knee trunnion and pins are visible between floating armour shells.
  for(const [x,y,z,rad] of [[.56,2.34,-.10,.225],[.88,1.42,.30,.22],[.87,.45,-.20,.16]]) {
    rig.rod(m.dark,P(x-.22,y,z),P(x+.20,y,z),rad,rad,18);
    rig.rod(m.steel,P(x+.20,y,z),P(x+.24,y,z),rad*.72,rad*.72,16);
    rig.rod(m.trim,P(x+.24,y,z),P(x+.265,y,z),rad*.38,rad*.38,8);
  }
  rig.put(m.coat,hull([[-.32,.16,-.29,.19],[-.13,.26,-.4,.33],[.2,.255,-.31,.28],[.36,.13,-.13,.12]]),P(.73,1.94,.01),[-.24,0,-s*.21]);
  rig.put(m.trim,hull([[-.25,.12,-.25,.22],[.07,.26,-.27,.24],[.30,.18,-.20,.17],[.37,.08,-.11,.06]]),P(.87,1.45,.49));
  rig.put(m.coat,hull([[-.22,.13,-.27,.21],[-.06,.21,-.43,.31],[.24,.19,-.34,.26],[.32,.10,-.19,.08]]),P(.87,.98,.18),[.28,0,0]);
  for(const dx of [-.12,.12]){
    rig.rod(m.dark,P(.87+dx,.53,-.23),P(.87+dx,1.04,-.10),.08,.075);
    rig.rod(m.steel,P(.87+dx,1.02,-.11),P(.87+dx,1.37,.08),.048,.048);
  }
  rig.line(m.joint,[P(.54,2.37,-.24),P(.71,2.17,-.47),P(.88,1.77,-.28),P(.90,1.47,.03)],.045);
  rig.put(m.dark,hull([[-.46,.18,-.07,.10],[-.19,.27,-.09,.16],[.32,.29,-.09,.11],[.62,.20,-.075,.01]]),[s*.88,.095,stride]);
  for(const dx of [-.13,.13]){
    rig.put(m.coat,hull([[-.26,.105,-.07,.09],[-.06,.14,-.085,.15],[.43,.13,-.075,.045],[.60,.08,-.05,0]]),[s*(.88+dx),.19,stride]);
  }
  rig.plate(m.steel,P(.88,.76,.405),[.17,.036,.04]);
}

function shoulder(rig,m,side,frame) {
  const s=side;
  const P=(x,y,z)=>[s*x,y,z];
  rig.rod(m.dark,P(.50,2.88,-.16),P(1.14,2.88,-.16),.22,.27);
  rig.rod(m.steel,P(1.10,2.88,-.16),P(1.20,2.88,-.16),.21,.21,18);
  const wide=frame==='cairn'?1.24:frame==='silt'?.80:1;
  rig.put(m.coat,hull([[-.77,.21,-.15,.12],[-.47,.42,-.25,.29],[.18,.42,-.19,.26],[.48,.27,-.12,.10],[.55,.14,-.04,.05]]),P(1.03,3.14,-.04),[0,s*.09,s*-.10],[wide,1,1]);
  rig.put(m.trim,hull([[-.42,.095,-.085,.09],[.01,.115,-.09,.12],[.37,.07,-.06,.045]]),P(1.10,3.37,-.03),[0,s*.09,s*-.10]);
  for(let i=0;i<4;i++)rig.plate(m.dark,P(1.39,3.15,-.36+i*.13),[.035,.13,.055],[.37,0,0],.012);
  rig.rod(m.joint,P(1.17,2.85,0),P(1.25,2.37,.13),.14,.135);
  rig.rod(m.steel,P(1.17,2.70,-.11),P(1.27,2.42,-.08),.055);
  rig.rod(m.dark,P(1.08,2.37,.13),P(1.41,2.37,.13),.16,.16,14);
  rig.put(m.trim,hull([[-.36,.16,-.13,.12],[-.15,.23,-.20,.23],[.30,.20,-.16,.16],[.49,.13,-.10,.07]]),P(1.27,2.32,.29));
  rig.line(m.joint,[P(.91,3.13,-.54),P(1.27,2.88,-.55),P(1.38,2.60,-.19),P(1.26,2.41,.11)],.048);
}

function equipment(rig,m,frame,module) {
  for(const s of [-1,1]) {
    if(frame==='vesper'){
      // Two raked induction spines, with separate conductive bands and insulators.
      const x=s*.70;
      rig.rod(m.dark,[x,3.08,-.49],[x+s*.14,3.94,-.75],.15,.09);
      for(let i=0;i<5;i++){
        const a=i/6;
        const base=[x+s*(.047+.09*a),3.41+.47*a,-.60-.14*a];
        rig.rod(i===2?m.lamp:m.brass,base,[base[0]+s*.008,base[1]+.041,base[2]-.014],.173-.055*a,.17-.055*a,20);
      }
      rig.rod(m.steel,[x+s*.14,3.94,-.75],[x+s*.18,4.14,-.81],.041,.013);
    }else if(frame==='cairn'){
      rig.put(m.trim,hull([[-.79,.28,-.20,.16],[-.40,.37,-.26,.26],[.22,.34,-.24,.24],[.32,.29,-.17,.18]]),[s*1.05,3.58,-.12]);
      for(const dx of [-.14,.14])for(const dy of [-.105,.105]){
        const x=s*1.05+dx,y=3.58+dy;
        rig.rod(m.steel,[x,y,.19],[x,y,.228],.079,.080,12);
        rig.rod(m.dark,[x,y,.224],[x,y,.237],.058,.058,12);
      }
    }else if(frame==='silt'){
      rig.put(m.trim,hull([[-1.27,.045,-.05,.06],[-.70,.15,-.14,.26],[-.17,.23,-.14,.22],[.30,.11,-.09,.02]]),[s*1.02,3.29,-.22],[.18,-s*.30,-s*.38]);
      rig.rod(m.steel,[s*.65,3.18,-.56],[s*.77,3.89,-.90],.033,.012);
    }else{
      for(const dx of [0,.225]){
        const x=s*(.74+dx);
        rig.rod(m.dark,[x,2.87,-.63],[x,3.61,-.86],.13,.15);
        rig.rod(m.brass,[x,3.53,-.84],[x,3.63,-.87],.17,.16);
        rig.rod(m.dark,[x,3.62,-.866],[x,3.65,-.875],.116,.116);
      }
      for(let i=0;i<4;i++)rig.plate(m.brass,[s*1.12,2.99+i*.095,.36],[.30,.028,.052],[-.25,0,0],.009);
    }
    const x=s*.4;
    if(module==='fins'){
      for(let i=0;i<5;i++)rig.plate(m.steel,[x,2.79+i*.087,-.77],[.30,.032,.38],[-.18,0,0],.011);
    }else if(module==='plating'){
      rig.put(m.coat,hull([[-.39,.12,-.25,.30],[-.13,.21,-.33,.36],[.25,.14,-.23,.17]]),[s*.70,2.67,.25],[0,s*.20,0]);
    }else{
      rig.rod(m.brass,[s*1.01,.57,-.33],[s*1.04,1.24,-.04],.064,.048);
    }
  }
}

function armament(rig,m,mount) {
  const x=1.27, y=2.34;
  rig.put(m.coat,hull([[-.38,.19,-.13,.17],[-.10,.24,-.18,.19],[.50,.21,-.15,.13],[.69,.13,-.10,.07]]),[x,y,.48]);
  const barrels=mount==='fan'?[[0,.10],[-.13,-.08],[.13,-.08]]:mount==='spindle'?[[-.105,0],[.105,0]]:[[0,0]];
  for(const [dx,dy] of barrels){
    const bx=x+dx,by=y+dy;const end=mount==='prism'?2.16:mount==='fan'?1.56:1.88;
    rig.rod(m.dark,[bx,by,.90],[bx,by,end],.098,.071);
    rig.rod(m.steel,[bx,by,end-.16],[bx,by,end+.02],.105,.098);
    rig.rod(m.joint,[bx,by,end+.019],[bx,by,end+.025],.066,.066);
    if(mount==='prism')for(let j=0;j<4;j++)rig.rod(j===2?m.lamp:m.brass,[bx,by,1.16+j*.14],[bx,by,1.22+j*.14],.13,.13,16);
  }
  for(let j=0;j<4;j++)rig.plate(m.steel,[x,2.54,.42+j*.12],[.24,.03,.04],[-.24,0,0],.009);
  rig.put(m.dark,hull([[-.28,.11,-.14,.12],[-.04,.18,-.16,.17],[.32,.15,-.12,.07]]),[-1.27,2.26,.73]);
  rig.rod(m.steel,[-1.27,2.26,1.00],[-1.27,2.26,1.12],.088,.072);
}

function makeCockpit(m, config) {
  const rig = metalwork();
  for (const side of [-1, 1]) {
    const x = (value) => value * side;
    rig.plate(m.dark, [x(.54), -.38, -.65], [.48, .13, .42], [.18, 0, side * .12], .03);
    rig.rod(m.joint, [x(.64), -.46, -.56], [x(.66), .34, -.71], .055, .024);
    rig.plate(m.steel, [x(.46), -.329, -.71], [.14, .016, .15], [.19, 0, 0], .004);
    rig.plate(m.lamp, [x(.41), -.315, -.70], [.038, .008, .023], [.19, 0, 0], .002);
  }
  const canopy = rig.finish('Titan canopy');
  const mount = metalwork();
  mount.plate(m.trim, [.39, -.30, -.72], [.19, .105, .32], [0, 0, 0], .024);
  const offsets = config.mount === 'fan' ? [-.048, 0, .048] : config.mount === 'spindle' ? [-.04, .04] : [0];
  for (const offset of offsets) {
    const x = .39 + offset;
    mount.rod(m.dark, [x, -.287, -.76], [x, -.287, -1.19], .041, .025);
    mount.rod(m.steel, [x, -.287, -1.12], [x, -.287, -1.21], .031, .031);
  }
  canopy.add(mount.finish('Titan weapon mount'));
  return canopy;
}

function superstructure(rig,m,frame) {
  const broad=frame==='cairn' || frame==='kiln', scout=frame==='silt';
  rig.put(m.dark,hull([[-.29,.4,-.13,.12],[.21,.465,-.14,.09],[.56,.19,-.11,.015]]),[0,3.54,.031]);
  rig.put(m.lamp,hull([[.1,.402,-.036,.026],[.35,.344,-.053,.016],[.52,.218,-.046,.008]]),[0,3.347,.43]);
  for(const s of [-1,1]){
    const p=(x,y,z)=>[x*s,y,z];
    // Interlocking ribs beneath the cab, shoulder trusses and lifting eyes.
    for(let i=0;i<5;i++) rig.plate(i===0?m.trim:m.steel,p(.23+i*.005,2.46+i*.09,.555+i*.095),
        [.435,.066,.077],[-.33,0,s*-.14],.012);
    rig.rod(m.steel,p(.43,2.35,.32),p(.73,2.79,.57),.084,.058,10);
    rig.put(m.coat,hull([[-.26,.13,-.19,.11],[.11,.187,-.21,.16],[.32,.147,-.08,.025]]),
      p(.61,2.25,.33),[-.25,0,s*.32]);
    rig.line(m.joint,[p(.45,2.52,.31),p(.89,2.36,.58),p(1.03,2.84,.48)],.058);
    rig.line(m.brass,[p(.54,2.61,.34),p(.93,2.49,.54),p(1.10,2.92,.41)],.021);
    const crown = broad ? 3.72 : scout ? 3.36 : 3.53;
    const width=broad?.46:.31;
    rig.put(m.coat,hull([[-.88,width*.56,-.34,.04],[-.68,width,-.4,.17],[-.22,width,-.27,.23],
      [.12,width*.86,-.18,.12],[.31,width*.61,-.1,-.01]]),p(1.08,crown-.22,0),[0,s*-.1,s*-.15]);
    rig.plate(m.trim,p(1.105,crown-.251,.315),[width*1.22,.11,.045],[.3,0,s*-.155]);
    for(let i=0;i<5;i++){
      rig.plate(m.dark,p(1.11,crown-.048,-.22-i*.091),[width*1.38,.09,.05],[.21,0,s*-.149],.004);
      rig.rod(m.brass,p(1.055+i*.066,3.056,.51),p(1.055+i*.066,3.056,.544),.017,.018,6);
    }
    const h=scout?4.16:broad?3.99:4.33;
    rig.rod(m.dark,p(.82,3.26,-.80),p(.93,h,-.91),scout?.067:.14,scout?.057:.12,12);
    rig.rod(m.steel,p(.93,h,-.91),p(.94,h+.095,-.92),scout?.067:.137,scout?.067:.137,12);
    rig.rod(m.joint,p(.94,h+.095,-.92),p(.94,h+.101,-.92),scout?.046:.101,undefined,12);
    rig.put(m.brass,new THREE.TorusGeometry(.078,.018,6,14),p(1.18,crown-.046,.038),[0,Math.PI/2,0]);
    if (scout) {
      rig.plate(m.coat,p(1.32,3.52,-.54),[.135,.91,.31],[-.36,0,-s*.51]);
      rig.plate(m.lamp,p(1.46,3.79,-.471),[.048,.255,.033],[-.36,0,-s*.51]);
    }
    if(frame==='vesper'){
      for(let j=0;j<2;j++)rig.put(j?m.brass:m.lamp,new THREE.TorusGeometry(.64+j*.055,.014,6,42),
        p(.29,3.66,-.72),[.26,s*.47,s*.21]);
    }
    if(frame==='kiln') {
      for(let j=0;j<3;j++)rig.plate(m.lamp,p(1.37,2.17+j*.071,.689),[.156,.027,.058],[0,s*.047,s*.24]);
    }
    if(frame==='cairn') {
      rig.plate(m.coat,p(1.48,2.66,.2),[.22,.83,.55],[-.21,0,-s*.09]);
      rig.plate(m.trim,p(1.49,2.6,.495),[.194,.37,.052],[-.21,0,-s*.09]);
    }
  }
}

export function buildWalker(config,spec,finishKit) {
  const l={...liveries[config.frame],...finishKit};
  const m={coat:finish('Ceramic armour',l.coat,.14,.89), trim:finish('Secondary plate',l.trim,.28,.77),
    steel:finish('Machined steel',0x505a60,.46,.68),dark:finish('Cast frame',0x252a31,.34,.77),
    joint:finish('Rubber and recesses',0x202429,.16,.73),brass:finish('Heat-treated alloy',0xab8261,.65,.4),
    glass:finish('Smoked optic',0x17404b,.51,.19),
    lamp:new THREE.MeshStandardMaterial({name:'Signal lens',color:spec.color,emissive:spec.color,emissiveIntensity:.38,metalness:.30,roughness:.27})};
  const paint=pbrSurface('paint',.92,.92);
  paint.apply(m.coat,{normal:.24,rough:.85,metal:.66});
  paint.apply(m.trim,{normal:.17,rough:.75,metal:.63});
  const rig=metalwork(), legs=metalwork();
  rig.put(m.dark,hull([[-.69,.38,-.34,.11],[-.40,.62,-.36,.32],[.26,.68,-.26,.34],[.64,.37,-.16,.15]]),[0,2.56,0]);
  rig.rod(m.dark,[0,1.97,-.11],[0,2.44,-.11],.32,.40,16);
  for(let i=0;i<3;i++)rig.rod(m.trim,[0,2.04+i*.11,-.11],[0,2.09+i*.11,-.11],.36+i*.019,.36+i*.019,16);
  // A low, tapered pilot cell, like a strike aircraft's fuselage. The glass sits
  // proud of the armoured cheeks and beneath a separate brow.
  rig.put(m.coat,hull([[-.86,.35,-.28,.16],[-.55,.67,-.36,.34],[-.04,.76,-.32,.42],[.51,.68,-.21,.26],[.94,.38,-.13,.04],[1.07,.24,-.07,.0]]),[0,3.00,0]);
  rig.put(m.trim,hull([[-.50,.31,-.09,.12],[-.18,.46,-.12,.26],[.29,.44,-.06,.18],[.57,.27,-.06,.02]]),[0,3.38,-.03]);
  rig.put(m.glass,hull([[-.12,.38,-.10,.11],[.13,.49,-.12,.16],[.38,.45,-.13,.095],[.64,.28,-.10,-.016]]),[0,3.30,.29]);
  for(const s of [-1,1]){
    rig.put(m.coat,hull([[-.31,.12,-.13,.13],[.09,.14,-.14,.17],[.60,.09,-.13,.02],[.76,.04,-.07,0]]),[s*.48,3.20,.27],[0,-s*.22,s*.07]);
    rig.rod(m.dark,[s*.35,3.46,.31],[s*.27,3.25,.90],.030,.025);
    rig.put(m.trim,hull([[-.47,.18,-.12,.10],[-.16,.24,-.17,.12],[.33,.17,-.14,.03]]),[s*.59,2.80,.22]);
    rig.rod(m.dark,[s*.48,2.93,.73],[s*.48,2.93,.79],.089,.087,16);
    rig.rod(m.lamp,[s*.48,2.93,.79],[s*.48,2.93,.806],.054,.052,16);
    for(let j=0;j<5;j++)rig.plate(m.dark,[s*.59,3.22,-.53+j*.09],[.12,.055,.037],[.42,0,s*-.28],.01);
    landingGear(legs,m,s);shoulder(rig,m,s,config.frame);
  }
  if (config.frame === 'cairn' || config.frame === 'kiln') {
    const siege = config.frame === 'cairn';
    for (const side of [-1, 1]) {
      const cheek = hull([[-.48,.14,-.16,.08],[-.13,.23,-.22,.22],[.35,.19,-.17,.15],[.55,.095,-.09,.04]]);
      rig.put(m.coat, cheek, [side * .76, siege ? 2.8 : 2.62, .47], [0, -side * .21, side * .13]);
    }
  }
  equipment(rig,m,config.frame,config.module);
  armament(rig,m,config.mount);
  superstructure(rig,m,config.frame);
  // Let the upper body move without sliding the hydraulic feet.
  const root=new THREE.Group();
  root.name=spec.name;
  const upper=rig.finish('Pressure cabin');
  const feet=legs.finish('Hydraulic legs');
  const pivot=new THREE.Group();
  pivot.position.y=2.21;
  upper.position.y=-2.21;
  pivot.add(upper);
  root.add(feet,pivot);
  finishTitan(root,spec.color); // ship-style gloss, rim light and blooming lamps (heroFinish.js)
  const mark=stencil(spec,l.id);
  const badge=new THREE.Mesh(new THREE.PlaneGeometry(.61,.23),mark);
  badge.position.set(-1.02,3.16,.574);upper.add(badge);
  const scale=spec.height/3.60;root.scale.set(scale*l.width,scale,scale);
  const cockpit=makeCockpit(m,config);
  return {root,cockpit,tick(time){
    pivot.rotation.y=.073*Math.sin(time*.7);
    pivot.rotation.x=.019*Math.sin(time*1.7);
    pivot.position.y=2.21+.026*Math.sin(time*1.32);
    m.lamp.emissiveIntensity=.86+.14*Math.sin(time*2.1);
  },dispose(){
    for(const group of [root,cockpit]){group.removeFromParent();group.traverse(o=>o.geometry?.dispose());}
    paint.dispose();mark.map.dispose();mark.dispose();Object.values(m).forEach(mat=>mat.dispose());
  }};
}
