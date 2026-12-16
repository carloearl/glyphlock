import { surface } from './materials';
import * as THREE from 'three';
import { PLATES } from './environment';

const PALETTES = [
  ['#736858', '#aea08a', '#ffcc8c'],
  ['#654738', '#9b6a4c', '#ff9d69'],
  ['#5f7685', '#b6c1c0', '#b9edff'],
  ['#3c464b', '#747978', '#bdacff'],
  ['#897359', '#ba9b73', '#ffdb94'],
];
function contactTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(8,13,18,.78)');
  g.addColorStop(0.55, 'rgba(8,13,18,.42)');
  g.addColorStop(1, 'rgba(8,13,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// A real encounter stage: the photographic horizon, walk surface and cover share a palette.
// The party models, impacts, lights and shadows remain independent three-dimensional objects.
export function makeBattleSet(engine, crewGroup, index, y) {
  const scene = new THREE.Scene(),
    [base, , key] = PALETTES[index];
  scene.background = new THREE.Color(base);
  const resources = [],
    keep = (r) => {
      resources.push(r);
      return r;
    };
  const group = new THREE.Group();
  scene.add(group, crewGroup);
  const paint = (color, metalness = 0.4, roughness = 0.68) =>
    keep(new THREE.MeshStandardMaterial({ color, metalness, roughness }));
  function mesh(geo, mat, x, py, z) {
    const v = new THREE.Mesh(keep(geo), mat);
    v.position.set(x, py, z);
    group.add(v);
    return v;
  }
  const image = keep(new THREE.TextureLoader().load('/story/' + PLATES[index] + '.webp'));
  image.colorSpace = THREE.SRGBColorSpace;
  const plate = keep(new THREE.MeshBasicMaterial({ map: image, toneMapped: false }));
  const vista = mesh(new THREE.PlaneGeometry(1, 1), plate, 0, y + 3.9, -29);
  const ground = paint(index === 2 ? 0xbbcfe2 : index === 3 ? 0x7c8c90 : 0xc2b4a1, 0.12, 0.89);
  keep(surface(index === 3 ? 'tread' : 'ballast', 16, 12)).apply(ground, 0.58);
  const deck = mesh(new THREE.PlaneGeometry(40, 24, 1, 1), ground, 0, y - 0.13, -6);
  deck.rotation.x = -Math.PI / 2;
  // Feather the ground into the plate so there is no opaque rectangular stage edge.
  ground.transparent = true;
  ground.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float surfaceDepth;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsurfaceDepth=position.y;',
      );
    shader.fragmentShader =
      'varying float surfaceDepth;\n' +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\ndiffuseColor.a *= 1.0-smoothstep(4.0,11.8,surfaceDepth);',
      );
  };
  const steel = paint(0x424d51),
    copper = paint(index === 2 ? 0x8597a2 : 0xa47c56);
  keep(surface('steel')).apply(steel);
  keep(surface('enamel')).apply(copper);
  const light = keep(new THREE.MeshBasicMaterial({ color: key, toneMapped: false }));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (4.8 + i * 0.6),
        z = -2 - i * 3.2;
      if (index === 4 || index === 2) {
        const p = mesh(new THREE.CylinderGeometry(0.12, 0.48, 1.8 + i * 0.24, 5), copper, x, y + 0.8, z);
        p.rotation.z = side * 0.23;
      } else {
        mesh(new THREE.BoxGeometry(0.2, 1.25, 0.23), steel, x, y + 0.5, z);
        mesh(new THREE.BoxGeometry(0.26, 0.08, 0.29), light, x, y + 1.15, z);
      }
    }
    if (index === 0 || index === 1 || index === 3) {
      const rail = mesh(new THREE.BoxGeometry(0.09, 0.1, 9.9), copper, side * 5.7, y + 0.95, -6.6);
      rail.rotation.y = -side * 0.18;
    }
  }
  if (index === 0 || index === 1 || index === 4) {
    for (const x of [-1.45, 1.45]) mesh(new THREE.BoxGeometry(0.09, 0.075, 14), steel, x, y - 0.06, -4);
    for (let i = 0; i < 11; i++)
      mesh(new THREE.BoxGeometry(3.4, 0.055, 0.19), copper, 0, y - 0.09, 2 - i * 1.19);
  }
  const ambient = new THREE.HemisphereLight(0xffecce, 0x71818d, 1.45);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(key, 2.9);
  sun.position.set(-5, 8, 2);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(index === 1 ? 0xffb590 : 0x9be6ff, 2.5);
  rim.position.set(4, 3, -8);
  scene.add(rim);
  const sm = keep(
    new THREE.MeshBasicMaterial({
      map: keep(contactTexture()),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const sg = keep(new THREE.PlaneGeometry(1.8, 1.25)),
    shadow = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(sg, sm);
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    shadow.push(m);
  }
  const xyz = new Float32Array(48 * 3);
  for (let i = 0; i < 48; i++) {
    xyz[i * 3] = Math.sin(i * 27) * 7;
    xyz[i * 3 + 1] = y + ((i * 0.77) % 4);
    xyz[i * 3 + 2] = -12 + ((i * 0.881) % 14);
  }
  const pg = keep(new THREE.BufferGeometry());
  pg.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  const particles = new THREE.Points(
    pg,
    keep(
      new THREE.PointsMaterial({
        color: key,
        size: index === 2 ? 0.035 : 0.025,
        opacity: 0.55,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  scene.add(particles);
  let phase = 0;
  return {
    render(dt, cast) {
      const halfHeight =
        (engine.camera.position.z - vista.position.z) *
        Math.tan(THREE.MathUtils.degToRad(engine.camera.fov / 2));
      const width = Math.max(halfHeight * 2.28 * engine.camera.aspect, halfHeight * 4.65);
      vista.scale.set(width, width * 0.5, 1);
      let i = 0;
      for (const f of cast.values()) {
        if (!shadow[i]) break;
        const s = shadow[i++];
        s.position.copy(f.root.position);
        s.position.y += 0.018;
        s.visible = f.root.visible;
      }
      while (i < shadow.length) shadow[i++].visible = false;
      phase += dt;
      particles.position.x = Math.sin(phase * 0.28) * 0.6;
      particles.position.y = Math.sin(phase * 0.46) * 0.17;
      engine.renderer.render(scene, engine.camera);
    },
    dispose() {
      scene.remove(crewGroup);
      resources.forEach((r) => r.dispose());
      scene.clear();
    },
  };
}
