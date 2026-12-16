import { perkLine } from '../loot';
import { loadProgress, saveProgress } from '../progression';

/*
 * The Forge on Meridian Deck: break gear down into parts, spend parts to tune a piece.
 * Each tune adds 10% to every perk on the item, up to five tunes. Rarer gear breaks down
 * into more parts, and tuned gear gives some of its parts back.
 */

export const PARTS_FOR = { standard: 1, refined: 2, rare: 4, mythic: 8, eclipsed: 16 };
export const MAX_TUNE = 5;

export function partsOf(data) {
  return Math.max(0, Math.floor(Number(data?.parts) || 0));
}

export function tuneCost(item) {
  return ((item?.tune || 0) + 1) * 4;
}

export function breakdownValue(item) {
  const base = PARTS_FOR[item?.rarity] || 1;
  let back = 0;
  for (let t = 0; t < (item?.tune || 0); t += 1) back += (t + 1) * 4;
  return base + Math.floor(back / 2);
}

export function tunedItem(item) {
  const tune = (item.tune || 0) + 1;
  const perks = (item.perks || []).map((p) => {
    const base0 = p.base0 ?? p.value;
    const line = perkLine(item.slot, p.stat, base0 * (1 + 0.1 * tune));
    return line ? { ...p, base0, value: line.value, text: line.text, score: line.score } : p;
  });
  return { ...item, tune, perks, power: perks.reduce((sum, p) => sum + (p.score || 0), 0) };
}

/** Pure: returns the new progress, or null with a reason. */
export function applyTune(data, itemId) {
  const armory = Array.isArray(data?.armory) ? data.armory : [];
  const index = armory.findIndex((i) => i.id === itemId);
  if (index < 0) return { data: null, reason: 'That item is gone.' };
  const item = armory[index];
  if ((item.tune || 0) >= MAX_TUNE) return { data: null, reason: 'Fully tuned.' };
  const cost = tuneCost(item);
  if (partsOf(data) < cost) return { data: null, reason: `Needs ${cost} parts.` };
  const next = [...armory];
  next[index] = tunedItem(item);
  return { data: { ...data, armory: next, parts: partsOf(data) - cost }, reason: '' };
}

export function applyBreakdown(data, itemId) {
  const armory = Array.isArray(data?.armory) ? data.armory : [];
  const item = armory.find((i) => i.id === itemId);
  if (!item) return { data: null, reason: 'That item is gone.' };
  const ops = {};
  Object.entries(data.ops || {}).forEach(([id, op]) => {
    const equipped = { ...(op?.equipped || {}) };
    Object.keys(equipped).forEach((slot) => {
      if (equipped[slot] === itemId) equipped[slot] = null;
    });
    ops[id] = { ...op, equipped };
  });
  return {
    data: { ...data, ops, armory: armory.filter((i) => i.id !== itemId), parts: partsOf(data) + breakdownValue(item) },
    reason: '',
  };
}

export function tuneItem(itemId) {
  const { data, reason } = applyTune(loadProgress(), itemId);
  return data ? { data: saveProgress(data), reason } : { data: null, reason };
}

export function breakDownItem(itemId) {
  const { data, reason } = applyBreakdown(loadProgress(), itemId);
  return data ? { data: saveProgress(data), reason } : { data: null, reason };
}
