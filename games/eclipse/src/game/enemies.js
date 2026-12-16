import { WAVES_PER_LEVEL } from './campaign';

// Kept for older callers: the level boss now closes every level instead of every 5th wave.
export const BOSS_EVERY = WAVES_PER_LEVEL;

/*
 * Enemy roster. Sizes are in metres now that enemies are real models.
 *  scale   rough body radius, used for spacing and knockback
 *  height  model height (feet to top)
 *  hover   flyers float this far above the ground (range); walkers stand on it
 *  centerY where shots come from and aim assist pulls to
 *  critY / critR  the weak point (head or core); shots passing within critR of it are core hits
 *  hitR    body hit radius
 *  model   key in assets.js; falls back to the old procedural ship if the model is missing
 *  hide / tint / clips  let one character model play several roles (see characters.js)
 */
export const ENEMY_DEFS = {
  // Raider: an armored soldier on foot with a plasma rifle. Holds mid range and shoots.
  drone: {
    name: 'Raider',
    model: 'trooper',
    hp: 110,
    speed: 2.6,
    speedRamp: 0.1,
    maxSpeed: 4.2,
    score: 120,
    scale: 0.55,
    height: 1.8,
    walker: true,
    centerY: 1.15,
    critY: 1.6,
    critR: 0.24,
    hitR: 0.46,
    keepDist: 11,
    fire: { kind: 'orb', every: [1.8, 3.2], range: 34, dmg: 7 },
    bite: 9,
    emissive: 0xff4d3d,
    shell: 0xffb254,
    drop: 0.18,
    hide: ['Sword'],
    tint: { Main: 0x2a2e36, Black: 0x0d0f14, Accent: 0xff6a2a, Accent_Dark: 0x3a1a0c },
    glowParts: ['Accent'],
    armor: 'vanguard',
    clips: { idle: 'Idle_Gun_Pointing', shoot: 'Gun_Shoot', attack: 'Punch_Right', hit: 'HitRecieve', roar: 'Wave' },
  },
  // Stalker: a fast blade runner. Sprints in on a zigzag and slashes up close.
  swarmer: {
    name: 'Stalker',
    model: 'trooper',
    hp: 55,
    speed: 5.0,
    speedRamp: 0.1,
    maxSpeed: 6.6,
    score: 90,
    scale: 0.5,
    height: 1.72,
    walker: true,
    centerY: 1.05,
    critY: 1.53,
    critR: 0.23,
    hitR: 0.42,
    keepDist: 0,
    fire: null,
    bite: 8,
    emissive: 0x3ad6ff,
    shell: 0xb0f0ff,
    drop: 0.08,
    zigzag: true,
    hide: ['Cube.007'],
    tint: { Main: 0x1c2230, Black: 0x0a0c12, Accent: 0x3ad6ff, Blade: 0x3ad6ff, Blade_Edge: 0xc8f6ff },
    glowParts: ['Accent', 'Blade', 'Blade_Edge'],
    armor: 'phantom',
    clips: { idle: 'Idle_Sword', walk: 'Run', attack: 'Sword_Slash', shoot: 'Sword_Slash', hit: 'HitRecieve_2', roar: 'Kick_Right' },
  },
  lancer: {
    name: 'Lancer',
    // Its own two-legged gun walker, so it reads apart from the soldiers at a glance.
    model: 'lancer',
    hp: 150,
    speed: 2.8,
    speedRamp: 0.08,
    maxSpeed: 4.2,
    score: 220,
    scale: 0.6,
    height: 1.85,
    fitScale: 0.97,
    walker: true,
    centerY: 1.18,
    critY: 1.64,
    critR: 0.26,
    hitR: 0.5,
    keepDist: 16,
    fire: { kind: 'lance', every: [3.8, 5.4], range: 44, dmg: 18 },
    bite: 6,
    emissive: 0x9d7bff,
    shell: 0xd8c8ff,
    drop: 0.24,
    hide: [],
    tint: { Main: 0x262433, Main2: 0x1a1824, Dark: 0x0c0b12, Edge: 0x9d7bff, Eye: 0xd8c8ff },
    glowParts: ['Edge', 'Eye'],
    armor: 'marksman',
    clips: {},
  },
  // Wisp: a flying scout. Hovers over the field, circles, fires light bolts and swoops low.
  wisp: {
    name: 'Wisp',
    model: 'drone',
    hp: 62,
    speed: 3.4,
    speedRamp: 0.08,
    maxSpeed: 5,
    score: 150,
    scale: 0.5,
    height: 1.1,
    walker: false,
    hover: [2.8, 4.4],
    swoop: true,
    centerY: 0.55,
    critY: 0.62,
    critR: 0.24,
    hitR: 0.62,
    keepDist: 10,
    fire: { kind: 'orb', every: [1.6, 2.8], range: 30, dmg: 6 },
    bite: 6,
    emissive: 0xb36bff,
    shell: 0xe0c8ff,
    drop: 0.12,
    hide: [],
    tint: { Main: 0x1d1a26, Main2: 0x121018, Grey: 0x2b2836, LightGrey: 0x45405a, Edge: 0xb36bff },
    glowParts: ['Edge'],
    clips: {},
  },
  sentinel: {
    name: 'Sentinel',
    model: 'trooper',
    hp: 360,
    speed: 1.5,
    speedRamp: 0.04,
    maxSpeed: 2.2,
    score: 320,
    scale: 0.8,
    height: 2.25,
    fitScale: 1.25,
    walker: true,
    centerY: 1.45,
    critY: 2.0,
    critR: 0.3,
    hitR: 0.75,
    keepDist: 8,
    fire: { kind: 'spread', every: [2.5, 3.4], range: 30, dmg: 8 },
    bite: 14,
    emissive: 0xff3a24,
    shell: 0xffc477,
    drop: 1,
    hide: ['Sword'],
    tint: { Main: 0x30333b, Black: 0x0e0f13, Accent: 0xff3a24, Accent_Dark: 0x3a120c },
    glowParts: ['Accent'],
    armor: 'aegis',
    clips: { idle: 'Idle_Gun_Pointing', shoot: 'Gun_Shoot', attack: 'Punch_Right', hit: 'HitRecieve', roar: 'Wave' },
  },
  brute: {
    name: 'Ravager',
    // The heavy robot body: twice the bulk of a soldier, a different shape from far off.
    model: 'brute',
    miniBoss: true,
    hp: 650,
    hpPerWave: 230,
    speed: 1.9,
    speedRamp: 0.05,
    maxSpeed: 2.6,
    score: 900,
    scale: 1.3,
    height: 3.2,
    fitScale: 1,
    walker: true,
    centerY: 2.05,
    critY: 2.85,
    critR: 0.45,
    hitR: 1.1,
    keepDist: 6,
    fire: { kind: 'brute', every: [2.6, 3.4], range: 36, dmg: 9 },
    bite: 20,
    emissive: 0xff5a2a,
    shell: 0xffa04d,
    drop: 1,
    hide: [],
    tint: { Main: 0x24262c, Main2: 0x18191d, Dark: 0x0b0b0e, Grey: 0x3a3d45, LightGrey: 0x5a5e68, Edge: 0xff5a2a, Orange: 0xff5a2a, Eye: 0xffc49a },
    glowParts: ['Edge', 'Orange', 'Eye'],
    armor: 'ravager',
    clips: { roar: 'Jump' },
  },
  warden: {
    name: 'Eclipse Warden',
    model: 'warden',
    hp: 2600,
    hpPerWave: 300,
    speed: 1.5,
    speedRamp: 0,
    maxSpeed: 1.5,
    score: 2500,
    scale: 2.4,
    height: 7.2,
    walker: true,
    centerY: 4.6,
    critY: 6.3,
    critR: 0.75,
    hitR: 2.2,
    keepDist: 13,
    fire: { kind: 'boss', range: 64 },
    bite: 18,
    emissive: 0xff3b2f,
    shell: 0xffb254,
    drop: 1,
    boss: true,
    tint: { Leela_Texture: 0x8a8a96 },
    armor: 'solaris',
  },
};

