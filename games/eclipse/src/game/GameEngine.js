import * as THREE from 'three';
import { ARENA_RADIUS, createArena, createEnvironment, createSky, groundHeight } from './world';
import { cloneModel, hasModel } from './assets';
import { levelBonus } from './progression';
import Sfx from './audio';
import { FieldPhysics } from './fieldPhysics';
import { enableHeightFog, loadTerrainSurface } from './terrainSurface';
import { CascadeSun } from './cascadeSun';
import { ImpactEffects } from './impactEffects';
import { TitanDrop } from './titans';
import { familyFor } from './families';
import { DEFAULT_OPERATORS } from './operatorClasses';
import { ENEMY_DEFS, createEnemyFactory } from './enemies';
import { MISSION_WAVES, UNDERBOSS_WAVES, WAVES_PER_LEVEL, WORLDS, firstWaveOf, levelDifficulty, roman, stageOf, worldFor } from './campaign';
import { UPGRADE_BY_ID, createMods, rollUpgrades } from './upgrades';
import { getKit } from './abilities';
import { glowTexture, hullTextures, plumeTexture, sparkTexture } from './art';
import { gearSummary, rollDrops, rollItem, withGear } from './loot';
import { QUALITY_TIERS, createComposer, detectQuality, pixelCapFor, saveQuality, savedQuality, shadowSizeFor } from './quality';
import Gadgets from './gadgets';
import { buildPlannedRoster, threatCap, threatOf, wavePlan } from './waves';
import RiftDirector from './director';
import { addBoxUv, buildCell, buildForearm, armorMaterials, coronaFlashTexture, dressGun, eclipseSightTexture, gunModelKey, studioEnv, wrapAlbedo } from './gunskin';
import { CORE, LAST_LIGHT, MAX_CORES, MAX_LIGHTS, SHARDS, SHARD_SLOTS, STIMS, hexCss, rollRelicDrop, shardMods, stimMods } from './relics';
import { levelLore, waveLore } from './lore';
import { swarmRoster, weeklyDiff } from './weekly';
import { AllySquad } from './allies';
import { umbraClock } from './umbra';
import { ARMOR_SHARE, EXPOSED_MULT, PRIMARIES, QUICK_DRAW, SIDEARM, SWAP_TIME, WRAPS, primaryFor, rollCrate } from './weapons';

import { CASES,entryAt } from './story/signals.mjs';
import { loadProgress } from './progression';
import {createFieldRelay} from './story/fieldRelay';
import {makeHorizon} from './story/environment';

const EYE = 1.66;
const CROUCH_EYE = 1.12;
const SLIDE_EYE = 0.98;
const UP = new THREE.Vector3(0, 1, 0);
const GRAVITY = 24;
const JUMP_SPEED = 7.4;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER = 0.14;
const SLIDE_TIME = 0.75;
const MOVE_DEAD_ZONE = 0.14;
const LOOK_BASE = 0.0022;
// Touch turning: a higher base gain, plus acceleration on fast swipes so a flick spins you around.
const TOUCH_GAIN = 2.5;
export const DEFAULT_SETTINGS = { lookSensitivity: 1.15, invertY: false, headBob: true, weaponSway: true, autoPistol: true, autoFire: false, buttonSize: 'normal', leftHanded: false, titanLoadout: null };
const DASH_SPEED = 21;
const DASH_TIME = 0.17;
const NOVA_RADIUS = 9;
const MAX_ENEMIES = 16;
// One side objective per regular wave. Finishing it pays score now and XP at the end of the match.
const OBJECTIVES = [
  { id: 'cores', label: (n) => `Land ${n} core hits`, goal: (w) => 4 + w * 2 },
  { id: 'chain', label: (n) => `Reach a ${n}-kill chain`, goal: (w) => Math.min(4 + w, 14) },
  { id: 'swift', label: (n) => `Clear the wave in ${n}s`, goal: (w) => 40 + w * 8 },
];
const TIER_NAMES = ['', 'Mk I', 'Mk II', 'Mk III'];
// Weapon caches: each Mk is a big step, and Mk III adds a perk of the gun's own (see tierPerk).
const TIER_DMG = [1, 1, 1.32, 1.7];
const TIER_FIRE = [1, 1, 0.88, 0.78];
const TIER_MAG = [1, 1, 1.25, 1.5];
const TIER_RELOAD = [1, 1, 0.85, 0.7];

/** What Mk III adds on top of the numbers, per gun. */
function tierPerk(pd, tier) {
  if (tier < 3) return {};
  if (pd.pellets) return { pellets: pd.pellets + 3, perk: '+3 pellets' };
  if (pd.splash) return { splash: { radius: pd.splash.radius * 1.3, dmg: pd.splash.dmg * 1.4 }, perk: 'Bigger blast' };
  if (pd.burst) return { burst: pd.burst + 2, charge: pd.charge * 0.7, perk: 'Seven-bolt burst, faster charge' };
  if (pd.beam) return { pierce: (pd.pierce || 0) + 2, perk: 'Beam pierces 2 more' };
  return { pierce: (pd.pierce || 0) + 1, perk: 'Rounds pierce' };
}

const TRAINING_STEPS = [
  { id: 'move', title: 'Move and strafe', hint: { touch: 'Drag on the left side of the screen to walk and strafe. Push the stick all the way to sprint. Tap the arrow to jump.', desk: 'Use W A S D to walk and strafe. Space jumps, C crouches, crouch while sprinting to slide.' } },
  { id: 'look', title: 'Look all the way around', hint: { touch: 'Drag on the right side of the screen to turn. Spin a full circle.', desk: 'Move the mouse to turn. Spin a full circle.' } },
  { id: 'shoot', title: 'Hit the targets', hint: { touch: 'Hold the fire button, and slide your thumb on it to aim. Glowing heads take extra damage.', desk: 'Click to fire. Glowing heads take extra damage.' } },
  { id: 'dash', title: 'Dash', hint: { touch: 'Tap the dash button. You are untouchable mid-dash.', desk: 'Press Shift to dash. You are untouchable mid-dash.' } },
  { id: 'ability', title: 'Use your ability', hint: { touch: 'Tap the big ability button above fire.', desk: 'Press Q to use your ability.' } },
  { id: 'loot', title: 'Grab the drop', hint: { touch: 'Walk into the light pillar. Better gear equips itself.', desk: 'Walk into the light pillar. Better gear equips itself.' } },
  { id: 'squad', title: 'Clear a live squad', hint: { touch: 'These shoot back. Use rocks and trees as cover.', desk: 'These shoot back. Use rocks and trees as cover.' } },
  { id: 'mini', title: 'Take down a Ravager', hint: { touch: 'A mini boss closes every wave. Dash away when it raises its arms for a ground slam.', desk: 'A mini boss closes every wave. Dash away when it raises its arms for a ground slam.' } },
];

const COMBO_TIERS = [
  { at: 0, mult: 1 },
  { at: 3, mult: 1.5 },
  { at: 6, mult: 2 },
  { at: 10, mult: 3 },
  { at: 16, mult: 4 },
  { at: 25, mult: 5 },
];

export function comboMultiplier(count) {
  let mult = 1;
  for (const tier of COMBO_TIERS) if (count >= tier.at) mult = tier.mult;
  return mult;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const rand = (min, max) => min + Math.random() * (max - min);

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function disposeObject(root) {
  root.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((m) => m.dispose());
    }
  });
}

function distanceToSegment(point, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t = len2 > 0 ? clamp01(((point.x - a.x) * abx + (point.y - a.y) * aby + (point.z - a.z) * abz) / len2) : 0;
  const x = a.x + abx * t - point.x;
  const y = a.y + aby * t - point.y;
  const z = a.z + abz * t - point.z;
  return Math.sqrt(x * x + y * y + z * z);
}

export default class GameEngine {
  constructor({
    canvas,
    onState,
    onGameOver,
    onPause,
    onUpgradeOffer,
    physicsApi,
    mobile = false,
    operator = DEFAULT_OPERATORS[0],
    mode = 'match',
  }) {
    this.mode = mode;
    this.missionLevel = 1;
    this.physicsApi=physicsApi;
    this.partyField=null;
    this.storyStage=null;
    this.canvas = canvas;
    this.onState = onState || (() => {});
    this.onGameOver = onGameOver || (() => {});
    this.onPause = onPause || (() => {});
    this.onUpgradeOffer = onUpgradeOffer || (() => {});
    // Set by the page: called when the player falls with a Last Light to spend.
    this.onDowned = null;
    this.mobile = mobile;
    this.operator = operator || DEFAULT_OPERATORS[0];

    this.listeners = new Set();
    this.enemies = [];
    this.shotPool=[];
    this.enemyById = new Map();
    this.hitboxes = [];
    this.projectiles = [];
    this.pickups = [];
    this.tracers = [];
    this.shocks = [];
    this.corpses = [];
    this.keys = new Set();
    this.groundY = groundHeight(0, 0);
    this.turnLeft = 0;
    this.moveInput = { x: 0, y: 0 };
    this.vel = new THREE.Vector3();
    this.pos = new THREE.Vector3(0, this.groundY, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.settings = { ...DEFAULT_SETTINGS };
    this.resetMotion();
    this.bob = 0;
    this.kick = 0;
    this.shake = 0;
    this.enemySeq = 0;
    this.bannerSeq = 0;
    this.lookTouch = null;
    this.onTarget = false;
    this.locked = false;
    this.active = false;
    this.paused = true;
    this.dead = false;
    this.running = true;
    this.time = 0;
    this.emitAcc = 0;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 150;
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
    this.resetStats();

    this.setup();
    this.loop();
  }

  /* ---------------- events (HUD juice) ---------------- */

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  fx(type, data = {}) {
    this.listeners.forEach((fn) => {
      try {
        fn(type, data);
      } catch {
        /* listener errors never break the game loop */
      }
    });
  }

  buzz(ms) {
    if (!this.mobile || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(ms);
    } catch {
      /* vibration unsupported */
    }
  }

  /* ---------------- stats ---------------- */

  resetStats() {
    this.clearTitan();
    this.frameWindow = [];
    this.frameWindowTime = 0;
    this.frameReport = null;
    this.hitStopUntil = 0;
    this.slowUntil = 0;
    this.kit = getKit(this.operator);
    this.progress = this.operator?.progress || { level: 1, powers: {} };
    this.baseMods = createMods();
    const loadout = this.operator?.loadout || {};
    this.gear = { weapon: loadout.weapon || null, core: loadout.core || null, armor: loadout.armor || null };
    this.weaponTier = 1;
    // Main gun for this run: the operator's standard gun or a field weapon picked before deploying.
    this.primaryId = PRIMARIES[this.startPrimary] ? this.startPrimary : 'standard';
    this.holsterReloadAt = 0;
    this.holsterReloadStart = 0;
    this.charge = 0;
    this.burstLeft = 0;
    this.nextBurst = 0;
    this.dryHints = 0;
    this.lastArmorSfx = 0;
    this.bossKills = 0;
    this.miniKills = 0;
    this.fragCount = 0;
    this.dashCritEnd = 0;
    this.training = null;
    this.trainingEndAt = 0;
    this.lootFound = 0;
    this.taken = {};
    this.upgradeLog = [];
    // Relics (see relics.js): extra lives, continues, stims and gun shards.
    this.cores = 0;
    // Eclipse Run (weekly) is one life: no starting Last Light.
    this.lights = this.mode === 'training' || this.weekly ? 0 : 1;
    // Strikes bring two AI teammates (see allies.js).
    this.allies?.dispose();
    // Online strikes bring real teammates instead.
    this.allies = this.strike && this.scene && !this.net ? new AllySquad(this) : null;
    this.netDowned = false;
    this.shards = [];
    this.stims = {};
    this.downed = false;
    this.checkpoint = null;
    this.transmission = null;
    this.transSeq = this.transSeq || 0;
    this.loreHeard = [];
    this.autoFiring = false;
    this.autoFireUntil = 0;
    this.slot = 'primary';
    this.applyMods();
    this.health = this.maxHealth;
    this.ammo = this.maxAmmo;
    this.reloading = false;
    this.reloadEnd = 0;
    this.score = 0;
    this.kills = 0;
    this.wave = 0;
    this.shots = 0;
    this.hits = 0;
    this.crits = 0;
    this.elapsed = 0;
    this.queue = [];
    this.spawnAt = 0;
    this.waveBreak = 0;
    this.plan = null;
    this.straggleAt = 0;
    this.stragglersMarked = false;
    this.gadgets?.reset();
    if (this.scene) this.setBlackout(false);
    this.offering = false;
    this.lastShot = -1;
    this.firing = false;
    this.combo = 0;
    this.comboEnd = 0;
    this.bestCombo = 0;
    this.hitStreak = 0;
    this.dashReadyAt = 0;
    this.dashCharges = this.maxDashCharges || 1;
    this.dashEnd = 0;
    this.invulnEnd = 0;
    this.dashDir = new THREE.Vector3(0, 0, -1);
    this.abilityReadyAt = 0;
    this.abilityEnd = 0;
    this.lastHurtAt = -10;
    this.waveDamage = 0;
    this.banner = null;
    this.boss = null;
    this.objective = null;
    this.objectivesDone = 0;
    this.rushAt = 0;
    this.rushUntil = 0;
    // Levels: a run moves through worlds; a mission stays on one.
    this.level = this.fieldJob || (this.mode === 'mission' ? this.missionLevel : this.entryLevel || 1);
    this.levelWave = 0;
    this.levelsCleared = 0;
    this.highestCleared = 0;
    this.flawlessWaves = 0;
    this.levelMark = { kills: 0, score: 0, elapsed: 0, flawless: 0 };
    this.missionDone = false;
    this.diff = levelDifficulty(this.level);
    // Weapons: primary and sidearm keep their own magazines.
    this.ammoStash = { sidearm: this.slotStats?.sidearm?.maxAmmo || SIDEARM.maxAmmo };
    this.swapEnd = 0;
    this.ammo = this.maxAmmo;
  }

  applyMods() {
    const op = this.operator || DEFAULT_OPERATORS[0];
    this.mods = withGear(this.baseMods, this.gear);
    const m = this.mods;
    // Socketed shards and running stims fold in on top of gear.
    const sh = shardMods(this.shards);
    const st = stimMods(this.stims, this.time || 0);
    m.dmgMult *= sh.dmg * st.dmg;
    m.fireMult *= sh.fire * st.fire;
    m.magMult *= sh.mag;
    m.reloadMult *= sh.reload;
    m.critBonus += sh.crit + st.crit;
    m.pierce = (m.pierce || 0) + sh.pierce;
    m.speedMult *= st.speed;
    this.shardHeal = sh.heal;
    this.stimTaken = st.taken;
    const pw = this.progress?.powers || {};
    const pRank = pw.passive || 0;
    const sRank = pw.signature || 0;
    const aRank = pw.ability || 0;
    const lb = levelBonus(this.progress?.level || 1);
    const tier = this.weaponTier || 1;

    let critBonus = this.kit.critBonus + m.critBonus;
    let bonusHealth = m.bonusHealth;
    let speedMult = m.speedMult;
    let dashMult = m.dashCdMult;
    this.damageTaken = this.kit.damageTaken;
    this.calibratedEvery = 5;
    this.pierce = m.pierce || 0;
    this.regen = m.regen || 0;
    this.regenDelay = 3;
    this.fragRank = 0;
    this.maxDashCharges = 1;
    this.dashCritRank = 0;

    // Passive power ranks.
    if (this.kit.passiveId === 'calibrated') {
      critBonus += 0.05 * pRank;
      this.calibratedEvery = Math.max(2, 5 - Math.floor(pRank / 2));
    } else if (this.kit.passiveId === 'thrusters') {
      speedMult *= 1 + 0.04 * pRank;
      dashMult *= 1 - 0.05 * pRank;
    } else if (this.kit.passiveId === 'bulkhead') {
      this.damageTaken = Math.max(0.5, this.kit.damageTaken - 0.03 * pRank);
      bonusHealth += 6 * pRank;
    } else if (this.kit.passiveId === 'overcharge') {
      critBonus += 0.08 * pRank;
    }

    // Signature powers (unlock at level 3).
    if (sRank > 0) {
      if (this.operator?.id === 'vanguard' || this.kit.passiveId === 'calibrated') this.fragRank = sRank;
      else if (this.kit.passiveId === 'thrusters') {
        this.maxDashCharges = 2;
        if (sRank >= 2) dashMult *= 0.8;
        if (sRank >= 3) this.dashCritRank = 1;
      } else if (this.kit.passiveId === 'bulkhead') {
        this.regen += 2 + 2 * sRank;
        if (sRank >= 3) this.regenDelay = 2;
      } else if (this.kit.passiveId === 'overcharge') this.pierce += sRank;
    }

    this.maxHealth = Math.round((op.maxHealth || 100) * (1 + lb.health) + bonusHealth);
    const pd = this.primaryDef();
    this.slotStats = {
      primary: {
        ...pd,
        ...tierPerk(pd, tier),
        maxAmmo: Math.max(1, Math.round(pd.maxAmmo * m.magMult * TIER_MAG[tier])),
        reloadTime: pd.reloadTime * m.reloadMult * TIER_RELOAD[tier],
        fireInterval: pd.fireInterval * (pd.beam ? 1 : m.fireMult) * TIER_FIRE[tier],
        damage: pd.damage * m.dmgMult * (1 + lb.dmg) * TIER_DMG[tier] * (pd.beam ? 1 / m.fireMult : 1),
        critMult: 1.6 + critBonus,
      },
      sidearm: {
        ...SIDEARM,
        accentHex: op.accentHex || 0xffb254,
        tracerHex: op.tracerHex || 0xffe4b8,
        maxAmmo: Math.max(1, Math.round(SIDEARM.maxAmmo * m.magMult)),
        reloadTime: SIDEARM.reloadTime * m.reloadMult,
        fireInterval: SIDEARM.fireInterval * m.fireMult,
        damage: SIDEARM.damage * m.dmgMult * (1 + lb.dmg) * (1 + 0.15 * (tier - 1)),
        critMult: 1.6 + critBonus + SIDEARM.critBonus,
      },
    };
    this.useSlotStats();
    this.moveSpeed = (op.speed || 6.4) * speedMult;
    this.dashCooldown = this.kit.dashCooldown * dashMult;
    this.abilityCooldown = this.kit.ability.cooldown * m.abilityCdMult * (1 - 0.07 * aRank);
    this.abilityDuration = this.kit.ability.duration * (1 + 0.1 * aRank);
    this.novaMult = 1 + 0.15 * aRank;
    this.novaRadius = NOVA_RADIUS + 0.6 * aRank;
    if (this.dashCharges > this.maxDashCharges) this.dashCharges = this.maxDashCharges;
  }

  /** Copies the active weapon's numbers into the fields the rest of the engine reads. */
  useSlotStats() {
    const s = this.slotStats[this.slot || 'primary'] || this.slotStats.primary;
    this.maxAmmo = s.maxAmmo;
    this.reloadTime = s.reloadTime;
    this.fireInterval = s.fireInterval;
    this.damage = s.damage;
    this.critMult = s.critMult;
    this.wp = s;
  }

  /** The main gun's profile: the operator's standard gun, or the field weapon in hand. */
  primaryDef() {
    return primaryFor(this.primaryId, this.operator || DEFAULT_OPERATORS[0]);
  }

  /** Picked on the deploy screen: the main gun to start the next run with, and the wrap. */
  setLoadout({ primary, wrap } = {}) {
    if (primary !== undefined) this.startPrimary = PRIMARIES[primary] ? primary : 'standard';
    if (wrap !== undefined) this.wrapId = WRAPS.some((w) => w.id === wrap) ? wrap : 'factory';
    if (!this.active || this.dead) {
      this.primaryId = PRIMARIES[this.startPrimary] ? this.startPrimary : 'standard';
      this.applyMods();
      this.ammo = this.maxAmmo;
      this.rebuildWeapon();
      this.emitState();
    }
  }

  /** A weapon crate: the main gun becomes a field weapon for the rest of the run (tier is kept). */
  equipPrimary(id) {
    if (!PRIMARIES[id]) return;
    this.primaryId = id;
    this.applyMods();
    this.ammoStash.primary = this.slotStats.primary.maxAmmo;
    if (this.slot === 'primary') {
      this.ammo = this.maxAmmo;
      this.reloading = false;
    }
    this.holsterReloadAt = 0;
    this.charge = 0;
    this.burstLeft = 0;
    this.rebuildWeapon();
    const def = PRIMARIES[id];
    this.setBanner(def.name, def.role, 'good');
    this.sfx.combo();
    this.buzz(40);
    this.fx('weaponUp', { name: def.name, crate: true });
  }

  /** 1 = primary, 2 = sidearm. Swapping cancels a reload and keeps each magazine as it was. */
  switchWeapon(slot) {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    const next = slot === 'sidearm' ? 'sidearm' : 'primary';
    if (next === this.slot || this.time < this.swapEnd) return;
    // Quick draw: pulling the pistol when the main gun is dry or mid-reload is near instant,
    // and the main gun keeps reloading in the holster.
    const quick = next === 'sidearm' && (this.ammo <= 0 || this.reloading);
    if (this.slot === 'primary' && this.ammo < this.maxAmmo && (quick || this.ammo <= this.maxAmmo * 0.25)) {
      this.holsterReloadStart = this.time;
      this.holsterReloadAt = this.time + this.reloadTime * (this.reloading ? Math.max(0.2, (this.reloadEnd - this.time) / this.reloadTime) : 1);
    }
    this.ammoStash[this.slot] = this.ammo;
    this.reloading = false;
    this.charge = 0;
    this.burstLeft = 0;
    this.slot = next;
    this.useSlotStats();
    this.ammo = Math.min(this.maxAmmo, this.ammoStash[next] ?? this.maxAmmo);
    if (next === 'primary') this.holsterReloadAt = 0;
    this.swapTime = quick ? QUICK_DRAW : SWAP_TIME;
    this.swapEnd = this.time + this.swapTime;
    this.showWeapon();
    this.sfx.swap();
    this.fx('swap', { slot: next, quick });
    if (quick) this.fx('note', { text: 'Quick draw · main gun reloads in the holster' });
    this.emitState();
  }

  toggleWeapon() {
    this.switchWeapon(this.slot === 'primary' ? 'sidearm' : 'primary');
  }

  /** Both guns ride on the camera; only the drawn one is visible. */
  showWeapon() {
    if (!this.weapons) return;
    this.weapons.primary.visible = !this.titan?.piloted && this.slot === 'primary';
    this.weapons.sidearm.visible = !this.titan?.piloted && this.slot === 'sidearm';
    this.weapon = this.weapons[this.slot] || this.weapons.primary;
  }

  /** Both magazines full: after an upgrade pick or a new level. */
  refillAmmo() {
    this.ammo = this.maxAmmo;
    const other = this.slot === 'primary' ? 'sidearm' : 'primary';
    this.ammoStash[other] = this.slotStats[other].maxAmmo;
    this.reloading = false;
    this.holsterReloadAt = 0;
  }

  /** Restyles the arena for a world and rebuilds the sky light that goes with it. */
  applyWorld(world) {
    if (!world || !this.arena?.applyWorld(world)) return;
    this.clearCorpses(); this.physics?.dispose();
    this.physics=new FieldPhysics(this.scene,this.obstacles,this.physicsApi);
    this.impacts?.clear();
    this.world = world;
    this.horizon?.set(Math.max(0,WORLDS.findIndex(w=>w.id===world.id)));
    this.renderer.toneMappingExposure = world.exposure;
    if (this.envMap) {
      try {
        const env = createEnvironment(this.renderer, this.arena.sunDir, world);
        this.envMap.dispose();
        this.envMap = env;
        this.scene.environment = env.texture;
      } catch {
        /* keep the old sky light */
      }
    }
    this.scene.environmentIntensity = world.env;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setOperator(operator) {
    if (!operator) return;
    this.operator = operator;
    this.resetStats();
    if (this.muzzle) {
      this.muzzle.color.setHex(operator.accentHex || 0xffc477);
    }
    this.rebuildWeapon();
    this.emitState();
  }

  setup() {
    enableHeightFog();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.mobile ? 80 : 76, 1, 0.08, 620);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.mobile,
      powerPreference: 'high-performance',
    });
    // Phones render at a capped pixel ratio, and drop lower on their own if the frame rate sags.
    this.qualitySetting = savedQuality();
    this.quality = this.qualitySetting === 'auto' ? detectQuality(this.renderer, this.mobile) : this.qualitySetting;
    this.maxPixelRatio = pixelCapFor(this.quality, this.mobile);
    this.pixelRatio = this.maxPixelRatio;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.perf = { frames: 0, time: 0, low: 0, high: 0 };
    this.canvas.style.touchAction = 'none';
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.world = WORLDS[0];
    this.renderer.toneMappingExposure = this.world.exposure;
    // Real sun shadows. The map follows the player and is redrawn every frame on high,
    // every other frame on phones, which keeps 60 fps within reach.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.quality === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.shadowFrame = 0;

