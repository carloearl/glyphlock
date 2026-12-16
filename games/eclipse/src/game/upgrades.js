/*
 * Augments offered between waves. Each one changes the engine's modifier sheet (mods),
 * and the engine recomputes stats from the operator's base values plus mods.
 */
export const UPGRADES = [
  {
    id: 'hollow',
    name: 'Hollow-Point Rounds',
    desc: '+18% weapon damage.',
    tag: 'Damage',
    max: 5,
    apply: (m) => {
      m.dmgMult *= 1.18;
    },
  },
  {
    id: 'cyclic',
    name: 'Cyclic Accelerator',
    desc: 'Fire 12% faster.',
    tag: 'Damage',
    max: 4,
    apply: (m) => {
      m.fireMult *= 0.88;
    },
  },
  {
    id: 'deadeye',
    name: 'Deadeye Optics',
    desc: 'Core hits deal +40% more damage.',
    tag: 'Precision',
    max: 4,
    apply: (m) => {
      m.critBonus += 0.4;
    },
  },
  {
    id: 'pierce',
    name: 'Phase Piercer',
    desc: 'Shots punch through one more target.',
    tag: 'Precision',
    max: 3,
    apply: (m) => {
      m.pierce += 1;
    },
  },
  {
    id: 'volatile',
    name: 'Volatile Cores',
    desc: 'Kills detonate, damaging anything nearby.',
    tag: 'Chaos',
    max: 3,
    apply: (m) => {
      m.volatile += 1;
    },
  },
  {
    id: 'mag',
    name: 'Extended Cells',
    desc: '+35% magazine size.',
    tag: 'Handling',
    max: 3,
    apply: (m) => {
      m.magMult *= 1.35;
    },
  },
  {
    id: 'hands',
    name: 'Quick Hands',
    desc: 'Reload 25% faster.',
    tag: 'Handling',
    max: 3,
    apply: (m) => {
      m.reloadMult *= 0.75;
    },
  },
  {
    id: 'plating',
    name: 'Reinforced Plating',
    desc: '+25 max shield and repair 25 now.',
    tag: 'Survival',
    max: 5,
    heal: 25,
    apply: (m) => {
      m.bonusHealth += 25;
    },
  },
  {
    id: 'siphon',
    name: 'Siphon Link',
    desc: 'Every kill restores 4 shield.',
    tag: 'Survival',
    max: 4,
    apply: (m) => {
      m.siphon += 4;
    },
  },
  {
    id: 'nanoweave',
    name: 'Nanoweave',
    desc: 'Shield regenerates after 3s without taking damage.',
    tag: 'Survival',
    max: 3,
    apply: (m) => {
      m.regen += 2.5;
    },
  },
  {
    id: 'thrusters',
    name: 'Overclocked Thrusters',
    desc: 'Dash recharges 30% faster and you move 8% faster.',
    tag: 'Mobility',
    max: 3,
    apply: (m) => {
      m.dashCdMult *= 0.7;
      m.speedMult *= 1.08;
    },
  },
  {
    id: 'capacitor',
    name: 'Flux Capacitor',
    desc: 'Class ability recharges 22% faster.',
    tag: 'Ability',
    max: 3,
    apply: (m) => {
      m.abilityCdMult *= 0.78;
    },
  },
  {
    id: 'magnet',
    name: 'Gravity Lure',
    desc: 'Pull pickups from farther away and find more of them.',
    tag: 'Utility',
    max: 2,
    apply: (m) => {
      m.magnet *= 1.7;
      m.dropBonus += 0.08;
    },
  },
  {
    id: 'keeper',
    name: 'Chain Keeper',
    desc: 'Your kill combo lasts 1.5s longer.',
    tag: 'Score',
    max: 2,
    apply: (m) => {
      m.comboWindow += 1.5;
    },
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export function createMods() {
  return {
    dmgMult: 1,
    fireMult: 1,
    magMult: 1,
    reloadMult: 1,
    bonusHealth: 0,
    siphon: 0,
    critBonus: 0,
    pierce: 0,
    volatile: 0,
    dashCdMult: 1,
    abilityCdMult: 1,
    magnet: 1,
    comboWindow: 3,
    speedMult: 1,
    regen: 0,
    dropBonus: 0,
  };
}

export function rollUpgrades(taken = {}, count = 3) {
  const pool = UPGRADES.filter((u) => (taken[u.id] || 0) < u.max);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((u) => ({
    id: u.id,
    name: u.name,
    desc: u.desc,
    tag: u.tag,
    level: (taken[u.id] || 0) + 1,
    max: u.max,
  }));
}
