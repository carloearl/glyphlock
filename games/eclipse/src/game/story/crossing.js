import * as THREE from 'three';
import { groundHeight } from '../world';
import { loadProgress, saveProgress } from '../progression';
import { metalwork } from '../hardSurface';
import { markModel, passengerCar } from '../hub/towerLife';
import { recoverMark, orderFor, MARKS, CASES } from './signals.mjs';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function bearing(e,target){
  const a=Math.atan2(e.pos.x-target.x,e.pos.z-target.z)-e.yaw;
  return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(4*a/Math.PI)%8+8)%8]+' '+Math.round(distance(e.pos,target))+' m';
}
// Find an open floor patch near the desired location, keeping each stop
// outside cover and away from the pickup, receiver and previous stops.
function plot(e,taken,x,z){
  const options=[];
  for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
    if(Math.hypot(i,j)>19)continue;
    const free=Math.min(...e.obstacles.map(o=>Math.hypot(o.x-i,o.z-j)-o.r),...taken.map(p=>Math.hypot(p.x-i,p.z-j)-3));
    options.push({x:i,z:j,cost:Math.hypot(i-x,j-z)+100*Math.max(0,2.3-free)});
  }
  options.sort((a,b)=>a.cost-b.cost);
  const p=options[0];
  taken.push(p);
  return new THREE.Vector3(p.x,groundHeight(p.x,p.z),p.z);
}

