/*
 * Run relics: what drops beside gear and guns. Original to Project Eclipse; the names come
 * from what an eclipse is made of.
 *
 *  Eclipse Core   An extra life. Fall with one and you rise again where you fell, with a
 *                 blast that throws back everything near you. Hold up to 3.
 *  Last Light     A continue. Every run starts with one. Fall with no Core and you can start
 *                 the wave you fell on again, with everything you had. More drop from Wardens.
 *  Stims          Picked up and used at once, for a few seconds.
 *  Shards         Socketed into the gun you carry. Three sockets; a fourth shard pushes out the
 *                 oldest. Each world's Warden drops that world's shard.
 */

export const MAX_CORES = 3;
export const MAX_LIGHTS = 3;
export const SHARD_SLOTS = 3;

export const CORE = {
  name: 'Eclipse Core',
  hex: 0xffd9a0,
  text: 'Extra life. You rise again where you fall.',
};

export const LAST_LIGHT = {
  name: 'Last Light',
  hex: 0xfff3d6,
  text: 'Continue. Start the wave you fell on again.',
};

export const STIMS = {
  flare: { id: 'flare', name: 'Flare Stim', hex: 0xff9a3c, secs: 12, text: 'Fire rate +35%' },
  totality: { id: 'totality', name: 'Totality Stim', hex: 0x9b7bff, secs: 10, text: 'Damage taken halved' },
  drift: { id: 'drift', name: 'Drift Stim', hex: 0x4fd8ff, secs: 12, text: 'Move +30%, dashes refilled' },
  zenith: { id: 'zenith', name: 'Zenith Stim', hex: 0xfff06a, secs: 12, text: 'Crit chance +25%, damage +15%' },
};
const STIM_IDS = Object.keys(STIMS);

export const SHARDS = {
  umbra: { id: 'umbra', world: 'valley', name: 'Umbra Shard', hex: 0xffb254, text: '+12% damage' },
  corona: { id: 'corona', world: 'ashfall', name: 'Corona Shard', hex: 0xff6a2a, text: '+12% fire rate' },
  penumbra: { id: 'penumbra', world: 'frost', name: 'Penumbra Shard', hex: 0x9fd8ff, text: '+25% magazine, faster reload' },
  syzygy: { id: 'syzygy', world: 'mire', name: 'Syzygy Shard', hex: 0x7dffb0, text: 'Heal 3 on every kill' },
  perihelion: { id: 'perihelion', world: 'dunes', name: 'Perihelion Shard', hex: 0xffe08a, text: '+8% crit chance' },
  bead: { id: 'bead', world: null, name: "Baily's Bead", hex: 0xffffff, text: 'Rounds pierce one more, +6% damage', rare: true },
};
const COMMON_SHARDS = Object.values(SHARDS).filter((s) => !s.rare);

export function worldShard(worldId) {
  return COMMON_SHARDS.find((s) => s.world === worldId) || SHARDS.umbra;
}

/** Mostly this world's shard, sometimes another world's, rarely the bead. */
export function rollShard(worldId) {
  const r = Math.random();
  if (r < 0.06) return SHARDS.bead;
  if (r < 0.7) return worldShard(worldId);
  return COMMON_SHARDS[Math.floor(Math.random() * COMMON_SHARDS.length)];
}

export function rollStim() {
  return STIMS[STIM_IDS[Math.floor(Math.random() * STIM_IDS.length)]];
}

/** What the socketed shards add, as multipliers and bonuses the engine folds into its mods. */
export function shardMods(shards = []) {
  const out = { dmg: 1, fire: 1, mag: 1, reload: 1, crit: 0, pierce: 0, heal: 0 };
  shards.forEach((id) => {
    if (id === 'umbra') out.dmg *= 1.12;
    else if (id === 'corona') out.fire /= 1.12;
    else if (id === 'penumbra') {
      out.mag *= 1.25;
      out.reload *= 0.88;
    } else if (id === 'syzygy') out.heal += 3;
    else if (id === 'perihelion') out.crit += 0.08;
    else if (id === 'bead') {
      out.pierce += 1;
      out.dmg *= 1.06;
    }
  });
  return out;
}

/** What the running stims add right now. */
export function stimMods(stims = {}, time = 0) {
  const on = (id) => (stims[id] || 0) > time;
  return {
    fire: on('flare') ? 1 / 1.35 : 1,
    taken: on('totality') ? 0.5 : 1,
    speed: on('drift') ? 1.3 : 1,
    crit: on('zenith') ? 0.25 : 0,
    dmg: on('zenith') ? 1.15 : 1,
  };
}

/** Per kill, what might drop beside the old pickups. Bosses and underbosses are handled by the caller. */
export function rollRelicDrop({ boss, miniBoss, worldId }) {
  const drops = [];
  if (boss) {
    drops.push({ kind: 'core' });
    drops.push({ kind: 'shard', shard: worldShard(worldId) });
    if (Math.random() < 0.5) drops.push({ kind: 'light' });
    drops.push({ kind: 'stim', stim: rollStim() });
  } else if (miniBoss) {
    if (Math.random() < 0.2) drops.push({ kind: 'core' });
    if (Math.random() < 0.35) drops.push({ kind: 'shard', shard: rollShard(worldId) });
    if (Math.random() < 0.6) drops.push({ kind: 'stim', stim: rollStim() });
  } else {
    const r = Math.random();
    if (r < 0.03) drops.push({ kind: 'stim', stim: rollStim() });
    else if (r < 0.04) drops.push({ kind: 'shard', shard: rollShard(worldId) });
  }
  return drops;
}

export const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
