import * as THREE from 'three';
import { upgradeRank } from '../vehicleUpgrades';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
 * Everything you see in the Corona Reach, built in code (no outside models): the Halcyon,
 * Umbra raiders, the Meridian Deck station, the Cinder Belt rocks, the Lantern Drift wrecks,
 * the Umbra Gate and the Vesper giant. Hull panels, windows and rock grain come from small
 * canvas textures, so it all loads instantly and stays light on phones.
 * Every builder returns { object, dispose } plus whatever handles the scene animates.
 */

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function rnd(seed) {
  let s = seed >>> 0 || 7;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Plated hull: panel seams, a few darker plates and tiny service marks. Used as map and roughness. */
export function hullTextures(seed = 3, base = '#c9ced6') {
  const r = rnd(seed);
  const map = canvas(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const x = Math.floor(r() * 16) * 32;
      const y = Math.floor(r() * 16) * 32;
      const pw = (1 + Math.floor(r() * 4)) * 32;
      const ph = (1 + Math.floor(r() * 3)) * 32;
      const k = r();
      g.fillStyle = k < 0.25 ? 'rgba(0,0,0,0.13)' : k < 0.45 ? 'rgba(255,255,255,0.08)' : 'rgba(40,46,58,0.06)';
      g.fillRect(x, y, pw, ph);
      g.strokeStyle = 'rgba(10,12,18,0.55)';
      g.lineWidth = 1.5;
      g.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
    }
    for (let i = 0; i < 260; i += 1) {
      g.fillStyle = `rgba(20,22,30,${0.25 + r() * 0.4})`;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2, 2);
    }
    for (let i = 0; i < 14; i += 1) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,140,60,0.75)' : 'rgba(30,34,44,0.8)';
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 18 + r() * 30, 4);
    }
  });
  const rough = canvas(256, 256, (g, w, h) => {
    g.drawImage(map, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 255 - (d.data[i] * 0.6 + 60);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.max(40, Math.min(220, v + (Math.random() - 0.5) * 20));
    }
    g.putImageData(d, 0, 0);
  });
  const t1 = new THREE.CanvasTexture(map);
  t1.colorSpace = THREE.SRGBColorSpace;
  const t2 = new THREE.CanvasTexture(rough);
  [t1, t2].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  });
  return { map: t1, rough: t2 };
}

/** Rows of lit windows on a dark band, for the station ring. */
function windowTexture(seed = 5) {
  const r = rnd(seed);
  const t = new THREE.CanvasTexture(
    canvas(512, 64, (g, w, h) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      for (let row = 0; row < 3; row += 1) {
        for (let x = 0; x < w; x += 6) {
          if (r() < 0.62) {
            const warm = r() < 0.8;
            g.fillStyle = warm ? `rgba(255,${190 + r() * 50},${120 + r() * 60},1)` : 'rgba(150,210,255,1)';
            g.fillRect(x, 14 + row * 14, 3, 5);
          }
        }
      }
    })
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function glowSprite(color = 0xffffff, size = 1, opacity = 1) {
  const tex = glowSprite.tex || (glowSprite.tex = new THREE.CanvasTexture(
    canvas(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
    })
  ));
  const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  s.userData.bloom = true;
  return s;
}

const glassMat = () => new THREE.MeshStandardMaterial({ color: 0x0b1420, metalness: 1, roughness: 0.06, emissive: 0x1a6aa0, emissiveIntensity: 0.25 });

/* ---------------- The Halcyon ---------------- */

