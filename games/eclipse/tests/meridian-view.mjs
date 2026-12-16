import * as THREE from 'three';
import { mountHub } from '../src/game/hub/hubScene.js';
import { preloadAssets } from '../src/game/assets.js';

// Test the actual scene and its postprocessing with the camera facing away
// from the core by the Exchange, where black or white clipping is obvious.
export async function capture(quality) {
  await preloadAssets();
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({canvas, antialias:quality !== 'low', preserveDrawingBuffer:true});
  renderer.setSize(720,424);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const engine = {canvas, renderer, quality, mobile:quality === 'low'};
  const drawn = renderer.render.bind(renderer);
  let skyline;
  renderer.render = (scene, camera) => {
    skyline ||= scene.getObjectByName('Meridian skyline');
    drawn(scene,camera);
  };
  const view = mountHub(engine);
  try {
    await new Promise((resolve, reject) => {
      const limit = setTimeout(() => reject(Error('Texture loading timed out')), 20000);
      THREE.DefaultLoadingManager.onLoad = () => { clearTimeout(limit); resolve(); };
    });
    view.update(.016);
    const tower = canvas.toDataURL('image/jpeg',.92);
    view.look(view.pose().yaw - .96,.093);
    view.update(.016);
    const exchange = canvas.toDataURL('image/jpeg',.92);
    const probe = document.createElement('canvas');
    probe.width = canvas.width;
    probe.height = canvas.height;
    const ctx = probe.getContext('2d');
    function read(y,h) {
      ctx.drawImage(canvas,0,0);
      return ctx.getImageData(50,y,620,h).data;
    }
    const floor = read(295,114);
    let clipped = 0;
    const colors = new Set();
    for(let i=0;i<floor.length;i+=4) {
      const luma = Math.round((floor[i]+2*floor[i+1]+floor[i+2])/4);
      if (luma < 9 || luma > 245) clipped++;
      colors.add(luma);
    }
    if (!skyline || !skyline.instanceMatrix.array.every(Number.isFinite)) throw Error('Invalid skyline transform');
    const before = read(84,128);
    skyline.visible = false;
    view.update(0);
    const after = read(84,128);
    let changed = 0;
    for(let i=0;i<before.length;i+=4) if(Math.abs(before[i+1]-after[i+1])>6) changed++;
    return { clipped:clipped*4/floor.length, shades:colors.size, buildings:changed*4/before.length, tower, exchange };
  } finally {
    THREE.DefaultLoadingManager.onLoad = undefined;
    view.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
}
