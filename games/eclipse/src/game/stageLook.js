import * as THREE from 'three';
import { createComposer } from './quality';
import { createSkyscape } from './skyscape';

/*
 * One look for every 3D view that is not the shooter itself (the Meridian Deck hub and
 * Skyline Sprint). It adds the same far sky as the worlds (ringed planet, capital ships,
 * orbital ring, fly-bys) and renders through the same post stack as the shooter: bloom,
 * ambient occlusion on high, anti-aliasing, film tone mapping and a soft vignette.
 * Phones use the cheaper edge filter and skip ambient occlusion.
 */
const LOOK = { sky: { glow: 0xffb070, zenith: 0x1a1846 } };

export function createStageLook(engine, scene, camera, { sunDir, follow = false, scale = 1 } = {}) {
  const renderer = engine.renderer;
  const mobile = !!engine.mobile;
  const tier = engine.quality || 'medium';
  const dir = (sunDir || new THREE.Vector3(0.35, 0.42, -0.84)).clone().normalize();
  const scape = createSkyscape(scene, dir, { mobile });
  scape.apply(LOOK, dir);
  // Open space pushes the far sky out so stations and planets fit in front of it.
  if (scale !== 1) scape.root.scale.setScalar(scale);
  const toneBefore = renderer.toneMapping;
  const exposureBefore = renderer.toneMappingExposure;
  renderer.toneMappingExposure = 1.08;
  const composer = createComposer(renderer, scene, camera, tier);
  const size = new THREE.Vector2();
  let w = 0;
  let h = 0;
  let clock = 0;

  return {
    render(dt) {
      clock += dt;
      if (follow) scape.root.position.copy(camera.position);
      scape.update(clock, Math.min(0.1, dt));
      if (!composer) {
        renderer.render(scene, camera);
        return;
      }
      renderer.getSize(size);
      if (size.x !== w || size.y !== h) {
        w = size.x;
        h = size.y;
        composer.setSize(w, h);
      }
      composer.render(dt);
    },
    dispose() {
      composer?.dispose();
      scape.dispose();
      renderer.toneMapping = toneBefore;
      renderer.toneMappingExposure = exposureBefore;
    },
  };
}