export function buildHalcyon(accent = 0xffb254, tuning) {
  const tex = hullTextures(11, '#d4d8de');
  tex.map.repeat.set(2, 2);
  tex.rough.repeat.set(2, 2);
  const hull = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.map, roughnessMap: tex.rough, roughness: 0.55, metalness: 0.35 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.4, metalness: 0.8 });
  const paint = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.4 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x9fdcff, toneMapped: false });
  glow.userData.bloom = true;
  const glass = glassMat();
  const g = new THREE.Group();

  // Fuselage: a lathe from nose (-Z) to tail.
  const prof = [
    [0, -4.6], [0.28, -4.1], [0.62, -3.2], [0.92, -1.8], [1.05, -0.4], [1.08, 1.0], [0.98, 2.2], [0.8, 2.9], [0.55, 3.2], [0, 3.25],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(prof, 18);
  body.rotateX(Math.PI / 2);
  body.scale(1, 0.62, 1);
  const bodyMesh = new THREE.Mesh(body, hull);
  g.add(bodyMesh);

  // Spine and dorsal stripe.
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 5.2), paint);
  spine.position.set(0, 0.62, 0.2);
  g.add(spine);

  // Swept wings with a painted edge.
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.9);
  wingShape.lineTo(3.9, 1.3);
  wingShape.lineTo(4.1, 2.1);
  wingShape.lineTo(0, 2.3);
  wingShape.lineTo(0, -0.9);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  wingGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.BoxGeometry(0.3, 0.5, 1.4);
  const lights = [];
  [-1, 1].forEach((side) => {
    const w = new THREE.Mesh(wingGeo, hull);
    w.scale.x = side;
    w.position.set(side * 0.6, -0.05, 0);
    w.rotation.z = side * -0.06;
    g.add(w);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.2), paint);
    edge.position.set(side * 2.5, 0.04, 0.55);
    edge.rotation.y = side * -0.52;
    g.add(edge);
    const tip = new THREE.Mesh(tipGeo, trim);
    tip.position.set(side * 4.55, 0.05, 1.7);
    g.add(tip);
    const nav = glowSprite(side < 0 ? 0xff3b3b : 0x3bff8a, 0.9);
    nav.position.set(side * 4.6, 0.32, 1.2);
    g.add(nav);
    lights.push(nav);
    // Nacelle and engine.
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.6, 14), trim);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(side * 1.55, -0.12, 2.0);
    g.add(nac);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 6, 18), paint);
    ring.position.set(side * 1.55, -0.12, 3.25);
    g.add(ring);
    const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), glow);
    nozzle.position.set(side * 1.55, -0.12, 3.32);
    g.add(nozzle);
  });

  // Canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(0.9, 0.7, 2.1);
  canopy.position.set(0, 0.42, -1.5);
  g.add(canopy);

  // Twin cannons under the nose.
  [-1, 1].forEach((side) => {
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.0, 8), trim);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(side * 0.72, -0.38, -1.9);
    g.add(gun);
  });

  // Tail fins.
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(1.3, 0.2);
  finShape.lineTo(1.0, 1.4);
  finShape.lineTo(0.4, 1.4);
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: false });
  [-1, 1].forEach((side) => {
    const f = new THREE.Mesh(finGeo, paint);
    f.rotation.y = -Math.PI / 2;
    f.rotation.x = side * 0.35;
    f.position.set(side * 0.35, 0.35, 1.6);
    g.add(f);
  });

  // The fitted bulkheads, side pods and drive collars follow the same ranks
  // used for flight stats. All parts share the hull's existing materials.
  const modules = [];
  const addModule = (id, rank, geo, mat, x, y, z, angle = 0) => {
    const part = new THREE.Mesh(geo, mat);
    part.position.set(x, y, z);
    part.rotation.y = angle;
    g.add(part);
    modules.push({ part, id, rank });
  };
  for (const side of [-1, 1]) {
    for (let rank = 1; rank <= 3; rank++) {
      const z = rank * .64 - .1;
      addModule('armor',rank,new THREE.BoxGeometry(.42,.2,.58),trim,side*.73,.42,z,side*.07);
      addModule('armor',rank,new THREE.BoxGeometry(.08,.025,.47),paint,side*.73,.53,z);
      addModule('drive',rank,new THREE.TorusGeometry(.474,.04,6,18),glow,side*1.55,-.12,3.16-rank*.18);
      const x = side * (2.02 + rank*.46);
      addModule('freight',rank,new THREE.BoxGeometry(.4,.45,1.04),trim,x,.12,1.64);
      addModule('freight',rank,new THREE.BoxGeometry(.35,.12,.94),paint,x,.38,1.64);
    }
  }
  function setTuning(value) {
    for (const { part, id, rank } of modules) part.visible = upgradeRank(value,id) >= rank;
  }
  setTuning(tuning);

  // Engine flames (scaled by thrust).
  const flames = [-1, 1].map((side) => {
    const s = glowSprite(0x8fd0ff, 1.6);
    s.position.set(side * 1.55, -0.12, 3.6);
    g.add(s);
    const core = glowSprite(0xffffff, 0.8);
    core.position.copy(s.position);
    g.add(core);
    return { s, core };
  });

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  return {
    object: g,
    setTuning,
    flames,
    lights,
    dispose() {
      [hull, trim, paint, glow, glass, tex.map, tex.rough].forEach((x) => x.dispose());
      g.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.isSprite) o.material.dispose();
      });
    },
  };
}

/* ---------------- Umbra raider ---------------- */

