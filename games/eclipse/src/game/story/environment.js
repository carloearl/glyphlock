import { surface } from './materials';
import * as THREE from 'three';

export const PLATES = ['corona-watch', 'ashfall', 'frostline', 'mire', 'dunes'];
const TINT = [0xffcd88, 0xff854a, 0x82dcff, 0xab94ff, 0xffc777];

// A distant scenic band uses the chapter artwork under the existing sky and behind solid terrain.
export function makeHorizon(scene) {
  const geo = new THREE.CylinderGeometry(188, 188, 210, 80, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { plate: { value: null } },
    vertexShader:
      'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D plate; varying vec2 vUv;
      void main(){float u=1.-abs(fract(vUv.x*2.+.13)*2.-1.);
      vec3 c=texture2D(plate,vec2(.012+.976*u,.02+.86*vUv.y)).rgb;
      float a=smoothstep(0.,.16,vUv.y)*(1.-smoothstep(.69,.99,vUv.y));
      gl_FragColor=vec4(c*.86,a*.97);
      #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 54;
  mesh.renderOrder = -6;
  mesh.visible = false;
  scene.add(mesh);
  let sequence = 0,
    current = null,
    wanted = -1,
    disposed = false;
  function set(index) {
    if (index === wanted) return;
    wanted = index;
    const ticket = ++sequence;
    new THREE.TextureLoader().load(
      '/story/' + PLATES[index] + '.webp',
      (tex) => {
        if (disposed || ticket !== sequence) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        mat.uniforms.plate.value = tex;
        current?.dispose();
        current = tex;
        mesh.visible = true;
      },
      undefined,
      () => {
        if (ticket === sequence) mesh.visible = false;
      },
    );
  }
  return {
    set,
    dispose() {
      disposed = true;
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
      current?.dispose();
    },
  };
}

export function mountStoryStage(engine, reel) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x233138);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.035, 140);
  const index = PLATES.indexOf(reel.plate),
    tint = TINT[index] || TINT[0];
  const assets = [],
    materials = [];
  const standard = (color, metalness = 0.42, roughness = 0.48) => {
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
    materials.push(m);
    return m;
  };
  const unlit = (color) => {
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    materials.push(m);
    return m;
  };
  const steel = standard(0x415355),
    dark = standard(0x223033),
    copper = standard(0xb57441),
    glass = unlit(0x7cedd6);
  const floor = standard(0x9babad, 0.22, 0.82);
  const skin = surface('steel'),
    enamel = surface('enamel'),
    deck = surface('tread', 8, 5);
  skin.apply(steel);
  skin.apply(dark);
  enamel.apply(copper);
  deck.apply(floor);
  steel.color.set(0xadbdc0);
  dark.color.set(0x77848a);
  copper.color.set(0xdfa672);
  /** @param {THREE.Object3D} [parent] */
  function part(g, m, x, y, z, parent = scene) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    assets.push(g);
    return o;
  }
  /** @param {THREE.Object3D} [parent] */
  const box = (w, h, d, m, x, y, z, parent = scene) =>
    part(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const panel = unlit(0xffffff);
  part(new THREE.PlaneGeometry(100, 50), panel, 0, 9, -35);
  let disposed = false;
  const texture = new THREE.TextureLoader().load('/story/' + reel.plate + '.webp', () => {
    if (!disposed) {
      panel.map = texture;
      panel.needsUpdate = true;
    }
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  const station = index === 0;
  const hemi = new THREE.HemisphereLight(0xffecce, 0x738998, 1.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(tint, 3.1);
  key.position.set(6, 9, -4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xaffaeb, 2.0);
  rim.position.set(-4, 2, 3);
  scene.add(rim);
  box(12, 0.17, 7, floor, 0, -0.14, 1.2);
  // The window has no crossbar at eye height. The desk and guardrail stay below the horizon.
  for (const x of [-4.4, 4.4]) {
    if (station) {
      box(0.28, 6, 0.55, steel, x, 2, -2.65);
      box(0.045, 4, 0.58, copper, x - 0.12, 2, -2.66);
    }
    box(0.12, 1.04, 0.13, steel, x, 0.48, -2.72);
  }
  box(9, 0.08, 0.1, copper, 0, 0.94, -2.72);
  if (station) {
    box(9.2, 0.29, 0.52, dark, 0, 4.1, -2.65);
    box(9, 0.035, 0.28, glass, 0, 3.93, -2.6);
  }
  const desk = new THREE.Group();
  desk.position.set(-1.02, 0.82, -1.12);
  desk.rotation.y = 0.14;
  scene.add(desk);
  box(1.58, 0.38, 0.78, dark, 0, 0, 0, desk);
  const top = box(1.64, 0.08, 0.82, steel, 0, 0.21, 0, desk);
  top.rotation.x = 0.09;
  const monitor = box(0.73, 0.3, 0.09, dark, -0.18, 0.46, -0.21, desk);
  monitor.rotation.x = -0.18;
  const bars = [];
  for (let i = 0; i < 19; i++) {
    const bar = box(0.023, 0.1, 0.02, glass, -0.49 + i * 0.035, 0.47, -0.145, desk);
    bars.push(bar);
  }
  const dial = part(new THREE.CylinderGeometry(0.16, 0.17, 0.09, 32), copper, 0.49, 0.28, 0.05, desk);
  box(0.028, 0.015, 0.14, glass, 0, 0.055, 0.035, dial);
  for (let i = 0; i < 6; i++)
    box(0.1, 0.035, 0.095, i % 3 === 0 ? glass : steel, -0.55 + i * 0.16, 0.283, 0.21, desk);
  const breaker = box(0.29, 0.57, 0.36, copper, 2.4, 1.09, -1.9);
  const handle = box(0.12, 0.43, 0.105, glass, 0, 0.17, 0.22, breaker);
  handle.rotation.x = -0.5;
  const eclipse = part(new THREE.CircleGeometry(1.18, 64), unlit(0x111317), 13.95, 21.95, -34.85);
  eclipse.visible = station;
  const car = new THREE.Group();
  scene.add(car);
  car.visible = false;
  box(1.9, 0.55, 0.62, copper, 0, 0, 0, car);
  box(1.72, 0.29, 0.65, dark, 0, 0.3, 0, car);
  for (const x of [-0.61, -0.21, 0.21, 0.61]) box(0.26, 0.19, 0.03, glass, x, 0.31, 0.34, car);
  const beacon = part(new THREE.TorusGeometry(0.27, 0.032, 6, 24), unlit(0xffc772), 0, 0.78, 0, car);
  const hit = part(
    new THREE.BoxGeometry(2.45, 1.9, 1.2),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    0.38,
    0,
    car,
  );
  materials.push(hit.material);
  const ray = new THREE.Raycaster(),
    screen = new THREE.Vector2();
  function scan(x, y) {
    if (!car.visible) return false;
    const b = engine.canvas.getBoundingClientRect();
    screen.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2);
    ray.setFromCamera(screen, camera);
    return ray.intersectObject(hit).length > 0;
  }
  function marker() {
    return beacon.getWorldPosition(new THREE.Vector3()).project(camera);
  }
  const coords = new Float32Array(64 * 3);
  for (let i = 0; i < 64; i++) {
    coords[i * 3] = Math.sin(i * 49.1) * 6;
    coords[i * 3 + 1] = (i * 0.467) % 4;
    coords[i * 3 + 2] = -9 + ((i * 0.354) % 12);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(coords, 3));
  const moteMat = new THREE.PointsMaterial({
    color: tint,
    size: 0.018,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);
  const eye = new THREE.Vector3(),
    target = new THREE.Vector3(),
    aim = new THREE.Vector3();
  camera.position.set(0.1, 1.62, 2.45);
  target.set(0.05, 1.8, -4);
  camera.lookAt(target);
  const daylight = new THREE.Color(1, 1, 1),
    night = new THREE.Color(0.46, 0.48, 0.62);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shot = 'window',
    age = 0,
    clock = 0,
    channel = 1,
    lookX = 0,
    lookY = 0;
  function cue(name) {
    if (shot !== name) {
      age = 0;
      shot = name;
    }
  }
  function update(dt) {
    const w = engine.canvas.clientWidth || 1,
      h = engine.canvas.clientHeight || 1;
    camera.aspect = w / h;
    camera.fov = w < h ? 69 : 55;
    camera.updateProjectionMatrix();
    age += dt;
    clock += dt;
    car.visible = shot === 'track';
    car.position.set(Math.sin(age * 0.38) * (w < h ? 0.95 : 2.8), 1.68, -7.2);
    beacon.scale.setScalar(1 + 0.11 * Math.sin(age * 4));
    const day =
      shot === 'blackout' ||
      shot === 'track' ||
      shot === 'breaker' ||
      (shot === 'aftermath' && reel.id === 'noon');
    const deskShot = shot === 'desk',
      switchShot = shot === 'breaker';
    eye.set(deskShot ? -0.63 : switchShot ? 0.83 : 0.05, deskShot ? 1.43 : 1.69, deskShot ? 0.78 : 2.25);
    const breath = reduced ? 0 : Math.sin(clock * 0.65) * 0.025;
    aim.set(deskShot ? -0.87 : switchShot ? 1.42 : 0.3, deskShot ? 1.31 : switchShot ? 1.49 : 2.1, -2.8);
    aim.x += lookX + breath;
    aim.y += lookY;
    camera.position.lerp(eye, reduced ? 1 : 1 - Math.exp(-dt * 2.1));
    target.lerp(aim, reduced ? 1 : 1 - Math.exp(-dt * 2.4));
    camera.lookAt(target);
    panel.color.lerp(day ? night : daylight, Math.min(1, dt * 2.5));
    const travel = shot === 'blackout' ? Math.min(1, age / 2.9) : 1;
    eclipse.position.x = 13.95 + (day ? (1 - travel) * 3.9 : 5);
    eclipse.visible = station && day;
    key.intensity += ((day ? 0.6 : 3.1) - key.intensity) * Math.min(1, dt * 2);
    motes.rotation.y = reduced ? 0 : Math.sin(clock * 0.07) * 0.07;
    bars.forEach((b, i) => {
      b.scale.y =
        0.35 +
        (channel === 2 ? 1.2 : 0.53) * Math.abs(Math.sin(i * 0.84 + clock * (channel === 2 ? 3 : 9)));
    });
    dial.rotation.y = -channel * 0.71;
    handle.rotation.x += ((shot === 'aftermath' ? 0.6 : -0.5) - handle.rotation.x) * Math.min(1, dt * 4);
    engine.renderer.render(scene, camera);
  }
  const view = {
    update,
    cue,
    scan,
    marker,
    tune(n) {
      channel = n;
    },
    look(x, y) {
      lookX = Math.max(-1.8, Math.min(1.8, lookX + x));
      lookY = Math.max(-0.9, Math.min(0.9, lookY + y));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (engine.storyStage === view) engine.storyStage = null;
      skin.dispose();
      enamel.dispose();
      deck.dispose();
      texture.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      assets.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      scene.clear();
    },
  };
  engine.storyStage = view;
  return view;
}