    this.arena = createArena(this.scene, { mobile: this.mobile });
    this.releaseSurface=loadTerrainSurface(this.renderer,this.arena.terrainMaterial);
    this.sun = this.arena.sun;
    this.applyShadowQuality(this.quality);
    try {
      this.envMap = createEnvironment(this.renderer, this.arena.sunDir, this.world);
      this.scene.environment = this.envMap.texture;
      this.scene.environmentIntensity = this.world.env;
    } catch {
      // No float render targets on this GPU: brighten the hemisphere light instead.
      this.envMap = null;
      if (this.arena.hemi) this.arena.hemi.intensity = 1.1;
    }
    this.obstacles = this.arena.obstacles;
    this.physics = new FieldPhysics(this.scene,this.obstacles,this.physicsApi);
    this.horizon = makeHorizon(this.scene);
    this.horizon.set(0);
    this.relay = createFieldRelay(this);
    this.sky = createSky();
    this.ambientTime = 0;
    this.factory = createEnemyFactory();

    this.sfx = new Sfx();
    this.gadgets = new Gadgets(this);
    this.director = new RiftDirector(this);
    this.muzzle = new THREE.PointLight(0xffc477, 0, 11, 2);
    this.scene.add(this.muzzle);

    this.weapons = { primary: this.buildWeapon(), sidearm: this.buildSidearm() };
    this.camera.add(this.weapons.primary, this.weapons.sidearm);
    this.showWeapon();