export function raiderKit() {
  const dark = new THREE.MeshStandardMaterial({ color: 0x15121a, roughness: 0.32, metalness: 0.85 });
  const blade = new THREE.MeshStandardMaterial({ color: 0x2a1e26, roughness: 0.5, metalness: 0.6 });
  const core = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a3a, emissiveIntensity: 2.2 });
  core.userData.bloom = true;
  const parts = [];
  const nose = new THREE.OctahedronGeometry(1, 0);
  nose.scale(0.9, 0.5, 2.6);
  parts.push(nose);
  const pod = new THREE.CylinderGeometry(0.5, 0.75, 1.8, 6);
  pod.rotateX(Math.PI / 2);
  pod.translate(0, 0, 1.4);
  parts.push(pod);
  const bodyGeo = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  parts.forEach((p) => p.dispose());
  bodyGeo.computeVertexNormals();
  const s = new THREE.Shape();
  s.moveTo(0, -0.6);
  s.lineTo(3.4, 1.6);
  s.lineTo(3.1, 2.1);
  s.lineTo(0, 1.2);
  const bladeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
  bladeGeo.rotateX(Math.PI / 2);
  const coreGeo = new THREE.IcosahedronGeometry(0.45, 0);
  const slitGeo = new THREE.BoxGeometry(0.08, 0.08, 2.6);

  function build() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, dark));
    [-1, 1].forEach((side) => {
      const b = new THREE.Mesh(bladeGeo, blade);
      b.scale.x = side;
      b.position.set(side * 0.4, 0, 0.2);
      b.rotation.z = side * 0.32;
      g.add(b);
      const slit = new THREE.Mesh(slitGeo, core);
      slit.position.set(side * 1.6, 0.12 + 0.5, 1.0);
      slit.rotation.y = side * -0.55;
      slit.rotation.z = side * 0.32;
      g.add(slit);
    });
    const c = new THREE.Mesh(coreGeo, core);
    c.position.set(0, 0.25, 0.6);
    g.add(c);
    const eye = glowSprite(0xff3040, 2.4, 0.9);
    eye.position.set(0, 0.2, 2.4);
    g.add(eye);
    return g;
  }

  return {
    build,
    dispose() {
      [dark, blade, core, bodyGeo, bladeGeo, coreGeo, slitGeo].forEach((x) => x.dispose());
    },
  };
}

/* ---------------- Meridian Deck station ---------------- */

