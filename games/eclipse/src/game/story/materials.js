import * as THREE from 'three';
import { artTextureFor } from '../artSlots';

// Multiple meshes can share a surface within a stage. Its owner releases both maps on teardown.
export function surface(name, repeatX = 1, repeatY = 1) {
  const loader = new THREE.TextureLoader();
  function load(suffix) {
    const texture = loader.load('/story/materials/' + name + suffix + '.webp');
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 2;
    return texture;
  }
  const map = load(''),
    normal = load('-normal');
  map.colorSpace = THREE.SRGBColorSpace;
  return {
    apply(material, strength = 0.32) {
      material.map = map;
      material.normalMap = normal;
      material.normalScale.setScalar(strength);
      material.needsUpdate = true;
    },
    dispose() {
      map.dispose();
      normal.dispose();
    },
  };
}

// Scanned PBR finishes (ambientCG, CC0): colour, OpenGL normal and a packed map whose green
// channel is roughness and blue is metalness, so light reads as real metal, paint and concrete.
// See public/story/materials/pbr/CREDITS.md. Same apply/dispose shape as surface().
export const PBR_FINISHES = ['plate', 'worn', 'paint', 'concrete', 'deck'];
export function pbrSurface(name, repeatX = 1, repeatY = 1) {
  const loader = new THREE.TextureLoader();
  const load = (suffix, srgb) => {
    const texture = loader.load('/story/materials/pbr/' + name + suffix + '.webp');
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 4;
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return texture;
  };
  // Astra's own ground set (public/textures/<name>_basecolor|normal|roughness) wins when listed in art.json.
  const art = artTextureFor(name);
  const loadArt = (suffix, srgb) => {
    const texture = loader.load(art.base + suffix + '.' + art.ext);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 4;
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return texture;
  };
  const map = art ? loadArt('_basecolor', true) : load('', true),
    normal = art ? loadArt('_normal', false) : load('-normal', false),
    orm = art ? loadArt('_roughness', false) : load('-orm', false);
  return {
    apply(material, { normal: strength = 1, rough = 1, metal = 1, keepMap = false } = {}) {
      if (!keepMap) material.map = map;
      material.normalMap = normal;
      material.normalScale.setScalar(strength);
      material.roughnessMap = orm;
      material.metalnessMap = art ? null : orm;
      material.roughness = rough;
      material.metalness = metal;
      material.needsUpdate = true;
    },
    dispose() {
      map.dispose();
      normal.dispose();
      orm.dispose();
    },
  };
}
