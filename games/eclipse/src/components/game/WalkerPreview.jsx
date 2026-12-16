import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { figure } from '@/game/hub/hubScene';
import { createTitanModel,loadTitan } from '@/game/titans';

export default function WalkerPreview({config=loadTitan(),pilot=null}) {
  const ref = useRef(null), stage = useRef(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const canvas = ref.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.23;
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.08,70);
    const room=new RoomEnvironment(), gen=new THREE.PMREMGenerator(renderer);
    const env=gen.fromScene(room,.04);
    room.dispose();gen.dispose();
    scene.environment=env.texture;
    scene.environmentIntensity=.83;
    function lamp(color,power,x,y,z) {
      const key=new THREE.DirectionalLight(color,power);
      key.position.set(x,y,z);scene.add(key);
    }
    lamp(0xffe4b1,3.7,4,6,4);lamp(0x62d5ff,4,-3,2,-3);lamp(0xff8551,2,4,4,-7);
    const wrap=new THREE.Group();
    scene.add(wrap);
    const state={view:null,angle:-.52,zoom:1};
    stage.current=state;
    const observer=new ResizeObserver(()=>{
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    });
    observer.observe(canvas);
    let frame=0,last=0;
    const draw=now=>{
      frame=requestAnimationFrame(draw);
      if (now-last<40 || !state.view || document.hidden) return;
      const unit=state.view;
      unit.update?.(Math.min(.12,(now-last)/1000));
      last=now;
      unit.tick?.(now/1000);
      wrap.rotation.y=state.angle;
      camera.position.set(0,.38,(4.9/Math.min(1,camera.aspect+0.05))/state.zoom);
      camera.lookAt(0,0,0);
      renderer.render(scene,camera);
    };
    draw(0);
    let drag=null;
    canvas.onpointerdown=ev=>{canvas.setPointerCapture(ev.pointerId);drag=ev.clientX;};
    canvas.onpointermove=ev=>{if(drag!=null){state.angle+=(ev.clientX-drag)*.013;drag=ev.clientX;}};
    canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null;};
    state.mount=unit=>{
      unit.update?.(0);
      unit.root.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(unit.root);
      const center=bounds.getCenter(new THREE.Vector3());
      const size=bounds.getSize(new THREE.Vector3());
      const scale=pilot?1.31:2.5/Math.max(size.y,size.x*.85);
      if(pilot)center.set(0,.94,0);
      unit.root.position.copy(center).negate();
      wrap.scale.setScalar(scale);
      wrap.add(unit.root);
      state.view=unit;
    };
    return ()=>{
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.onpointerdown=canvas.onpointermove=canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=null;
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      stage.current=null;
    };
  },[]);
  const {frame,mount,module,finish}=config;
  useEffect(()=>{
    if(!stage.current)return;
    const unit=pilot?figure(new THREE.Color(pilot).getHex()):createTitanModel({frame,mount,module,finish});
    stage.current.mount(unit);
    return ()=>unit.dispose();
  },[frame,mount,module,finish,pilot]);
  if(failed&&pilot)return null;
  return failed ? <img src={'/titans/'+frame+'.png'} alt={frame}/> : (
    <div className="walker-studio">
      <canvas ref={ref} aria-label={(pilot?"Operator":"Titan")+" preview. Drag to rotate."}/>
      <div className="walker-controls">
        <button type="button" aria-label="Rotate left" onClick={()=>{stage.current.angle-=.45;}}>↶</button>
        <button type="button" aria-label={pilot?"Zoom operator":"Zoom Titan"} onClick={()=>{const s=stage.current;s.zoom=s.zoom===1?1.44:1;}}>±</button>
        <button type="button" aria-label="Rotate right" onClick={()=>{stage.current.angle+=.45;}}>↷</button>
      </div>
    </div>
  );
}
