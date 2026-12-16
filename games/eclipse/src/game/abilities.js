/*
 * Class kits: each operator's passive (its "Class Module") now does something real,
 * and each gets an active ability on a cooldown plus a universal dash.
 */
export const KITS = {
  vanguard: {
    passiveId: 'calibrated',
    passiveDesc: 'Every 5th hit in a row is a guaranteed core hit.',
    dashCooldown: 3.2,
    critBonus: 0,
    damageTaken: 1,
    ability: {
      id: 'overdrive',
      name: 'Overdrive',
      desc: '6s of 80% faster fire that uses no ammo.',
      cooldown: 18,
      duration: 6,
    },
  },
  phantom: {
    passiveId: 'thrusters',
    passiveDesc: 'Dash recharges in 1.6s.',
    dashCooldown: 1.6,
    critBonus: 0,
    damageTaken: 1,
    ability: {
      id: 'phase',
      name: 'Phase Shift',
      desc: '3.5s untouchable and faster, and every hit is a core hit.',
      cooldown: 16,
      duration: 3.5,
    },
  },
  aegis: {
    passiveId: 'bulkhead',
    passiveDesc: 'Takes 15% less damage.',
    dashCooldown: 3.6,
    critBonus: 0,
    damageTaken: 0.85,
    ability: {
      id: 'bulwark',
      name: 'Bulwark',
      desc: '5s barrier that blocks 75% of damage and shocks anything close.',
      cooldown: 20,
      duration: 5,
    },
  },
  solaris: {
    passiveId: 'overcharge',
    passiveDesc: 'Core hits deal 35% more damage.',
    dashCooldown: 3,
    critBonus: 0.35,
    damageTaken: 1,
    ability: {
      id: 'nova',
      name: 'Coronal Nova',
      desc: 'Solar blast that hits everything within 9m and throws it back.',
      cooldown: 14,
      duration: 0,
    },
  },
};

const BY_SHAPE = { rifle: 'vanguard', smg: 'phantom', heavy: 'aegis', lance: 'solaris' };

export function getKit(operator) {
  return KITS[operator?.id] || KITS[BY_SHAPE[operator?.weaponShape]] || KITS.vanguard;
}
