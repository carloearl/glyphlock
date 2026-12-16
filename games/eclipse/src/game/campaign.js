/*
 * Levels, worlds and campaign missions.
 *
 *  Run (Deploy):  endless levels. A level is 6 waves: five fights, with an underboss
 *                 closing waves 3 and 5, then the world's Warden on wave 6.
 *                 Beat it and the run travels to the next world, where enemies are harder.
 *                 Every world you reach becomes a place a new run can start from.
 *  Mission:       unlocked for each level you have beaten. 5 waves, then that world's
 *                 level boss. Beat it to complete the mission.
 *
 * Change WAVES_PER_LEVEL or MISSION_WAVES here and everything else follows.
 */
export const WAVES_PER_LEVEL = 6;
export const MISSION_WAVES = 5;

/** The waves that end with an underboss. */
export const UNDERBOSS_WAVES = [3, 5];

/** The first wave number of a level in a run. */
export function firstWaveOf(level = 1) {
  return (Math.max(1, Math.floor(level)) - 1) * WAVES_PER_LEVEL + 1;
}

/**
 * Each world restyles the valley: sky, sun, fog, ground, foliage, boss names, and its own
 * landscape and weather (see scenery.js).
 * sunDir points from the ground toward the sun. The player starts facing -Z, so a sun with
 * +Z keeps the first enemies lit from the front instead of standing as dark silhouettes.
 */