export function buildStation() {
  const tex = hullTextures(21, '#9aa2ae');
  tex.map.repeat.set(6, 3);
  tex.rough.repeat.set(6, 3);
  const hull = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.map, roughnessMap: tex.rough, metalness: 0.5, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x252a33, metalness: 0.8, roughness: 0.35 });
  const winTex = windowTexture(9);
  winTex.repeat.set(10, 1);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x3a404c, metalness: 0.6, roughness: 0.45, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.4 });
  const solar = new THREE.MeshStandardMaterial({
    color: 0x10224a,
    metalness: 0.9,
    roughness: 0.25,
    emissive: 0x0a1a3a,
    map: new THREE.CanvasTexture(
      canvas(64, 64, (g) => {
        g.fillStyle = '#1b2f63';
        g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#7f9bd6';
        g.lineWidth = 1;
        for (let i = 0; i <= 64; i += 8) {
          g.beginPath();
          g.moveTo(i, 0);
          g.lineTo(i, 64);
          g.moveTo(0, i);
          g.lineTo(64, i);
          g.stroke();
        }
      })
    ),
  });
  solar.map.colorSpace = THREE.SRGBColorSpace;
  solar.map.wrapS = solar.map.wrapT = THREE.RepeatWrapping;
  solar.map.repeat.set(6, 2);
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb254, toneMapped: false });
  amber.userData.bloom = true;

  const g = new THREE.Group();
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 220, 24), hull);
  g.add(spindle);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hull);
  capTop.position.y = 110;
  g.add(capTop);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(2, 3, 90, 8), dark);
  mast.position.y = 180;
  g.add(mast);
  const mastLight = glowSprite(0xff4040, 14);
  mastLight.position.y = 228;
  g.add(mastLight);

  // The habitat ring turns slowly on its spokes.
  const ringGroup = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(170, 14, 10, 96), ringMat);
  ring.rotation.x = Math.PI / 2;
  ringGroup.add(ring);
  const band = new THREE.Mesh(new THREE.TorusGeometry(170, 15.5, 4, 96, Math.PI * 2), dark);
  band.rotation.x = Math.PI / 2;
  band.scale.z = 0.3;
  ringGroup.add(band);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(150, 6, 8), hull);
    spoke.position.set(Math.cos(a) * 98, 0, Math.sin(a) * 98);
    spoke.rotation.y = -a;
    ringGroup.add(spoke);
    const beacon = glowSprite(0xffc070, 8);
    beacon.position.set(Math.cos(a) * 186, 0, Math.sin(a) * 186);
    ringGroup.add(beacon);
  }
  g.add(ringGroup);

  // Solar wings above and below.
  [-1, 1].forEach((side) => {
    for (let k = 0; k < 2; k += 1) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 260), dark);
      arm.position.set(0, side * (60 + k * 30), 0);
      arm.rotation.y = k * Math.PI * 0.5;
      g.add(arm);
      [-1, 1].forEach((end) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(70, 1, 50), solar);
        panel.position.set(0, side * (60 + k * 30), end * 105);
        panel.rotation.y = k * Math.PI * 0.5;
        if (k === 1) panel.position.set(end * 105, side * (60 + k * 30), 0);
        g.add(panel);
      });
    }
  });

  // Docking bay: a lit mouth on the spindle, facing +Z, with guide lights leading in.
  const bayPos = new THREE.Vector3(0, -40, 30);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(16, 2.2, 6, 4), amber);
  frame.rotation.z = Math.PI / 4;
  frame.position.copy(bayPos);
  g.add(frame);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(15, 4), new THREE.MeshBasicMaterial({ color: 0x050608 }));
  mouth.rotation.z = Math.PI / 4;
  mouth.position.copy(bayPos).add(new THREE.Vector3(0, 0, -0.5));
  g.add(mouth);
  const guides = [];
  for (let i = 1; i <= 10; i += 1) {
    [-1, 1].forEach((side) => {
      const s = glowSprite(0xffb254, 3.4);
      s.position.set(side * 14, -40, 30 + i * 22);
      g.add(s);
      guides.push({ s, i });
    });
  }

  // Traffic: shuttles that loop around the station.
  const shuttleGeo = new THREE.BoxGeometry(3, 2, 8);
  const traffic = [];
  for (let i = 0; i < 5; i += 1) {
    const sh = new THREE.Mesh(shuttleGeo, hull);
    const l = glowSprite(i % 2 ? 0x9fdcff : 0xffc070, 4);
    l.position.z = 4.5;
    sh.add(l);
    g.add(sh);
    traffic.push({ sh, r: 230 + i * 34, y: -80 + i * 38, speed: 0.06 + i * 0.015, phase: i * 1.7 });
  }

  return {
    object: g,
    ringGroup,
    guides,
    traffic,
    mastLight,
    bayLocal: bayPos.clone(),
    colliders: [
      { kind: 'cyl', r: 32, h: 240 },
      { kind: 'torus', R: 170, r: 18 },
    ],
    dispose() {
      [hull, dark, ringMat, solar, solar.map, amber, winTex, tex.map, tex.rough, shuttleGeo].forEach((x) => x.dispose());
      g.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.isSprite) o.material.dispose();
        else if (o.material && ![hull, dark, ringMat, solar, amber].includes(o.material)) o.material.dispose?.();
      });
    },
  };
}

/* ---------------- Rocks ---------------- */

