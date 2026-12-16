/*
 * The arsenal. Every operator starts with their standard gun (built from the operator's
 * own numbers), carries the Ember sidearm, and can pick up or deploy with one of the
 * field weapons below. Each one has a job, so swapping guns changes how you fight.
 *
 *   pellets   shots per trigger pull (spread in radians around the crosshair)
 *   falloff   [full damage until, zero extra loss after, damage left at range]
 *   charge    seconds of holding fire before a burst of `burst` bolts
 *   beam      continuous fire: short interval, drawn as a beam
 *   splash    { radius, dmg } explosion where the shot lands
 *   armorMult how hard the gun hits boss armor (1 = full damage to armor)
 */
export const SIDEARM = {
  id: 'sidearm',
  name: 'Ember P-9 Sidearm',
  short: 'Pistol',
  role: 'Quick draw, cracks armor, big headshots',
  sound: 'sidearm',
  damage: 38,
  fireInterval: 0.18,
  maxAmmo: 12,
  reloadTime: 0.8,
  critBonus: 0.6,
  armorMult: 3,
  kick: 0.022,
};

export const SWAP_TIME = 0.32;
// Drawing the pistol when the main gun is empty or reloading is nearly instant,
// and the main gun finishes reloading in the holster.
export const QUICK_DRAW = 0.1;

// Boss and underboss armor: a share of their health sits in plates that must be broken first.
export const ARMOR_SHARE = { mini: 0.3, boss: 0.28 };
export const EXPOSED_MULT = 1.25;

export const PRIMARIES = {
  breaker: {
    id: 'breaker',
    name: 'Breaker S-12 Scattergun',
    short: 'Shotgun',
    role: 'Nine pellets up close. Wrecks anything in your face',
    sound: 'shotgun',
    model: 'heavy',
    tint: 0x8a5a36,
    accentHex: 0xff8a3d,
    tracerHex: 0xffc48a,
    damage: 17,
    pellets: 9,
    spread: 0.07,
    falloff: [9, 24, 0.3],
    fireInterval: 0.78,
    maxAmmo: 6,
    reloadTime: 1.5,
    armorMult: 0.8,
    kick: 0.045,
    unlock: 0,
  },
  nova: {
    id: 'nova',
    name: 'Nova Plasma Blaster',
    short: 'Blaster',
    role: 'Explosive plasma bolts that hit crowds',
    sound: 'blaster',
    model: 'rifle',
    tint: 0x2f6b3a,
    accentHex: 0x6dff4a,
    tracerHex: 0xb6ff9a,
    damage: 54,
    splash: { radius: 3.4, dmg: 40 },
    fireInterval: 0.44,
    maxAmmo: 12,
    reloadTime: 1.3,
    armorMult: 0.6,
    kick: 0.026,
    tracerWidth: 3.2,
    tracerLife: 0.16,
    unlock: 1,
  },
  corona: {
    id: 'corona',
    name: 'Corona Fusion Rifle',
    short: 'Fusion',
    role: 'Hold to charge, then a five-bolt burst',
    sound: 'fusion',
    model: 'lance',
    tint: 0x1c5a6e,
    accentHex: 0x38e1ff,
    tracerHex: 0xa8f4ff,
    damage: 46,
    charge: 0.5,
    burst: 5,
    burstGap: 0.05,
    spread: 0.01,
    fireInterval: 0.55,
    maxAmmo: 20,
    reloadTime: 1.6,
    armorMult: 0.9,
    kick: 0.014,
    tracerWidth: 1.8,
    unlock: 2,
  },
  arc: {
    id: 'arc',
    name: 'Arc Beam LZ-3',
    short: 'Laser',
    role: 'A steady beam that pierces and never misses its line',
    sound: 'laser',
    model: 'smg',
    tint: 0x5a2363,
    accentHex: 0xff4fd8,
    tracerHex: 0xffa6f2,
    damage: 10,
    beam: true,
    pierce: 2,
    fireInterval: 0.05,
    maxAmmo: 100,
    reloadTime: 1.4,
    armorMult: 1.1,
    kick: 0.0015,
    tracerWidth: 2.6,
    tracerLife: 0.06,
    unlock: 3,
  },
};

export const PRIMARY_LIST = Object.values(PRIMARIES);

const STANDARD_KICK = { rifle: 0.013, smg: 0.008, heavy: 0.02, lance: 0.03 };
const STANDARD_ROLE = {
  rifle: 'Steady all-rounder with a fast trigger',
  smg: 'Very fast fire, short bursts on the move',
  heavy: 'Big drum, heavy hits, slow to reload',
  lance: 'Hard-hitting bolts, slower cadence',
};