export const WORLDS = [
  {
    id: 'valley',
    name: 'Eclipse Valley',
    tagline: 'Dusk under the dark sun',
    sunDir: [0.5, 0.42, 0.76],
    sky: { zenith: 0x13204a, mid: 0x4a3a6e, horizon: 0xe08a58, glow: 0xffc27a },
    fog: 0xa77a6a,
    fogNear: 55,
    background: 0x2a2340,
    hemi: { sky: 0xbfcaff, ground: 0x6a5434, intensity: 0.85 },
    sun: { color: 0xffd2a0, intensity: 3.1 },
    fill: { color: 0x9aa0ff, intensity: 0.45 },
    env: 0.85,
    exposure: 1.06,
    ground: { grassA: 0x455748, grassB: 0x737b60, dry: 0x9a8769, dirt: 0x74573a, rock: 0x777480, snow: 0xdcd8ea },
    foliage: 0xffffff,
    motes: 0xffd9a0,
    corona: 0xffffff,
    boss: 'Eclipse Warden',
    underboss: 'Ravager',
    hazard: { id: 'sunfall', name: 'Sunfall', color: 0xffb254, note: 'Shards of the dark sun fall. Step off the glowing rings, or lure enemies onto them.' },
    weather: 'none',
    hide: [],
    scenery: 'Corona Array, service apron and wooded ridges',
  },
  {
    id: 'ashfall',
    name: 'Ashfall Basin',
    tagline: 'Burned forest, ember sky',
    sunDir: [-0.35, 0.36, 0.86],
    sky: { zenith: 0x1a0c0e, mid: 0x4a1d18, horizon: 0xff6a2a, glow: 0xffa040 },
    fog: 0x6e3a2a,
    fogNear: 40,
    background: 0x1a0d0c,
    hemi: { sky: 0xffb08a, ground: 0x3a1c12, intensity: 0.8 },
    sun: { color: 0xff9a5a, intensity: 3.2 },
    fill: { color: 0xff6a40, intensity: 0.35 },
    env: 0.8,
    exposure: 1.08,
    ground: { grassA: 0x3a2b22, grassB: 0x4f3424, dry: 0x6a4630, dirt: 0x2a1c16, rock: 0x4c4446, snow: 0xff8a3a },
    foliage: 0x5a4a44,
    motes: 0xff8a3a,
    corona: 0xffb070,
    boss: 'Cinder Warden',
    underboss: 'Ash Ravager',
    hazard: { id: 'emberfall', name: 'Emberfall', color: 0xff5a1f, note: 'Burning ash drops from the ember sky. Leave the rings before they land.' },
    weather: 'ember',
    hide: ['grass', 'bush'],
    scenery: 'Lava fissures, charred spires, rising embers',
  },
  {
    id: 'frost',
    name: 'Frostline Ridge',
    tagline: 'Blue ice, white wind',
    sunDir: [0.72, 0.48, 0.5],
    sky: { zenith: 0x0e2a52, mid: 0x4f7ab0, horizon: 0xcfe4ff, glow: 0xe8f4ff },
    fog: 0xa9c2dc,
    fogNear: 45,
    background: 0x1c2a40,
    hemi: { sky: 0xd8ecff, ground: 0x5a6a80, intensity: 0.95 },
    sun: { color: 0xeaf4ff, intensity: 2.9 },
    fill: { color: 0x7ab0ff, intensity: 0.5 },
    env: 0.9,
    exposure: 1.0,
    ground: { grassA: 0xb8c8d8, grassB: 0xdce6f0, dry: 0x9aaabb, dirt: 0x6a7a8c, rock: 0x6e7888, snow: 0xf4f8ff },
    foliage: 0x9ab0c8,
    motes: 0xffffff,
    corona: 0xd8ecff,
    boss: 'Glacier Warden',
    underboss: 'Rime Ravager',
    hazard: { id: 'icefall', name: 'Icefall', color: 0x9fd8ff, note: 'Ice spears drop from the ridge. Anything inside the ring is hit and slowed.' },
    weather: 'snow',
    hide: ['grass'],
    scenery: 'Ice crystal fields and falling snow',
  },
  {
    id: 'mire',
    name: 'Violet Mire',
    tagline: 'Glowing swamp under twin moons',
    sunDir: [0.2, 0.4, 0.9],
    sky: { zenith: 0x10082a, mid: 0x3a1a5e, horizon: 0x47c8b0, glow: 0x9affe0 },
    fog: 0x3e5a64,
    fogNear: 35,
    background: 0x120a26,
    hemi: { sky: 0xb89aff, ground: 0x1a3a34, intensity: 0.85 },
    sun: { color: 0xb8fff0, intensity: 2.7 },
    fill: { color: 0xc07aff, intensity: 0.55 },
    env: 0.85,
    exposure: 1.05,
    ground: { grassA: 0x2a4a3e, grassB: 0x3a6a52, dry: 0x4a3a5e, dirt: 0x24202e, rock: 0x4a4458, snow: 0x9affe0 },
    foliage: 0x8a7ab8,
    motes: 0x9affe0,
    corona: 0xb8fff0,
    boss: 'Mire Warden',
    underboss: 'Bog Ravager',
    hazard: { id: 'sporeburst', name: 'Spore Burst', color: 0x7dffb0, note: 'Spore pods burst out of the swamp. Keep clear of the green rings.' },
    weather: 'fireflies',
    hide: [],
    scenery: 'Glowing pools, giant mushrooms, fireflies',
  },
  {
    id: 'dunes',
    name: 'Gilded Dunes',
    tagline: 'Gold sand at high noon',
    sunDir: [-0.5, 0.62, 0.6],
    sky: { zenith: 0x2a5aa0, mid: 0x7aa8d8, horizon: 0xf0d8a8, glow: 0xfff0c0 },
    fog: 0xe0c89a,
    fogNear: 60,
    background: 0x6a90c0,
    hemi: { sky: 0xd8e8ff, ground: 0x9a7a48, intensity: 0.9 },
    sun: { color: 0xfff0d0, intensity: 3.3 },
    fill: { color: 0xffd8a0, intensity: 0.4 },
    env: 0.9,
    exposure: 0.98,
    ground: { grassA: 0xc8a868, grassB: 0xdcbc7a, dry: 0xe8cc8a, dirt: 0xa8844e, rock: 0x9a7a5a, snow: 0xfff0d0 },
    foliage: 0xc8b088,
    motes: 0xfff0c0,
    corona: 0xfff6d8,
    boss: 'Sun Warden',
    underboss: 'Dune Ravager',
    hazard: { id: 'glassfall', name: 'Glassfall', color: 0xffe08a, note: 'The noon sun melts sand into falling glass. Move off the gold rings.' },
    weather: 'dust',
    hide: ['grass', 'bush'],
    scenery: 'Sandstone ruins, gold obelisks, blowing sand',
  },
];

export function worldFor(level = 1) {
  return WORLDS[(Math.max(1, level) - 1) % WORLDS.length];
}

/** How much harder each level is than level 1. */
export function levelDifficulty(level = 1) {
  const l = Math.max(0, level - 1);
  return {
    hp: 1 + 0.45 * l,
    dmg: 1 + 0.2 * l,
    speed: Math.min(1.35, 1 + 0.06 * l),
    fire: Math.max(0.6, 1 - 0.08 * l),
  };
}

/** Where a wave number sits. Runs count waves straight through; missions stay on one level. */
export function stageOf(wave, mode = 'match', missionLevel = 1) {
  if (mode === 'mission') {
    return { level: missionLevel, levelWave: wave, waves: MISSION_WAVES + 1, boss: wave >= MISSION_WAVES + 1 };
  }
  const level = Math.floor((Math.max(1, wave) - 1) / WAVES_PER_LEVEL) + 1;
  const levelWave = ((Math.max(1, wave) - 1) % WAVES_PER_LEVEL) + 1;
  return { level, levelWave, waves: WAVES_PER_LEVEL, boss: levelWave === WAVES_PER_LEVEL };
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function roman(n) {
  return ROMAN[n] || String(n);
}