function rockGeometry(seed, detail = 3) {
  const r = rnd(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position;
  const waves = Array.from({ length: 6 }, () => ({
    d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    f: 1.5 + r() * 4,
    a: 0.05 + r() * 0.12,
    ph: r() * 6.28,
  }));
  const stretch = new THREE.Vector3(0.8 + r() * 0.6, 0.65 + r() * 0.4, 0.8 + r() * 0.5);
  const colors = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let h = 1;
    waves.forEach((w) => {
      h += Math.sin(n.dot(w.d) * w.f * 3.1 + w.ph) * w.a;
    });
    // Craters: a few dents.
    h -= Math.max(0, Math.sin(n.x * 9 + seed) * Math.sin(n.y * 7) * 0.08);
    v.copy(n).multiplyScalar(h).multiply(stretch);
    p.setXYZ(i, v.x, v.y, v.z);
    const shade = 0.42 + (h - 0.85) * 1.4 + (r() - 0.5) * 0.06;
    colors[i * 3] = shade * 0.92;
    colors[i * 3 + 1] = shade * 0.8;
    colors[i * 3 + 2] = shade * 0.74;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function rockTexture() {
  const t = new THREE.CanvasTexture(
    canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#7d6a5e';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4000; i += 1) {
        const c = 70 + Math.random() * 90;
        g.fillStyle = `rgba(${c},${c * 0.88},${c * 0.8},0.35)`;
        const s = Math.random() * 3 + 0.5;
        g.fillRect(Math.random() * w, Math.random() * h, s, s);
      }
      for (let i = 0; i < 40; i += 1) {
        g.strokeStyle = 'rgba(30,22,20,0.35)';
        g.lineWidth = 1;
        g.beginPath();
        let x = Math.random() * w;
        let y = Math.random() * h;
        g.moveTo(x, y);
        for (let k = 0; k < 5; k += 1) {
          x += (Math.random() - 0.5) * 30;
          y += (Math.random() - 0.5) * 30;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    })
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The Cinder Belt: instanced rocks in a few shapes, with ore crystals on the rich ones. */
export function buildBelt(count = 70, seed = 4) {
  const r = rnd(seed);
  const tex = rockTexture();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, vertexColors: true, roughness: 0.95, metalness: 0.05 });
  const shapes = [rockGeometry(seed + 1), rockGeometry(seed + 2), rockGeometry(seed + 3, 2)];
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  crystalGeo.scale(0.4, 1.2, 0.4);
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x3a1a00, emissive: 0xff9a2a, emissiveIntensity: 2.4, roughness: 0.2 });
  crystalMat.userData.bloom = true;
  const rocks = [];
  const meshes = shapes.map((geo, i) => {
    const n = Math.ceil(count / shapes.length);
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.count = 0;
    m.userData.shape = i;
    return m;
  });
  const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, count * 4);
  crystals.count = 0;
  const g = new THREE.Group();
  meshes.forEach((m) => g.add(m));
  g.add(crystals);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    // A thick torus-shaped field around the zone centre.
    const a = r() * Math.PI * 2;
    const rad = 120 + r() * 520;
    const pos = new THREE.Vector3(Math.cos(a) * rad, (r() - 0.5) * 160, Math.sin(a) * rad);
    const big = r() < 0.12;
    const size = big ? 26 + r() * 30 : 5 + r() * 14;
    const shape = i % shapes.length;
    const mesh = meshes[shape];
    const idx = mesh.count;
    mesh.count += 1;
    const rot = new THREE.Euler(r() * 6, r() * 6, r() * 6);
    const spin = new THREE.Vector3((r() - 0.5) * 0.2, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
    const rich = !big && r() < 0.42;
    const rock = { pos, size, mesh, idx, rot, spin, rich, ore: rich ? Math.round(3 + size / 4) : 0, crystalIdx: [], alive: true };
    if (rich) {
      const n = 3 + Math.floor(r() * 2);
      for (let k = 0; k < n; k += 1) rock.crystalIdx.push({ i: crystals.count++, dir: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), s: 0.5 + r() * 0.5 });
    }
    rocks.push(rock);
  }
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  function place(dt = 0) {
    rocks.forEach((k) => {
      k.rot.x += k.spin.x * dt;
      k.rot.y += k.spin.y * dt;
      k.rot.z += k.spin.z * dt;
      dummy.position.copy(k.pos);
      dummy.rotation.copy(k.rot);
      dummy.scale.setScalar(k.alive ? k.size : 0.0001);
      dummy.updateMatrix();
      k.mesh.setMatrixAt(k.idx, dummy.matrix);
      q.setFromEuler(k.rot);
      k.crystalIdx.forEach((c) => {
        const show = k.alive && k.ore > 0;
        const d = c.dir.clone().applyQuaternion(q);
        dummy.position.copy(k.pos).addScaledVector(d, k.size * 0.92);
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        sc.setScalar(show ? k.size * 0.22 * c.s : 0.0001);
        dummy.scale.copy(sc);
        dummy.updateMatrix();
        crystals.setMatrixAt(c.i, dummy.matrix);
      });
    });
    meshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
    crystals.instanceMatrix.needsUpdate = true;
  }
  place(0);
  meshes.forEach((m) => m.computeBoundingSphere());
  meshes.forEach((m) => {
    m.frustumCulled = false;
  });
  crystals.frustumCulled = false;
  return {
    object: g,
    rocks,
    place,
    dispose() {
      [mat, tex, crystalGeo, crystalMat, ...shapes].forEach((x) => x.dispose());
      meshes.forEach((m) => m.dispose());
      crystals.dispose();
    },
  };
}

/* ---------------- Lantern Drift wrecks ---------------- */

