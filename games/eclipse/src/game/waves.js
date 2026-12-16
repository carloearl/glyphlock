/*
 * The wave jobs. Each one asks something different of you. A level plays five of them,
 * picked per world (see LEVEL_SETS), then the Warden. Missions play the same set.
 *
 *   mix       how often each enemy type turns up (weights)
 *   count     multiplier on the normal wave size
 *   packs     enemies spawn in groups of this size, all at once
 *   hpMult    enemy health multiplier for this wave
 *   cap       most enemies on the field at once
 *   far       enemies spawn at the edge of the arena
 *   blackout  fog closes in and the light drops for the wave
 *   beacon    a beacon to hold; a full charge wipes the field
 *   elite     every enemy is an elite: tougher, faster, hits harder
 *   earlyBoss the underboss walks in with the squad instead of last
 *   gates     rifts open only at this many fixed points around the arena (a pincer)
 *   close     rifts tear open near you instead of out in the field
 *   surge     rifts open in timed surges that come faster as the wave goes on
 *   hazard    the world's own hazard falls from the eclipse during the wave
 *
 * Round 6: every enemy has a threat cost (THREAT). A wave gets a threat budget instead of a
 * head count, and the field holds a threat cap, so a few heavies and a crowd of light
 * enemies cost the same. While a boss or underboss is up, it eats most of the cap and the
 * field goes quiet around it.
 */
import { UNDERBOSS_WAVES } from './campaign';

export const WAVE_PLANS = {
  1: {
    id: 'landing',
    name: 'Landing Party',
    brief: 'Raiders hold range and shoot. Find cover, then push.',
    mix: { drone: 1 },
    count: 0.8,
  },
  2: {
    id: 'blades',
    name: 'Blade Rush',
    brief: 'Stalkers sprint in packs of four. Shotgun or grenade them.',
    mix: { swarmer: 3, drone: 1 },
    packs: 4,
  },
  3: {
    id: 'lances',
    name: 'Lance Line',
    brief: 'Lancers lock beams from the edge. Move when the beam locks, and when the ground glows.',
    mix: { lancer: 2, drone: 2 },
    far: true,
    hazard: true,
  },
  4: {
    id: 'iron',
    name: 'Iron Wall',
    brief: 'Armored Sentinels push in a line. Frag and plasma break it.',
    mix: { sentinel: 1.4, drone: 2 },
    sentinelCap: 3,
    hpMult: 1.1,
  },
  5: {
    id: 'blackout',
    name: 'Blackout',
    brief: 'The light dies. Trust your radar and listen.',
    mix: { drone: 2, swarmer: 2, lancer: 1 , wisp: 1 },
    blackout: true,
  },
  6: {
    id: 'swarm',
    name: 'Swarm',
    brief: 'A horde of weak Stalkers. Tripwires and grenades feast here.',
    mix: { swarmer: 1 },
    count: 2,
    hpMult: 0.5,
    packs: 6,
    cap: 22,
  },
  7: {
    id: 'beacon',
    name: 'Hold the Beacon',
    brief: 'Stand in the beacon to charge it. A full charge wipes the field.',
    mix: { drone: 2, swarmer: 2, lancer: 1 , wisp: 1 },
    count: 1.4,
    beacon: true,
    hazard: true,
  },
  8: {
    id: 'hunters',
    name: 'Hunter Squad',
    brief: 'Few enemies, all elite. Hunters flank, so keep moving.',
    mix: { drone: 1, lancer: 1, sentinel: 0.5, swarmer: 1 , wisp: 0.6 },
    count: 0.6,
    elite: true,
    earlyBoss: true,
  },
  9: {
    id: 'boss',
    name: 'Level Boss',
    brief: 'The Warden. Crack its armor with the pistol, then unload.',
    boss: true,
  },
};

/*
 * The B side. On even levels some waves swap for a different job, so the second time
 * through a wave number it asks something new of you.
 */
export const WAVE_VARIANTS = {
  2: {
    id: 'pincer',
    name: 'Pincer',
    brief: 'Two rifts open on opposite sides. Pick a side, clear it, turn around.',
    mix: { swarmer: 2, drone: 2 },
    gates: 2,
    packs: 3,
  },
  4: {
    id: 'siege',
    name: 'Siege Line',
    brief: 'Sentinels shield Lancers at the edge. Flank the wall or blow through it.',
    mix: { sentinel: 1.2, lancer: 2, drone: 0.6 },
    far: true,
    sentinelCap: 4,
    hpMult: 1.1,
    hazard: true,
  },
  6: {
    id: 'ambush',
    name: 'Ambush',
    brief: 'Rifts tear open close to you. Watch for the dark discs and keep moving.',
    mix: { swarmer: 2, drone: 1, lancer: 0.5 , wisp: 0.8 },
    close: true,
    packs: 3,
    count: 1.3,
  },
  7: {
    id: 'surge',
    name: 'Rift Surge',
    brief: 'Rifts open in surges that come faster and faster. Hold until the last one closes.',
    mix: { swarmer: 2, drone: 2, lancer: 1 , wisp: 1 },
    count: 1.6,
    hpMult: 0.8,
    surge: true,
    cap: 18,
    hazard: true,
  },
};