/** The operator's own gun, as a weapon profile. */
export function standardPrimary(op = {}) {
  const shape = op.weaponShape || 'rifle';
  return {
    id: 'standard',
    name: op.weaponName || 'Standard rifle',
    short: 'Standard',
    role: STANDARD_ROLE[shape] || STANDARD_ROLE.rifle,
    sound: shape,
    model: shape,
    tint: null,
    accentHex: op.accentHex || 0xffb254,
    tracerHex: op.tracerHex || 0xffe4b8,
    damage: op.damage || 45,
    fireInterval: op.fireInterval || 0.14,
    maxAmmo: op.maxAmmo || 30,
    reloadTime: op.reloadTime || 1.2,
    armorMult: 0.6,
    kick: STANDARD_KICK[shape] ?? 0.013,
    unlock: 0,
  };
}

export function primaryFor(id, op) {
  return PRIMARIES[id] || standardPrimary(op);
}

/** Field weapons open up as you clear levels: one at the start, then one per level cleared. */
export function unlockedPrimaries(levelsBest = 0) {
  return PRIMARY_LIST.filter((w) => (w.unlock || 0) <= levelsBest).map((w) => w.id);
}

/** A crate gives a field weapon you aren't holding. */
export function rollCrate(currentId) {
  const pool = PRIMARY_LIST.filter((w) => w.id !== currentId);
  return pool[Math.floor(Math.random() * pool.length)].id;
}

/* ---------------- weapon wraps (cosmetic) ---------------- */

export const WRAPS = [
  { id: 'emberwave', name: 'Copper Current', need: null, color: 0x985332, glow: 0xffb266, metal: .68, rough: .41, pattern: ['#16232b', '#683d36', '#ffb05c'] },
  { id: 'ionweave', name: 'Ion Weave', need: null, color: 0x326e80, glow: 0x73ffe1, metal: .51, rough: .36, pattern: ['#101e2e', '#2a5369', '#73efd8'] },
  { id: 'basalt', name: 'Basalt Split', need: null, color: 0x596673, glow: 0xff8e48, metal: 0.54, rough: 0.53, pattern: ['#181d23', '#384750', '#b24b2a'] },
  { id: 'salt', name: 'Salt Flats', need: { levels: 1 }, color: 0xd8ccb3, glow: 0xfed891, metal: 0.28, rough: 0.56, pattern: ['#69594d', '#ac9b82', '#ded1b2'] },
  { id: 'storm', name: 'Stormglass', need: { levels: 2 }, color: 0x5b95a7, glow: 0x63e9ff, metal: 0.73, rough: 0.32, pattern: ['#111e2a', '#254655', '#67aab2'] },
  { id: 'sunbreak', name: 'Sunbreak Alloy', need: { rank: 5 }, color: 0xcba674, glow: 0xffca73, metal: 0.82, rough: 0.32, pattern: ['#302a32', '#826240', '#c1a579'] },
  { id: 'factory', name: 'Factory', need: null, color: null, glow: null },
  { id: 'ember', name: 'Ember Gold', need: { rank: 3 }, color: 0xc9902a, glow: 0xffb347, metal: 0.85, rough: 0.25 },
  { id: 'glacier', name: 'Glacier', need: { rank: 6 }, color: 0xb8d8ec, glow: 0x7fd8ff, metal: 0.4, rough: 0.2 },
  { id: 'voidsteel', name: 'Void Steel', need: { levels: 1 }, color: 0x16161c, glow: 0x8b5cf6, metal: 0.9, rough: 0.35 },
  { id: 'circuit', name: 'Neon Circuit', need: { levels: 3 }, color: 0x101820, glow: 0x00ffc8, metal: 0.6, rough: 0.3, pulse: true },
  { id: 'prism', name: 'Eclipse Prism', need: { levels: 5 }, color: 0x202020, glow: 0xff3df0, metal: 0.7, rough: 0.15, prism: true },
];

/** rank = the operator's level; levels = campaign levels cleared. */
export function wrapUnlocked(wrap, { rank = 1, levels = 0 } = {}) {
  if (!wrap.need) return true;
  if (wrap.need.rank && rank < wrap.need.rank) return false;
  if (wrap.need.levels && levels < wrap.need.levels) return false;
  return true;
}

export function wrapNeedLabel(wrap) {
  if (!wrap.need) return '';
  if (wrap.need.rank) return `Operator Lv ${wrap.need.rank}`;
  return `Clear ${wrap.need.levels} level${wrap.need.levels > 1 ? 's' : ''}`;
}