export function buildWrecks(seed = 8) {
  const r = rnd(seed);
  const tex = hullTextures(31, '#5a5550');
  tex.map.repeat.set(4, 2);
  const scorched = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.map, roughnessMap: tex.rough, metalness: 0.6, roughness: 0.75, side: THREE.DoubleSide });
  const rib = new THREE.MeshStandardMaterial({ color: 0x2c2826, metalness: 0.8, roughness: 0.5 });
  const ember = new THREE.MeshBasicMaterial({ color: 0xff6a2a, toneMapped: false, transparent: true, opacity: 0.85 });
  ember.userData.bloom = true;
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x002030, emissive: 0x5ff4ff, emissiveIntensity: 2.6, roughness: 0.2 });
  coreMat.userData.bloom = true;
  const g = new THREE.Group();
  const hulks = [];
  for (let i = 0; i < 6; i += 1) {
    const h = new THREE.Group();
    const len = 60 + r() * 90;
    const rad = 10 + r() * 14;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.1, len, 18, 4, true, 0, Math.PI * (1.1 + r() * 0.6)), scorched);
    h.add(shell);
    for (let k = 0; k < 6; k += 1) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.98, 0.8, 4, 16, Math.PI * (1 + r() * 0.8)), rib);
      t.rotation.x = Math.PI / 2;
      t.position.y = -len / 2 + (k + 0.5) * (len / 6);
      h.add(t);
    }
    for (let k = 0; k < 3; k += 1) {
      const e = glowSprite(0xff6a2a, 6 + r() * 8, 0.7);
      e.position.set((r() - 0.5) * rad, (r() - 0.5) * len, (r() - 0.5) * rad);
      h.add(e);
    }
    const a = r() * Math.PI * 2;
    const d = 90 + r() * 320;
    h.position.set(Math.cos(a) * d, (r() - 0.5) * 140, Math.sin(a) * d);
    h.rotation.set(r() * 3, r() * 3, r() * 3);
    h.userData.spin = (r() - 0.5) * 0.04;
    g.add(h);
    hulks.push({ h, r: Math.max(rad, len * 0.3) });
  }
  const coreGeo = new THREE.IcosahedronGeometry(2.2, 1);
  const cores = [];
  for (let i = 0; i < 9; i += 1) {
    const host = hulks[i % hulks.length].h;
    const m = new THREE.Mesh(coreGeo, coreMat);
    const glow = glowSprite(0x5ff4ff, 16, 0.8);
    m.add(glow);
    const wp = host.position.clone().add(new THREE.Vector3((r() - 0.5) * 50, (r() - 0.5) * 50, (r() - 0.5) * 50));
    m.position.copy(wp);
    g.add(m);
    cores.push({ m, glow, pos: wp, alive: true, progress: 0 });
  }
  return {
    object: g,
    hulks,
    cores,
    colliders: hulks.map((k) => ({ kind: 'sphere', obj: k.h, r: k.r * 0.6 })),
    dispose() {
      [scorched, rib, ember, coreMat, coreGeo, tex.map, tex.rough].forEach((x) => x.dispose());
      g.traverse((o) => {
        if (o.isSprite) o.material.dispose();
        else if (o.geometry && o.geometry !== coreGeo) o.geometry.dispose();
      });
    },
  };
}

/* ---------------- Umbra Gate ---------------- */