    this.bulletGeo = new THREE.SphereGeometry(0.17, 8, 8);
    this.shotMats = {
      orb: new THREE.MeshBasicMaterial({ color: 0xff7a3d, fog: false }),
      spread: new THREE.MeshBasicMaterial({ color: 0xffa04d, fog: false }),
      lance: new THREE.MeshBasicMaterial({ color: 0xc4a8ff, fog: false }),
      boss: new THREE.MeshBasicMaterial({ color: 0xff3b2f, fog: false }),
    };
    this.shotGlow = {};
    Object.entries({ orb: 0xff6a2a, spread: 0xff9440, lance: 0xb28cff, boss: 0xff2a20 }).forEach(([kind, color]) => {
      this.shotGlow[kind] = new THREE.SpriteMaterial({
        map: glowTexture(),
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
    });
    this.sparkTex = sparkTexture();
    this.impacts=new ImpactEffects(this.scene,this.mobile);
    this.tracerGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 5, 1, true);
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 48);
    this.flashGeo = new THREE.SphereGeometry(1, 14, 10);
    this.pickupGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.pickupMats = {
      shield: new THREE.MeshBasicMaterial({ color: 0x4fffd0, fog: false }),
      flux: new THREE.MeshBasicMaterial({ color: 0xc084fc, fog: false }),
    };
    this.pickupHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      wireframe: true,
      fog: false,
    });

    this.composer = createComposer(this.renderer, this.scene, this.camera, this.quality);

    this.updateCameraTransform();
    this.resize();

    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    // Rotating the phone or entering full screen changes the canvas size without always firing
    // a window resize on Android, so watch the canvas box itself too.
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    document.addEventListener('fullscreenchange', this.onResize);
    window.screen?.orientation?.addEventListener?.('change', this.onResize);
    this.onVisibility = () => {
      // Looping engine sounds (race, space) must not keep playing behind a closed screen.
      const ac = this.sfx?.ctx;
      if (document.hidden) {
        this.requestPause();
        ac?.suspend?.().catch(() => {});
      } else if (ac?.state === 'suspended') ac.resume?.().catch(() => {});
    };
    document.addEventListener('visibilitychange', this.onVisibility);
    this.bindDesktop();
    this.bindTouch();
  }

  /** First-person gun: a real model per class and tier, with an armoured forearm holding it. */
  currentWrap() {
    const w = WRAPS.find((x) => x.id === this.wrapId);
    return w && w.color !== null ? w : null;
  }

  /** Paints a weapon wrap onto a gun's materials. Returns the materials that animate. */
  applyWrap(materials, wrap) {
    if (!wrap) return [];
    const tmp = new THREE.Color(wrap.color);
    const finish = wrapAlbedo(wrap);
    materials.forEach((m) => {
      if (m.color) m.color.lerp(tmp, 0.72);
      if (finish && 'map' in m) {
        m.map = finish;
        m.color?.set(0xe0e0e0);
        m.needsUpdate = true;
      }
      if (m.emissive) {
        m.emissive.setHex(wrap.glow);
        m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 0.22);
      }
      if ('metalness' in m && wrap.metal !== undefined) m.metalness = wrap.metal;
      if ('roughness' in m && wrap.rough !== undefined) m.roughness = wrap.rough;
    });
    return wrap.pulse || wrap.prism ? materials.filter((m) => m.emissive) : [];
  }

  buildWeapon() {
    const op = this.operator || DEFAULT_OPERATORS[0];
    const pd = this.primaryDef();
    const tier = this.weaponTier || 1;
    const key = gunModelKey(pd, op.weaponShape, tier);
    if (!hasModel(key)) return this.buildProceduralWeapon();

    const accentHex = pd.accentHex || op.accentHex || 0xffb254;
    const rich = this.quality !== 'low';
    const env = studioEnv(this.renderer);
    const group = new THREE.Group();
    const gun = cloneModel(key, { ownMaterials: true });
    const length = gun.size.x;
    gun.object.rotation.y = Math.PI / 2; // model barrels point +X; first person looks down -Z
    gun.object.position.set(0, 0, -length * 0.1);
    // Same finish as the loadout preview: carbon plates, brushed metal, accent seams.
    const wrap = this.currentWrap();
    const mats = dressGun(gun, { accentHex, tint: pd.tint || null, tier, wrap, rich, env });
    const wrapMats = wrap && (wrap.pulse || wrap.prism) ? mats.filter((m) => m.userData.seam) : [];
    group.add(gun.object);
    const muzzleZ = -length * 0.6 - 0.02;
    // Anchors in viewmodel space: the sight line, the cell port underneath, the vent on the right.
    const box = new THREE.Box3().setFromObject(gun.object);
    const span = box.max.z - box.min.z;
    const sightPos = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + 0.035, box.min.z + span * 0.3);
    const magAnchor = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + 0.03, box.min.z + span * 0.55);
    const port = new THREE.Vector3(box.max.x, box.max.y - 0.03, box.min.z + span * 0.5);
    const env2 = env;
    const mag = buildCell(accentHex, { radius: 0.024, length: 0.1, env: env2, rich });
    mag.mesh.visible = false;
    mag.mesh.position.copy(magAnchor);
    group.add(mag.mesh);
    const sight = this.makeSight(accentHex, sightPos);
    group.add(sight);

    const arm = buildForearm(accentHex, rich, { env });
    arm.position.set(0.02, -0.11, 0.02 - length * 0.08);
    arm.rotation.set(-0.38, 0.12, 0.05);
    group.add(arm);

    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: pd.tracerHex || op.tracerHex || accentHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    flash.position.set(0, 0.04, muzzleZ);
    flash.scale.setScalar(0.001);
    group.add(flash);

    const flash2 = this.makeCorona(pd.tracerHex || op.tracerHex || accentHex, muzzleZ);
    group.add(flash2);
    group.userData = {
      coils: [],
      spinner: null,
      flash,
      flash2,
      coilMat: null,
      wrapMats,
      wrap,
      sight,
      mag: mag.mesh,
      magGlow: mag.glow,
      magAnchor,
      port,
      accentHex,
      ads: [-sightPos.x, -sightPos.y, Math.min(-0.3, -0.1 - box.max.z)],
    };
    group.position.set(0.22, -0.21, -0.5);
    group.rotation.y = -0.05;
    return group;
  }

  /** The Eclipse sight: a ring of corona light that fades in over the gun while aiming. */
  makeSight(accentHex, at) {
    const sight = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: eclipseSightTexture(),
        color: accentHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      })
    );
    sight.position.copy(at);
    sight.scale.setScalar(0.085);
    sight.renderOrder = 10;
    return sight;
  }

  /** Second muzzle layer: uneven corona rays around the flash, like the eclipsed sun. */
  makeCorona(colorHex, muzzleZ) {
    const corona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coronaFlashTexture(),
        color: colorHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    corona.position.set(0, 0.04, muzzleZ - 0.02);
    corona.scale.setScalar(0.001);
    return corona;
  }

  /** Aim down the Eclipse sight. Phones toggle it with a button; desktop holds the right mouse button. */
  setAim(value) {
    this.aiming = Boolean(value) && this.active && !this.paused && !this.dead;
    this.emitState();
  }

  toggleAim() {
    this.setAim(!this.aiming);
  }

  /** The reload: the spent power cell drops out under the gun, a fresh one rises and locks in. */
  updateReloadCell(wd, rp) {
    if (!wd.mag || !wd.magAnchor) return;
    const m = wd.mag;
    if (rp >= 0.12 && rp < 0.42) {
      const t = (rp - 0.12) / 0.3;
      m.visible = true;
      m.position.set(wd.magAnchor.x + t * 0.02, wd.magAnchor.y - t * t * 0.32, wd.magAnchor.z + t * 0.03);
      m.rotation.set(t * 1.3, 0, t * 0.5);
      wd.magGlow.opacity = 1 - t * 0.75;
    } else if (rp >= 0.5 && rp < 0.84) {
      const t = (rp - 0.5) / 0.34;
      const e = 1 - (1 - t) ** 3;
      m.visible = true;
      m.position.set(wd.magAnchor.x, wd.magAnchor.y - (1 - e) * 0.24, wd.magAnchor.z);
      m.rotation.set((1 - e) * -0.4, 0, 0);
      wd.magGlow.opacity = 0.35 + e * 0.65;
      if (t > 0.92 && !this.cellLocked) {
        this.cellLocked = true;
        this.sfx.blip?.({ from: 1400, to: 900, dur: 0.05, type: 'square', gain: 0.04 });
      }
    } else {
      m.visible = false;
      if (rp < 0.5) this.cellLocked = false;
    }
  }

  /** Each shot vents a spent power cell from the right side; it tumbles, glows out and lands. */
  ejectCell() {
    const wd = this.weapon?.userData;
    if (!wd?.port || (this.wp && this.wp.beam)) return;
    if (this.time - (this.lastCellAt || 0) < 0.07) return;
    this.lastCellAt = this.time;
    if (!this.cells) {
      this.cells = [];
      const env = studioEnv(this.renderer);
      const rich = this.quality !== 'low';
      for (let i = 0; i < 14; i += 1) {
        const c = buildCell(0xffb254, { radius: 0.008, length: 0.03, env, rich });
        c.mesh.visible = false;
        this.scene.add(c.mesh);
        this.cells.push({ mesh: c.mesh, glow: c.glow, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
      }
      this.cellIndex = 0;
    }
    const cell = this.cells[this.cellIndex];
    this.cellIndex = (this.cellIndex + 1) % this.cells.length;
    this.weapon.updateWorldMatrix(true, false);
    this.weapon.localToWorld(cell.mesh.position.copy(wd.port));
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const out = 1.3 + Math.random() * 0.6;
    cell.vel.set(rx * out + this.vel.x * 0.8, 1.2 + Math.random() * 0.6, rz * out + this.vel.z * 0.8);
    cell.spin.set(Math.random() * 18 - 9, Math.random() * 18 - 9, Math.random() * 18 - 9);
    cell.life = 1.1;
    cell.glow.color.setHex(wd.accentHex || 0xffb254);
    cell.glow.opacity = 1;
    cell.mesh.visible = true;
  }

  updateCells(dt) {
    if (!this.cells) return;
    const floor = this.pos.y + 0.01;
    for (let i = 0; i < this.cells.length; i += 1) {
      const c = this.cells[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vel.y -= 9.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      if (c.mesh.position.y < floor) {
        c.mesh.position.y = floor;
        c.vel.y = Math.abs(c.vel.y) * 0.3;
        c.vel.x *= 0.5;
        c.vel.z *= 0.5;
        c.spin.multiplyScalar(0.4);
      }
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
      c.glow.opacity = Math.min(1, c.life / 0.6);
    }
  }

  rebuildWeapon() {
    if (!this.camera || !this.weapons) return;
    Object.values(this.weapons).forEach((w) => {
      this.camera.remove(w);
      disposeObject(w);
    });
    this.weapons = { primary: this.buildWeapon(), sidearm: this.buildSidearm() };
    this.camera.add(this.weapons.primary, this.weapons.sidearm);
    if (this.muzzle) this.muzzle.color.setHex(this.primaryDef().accentHex || this.operator?.accentHex || 0xffc477);
    this.showWeapon();
  }

  /** The sidearm, built from shapes: slide, frame, grip, an accent strip and the glove. */
  buildSidearm() {
    const op = this.operator || DEFAULT_OPERATORS[0];
    const accentHex = op.accentHex || 0xffb254;
    const group = new THREE.Group();
    const kit = armorMaterials(accentHex, this.quality !== 'low', studioEnv(this.renderer));
    const dark = kit.plate;
    const steel = kit.metal;
    const glow = kit.glow;
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.05, 0.24), steel);
    slide.position.set(0, 0.03, -0.06);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.034, 0.2), dark);
    frame.position.set(0, -0.005, -0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.062), dark);
    grip.position.set(0, -0.07, 0.04);
    grip.rotation.x = -0.28;
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 5, 12, Math.PI), dark);
    guard.rotation.set(0, Math.PI / 2, Math.PI);
    guard.position.set(0, -0.03, -0.005);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.008, 0.16), glow);
    strip.position.set(0, 0.012, -0.07);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.012), glow);
    sight.position.set(0, 0.062, -0.17);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.19);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.09), dark);
    glove.position.set(0, -0.075, 0.05);
    glove.rotation.x = -0.28;
    const forearm = buildForearm(accentHex, this.quality !== 'low', { radius: 0.06, length: 0.36, env: studioEnv(this.renderer) });
    forearm.rotation.x = -0.3;
    forearm.position.set(0.01, -0.1, 0.06);
    group.add(slide, frame, grip, guard, strip, sight, barrel, glove, forearm);
    addBoxUv(group);
    // Astra's sidearm.glb (art slot) replaces the shape-built pistol when it is listed in art.json.
    if (hasModel('gun-sidearm')) {
      [slide, frame, grip, guard, strip, sight, barrel].forEach((m) => (m.visible = false));
      const art = cloneModel('gun-sidearm', { ownMaterials: true });
      art.object.rotation.y = Math.PI / 2;
      art.object.position.set(0, 0.0, -0.06);
      group.add(art.object);
    }
    const wrap = this.currentWrap();
    const wrapMats = this.applyWrap([steel], wrap);
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: op.tracerHex || accentHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    flash.position.set(0, 0.03, -0.22);
    flash.scale.setScalar(0.001);
    group.add(flash);
    const ringSight = this.makeSight(accentHex, new THREE.Vector3(0, 0.095, -0.15));
    ringSight.scale.setScalar(0.07);
    const flash2 = this.makeCorona(op.tracerHex || accentHex, -0.22);
    group.add(ringSight, flash2);
    group.userData = {
      coils: [],
      spinner: null,
      flash,
      flash2,
      coilMat: null,
      base: [0.17, -0.19, -0.4],
      wrapMats,
      wrap,
      sight: ringSight,
      port: new THREE.Vector3(0.03, 0.04, -0.06),
      accentHex,
      ads: [0, -0.095, -0.34],
    };
    group.position.set(0.17, -0.19, -0.4);
    group.visible = false;
    return group;
  }

  buildProceduralWeapon() {
    const op = this.operator || DEFAULT_OPERATORS[0];
    const shape = op.weaponShape || 'rifle';
    const accentHex = op.accentHex || 0xffb254;
    const hullA = hullTextures(0);
    const hullB = hullTextures(1);

    const group = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({
      map: hullA.map,
      emissiveMap: hullA.emissiveMap,
      emissive: accentHex,
      emissiveIntensity: 0.9,
      color: 0x8c95a8,
      metalness: 0.7,
      roughness: 0.36,
    });
    const metal = new THREE.MeshStandardMaterial({ map: hullB.map, color: 0x3a4254, metalness: 0.88, roughness: 0.28 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x10151f, metalness: 0.92, roughness: 0.22 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentHex, fog: false });
    const coilMat = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.9, fog: false });

    const box = (w, h, d, mat, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const tube = (r1, r2, len, mat, x, y, z, seg = 12) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const coils = [];
    const coil = (r, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 6, 20), coilMat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      coils.push(mesh);
      return mesh;
    };

    let muzzleZ = -0.74;
    let spinner = null;

    if (shape === 'smg') {
      box(0.11, 0.13, 0.4, armor, 0, 0, -0.02);
      box(0.09, 0.05, 0.3, metal, 0, 0.09, -0.04);
      tube(0.022, 0.024, 0.36, darkMetal, 0.028, 0.035, -0.36);
      tube(0.022, 0.024, 0.36, darkMetal, -0.028, 0.035, -0.36);
      box(0.05, 0.16, 0.07, metal, 0, -0.13, 0.04).rotation.x = 0.25;
      box(0.045, 0.12, 0.06, metal, 0, -0.1, -0.2).rotation.x = -0.2;
      box(0.014, 0.022, 0.3, glowMat, 0.058, 0.03, -0.03);
      box(0.014, 0.022, 0.3, glowMat, -0.058, 0.03, -0.03);
      coil(0.06, 0, 0.035, -0.3);
      coil(0.06, 0, 0.035, -0.42);
      muzzleZ = -0.56;
    } else if (shape === 'heavy') {
      box(0.18, 0.18, 0.62, armor, 0, 0, -0.05);
      box(0.14, 0.06, 0.5, metal, 0, 0.12, -0.08);
      const drum = new THREE.Group();
      drum.position.set(0, 0.02, -0.5);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 8), darkMetal);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0);
        drum.add(barrel);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), metal);
      hub.rotation.x = Math.PI / 2;
      hub.position.z = 0.12;
      drum.add(hub);
      group.add(drum);
      spinner = drum;
      const ammo = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 14), metal);
      ammo.rotation.z = Math.PI / 2;
      ammo.position.set(0, -0.13, -0.08);
      group.add(ammo);
      box(0.024, 0.04, 0.42, glowMat, 0.095, 0.06, -0.06);
      box(0.024, 0.04, 0.42, glowMat, -0.095, 0.06, -0.06);
      coil(0.1, 0, 0.02, -0.34);
      muzzleZ = -0.76;
    } else if (shape === 'lance') {
      box(0.1, 0.13, 0.6, armor, 0, 0, -0.06);
      box(0.07, 0.05, 0.44, metal, 0, 0.09, -0.06);
      const prongL = box(0.022, 0.05, 0.5, darkMetal, 0.045, 0.02, -0.56);
      const prongR = box(0.022, 0.05, 0.5, darkMetal, -0.045, 0.02, -0.56);
      prongL.rotation.y = 0.03;
      prongR.rotation.y = -0.03;
      const arc = new THREE.Mesh(
        new THREE.PlaneGeometry(0.07, 0.46),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          map: plumeTexture(),
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        })
      );
      arc.rotation.x = Math.PI / 2;
      arc.position.set(0, 0.02, -0.56);
      group.add(arc);
      coils.push(arc);
      box(0.02, 0.02, 0.52, glowMat, 0, 0.12, -0.12);
      tube(0.03, 0.03, 0.16, darkMetal, 0, 0.13, 0.02);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), glowMat);
      lens.position.set(0, 0.13, -0.061);
      lens.rotation.y = Math.PI;
      group.add(lens);
      muzzleZ = -0.84;
    } else {
      box(0.12, 0.15, 0.56, armor, 0, 0, -0.04);
      box(0.1, 0.05, 0.42, metal, 0, 0.1, -0.06);
      tube(0.038, 0.046, 0.3, metal, 0, 0.03, -0.46);
      tube(0.024, 0.028, 0.22, darkMetal, 0, 0.03, -0.66);
      box(0.06, 0.15, 0.08, metal, 0, -0.14, -0.12).rotation.x = -0.25;
      box(0.05, 0.14, 0.07, metal, 0, -0.12, 0.08).rotation.x = 0.3;
      tube(0.026, 0.026, 0.18, darkMetal, 0, 0.15, -0.02);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), glowMat);
      lens.position.set(0, 0.15, -0.111);
      lens.rotation.y = Math.PI;
      group.add(lens);
      box(0.016, 0.028, 0.34, glowMat, 0.066, 0.05, -0.06);
      coil(0.055, 0, 0.03, -0.42);
      coil(0.055, 0, 0.03, -0.5);
      muzzleZ = -0.78;
    }

    // Armoured forearm and glove, so the gun is held rather than floating.
    const arm = new THREE.Group();
    arm.position.set(0.035, -0.12, 0.1);
    arm.rotation.set(-0.38, 0.12, 0.05);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.46, 10), armor);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.z = 0.2;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.09, 0.14, 10), metal);
    bracer.rotation.x = Math.PI / 2;
    bracer.position.z = 0.08;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 6, 20), glowMat);
    band.position.z = 0.15;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.12), metal);
    glove.position.set(0, 0.02, -0.06);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.03, 0.06), armor);
    knuckle.position.set(0, 0.07, -0.08);
    arm.add(forearm, bracer, band, glove, knuckle);
    group.add(arm);

    // Muzzle flash sprite (additive, scaled on each shot).
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: op.tracerHex || accentHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    flash.position.set(0, 0.03, muzzleZ - 0.04);
    flash.scale.setScalar(0.001);
    group.add(flash);

    group.userData = { coils, spinner, flash, coilMat };
    group.position.set(0.24, -0.2, -0.52);
    group.rotation.y = -0.05;
    return group;
  }

  /* ---------------- input ---------------- */

  bindDesktop() {
    this.onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (this.paused || !this.active || this.dead || event.target.closest?.('input,select,textarea')) return;
      this.keys.add(key);
      if (key === 'v' && !event.repeat) this.titan?.toggle();
      if (key === 'r') this.reload();
      if (key === 'shift') this.dash();
      if (key === ' ' && !event.repeat) this.jump();
      if ((key === 'c' || key === 'control') && !event.repeat) this.setCrouch(true);
      if (key === 'q' || key === 'e') this.useAbility();
      if (key === 'x') this.turnAround();
      if (key === '1') this.switchWeapon('primary');
      if (key === '2') this.switchWeapon('sidearm');
      if (key === 'g' && !event.repeat) this.throwGrenade();
      if (key === 't' && !event.repeat) this.cycleGrenade();
      if (key === 'f' && !event.repeat) this.placeWire();
      if (key === 'escape') this.requestPause();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
    };
    this.onKeyUp = (event) => {
      const key = event.key.toLowerCase();
      this.keys.delete(key);
      if (key === 'c' || key === 'control') this.setCrouch(false);
    };

    this.onMouseMove = (event) => {
      if (!this.active || this.paused) return;
      if (this.locked) this.look(event.movementX || 0, event.movementY || 0);
      else if (this.dragging) this.look(event.movementX || 0, event.movementY || 0);
    };
    this.onMouseDown = (event) => {
      if (event.button === 2 && !this.mobile) {
        this.setAim(true);
        return;
      }
      if (event.button !== 0 || this.mobile) return;
      if (!this.active || this.paused || this.dead) return;
      this.firing = true;
      this.dragging = true;
      if (!this.locked) this.requestLock();
    };
    this.onMouseUp = (event) => {
      if (event && event.button === 2) {
        this.setAim(false);
        return;
      }
      this.firing = false;
      this.dragging = false;
    };
    this.onPointerLockChange = () => {
      const locked = document.pointerLockElement === this.canvas;
      const wasLocked = this.locked;
      this.locked = locked;
      if (wasLocked && !locked && this.active && !this.paused) this.requestPause();
    };
    this.onCanvasClick = () => {
      if (this.mobile || !this.active || this.paused) return;
      if (!this.locked) this.requestLock();
    };

    // Mouse wheel swaps between the two guns.
    this.onWheel = (event) => {
      if (this.mobile || !this.active || this.paused || Math.abs(event.deltaY) < 4) return;
      this.toggleWeapon();
    };
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.onContextMenu = (event) => {
      if (this.active) event.preventDefault();
    };
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('click', this.onCanvasClick);
  }

  bindTouch() {
    this.onTouchStart = (event) => {
      if (!this.mobile || !this.active || this.paused) return;
      if (this.lookTouch) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      this.lookTouch = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
    };
    this.onTouchMove = (event) => {
      if (!this.mobile || !this.active || this.paused || !this.lookTouch) return;
      for (let i = 0; i < event.changedTouches.length; i += 1) {
        const touch = event.changedTouches[i];
        if (touch.identifier !== this.lookTouch.id) continue;
        this.touchLook(touch.clientX - this.lookTouch.x, touch.clientY - this.lookTouch.y);
        this.lookTouch.x = touch.clientX;
        this.lookTouch.y = touch.clientY;
      }
    };
    this.onTouchEnd = (event) => {
      if (!this.lookTouch) return;
      for (let i = 0; i < event.changedTouches.length; i += 1) {
        if (event.changedTouches[i].identifier === this.lookTouch.id) this.lookTouch = null;
      }
    };

    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    this.canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    this.canvas.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
  }

  look(dx, dy) {
    if (this.paused || this.dead) return;
    // Aim friction: the reticle slows down slightly while it sits on a target (phones only).
    const friction = this.mobile && this.onTarget ? 0.62 : 1;
    const gain = LOOK_BASE * friction * (this.settings.lookSensitivity || 1) * (1 - 0.35 * (this.aimT || 0));
    const yawStep = dx * gain;
    const pitchStep = dy * gain * (this.settings.invertY ? -1 : 1);
    this.yaw -= yawStep;
    if (this.training) this.training.turned += Math.abs(yawStep);
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - pitchStep));
    // The gun lags a touch behind fast turns, which reads as weight.
    this.swayX = Math.max(-1, Math.min(1, this.swayX + yawStep * 6));
    this.swayY = Math.max(-1, Math.min(1, this.swayY + pitchStep * 6));
  }

  /** Touch turning with acceleration: slow drags aim finely, fast swipes turn you a long way. */
  touchLook(dx, dy) {
    const now = performance.now();
    const ms = Math.max(8, Math.min(60, now - (this.lastTouchLook || 0)));
    this.lastTouchLook = now;
    const speed = Math.abs(dx) / ms;
    const accel = 1 + Math.min(1.5, Math.max(0, speed - 0.3) * 1.2);
    this.look(dx * TOUCH_GAIN * accel, dy * TOUCH_GAIN);
  }

  /** Player settings (look sensitivity, invert Y, head bob, weapon sway). Saved per player by the page. */
  setSettings(next = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...this.settings, ...next };
    const sens = Number(this.settings.lookSensitivity);
    this.settings.lookSensitivity = Number.isFinite(sens) ? Math.max(0.3, Math.min(2.5, sens)) : 1;
  }

  /** Starts a jump now, or a moment from now if the player is just about to land. */
  jump() {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    this.jumpQueuedAt = this.time;
  }

  /** Hold-to-crouch on desktop. Crouching while sprinting on the ground starts a slide. */
  setCrouch(on) {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) {
      this.crouchHeld = false;
      return;
    }
    if (on && !this.crouchHeld) this.startCrouch();
    this.crouchHeld = Boolean(on);
  }

  /** Tap-to-crouch on phones: tap to crouch or slide, tap again to stand. */
  toggleCrouch() {
    if (!this.active || this.paused || this.dead) return;
    if (this.crouchHeld || this.sliding) {
      this.crouchHeld = false;
      this.sliding = false;
      this.emitState();
      return;
    }
    this.startCrouch();
    this.crouchHeld = true;
    this.emitState();
  }

  startCrouch() {
    const planar = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && this.sprinting && planar > this.moveSpeed * 0.9) {
      this.sliding = true;
      this.slideEnd = this.time + SLIDE_TIME;
      const boost = Math.max(planar, this.moveSpeed * 1.55) / Math.max(planar, 0.001);
      this.vel.x *= boost;
      this.vel.z *= boost;
      this.sfx.slide?.();
      this.fx('slide');
    }
  }

  resetMotion() {
    this.vy = 0;
    this.onGround = true;
    this.coyoteUntil = 0;
    this.jumpQueuedAt = -10;
    this.lastJumpAt = -10;
    this.crouchHeld = false;
    this.sliding = false;
    this.slideEnd = 0;
    this.sprinting = false;
    this.eye = EYE;
    this.landDip = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.aiming = false;
    this.aimT = 0;
    this.recoil = 0;
    this.recoilYaw = 0;
  }

  /** Quick 180° turn, so threats behind you are one tap away on a phone. */
  turnAround() {
    if (!this.active || this.paused || this.dead) return;
    this.turnLeft = Math.PI;
    if (this.training) this.training.turned += Math.PI;
    this.fx('turn');
  }

  setMove(input) {
    // Floating stick dead zone: tiny thumb drift does nothing, then speed ramps from zero.
    const x = input.x || 0;
    const y = input.y || 0;
    const m = Math.hypot(x, y);
    if (m < MOVE_DEAD_ZONE) {
      this.moveInput = { x: 0, y: 0 };
      return;
    }
    const scale = Math.min(1, (m - MOVE_DEAD_ZONE) / (1 - MOVE_DEAD_ZONE)) / m;
    this.moveInput = { x: x * scale, y: y * scale };
  }

  setFiring(value) {
    if (!this.active || this.paused || this.dead) {
      this.firing = false;
      return;
    }
    this.firing = Boolean(value);
  }

  requestLock() {
    try {
      const request = this.canvas.requestPointerLock?.();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {
      /* pointer lock unavailable */
    }
  }

  /* ---------------- lifecycle ---------------- */

  begin() {
    // Coming back from the results screen: start clean.
    if (this.started) {
      this.restart();
      return;
    }
    this.started = true;
    this.active = true;
    this.paused = false;
    this.last = performance.now();
    this.resetStats();
    this.rebuildWeapon();
    this.applyWorld(worldFor(this.level));
    this.deployId = (this.deployId || 0) + 1;
    if (this.mode === 'training') this.startTraining();
    else if (this.net?.mode === 'pvp') this.net.startPvp();
    else this.startWave(this.mode === 'match' ? firstWaveOf(this.entryLevel || 1) : 1);
    this.emitState();
    if (!this.mobile) this.requestLock();
    this.keepAwake(true);
  }

  /** Eclipse Run: the week's twists (see weekly.js), or null for a normal run. */
  setWeekly(cfg) {
    this.weekly = cfg || null;
  }

  /** Strike: a mission with AI teammates (see strikes.js), or null. */
  setStrike(cfg) {
    this.strike = cfg || null;
  }

  /** Online play: a co-op strike or 3v3 (see online/session.js), or null for solo. */
  setNet(net) {
    this.net = net || null;
    this.netDowned = false;
    this.netRespawnAt = 0;
    this.netLastAttacker = null;
  }

  /** 'match' (the endless run), 'training', or 'mission' with the level it replays. */
  setMode(mode, opts = {}) {
    this.fieldJob = mode==='field-job'? Math.max(1,Math.min(5,Math.floor(opts.level||1))) : 0;
    if(this.fieldJob)mode='training';
    this.titanTrial = mode === 'titan-trial';
    if (this.titanTrial) mode='training';
    this.mode = mode === 'training' || mode === 'mission' ? mode : 'match';
    this.entryLevel = this.mode === 'match' ? Math.max(1, Math.floor(opts.level || 1)) : 1;
    if (this.mode === 'mission') this.missionLevel = Math.max(1, Math.floor(opts.level || this.missionLevel || 1));
    // A run can start at any world the player has already reached.
  }

  resume() {
    this.paused = false;
    this.last = performance.now();
    if (!this.mobile) this.requestLock();
    this.keepAwake(true);
  }

  pause() {
    this.paused = true;
    this.firing = false;
    this.sfx.beam(false);
    this.moveInput = { x: 0, y: 0 };
    this.lookTouch = null;
    this.keys.clear();
    this.crouchHeld = false;
    this.jumpQueuedAt = -10;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.keepAwake(false);
  }

  requestPause() {
    if (!this.active || this.paused || this.dead) return;
    this.pause();
    this.onPause();
  }

  restart() {
    this.clearEffects();
    this.director?.reset();
    [...this.enemies].forEach((enemy) => this.removeEnemy(enemy));
    this.enemies = [];
    this.clearCorpses();
    this.groundY = groundHeight(0, 0);
    this.pos.set(0, this.groundY, 0);
    this.turnLeft = 0;
    this.vel.set(0, 0, 0);
    this.resetMotion();
    this.yaw = 0;
    this.pitch = 0;
    this.bob = 0;
    this.kick = 0;
    this.shake = 0;
    this.dead = false;
    this.active = true;
    this.resetStats();
    this.rebuildWeapon();
    this.applyWorld(worldFor(this.level));
    this.deployId = (this.deployId || 0) + 1;
    if (this.mode === 'training') this.startTraining();
    else if (this.net?.mode === 'pvp') this.net.startPvp();
    else this.startWave(this.mode === 'match' ? firstWaveOf(this.entryLevel || 1) : 1);
    this.resume();
    this.emitState();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const width = parent?.clientWidth || window.innerWidth;
    const height = parent?.clientHeight || window.innerHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    this.camera.aspect = width / height;
    // Portrait phones get a wider horizontal view so the arena doesn't feel like a keyhole.
    this.baseFov = width < height ? 88 : this.mobile ? 80 : 76;
    this.camera.fov = this.baseFov * (1 - 0.2 * (this.aimT || 0));
    this.camera.updateProjectionMatrix();
    this.cascades?.csm.updateFrustums();
  }

  /* ---------------- loop ---------------- */

  loop = () => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);

    const now = performance.now();
    const raw = (now - (this.last || now)) / 1000;
    const dt = Math.min(raw, 0.05);
    this.last = now;

    if(this.storyStage){this.storyStage.update(dt);return;}
    if(this.partyField){this.partyField.update(dt);return;}
    if(this.overlayView){this.overlayView.update(dt);return;}
    if(this.raceView){this.raceView.update(dt);return;}
    if(this.spaceView){this.spaceView.update(dt);return;}
    if(this.hubView){this.hubView.update(dt);return;}
    if (!this.paused && !this.dead && now >= this.hitStopUntil) this.update(dt);
    if (!this.paused && !this.dead && raw > 0 && raw < .5) {
      this.frameWindow.push(raw);
      this.frameWindowTime += raw;
      if (this.frameWindowTime >= 2) {
        const sorted = this.frameWindow.sort((a,b)=>a-b);
        this.frameReport = {fps:Math.round(sorted.length/this.frameWindowTime), p95:Math.round(sorted[Math.ceil(sorted.length*.95)-1]*1000)};
        this.frameWindow.length = 0;
        this.frameWindowTime = 0;
      }
    }
    this.ambient(dt, raw);
    this.updateSun();
    this.cascades?.update(dt);
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  };

  /** Scenery that keeps moving even on menus: sky, dust, beacons. */
  ambient(dt, raw) {
    this.ambientTime += dt;
    this.arena.update(this.ambientTime, dt);
    this.sky.update(this.ambientTime);
    if (this.mobile) this.adaptResolution(raw);
  }

  adaptResolution(raw) {
    const p = this.perf;
    if (raw <= 0 || raw > 0.5) return;
    p.frames += 1;
    p.time += raw;
    if (p.time < 2) return;
    const fps = p.frames / p.time;
    p.frames = 0;
    p.time = 0;
    if (fps < 52 && this.pixelRatio <= 0.75 && this.qualitySetting === 'auto' && this.quality !== 'low') {
      // Already at the lowest resolution and still struggling: step the effects down.
      this.applyQuality(QUALITY_TIERS[QUALITY_TIERS.indexOf(this.quality) - 1]);
    } else if (fps < 55 && this.pixelRatio > 0.75) {
      p.high = 0;
      p.low += 1;
      if (p.low >= 2) {
        p.low = 0;
        this.setPixelRatio(this.pixelRatio - 0.25);
      }
    } else if (fps > 58 && this.pixelRatio < this.maxPixelRatio) {
      p.low = 0;
      p.high += 1;
      if (p.high >= 5) {
        p.high = 0;
        this.setPixelRatio(this.pixelRatio + 0.25);
      }
    } else {
      p.low = 0;
      p.high = 0;
    }
  }

  /** Sun shadow resolution and coverage for a quality tier. */
  applyShadowQuality(tier) {
    const sun = this.sun;
    if (!sun) return;
    this.cascades?.dispose();this.cascades=tier==='high'?new CascadeSun(this):null;
    const size = shadowSizeFor(tier, this.mobile);
    this.shadowHalf = tier === 'low' ? 20 : tier === 'medium' ? 26 : 32;
    sun.shadow.mapSize.set(size, size);
    const cam = sun.shadow.camera;
    cam.left = -this.shadowHalf;
    cam.right = this.shadowHalf;
    cam.top = this.shadowHalf;
    cam.bottom = -this.shadowHalf;
    cam.near = 1;
    cam.far = 220;
    cam.updateProjectionMatrix();
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    (this.enemies || []).forEach((enemy) => this.setEnemyShadow(enemy, tier));
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Walkers cast real sun shadows on medium and high; on low (and for flyers) they keep the soft blob. */
  setEnemyShadow(enemy, tier = this.quality) {
    if (!enemy.def.walker) return;
    const cast = tier !== 'low';
    enemy.group.traverse((obj) => {
      if (obj.isMesh && obj !== enemy.hitbox) obj.castShadow = cast;
    });
    if (enemy.shadow) enemy.shadow.visible = !cast;
  }

  /** Keeps the shadow box centred on the player, snapped to whole shadow texels so edges don't shimmer. */
  updateSun() {
    const sun = this.sun;
    if (!sun) return;
    const texel = (this.shadowHalf * 2) / sun.shadow.mapSize.x;
    const x = Math.round(this.pos.x / texel) * texel;
    const z = Math.round(this.pos.z / texel) * texel;
    sun.target.position.set(x, this.pos.y, z);
    sun.position.copy(this.arena.sunDir).multiplyScalar(80).add(sun.target.position);
    sun.target.updateMatrixWorld();
    this.shadowFrame += 1;
    if (this.quality === 'high' || this.shadowFrame % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
  }

  setPixelRatio(value) {
    this.pixelRatio = Math.max(0.75, Math.min(this.maxPixelRatio, value));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.resize();
  }

  /** setting: 'auto' | 'low' | 'medium' | 'high'. Saved on this device. */
  setQuality(setting) {
    this.qualitySetting = setting;
    saveQuality(setting);
    this.applyQuality(setting === 'auto' ? detectQuality(this.renderer, this.mobile) : setting);
  }

  applyQuality(tier) {
    if (!tier) return;
    this.quality = tier;
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.composer = createComposer(this.renderer, this.scene, this.camera, tier);
    this.applyShadowQuality(tier);
    this.maxPixelRatio = pixelCapFor(tier, this.mobile);
    this.perf = { frames: 0, time: 0, low: 0, high: 0 };
    this.setPixelRatio(this.maxPixelRatio);
    this.emitState();
  }

  /** Keep an Android screen from dimming mid-fight. Released on pause; the browser drops it when hidden. */
  async keepAwake(on) {
    try {
      if (on && !this.wakeLock && typeof navigator !== 'undefined' && navigator.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      } else if (!on && this.wakeLock) {
        const lock = this.wakeLock;
        this.wakeLock = null;
        await lock.release();
      }
    } catch {
      this.wakeLock = null;
    }
  }

  update(dt) {
    this.time += dt;
    umbraClock.value = this.time;
    this.elapsed += dt;

    this.updatePlayer(dt);
    this.relay?.update(dt);
    this.titan?.update(dt);
    this.updateWeapon(dt);
    this.updateAimAssist(dt);

    if (!this.titan?.piloted) this.updateCharge(dt);
    if (this.firing || this.autoFiring) this.tryFire();
    this.sfx.beam(Boolean(!this.titan?.piloted && this.wp?.beam && (this.firing || this.autoFiring) && !this.reloading && this.ammo > 0 && this.time >= this.swapEnd));
    if (this.reloading && this.time >= this.reloadEnd && this.time >= this.swapEnd) {
      this.ammo = this.maxAmmo;
      this.reloading = false;
      this.emitState();
    }
    if (this.holsterReloadAt && this.time >= this.holsterReloadAt) {
      this.holsterReloadAt = 0;
      if (this.slot === 'sidearm') {
        this.ammoStash.primary = this.slotStats.primary.maxAmmo;
        this.fx('note', { text: `${this.slotStats.primary.short === 'Standard' ? 'Main gun' : this.slotStats.primary.short} reloaded` });
        this.sfx.reload();
      }
    }

    if (this.regen > 0 && this.time - this.lastHurtAt > this.regenDelay && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + this.regen * dt);
    }
    this.rechargeDash();

    if (this.combo > 0 && this.time > this.comboEnd) {
      this.combo = 0;
      this.fx('comboEnd');
    }

    if (this.abilityEnd && this.time >= this.abilityEnd) {
      this.abilityEnd = 0;
      this.fx('abilityEnd');
    }

    this.physics.update(dt);
    this.updateEnemies(dt);
    this.net?.update(dt);
    this.allies?.update(dt);
    this.gadgets.update(dt);
    this.director?.update();
    this.updateCorpses(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateRelics();
    this.updateEffects(dt);
    if (this.mode === 'training') this.updateTraining();
    else this.updateWave();

    this.emitAcc += dt;
    if (this.emitAcc > 0.08) {
      this.emitAcc = 0;
      this.emitState();
    }
  }

  /* ---------------- player ---------------- */

  readMove() {
    const forward =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    const strafe =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);

    let mx = this.moveInput.x + strafe;
    let my = this.moveInput.y + forward;
    const length = Math.hypot(mx, my);
    if (length > 1) {
      mx /= length;
      my /= length;
    }
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    return { x: -sin * my + cos * mx, z: -cos * my - sin * mx, amount: Math.min(1, length), forward: my };
  }

  abilityActive(id) {
    return this.abilityEnd > this.time && this.kit.ability.id === id;
  }

  updatePlayer(dt) {
    const move = this.netDowned ? { x: 0, z: 0, amount: 0, forward: 0 } : this.readMove();
    if (this.turnLeft > 0) {
      const step = Math.min(this.turnLeft, dt * 16);
      this.yaw += step;
      this.turnLeft -= step;
    }

    const titan = this.titan?.piloted ? this.titan : null;
    // Stance: sprint by pushing the stick (or W) all the way forward. Sprinting stands you up.
    this.sprinting = !titan && move.forward > 0.72 && move.amount > 0.92 && !this.sliding && !this.aiming;
    if (this.sprinting && this.crouchHeld && this.mobile) this.crouchHeld = false;
    const crouched = !titan && ((this.crouchHeld && !this.sprinting) || this.sliding);
    if (this.sliding && (this.time > this.slideEnd || !this.onGround)) {
      this.sliding = false;
      if (this.mobile) this.crouchHeld = false;
    }

    const stance = this.sprinting ? 1.3 : crouched ? 0.55 : 1;
    const chilled = this.time < (this.slowUntil || 0) ? 0.6 : 1;
    const aimSlow = 1 - 0.3 * (this.aimT || 0);
    const slipDrive = titan?.config.frame === 'silt' && titan.powerUntil > this.time;
    const drive = titan ? titan.speed * (slipDrive ? 1.6 : 1) : 1;
    const speed = drive * this.moveSpeed * (this.abilityActive('phase') ? 1.35 : 1) * stance * chilled * aimSlow;

    if (this.time < this.dashEnd) {
      this.vel.x = this.dashDir.x * DASH_SPEED;
      this.vel.z = this.dashDir.z * DASH_SPEED;
    } else if (this.sliding) {
      // Slides keep their momentum and bleed it off; the stick only steers a little.
      const drag = Math.exp(-1.7 * dt);
      this.vel.x = this.vel.x * drag + move.x * speed * 0.6 * dt;
      this.vel.z = this.vel.z * drag + move.z * speed * 0.6 * dt;
    } else {
      // Ramp up and settle down instead of starting and stopping instantly. Less grip in the air.
      const pushing = move.amount > 0.02;
      const rate = this.onGround ? (titan ? (pushing ? 6.5 * titan.speed : 10) : pushing ? 11 : 13) : 2.6;
      const k = 1 - Math.exp(-rate * dt);
      this.vel.x += (move.x * speed - this.vel.x) * k;
      this.vel.z += (move.z * speed - this.vel.z) * k;
    }

    // Jumping, with a little forgiveness: coyote time after leaving the ground and an input buffer before landing.
    if (this.onGround) this.coyoteUntil = this.time + COYOTE_TIME;
    const wantsJump = !titan && this.time - this.jumpQueuedAt <= JUMP_BUFFER;
    if (wantsJump && this.time <= this.coyoteUntil && this.time - this.lastJumpAt > 0.25) {
      this.vy = JUMP_SPEED;
      this.onGround = false;
      this.coyoteUntil = 0;
      this.jumpQueuedAt = -10;
      this.lastJumpAt = this.time;
      this.sliding = false;
      if (this.training) this.training.jumped = true;
      this.sfx.jump?.();
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Collide with trees and rocks and slide along them: push out, then drop the part of the
    // velocity that points into the obstacle so you glide around it instead of sticking.
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < this.obstacles.length; i += 1) {
        const o = this.obstacles[i];
        if (this.pos.y > o.h - 0.2) continue;
        const dx = this.pos.x - o.x;
        const dz = this.pos.z - o.z;
        const dist = Math.hypot(dx, dz);
        const min = o.r + (titan ? titan.spec.width : 0.5);
        if (dist < min && dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          this.pos.x = o.x + nx * min;
          this.pos.z = o.z + nz * min;
          const into = this.vel.x * nx + this.vel.z * nz;
          if (into < 0) {
            this.vel.x -= into * nx;
            this.vel.z -= into * nz;
          }
        }
      }
    }

    const radius = Math.hypot(this.pos.x, this.pos.z);
    const limit = ARENA_RADIUS - 1.4;
    if (radius > limit) {
      const nx = this.pos.x / radius;
      const nz = this.pos.z / radius;
      this.pos.x = nx * limit;
      this.pos.z = nz * limit;
      const out = this.vel.x * nx + this.vel.z * nz;
      if (out > 0) {
        this.vel.x -= out * nx;
        this.vel.z -= out * nz;
      }
    }

    // Vertical: glued to the terrain on the ground (no lag, so no floating or sinking on slopes),
    // ballistic in the air.
    const gy = groundHeight(this.pos.x, this.pos.z);
    if (this.onGround) {
      this.pos.y = gy;
      this.vy = 0;
    } else {
      this.vy -= GRAVITY * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= gy) {
        const impact = -this.vy;
        this.pos.y = gy;
        this.vy = 0;
        this.onGround = true;
        this.landDip = Math.min(0.22, impact * 0.022);
        if (impact > 5) this.sfx.land?.(impact);
      }
    }
    this.groundY = this.pos.y;

    const targetEye = this.sliding ? SLIDE_EYE : crouched ? CROUCH_EYE : EYE;
    this.eye += (targetEye - this.eye) * (1 - Math.exp(-14 * dt));
    this.landDip = Math.max(0, this.landDip - dt * 0.9);

    const planar = Math.hypot(this.vel.x, this.vel.z);
    if (this.training) this.training.moved += planar * dt;
    if (this.onGround && !this.sliding) this.bob += Math.min(planar, speed) * dt * 2.4;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.recoil *= Math.exp(-11 * dt);
    this.recoilYaw *= Math.exp(-11 * dt);
    this.swayX *= Math.exp(-8 * dt);
    this.swayY *= Math.exp(-8 * dt);
    this.updateCameraTransform(planar);
  }

  updateCameraTransform(speed = 0) {
    const bobOn = this.settings?.headBob !== false;
    const bobY = bobOn ? Math.sin(this.bob) * (this.titan?.piloted ? 0.014 : 0.035) * Math.min(1, speed / (this.moveSpeed || 6.4)) : 0;
    const s = this.shake * this.shake;
    const jx = s ? (Math.random() - 0.5) * s * 0.05 : 0;
    const jy = s ? (Math.random() - 0.5) * s * 0.05 : 0;
    const eye = this.titan?.piloted ? this.titan.spec.height : this.eye ?? EYE;
    this.camera.position.set(this.pos.x, this.pos.y + eye + bobY - (this.landDip || 0), this.pos.z);
    // Recoil kicks the view up and slightly sideways, then settles back.
    this.camera.rotation.set(this.pitch + jx + (this.recoil || 0), this.yaw + jy + (this.recoilYaw || 0), this.sliding ? 0.05 : 0);
  }

  updateWeapon(dt) {
    this.kick = Math.max(0, this.kick - dt * 7);
    const wd = this.weapon.userData || {};
    // Aim down sights: eases in over about a tenth of a second.
    const aimWant = this.aiming && !this.reloading && this.time >= this.swapEnd && !this.dead;
    this.aimT = (this.aimT || 0) + ((aimWant ? 1 : 0) - (this.aimT || 0)) * Math.min(1, dt * 14);
    const a = this.aimT;
    const calm = 1 - a * 0.8;
    const swayOn = this.settings?.weaponSway !== false;
    const sway = swayOn ? Math.sin(this.bob * 2) * 0.006 * calm : 0;
    const lagX = swayOn ? this.swayX * 0.035 * calm : 0;
    const lagY = swayOn ? this.swayY * 0.03 * calm : 0;
    const lower = this.sprinting ? 0.035 : 0;
    const [bx, by, bz] = wd.base || [0.22, -0.21, -0.5];
    const [ax, ay, az] = wd.ads || [0, -0.12, -0.42];
    // Drawing a gun: it comes up from below the screen.
    const swapLeft = Math.max(0, this.swapEnd - this.time) / (this.swapTime || SWAP_TIME);
    const dip = swapLeft * swapLeft * 0.32;
    // Reload: the gun rolls over to show its underside while the cell swaps, then comes back.
    let tilt = 0;
    if (this.reloading) {
      const rp = clamp01(1 - (this.reloadEnd - this.time) / this.reloadTime);
      tilt = smooth01(rp / 0.18) * (1 - smooth01((rp - 0.84) / 0.16));
      this.updateReloadCell(wd, rp);
    } else if (wd.mag) {
      wd.mag.visible = false;
      this.cellLocked = false;
    }
    this.weapon.position.set(
      bx + (ax - bx) * a + lagX + tilt * 0.04,
      by + (ay - by) * a + sway - lagY - lower - dip - tilt * 0.07,
      bz + (az - bz) * a + this.kick * 0.1 * (1 - a * 0.5)
    );
    this.weapon.rotation.set(
      this.kick * 0.45 * (1 - a * 0.6) + (this.sprinting ? -0.12 : 0) - dip * 1.6 + tilt * 0.25,
      lagX * 2.2,
      (this.sprinting ? 0.12 : 0) + tilt * 0.55
    );
    const fovBase = this.baseFov || this.camera.fov;
    const fov = fovBase * (1 - 0.2 * a);
    if (Math.abs(this.camera.fov - fov) > 0.02) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (wd.sight) wd.sight.material.opacity = a * a * 0.95;
    this.updateCells(dt);
    this.muzzle.intensity *= Math.max(0, 1 - dt * 22);
    if (wd.flash) {
      const fm = wd.flash.material;
      fm.opacity = Math.max(0, fm.opacity - dt * 14);
      if (fm.opacity <= 0) wd.flash.scale.setScalar(0.001);
    }
    if (wd.flash2) {
      const fm = wd.flash2.material;
      fm.opacity = Math.max(0, fm.opacity - dt * 18);
      if (fm.opacity <= 0) wd.flash2.scale.setScalar(0.001);
    }
    if (wd.spinner) wd.spinner.rotation.z += dt * (this.firing ? 24 : 1.5);
    if (wd.wrapMats && wd.wrap) {
      // Animated wraps: Neon Circuit pulses, Eclipse Prism cycles its colour.
      const w = wd.wrap;
      for (let i = 0; i < wd.wrapMats.length; i += 1) {
        const m = wd.wrapMats[i];
        if (w.prism) m.emissive.setHSL((this.time * 0.12 + i * 0.03) % 1, 0.9, 0.5);
        if (w.pulse || w.prism) m.emissiveIntensity = (m.userData.seam ? 2.2 : 0.35) + Math.sin(this.time * 3 + i) * (m.userData.seam ? 0.9 : 0.2) + this.kick * 0.3;
      }
    }
    if (wd.coilMat) wd.coilMat.opacity = Math.min(1, 0.5 + this.kick * 0.5 + Math.sin(this.time * 6) * 0.1);
    if (wd.coils) {
      for (let i = 0; i < wd.coils.length; i += 1) {
        const c = wd.coils[i];
        if (c.geometry.type === 'PlaneGeometry') c.material.opacity = 0.55 + Math.random() * 0.45;
      }
    }
  }

  /* Phones get gentle aim assist: the reticle is pulled toward a target near the crosshair while firing. */
  updateAimAssist(dt) {
    this.onTarget = false;
    // Auto-fire (phone setting): shoots while the reticle sits on a target, for a beat after it slips off.
    this.autoFiring = Boolean(this.mobile && this.settings?.autoFire) && this.time < (this.autoFireUntil || 0) && !this.dead && !this.paused;
    if (!this.mobile || this.enemies.length === 0) return;

    const cam = this.camera.position;
    const cp = Math.cos(this.pitch);
    const fx = -Math.sin(this.yaw) * cp;
    const fy = Math.sin(this.pitch);
    const fz = -Math.cos(this.yaw) * cp;

    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const enemy = this.enemies[i];
      const p = enemy.center;
      const dx = p.x - cam.x;
      const dy = p.y - cam.y;
      const dz = p.z - cam.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 52 || dist < 0.5) continue;
      const dot = (dx * fx + dy * fy + dz * fz) / dist;
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      const size = Math.atan(enemy.def.hitR / dist);
      const reach = 0.09 + size * 1.6;
      if (angle > reach) continue;
      const score = angle - size;
      if (score < bestScore) {
        bestScore = score;
        best = { enemy, dx, dy, dz, angle, size };
      }
    }
    if (!best) return;

    this.onTarget = best.angle < best.size * 1.15;
    if (this.onTarget && this.settings?.autoFire && !this.dead && !this.paused) {
      this.autoFireUntil = this.time + 0.18;
      this.autoFiring = true;
    }
    if (!this.firing && !this.autoFiring) return;

    const horiz = Math.hypot(best.dx, best.dz);
    const targetYaw = Math.atan2(-best.dx, -best.dz);
    const targetPitch = Math.atan2(best.dy, horiz);
    const pull = Math.min(1, 6 * dt);
    this.yaw += wrapAngle(targetYaw - this.yaw) * pull;
    this.pitch += (targetPitch - this.pitch) * pull;
  }

  reload() {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    if (this.reloading || this.ammo === this.maxAmmo || this.time < this.swapEnd) return;
    this.reloading = true;
    this.reloadEnd = this.time + this.reloadTime;
    this.sfx.reload();
    this.emitState();
  }

  dash() {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    this.rechargeDash();
    if (this.dashCharges <= 0) return;
    const move = this.readMove();
    if (move.amount > 0.2) {
      this.dashDir.set(move.x, 0, move.z).normalize();
    } else {
      this.dashDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    }
    this.dashEnd = this.time + DASH_TIME;
    this.invulnEnd = Math.max(this.invulnEnd, this.time + 0.3);
    if (this.dashCharges >= this.maxDashCharges) this.dashReadyAt = this.time + this.dashCooldown;
    this.dashCharges -= 1;
    if (this.dashCritRank) this.dashCritEnd = this.time + DASH_TIME + 1.2;
    if (this.training) this.training.dashed = true;
    this.sfx.dash();
    this.fx('dash');
    this.buzz(12);
    this.emitState();
  }

  rechargeDash() {
    while (this.dashCharges < this.maxDashCharges && this.time >= this.dashReadyAt) {
      this.dashCharges += 1;
      if (this.dashCharges < this.maxDashCharges) this.dashReadyAt += this.dashCooldown;
    }
  }

  useAbility() {
    if (this.titan?.piloted) return this.titan.activate();
    if (!this.active || this.paused || this.dead) return;
    if (this.time < this.abilityReadyAt) return;
    const ability = this.kit.ability;
    const duration = this.abilityDuration;
    this.abilityReadyAt = this.time + duration + this.abilityCooldown;
    if (duration) this.abilityEnd = this.time + duration;
    if (this.training) this.training.usedAbility = true;

    if (ability.id === 'overdrive') {
      this.ammo = this.maxAmmo;
      this.reloading = false;
    } else if (ability.id === 'phase') {
      this.invulnEnd = Math.max(this.invulnEnd, this.time + duration);
    } else if (ability.id === 'nova') {
      this.nova();
    }

    if (ability.id !== 'nova') this.sfx.ability();
    this.shake = Math.max(this.shake, 0.45);
    this.fx('ability', { id: ability.id });
    this.buzz(25);
    this.emitState();
  }

  nova() {
    const accent = this.operator?.accentHex || 0xc084fc;
    this.sfx.nova();
    const novaR = this.novaRadius;
    this.spawnShock(this.tmpA.set(this.pos.x, this.groundY + 0.25, this.pos.z), novaR, accent, true);
    this.spawnShock(this.tmpA.set(this.pos.x, this.groundY + EYE, this.pos.z), novaR * 0.6, accent, false);
    const list = this.enemies.slice();
    for (const enemy of list) {
      if (enemy.dead) continue;
      const p = enemy.group.position;
      const dx = p.x - this.pos.x;
      const dz = p.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > novaR + enemy.def.scale) continue;
      const falloff = 1 - Math.min(0.5, dist / (novaR * 2));
      if (!enemy.def.boss && !enemy.def.miniBoss && dist > 0.01) enemy.knock.set((dx / dist) * 14, 0, (dz / dist) * 14);
      this.damageEnemy(enemy, 230 * this.mods.dmgMult * this.novaMult * falloff, { silent: true });
    }
  }

  tryFire() {
    if (this.titan?.piloted) return this.titan.fire();
    if (this.reloading || this.dead || this.netDowned || this.time < this.swapEnd) return;
    const overdrive = this.abilityActive('overdrive');
    if (this.ammo <= 0 && !overdrive) {
      if (this.time - (this.lastDry || -1) > 0.35) {
        this.lastDry = this.time;
        this.sfx.dryFire();
      }
      // Main gun dry with a loaded pistol: draw the pistol (faster than any reload).
      if (this.slot === 'primary' && (this.ammoStash.sidearm ?? 0) > 0 && this.settings?.autoPistol !== false) {
        this.switchWeapon('sidearm');
        return;
      }
      this.reload();
      return;
    }
    // The fusion rifle fires from updateCharge once it is charged.
    if (this.wp?.charge) return;
    const interval = this.fireInterval * (overdrive ? 0.55 : 1);
    if (this.time - this.lastShot < interval) return;
    this.fireShot(overdrive);
  }

  /** Fusion rifle: holding fire charges it, then it lets go a burst of bolts. */
  updateCharge(dt) {
    const wp = this.wp;
    if (!wp?.charge) {
      this.charge = 0;
      this.burstLeft = 0;
      return;
    }
    if (this.burstLeft > 0) {
      if (this.dead || this.paused) {
        this.burstLeft = 0;
        return;
      }
      if (this.time >= this.nextBurst) {
        this.fireShot(this.abilityActive('overdrive'));
        this.burstLeft -= 1;
        this.nextBurst = this.time + wp.burstGap;
        if (this.ammo <= 0) this.burstLeft = 0;
      }
      return;
    }
    const ready = (this.firing || this.autoFiring) && !this.reloading && !this.dead && !this.paused && this.time >= this.swapEnd && this.ammo > 0 && this.time - this.lastShot >= wp.fireInterval;
    if (ready) {
      if (this.charge === 0) this.sfx.fusionCharge();
      const speed = this.abilityActive('overdrive') ? 1.8 : 1;
      this.charge = Math.min(1, this.charge + (dt * speed) / wp.charge);
      if (this.charge >= 1) {
        this.charge = 0;
        this.burstLeft = Math.max(1, Math.min(wp.burst, this.abilityActive('overdrive') ? wp.burst : this.ammo));
        this.nextBurst = this.time;
      }
    } else if (this.charge > 0) this.charge = Math.max(0, this.charge - dt * 3);
  }

  /** One trigger pull: every pellet, the beam tick, a fusion bolt or a blaster bolt. */
  fireShot(overdrive = false) {
    const wp = this.wp || {};
    this.lastShot = this.time;
    if (!overdrive) this.ammo -= 1;
    this.shots += 1;
    this.kick = wp.beam ? Math.max(this.kick, 0.25) : 1;
    this.sfx.shoot(wp.sound || 'rifle');
    // View recoil per gun; it settles back on its own in updatePlayer.
    const kickUp = (wp.kick ?? 0.013) * (1 - 0.35 * (this.aimT || 0));
    this.recoil = Math.min(0.11, (this.recoil || 0) + kickUp * (this.crouchHeld ? 0.6 : 1));
    this.recoilYaw = (this.recoilYaw || 0) + (Math.random() - 0.5) * kickUp * 0.6;
    if (kickUp >= 0.04) this.shake = Math.min(0.6, this.shake + 0.18);

    this.muzzle.position.copy(this.camera.position);
    this.muzzle.intensity = wp.beam ? 4 : wp.pellets ? 11 : 7;
    const flash = this.weapon.userData?.flash;
    if (flash) {
      flash.material.opacity = 1;
      flash.material.rotation = Math.random() * Math.PI;
      flash.scale.setScalar((wp.pellets ? 0.4 : wp.beam ? 0.14 : 0.22) + Math.random() * 0.12);
    }
    const corona = this.weapon.userData?.flash2;
    if (corona && !wp.beam) {
      corona.material.opacity = 0.85;
      corona.material.rotation = Math.random() * Math.PI * 2;
      corona.scale.setScalar((wp.pellets ? 0.55 : 0.32) + Math.random() * 0.14);
    }
    this.ejectCell();

    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const origin = this.raycaster.ray.origin.clone();
    const aim = this.raycaster.ray.direction.clone();
    const pellets = wp.pellets || 1;
    const spread = (wp.spread || 0) * (1 - 0.5 * (this.aimT || 0));
    const perPellet = this.damage;
    let landedAny = false;
    let lastEnd = null;
    this.tally = pellets > 1 ? new Map() : null;
    const dir = this.tmpDir || (this.tmpDir = new THREE.Vector3());
    const side = this.tmpSide || (this.tmpSide = new THREE.Vector3());
    const upv = this.tmpUp || (this.tmpUp = new THREE.Vector3());
    side.crossVectors(aim, UP).normalize();
    upv.crossVectors(side, aim).normalize();

    for (let p = 0; p < pellets; p += 1) {
      dir.copy(aim);
      if (spread > 0) {
        // Even-ish pattern: one pellet dead centre, the rest on a jittered ring.
        const r = p === 0 && pellets > 1 ? 0 : spread * (pellets > 1 ? 0.55 + Math.random() * 0.45 : Math.random());
        const t = (p / pellets) * Math.PI * 2 + Math.random() * 0.5;
        dir.addScaledVector(side, Math.cos(t) * r).addScaledVector(upv, Math.sin(t) * r).normalize();
      }
      const shot = this.castShot(origin, dir, perPellet, wp);
      if (shot.landed) landedAny = true;
      lastEnd = shot.end;
      this.spawnTracer(origin.clone().addScaledVector(dir, 0.7), shot.end, wp, pellets > 1 && p > 2);
      if (p < 4 && (shot.landed || shot.end.distanceTo(origin) < 94)) this.spawnImpact(shot.end, wp, shot.landed);
    }

    if (this.tally) {
      // Scattergun: one number and one hit sound per enemy for the whole blast.
      this.tally.forEach((t, enemy) => this.hitFeedback(enemy, t.dmg, t.crit, t.armor));
      this.tally = null;
    }
    if (wp.splash && lastEnd) this.splashBurst(lastEnd, wp);

    if (landedAny) {
      this.hits += 1;
      if (this.fragRank) {
        this.fragCount += 1;
        if (this.fragCount % 8 === 0) this.fragBurst(lastEnd, 40 + 30 * this.fragRank, 2.5 + 0.4 * this.fragRank);
      }
    } else this.hitStreak = 0;
    this.emitState();
  }

  /** One ray: cover, then every enemy it passes through (pierce), with head shots and falloff. */
  castShot(origin, direction, damage, wp) {
    this.raycaster.set(origin, direction);
    const ray = this.raycaster.ray;
    const barrier=this.physics.trace(origin,direction,95);
    const cover=barrier?.distance ?? 95;
    let end = origin.clone().addScaledVector(direction, cover);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    const array = this.arena.array;
    const cell = array?.target(this.raycaster);
    const firstEnemy = hits.find(h => !this.enemyById.get(h.object.userData.enemyId)?.dead);
    if (cell && cell.distance < cover && (!firstEnemy || cell.distance < firstEnemy.distance)) {
      array.discharge(cell.object);
      const center = cell.object.position;
      this.spawnShock(center, 11, 0x5cffff, true, .55);
      this.spawnBurst(center,0x5cffff,20);
      this.sfx.ability();
      for(const enemy of [...this.enemies]){
        if(enemy.group.position.distanceTo(center)>11)continue;
        enemy.staggerUntil=this.time+1.8;
        this.damageEnemy(enemy,125,{silent:true});
      }
      this.fx('note',{text:'Feed cell discharged'});
      return {end:cell.point.clone(),landed:true};
    }
    let pierceLeft = this.pierce + (wp.pierce || 0);
    let landed = false;
    const seen = new Set();
    for (let i = 0; i < hits.length; i += 1) {
      const hit = hits[i];
      if (hit.distance > cover) break;
      const enemy = this.enemyById.get(hit.object.userData.enemyId);
      if (!enemy || enemy.dead || seen.has(enemy)) continue;
      seen.add(enemy);
      landed = true;

      this.hitStreak += 1;
      const head = this.tmpB.copy(enemy.group.position);
      head.y += enemy.def.critY;
      let crit = ray.distanceToPoint(head) < enemy.def.critR * (this.mobile ? 1.3 : 1);
      if (this.kit.passiveId === 'calibrated' && this.hitStreak % this.calibratedEvery === 0) crit = true;
      if (this.abilityActive('phase') || this.time < this.dashCritEnd) crit = true;

      if (crit) this.hitStopUntil = performance.now() + 32;
      let dmg = damage * (crit ? this.critMult : 1);
      if (wp.falloff) {
        const [near, far, floor] = wp.falloff;
        const k = hit.distance <= near ? 1 : hit.distance >= far ? floor : 1 - ((hit.distance - near) / (far - near)) * (1 - floor);
        dmg *= k;
      }
      this.damageEnemy(enemy, dmg, { crit, armorMult: wp.armorMult ?? 0.6 });
      // Hit reaction: normal enemies get shoved back and slowed for a moment; bosses don't budge.
      if (!enemy.dead && !enemy.def.boss && !enemy.def.miniBoss && !enemy.dummy) {
        const push = (crit ? 2.4 : 1.2) * Math.min(1.6, (dmg / enemy.maxHp) * 4);
        enemy.knock.x += direction.x * push;
        enemy.knock.z += direction.z * push;
        enemy.staggerUntil = this.time + (crit ? 0.22 : 0.1);
        if (crit && enemy.state !== 'charge') enemy.nextShot = Math.max(enemy.nextShot, this.time + 0.35);
      }
      end = hit.point.clone();
      if (pierceLeft <= 0) break;
      pierceLeft -= 1;
    }
    if(!landed && barrier){
      this.impactMark(end,direction);
      const ob=barrier.ob;
      if(ob && Number.isFinite(ob.hp)){ob.hp-=damage;if(ob.hp<=0){
        ob.mesh.visible=false;this.physics.breakCover(ob);const index=this.obstacles.indexOf(ob);if(index>=0)this.obstacles.splice(index,1);
        this.spawnBurst(end,0xffc582,12);
      }}
    }
    return { end, landed };
  }

  /** Blaster bolts burst where they land. */
  splashBurst(point, wp) {
    const { radius, dmg } = wp.splash;
    const color = wp.accentHex || 0x6dff4a;
    this.spawnShock(point, radius, color, false, 0.32);
    this.spawnBurst(point, color, 14);
    this.sfx.blast();
    const list = this.enemies.slice();
    for (const enemy of list) {
      if (enemy.dead) continue;
      const d = enemy.center.distanceTo(point);
      if (d < radius + enemy.def.hitR) {
        const k = 1 - Math.min(1, d / (radius + enemy.def.hitR)) * 0.5;
        this.damageEnemy(enemy, dmg * k * this.mods.dmgMult, { silent: true, armorMult: 0.5 });
      }
    }
  }

  /** Vanguard's Frag Rounds: a small blast where the shot landed. */
  fragBurst(point, dmg, radius) {
    const accent = this.operator?.accentHex || 0xffb254;
    this.spawnShock(point, radius, accent, false, 0.35);
    this.spawnBurst(point, accent, 10);
    const list = this.enemies.slice();
    for (const enemy of list) {
      if (enemy.dead) continue;
      if (enemy.center.distanceTo(point) < radius + enemy.def.hitR) this.damageEnemy(enemy, dmg * this.mods.dmgMult, { silent: true });
    }
  }

  damagePlayer(amount, source) {
    if (this.dead || this.netDowned || this.finaleSecured || this.missionDone || this.waveBreak>0) return;
    if (this.time < this.invulnEnd) {
      this.sfx.block();
      this.fx('block');
      return;
    }
    let dmg = amount * this.damageTaken * (this.stimTaken || 1) * (this.mode === 'training' ? 0.5 : this.diff?.dmg || 1);
    if (this.abilityActive('bulwark')) dmg *= 0.25;
    if (this.allies) dmg *= this.allies.guard();

    if (this.titan?.piloted) {
      this.titan.absorb(dmg); this.waveDamage += dmg; this.sfx.armorHit(); this.shake = Math.max(this.shake, 0.18); this.emitState(); return;
    }
    this.health = Math.max(0, this.health - dmg);
    this.lastHurtAt = this.time;
    this.waveDamage += dmg;
    if (this.combo > 0) this.combo = Math.floor(this.combo / 2);
    this.shake = Math.min(1.2, this.shake + 0.35);
    this.sfx.hurt();
    this.buzz(35);

    let angle = 0;
    if (source) {
      const dx = source.x - this.pos.x;
      const dz = source.z - this.pos.z;
      const right = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
      const ahead = -dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw);
      angle = Math.atan2(right, ahead);
    }
    this.fx('hurt', { angle, amount: dmg });

    if (this.health <= 0) this.fall();
    else this.emitState();
  }

  /** Ends a run that was won (training complete) the same way a lost run ends, with a results screen. */
  finishMatch() {
    this.dead = true;
    this.firing = false;
    this.sfx.beam(false);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    const summary = { ...this.snapshot(), training: this.mode === 'training' && Boolean(this.training?.done), completed: true };
    this.onState(summary);
    this.onGameOver(summary);
  }

  /** Health hit zero: an Eclipse Core revives on the spot; else a Last Light offers a continue; else the run ends. */
  fall() {
    if (this.net?.onFall()) return;
    if (this.mode !== 'training' && this.cores > 0) {
      this.rekindle();
      return;
    }
    if (this.mode !== 'training' && this.lights > 0 && this.onDowned) {
      this.dead = true;
      this.downed = true;
      this.firing = false;
      this.autoFiring = false;
      this.aiming = false;
      this.sfx.beam(false);
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.sfx.kill();
      this.buzz(160);
      const summary = this.snapshot();
      this.onState(summary);
      this.onDowned(summary);
      return;
    }
    this.gameOver();
  }

  /** Spends an Eclipse Core: back up at 60% with a blast that throws enemies off you. */
  rekindle() {
    this.cores -= 1;
    this.health = Math.max(1, Math.round(this.maxHealth * 0.6));
    this.invulnEnd = this.time + 3;
    const at = this.pos.clone();
    at.y = groundHeight(at.x, at.z);
    this.spawnShock(at, 9, CORE.hex, false, 0.9);
    for (const enemy of [...this.enemies]) {
      if (enemy.dead) continue;
      const p = enemy.group.position;
      const dx = p.x - at.x;
      const dz = p.z - at.z;
      const d = Math.hypot(dx, dz);
      if (d > 9) continue;
      if (!enemy.def.boss && !enemy.def.miniBoss && d > 0.01) enemy.knock.set((dx / d) * 16, 0, (dz / d) * 16);
      this.damageEnemy(enemy, 160 * this.mods.dmgMult, { silent: true });
    }
    this.shake = 1;
    this.setBanner(`${CORE.name} spent`, this.cores ? `You rise again · ${this.cores} left` : 'You rise again · none left', 'good');
    this.sfx.levelUp();
    this.buzz(120);
    this.fx('rekindle', { cores: this.cores });
    this.emitState();
  }

  /** Spends a Last Light: the wave you fell on starts again, with your gun, gear and shards. */
  continueRun() {
    if (!this.downed || this.lights <= 0) return false;
    this.lights -= 1;
    this.downed = false;
    this.clearEffects();
    this.director?.reset();
    [...this.enemies].forEach((enemy) => this.removeEnemy(enemy));
    this.enemies = [];
    this.clearCorpses();
    const cp = this.checkpoint || { wave: this.wave, score: this.score, kills: this.kills };
    this.score = cp.score;
    this.kills = cp.kills;
    this.groundY = groundHeight(0, 0);
    this.pos.set(0, this.groundY, 0);
    this.vel.set(0, 0, 0);
    this.resetMotion();
    this.dead = false;
    this.health = this.maxHealth;
    this.refillAmmo();
    this.reloading = false;
    this.combo = 0;
    this.invulnEnd = this.time + 3;
    this.startWave(cp.wave);
    this.setBanner(LAST_LIGHT.name, `Wave ${this.levelWave || this.wave} again · ${this.lights} left`, 'good');
    this.resume();
    this.emitState();
    return true;
  }

  /** The player chose not to continue. */
  endRun() {
    if (!this.downed) return;
    this.downed = false;
    this.gameOver(true);
  }

  /** A relic lying on the ground. */
  dropRelic(drop, ground) {
    const hex = drop.kind === 'core' ? CORE.hex : drop.kind === 'light' ? LAST_LIGHT.hex : drop.kind === 'stim' ? drop.stim.hex : drop.shard.hex;
    const pickup = this.spawnPickup(drop.kind, ground, hex);
    pickup.relic = drop;
    pickup.life = drop.kind === 'stim' ? 20 : 60;
    this.fx('relicDrop', { kind: drop.kind });
    return pickup;
  }

  takeRelic(drop) {
    if (drop.kind === 'core' || drop.kind === 'light') {
      const def = drop.kind === 'core' ? CORE : LAST_LIGHT;
      const key = drop.kind === 'core' ? 'cores' : 'lights';
      const max = drop.kind === 'core' ? MAX_CORES : MAX_LIGHTS;
      if (this.weekly || this[key] >= max) {
        const bonus = 400 + this.wave * 40;
        this.score += bonus;
        this.fx('note', { text: `${def.name} salvaged +${bonus.toLocaleString()}` });
      } else {
        this[key] += 1;
        this.setBanner(def.name, `${def.text} You hold ${this[key]}.`, 'good');
      }
    } else if (drop.kind === 'stim') {
      const stim = drop.stim;
      this.stims[stim.id] = Math.max(this.stims[stim.id] || 0, this.time) + stim.secs;
      this.applyMods();
      if (stim.id === 'drift') this.dashCharges = this.maxDashCharges;
      this.ammo = Math.min(this.ammo, this.maxAmmo);
      this.fx('note', { text: `${stim.name}: ${stim.text}` });
    } else if (drop.kind === 'shard') {
      const shard = drop.shard;
      this.shards.push(shard.id);
      const out = this.shards.length > SHARD_SLOTS ? this.shards.shift() : null;
      this.applyMods();
      this.ammo = Math.min(this.ammo, this.maxAmmo);
      this.setBanner(`${shard.name} socketed`, `${shard.text}${out ? ` · ${SHARDS[out].name} pushed out` : ''}`, 'good');
    }
    this.sfx.combo();
    this.buzz(30);
  }

  /** Stims run out on their own. */
  updateRelics() {
    let changed = false;
    Object.keys(this.stims || {}).forEach((id) => {
      if (this.stims[id] > this.time) return;
      delete this.stims[id];
      changed = true;
      this.fx('note', { text: `${STIMS[id]?.name || 'Stim'} wore off` });
    });
    if (changed) {
      this.applyMods();
      this.ammo = Math.min(this.ammo, this.maxAmmo);
      this.emitState();
    }
  }

  /** A line of lore on the HUD: the world entry when you arrive, one per wave after. */
  transmit(title, text, secs = 7) {
    this.transSeq = (this.transSeq || 0) + 1;
    this.transmission = { id: this.transSeq, title, text, secs };
    if (!this.loreHeard.some((l) => l.text === text)) {
      this.loreHeard.push({ title, text });
      if (this.loreHeard.length > 40) this.loreHeard.shift();
    }
  }

  gameOver(quiet = false) {
    this.dead = true;
    this.downed = false;
    this.firing = false;
    this.sfx.beam(false);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    if (!quiet) {
      this.sfx.kill();
      this.buzz(160);
    }
    const summary = { ...this.snapshot(), training: false };
    this.onState(summary);
    this.onGameOver(summary);
  }

  /* ---------------- cover / line of sight ---------------- */

  coverDistance(origin, dir, maxDist) {
    let best = maxDist;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-6) return best;
    for (let i = 0; i < this.obstacles.length; i += 1) {
      const o = this.obstacles[i];
      const r = o.r * 0.85;
      const ox = origin.x - o.x;
      const oz = origin.z - o.z;
      const b = 2 * (ox * dir.x + oz * dir.z);
      const c = ox * ox + oz * oz - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t <= 0 || t >= best) continue;
      const y = origin.y + dir.y * t;
      if (y >= (o.base ?? 0) && y <= (o.h || 2)) best = t;
    }
    return best;
  }

  segmentBlocked(a, b) {
    for (let i = 0; i < this.obstacles.length; i += 1) {
      const o = this.obstacles[i];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len2 = abx * abx + abz * abz;
      if (len2 < 1e-6) continue;
      const t = clamp01(((o.x - a.x) * abx + (o.z - a.z) * abz) / len2);
      const px = a.x + abx * t - o.x;
      const pz = a.z + abz * t - o.z;
      if (px * px + pz * pz > o.r * 0.85 * (o.r * 0.85)) continue;
      const y = a.y + (b.y - a.y) * t;
      if (y <= (o.h || 2) && y >= (o.base ?? 0)) return true;
    }
    return false;
  }

  /* ---------------- waves ---------------- */

  setBanner(title, sub = '', tone = 'accent') {
    this.bannerSeq += 1;
    this.banner = { id: this.bannerSeq, title, sub, tone };
  }

  clearTitan() {
    if (!this.titan) return;
    this.titan.dispose(); this.titan = null; this.showWeapon();
  }

  startWave(wave) {
    this.clearTitan();
    this.finaleSecured = false;
    this.wave = wave;
    const stage = stageOf(wave, this.mode, this.missionLevel);
    const travelled = stage.level !== this.level;
    this.level = stage.level;
    this.levelWave = stage.levelWave;
    this.levelWaves = stage.waves;
    this.diff = weeklyDiff(levelDifficulty(this.level), this.weekly || this.strike);
    // Each wave of a level has its own plan (see waves.js); missions end on the boss.
    this.plan = stage.boss ? wavePlan(99) : wavePlan(stage.levelWave, stage.level);
    this.setBlackout(false);
    if (travelled || this.world !== worldFor(this.level)) this.applyWorld(worldFor(this.level));
    const world = this.world || worldFor(this.level);
    this.relay?.place(wave,stage.boss);
    if(stage.levelWave===1)this.arena.array?.reset();
    if (stage.levelWave === 1) this.levelMark = { kills: this.kills, score: this.score, elapsed: this.elapsed, flawless: this.flawlessWaves };
    // Each wave of a level looks different: the eclipse closes in and the weather turns.
    // Five waves map onto the old nine moods, so the sky still darkens toward the Warden.
    const moodWave = stage.boss ? 9 : [1, 3, 5, 6, 8][Math.min(4, stage.levelWave - 1)];
    const mood = this.arena.setMood?.(moodWave);
    if (mood) {
      this.renderer.toneMappingExposure = (world.exposure || 1) * mood.exposure;
      this.renderer.shadowMap.needsUpdate = true;
      this.mood = mood;
    }
    if (stage.boss && this.mode !== 'training') this.titan = new TitanDrop(this, this.settings?.titanLoadout);
    this.queue = swarmRoster(buildPlannedRoster(stage.levelWave, { level: stage.level, boss: stage.boss }), (this.weekly || this.strike)?.swarm || 0);
    this.queueTotal = this.queue.length;
    // Online teammates mirror the host's enemies instead of spawning their own.
    if (this.net?.mirror) {
      this.queue = [];
      this.queueTotal = 0;
    }
    this.director.beginWave(this.plan);
    this.spawnAt = this.time + (travelled ? 2.0 : 0.6);
    this.straggleAt = 0;
    this.stragglersMarked = false;
    this.gadgets.refill();
    this.waveBreak = 0;
    this.waveDamage = 0;
    this.offering = false;

    const bossWave = stage.boss;
    const plan = this.plan;
    const title = `Wave ${stage.levelWave}/${stage.waves} · ${bossWave ? world.boss : plan.name}`;
    if (travelled) {
      this.health = this.maxHealth;
      this.refillAmmo();
      // A new world: say where we are before anything else.
      this.setBanner(`Level ${this.level}: ${world.name}`, `${world.tagline}. Enemies hit harder here.`, 'warn');
      this.sfx.levelUp();
      this.buzz(80);
    } else if (bossWave) {
      this.setBanner(title, `Level boss: ${world.boss} inbound`, 'danger');
      this.sfx.boss();
      this.buzz(80);
    } else {
      this.setBanner(title, plan.brief, plan.blackout || plan.elite ? 'warn' : 'accent');
      this.sfx.waveStart();
    }
    if (plan.blackout) this.setBlackout(true);
    // The world's own hazard falls from the eclipse on some waves and on the boss.
    const hazard = world.hazard;
    if (hazard && this.mode !== 'training' && (plan.hazard || bossWave)) {
      this.director.startHazard(hazard, this.level, stage.levelWave);
      this.fx('note', { text: `${hazard.name}: ${hazard.note}` });
    } else this.director.stopHazard();
    if (mood?.label && this.mode !== 'training') this.fx('note', { text: `Sky: ${mood.label}` });
    this.objective = null;
    if (plan.beacon && this.mode !== 'training' && !bossWave) {
      this.gadgets.startBeacon();
    } else if (this.mode !== 'training' && !bossWave) {
      const pick = OBJECTIVES[Math.floor(Math.random() * OBJECTIVES.length)];
      const goal = pick.goal(stage.levelWave + (this.level - 1) * 2);
      this.objective = { id: pick.id, label: pick.label(goal), goal, progress: 0, done: false, failed: false, startedAt: this.time };
    }
    this.rushAt = this.time + rand(8, 12);
    this.checkpoint = { wave, score: this.score, kills: this.kills };
    if (this.mode !== 'training') {
      if (travelled || stage.levelWave === 1) this.transmit(world.name, levelLore(world.id, this.level), 10);
      else this.transmit(`Transmission · ${stage.levelWave}/${stage.waves}`, waveLore(world.id, stage.levelWave, bossWave), 7);
    }
    this.net?.onWave(wave);
    this.fx('wave', { wave, boss: bossWave });
    if (this.titan) this.fx('note', { text: 'Titan inbound · approach the chassis to board' });
  }

  /** Pays out the wave objective. With quiet, the caller folds the bonus into its own banner. */
  completeObjective(quiet = false) {
    const obj = this.objective;
    if (!obj || obj.done || obj.failed) return 0;
    obj.done = true;
    obj.progress = obj.id === 'swift' ? obj.progress : obj.goal;
    const bonus = 100 + this.wave * 60;
    this.score += bonus;
    this.objectivesDone += 1;
    this.fx('objective', { bonus });
    if (!quiet) {
      this.setBanner('Objective complete', `${obj.label} +${bonus.toLocaleString()}`, 'good');
      this.sfx.combo();
      this.buzz(40);
    }
    this.emitState();
    return bonus;
  }

  bumpObjective(id, value, absolute = false) {
    const obj = this.objective;
    if (!obj || obj.id !== id || obj.done || obj.failed) return;
    obj.progress = absolute ? Math.max(obj.progress, value) : obj.progress + value;
    if (obj.progress >= obj.goal) this.completeObjective();
  }

  updateWave() {
    if (this.net?.mode === 'pvp') return;
    if (this.net?.mirror) {
      // Teammates follow the host's waves; they only close the mission when it is won.
      if (this.missionDone) {
        this.director.stopHazard();
        if (this.time > this.missionEndAt) this.finishMatch();
      }
      return;
    }
    // Escaping escorts and closing rifts do not count as kills.
    if(this.finaleSecured){
      this.finaleSecured=false;this.queue.length=0;this.director.reset();
      for(const escort of [...this.enemies])this.removeEnemy(escort);
      for(const shot of this.projectiles)shot.mesh.removeFromParent();
      this.projectiles.length=0;
    }
    if (this.missionDone) {
      // Mission won: let the boss explosion and banner play, then show the results.
      this.director.stopHazard();
      if (this.time > this.missionEndAt) this.finishMatch();
      return;
    }
    const obj = this.objective;
    if (obj && obj.id === 'swift' && !obj.done && !obj.failed) {
      obj.progress = this.time - obj.startedAt;
      if (obj.progress > obj.goal) obj.failed = true;
    }
    const plan = this.plan || wavePlan(this.levelWave || 1, this.level || 1);
    const director = this.director;
    if (this.queue.length > 0) {
      const lw = this.levelWave || this.wave;
      const unitCap = plan.cap || Math.min(6 + lw * 2 + (this.level - 1) * 2, 16);
      const onField = this.enemies.length + director.pending;
      // The underboss walks in once the wave thins out, so it overlaps the last of the squad.
      const next = ENEMY_DEFS[this.queue[0]];
      if (next?.miniBoss && !plan.earlyBoss && onField > 4) return;
      if (onField < unitCap && this.time > this.spawnAt) {
        // Threat cap: a boss or underboss on the field eats most of it, so the field quiets.
        const cap = threatCap(plan, lw, this.level) * (director.heavyUp() ? 0.55 : 1);
        const progress = 1 - this.queue.length / Math.max(1, this.queueTotal || 1);
        const grow = plan.surge ? 1 + Math.floor(progress * 3) : 0;
        const pack = Math.max(1, Math.min((plan.packs || 1) + grow, unitCap - onField));
        const opts = { far: Boolean(plan.far), elite: Boolean(plan.elite), hpMult: plan.hpMult || 1, close: Boolean(plan.close) };
        let threat = director.fieldThreat();
        for (let k = 0; k < pack && this.queue.length > 0; k += 1) {
          const type = this.queue[0];
          const def = ENEMY_DEFS[type];
          const heavy = Boolean(def?.boss || def?.miniBoss);
          if (k > 0 && heavy) break;
          const cost = heavy ? 0 : threatOf(type);
          if (!heavy && threat > 0 && threat + cost > cap) break;
          const index = this.queueTotal - this.queue.length;
          if (plan.id === 'corona-crossing' && index < 2) opts.breach = index ? [3,-16] : [-3,-15];
          else delete opts.breach;
          this.queue.shift();
          director.open(type, heavy ? { far: opts.far } : { ...opts, packStart: k === 0 });
          threat += cost;
        }
        // Timed groups: the gap between them shrinks as the wave goes on; surges start slow
        // and end fast.
        const gap = Math.max(0.2, 0.7 - lw * 0.04 - (this.level - 1) * 0.05);
        const pace = plan.surge ? 3.4 * (1 - 0.6 * progress) : (plan.packs ? 2.2 : 1) * (1 - 0.3 * progress);
        this.spawnAt = this.time + gap * pace;
      }
      return;
    }

    // Stragglers: once the last few are left, they stop hiding and charge you.
    if (!this.stragglersMarked && this.enemies.length > 0) {
      const left = this.enemies.filter((en) => !en.dead && !en.def.boss && !en.def.miniBoss);
      const bossesLeft = this.enemies.some((en) => !en.dead && (en.def.boss || en.def.miniBoss));
      if (!bossesLeft && left.length > 0 && left.length <= 3) {
        if (!this.straggleAt) this.straggleAt = this.time + 4;
        else if (this.time > this.straggleAt) {
          this.stragglersMarked = true;
          left.forEach((en) => {
            en.hunt = true;
            en.speed *= 1.3;
          });
          this.fx('note', { text: `Last ${left.length} hostile${left.length === 1 ? ' is' : 's are'} charging you` });
        }
      } else this.straggleAt = 0;
    }

    if (this.enemies.length > 0 || director.pending > 0 || this.offering) return;

    if (this.waveBreak === 0) {
      this.waveBreak = this.time + 1.0;
      this.setBlackout(false);
      director.stopHazard();
      this.gadgets.endBeacon();
      const bonus = 60 + this.wave * 40;
      const flawless = this.waveDamage < 0.5;
      if (flawless) this.flawlessWaves += 1;
      if (flawless && this.mode !== 'training' && Math.random() < 0.25) {
        this.dropRelic(Math.random() < 0.4 ? { kind: 'core' } : { kind: 'shard', shard: SHARDS.bead }, this.pos);
      }
      const flawlessBonus = flawless ? 150 + this.wave * 50 : 0;
      this.score += bonus + flawlessBonus;
      const goal = this.objective;
      const goalBonus = goal && goal.id === 'swift' && !goal.failed ? this.completeObjective(true) : 0;
      if (goal && !goal.done) goal.failed = true;
      const parts = [flawless ? `Flawless +${(bonus + flawlessBonus).toLocaleString()}` : `+${bonus.toLocaleString()}`];
      if (goalBonus) parts.push(`Objective +${goalBonus.toLocaleString()}`);
      const lastOfLevel = this.mode === 'match' && this.levelWave >= WAVES_PER_LEVEL;
      this.setBanner(
        lastOfLevel ? `Level ${this.level} complete` : `Wave ${this.levelWave || this.wave} cleared`,
        lastOfLevel ? `Next: ${worldFor(this.level + 1).name} · ${parts.join(' · ')}` : parts.join(' · '),
        flawless || goalBonus || lastOfLevel ? 'good' : 'accent'
      );
      this.sfx.waveClear();
      this.fx('waveClear', { wave: this.wave, flawless });
      this.emitState();
    } else if (this.time > this.waveBreak) {
      this.waveBreak = 0;
      this.offerUpgrades();
    }
  }

  offerUpgrades() {
    const choices = rollUpgrades(this.taken, 3);
    const levelDone = this.mode === 'match' && this.levelWave >= WAVES_PER_LEVEL;
    // Online the fight never pauses: the first upgrade is taken for you.
    if (this.net) {
      const pick = choices[0];
      this.offering = true;
      this.chooseUpgrade(pick?.id);
      if (pick) this.fx('note', { text: `Upgrade: ${pick.name}` });
      return;
    }
    if (choices.length === 0 && !levelDone) {
      this.startWave(this.wave + 1);
      return;
    }
    this.offering = true;
    this.pause();
    this.emitState();
    const nextStage = stageOf(this.wave + 1, this.mode, this.missionLevel);
    this.onUpgradeOffer({
      wave: this.wave,
      choices,
      bossNext: nextStage.boss,
      levelComplete: levelDone ? this.levelSummary() : null,
    });
  }

  /** What the level-complete screen shows after a level's 9th wave. */
  levelSummary() {
    const mark = this.levelMark || { kills: 0, score: 0, elapsed: 0, flawless: 0 };
    const world = this.world || worldFor(this.level);
    const next = worldFor(this.level + 1);
    const harder = levelDifficulty(this.level + 1);
    return {
      level: this.level,
      world: { name: world.name, tagline: world.tagline, sky: world.sky, scenery: world.scenery },
      next: { level: this.level + 1, name: next.name, tagline: next.tagline, sky: next.sky, scenery: next.scenery, boss: next.boss },
      kills: this.kills - mark.kills,
      score: this.score - mark.score,
      seconds: Math.round(this.elapsed - mark.elapsed),
      flawless: this.flawlessWaves - mark.flawless,
      waves: WAVES_PER_LEVEL,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      missionUnlocked: this.level,
      enemyHp: Math.round(harder.hp * 100),
      enemyDmg: Math.round(harder.dmg * 100),
    };
  }

  chooseUpgrade(id) {
    if (!this.offering) return;
    const upgrade = UPGRADE_BY_ID[id];
    if (upgrade) {
      this.taken[id] = (this.taken[id] || 0) + 1;
      this.upgradeLog.push(id);
      const prevMax = this.maxHealth;
      upgrade.apply(this.baseMods);
      this.applyMods();
      if (this.maxHealth > prevMax) this.health += this.maxHealth - prevMax;
      if (upgrade.heal) this.health += upgrade.heal;
    }
    // Between-wave field repair and fresh magazines in both guns.
    this.health = Math.min(this.maxHealth, this.health + 15);
    this.refillAmmo();
    this.offering = false;
    this.startWave(this.wave + 1);
    this.resume();
    this.emitState();
  }

  /* ---------------- training ---------------- */

  startTraining() {
    this.relay?.place(1,true,this.fieldJob);
    if(this.fieldJob){
      this.wave=1;this.queue=[];this.training=null;
      const route=this.fieldJob;
      const patrols=[['drone'],['swarmer','swarmer'],[],['lancer','drone'],['sentinel','lancer','brute']];
      if(route===5)this.titan=new TitanDrop(this,this.settings?.titanLoadout);
      patrols[route-1].forEach((kind,i)=>this.spawnEnemy(kind,null,{at:this.pointAhead(18+2*i,[-6,7,2][i])}));
      this.setBanner(CASES[route-1].title,entryAt(route,loadProgress().partyExpedition?.story?.choice),'accent');
      return;
    }
    this.wave = 1;
    this.queue = [];
    if (this.titanTrial) {
      this.titan = new TitanDrop(this,this.settings?.titanLoadout);
      this.arena.array?.reset();
      for(const [i,offset] of [-5,0,5].entries()) {
        this.spawnEnemy(i===1?'sentinel':'drone',null,{dummy:true,at:this.pointAhead(17,offset)});
      }
      this.setBanner('Titan proving ground','Board your Titan and destroy the three targets','accent');
      return;
    }
    this.training = { step: -1, moved: 0, turned: 0, dashed: false, usedAbility: false, looted: false, done: false, nextAt: 0 };
    this.trainingEndAt = 0;
    this.setTrainingStep(0);
  }

  pointAhead(dist, side = 0) {
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    let x = this.pos.x + fx * dist + -fz * side;
    let z = this.pos.z + fz * dist + fx * side;
    const r = Math.hypot(x, z);
    const limit = ARENA_RADIUS - 4;
    if (r > limit) {
      x *= limit / r;
      z *= limit / r;
    }
    return new THREE.Vector3(x, groundHeight(x, z), z);
  }

  setTrainingStep(index) {
    const t = this.training;
    t.step = index;
    t.moved = 0;
    t.turned = 0;
    t.dashed = false;
    t.usedAbility = false;
    t.looted = false;
    t.nextAt = 0;
    const step = TRAINING_STEPS[index];
    this.setBanner(`Training ${index + 1}/${TRAINING_STEPS.length}`, step.title, 'accent');
    this.sfx.waveStart();
    if (step.id === 'shoot') {
      [-5, 0, 5].forEach((side) => this.spawnEnemy('drone', null, { dummy: true, at: this.pointAhead(13, side) }));
    } else if (step.id === 'loot') {
      const at = this.pointAhead(6);
      const pickup = this.spawnPickup('loot', at, 0x4fa3ff);
      pickup.item = rollItem(2, { floor: 'rare' });
      pickup.life = 999;
      pickup.hex = pickup.item.hex;
    } else if (step.id === 'squad') {
      ['drone', 'swarmer', 'drone', 'swarmer'].forEach((type, i) => this.spawnEnemy(type, null, { at: this.pointAhead(18, (i - 1.5) * 4) }));
    } else if (step.id === 'mini') {
      this.spawnEnemy('brute', null, { at: this.pointAhead(22), hpMult: 0.45 });
    }
    this.emitState();
  }

  updateTraining() {
    if(this.fieldJob)return;
    if (this.titanTrial) {
      if(this.titan?.piloted && this.enemies.length===0)this.finishMatch();
      return;
    }
    const t = this.training;
    if (!t) return;
    if (t.done) {
      if (this.trainingEndAt && this.time > this.trainingEndAt) {
        this.trainingEndAt = 0;
        this.finishMatch();
      }
      return;
    }
    const step = TRAINING_STEPS[t.step];
    let complete = false;
    if (step.id === 'move') complete = t.moved >= 9;
    else if (step.id === 'look') complete = t.turned >= Math.PI * 1.9;
    else if (step.id === 'dash') complete = t.dashed;
    else if (step.id === 'ability') complete = t.usedAbility;
    else if (step.id === 'loot') complete = t.looted;
    else complete = this.enemies.length === 0;

    if (!complete) return;
    if (!t.nextAt) {
      t.nextAt = this.time + 1;
      this.sfx.waveClear();
      this.fx('trainingStep', { step: t.step });
      return;
    }
    if (this.time < t.nextAt) return;
    if (t.step + 1 < TRAINING_STEPS.length) {
      this.setTrainingStep(t.step + 1);
    } else {
      t.done = true;
      this.trainingEndAt = this.time + 2.6;
      this.setBanner('Training complete', 'You are cleared for live matches', 'good');
      this.sfx.waveClear();
      this.emitState();
    }
  }

  trainingInfo() {
    if(this.fieldJob)return this.relay.info();
    if(this.titanTrial){
      const left=this.enemies.length;
      return {step:1,total:1,title:'Titan proving ground',hint:this.titan?.piloted ? 'Destroy the range targets' : 'Approach and board the chassis',pct:(3-left)/3};
    }
    const t = this.training;
    if (!t) return null;
    const step = TRAINING_STEPS[Math.max(0, t.step)];
    let pct = 0;
    if (step.id === 'move') pct = t.moved / 9;
    else if (step.id === 'look') pct = t.turned / (Math.PI * 1.9);
    else if (['dash', 'ability', 'loot'].includes(step.id)) pct = 0;
    return {
      step: t.step + 1,
      total: TRAINING_STEPS.length,
      title: step.title,
      hint: this.mobile ? step.hint.touch : step.hint.desk,
      pct: clamp01(pct),
      done: t.done,
      cleared: Boolean(t.nextAt),
    };
  }

  /* ---------------- enemies ---------------- */

  spawnEnemy(type, near = null, opts = {}) {
    const def = familyFor(this.world.id, type, ENEMY_DEFS[type] || ENEMY_DEFS.drone);
    const model = this.factory.build(type, def, this.mobile ? 1.15 : 1);
    const { group, hitbox, spinners, pulsers, shadow } = model;

    let x;
    let z;
    if (opts.at) {
      x = opts.at.x;
      z = opts.at.z;
    } else if (near) {
      const a = Math.random() * Math.PI * 2;
      x = near.x + Math.cos(a) * 2.5;
      z = near.z + Math.sin(a) * 2.5;
    } else {
      // Spawn out in the field on the far side from the player, so nothing pops in on top of you.
      const away = Math.atan2(-this.pos.z, -this.pos.x);
      const angle = (Math.hypot(this.pos.x, this.pos.z) > 1 ? away : Math.random() * Math.PI * 2) +
        (Math.random() - 0.5) * Math.PI * 1.3;
      const radius = def.boss ? 26 : opts.far ? rand(ARENA_RADIUS - 9, ARENA_RADIUS - 4) : rand(22, ARENA_RADIUS - 5);
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;
    }
    const hover = def.walker ? 0 : rand(def.hover[0], def.hover[1]);
    group.position.set(x, groundHeight(x, z) + hover, z);
    group.rotation.y = Math.atan2(this.pos.x - x, this.pos.z - z);

    const id = (this.enemySeq += 1);
    hitbox.userData.enemyId = id;
    this.scene.add(group);
    this.scene.add(shadow);

    // Health grows wave by wave inside a level, and jumps with each level (harder worlds).
    const lw = Math.max(1, this.levelWave || this.wave || 1);
    const diff = this.mode === 'training' ? levelDifficulty(1) : this.diff || levelDifficulty(1);
    const world = this.world || WORLDS[0];
    let scaled;
    // The Warden keeps the strength it had at the end of the old nine-wave level.
    if (def.boss) scaled = def.hp + Math.max(lw, 8) * (def.hpPerWave || 0);
    else if (def.miniBoss) scaled = def.hp + lw * (def.hpPerWave || 0);
    else scaled = def.hp * (1 + (lw - 1) * 0.07);
    let hp = scaled * diff.hp * (opts.hpMult || 1);
    // Bosses and underbosses wear armor: part of their health moves into plates.
    let armor = 0;
    if ((def.boss || def.miniBoss) && this.mode !== 'training' && !opts.dummy) {
      const share = def.boss ? ARMOR_SHARE.boss : ARMOR_SHARE.mini;
      armor = hp * share;
      hp -= armor;
    }
    // Each wave's underboss is a rank above the last: more health, harder hits, more shots.
    // Underbosses on waves 3 and 5 are rank I and II, plus one rank per world beaten.
    const rank = def.miniBoss ? Math.max(1, UNDERBOSS_WAVES.indexOf(lw) + 1) + Math.max(0, (this.level || 1) - 1) : 0;
    const name = def.boss ? world.boss : def.miniBoss ? `${world.underboss} ${roman(rank)}` : def.name;
    const enemy = {
      id,
      type,
      def,
      group,
      model,
      hitbox,
      spinners,
      pulsers,
      shadow,
      hp,
      maxHp: hp,
      armor,
      maxArmor: armor,
      exposed: false,
      speed: opts.dummy ? 0 : Math.min(def.speed + lw * def.speedRamp, def.maxSpeed) * diff.speed,
      name,
      rank,
      dmgMult: def.miniBoss ? 1 + 0.07 * (rank - 1) : 1,
      hover,
      dummy: Boolean(opts.dummy),
      center: new THREE.Vector3(x, group.position.y + def.centerY, z),
      lastX: x,
      lastZ: z,
      phase: Math.random() * Math.PI * 2,
      orbit: Math.random() < 0.5 ? -1 : 1,
      nextShot: this.time + rand(1.2, 3),
      nextBite: 0,
      flash: 0,
      state: 'move',
      aim: new THREE.Vector3(),
      telegraph: null,
      knock: new THREE.Vector3(),
      pattern: 0,
      volleyLeft: 0,
      nextVolley: 0,
      slamAt: 0,
      busyUntil: 0,
      enraged: false,
      dead: false,
      // Squad roles: rushers come straight in, flankers swing wide and hit from the side.
      role: def.boss || def.miniBoss ? 'hold' : Math.random() < (def.keepDist <= 0 ? 0.45 : 0.35) ? 'flank' : def.keepDist <= 0 ? 'rush' : 'hold',
      staggerUntil: 0,
      peekUntil: 0,
      retreatUntil: 0,
      retreated: false,
    };

    // Hunter-squad elites: tougher, faster, hit harder, a touch bigger, gold flare on arrival.
    if (opts.elite && !def.boss && !def.miniBoss) {
      enemy.hp *= 1.7;
      enemy.maxHp = enemy.hp;
      enemy.speed *= 1.2;
      enemy.dmgMult = 1.35;
      enemy.elite = true;
      enemy.name = `Elite ${def.name}`;
      group.scale.multiplyScalar(1.12);
      this.spawnShock(this.tmpA.set(x, groundHeight(x, z) + 0.1, z), 2.2, 0xffc94a, true, 0.5);
    }

    // Umbra: the body forms out of the rift light instead of popping in.
    enemy.form = opts.dummy ? 1 : 0;
    enemy.formDur = def.boss ? 1.6 : def.miniBoss ? 1.2 : 0.75;
    model.setRim?.(world.motes ?? 0x9ab8ff);
    model.setEdge?.(0xd8c8ff);
    model.setDissolve?.(enemy.form);
    this.enemies.push(enemy);
    this.enemyById.set(id, enemy);
    this.hitboxes.push(hitbox);
    this.setEnemyShadow(enemy);
    this.spawnShock(group.position, 1.2 + def.scale, def.shell, true, 0.45);

    if (def.boss || def.miniBoss) {
      this.boss = { id, name, hp, maxHp: hp, armor, maxArmor: armor, exposed: false, enraged: false, mini: Boolean(def.miniBoss), rank };
      if (def.miniBoss) {
        const sub = this.mode === 'training'
          ? 'Mini boss. Shoot the glowing head, dash from the slam.'
          : rank >= 6 ? 'Armored. Calls in Stalkers when hurt. Pistol cracks armor.' : rank >= 4 ? 'Armored. Wider fan of shots. Pistol cracks armor.' : 'Armored. Switch to your pistol to crack the plates.';
        this.setBanner(this.mode === 'training' ? `${def.name} inbound` : `${name} inbound`, sub, 'warn');
        this.sfx.boss();
        this.buzz(60);
      }
      model.play('roar');
    }
    return enemy;
  }

  damageEnemy(enemy, amount, { crit = false, silent = false, armorMult = 0.6 } = {}) {
    if (enemy.dead) return;
    // 3v3: a player from the other team. Their phone takes the damage.
    if (enemy.netPlayer) {
      this.net?.hitPlayer(enemy, amount, crit);
      if (!silent) this.hitFeedback(enemy, amount * 0.4, crit);
      return;
    }
    // Online teammate: the hit goes to the host, who decides the kill.
    if (this.net?.mirror) this.net.sendHit(enemy, amount, crit, armorMult);
    // Armor plates soak damage first. Most guns chip them; the pistol cracks them fast.
    let onArmor = false;
    if (enemy.armor > 0) {
      onArmor = true;
      const toArmor = amount * armorMult;
      if (toArmor >= enemy.armor) {
        amount = (toArmor - enemy.armor) / Math.max(0.01, armorMult);
        enemy.armor = 0;
        this.breakArmor(enemy);
      } else {
        enemy.armor -= toArmor;
        amount = 0;
        if (!silent && this.time - this.lastArmorSfx > 0.07) {
          this.lastArmorSfx = this.time;
          this.sfx.armorHit();
        }
      }
    }
    if (enemy.exposed) amount *= EXPOSED_MULT;
    // Frozen targets shatter: half again the damage, and they keep the ice glow.
    const iced = this.time < (enemy.frozenUntil || 0);
    if (iced) amount *= 1.5;
    enemy.hp -= amount;
    // Flyers rock in the air when shot; a crit knocks them harder.
    if (!enemy.def.walker && amount > 0) enemy.wobble = Math.min(1.4, (enemy.wobble || 0) + (crit ? 0.9 : 0.45));
    enemy.flash = iced ? Math.max(0.07, enemy.frozenUntil - this.time) : 0.07;
    enemy.model.setFlash(iced ? 0x8fe6ff : onArmor ? 0x9fdcff : crit ? 0xffffff : 0xffe2c4);
    if (crit) this.crits += 1;
    if (this.tally && !silent) {
      const t = this.tally.get(enemy) || { dmg: 0, crit: false, armor: false };
      t.dmg += amount;
      t.crit = t.crit || crit;
      t.armor = t.armor || (onArmor && amount === 0);
      this.tally.set(enemy, t);
    } else if (!silent) this.hitFeedback(enemy, amount, crit, onArmor && amount === 0);
    if (this.boss && this.boss.id === enemy.id) {
      this.boss.hp = Math.max(0, enemy.hp);
      this.boss.armor = enemy.armor || 0;
    }
    if (enemy.hp <= 0) {
      if (this.net?.mirror) enemy.hp = 0.001;
      else this.killEnemy(enemy, crit);
    }
  }

  /** Hit sound, hit marker and the floating damage number. Armor hits show as a blue "ARMOR". */
  hitFeedback(enemy, amount, crit, armorOnly = false) {
    if (!armorOnly) this.sfx.hit(crit);
    this.fx('hit', { crit, armor: armorOnly });
    const v = this.dmgVec || (this.dmgVec = new THREE.Vector3());
    v.copy(enemy.center);
    v.y += enemy.def.height * 0.35;
    v.project(this.camera);
    if (v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1) {
      this.fx('damage', { amount: Math.max(1, Math.round(amount)), crit, armor: armorOnly, sx: (v.x + 1) / 2, sy: (1 - v.y) / 2 });
    }
    if (crit) this.bumpObjective('cores', 1);
  }

  /** Plates gone: the boss staggers, takes extra damage for the rest of the fight. */
  breakArmor(enemy) {
    enemy.exposed = true;
    enemy.staggerUntil = this.time + 0.6;
    enemy.nextShot = Math.max(enemy.nextShot, this.time + 1);
    if (this.boss?.id !== enemy.id || !this.sfx.sample('warden-seam', { gain: 0.48, jitter: 0.02 })) {
      this.sfx.armorBreak();
    }
    this.spawnShock(enemy.center, 2.4 + enemy.def.scale, 0x7dd3fc, false, 0.45);
    this.spawnBurst(enemy.center, 0x9fdcff, 22);
    this.shake = Math.min(1, this.shake + 0.3);
    this.buzz(50);
    this.fx('armorBreak', { name: enemy.name });
    this.fx('note', { text: `Armor broken · ${enemy.name} takes +25% damage` });
    if (this.boss && this.boss.id === enemy.id) this.boss.exposed = true;
  }

  killEnemy(enemy, crit) {
    if (this.net?.onKill(enemy, crit)) return;
    enemy.dead = true;
    const def = enemy.def;
    const position = enemy.center.clone();
    const ground = enemy.group.position.clone();
    ground.y = groundHeight(ground.x, ground.z);

    this.kills += 1;
    if (this.shardHeal && !enemy.dummy) this.health = Math.min(this.maxHealth, this.health + this.shardHeal);
    if (def.boss) this.bossKills += 1;
    if (def.miniBoss) this.miniKills += 1;
    const prevMult = comboMultiplier(this.combo);
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboEnd = this.time + this.mods.comboWindow;
    this.bumpObjective('chain', this.combo, true);
    const mult = comboMultiplier(this.combo);
    if (mult > prevMult) {
      this.sfx.combo();
      this.fx('comboUp', { mult });
    }

    const base = def.score * (1 + (this.wave - 1) * 0.08) * (crit ? 1.25 : 1);
    const gained = Math.round((base * mult) / 5) * 5;
    this.score += gained;

    if (this.mods.siphon) this.health = Math.min(this.maxHealth, this.health + this.mods.siphon);

    this.sfx.kill();
    this.spawnBurst(position, def.shell, def.boss ? 48 : def.miniBoss ? 32 : 16);
    if (def.boss) {
      this.finaleSecured = this.mode !== 'training';
      this.shake = 1.2;
      this.spawnShock(position, 10, def.emissive, false, 0.9);
      this.boss = null;
      this.buzz(200);
      if (this.mode === 'mission') {
        this.missionDone = true;
        this.missionEndAt = this.time + 3.2;
        this.setBanner('Mission complete', `${enemy.name || def.name} destroyed · +${gained.toLocaleString()}`, 'good');
        this.sfx.levelUp();
      } else if (this.mode === 'match') {
        this.levelsCleared += 1;
        this.highestCleared = Math.max(this.highestCleared, this.level);
        this.setBanner(`Level ${this.level} cleared`, `${enemy.name || def.name} destroyed · +${gained.toLocaleString()}`, 'good');
        this.sfx.levelUp();
      } else {
        this.setBanner(`${enemy.name || def.name} destroyed`, `+${gained.toLocaleString()}`, 'good');
      }
      this.fx('levelComplete', { level: this.level, mode: this.mode, world: this.world?.name });
    } else if (def.miniBoss) {
      this.shake = 0.8;
      this.spawnShock(position, 6, def.emissive, false, 0.7);
      if (this.boss && this.boss.id === enemy.id) this.boss = null;
      this.setBanner(`${enemy.name || def.name} down`, this.mode === 'training' ? 'Nice work' : 'Weapon crate and upgrade cache dropped', 'good');
      this.buzz(120);
    } else {
      this.shake = Math.max(this.shake, def.scale > 1.2 ? 0.45 : 0.15);
    }
    this.fx('kill', { score: gained, mult, crit, boss: Boolean(def.boss || def.miniBoss) });

    if (!enemy.dummy) {
      const dropRoll = Math.random();
      if (def.boss) {
        for (let i = 0; i < 4; i += 1) this.spawnPickup(i === 0 ? 'flux' : 'shield', ground);
        this.spawnPickup('cache', ground, 0xffd166).life = 40;
        this.spawnCrate(ground);
      } else if (def.miniBoss) {
        this.spawnPickup('shield', ground);
        if (this.mode !== 'training') {
          this.spawnPickup('cache', ground, 0xffd166).life = 40;
          this.spawnCrate(ground);
        }
      } else if (dropRoll < def.drop + this.mods.dropBonus) {
        this.spawnPickup('shield', ground);
      } else if (dropRoll > 1 - (0.08 + this.mods.dropBonus * 0.5)) {
        this.spawnPickup('flux', ground);
      }
      if (enemy.type === 'sentinel' && Math.random() < 0.08) this.spawnPickup('cache', ground, 0xffd166).life = 30;
      rollDrops(def, this.wave, this.mods.dropBonus).forEach((item) => {
        const pickup = this.spawnPickup('loot', ground, item.hex);
        pickup.item = item;
        pickup.life = 30;
        this.fx('lootDrop', { rarity: item.rarity });
      });
      if (this.mode !== 'training') {
        const worldId = (this.world || worldFor(this.level)).id;
        rollRelicDrop({ boss: def.boss, miniBoss: def.miniBoss, worldId }).forEach((drop) => this.dropRelic(drop, ground));
      }
    }

    this.retireEnemy(enemy);

    if (this.mods.volatile > 0) {
      const radius = 3.2 + this.mods.volatile * 0.5;
      const dmg = 50 * this.mods.volatile * this.mods.dmgMult;
      this.spawnShock(position, radius, 0xffb254, false, 0.4);
      const list = this.enemies.slice();
      for (const other of list) {
        if (other.dead) continue;
        if (other.center.distanceTo(position) < radius + other.def.scale * 0.6) {
          this.damageEnemy(other, dmg, { silent: true });
        }
      }
    }
  }

  /** Takes an enemy out of the fight but leaves its body to play its death and sink into the ground. */
  retireEnemy(enemy) {
    enemy.dead = true;
    if (enemy.telegraph) {
      this.scene.remove(enemy.telegraph.mesh);
      enemy.telegraph.material.dispose();
      enemy.telegraph = null;
    }
    this.enemies = this.enemies.filter((item) => item !== enemy);
    this.hitboxes = this.hitboxes.filter((item) => item !== enemy.hitbox);
    this.enemyById.delete(enemy.id);
    enemy.hitbox.visible = false;
    if (enemy.model.eye) enemy.model.eye.visible = false;
    enemy.model.setFlash(null);
    const length = enemy.model.play('death') || 0;
    // The body burns away into embers partway through its fall.
    enemy.model.setEdge?.(0xff8a3a);
    enemy.model.setDissolve?.(1);
    const burnAt = this.time + Math.min(0.9, Math.max(0.25, length * 0.45));
    if (this.corpses.length > 10) this.disposeCorpse(this.corpses.shift());
    const ragdoll=this.quality!=='low' && this.corpses.length<3 ? this.physics.ragdoll(enemy) : null;
    this.corpses.push({
      enemy,
      ragdoll,
      burnAt,
      sinkAt: this.time + Math.max(0.4, length) + 0.6,
      endAt: Math.min(this.time + Math.max(0.4, length) + 1.8, burnAt + 1.3),
    });
  }

  updateCorpses(dt) {
    for (let i = this.corpses.length - 1; i >= 0; i -= 1) {
      const c = this.corpses[i];
      const e = c.enemy;
      if(c.ragdoll)c.ragdoll.update();
      else if (e.model.mixer) e.model.mixer.update(dt);
      const p = e.group.position;
      const gy = groundHeight(p.x, p.z);
      if (!e.def.walker && p.y > gy) {
        p.y = Math.max(gy, p.y - dt * 6); // flyers drop out of the sky, spinning
        e.group.rotation.z += dt * 7;
        e.group.rotation.x += dt * 3;
      }
      if (this.time > c.sinkAt) p.y -= dt * (e.def.height * 0.6);
      if (c.burnAt && this.time > c.burnAt) {
        e.model.setDissolve?.(1 - (this.time - c.burnAt) / 1.15);
        if (!c.embered) {
          c.embered = true;
          this.spawnBurst(this.tmpA.set(p.x, p.y + e.def.height * 0.5, p.z), 0xff8a3a, e.def.boss ? 36 : e.def.miniBoss ? 22 : 10);
        }
      }
      e.shadow.material.opacity = 1;
      if (this.time > c.endAt) {
        this.disposeCorpse(c);
        this.corpses.splice(i, 1);
      }
    }
  }

  disposeCorpse(c) {
    if (!c) return;
    c.ragdoll?.dispose();
    this.scene.remove(c.enemy.group);
    if (c.enemy.shadow) this.scene.remove(c.enemy.shadow);
    c.enemy.model.dispose();
  }

  clearCorpses() {
    this.corpses.forEach((c) => this.disposeCorpse(c));
    this.corpses = [];
  }

  removeEnemy(enemy) {
    enemy.dead = true;
    if (enemy.telegraph) {
      this.scene.remove(enemy.telegraph.mesh);
      enemy.telegraph.material.dispose();
      enemy.telegraph = null;
    }
    this.scene.remove(enemy.group);
    if (enemy.shadow) this.scene.remove(enemy.shadow);
    enemy.model.dispose();
    this.enemies = this.enemies.filter((item) => item !== enemy);
    this.hitboxes = this.hitboxes.filter((item) => item !== enemy.hitbox);
    this.enemyById.delete(enemy.id);
    if (this.boss && this.boss.id === enemy.id) this.boss = null;
  }

  updateEnemies(dt) {
    const cam = this.camera.position;
    const list = this.enemies.slice();
    const bulwark = this.abilityActive('bulwark');
    const phase = this.abilityActive('phase');

    // Every so often the melee pack rushes together instead of trickling in one by one.
    if (this.mode !== 'training' && this.rushAt && this.time > this.rushAt) {
      this.rushAt = this.time + rand(10, 16);
      const melee = this.enemies.filter((e) => !e.dead && e.def.keepDist <= 0 && !e.def.boss && !e.def.miniBoss);
      if (melee.length >= 4) {
        this.rushUntil = this.time + 2.6;
        this.sfx.charge();
      }
    }
    const rushing = this.time < this.rushUntil;

    for (let i = 0; i < list.length; i += 1) {
      const enemy = list[i];
      if (enemy.dead) continue;
      const def = enemy.def;
      const position = enemy.group.position;

      if (enemy.flash > 0) {
        enemy.flash -= dt;
        if (enemy.flash <= 0) enemy.model.setFlash(null);
      }

      const dx = cam.x - position.x;
      const dz = cam.z - position.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;

      // Movement: close in, hold a preferred range, or circle the player.
      let approach = 0;
      let strafe = 0;
      let mx = nx;
      let mz = nz;
      const busy = enemy.state === 'charge' || enemy.slamAt > 0 || this.time < enemy.busyUntil;
      const grunt = !def.boss && !def.miniBoss && !enemy.dummy;
      // A hurt gunner backs off once to regroup instead of standing in the open.
      if (grunt && def.keepDist > 0 && !enemy.retreated && enemy.hp / enemy.maxHp < 0.3) {
        enemy.retreated = true;
        enemy.retreatUntil = this.time + 2.5;
        let nearest=12;
        for(const ob of this.obstacles){
          if(ob.h<position.y+def.centerY)continue;
          const d=Math.hypot(ob.x-position.x,ob.z-position.z);
          if(d>=nearest)continue;
          nearest=d;const away=Math.atan2(ob.z-cam.z,ob.x-cam.x);
          enemy.coverGoal={x:ob.x+Math.cos(away)*(ob.r+1),z:ob.z+Math.sin(away)*(ob.r+1)};
        }
      }
      if (grunt && enemy.role === 'flank' && dist > 6) {
        // Flankers swing out to the side and curl in as they get close.
        const swing = enemy.orbit * 0.95 * Math.min(1, (dist - 6) / 10);
        const c = Math.cos(swing);
        const s = Math.sin(swing);
        mx = nx * c - nz * s;
        mz = nx * s + nz * c;
      }
      if (!busy && grunt && this.time < enemy.retreatUntil) {
        if(enemy.coverGoal){
          const dx=enemy.coverGoal.x-position.x,dz=enemy.coverGoal.z-position.z,d=Math.hypot(dx,dz);
          mx=dx/Math.max(.01,d);mz=dz/Math.max(.01,d);approach=d>.5?1:0;
        }else{approach=-1;strafe=.6*enemy.orbit}
      } else if (!busy && grunt && this.time < enemy.peekUntil) {
        // Line of sight was blocked: sidestep out from behind cover to get a shot.
        approach = 0.2;
        strafe = 1.1 * enemy.orbit;
      } else if (!busy && !enemy.dummy) {
        if (def.keepDist <= 0) {
          approach = dist > 1.2 ? 1 : 0;
          if (def.zigzag) strafe = Math.sin(this.time * 5 + enemy.phase) * 0.9;
        } else if (def.keepDist < 7) {
          approach = dist > def.keepDist ? 1 : -0.5;
          strafe = def.miniBoss ? 0.15 * enemy.orbit : 0;
        } else if (dist > def.keepDist + 2) {
          approach = 1;
          strafe = 0.25 * enemy.orbit;
        } else if (dist < def.keepDist - 2) {
          approach = -0.75;
          strafe = 0.5 * enemy.orbit;
        } else {
          strafe = 0.8 * enemy.orbit;
        }
      }

      const frozen = this.time < (enemy.frozenUntil || 0);
      if (enemy.hunt && !busy) {
        approach = 1;
        strafe *= 0.3;
      }
      let sp = enemy.speed;
      if (frozen) sp = 0;
      else if (this.time < enemy.staggerUntil) sp *= 0.25;
      else if (rushing && grunt && def.keepDist <= 0) sp *= 1.35;
      // Nothing outruns a sprinting player: grunts top out just under sprint speed.
      if (grunt) sp = Math.min(sp, (this.moveSpeed || 6.4) * 1.3 * 0.92);
      position.x += (mx * approach - mz * strafe) * sp * dt + enemy.knock.x * dt;
      position.z += (mz * approach + mx * strafe) * sp * dt + enemy.knock.z * dt;
      enemy.knock.multiplyScalar(Math.max(0, 1 - dt * 4));

      // Keep the pack from stacking into one blob.
      if (!def.boss) {
        for (let j = 0; j < this.enemies.length; j += 1) {
          const other = this.enemies[j];
          if (other === enemy || other.dead || Boolean(other.def.walker) !== Boolean(def.walker)) continue;
          const sx = position.x - other.group.position.x;
          const sz = position.z - other.group.position.z;
          const sd = Math.hypot(sx, sz);
          const min = (def.scale + other.def.scale) * 0.8;
          if (sd < min && sd > 0.0001) {
            const shove = ((min - sd) / sd) * 0.5;
            position.x += sx * shove;
            position.z += sz * shove;
          }
        }
      }

      for (let o = 0; o < this.obstacles.length; o += 1) {
        const ob = this.obstacles[o];
        if (position.y > ob.h) continue;
        const ox = position.x - ob.x;
        const oz = position.z - ob.z;
        const od = Math.hypot(ox, oz);
        const min = ob.r + def.scale * 0.6;
        if (od < min && od > 0.0001) {
          position.x = ob.x + (ox / od) * min;
          position.z = ob.z + (oz / od) * min;
        }
      }

      const radius = Math.hypot(position.x, position.z);
      const limit = ARENA_RADIUS - 2 - def.scale;
      if (radius > limit) {
        position.x *= limit / radius;
        position.z *= limit / radius;
        enemy.orbit *= -1;
      }

      const gy = groundHeight(position.x, position.z);
      // Wisps swoop: every few seconds one drops to head height for a pass, then climbs again.
      const dive = def.swoop && !frozen ? Math.max(0, Math.sin(this.time * 0.8 + enemy.phase) - 0.55) / 0.45 : 0;
      position.y = def.walker ? gy : gy + Math.max(1.3, enemy.hover * (1 - 0.65 * dive)) + Math.sin(this.time * 2 + enemy.phase) * 0.26;
      const face = Math.atan2(nx, nz);
      enemy.group.rotation.y += wrapAngle(face - enemy.group.rotation.y) * Math.min(1, dt * (def.walker ? 6 : 10));
      if (!def.walker) {
        enemy.wobble = Math.max(0, (enemy.wobble || 0) - dt * 2.4);
        enemy.group.rotation.z = Math.sin(this.time * 28 + enemy.phase) * 0.32 * enemy.wobble;
      }
      enemy.center.set(position.x, position.y + def.centerY, position.z);

      // Animation: walk/run at a pace that matches how fast it actually moved.
      const moved = Math.hypot(position.x - enemy.lastX, position.z - enemy.lastZ) / Math.max(dt, 1e-4);
      enemy.lastX = position.x;
      enemy.lastZ = position.z;
      if (this.time >= enemy.busyUntil) {
        if (moved > 0.4) enemy.model.play(moved > 3.2 ? 'run' : 'walk', Math.max(0.6, Math.min(1.8, moved / (def.walker ? 2 : 3.5))));
        else enemy.model.play(def.walker ? 'idle' : 'run', def.walker ? 1 : 0.5);
      }
      if (enemy.model.mixer) enemy.model.mixer.update(frozen ? 0 : dt);
      if (enemy.form < 1) {
        enemy.form = Math.min(1, enemy.form + dt / (enemy.formDur || 0.75));
        enemy.model.setDissolve?.(enemy.form);
      }

      for (let s = 0; s < enemy.spinners.length; s += 1) {
        const spin = enemy.spinners[s];
        spin.obj.rotation[spin.axis] += dt * spin.speed;
      }
      for (let s = 0; s < enemy.pulsers.length; s += 1) {
        const pz = enemy.pulsers[s];
        const flicker =
          Math.sin(this.time * pz.speed + pz.phase) * 0.6 + Math.sin(this.time * pz.speed * 2.3 + pz.phase * 1.7) * 0.4;
        pz.obj.scale[pz.axis] = (1 + pz.amp * flicker) * (enemy.state === 'charge' ? 1.6 : 1);
      }
      const lift = position.y - gy;
      const shadowSize = (def.scale * 2.6) / (1 + lift * 0.18);
      enemy.shadow.position.set(position.x, gy + 0.06, position.z);
      enemy.shadow.scale.set(shadowSize, 1, shadowSize);

      if (enemy.dummy || frozen) continue;

      // Attacks. Phase Shift makes the player untraceable: ranged enemies hold fire.
      if (def.boss) this.updateBoss(enemy, dist);
      else if (def.miniBoss) this.updateBrute(enemy, dist);
      else if (def.fire && !phase) this.updateEnemyFire(enemy, def, dist);

      if (enemy.telegraph) this.updateTelegraph(enemy);

      const reach = 1.6 + def.scale * 0.4;
      if (dist < reach && this.time > enemy.nextBite) {
        enemy.nextBite = this.time + 1.1;
        enemy.model.play('attack');
        this.damagePlayer(def.bite, position);
      }

      if (bulwark && dist < 2.8 && !enemy.dead) {
        this.damageEnemy(enemy, 90 * dt, { silent: true });
      }
    }
  }

  updateEnemyFire(enemy, def, dist) {
    const fire = def.fire;
    const position = enemy.center;

    if (fire.kind === 'lance') {
      if (enemy.state === 'charge') {
        if (this.time < enemy.lockAt) enemy.aim.copy(this.camera.position);
        if (this.time >= enemy.chargeEnd) {
          const dir = enemy.aim.clone().sub(position).normalize();
          this.spawnShot(position, dir, { kind: 'lance', speed: 34, dmg: fire.dmg * (enemy.dmgMult || 1), radius: 0.85 });
          this.sfx.enemyShot('lance', dist);
          enemy.model.play('shoot');
          if (enemy.telegraph) {
            this.scene.remove(enemy.telegraph.mesh);
            enemy.telegraph.material.dispose();
            enemy.telegraph = null;
          }
          enemy.state = 'move';
          enemy.nextShot = this.time + rand(fire.every[0], fire.every[1]) * (this.diff?.fire || 1);
        }
        return;
      }
      if (this.time > enemy.nextShot && dist < fire.range) {
        if (this.segmentBlocked(position, this.camera.position)) {
          enemy.nextShot = this.time + 0.6;
          enemy.peekUntil = this.time + 0.9;
          return;
        }
        enemy.state = 'charge';
        enemy.chargeEnd = this.time + 1.15;
        enemy.lockAt = this.time + 0.8;
        enemy.aim.copy(this.camera.position);
        enemy.model.play('idle');
        const material = new THREE.MeshBasicMaterial({
          color: 0xff3b5c,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        });
        const mesh = new THREE.Mesh(this.tracerGeo, material);
        this.scene.add(mesh);
        enemy.telegraph = { mesh, material };
        this.sfx.charge();
      }
      return;
    }

    if (this.time <= enemy.nextShot || dist > fire.range) return;
    if (this.segmentBlocked(position, this.camera.position)) {
      enemy.nextShot = this.time + 0.6;
      enemy.peekUntil = this.time + 0.9;
      return;
    }
    enemy.nextShot = this.time + rand(fire.every[0], fire.every[1]) * (this.diff?.fire || 1);
    enemy.model.play('shoot');
    enemy.busyUntil = this.time + 0.35;
    this.sfx.enemyShot(fire.kind, dist);

    const base = this.camera.position.clone().sub(position).normalize();
    if (fire.kind === 'spread') {
      for (let k = -1; k <= 1; k += 1) {
        const dir = base.clone().applyAxisAngle(UP, k * 0.17);
        this.spawnShot(position, dir, { kind: 'spread', speed: 10, dmg: fire.dmg * (enemy.dmgMult || 1), radius: 1, size: 1.4 });
      }
    } else {
      base.x += (Math.random() - 0.5) * 0.08;
      base.y += (Math.random() - 0.5) * 0.05;
      base.z += (Math.random() - 0.5) * 0.08;
      this.spawnShot(position, base.normalize(), { kind: 'orb', speed: 11, dmg: fire.dmg * (enemy.dmgMult || 1), radius: 1.05 });
    }
  }

  /** Ravager mini boss: a five-shot fan at range, and a telegraphed ground slam up close. */
  updateBrute(enemy, dist) {
    const def = enemy.def;
    const position = enemy.center;
    if (!enemy.enraged && enemy.hp / enemy.maxHp < 0.4) {
      enemy.enraged = true;
      if (this.boss) this.boss.enraged = true;
      enemy.speed *= 1.35;
      enemy.model.play('roar');
      this.sfx.boss();
      // High-rank underbosses call in two Stalkers when they go berserk.
      if (enemy.rank >= 6 && this.mode !== 'training') {
        for (let k = 0; k < 2 && this.enemies.length < MAX_ENEMIES; k += 1) this.spawnEnemy('swarmer', enemy.group.position);
      }
    }

    if (enemy.slamAt) {
      if (this.time >= enemy.slamAt) {
        enemy.slamAt = 0;
        const feet = this.tmpA.copy(enemy.group.position);
        const reach = enemy.enraged ? 8.5 : 7;
        this.spawnShock(feet, reach, def.emissive, true, 0.55);
        this.shake = Math.max(this.shake, 0.6);
        this.buzz(40);
        const pd = Math.hypot(this.pos.x - feet.x, this.pos.z - feet.z);
        if (pd < reach) {
          this.damagePlayer((enemy.enraged ? 20 : 16) * (enemy.dmgMult || 1), feet);
          if (pd > 0.1 && this.time >= this.invulnEnd) {
            this.vel.x += ((this.pos.x - feet.x) / pd) * 9;
            this.vel.z += ((this.pos.z - feet.z) / pd) * 9;
          }
        }
        enemy.nextShot = this.time + rand(1.4, 2);
      }
      return;
    }

    if (this.time < enemy.nextShot) return;
    if (dist < 9) {
      // Wind-up the player can read: arms up, red ring on the ground, then the slam.
      enemy.slamAt = this.time + 0.7;
      enemy.busyUntil = this.time + 1.1;
      enemy.model.play('attack', 0.8);
      this.spawnShock(enemy.group.position, enemy.enraged ? 8.5 : 7, 0xff2a20, true, 0.7);
      this.sfx.charge();
      return;
    }
    if (dist > def.fire.range || this.segmentBlocked(position, this.camera.position)) {
      enemy.nextShot = this.time + 0.6;
      return;
    }
    enemy.nextShot = this.time + rand(def.fire.every[0], def.fire.every[1]) * (enemy.enraged ? 0.75 : 1) * (this.diff?.fire || 1);
    enemy.model.play('shoot');
    enemy.busyUntil = this.time + 0.5;
    this.sfx.enemyShot('spread', dist);
    const base = this.camera.position.clone().sub(position).normalize();
    const n = (enemy.enraged ? 7 : 5) + (enemy.rank >= 4 ? 2 : 0);
    const spreadStep = n > 7 ? 0.11 : 0.13;
    for (let k = 0; k < n; k += 1) {
      const dir = base.clone().applyAxisAngle(UP, (k - (n - 1) / 2) * spreadStep);
      this.spawnShot(position, dir, { kind: 'spread', speed: 12, dmg: def.fire.dmg * (enemy.dmgMult || 1), radius: 1, size: 1.6 });
    }
  }

  updateTelegraph(enemy) {
    const { mesh, material } = enemy.telegraph;
    const start = enemy.center;
    const delta = this.tmpB.copy(enemy.aim).sub(start);
    const length = delta.length() + 18;
    delta.normalize();
    mesh.position.copy(start).addScaledVector(delta, length / 2);
    mesh.quaternion.setFromUnitVectors(UP, delta);
    const locked = this.time >= enemy.lockAt;
    const pulse = 0.5 + Math.sin(this.time * (locked ? 40 : 14)) * 0.5;
    mesh.scale.set(locked ? 3.2 : 1.8, length, locked ? 3.2 : 1.8);
    material.opacity = locked ? 0.55 + pulse * 0.4 : 0.15 + pulse * 0.2;
  }

  updateBoss(enemy, dist) {
    const boss = this.boss;
    const position = enemy.center;
    const hpPct = enemy.hp / enemy.maxHp;

    if (!enemy.enraged && hpPct < 0.5) {
      enemy.enraged = true;
      if (boss) boss.enraged = true;
      enemy.speed *= 1.4;
      enemy.model.play('roar');
      this.setBanner(`${enemy.name || 'Warden'} enraged`, 'Attack patterns accelerating', 'danger');
      this.sfx.boss();
      this.shake = Math.max(this.shake, 0.8);
      this.buzz(90);
    }

    if (enemy.volleyLeft > 0 && this.time > enemy.nextVolley) {
      enemy.volleyLeft -= 1;
      enemy.nextVolley = this.time + 0.13;
      const dir = this.camera.position.clone().sub(position).normalize();
      dir.x += (Math.random() - 0.5) * 0.06;
      dir.z += (Math.random() - 0.5) * 0.06;
      this.spawnShot(position, dir.normalize(), { kind: 'boss', speed: 15, dmg: 9, radius: 1.05, size: 1.5 });
    }

    if (this.time < enemy.nextShot || dist > enemy.def.fire.range) return;
    const pattern = enemy.pattern % 3;
    enemy.pattern += 1;
    enemy.nextShot = this.time + (enemy.enraged ? 2.2 : 3) * (this.diff?.fire || 1);

    if (pattern === 0) {
      // Ring: a wall of orbs at chest height with gaps you can slip through (or dash through).
      const count = enemy.enraged ? 20 : 16;
      const offset = Math.random() * Math.PI * 2;
      // Chest height of the player where they stand now (the old code used the spawn point's
      // ground, so on a hill the ring flew overhead or straight into the dirt).
      const ringY = Math.max(groundHeight(enemy.group.position.x, enemy.group.position.z) + 0.6, this.pos.y + EYE - 0.25);
      const origin = this.tmpA.set(enemy.group.position.x, ringY, enemy.group.position.z);
      enemy.model.play('attack');
      for (let k = 0; k < count; k += 1) {
        const a = offset + (k / count) * Math.PI * 2;
        const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        this.spawnShot(origin, dir, {
          kind: 'boss',
          speed: enemy.enraged ? 10 : 8.5,
          dmg: 10,
          radius: 1,
          size: 1.7,
          life: 6,
        });
      }
      this.sfx.charge();
    } else if (pattern === 1) {
      enemy.volleyLeft = enemy.enraged ? 7 : 5;
      enemy.nextVolley = this.time + 0.25;
      enemy.model.play('shoot');
    } else {
      const count = enemy.enraged ? 4 : 3;
      enemy.model.play('roar');
      for (let k = 0; k < count; k += 1) {
        if (this.enemies.length >= MAX_ENEMIES) break;
        this.spawnEnemy('swarmer', enemy.group.position);
      }
    }
  }

  spawnShot(origin, dir, { kind = 'orb', speed = 11, dmg = 7, radius = 1.05, size = 1, life = 4 } = {}) {
    const mesh=this.shotPool.pop() || new THREE.Mesh(this.bulletGeo);
    mesh.material=this.shotMats[kind] || this.shotMats.orb;
    mesh.position.copy(origin);mesh.quaternion.identity();mesh.scale.setScalar(size);
    if(kind==='lance'){mesh.scale.set(.7,.7,4);mesh.lookAt(this.tmpB.copy(origin).add(dir))}
    const glow=mesh.children[0] || new THREE.Sprite(this.shotGlow.orb);
    glow.material=this.shotGlow[kind] || this.shotGlow.orb;glow.scale.setScalar(kind==='boss'?1.3:1);
    if(!glow.parent)mesh.add(glow);
    mesh.userData.bloom=true;
    this.scene.add(mesh);
    this.projectiles.push({ mesh, dir: dir.clone(), speed, dmg, radius, life, prev: origin.clone() });
  }

  updateProjectiles(dt) {
    const target = this.camera.position;

    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles[i];
      shot.prev.copy(shot.mesh.position);
      shot.mesh.position.addScaledVector(shot.dir, shot.speed * dt);
      shot.life -= dt;

      const p = shot.mesh.position;
      const wall=this.physics.trace(shot.prev,shot.dir,shot.speed*dt);
      const blocked=Boolean(wall);
      if(blocked)p.copy(shot.prev).addScaledVector(shot.dir,wall.distance);
      const hitPlayer = distanceToSegment(target, shot.prev, p) < shot.radius;
      const outside = Math.hypot(p.x, p.z) > ARENA_RADIUS + 8 || p.y < groundHeight(p.x, p.z);

      if (hitPlayer) {
        const source = this.tmpA.copy(target).addScaledVector(shot.dir, -6);
        this.damagePlayer(shot.dmg, source);
      }

      if (hitPlayer || blocked || outside || shot.life <= 0) {
        if (blocked) this.spawnBurst(p, 0xffa04d, 6);
        this.scene.remove(shot.mesh);if(this.shotPool.length<96)this.shotPool.push(shot.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  /* ---------------- pickups ---------------- */

  spawnPickup(kind, position, color = null) {
    const tint = color ?? (kind === 'shield' ? 0x4fffd0 : kind === 'cache' ? 0xffd166 : 0xc084fc);
    const { group, spinner, ring } = this.factory.buildPickup(kind, tint);
    group.position.set(position.x + rand(-1.2, 1.2), 0, position.z + rand(-1.2, 1.2));
    const radius = Math.hypot(group.position.x, group.position.z);
    const limit = ARENA_RADIUS - 2;
    if (radius > limit) group.position.multiplyScalar(limit / radius);
    group.position.y = groundHeight(group.position.x, group.position.z) + 0.9;
    this.scene.add(group);
    const pickup = { kind, mesh: group, spinner, ring, life: 14, phase: Math.random() * 6 };
    this.pickups.push(pickup);
    return pickup;
  }

  updatePickups(dt) {
    const magnet = 2.8 * this.mods.magnet;
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = this.pickups[i];
      const m = pickup.mesh;
      pickup.life -= dt;
      pickup.spinner.rotation.y += dt * 2.4;
      pickup.ring.scale.setScalar(1 + Math.sin(this.time * 4 + pickup.phase) * 0.15);
      m.position.y = groundHeight(m.position.x, m.position.z) + 0.9 + Math.sin(this.time * 3 + pickup.phase) * 0.15;
      m.visible = pickup.life > 3 || Math.sin(this.time * 18) > 0;

      const dx = this.pos.x - m.position.x;
      const dz = this.pos.z - m.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < magnet && dist > 0.01) {
        const pull = Math.min(dist, (10 + (magnet - dist) * 3) * dt);
        m.position.x += (dx / dist) * pull;
        m.position.z += (dz / dist) * pull;
      }

      if (dist < 1.1) {
        if (pickup.kind === 'loot') {
          this.equipLoot(pickup.item);
          if (this.training) this.training.looted = true;
        } else if (pickup.kind === 'cache') {
          this.upgradeWeapon();
        } else if (pickup.kind === 'crate') {
          this.equipPrimary(pickup.weaponId);
        } else if (pickup.relic) {
          this.takeRelic(pickup.relic);
        } else if (pickup.kind === 'shield') {
          this.health = Math.min(this.maxHealth, this.health + 22);
        } else {
          this.abilityReadyAt = Math.max(this.time, this.abilityReadyAt - 5);
          this.dashCharges = this.maxDashCharges;
        }
        this.sfx.pickup();
        this.fx('pickup', { kind: pickup.kind });
        this.buzz(10);
        this.scene.remove(m);
        this.pickups.splice(i, 1);
        this.emitState();
      } else if (pickup.life <= 0) {
        this.scene.remove(m);
        this.pickups.splice(i, 1);
      }
    }
  }

  /** A weapon crate glows in the colour of the field weapon inside it. */
  spawnCrate(ground) {
    const id = rollCrate(this.primaryId);
    const def = PRIMARIES[id];
    const pickup = this.spawnPickup('crate', ground, def.accentHex);
    pickup.weaponId = id;
    pickup.life = 45;
    this.fx('note', { text: `Weapon crate: ${def.name}` });
  }

  /** Weapon cache: the gun goes up a tier (new model, more damage, faster fire, bigger mag). */
  upgradeWeapon() {
    if (this.weaponTier >= 3) {
      const bonus = 250 + this.wave * 50;
      this.score += bonus;
      this.refillAmmo();
      this.health = Math.min(this.maxHealth, this.health + 30);
      this.setBanner('Weapon maxed', `Cache salvaged +${bonus.toLocaleString()}`, 'good');
      this.fx('weaponUp', { tier: 3, maxed: true });
      return;
    }
    this.weaponTier += 1;
    this.applyMods();
    if (this.slot === 'primary') {
      this.ammo = this.maxAmmo;
      this.reloading = false;
    } else this.ammoStash.primary = this.slotStats.primary.maxAmmo;
    this.rebuildWeapon();
    const name = `${this.primaryDef().name} ${TIER_NAMES[this.weaponTier]}`;
    const perk = tierPerk(this.primaryDef(), this.weaponTier).perk;
    const gain = this.weaponTier === 2 ? '+32% damage, faster fire and reload' : `+70% damage, ${perk}`;
    this.setBanner('Weapon upgraded', `${name}: ${gain}`, 'good');
    this.sfx.combo();
    this.buzz(50);
    this.fx('weaponUp', { tier: this.weaponTier, name });
  }

  /** Auto-equip if it beats what's in the slot; otherwise salvage it for score. */
  equipLoot(item) {
    if (!item) return;
    this.lootFound += 1;
    const current = this.gear[item.slot];
    if (!current || item.power > current.power) {
      const prevMax = this.maxHealth;
      this.gear[item.slot] = item;
      this.applyMods();
      if (this.maxHealth > prevMax) this.health += this.maxHealth - prevMax;
      this.health = Math.min(this.health, this.maxHealth);
      this.ammo = Math.min(this.ammo, this.maxAmmo);
      this.fx('loot', { item, equipped: true, replaced: current?.name || null });
    } else {
      const salvage = Math.round(item.power * 40) * 5;
      this.score += salvage;
      this.fx('loot', { item, equipped: false, salvage });
    }
    this.buzz(item.rarity === 'eclipsed' || item.rarity === 'mythic' ? 60 : 20);
  }

  /* ---------------- effects ---------------- */

  spawnTracer(start, end, wp = this.wp || {}, thin = false) {
    const delta = end.clone().sub(start);
    const length = delta.length();
    if (length < 0.05) return;
    if (thin && this.mobile) return;

    const material = new THREE.MeshBasicMaterial({
      color: wp.tracerHex || this.operator?.tracerHex || 0xffe4b8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, material);
    mesh.position.copy(start).addScaledVector(delta, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, delta.normalize());
    mesh.scale.y = length;
    const width = thin ? 0.7 : wp.tracerWidth || 1;
    mesh.scale.x = width;
    mesh.scale.z = width;

    this.scene.add(mesh);
    const life = thin ? 0.06 : wp.tracerLife || 0.085;
    this.tracers.push({ mesh, material, life, max: life });
  }

  /** A spark where a shot lands: bright on enemies, a dull puff on the ground and cover. */
  spawnImpact(point, wp, landed) {
    if (this.shocks.length > (this.mobile ? 14 : 28)) return;
    const color = landed ? wp.tracerHex || 0xffe4b8 : 0xc9b48f;
    this.spawnShock(point, landed ? 0.5 : 0.3, color, false, landed ? 0.11 : 0.09);
    if (landed && !wp.beam && !this.mobile) this.spawnBurst(point, color, 5);
  }

  impactMark(point,direction){this.impacts.mark(point,direction)}

  spawnBurst(position,color,count=16){
    this.impacts.burst(position,color,this.mobile?Math.ceil(count*.7):count);
  }

  spawnShock(position, radius, color, flat = true, life = 0.5) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: flat ? 0.9 : 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(flat ? this.ringGeo : this.flashGeo, material);
    mesh.position.copy(position);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(0.1);
    this.scene.add(mesh);
    this.shocks.push({ mesh, material, life, max: life, radius, start: material.opacity });
  }

  updateEffects(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i -= 1) {
      const tracer = this.tracers[i];
      tracer.life -= dt;
      tracer.material.opacity = Math.max(0, tracer.life / tracer.max) * 0.85;
      if (tracer.life <= 0) {
        this.scene.remove(tracer.mesh);
        tracer.material.dispose();
        this.tracers.splice(i, 1);
      }
    }

    this.impacts.update(dt,this.canvas.height);
    for (let i = this.shocks.length - 1; i >= 0; i -= 1) {
      const shock = this.shocks[i];
      shock.life -= dt;
      const t = 1 - Math.max(0, shock.life / shock.max);
      const eased = 1 - (1 - t) * (1 - t);
      shock.mesh.scale.setScalar(0.1 + eased * shock.radius);
      shock.material.opacity = shock.start * (1 - t);
      if (shock.life <= 0) {
        this.scene.remove(shock.mesh);
        shock.material.dispose();
        this.shocks.splice(i, 1);
      }
    }
  }

  clearEffects() {
    this.tracers.forEach((tracer) => {
      this.scene.remove(tracer.mesh);
      tracer.material.dispose();
    });
    this.impacts.clear();
    this.shocks.forEach((shock) => {
      this.scene.remove(shock.mesh);
      shock.material.dispose();
    });
    this.projectiles.forEach((shot) => this.scene.remove(shot.mesh));
    this.pickups.forEach((pickup) => this.scene.remove(pickup.mesh));
    this.tracers = [];
    this.shocks = [];
    this.projectiles = [];
    this.pickups = [];
  }

  /* ---------------- radar (helmet visor) ---------------- */

  /**
   * Every live enemy relative to where you're looking: angle (0 ahead, +π/2 right,
   * ±π behind), distance in metres and kind. Read every frame by the visor.
   */
  radarContacts(out = []) {
    out.length = 0;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    for (let i = 0; i < this.enemies.length; i += 1) {
      const e = this.enemies[i];
      const dx = e.group.position.x - this.pos.x;
      const dz = e.group.position.z - this.pos.z;
      const right = dx * cos - dz * sin;
      const ahead = -dx * sin - dz * cos;
      out.push({ a: Math.atan2(right, ahead), d: Math.hypot(dx, dz), k: e.def.boss ? 'boss' : e.def.miniBoss ? 'mini' : 'enemy', c: e.state === 'charge' || e.slamAt > 0 });
    }
    this.director?.contacts(out, this.pos, this.yaw);
    return out;
  }

  /* ---------------- state ---------------- */

  /* ---------------- gadgets ---------------- */

  throwGrenade() {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    this.gadgets.throwGrenade();
  }

  cycleGrenade() {
    if(this.titan?.piloted)return;
    if (this.dead) return;
    this.gadgets.cycle();
  }

  placeWire() {
    if(this.titan?.piloted)return;
    if (!this.active || this.paused || this.dead) return;
    this.gadgets.placeWire();
  }

  /** Blackout wave: fog closes in and the light drops. Off restores the world's own look. */
  setBlackout(on) {
    const fog = this.scene?.fog;
    if (on && !this.blackoutSaved) {
      this.blackoutSaved = {
        near: fog?.near,
        far: fog?.far,
        color: fog?.color?.clone(),
        exposure: this.renderer.toneMappingExposure,
      };
      if (fog && 'near' in fog) {
        fog.near = 4;
        fog.far = 55;
      }
      if (fog?.color) fog.color.multiplyScalar(0.25);
      this.renderer.toneMappingExposure *= 0.6;
    } else if (!on && this.blackoutSaved) {
      const saved = this.blackoutSaved;
      if (fog && 'near' in fog && saved.near !== undefined) {
        fog.near = saved.near;
        fog.far = saved.far;
      }
      if (fog?.color && saved.color) fog.color.copy(saved.color);
      this.renderer.toneMappingExposure = saved.exposure;
      this.blackoutSaved = null;
    }
  }

  snapshot() {
    const ability = this.kit.ability;
    const abilityActive = this.abilityEnd > this.time;
    const abilityLeft = Math.max(0, this.abilityReadyAt - this.time);
    const dashLeft = this.dashCharges > 0 ? 0 : Math.max(0, this.dashReadyAt - this.time);
    const comboMult = comboMultiplier(this.combo);
    const nextTier = COMBO_TIERS.find((tier) => tier.at > this.combo);

    return {
      fieldJob:this.fieldJob||0,
      titanTrial: Boolean(this.titanTrial),
      frameReport: this.frameReport,
      titan: this.titan?.snapshot() || null,
      crouched: Boolean(this.crouchHeld || this.sliding),
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      reloading: this.reloading,
      aiming: Boolean(this.aiming),
      autoFiring: Boolean(this.autoFiring),
      cores: this.cores || 0,
      lights: this.lights || 0,
      downed: Boolean(this.downed),
      shards: (this.shards || []).map((id) => ({ id, name: SHARDS[id].name, color: hexCss(SHARDS[id].hex), text: SHARDS[id].text })),
      stims: Object.entries(this.stims || {})
        .filter(([, end]) => end > this.time)
        .map(([id, end]) => ({ id, name: STIMS[id].name, color: hexCss(STIMS[id].hex), secondsLeft: Math.ceil(end - this.time), pct: clamp01((end - this.time) / STIMS[id].secs) })),
      transmission: this.transmission,
      loreHeard: this.loreHeard || [],
      reloadPct: this.reloading ? clamp01(1 - (this.reloadEnd - this.time) / this.reloadTime) : 1,
      score: this.score,
      kills: this.kills,
      wave: Math.max(1, this.wave),
      enemiesLeft: this.queue.length + this.enemies.length + (this.director?.pending || 0),
      accuracy: this.shots ? Math.round((this.hits / this.shots) * 100) : 0,
      elapsed: Math.round(this.elapsed),
      operator: this.operator,
      combo: this.combo,
      comboMult,
      comboPct: this.combo > 0 ? clamp01((this.comboEnd - this.time) / this.mods.comboWindow) : 0,
      comboNext: nextTier ? nextTier.at : null,
      bestCombo: this.bestCombo,
      crits: this.crits,
      overdrive: this.abilityActive('overdrive'),
      invulnerable: this.time < this.invulnEnd,
      dash: {
        ready: this.dashCharges > 0,
        pct: this.dashCharges >= this.maxDashCharges ? 1 : clamp01(1 - Math.max(0, this.dashReadyAt - this.time) / this.dashCooldown),
        charges: this.dashCharges,
        maxCharges: this.maxDashCharges,
        secondsLeft: Math.ceil(dashLeft),
      },
      ability: this.titan?.piloted ? {
        id:'titan', name:this.titan.spec.system, ready:this.time>=this.titan.readyAt,
        active:this.time<this.titan.powerUntil, secondsLeft:Math.max(0,Math.ceil(this.titan.readyAt-this.time)),
        pct:clamp01(1-(this.titan.readyAt-this.time)/this.titan.spec.cooldown)
      } : {
        id: ability.id,
        name: ability.name,
        ready: abilityLeft <= 0,
        active: abilityActive,
        pct: abilityActive
          ? clamp01((this.abilityEnd - this.time) / (this.abilityDuration || 1))
          : clamp01(1 - abilityLeft / this.abilityCooldown),
        secondsLeft: abilityActive ? 0 : Math.ceil(abilityLeft),
      },
      boss: this.boss ? { ...this.boss } : null,
      gear: gearSummary(this.gear),
      lootFound: this.lootFound,
      quality: this.quality,
      qualitySetting: this.qualitySetting,
      banner: this.banner,
      mode: this.mode,
      weekly: this.weekly?.week || null,
      strike: this.strike?.id || null,
      online: this.net?.summary?.() || null,
      netDowned: Boolean(this.netDowned),
      allies: this.allies?.status() || null,
      training: this.trainingInfo(),
      weaponTier: this.weaponTier,
      weaponTierName: TIER_NAMES[this.weaponTier],
      bossKills: this.bossKills,
      miniKills: this.miniKills,
      objective: this.objective
        ? {
            id: this.objective.id,
            label: this.objective.label,
            done: this.objective.done,
            failed: this.objective.failed,
            pct: this.objective.id === 'swift' ? 0 : clamp01(this.objective.progress / this.objective.goal),
            count: this.objective.id === 'swift' ? null : this.objective.id === 'beacon' ? `${Math.round(clamp01(this.objective.progress / this.objective.goal) * 100)}%` : `${Math.min(this.objective.progress, this.objective.goal)}/${this.objective.goal}`,
            secondsLeft: this.objective.id === 'swift' ? Math.max(0, Math.ceil(this.objective.goal - this.objective.progress)) : null,
          }
        : null,
      objectivesDone: this.objectivesDone,
      level: this.progress?.level || 1,
      // Campaign: levelNum is the stage of the run (level is the operator's XP level above).
      levelNum: this.level || 1,
      levelWave: this.levelWave || 0,
      levelWaves: this.levelWaves || WAVES_PER_LEVEL,
      worldName: (this.world || WORLDS[0]).name,
      worldId: (this.world || WORLDS[0]).id,
      levelsCleared: this.levelsCleared || 0,
      highestCleared: this.highestCleared,
      firstWave: this.mode === 'match' ? firstWaveOf(this.entryLevel || 1) : 1,
      missionLevel: this.mode === 'mission' ? this.missionLevel : null,
      missionDone: Boolean(this.missionDone),
      missionWaves: MISSION_WAVES,
      slot: this.slot,
      weaponName: this.slot === 'sidearm' ? SIDEARM.name : this.primaryId !== 'standard' ? this.slotStats.primary.name : null,
      primaryId: this.primaryId,
      primaryName: this.slotStats?.primary?.name,
      primaryShort: this.slotStats?.primary?.short === 'Standard' ? 'Main' : this.slotStats?.primary?.short,
      weaponRole: this.wp?.role || '',
      weaponAccent: `#${(this.wp?.accentHex ?? this.operator?.accentHex ?? 0xffb254).toString(16).padStart(6, '0')}`,
      charge: this.charge || 0,
      holsterPct: this.holsterReloadAt ? clamp01((this.time - this.holsterReloadStart) / Math.max(0.01, this.holsterReloadAt - this.holsterReloadStart)) : undefined,
      wrapId: this.wrapId || 'factory',
      deployId: this.deployId || 0,
      otherAmmo: this.slot === 'sidearm' ? this.ammoStash?.primary ?? null : this.ammoStash?.sidearm ?? null,
      operatorId: this.operator?.id,
      gadgets: this.gadgets?.snapshot(),
      wavePlan: this.plan && this.mode !== 'training' ? { id: this.plan.id, name: this.plan.name, brief: this.plan.brief } : null,
      mood: this.mood?.label || null,
      gearItems: Object.values(this.gear).filter(Boolean),
      upgrades: Object.entries(this.taken).map(([id, level]) => ({
        id,
        level,
        name: UPGRADE_BY_ID[id]?.name || id,
        tag: UPGRADE_BY_ID[id]?.tag || '',
      })),
    };
  }

  emitState() {
    this.onState(this.snapshot());
  }

  dispose() {
    this.running = false;
    this.allies?.dispose();
    this.allies = null;
    this.storyStage?.dispose();
    this.horizon?.dispose();
    this.relay?.dispose();
    this.partyField?.dispose();
    this.raceView?.dispose();
    this.hubView?.dispose();
    this.spaceView?.dispose();
    cancelAnimationFrame(this.raf);
    this.sfx?.beam?.(false);
    this.clearTitan();
    this.cascades?.dispose();
    this.director?.dispose();

    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('fullscreenchange', this.onResize);
    window.screen?.orientation?.removeEventListener?.('change', this.onResize);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    this.cells?.forEach((c) => {
      this.scene?.remove(c.mesh);
      disposeObject(c.mesh);
    });
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('click', this.onCanvasClick);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);

    this.listeners.clear();
    this.sfx.dispose();
    this.gadgets?.dispose();
    [...this.enemies].forEach((enemy) => this.removeEnemy(enemy));
    this.clearCorpses();
    this.clearEffects();
    this.releaseSurface?.();this.impacts.dispose();this.physics?.dispose();this.arena.dispose?.();
    this.factory.dispose();
    Object.values(this.shotMats).forEach((m) => m.dispose());
    Object.values(this.shotGlow).forEach((m) => m.dispose());
    this.keepAwake(false);
    Object.values(this.pickupMats).forEach((m) => m.dispose());
    this.pickupHaloMat.dispose();
    [this.bulletGeo, this.tracerGeo, this.ringGeo, this.flashGeo, this.pickupGeo].forEach((g) => g.dispose());
    disposeObject(this.scene);
    if (this.envMap) this.envMap.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
  }
}
