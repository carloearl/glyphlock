import { playerStorage } from '@/lib/eclipseAccount';
import { rollFinalDrops } from './loot';

/*
 * Persistent progression, saved under the signed-in player:
 *  - every operator levels up on its own (XP from each match),
 *  - each level gives a power point to spend on that operator's three powers,
 *  - end-of-match drops go into a shared armory, and each operator equips its own loadout,
 *  - training completion is remembered.
 */

const KEY = 'eclipse.progress.v1';
export const MAX_LEVEL = 30;
export const ARMORY_CAP = 48;

export const VAULT_CAP = 96;

export function transferVault(progress, id, deposit) {
  const armory = progress.armory || [];
  const vault = progress.vault || [];
  const source = deposit ? armory : vault;
  const target = deposit ? vault : armory;
  const item = source.find(entry => entry.id === id);
  if (!item || target.some(entry => entry.id === id)) return { error: 'Gear is no longer available.' };
  if (target.length >= (deposit ? VAULT_CAP : ARMORY_CAP)) {
    return { error: deposit ? 'Vault is full.' : 'Armory is full.' };
  }
  if (deposit && Object.values(progress.ops || {}).some(op => Object.values(op.equipped || {}).includes(id))) {
    return { error: 'Unequip this gear before storing it.' };
  }
  const remaining = source.filter(entry => entry.id !== id);
  return { progress: {
    ...progress,
    armory: deposit ? remaining : [...armory, item],
    vault: deposit ? [...vault, item] : remaining,
  } };
}

export const POWERS = {
  vanguard: {
    ability: { name: 'Overdrive', max: 5, desc: (r) => `Cooldown −${r * 7}%, lasts +${r * 10}%` },
    passive: { name: 'Calibrated Recoil', max: 5, desc: (r) => `Guaranteed core hit every ${Math.max(2, 5 - Math.floor(r / 2))} hits, +${r * 5}% core damage` },
    signature: { name: 'Frag Rounds', max: 3, unlock: 3, cost: 2, desc: (r) => (r ? `Every 8th hit explodes for ${40 + 30 * r} in ${(2.5 + 0.4 * r).toFixed(1)}m` : 'Every 8th hit explodes (unlocks at level 3)') },
  },
  phantom: {
    ability: { name: 'Phase Shift', max: 5, desc: (r) => `Cooldown −${r * 7}%, lasts +${r * 10}%` },
    passive: { name: 'Vector Thrusters', max: 5, desc: (r) => `+${r * 4}% move speed, dash recharges ${r * 5}% faster` },
    signature: { name: 'Twin Thrusters', max: 3, unlock: 3, cost: 2, desc: (r) => (r ? `2 dash charges${r >= 2 ? ', dash 20% faster' : ''}${r >= 3 ? ', crits for 1.2s after a dash' : ''}` : 'Two dash charges (unlocks at level 3)') },
  },
  aegis: {
    ability: { name: 'Bulwark', max: 5, desc: (r) => `Cooldown −${r * 7}%, lasts +${r * 10}%` },
    passive: { name: 'Ablative Bulkhead', max: 5, desc: (r) => `Takes ${15 + r * 3}% less damage, +${r * 6} max shield` },
    signature: { name: 'Reactive Plating', max: 3, unlock: 3, cost: 2, desc: (r) => (r ? `Regenerates ${2 + 2 * r} shield/s out of combat${r >= 3 ? ', starts after 2s' : ''}` : 'Shield regeneration (unlocks at level 3)') },
  },
  solaris: {
    ability: { name: 'Coronal Nova', max: 5, desc: (r) => `Cooldown −${r * 7}%, +${r * 15}% damage, +${(r * 0.6).toFixed(1)}m radius` },
    passive: { name: 'Overcharge', max: 5, desc: (r) => `Core hits deal +${35 + r * 8}% damage` },
    signature: { name: 'Piercing Lance', max: 3, unlock: 3, cost: 2, desc: (r) => (r ? `Shots pierce ${r} extra target${r > 1 ? 's' : ''}` : 'Shots pierce targets (unlocks at level 3)') },
  },
};

const POWER_FALLBACK = POWERS.vanguard;
export function powersFor(opId) {
  return POWERS[opId] || POWER_FALLBACK;
}

export function xpForLevel(level) {
  return Math.round(600 * level ** 1.35);
}

function blankOp() {
  return { level: 1, xp: 0, points: 0, powers: { ability: 0, passive: 0, signature: 0 }, equipped: { weapon: null, core: null, armor: null }, matches: 0, bestWave: 0 };
}

export function loadProgress() {
  try {
    const raw = playerStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { ops: {}, armory: [], trainingDone: false, ...data };
  } catch {
    return { ops: {}, armory: [], trainingDone: false };
  }
}

function save(data) {
  try {
    playerStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: progress lasts for this session only */
  }
  return data;
}

/** Saves a whole progress object (used by the hub's forge and trade settlement). */
export function saveProgress(data) {
  return save(data);
}

/**
 * Campaign record for the signed-in player: the highest level beaten in a run (each one
 * unlocks its mission) and which missions have been completed.
 */
export function campaignOf(data) {
  const c = data?.campaign || {};
  return { levelsCleared: Math.max(0, c.levelsCleared || 0), missions: { ...(c.missions || {}) } };
}

