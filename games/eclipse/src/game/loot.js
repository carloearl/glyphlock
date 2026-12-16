/*
 * Loot: tiered, randomly rolled gear that drops from enemies and plugs into the
 * player's build. Groundwork for a ranked ladder: rarity tiers, a drop table that
 * gets more generous the deeper you go, three gear slots, and perks that change
 * the same stats augments do.
 */

export const RARITIES = [
  { id: 'standard', name: 'Standard', hex: 0x9aa4b8, css: '#9aa4b8', weight: 60, power: 1, perks: 1 },
  { id: 'refined', name: 'Refined', hex: 0x4ade80, css: '#4ade80', weight: 26, power: 1.5, perks: 1 },
  { id: 'rare', name: 'Rare', hex: 0x4fa3ff, css: '#4fa3ff', weight: 10, power: 2.1, perks: 2 },
  { id: 'mythic', name: 'Mythic', hex: 0xc084fc, css: '#c084fc', weight: 3.4, power: 2.9, perks: 2 },
  { id: 'eclipsed', name: 'Eclipsed', hex: 0xffb254, css: '#ffb254', weight: 0.6, power: 3.8, perks: 3 },
];
export const RARITY_BY_ID = Object.fromEntries(RARITIES.map((r) => [r.id, r]));

export const GEAR_SLOTS = [
  { id: 'weapon', name: 'Weapon mod' },
  { id: 'core', name: 'Reactor core' },
  { id: 'armor', name: 'Plating' },
];

/*
 * Perks per slot. kind: 'add' adds to the stat, 'cut' multiplies a cooldown or
 * interval by (1 - value), 'mult' adds to a multiplier. base is the Standard-tier value.
 */
const PERKS = {
  weapon: [
    { stat: 'dmgMult', kind: 'mult', base: 0.06, label: (v) => `+${pct(v)} damage` },
    { stat: 'fireMult', kind: 'cut', base: 0.05, label: (v) => `+${pct(v)} fire rate` },
    { stat: 'critBonus', kind: 'add', base: 0.12, label: (v) => `+${pct(v)} core-hit damage` },
    { stat: 'magMult', kind: 'mult', base: 0.1, label: (v) => `+${pct(v)} magazine` },
    { stat: 'reloadMult', kind: 'cut', base: 0.08, label: (v) => `${pct(v)} faster reload` },
  ],
  core: [
    { stat: 'abilityCdMult', kind: 'cut', base: 0.06, label: (v) => `${pct(v)} faster ability` },
    { stat: 'dashCdMult', kind: 'cut', base: 0.07, label: (v) => `${pct(v)} faster dash` },
    { stat: 'comboWindow', kind: 'add', base: 0.3, label: (v) => `+${v.toFixed(1)}s chain window` },
    { stat: 'siphon', kind: 'add', base: 1, label: (v) => `+${Math.round(v)} shield per kill`, round: true },
  ],
  armor: [
    { stat: 'bonusHealth', kind: 'add', base: 8, label: (v) => `+${Math.round(v)} max shield`, round: true },
    { stat: 'speedMult', kind: 'mult', base: 0.04, label: (v) => `+${pct(v)} move speed` },
    { stat: 'regen', kind: 'add', base: 0.8, label: (v) => `+${v.toFixed(1)} shield/s out of combat` },
    { stat: 'magnet', kind: 'add', base: 0.3, label: (v) => `+${pct(v)} pickup reach` },
  ],
};

const NAMES = {
  weapon: ['Barrel', 'Coil', 'Optic', 'Choke', 'Breech'],
  core: ['Reactor', 'Capacitor', 'Heart', 'Dynamo'],
  armor: ['Plate', 'Weave', 'Shell', 'Mantle'],
};
const ADJECTIVES = {
  standard: ['Field', 'Issue', 'Salvaged'],
  refined: ['Tuned', 'Honed', 'Balanced'],
  rare: ['Vector', 'Arc', 'Flux'],
  mythic: ['Umbral', 'Penumbra', 'Nightglass'],
  eclipsed: ['Corona', 'Totality', 'Sunless'],
};

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

let itemSeq = 0;

