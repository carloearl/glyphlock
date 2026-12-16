import * as THREE from 'three';

/*
 * The "ship look" for hero vehicles (Titans, Skyline bikes).
 * The space ships read well because of four things: glossy panelled metal instead of matte
 * paint, a cool rim of light on every silhouette, small lights bright enough to bloom, and
 * hot engine glow. This file gives Titans and bikes the same recipe without touching their
 * shapes: a fresnel rim added in the shader, tighter gloss, bloom-ready lamps, and jet flames.
 */

/** Adds a view-angle rim light to a standard or physical material (cheap: a few shader lines). */
export function addRim(material, { color = 0x7fd8ff, strength = 0.55, power = 2.8 } = {}) {
  if (!material || material.userData.rim) return material;
  const rim = { rimColor: { value: new THREE.Color(color) }, rimStrength: { value: strength }, rimPower: { value: power } };
  material.userData.rim = rim;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    Object.assign(shader.uniforms, rim);
    shader.fragmentShader = 'uniform vec3 rimColor;\nuniform float rimStrength;\nuniform float rimPower;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), rimPower);
          totalEmissiveRadiance += rimColor * rimF * rimStrength;
        }`
      );
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + '|rim';
  material.needsUpdate = true;
  return material;
}

/** Glossier, more metallic surfaces, a rim on the armour, and lamps that bloom. */
export function finishTitan(root, accent = 0x7fd8ff) {
  // A cool, faint rim reads as steel catching the sky; a strong rim in the paint colour
  // made the whole Titan glow copper in tests, so the rim stays cool and weak.
  const rimColor = 0x9fd8ff;
  const done = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || done.has(m) || !m.isMeshStandardMaterial) continue;
      done.add(m);
      switch (m.name) {
        case 'Ceramic armour':
          m.roughness = Math.min(m.roughness, 0.5);
          m.metalness = Math.max(m.metalness, 0.55);
          m.envMapIntensity = 1.2;
          addRim(m, { color: rimColor, strength: 0.16, power: 3.4 });
          break;
        case 'Secondary plate':
          m.roughness = Math.min(m.roughness, 0.46);
          m.metalness = Math.max(m.metalness, 0.55);
          m.envMapIntensity = 1.2;
          addRim(m, { color: rimColor, strength: 0.12, power: 3.4 });
          break;
        case 'Machined steel':
        case 'Heat-treated alloy':
          m.roughness = 0.3;
          m.metalness = 0.9;
          m.envMapIntensity = 1.5;
          break;
        case 'Cast frame':
          m.roughness = 0.45;
          m.metalness = 0.75;
          addRim(m, { color: rimColor, strength: 0.1, power: 3.4 });
          break;
        case 'Smoked optic':
          m.roughness = 0.06;
          m.metalness = 1;
          m.emissive = new THREE.Color(rimColor).multiplyScalar(0.3);
          m.emissiveIntensity = 1;
          break;
        case 'Signal lens':
          m.emissiveIntensity = 3.2;
          m.toneMapped = false;
          o.userData.bloom = true;
          break;
        default:
          break;
      }
      m.needsUpdate = true;
    }
  });
  return root;
}

let flameTexture = null;
/** Vertical heat gradient for the flame cones: white-hot at the nozzle, fading at the tip. */
function flameGradient() {
  if (flameTexture) return flameTexture;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.85, 'rgba(255,255,255,0.95)');
  grad.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  flameTexture = new THREE.CanvasTexture(c);
  return flameTexture;
}

/**
 * Twin afterburner flames out of the back of a bike, like a motorcycle with jet engines.
 * nozzles: [x, y, z] points (bike space, +z is the rear). Returns update(time, boosting, speed01).
 */
export function addJetFlames(parent, nozzles, { core = 0xbfe8ff, outer = 0xff7a2a } = {}) {
  const map = flameGradient();
  const coreMat = new THREE.MeshBasicMaterial({ color: core, alphaMap: map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const outerMat = new THREE.MeshBasicMaterial({ color: outer, alphaMap: map, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  // Cone with its wide base at the nozzle and the tip trailing back along +z.
  const coneGeo = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const flames = nozzles.map(([x, y, z], i) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    const outerCone = new THREE.Mesh(coneGeo, outerMat);
    const coreCone = new THREE.Mesh(coneGeo, coreMat);
    outerCone.userData.bloom = true;
    coreCone.userData.bloom = true;
    holder.add(outerCone, coreCone);
    parent.add(holder);
    return { holder, outerCone, coreCone, seed: i * 1.7 };
  });
  return {
    update(time, boosting = false, speed = 1) {
      for (const f of flames) {
        const flicker = 0.88 + Math.sin(time * 47 + f.seed) * 0.07 + Math.sin(time * 83 + f.seed * 2) * 0.05;
        const len = (boosting ? 1.9 : 0.75 + speed * 0.45) * flicker;
        const width = boosting ? 0.15 : 0.11;
        f.outerCone.scale.set(width, width, len);
        f.coreCone.scale.set(width * 0.55, width * 0.55, len * 0.62);
      }
      outerMat.opacity = boosting ? 0.95 : 0.7;
    },
    setColors(nextCore, nextOuter) {
      coreMat.color.set(nextCore);
      outerMat.color.set(nextOuter);
    },
    dispose() {
      flames.forEach((f) => f.holder.removeFromParent());
      coneGeo.dispose();
      coreMat.dispose();
      outerMat.dispose();
    },
  };
}
