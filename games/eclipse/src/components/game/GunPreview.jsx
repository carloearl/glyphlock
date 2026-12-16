import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { cloneModel, hasModel, preloadAssets } from '@/game/assets';
import { dressGun, gunModelKey, studioEnv } from '@/game/gunskin';

/**
 * A live 3D turntable of the chosen main gun, built with the same model and the same
 * finish (gunskin.dressGun) the game uses in first person, so the gun you pick is the
 * gun you hold. Drag to turn it.
 */
export default function GunPreview({ gun, shape = 'rifle', accentHex = 0xffb254, wrap = null }) {
  const holder = useRef(null);
  const stage = useRef(null);
  const [ready, setReady] = useState(false);

  // One renderer for the life of the picker.
  useEffect(() => {
    const el = holder.current;
    if (!el) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 2.4, 0.05, 20);
    camera.position.set(0, 0.12, 2.15);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0x8090b0, 0x0a0710, 0.5));
    const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
    key.position.set(1.2, 1.6, 1.4);
    const rim = new THREE.PointLight(accentHex, 6, 4, 2);
    rim.position.set(-0.9, 0.35, -0.8);
    scene.add(key, rim);
    const pivot = new THREE.Group();
    scene.add(pivot);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 128), 0.55, 0.45, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const size = () => {
      const w = el.clientWidth || 300;
      const h = el.clientHeight || 130;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    size();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
    ro?.observe(el);

    let yaw = 0.6;
    let spin = 0.35;
    let drag = null;
    const down = (e) => {
      drag = e.clientX;
      spin = 0;
    };
    const move = (e) => {
      if (drag === null) return;
      yaw += (e.clientX - drag) * 0.012;
      drag = e.clientX;
    };
    const up = () => {
      drag = null;
      spin = 0.35;
    };
    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        })
      : null;
    io?.observe(el);
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      yaw += spin * dt;
      pivot.rotation.set(Math.sin(now * 0.0006) * 0.06, yaw, 0);
      composer.render();
    };
    raf = requestAnimationFrame(loop);

    stage.current = { renderer, scene, pivot, rim, env: studioEnv(renderer), current: null };
    preloadAssets().then(() => setReady(true));

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const s = stage.current;
      if (s?.current) {
        s.pivot.remove(s.current);
        s.current.traverse((o) => {
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        });
      }
      s?.env?.dispose();
      composer.dispose?.();
      renderer.dispose();
      renderer.forceContextLoss();
      el.removeChild(renderer.domElement);
      stage.current = null;
    };
  }, []);

  // Swap the model whenever the gun, operator or wrap changes.
  useEffect(() => {
    const s = stage.current;
    if (!s || !ready) return;
    if (s.current) {
      s.pivot.remove(s.current);
      s.current.traverse((o) => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      s.current = null;
    }
    const keyName = gunModelKey(gun, shape, 1);
    if (!hasModel(keyName)) return;
    const model = cloneModel(keyName, { ownMaterials: true });
    const acc = gun?.accentHex || accentHex;
    dressGun(model, { accentHex: acc, tint: gun?.tint || null, tier: 1, wrap, rich: true, env: s.env });
    // Centre it and fit its length to the frame.
    const box = new THREE.Box3().setFromObject(model.object);
    const centre = box.getCenter(new THREE.Vector3());
    const length = Math.max(box.max.x - box.min.x, 0.01);
    model.object.position.sub(centre);
    const holderGroup = new THREE.Group();
    holderGroup.add(model.object);
    holderGroup.scale.setScalar(1.55 / length);
    s.pivot.add(holderGroup);
    s.current = holderGroup;
    s.rim.color.setHex(acc);
  }, [ready, gun, shape, accentHex, wrap]);

  const glow = `#${(gun?.accentHex || accentHex).toString(16).padStart(6, '0')}`;
  return (
    <div
      className="relative mt-2 h-32 overflow-hidden rounded-xl border border-white/[0.06]"
      style={{ background: `radial-gradient(ellipse at 50% 60%, ${glow}22, #05070c 70%)` }}
    >
      <div ref={holder} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-6 bottom-3 h-px" style={{ background: `linear-gradient(90deg, transparent, ${glow}88, transparent)` }} />
      {!ready && (
        <p className="absolute inset-0 grid place-items-center font-mono text-[9px] uppercase tracking-[0.2em] text-white/35">Loading gun</p>
      )}
      <p className="pointer-events-none absolute right-2 top-1.5 font-mono text-[7px] uppercase tracking-[0.16em] text-white/30">Drag to turn</p>
    </div>
  );
}
