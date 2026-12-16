import { upgradeRank } from '../vehicleUpgrades.js';

/*
 * The Corona Reach: rules for the open star system you fly the Halcyon through.
 * Zones, contracts, cargo and rewards live here with no three.js, so they can be
 * tested on their own. spaceScene.js draws it and calls into these rules.
 */

export const ZONES = [
  {
    id: 'deck',
    name: 'Meridian Deck',
    kind: 'station',
    blurb: 'Home station. Dock to sell cargo and take contracts.',
    pos: [0, 0, 0],
    safe: true,
  },
  {
    id: 'belt',
    name: 'Cinder Belt',
    kind: 'asteroids',
    blurb: 'Burnt rock rich in corona ore. Light raider traffic.',
    pos: [5200, 900, -3400],
    threat: 1,
  },
  {
    id: 'vesper',
    name: 'Vesper Rings',
    kind: 'planet',
    blurb: 'The ringed giant. A relay beacon sits in its shadow.',
    pos: [-6400, -1400, -5200],
    threat: 1,
  },
  {
    id: 'wrecks',
    name: 'Lantern Drift',
    kind: 'wrecks',
    blurb: 'Hulls from the first evacuation. Salvage cores still glow.',
    pos: [1800, -2200, -9800],
    threat: 2,
  },
  {
    id: 'gate',
    name: 'Umbra Gate',
    kind: 'gate',
    blurb: 'A dead jump ring the Umbra raiders nest in. Bounties pay well.',
    pos: [-2600, 2600, -14200],
    threat: 3,
  },
];

export const zoneById = (id) => ZONES.find((z) => z.id === id) || ZONES[0];

/** Ship stats; the hull and cargo grow with Reach standing. */
export function shipStats(standing = 0, tuning) {
  const rank = rankFor(standing);
  const armor = upgradeRank(tuning, 'armor');
  const drive = upgradeRank(tuning, 'drive');
  const freight = upgradeRank(tuning, 'freight');
  return {
    rank,
    hull: 100 + rank * 20 + armor * 22,
    shield: 80 + rank * 15 + armor * 15,
    cargo: 12 + rank * 4 + freight * 6,
    gunDmg: 14 + rank * 3,
    speed: 46 + rank * 2 + drive * 3,
    boost: 118 + drive * 9,
    fuelBurn: 0.32 - drive * 0.035,
  };
}

export const RANKS = [0, 40, 110, 220, 400];
export function rankFor(standing = 0) {
  let r = 0;
  RANKS.forEach((need, i) => {
    if (standing >= need) r = i;
  });
  return r;
}

export const CARGO_PRICE = { ore: 1, core: 3 };

const KINDS = [
  { kind: 'mine', zone: 'belt', unit: 'ore', label: (n) => `Mine ${n} corona ore`, base: [6, 10] },
  { kind: 'salvage', zone: 'wrecks', unit: 'core', label: (n) => `Recover ${n} salvage cores`, base: [3, 5] },
  { kind: 'bounty', zone: 'gate', unit: 'kill', label: (n) => `Destroy ${n} Umbra raiders`, base: [4, 7] },
  { kind: 'courier', zone: 'vesper', unit: 'drop', label: () => 'Carry a sealed crate to the Vesper relay', base: [1, 1] },
  { kind: 'patrol', zone: 'belt', unit: 'kill', label: (n) => `Clear ${n} raiders from the Cinder Belt`, base: [3, 5] },
];

/** A tiny seeded random so the board is the same until it is refreshed. */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Three contracts for the board. `rank` makes them bigger and better paid. */
export function contractBoard(seed = 1, rank = 0) {
  const rnd = seeded(seed);
  const pool = [...KINDS];
  const out = [];
  for (let i = 0; i < 3 && pool.length; i += 1) {
    const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const n = k.base[0] + Math.floor(rnd() * (k.base[1] - k.base[0] + 1)) + (k.kind === 'courier' ? 0 : rank);
    const zone = zoneById(k.zone);
    const risk = zone.threat || 1;
    out.push({
      id: `${seed}-${i}-${k.kind}`,
      kind: k.kind,
      zone: k.zone,
      unit: k.unit,
      need: n,
      have: 0,
      title: k.label(n),
      parts: Math.round((k.kind === 'courier' ? 6 : n * (k.unit === 'core' ? 2 : 1)) * (1 + risk * 0.25) + rank * 2),
      standing: 8 + risk * 6,
    });
  }
  return out;
}

export const MAX_ACTIVE = 3;