export const NEW_THREATS = {
  1: 'Raiders hold range and shoot. Underbosses close waves 3 and 5.',
  2: 'New threat: Stalkers. Blade runners that sprint in close.',
  3: 'New threat: Lancers. When the beam locks, move.',
  4: 'New threat: Sentinels. Armored, aim for the head.',
};

/**
 * The roster for one wave of a level. Every normal wave ends with an underboss; the
 * last wave of a level (or mission) is the level boss with escorts. On later levels
 * every enemy type is in play from the first wave and squads are bigger.
 */
export function buildWaveRoster(levelWave, { level = 1, boss = false } = {}) {
  const roster = [];

  if (boss) {
    roster.push('warden');
    const escorts = 2 + level * 2;
    for (let i = 0; i < escorts; i += 1) roster.push(i % 2 ? 'drone' : 'swarmer');
    return roster;
  }

  // Later levels unlock everything at once: wave 1 of level 2 plays like wave 5 of level 1.
  const wave = levelWave + (level - 1) * 4;
  const count = Math.min(4 + levelWave * 2 + (level - 1) * 2, 26);
  const weights = [
    ['drone', 6],
    ['swarmer', wave >= 2 ? 2 + wave * 0.45 : 0],
    ['lancer', wave >= 3 ? 1.2 + wave * 0.25 : 0],
    ['sentinel', wave >= 4 ? 0.7 + wave * 0.15 : 0],
  ];

  if (level === 1 && wave === 2) roster.push('swarmer', 'swarmer', 'swarmer');
  if (level === 1 && wave === 3) roster.push('lancer', 'lancer');
  if (level === 1 && wave === 4) roster.push('sentinel');

  const sentinelCap = 1 + Math.floor(wave / 4);
  let sentinels = roster.filter((type) => type === 'sentinel').length;
  const total = weights.reduce((sum, [, w]) => sum + w, 0);

  while (roster.length < count) {
    let roll = Math.random() * total;
    let pick = 'drone';
    for (const [type, weight] of weights) {
      if (roll < weight) {
        pick = type;
        break;
      }
      roll -= weight;
    }
    if (pick === 'sentinel') {
      if (sentinels >= sentinelCap) pick = 'drone';
      else sentinels += 1;
    }
    roster.push(pick);
  }

  for (let i = roster.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [roster[i], roster[j]] = [roster[j], roster[i]];
  }
  // The mini boss walks in once most of the wave is down.
  roster.push('brute');
  return roster;
}

export { createCharacterFactory as createEnemyFactory } from './characters';