export function buildGate() {
  const tex = hullTextures(41, '#3a3440');
  tex.map.repeat.set(12, 1);
  const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.map, roughnessMap: tex.rough, metalness: 0.7, roughness: 0.45 });
  const vein = new THREE.MeshBasicMaterial({ color: 0xb04cff, toneMapped: false });
  vein.userData.bloom = true;
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(300, 22, 12, 120), stone);
  g.add(ring);
  const veinRing = new THREE.Mesh(new THREE.TorusGeometry(300, 23, 3, 120), vein);
  veinRing.scale.z = 0.12;
  g.add(veinRing);
  const pylonGeo = new THREE.BoxGeometry(30, 90, 40);
  const pylons = new THREE.InstancedMesh(pylonGeo, stone, 16);
  const d = new THREE.Object3D();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    d.position.set(Math.cos(a) * 330, Math.sin(a) * 330, 0);
    d.rotation.set(0, 0, a - Math.PI / 2);
    d.updateMatrix();
    pylons.setMatrixAt(i, d.matrix);
  }
  g.add(pylons);
  const veilTex = new THREE.CanvasTexture(
    canvas(256, 256, (c) => {
      const grd = c.createRadialGradient(128, 128, 10, 128, 128, 128);
      grd.addColorStop(0, 'rgba(255,255,255,0.0)');
      grd.addColorStop(0.55, 'rgba(150,80,255,0.15)');
      grd.addColorStop(0.92, 'rgba(200,120,255,0.55)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grd;
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i += 1) {
        c.strokeStyle = `rgba(210,160,255,${Math.random() * 0.25})`;
        c.beginPath();
        c.arc(128, 128, 40 + Math.random() * 85, Math.random() * 6, Math.random() * 6);
        c.stroke();
      }
    })
  );
  const veil = new THREE.Mesh(new THREE.CircleGeometry(290, 48), new THREE.MeshBasicMaterial({ map: veilTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  g.add(veil);
  return {
    object: g,
    veil,
    colliders: [{ kind: 'torusZ', R: 300, r: 30 }],
    dispose() {
      [stone, vein, pylonGeo, veilTex, veil.material, veil.geometry, ring.geometry, veinRing.geometry, tex.map, tex.rough].forEach((x) => x.dispose());
      pylons.dispose();
    },
  };
}

/* ---------------- Vesper and its relay beacon ---------------- */

export function buildVesper(sunDir) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: sunDir.clone() }, time: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vN = normalize(mat3(modelMatrix) * normal); vP = position; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW; uniform vec3 sunDir; uniform float time;
      float h(float n){ return fract(sin(n)*43758.5453); }
      float n1(float x){ float i=floor(x); float f=fract(x); return mix(h(i),h(i+1.0),f*f*(3.0-2.0*f)); }
      void main(){
        vec3 p = normalize(vP);
        float lat = p.y;
        float lon = atan(p.z, p.x);
        float band = n1(lat*14.0 + sin(lon*3.0+time*0.01)*0.6) * 0.6 + n1(lat*41.0 + lon*0.8) * 0.3 + n1(lat*90.0)*0.1;
        vec3 a = vec3(0.78,0.56,0.40); vec3 b = vec3(0.32,0.26,0.36); vec3 c = vec3(0.95,0.82,0.62);
        vec3 col = mix(b, a, band); col = mix(col, c, smoothstep(0.75,0.95,band));
        float storm = smoothstep(0.08,0.0,length(vec2(lon-1.2, (lat+0.28)*2.6)));
        col = mix(col, vec3(0.9,0.45,0.3), storm*0.8);
        float l = max(dot(vN, normalize(sunDir)), 0.0);
        vec3 V = normalize(cameraPosition - vW);
        float rim = pow(1.0 - max(dot(vN, V), 0.0), 3.0);
        vec3 lit = col * (0.06 + l * 1.15) + vec3(0.55,0.7,1.0) * rim * (0.25 + l*0.8);
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
  const g = new THREE.Group();
  const R = 1100;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), mat);
  g.add(planet);
  const ringTex = new THREE.CanvasTexture(
    canvas(1024, 8, (c, w) => {
      for (let x = 0; x < w; x += 1) {
        const t = x / w;
        const gap = Math.abs(t - 0.55) < 0.02 || Math.abs(t - 0.22) < 0.008;
        const a = gap ? 0.02 : 0.25 + Math.sin(t * 90) * 0.12 + Math.sin(t * 13) * 0.15 + Math.random() * 0.1;
        const v = 180 + Math.sin(t * 30) * 40;
        c.fillStyle = `rgba(${v},${v * 0.86},${v * 0.72},${Math.max(0, Math.min(1, a))})`;
        c.fillRect(x, 0, 1, 8);
      }
    })
  );
  ringTex.colorSpace = THREE.SRGBColorSpace;
  const inner = R * 1.3;
  const outer = R * 2.3;
  const ringGeo = new THREE.RingGeometry(inner, outer, 160, 1);
  const uv = ringGeo.attributes.uv;
  const pos = ringGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const len = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (len - inner) / (outer - inner), 0.5);
  }
  const ringMat = new THREE.MeshStandardMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1, metalness: 0 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2 + 0.22;
  g.add(ring);
  g.position.set(-900, -500, -2900);
  g.rotation.z = 0.3;

  // Relay beacon: a mast with a turning dish and a slow white strobe.
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8bec8, metalness: 0.8, roughness: 0.35 });
  const beacon = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 70, 8), metal);
  beacon.add(mast);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3.4), metal);
  dish.material = metal;
  dish.position.y = 30;
  dish.rotation.x = Math.PI / 2.4;
  beacon.add(dish);
  const strobe = glowSprite(0xffffff, 22);
  strobe.position.y = 40;
  beacon.add(strobe);
  const halo = glowSprite(0xffb254, 60, 0.25);
  halo.position.y = 5;
  beacon.add(halo);
  beacon.position.set(120, 20, -260);
  return {
    object: g,
    beacon,
    dish,
    strobe,
    mat,
    dispose() {
      [mat, ringTex, ringGeo, ringMat, planet.geometry, metal, mast.geometry, dish.geometry].forEach((x) => x.dispose());
      [strobe, halo].forEach((s) => s.material.dispose());
    },
  };
}