export function rollRarity(wave, luck = 0, floor = 'standard') {
  const floorIndex = RARITIES.findIndex((r) => r.id === floor);
  const pool = RARITIES.slice(Math.max(0, floorIndex));
  // Deeper waves and luck shift weight toward the rarer tiers.
  const lift = 1 + wave * 0.05 + luck * 2;
  const weights = pool.map((r, i) => r.weight * (i === 0 && floorIndex <= 0 ? 1 : lift ** (i + floorIndex)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < pool.length; i += 1) {
    if (roll < weights[i]) return pool[i];
    roll -= weights[i];
  }
  return pool[pool.length - 1];
}

export function rollItem(wave, { luck = 0, floor = 'standard', slot = null } = {}) {
  const rarity = rollRarity(wave, luck, floor);
  const slotId = slot || pick(GEAR_SLOTS).id;
  const pool = [...PERKS[slotId]];
  const perks = [];
  for (let i = 0; i < rarity.perks && pool.length; i += 1) {
    const index = Math.floor(Math.random() * pool.length);
    const perk = pool.splice(index, 1)[0];
    let value = perk.base * rarity.power * (0.85 + Math.random() * 0.3);
    if (perk.round) value = Math.max(1, Math.round(value));
    perks.push({ stat: perk.stat, kind: perk.kind, value, text: perk.label(value), score: value / perk.base });
  }
  itemSeq += 1;
  return {
    id: `g${Date.now().toString(36)}${itemSeq}`,
    slot: slotId,
    slotName: GEAR_SLOTS.find((s) => s.id === slotId).name,
    name: `${pick(ADJECTIVES[rarity.id])} ${pick(NAMES[slotId])}`,
    rarity: rarity.id,
    rarityName: rarity.name,
    color: rarity.css,
    hex: rarity.hex,
    perks,
    power: perks.reduce((sum, p) => sum + p.score, 0),
  };
}

/** Drop table. Returns zero or more items for one kill. */
export function rollDrops(def, wave, dropBonus = 0) {
  if (def.boss) {
    return [
      rollItem(wave, { floor: 'mythic', luck: 0.4 }),
      rollItem(wave, { floor: 'rare', luck: 0.3 }),
      rollItem(wave, { floor: 'refined', luck: 0.2 }),
    ];
  }
  if (def.miniBoss) {
    return [rollItem(wave, { floor: 'rare', luck: 0.15 + dropBonus }), rollItem(wave, { floor: 'refined', luck: dropBonus })];
  }
  const chance = (def.score >= 300 ? 0.45 : def.score >= 200 ? 0.18 : 0.08) + wave * 0.006 + dropBonus * 0.5;
  return Math.random() < chance ? [rollItem(wave, { luck: dropBonus, floor: wave >= 4 ? 'refined' : 'standard' })] : [];
}

/**
 * End-of-match rewards, kept in the armory. Deeper runs and boss kills pay more,
 * with better floors, so every match moves your build forward.
 */
export function rollFinalDrops({ wave = 1, kills = 0, bossKills = 0, miniKills = 0, training = false } = {}) {
  if (training) return [rollItem(2, { floor: 'rare', luck: 0.2 })];
  const count = Math.min(5, 1 + Math.floor(wave / 3) + (bossKills > 0 ? 1 : 0) + (kills >= 60 ? 1 : 0));
  const floor = bossKills > 0 ? 'rare' : miniKills >= 2 ? 'refined' : 'standard';
  const items = [];
  for (let i = 0; i < count; i += 1) {
    items.push(rollItem(wave + 2, { floor: i === 0 && bossKills > 1 ? 'mythic' : floor, luck: 0.1 + miniKills * 0.03 }));
  }
  return items;
}

/** Effective stats = augments, then every equipped item's perks on top. */
export function withGear(baseMods, gear) {
  const mods = { ...baseMods };
  Object.values(gear).forEach((item) => {
    if (!item) return;
    item.perks.forEach((perk) => {
      if (!(perk.stat in mods)) return;
      if (perk.kind === 'cut') mods[perk.stat] *= 1 - perk.value;
      else mods[perk.stat] += perk.value;
    });
  });
  return mods;
}

/** Rebuilds one perk at a new value (the forge uses it when tuning gear). */
export function perkLine(slot, stat, value) {
  const perk = PERKS[slot]?.find((p) => p.stat === stat);
  if (!perk) return null;
  let v = value;
  if (perk.round) v = Math.max(1, Math.round(v));
  return { value: v, text: perk.label(v), score: v / perk.base };
}

export function gearSummary(gear) {
  return GEAR_SLOTS.map((slot) => {
    const item = gear[slot.id];
    return item
      ? { slot: slot.id, slotName: slot.name, name: item.name, rarity: item.rarity, rarityName: item.rarityName, color: item.color, perks: item.perks.map((p) => p.text) }
      : { slot: slot.id, slotName: slot.name, name: null };
  });
}
