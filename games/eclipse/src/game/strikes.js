import { rollItem } from './loot';

/*
 * Strikes: a mission run on one world with two AI teammates from the story crew, Rill
 * (medic) and Tovan (shield). Foes are tougher and there are more of them, and the
 * Warden at the end drops better gear the first time. Online co-op strikes come later.
 */

export const STRIKES = [
  {
    id: 'relay',
    name: 'Severed Relay',
    level: 1,
    line: 'Take back the relay tower in Eclipse Valley before the Warden burns the signal.',
    parts: 10,
    floor: 'rare',
  },
  {
    id: 'glass',
    name: 'Glass Tide',
    level: 2,
    line: 'Push through the ash storm in Ashfall Basin and break the Warden holding it.',
    parts: 14,
    floor: 'rare',
  },
  {
    id: 'crown',
    name: 'Crownfall',
    level: 3,
    line: 'The hardest strike. Climb Frostline Ridge to the Warden waiting at the top.',
    parts: 18,
    floor: 'mythic',
  },
];

/** Strike difficulty on top of the world's own: three guns on the field, so foes scale up. */
export const STRIKE_DIFF = { hp: 1.25, dmg: 1.1, fire: 1, speed: 1 };
export const STRIKE_SWARM = 0.35;

export function strikeById(id) {
  return STRIKES.find((s) => s.id === id) || null;
}

export function strikeConfig(id) {
  const s = strikeById(id);
  return s ? { ...s, diff: STRIKE_DIFF, swarm: STRIKE_SWARM } : null;
}

/** Records a strike run. A clear pays parts; the first clear of each strike adds a gear drop. */
export function applyStrikeResult(progress, strikeId, { cleared = false, score = 0 } = {}, roll = rollItem) {
  const s = strikeById(strikeId);
  if (!s) return { data: progress, parts: 0, item: null, first: false };
  const data = { ...progress };
  const all = { ...(data.strikes || {}) };
  const rec = { clears: 0, best: 0, ...(all[strikeId] || {}) };
  const first = cleared && !rec.clears;
  let parts = cleared ? s.parts : 0;
  let item = null;
  if (first) {
    item = { ...roll(6 + s.level * 3, { floor: s.floor, luck: 0.15 * s.level }), source: 'strike' };
    const armory = Array.isArray(data.armory) ? data.armory : [];
    if (armory.length >= 48) {
      parts += 6;
      item = { ...item, scrapped: true };
    } else data.armory = [item, ...armory];
  }
  if (cleared) rec.clears += 1;
  rec.best = Math.max(rec.best || 0, Math.floor(score) || 0);
  all[strikeId] = rec;
  data.strikes = all;
  if (parts) data.parts = Math.max(0, Math.floor(Number(data.parts) || 0)) + parts;
  return { data, parts, item, first };
}
