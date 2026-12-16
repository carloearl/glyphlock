import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { CONTENT_ID } from './release';

export function loadTerrainSurface(renderer, material) {
  let alive = true;
  const loader = new KTX2Loader().setTranscoderPath('/textures/basis/').detectSupport(renderer);
  loader.load(
    '/textures/regolith.ktx2?v=' + CONTENT_ID,
    (map) => {
      if (!alive) {
        map.dispose();
        return;
      }
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(70, 70);
      map.colorSpace = THREE.SRGBColorSpace;
      material.map?.dispose();
      material.map = map;
      material.needsUpdate = true;
      loader.dispose();
    },
    undefined,
    () => loader.dispose(),
  );
  // Ground relief: a CC0 rocky-soil scan (ambientCG Ground054) as a tiled normal map, so
  // light picks out pebbles and ruts instead of a flat painted floor.
  new THREE.TextureLoader().load('/textures/ground-detail.webp?v=' + CONTENT_ID, (normal) => {
    if (!alive) {
      normal.dispose();
      return;
    }
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(140, 140);
    normal.colorSpace = THREE.NoColorSpace;
    normal.anisotropy = Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() || 1);
    material.normalMap?.dispose();
    material.normalMap = normal;
    material.normalScale.set(1.35, 1.35);
    material.needsUpdate = true;
  });
  return () => {
    alive = false;
    loader.dispose();
  };
}

// Fog density increases below the ridge line. The same PBR fog pass covers
// instanced scenery, skinned enemies and moving debris.
export function enableHeightFog() {
  const c = THREE.ShaderChunk;
  if (c.fog_pars_vertex.includes('eclipseHeight')) return;
  c.fog_pars_vertex += '\n#ifdef USE_FOG\n varying float eclipseHeight;\n#endif';
  c.fog_pars_fragment += '\n#ifdef USE_FOG\n varying float eclipseHeight;\n#endif';
  c.fog_vertex +=
    '\n#ifdef USE_FOG\n eclipseHeight=cameraPosition.y+dot(mvPosition.xyz,viewMatrix[1].xyz);\n#endif';
  c.fog_fragment = c.fog_fragment.replace(
    'gl_FragColor.rgb = mix',
    'fogFactor=1.0-(1.0-fogFactor)*exp(-0.008*max(0.0,vFogDepth-4.0)*exp(-0.18*max(0.0,eclipseHeight))); gl_FragColor.rgb = mix',
  );
}
