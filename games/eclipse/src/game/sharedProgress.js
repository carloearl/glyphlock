import { primeRank } from './eclipsePrime.mjs';
import { rollItem } from './loot';

/*
 * One operator across both games.
 *  - Shooter to story: the operator's rank and equipped gear make the pilot stronger in
 *    the turn-based story battles (more health, more attack).
 *  - Story to shooter: every story win sends forge parts back to the shared stash, and the
 *    first win against each chapter's Warden sends one piece of gear to the shared armory.
 * Kept small on purpose so neither game can be beaten by grinding the other.
 */

export const LINK_MAX_ATTACK = 6;
export const LINK_MAX_HP = 24;
const ARMORY_CAP = 48; // same as progression.js
const SCRAP_PARTS = { standard: 1, refined: 2, rare: 4, mythic: 8, eclipsed: 16 }; // same as PARTS_FOR in hub/forge.js

function equippedGear(progress, opId) {
  const op = progress?.ops?.[opId];
  const ids = Object.values(op?.equipped || {}).filter(Boolean);
  const armory = Array.isArray(progress?.armory) ? progress.armory : [];
  return ids.map((id) => armory.find((item) => item?.id === id)).filter(Boolean);
}

/** What the shooter operator brings into the story battles. */
export function fieldLink(progress, opId) {
  const level = Math.max(1, Math.floor(progress?.ops?.[opId]?.level || 1));
  const gear = equippedGear(progress, opId);
  const gearPower = gear.reduce((sum, item) => sum + (Number(item.power) || 0) * (1 + 0.1 * (item.tune || 0)), 0);
  const attack = Math.min(LINK_MAX_ATTACK, Math.floor(gearPower / 1.5));
  const hp = Math.min(LINK_MAX_HP, 2 * (level - 1));
  return { level, gearPower: Math.round(gearPower * 10) / 10, gearCount: gear.length, attack, hp, glyphbotPhase: primeRank(progress) };
}

/** Parts sent to the shared stash for a story win. */
export function storyParts({ boss = false, operation = false } = {}) {
  if (operation) return 5;
  return boss ? 6 : 3;
}

/**
 * Credits a story win to the shooter side. `key` names the win (a chapter stage or a
 * dispatch number) so the Warden gear is only ever given once.
 */
export function applyStoryWin(progress, { stage = 0, boss = false, operation = false, roll = rollItem } = {}) {
  const data = { ...progress };
  const link = { bossDrops: [], parts: 0, ...(data.storyLink || {}) };
  let parts = storyParts({ boss, operation });
  let item = null;
  if (boss && !operation && !link.bossDrops.includes(stage)) {
    const chapter = Math.floor(stage / 2) + 1;
    item = roll(4 + chapter * 2, { floor: chapter >= 4 ? 'mythic' : 'rare', luck: 0.1 * chapter });
    item = { ...item, source: 'story' };
    link.bossDrops = [...link.bossDrops, stage];
    const armory = Array.isArray(data.armory) ? data.armory : [];
    if (armory.length >= ARMORY_CAP) {
      // Armory full: the gear is broken down into parts instead of pushing anything out.
      parts += SCRAP_PARTS[item.rarity] || 2;
      item = { ...item, scrapped: true };
    } else {
      data.armory = [item, ...armory];
    }
  }
  data.parts = Math.max(0, Math.floor(Number(data.parts) || 0)) + parts;
  link.parts += parts;
  data.storyLink = link;
  return { data, parts, item };
}