export function createCrossing(e,parent,world,pads) {
  const scene=new THREE.Group(), resources=[];
  parent.add(scene);
  const keep=obj=>{resources.push(obj);return obj;};
  const past=loadProgress(), choice=past.partyExpedition?.story?.choice, order=orderFor(past);
  const taken=[...pads.map(p=>p.node.position),e.pos.clone()];
  const secret=markModel(keep), id='field'+world;
  secret.position.copy(plot(e,taken,world%2===0?-14:14,10));
  secret.position.y+=1.15;
  secret.visible=!past.meridian?.marks?.[id];
  scene.add(secret);
  const quiz=world===2||world===3, timed=world===1||world===4;
  const labels=[
    ['CIRCUIT  /  01','CIRCUIT  /  02'],
    ['08 · 14 t','09 · 17 t','10 · 14 t'],
    ['A · 1.0 / 1.0','C · 0.8 / 0.8','B · 0.9 / 1.2'],
    ['CELL  /  01','CELL  /  02'],
    ['LOCK  /  01','LOCK  /  02']
  ][world-1];
  const limit=(world===1?19+(choice==='tovan'?6:0):11+(choice==='rill'?4:0))*(order==='courier'?1.5:1);
  const lit=keep(new THREE.MeshBasicMaterial({color:0x66edf0,toneMapped:false}));
  const dark=keep(new THREE.MeshStandardMaterial({color:0x223142,roughness:.45,metalness:.52}));
  const steel=keep(new THREE.MeshStandardMaterial({color:0x677985,metalness:.55,roughness:.47}));
  const brass=keep(new THREE.MeshStandardMaterial({color:0xb36836,metalness:.51,roughness:.54}));
  const strip=keep(new THREE.MeshBasicMaterial({color:0xffc07a}));
  const rig=metalwork(), receiver=pads[1].node;
  // The last objective brings a carriage over the player's head. Other
  // assignments end at the actual rail hardware named in the HUD.
  let car=null;
  if(world===5){
    const body=passengerCar({brass,glass:dark,strip,cream:steel,steel});
    car=body.finish('Last passenger service');
    car.children.forEach(o=>{if(o instanceof THREE.Mesh)keep(o.geometry);});
    car.position.set(48,7.93,0);
    car.rotation.y=-Math.PI/2;
    receiver.add(car);
    for(const s of [-1,1]){
      rig.plate(steel,[0,6.32,s*.7],[110,.35,.22]);
      rig.plate(strip,[0,6.29,s*.83],[110,.044,.04]);
      for(let i=-5;i<=5;i++){
        const x=i*10+5;
        rig.rod(dark,[x,-6,s*1.4],[x,6.2,s*.7],.135,.09,8);
        rig.plate(brass,[x,6.05,0],[.36,.24,2.1]);
      }
    }
  } else if(world===4) {
    rig.rod(dark,[0,-.14,0],[0,.068,0],1.41,1.41,16);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,x=Math.sin(a),z=Math.cos(a);
      rig.rod(brass,[x*.46,.08,z*.46],[x*1.31,.08,z*1.31],.044);
      rig.plate(strip,[x*1.41,.117,z*1.41],[.32,.055,.056],[0,a,0]);
    }
    rig.put(steel,new THREE.TorusGeometry(1.44,.092,6,36),[0,.054,0],[Math.PI/2,0,0]);
  } else {
    const h=world===2?2.3:4.15;
    for(const s of [-1,1]){
      rig.rod(steel,[s*.92,-.27,-1],[s*.52,h,-1],.115,.084,8);
      rig.plate(brass,[s*.73,1.08,-1],[.33,.68,.29],[0,0,s*.093]);
      for(let i=0;i<5;i++)rig.plate(strip,[s*.73,.91+i*.084,-.84],[.226,.027,.03]);
    }
    if(world===2){
      rig.plate(dark,[0,1.9,-1],[1.56,.9,.19]);
      for(let j=0;j<5;j++)rig.plate(strip,[-.23+.05*j,2.17-j*.13,-.89],[.83+.08*j,.028,.018]);
    }else{
      for(let i=0;i<4;i++)rig.rod(brass,[-.74,2.16+i*.49,-1],[.74,2.56+i*.49,-1],.04);
      rig.put(steel,new THREE.SphereGeometry(.99,22,8,0,Math.PI*2,0,1.22),[0,4.13,-1],[2.11,0,0],[1,.47,1]);
      rig.rod(strip,[0,4,-1],[0,4.63,-.1],.046);
    }
  }
  const station=rig.finish(CASES[world-1].place+' receiver');
  station.children.forEach(o=>{if(o instanceof THREE.Mesh)keep(o.geometry);});
  receiver.add(station);
  const rim=keep(new THREE.TorusGeometry(1.88,.066,6,48));
  const base=keep(new THREE.CylinderGeometry(1.85,2,.18,16));
  const bar=keep(new THREE.BoxGeometry(.12,1,.12));
  const nodes=labels.map((label,i)=>{
    const g=new THREE.Group();
    g.position.copy(plot(e,taken,quiz?[-10,0,10][i]:i?8:-8,quiz?6:4+i*3));
    g.name=label;
    const circle=new THREE.Mesh(rim,lit);
    circle.rotation.x=-Math.PI/2;
    circle.position.y=.17;
    g.add(new THREE.Mesh(base,dark),circle);
    const meters=new THREE.Group();
    for(let j=-3;j<4;j++){
      const mast=new THREE.Mesh(bar,lit);
      mast.position.set(j*.23,.81,0);
      meters.add(mast);
    }
    g.add(meters);
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=96;
    const c=canvas.getContext('2d');
    c.fillStyle='#04151cf0';c.fillRect(0,0,512,96);
    c.fillStyle='#90f9f8';c.fillRect(0,92,512,4);
    c.textAlign='center';c.font='bold 47px monospace';c.fillText(label,256,65);
    const map=keep(new THREE.CanvasTexture(canvas));
    map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Sprite(keep(new THREE.SpriteMaterial({map,depthWrite:false,toneMapped:false})));
    sign.position.y=world===5?4:2.6;
    sign.scale.set(4.15,.78,1);
    g.add(sign);
    g.visible=false;
    scene.add(g);
    return {g,meters,sign};
  });
  const answer=world===2?1:2,steps=quiz?1:2;
  let active=false,index=0,hold=0,remaining=limit,reject=-1,clock=0;
  const say=text=>e.fx('note',{text});
  function refresh(){
    nodes.forEach(({g},i)=>{g.visible=active&&(quiz||index===i);});
  }
  function start(){
    active=true;
    refresh();
    if(order==='medic')e.health=Math.min(e.maxHealth,e.health+28);
    say(CASES[world-1].brief);
  }
  function needPilot(){return world===5&&e.titan?.hull>0&&!e.titan.piloted;}
  function update(dt) {
    clock+=dt;
    if(secret.visible){
      secret.rotation.y=clock*1.36;
      if(distance(e.pos,secret.position)<1.7){
        secret.visible=false;
        const p=loadProgress(),next=recoverMark(p,id);
        if(next!==p){
          saveProgress(next);
          say(MARKS.find(m=>m.id===id).name+' · Fare recovered');
          e.sfx.ability();
        }
      }
    }
    if(car&&receiver.visible)car.position.x=Math.max(0,car.position.x-dt*17);
    if(!active)return;
    if(timed&&(world===4||index>0)){
      remaining-=dt;
      if(remaining<=0){
        hold=0;index=0;remaining=limit;refresh();
        say(world===4?'Reserve online · Return to cell 01':'Pulse lost · Restart at circuit 01');
        return;
      }
    }
    let contact=-1;
    nodes.forEach(({g,meters,sign},i)=>{
      if(!g.visible)return;
      const d=distance(e.pos,g.position);
      if(d<(world===5?2.35:1.9))contact=i;
      const scale=Math.max(.72,d/14);
      sign.scale.set(4.15*scale,.78*scale,1);
      meters.rotation.y=e.yaw;
      const freq=i===1?.8:1;
      const phase=world===3&&i===answer?clock+.29*Math.sin(clock*2.9):clock/freq;
      meters.children.forEach((m,j)=>{
        m.scale.y=.35+.44*(1+Math.sin(phase*6.28+j*.86));
        m.position.y=.3+m.scale.y/2;
      });
    });
    if(reject!==contact)reject=-1;
    if(contact<0||needPilot()){hold=0;return;}
    if(quiz&&contact!==answer){
      if(reject!==contact)say(world===2?'Empty axle · Find the heavier car':'Exact loop · Compare the two intervals');
      reject=contact;hold=0;return;
    }
    hold+=dt;
    if(hold<duration())return;
    e.sfx.ability();
    e.spawnShock(nodes[contact].g.position,4,0x61ece6,true,.55);
    index++;hold=0;remaining=limit;
    if(index===steps){active=false;pads[1].node.visible=true;say('Line clear · Follow the amber beacon');}
    else say(world===1?'Brake pulse sent':world===4?'Battery charged':'First lock open');
    refresh();
  }
  function duration(){return world===5?(e.titan?.piloted?1.5:4):.78;}
  function clue(){return order==='signal'&&secret.visible?'Fare '+bearing(e,secret.position):'';}
  function info(){
    if(!active)return null;
    const target=nodes[index].g.position;
    const route=bearing(e,target), n=index+1, seconds=Math.ceil(remaining)+'s';
    const hint=[
      'Circuit 0'+n+' '+route+(index?' · '+seconds:''),
      '14 t empty · Find heavy scale '+bearing(e,nodes[1].g.position),
      'Find uneven breaths · Meters '+bearing(e,nodes[1].g.position),
      'Cell 0'+n+' '+route+' · '+seconds,
      needPilot()?'Board Titan '+bearing(e,e.titan.art.root.position):
        (e.titan?.piloted?'Hold lock ':'Manual override ')+n+' '+route
    ][world-1];
    return {title:CASES[world-1].title,hint,pct:hold/duration(),step:2+index,total:steps+2,clue:clue()};
  }
  return {start,update,info,clue,steps,secret,nodes,dispose(){
    car?.removeFromParent();station.removeFromParent();
    scene.removeFromParent(); resources.forEach(r=>r.dispose());
  }};
}
