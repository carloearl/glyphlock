import * as THREE from 'three';
import { cloneModel, findClip, hasModel } from './assets';
import { glowTexture } from './art';
import { dressEnemy } from './armor';
import { createEnemyFactory as createShipFactory } from './models';
import { umbraModel } from './umbra';

/*
 * Enemies as real, animated characters (CC0 Quaternius models, see CREDITS.md).
 * Each enemy stands on the ground (walkers) or hovers (flyers), faces +Z, and has
 * an invisible hitbox plus a glowing weak point. If a model failed to load, the
 * older procedural ship is used instead so the game still runs.
 */

const FALLBACK_SHAPE = { drone: 'drone', swarmer: 'swarmer', lancer: 'lancer', sentinel: 'sentinel', brute: 'sentinel', warden: 'warden' };

export function createCharacterFactory() {
  const ships = createShipFactory();
  const glowTex = glowTexture();
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(0,0,0,0.6)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })(),
    transparent: true,
    depthWrite: false,
  });
  /** @type {Array<{dispose: () => void}>} */
  const owned = [hitMat, shadowGeo, shadowMat, shadowMat.map];
  const hitGeos = {};
  const eyeMats = {};

  function hitGeoFor(type, def) {
    if (!hitGeos[type]) {
      const g = def.walker
        ? new THREE.CylinderGeometry(def.hitR, def.hitR * 0.85, def.height * 0.94, 10)
        : new THREE.SphereGeometry(def.hitR, 10, 8);
      if (def.walker) g.translate(0, def.height * 0.47, 0);
      else g.translate(0, def.centerY, 0);
      hitGeos[type] = g;
      owned.push(g);
    }
    return hitGeos[type];
  }

  function eyeMatFor(def) {
    if (!eyeMats[def.emissive]) {
      eyeMats[def.emissive] = new THREE.SpriteMaterial({
        map: glowTex,
        color: def.emissive,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      owned.push(eyeMats[def.emissive]);
    }
    return eyeMats[def.emissive];
  }

  function buildFallback(type, def, hitScale) {
    const s = def.height * 0.45;
    const shipDef = { ...def, scale: s, hitR: def.hitR / s, critR: def.critR / s };
    const built = ships.build(FALLBACK_SHAPE[type] || 'drone', shipDef, hitScale);
    const outer = new THREE.Group();
    built.group.position.y = def.centerY;
    outer.add(built.group);
    built.hitbox.scale.setScalar(def.hitR * hitScale);
    built.hitbox.removeFromParent();
    built.hitbox.position.y = def.centerY;
    outer.add(built.hitbox);
    const baseEmissive = def.emissive;
    return {
      group: outer,
      hitbox: built.hitbox,
      shadow: built.shadow,
      spinners: built.spinners,
      pulsers: built.pulsers,
      mixer: null,
      play() {},
      setDissolve() {},
      setEdge() {},
      setRim() {},
      setFlash(hex) {
        built.coreMat.emissive.setHex(hex ?? baseEmissive);
      },
      dispose() {
        built.coreMat.dispose();
        built.shellMat.dispose();
      },
    };
  }

  function build(type, def, hitScale = 1) {
    if (!def.model || !hasModel(def.model)) return buildFallback(type, def, hitScale);

    const clone = cloneModel(def.model, { ownMaterials: true });
    const group = new THREE.Group();
    const body = clone.object;
    // Bigger roles reuse the soldier model at a larger size.
    if (def.fitScale) body.scale.multiplyScalar(def.fitScale);
    group.add(body);
    // Centre the body on the hitbox. The soldier's box was measured with its rifle held out
    // in front, which left the body standing behind the point that shots and crits aim at.
    const hips = body.getObjectByName('Hips') || body.getObjectByName('Torso');
    if (hips) {
      group.updateMatrixWorld(true);
      const hp = hips.getWorldPosition(new THREE.Vector3());
      body.position.x -= hp.x;
      body.position.z -= hp.z;
    }

    // One model can play several characters: hide the parts a role doesn't carry
    // (the gunner leaves the blade behind, the blade runner leaves the rifle) and recolour it.
    if (def.hide?.length) {
      const hidden = def.hide.map((n) => n.replace(/[.\s]/g, '').toLowerCase());
      body.traverse((o) => {
        const name = (o.name || '').replace(/[.\s_]/g, '').toLowerCase();
        if (hidden.some((h) => name === h || name.startsWith(`${h}`))) o.visible = false;
      });
    }
    if (def.tint) {
      clone.materials.forEach((m) => {
        const hex = def.tint[m.name];
        if (hex !== undefined && m.color) m.color.setHex(hex);
      });
    }

    // A faint glow in each enemy's colour so they read against the dusk.
    const fieldArmor = clone.materials.some(m => m.name === 'Eclipse field finish' && m.normalMap);
    const base = new Map();
    clone.materials.forEach((m) => {
      if (!m.emissive) return;
      if (fieldArmor && m.emissiveMap) {
        m.emissiveIntensity = Math.min(m.emissiveIntensity, 1);
        base.set(m, m.emissiveIntensity);
        return;
      }
      m.emissive.setHex(def.emissive);
      const glows = def.glowParts?.includes(m.name);
      if (!glows && def.walker && m.color) {
        m.roughness = Math.max(m.roughness ?? 0.5, /dark|black/i.test(m.name) ? .66 : .42);
        if (/dark|black/i.test(m.name)) m.metalness = .18;
      }
      m.emissiveIntensity = glows ? 0.9 : def.boss ? 0.16 : 0.1;
      base.set(m, m.emissiveIntensity);
    });

    // Armor in the style of the operator cards: sealed helm, glowing visor, plates.
    try {
      if (!fieldArmor || def.armor === 'vanguard' || def.armor === 'phantom') dressEnemy(body, def, clone.size?.y || def.height, def.fitScale || 1);
    } catch (err) {
      console.warn('[eclipse] armor skipped', err);
    }

    // The Umbra look: obsidian body, veins of light in the enemy's colour, a cold rim, and
    // the form-in / burn-out cut (see umbra.js). Armor pieces get the same treatment.
    const umbra = umbraModel(body, { ownMaterials: new Set(clone.materials), seam: def.emissive, seamGain: fieldArmor ? 0.14 : def.boss ? 2.2 : def.miniBoss ? 1.9 : 1.5 });

    // Weak point: a glowing eye/core where crits land.
    const eye = new THREE.Sprite(eyeMatFor(def));
    eye.position.set(0, def.critY, def.walker ? 0.12 * def.height * 0.3 : 0.15);
    eye.userData.bloom = true;
    eye.scale.setScalar(Math.max(0.3, def.critR * 1.6));
    group.add(eye);

    const hitbox = new THREE.Mesh(hitGeoFor(type, def), hitMat);
    if (hitScale !== 1) hitbox.scale.set(hitScale, 1, hitScale);
    group.add(hitbox);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.renderOrder = -1;

    const mixer = new THREE.AnimationMixer(body);
    const clips = clone.animations;
    const want = def.clips || {};
    const pick = (key, ...names) => findClip(clips, ...(want[key] ? [want[key], ...names] : names));
    const clip = {
      idle: pick('idle', 'Idle', 'Hover'),
      walk: pick('walk', 'Walk', 'Walk_Tall', 'Run', 'Hover'),
      run: pick('run', 'Run', 'Run_Tall', 'Walk', 'Hover'),
      shoot: pick('shoot', 'Shoot', 'Attack', 'Scan'),
      attack: pick('attack', 'Attack', 'Punch', 'Kick', 'SwordSlash', 'Scan'),
      hit: pick('hit', 'HitRecieve_1', 'HitReceive', 'Hit'),
      death: pick('death', 'Death', 'Dead'),
      roar: pick('roar', 'Jump', 'No'),
    };
    if (!clip.hit || !clip.idle || !clip.death) {
      // Art models with only Walk/Attack (or Hover/Scan): build the missing moves on the
      // main joint (Quaternius spine/chest, or the Hull bone on the field art).
      const skeleton = body.getObjectsByProperty('isBone',true);
      const joint = skeleton.find(o=>/spine|chest/i.test(o.name)) || skeleton.find(o=>/head|body|hull/i.test(o.name));
      if(joint){
        const rest=joint.quaternion.clone();
        const turn=(x,z=0)=>rest.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x,0,z)));
        const track=(times,qs)=>new THREE.QuaternionKeyframeTrack(joint.name+'.quaternion',times,qs.flatMap(q=>q.toArray()));
        if(!clip.hit) clip.hit=new THREE.AnimationClip('Eclipse hit',.17,[track([0,.05,.17],[rest,turn(-.18),rest])]);
        if(!clip.idle) clip.idle=new THREE.AnimationClip('Eclipse idle',2.4,[track([0,.6,1.2,1.8,2.4],[rest,turn(.035,.025),rest,turn(-.025,-.025),rest])]);
        if(!clip.death) clip.death=new THREE.AnimationClip('Eclipse death',.75,[track([0,.18,.75],[rest,turn(-.25,.12),turn(1.35,.35)])]);
      }
    }
    const actions = {};
    Object.entries(clip).forEach(([k, c]) => {
      if (!c) return;
      const a = mixer.clipAction(c);
      if (['shoot', 'attack', 'hit', 'death', 'roar'].includes(k)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = k === 'death';
      }
      actions[k] = a;
    });
    let loop = null;
    const startLoop = (name) => {
      const next = actions[name] || actions.idle;
      if (!next || next === loop) return;
      next.reset().fadeIn(0.2).play();
      if (loop) loop.fadeOut(0.2);
      loop = next;
    };
    startLoop(def.walker ? 'walk' : 'run');
    mixer.update(Math.random() * 2);

    let flashOn = false;
    return {
      group,
      hitbox,
      shadow,
      spinners: [],
      pulsers: [],
      mixer,
      eye,
      /** 0 = not there yet / burned away, 1 = whole. */
      setDissolve(v) {
        umbra.setDissolve(v);
        eye.visible = v > 0.85;
      },
      setEdge(hex) {
        umbra.setEdge(hex);
      },
      setRim(hex) {
        umbra.setRim(hex);
      },
      /** name: 'idle' | 'walk' | 'run' loop, or a one-shot 'shoot' | 'attack' | 'hit' | 'death' | 'roar'. Returns the clip length. */
      play(name, speed = 1) {
        const a = actions[name];
        if (!a) return 0;
        if (['idle', 'walk', 'run'].includes(name)) {
          startLoop(name);
          a.timeScale = speed;
          return a.getClip().duration;
        }
        a.reset();
        a.timeScale = speed;
        a.setEffectiveWeight(1);
        a.fadeIn(0.06).play();
        if (name === 'death' && loop) {
          loop.fadeOut(0.1);
          loop = null;
        }
        return a.getClip().duration / speed;
      },
      setFlash(hex) {
        const on = hex !== null && hex !== undefined;
        if (!on && !flashOn) return;
        flashOn = on;
        clone.materials.forEach((m) => {
          if (!m.emissive) return;
          if (on) {
            m.emissive.setHex(hex);
            m.emissiveIntensity = 0.85;
          } else {
            m.emissive.setHex(def.emissive);
            m.emissiveIntensity = base.get(m) ?? 0.1;
          }
        });
      },
      dispose() {
        mixer.stopAllAction();
        mixer.uncacheRoot(body);
        clone.materials.forEach((m) => m.dispose());
        umbra.dispose();
      },
    };
  }

  /* Pickups keep their light pillar (readable across the map) with a real object inside. */
  const pickupModel = { loot: 'lootbox', shield: 'medkit', cache: 'gun-heavy-2' };
  function buildPickup(kind, color) {
    const built = ships.buildPickup(kind === 'cache' ? 'loot' : kind, color);
    const key = pickupModel[kind];
    if (key && hasModel(key)) {
      const c = cloneModel(key);
      const obj = c.object;
      built.spinner.clear();
      if (kind === 'cache') {
        obj.scale.setScalar(0.85);
        obj.rotation.z = 0.25;
      } else {
        obj.position.y = -c.size.y * 0.5;
      }
      built.spinner.add(obj);
    }
    return built;
  }

  function dispose() {
    ships.dispose();
    owned.forEach((o) => o?.dispose?.());
  }

  return { build, buildPickup, dispose };
}
