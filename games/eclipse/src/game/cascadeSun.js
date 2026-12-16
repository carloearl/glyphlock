import { CSM } from 'three/examples/jsm/csm/CSM.js';

// High tier splits a single directional source into two shadow frusta.
export class CascadeSun {
  constructor(engine) {
    this.e = engine;
    this.csm = new CSM({
      camera: engine.camera,
      parent: engine.scene,
      cascades: 2,
      maxFar: 58,
      mode: 'practical',
      shadowMapSize: engine.mobile ? 768 : 1024,
      lightDirection: engine.arena.sunDir.clone().negate(),
      lightNear: 0.1,
      lightFar: 170,
      lightMargin: 25,
    });
    this.sun = engine.sun;
    this.sun.visible = false;
    this.known = new Map();
    this.refresh = 0;
  }
  update(dt) {
    this.refresh -= dt;
    if (this.refresh <= 0) {
      this.refresh = 0.35;
      const seen = new Set();
      this.e.scene.traverseVisible((o) => {
        if (!o.isMesh || !o.material) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!m.isMeshStandardMaterial && !m.isMeshPhongMaterial) continue;
          seen.add(m);
          if (this.known.has(m)) continue;
          const original = m.onBeforeCompile;
          this.known.set(m, original);
          this.csm.setupMaterial(m);
          const shadowPass = m.onBeforeCompile;
          m.onBeforeCompile = function(shader,renderer) {
            original.call(this,shader,renderer);
            shadowPass.call(this,shader,renderer);
          };
          m.needsUpdate = true;
        }
      });
      for (const [m, original] of this.known) {
        if (!seen.has(m)) {
          m.onBeforeCompile = original;
          delete m.defines.USE_CSM;
          delete m.defines.CSM_CASCADES;
          this.csm.shaders.delete(m);
          this.known.delete(m);
          m.needsUpdate = true;
        }
      }
    }
    this.csm.lightDirection.copy(this.e.arena.sunDir).negate();
    for (const l of this.csm.lights) {
      l.color.copy(this.sun.color);
      l.intensity = this.sun.intensity;
    }
    this.e.camera.updateMatrixWorld();
    this.csm.update();
  }
  dispose() {
    this.csm.remove();
    for (const l of this.csm.lights) l.shadow.dispose();
    this.csm.dispose();
    for (const [m, fn] of this.known) m.onBeforeCompile = fn;
    this.known.clear();
    this.sun.visible = true;
  }
}