/** How heavy each enemy is to the wave director. */
export const THREAT = { drone: 1, wisp: 0.9, swarmer: 0.6, lancer: 1.4, sentinel: 2.2, brute: 6, warden: 14 };

export function threatOf(type) {
  return THREAT[type] ?? 1;
}

const landings = [
  {...WAVE_PLANS[1], id:'corona-crossing', name:'Corona Crossing', brief:'Shoot a cyan feed cell on the Corona Array to stun and damage nearby raiders.',hazard:true},
  {...WAVE_PLANS[1], id:'cinder-forks', name:'Cinder Forks', brief:'Two breach points flank the burnt terraces. Read the ember rings.', mix:{sentinel:1,drone:2},gates:2,hazard:true},
  {...WAVE_PLANS[1], id:'ridge-signal', name:'Ridge Signal', brief:'Lancers watch both slopes from the ridge.',mix:{lancer:2,drone:1},far:true},
  {...WAVE_PLANS[1], id:'mire-hatch', name:'Mire Hatch', brief:'A close swarm breaks from the spore beds.',mix:{swarmer:3,drone:1},packs:3,close:true},
  {...WAVE_PLANS[1], id:'kiln-watch', name:'Kiln Watch', brief:'Sentinels guard the sandstone crossings in staggered pairs.',mix:{sentinel:2,lancer:1},packs:2,far:true}
];
const PLAN_BY_ID = Object.fromEntries(
  [...Object.values(WAVE_PLANS), ...Object.values(WAVE_VARIANTS)].map((plan) => [plan.id, plan])
);

/**
 * Round 10: each world plays its own five waves, so the second world never replays the
 * first. Waves 3 and 5 end with an underboss (UNDERBOSS_WAVES in campaign.js). Past the
 * fifth world the sets come round again in a new order.
 */
export const LEVEL_SETS = [
  ['landing', 'blades', 'lances', 'ambush', 'hunters'],
  ['pincer', 'iron', 'beacon', 'blackout', 'siege'],
  ['swarm', 'lances', 'surge', 'ambush', 'hunters'],
  ['blackout', 'pincer', 'siege', 'beacon', 'iron'],
  ['surge', 'blades', 'hunters', 'swarm', 'siege'],
];

/** The plan for a wave of a level. Wave 6 (or any wave past the set) is the Warden. */
export function wavePlan(levelWave = 1, level = 1) {
  if (levelWave > LEVEL_SETS[0].length) return WAVE_PLANS[9];
  const l = Math.max(1, Math.floor(level)) - 1;
  // Each world opens on its own landing (terrain-themed), then plays its set.
  if (levelWave <= 1) return landings[l % landings.length];
  const set = LEVEL_SETS[l % LEVEL_SETS.length];
  const cycle = Math.floor(l / LEVEL_SETS.length);
  const slot = (Math.max(1, levelWave) - 1 + cycle * 2) % set.length;
  return PLAN_BY_ID[set[slot]] || WAVE_PLANS[1];
}

/** True when this wave of a level ends with an underboss. */
export function hasUnderboss(levelWave = 1) {
  return UNDERBOSS_WAVES.includes(levelWave);
}

/** The most threat the field holds at once on a wave. */
export function threatCap(plan, levelWave = 1, level = 1) {
  if (plan?.threatCap) return plan.threatCap;
  return Math.min(7 + levelWave * 1.6 + (level - 1) * 1.8, 20);
}

const ALL_TYPES = ['drone', 'swarmer', 'lancer', 'sentinel', 'wisp'];

/**
 * The roster for one wave. Bosses close the level; every other wave follows its plan.
 * On later levels every type shows up a little in every wave, and squads are bigger.
 */
export function buildPlannedRoster(levelWave, { level = 1, boss = false } = {}) {
  const plan = boss ? WAVE_PLANS[9] : wavePlan(levelWave, level);
  const underboss = !boss && hasUnderboss(levelWave);
  const roster = [];
  if (boss || plan.boss) {
    roster.push('warden');
    const escorts = 2 + level * 2;
    for (let i = 0; i < escorts; i += 1) roster.push(i % 2 ? 'drone' : 'swarmer');
    return roster;
  }

  // A threat budget instead of a head count: light enemies come in crowds, heavies in few.
  const budget = Math.min((3.5 + levelWave * 1.7 + (level - 1) * 2.6) * (plan.count || 1), 40);
  const maxUnits = 32;
  const mix = { ...plan.mix };
  if (level > 1) ALL_TYPES.forEach((t) => { mix[t] = (mix[t] || 0) + 0.35; });
  const entries = Object.entries(mix);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  const sentinelCap = plan.sentinelCap ?? 1 + Math.floor((levelWave + level) / 4);
  let sentinels = 0;

  let spent = 0;
  while (spent < budget && roster.length < maxUnits) {
    let roll = Math.random() * total;
    let pick = entries[0][0];
    for (const [type, weight] of entries) {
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
    spent += threatOf(pick);
  }

  for (let i = roster.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [roster[i], roster[j]] = [roster[j], roster[i]];
  }
  // Waves 3 and 5 only: the underboss walks in last, or with the squad on a hunter wave.
  if (underboss) {
    if (plan.earlyBoss) roster.splice(Math.min(2, roster.length), 0, 'brute');
    else roster.push('brute');
  }
  return roster;
}