/** Saves a beaten level the moment its boss falls, so quitting afterwards keeps the unlock. */
export function recordLevelClear(level, { mission = false } = {}) {
  const data = loadProgress();
  const c = campaignOf(data);
  const n = Math.max(1, Math.floor(level || 1));
  if (mission) c.missions[n] = true;
  else c.levelsCleared = Math.max(c.levelsCleared, n);
  data.campaign = c;
  return save(data);
}

export function opProgress(data, opId) {
  const op = { ...blankOp(), ...(data.ops?.[opId] || {}) };
  op.powers = { ...blankOp().powers, ...(op.powers || {}) };
  op.equipped = { ...blankOp().equipped, ...(op.equipped || {}) };
  return op;
}

/** Items this operator has equipped, looked up in the armory. */
export function loadoutFor(data, opId) {
  const op = opProgress(data, opId);
  const out = {};
  Object.entries(op.equipped).forEach(([slot, id]) => {
    out[slot] = (id && data.armory.find((item) => item.id === id)) || null;
  });
  return out;
}

export function spendPoint(opId, power) {
  const data = loadProgress();
  const op = opProgress(data, opId);
  const def = powersFor(opId)[power];
  if (!def) return data;
  const cost = def.cost || 1;
  const rank = op.powers[power] || 0;
  if (rank >= def.max || op.points < cost) return data;
  if (def.unlock && op.level < def.unlock) return data;
  op.powers[power] = rank + 1;
  op.points -= cost;
  data.ops = { ...data.ops, [opId]: op };
  return save(data);
}

export function equipItem(opId, item) {
  const data = loadProgress();
  const op = opProgress(data, opId);
  op.equipped[item.slot] = op.equipped[item.slot] === item.id ? null : item.id;
  data.ops = { ...data.ops, [opId]: op };
  return save(data);
}

export function scrapItem(itemId) {
  const data = loadProgress();
  data.armory = data.armory.filter((item) => item.id !== itemId);
  Object.values(data.ops || {}).forEach((op) => {
    Object.keys(op.equipped || {}).forEach((slot) => {
      if (op.equipped[slot] === itemId) op.equipped[slot] = null;
    });
  });
  return save(data);
}

export function matchXp(summary) {
  if (summary.training) return 900;
  return Math.round(
    (summary.kills || 0) * 14 +
      Math.max(0, (summary.wave || 1) - (summary.firstWave || 1)) * 160 +
      (summary.bossKills || 0) * 700 +
      (summary.miniKills || 0) * 180 +
      (summary.score || 0) / 35 +
      (summary.objectivesDone || 0) * 120 +
      (summary.levelsCleared || 0) * 1200 +
      (summary.missionDone ? 900 + (summary.missionLevel || 1) * 300 : 0)
  );
}

/**
 * Records a finished match for one operator: XP, level ups, power points and final drops.
 * Returns what changed so the results screen can show it.
 */
export function awardMatch(opId, summary) {
  const data = loadProgress();
  const op = opProgress(data, opId);
  const before = op.level;
  const gained = matchXp(summary);
  op.xp += gained;
  while (op.level < MAX_LEVEL && op.xp >= xpForLevel(op.level)) {
    op.xp -= xpForLevel(op.level);
    op.level += 1;
    op.points += 1;
  }
  if (op.level >= MAX_LEVEL) op.xp = Math.min(op.xp, xpForLevel(MAX_LEVEL));
  op.matches += 1;
  op.bestWave = Math.max(op.bestWave, summary.wave || 0);

  const drops = rollFinalDrops(summary);
  // Gear found mid-match is kept too if it was equipped when the match ended.
  const kept = (summary.gearItems || []).filter(Boolean);
  const incoming = [...drops, ...kept.filter((item) => !data.armory.some((a) => a.id === item.id))];
  let armory = [...incoming, ...data.armory];
  if (armory.length > ARMORY_CAP) {
    // Keep the strongest items; never drop something an operator has equipped.
    const equippedIds = new Set(Object.values(data.ops || {}).flatMap((o) => Object.values(o.equipped || {})));
    const locked = armory.filter((i) => equippedIds.has(i.id));
    const rest = armory.filter((i) => !equippedIds.has(i.id)).sort((a, b) => b.power - a.power);
    armory = [...locked, ...rest].slice(0, ARMORY_CAP);
  }
  data.armory = armory;
  if (summary.training) data.trainingDone = true;
  // A run's highest beaten level, and a won mission, are kept even if the live save missed them.
  const camp = campaignOf(data);
  if (summary.mode === 'match' && summary.levelsCleared) camp.levelsCleared = Math.max(camp.levelsCleared, summary.highestCleared || summary.levelsCleared);
  if (summary.mode === 'mission' && summary.missionDone && summary.missionLevel) camp.missions[summary.missionLevel] = true;
  data.campaign = camp;
  data.ops = { ...data.ops, [opId]: op };
  save(data);
  return {
    xpGained: gained,
    level: op.level,
    levelsGained: op.level - before,
    xp: op.xp,
    xpNext: xpForLevel(op.level),
    points: op.points,
    drops,
    kept: kept.length,
  };
}

/** Per-level stat growth: small, steady, and visible on the select screen. */
export function levelBonus(level = 1) {
  const l = Math.max(0, Math.min(MAX_LEVEL, level) - 1);
  return { dmg: l * 0.02, health: l * 0.015 };
}
