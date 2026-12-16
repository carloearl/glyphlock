import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, SelectiveBloomEffect, SMAAEffect, SMAAPreset, FXAAEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, ChromaticAberrationEffect, SSAOEffect, NormalPass } from 'postprocessing';

export const QUALITY_TIERS = ['low', 'medium', 'high'];
const STORAGE_KEY = 'eclipse-quality';

export function savedQuality() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return QUALITY_TIERS.includes(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveQuality(value) {
  try {
    if (value === 'auto') window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable */
  }
}

export function detectQuality(renderer, mobile) {
  if (!mobile) return 'high';
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || '';
  } catch {
    gpu = '';
  }
  const memory = ('deviceMemory' in navigator ? Number(navigator.deviceMemory) : 4);
  const cores = navigator.hardwareConcurrency || 4;
  const weakGpu = /Mali-(4\d\d|T\d+|G31|G51|G52|G57)|Adreno \(TM\) ([3-5]\d\d|6[0-1]\d)|PowerVR|SGX/i.test(gpu);
  if (weakGpu || memory <= 2 || cores <= 4) return 'low';
  const strongGpu = /Adreno \(TM\) (7\d\d|8\d\d)|Mali-G(7[1-9]|7\d\d|9\d\d)|Immortalis|Xclipse|Apple/i.test(gpu);
  if (strongGpu && memory >= 6) return 'high';
  return 'medium';
}

export function pixelCapFor(tier, mobile) {
  const dpr = window.devicePixelRatio || 1;
  if (tier === 'low') return Math.min(dpr, 1);
  if (tier === 'medium') return Math.min(dpr, 1.25);
  return Math.min(dpr, mobile ? 1.5 : 2);
}

/** Sun shadow map size per tier. Phones keep shadows on, just at a lower resolution. */
export function shadowSizeFor(tier, mobile) {
  if (tier === 'low') return 512;
  if (tier === 'medium') return 1024;
  return mobile ? 1536 : 2048;
}

export function createComposer(renderer, scene, camera, tier) {
  // Every tier, phones included, gets the cinematic finish: glow on lights and muzzle fire,
  // filmic tone, a touch more contrast and colour, and a soft vignette. Low phones skip
  // ambient occlusion and colour fringing and use the cheapest edge smoothing.
  renderer.toneMapping = THREE.NoToneMapping;
  const low = tier === 'low';
  const composer = new EffectComposer(renderer, {frameBufferType: THREE.HalfFloatType});
  composer.addPass(new RenderPass(scene,camera));
  if (tier === 'high') {
    const normals = new NormalPass(scene,camera,{resolutionScale:0.5});
    composer.addPass(normals);
    composer.addPass(new EffectPass(camera,new SSAOEffect(camera,normals.texture,{samples:8,rings:3,radius:.07,intensity:1.1})));
  }
  const bloom = new SelectiveBloomEffect(scene,camera,{intensity:low?.8:.85,luminanceThreshold:.28,luminanceSmoothing:.18,mipmapBlur:true,radius:.72,resolutionScale:low?.35:.5});
  bloom.ignoreBackground=true;
  const grade=[
    new ToneMappingEffect({mode:ToneMappingMode.ACES_FILMIC}),
    new BrightnessContrastEffect({brightness:.0,contrast:.14}),
    new HueSaturationEffect({saturation:.12}),
    new VignetteEffect({darkness:low?.3:.34,offset:.28}),
  ];
  if (low) {
    composer.addPass(new EffectPass(camera,bloom,...grade));
    composer.addPass(new EffectPass(camera,new FXAAEffect()));
  } else {
    composer.addPass(new EffectPass(camera,bloom));
    composer.addPass(new EffectPass(camera,new SMAAEffect({preset:tier==='high'?SMAAPreset.HIGH:SMAAPreset.MEDIUM})));
    composer.addPass(new EffectPass(camera,new ChromaticAberrationEffect({offset:new THREE.Vector2(.00035,.0002),radialModulation:true,modulationOffset:.25}),...grade));
  }
  // Membership updates on scene changes, including newly equipped guns and wave enemies.
  let untilRefresh=0;
  return {
    setSize(w,h){composer.setSize(w,h,false)},
    render(dt){
      untilRefresh-=dt;
      if(untilRefresh<=0){
        untilRefresh=.35;
        const candidates=[];
        scene.traverseVisible(o=>{
          if(!o.material)return;
          const mats=Array.isArray(o.material)?o.material:[o.material];
          if(o.userData.bloom || mats.some(m=>m.emissive?.getHex()>0 && m.emissiveIntensity>=.8))candidates.push(o);
        });
        bloom.selection.set(candidates);
      }
      composer.render(dt);
    },
    dispose(){bloom.selection.clear();composer.dispose()}
  };
}