/** Space dust that streams past the camera so speed reads at a glance. */
export function buildDust(count = 600, size = 240) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 1) p[i] = (Math.random() - 0.5) * size;
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ color: 0xc9d6ff, size: 0.45, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return {
    object: pts,
    update(center) {
      const a = geo.attributes.position;
      const h = size / 2;
      for (let i = 0; i < count; i += 1) {
        let x = a.getX(i);
        let y = a.getY(i);
        let z = a.getZ(i);
        if (x - center.x > h) x -= size;
        else if (x - center.x < -h) x += size;
        if (y - center.y > h) y -= size;
        else if (y - center.y < -h) y += size;
        if (z - center.z > h) z -= size;
        else if (z - center.z < -h) z += size;
        a.setXYZ(i, x, y, z);
      }
      a.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Deep space sky: no horizon, stars on the whole sphere, a tilted galactic band lit by
 * the shared nebula clouds, and the eclipse with its corona. Replaces the hub sky, whose
 * warm horizon glow made open space look like a sunset.
 */
export function deepSkyMaterial(sunDir, nebula) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone().normalize() },
      time: { value: 0 },
      nebula: { value: nebula },
      band: { value: new THREE.Vector3(0.28, 0.9, 0.34).normalize() },
      warm: { value: new THREE.Color(0xff9a58) },
      cool: { value: new THREE.Color(0x5a46d8) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 sunDir; uniform float time; uniform sampler2D nebula;
      uniform vec3 band; uniform vec3 warm; uniform vec3 cool;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float stars(vec3 d, float scale, float cut){
        vec3 p = d * scale;
        vec3 c = floor(p);
        float h = hash(c);
        if (h < cut) return 0.0;
        vec3 o = vec3(hash(c + 1.7), hash(c + 3.1), hash(c + 5.3));
        float dist = length(fract(p) - o);
        return smoothstep(0.42, 0.0, dist) * (h - cut) / (1.0 - cut);
      }
      void main(){
        vec3 d = normalize(vDir);
        vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
        vec4 n = texture2D(nebula, uv);
        vec4 n2 = texture2D(nebula, vec2(fract(uv.x * 2.0 + 0.31), uv.y));
        float bandY = dot(d, band);
        float lane = exp(-bandY * bandY * 9.0);
        float core = exp(-bandY * bandY * 60.0);
        vec3 col = vec3(0.006, 0.008, 0.02) + vec3(0.01, 0.008, 0.02) * (1.0 - abs(bandY));
        float dens = n.r * (1.0 - n.b * 0.9);
        vec3 gas = mix(warm, cool, n.g);
        col += gas * dens * lane * 0.42;
        col += mix(cool, warm, n2.g) * n2.r * 0.06;
        col += vec3(0.55, 0.48, 0.62) * core * (0.12 + n2.r * 0.25) * (1.0 - n.b * 0.8);
        float s = stars(d, 260.0, 0.985) * 0.9 + stars(d, 620.0, 0.975) * 0.55 * (0.4 + lane);
        float big = stars(d, 90.0, 0.994);
        float tw = 0.75 + 0.25 * sin(time * 2.3 + hash(floor(d * 90.0)) * 40.0);
        vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.65), hash(floor(d * 260.0) + 9.0));
        col += tint * (s + big * 2.2 * tw);
        float a = acos(clamp(dot(d, sunDir), -1.0, 1.0));
        float disc = 1.0 - smoothstep(0.03, 0.032, a);
        float corona = exp(-pow((a - 0.034) * 90.0, 2.0)) * (0.85 + 0.15 * sin(time * 1.7 + atan(d.x, d.z) * 11.0));
        float streamer = pow(max(0.0, sin(atan(d.x - sunDir.x, d.y - sunDir.y) * 6.0)), 6.0) * exp(-a * 22.0);
        float halo = exp(-a * 9.0) * 0.35 + exp(-a * 2.6) * 0.06;
        col += vec3(1.0, 0.72, 0.42) * (corona * 2.4 + streamer * 0.8 + halo);
        col = mix(col, vec3(0.004, 0.0, 0.012), disc);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