export function newReach() {
  return { standing: 0, seed: 1 + Math.floor(Math.random() * 1e6), active: [], done: 0, earned: 0, cargo: { ore: 0, core: 0 }, crate: false };
}

/** Reads the saved reach state, filling anything missing. */
export function readReach(progress) {
  const r = progress?.reach;
  const base = newReach();
  if (!r || typeof r !== 'object') return base;
  return {
    ...base,
    ...r,
    cargo: { ...base.cargo, ...(r.cargo || {}) },
    active: Array.isArray(r.active) ? r.active.slice(0, MAX_ACTIVE) : [],
  };
}

export function cargoUsed(reach) {
  return (reach.cargo.ore || 0) + (reach.cargo.core || 0) + (reach.crate ? 1 : 0);
}

export function accept(reach, contract) {
  if (reach.active.length >= MAX_ACTIVE || reach.active.some((c) => c.id === contract.id)) return reach;
  return {
    ...reach,
    active: [...reach.active, { ...contract, have: 0 }],
    crate: reach.crate || contract.kind === 'courier',
  };
}

export function abandon(reach, id) {
  const active = reach.active.filter((c) => c.id !== id);
  return { ...reach, active, crate: active.some((c) => c.kind === 'courier') && reach.crate };
}

/** Counts an event toward any active contract that wants it. Returns the new reach and contracts just met. */
export function credit(reach, { unit, zone, n = 1 }) {
  const met = [];
  const active = reach.active.map((c) => {
    if (c.unit !== unit || c.have >= c.need) return c;
    if ((c.kind === 'patrol' || c.kind === 'courier') && c.zone !== zone) return c;
    const have = Math.min(c.need, c.have + n);
    if (have >= c.need && c.have < c.need) met.push(c);
    return { ...c, have };
  });
  return { reach: { ...reach, active }, met };
}

/** Adds mined or salvaged cargo, up to the hold size. Returns how much fit. */
export function load(reach, unit, n, cap) {
  const room = Math.max(0, cap - cargoUsed(reach));
  const fit = Math.min(room, n);
  if (fit <= 0) return { reach, fit: 0 };
  return { reach: { ...reach, cargo: { ...reach.cargo, [unit]: (reach.cargo[unit] || 0) + fit } }, fit };
}

/**
 * Docking at the Meridian Deck: delivers ore and cores to mining and salvage contracts,
 * pays out every finished contract, sells the rest of the hold, and refreshes the board.
 */
export function dock(progress) {
  let reach = readReach(progress);
  let ore = reach.cargo.ore || 0;
  let core = reach.cargo.core || 0;
  const active = reach.active.map((c) => {
    if (c.have >= c.need) return c;
    if (c.unit === 'ore') {
      const take = Math.min(ore, c.need - c.have);
      ore -= take;
      return { ...c, have: c.have + take };
    }
    if (c.unit === 'core') {
      const take = Math.min(core, c.need - c.have);
      core -= take;
      return { ...c, have: c.have + take };
    }
    return c;
  });
  const finished = active.filter((c) => c.have >= c.need);
  const open = active.filter((c) => c.have < c.need);
  const sold = ore * CARGO_PRICE.ore + core * CARGO_PRICE.core;
  const contractParts = finished.reduce((s, c) => s + c.parts, 0);
  const standingGain = finished.reduce((s, c) => s + c.standing, 0);
  const parts = contractParts + Math.floor(sold);
  reach = {
    ...reach,
    active: open,
    cargo: { ore: 0, core: 0 },
    crate: open.some((c) => c.kind === 'courier'),
    standing: reach.standing + standingGain,
    done: reach.done + finished.length,
    earned: reach.earned + parts,
    seed: finished.length ? reach.seed + 7919 : reach.seed,
  };
  const data = {
    ...progress,
    parts: Math.max(0, Math.floor(Number(progress?.parts) || 0)) + parts,
    reach,
  };
  return { data, parts, sold: Math.floor(sold), finished, rankUp: rankFor(reach.standing) > rankFor(reach.standing - standingGain) };
}

/** Lose the hold when the Halcyon is destroyed; contracts stay open. */
export function wreck(reach) {
  return { ...reach, cargo: { ore: 0, core: 0 } };
}

/** Raiders sent into a zone. More with the zone's threat and your rank. */
export function raiderCount(zone, rank = 0) {
  if (!zone || zone.safe) return 0;
  return Math.min(9, 2 + (zone.threat || 1) * 2 + Math.floor(rank / 2));
}
