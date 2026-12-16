import { playerStorage } from '@/lib/eclipseAccount';
const CUSTOM_CLASSES_KEY = 'eclipse.operators.v1';

export const REFERENCE_PORTRAITS = [
  {
    label: 'Vanguard Helm',
    url: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/e43c6dcd1_generated_image.png',
  },
  {
    label: 'Phantom Hood',
    url: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/50b6df4fb_generated_image.png',
  },
  {
    label: 'Aegis Siege',
    url: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/b5bfaa1cc_generated_image.png',
  },
  {
    label: 'Solaris Crown',
    url: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/b13115d5c_generated_image.png',
  },
];

export const DEFAULT_OPERATORS = [
  {
    id: 'vanguard',
    codename: 'VANGUARD',
    classTitle: 'Orbital Striker',
    callsign: 'KESTREL-01',
    origin: 'Cinder Ring Garrison',
    weaponName: 'Solstice AR-4',
    weaponShape: 'rifle',
    passiveName: 'Calibrated Recoil Core',
    bio: 'Frontline orbital shock trooper engineered for sustained perimeter defense. Balanced shield capacity and steady thermal rifle cadence.',
    image: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/e43c6dcd1_generated_image.png',
    accent: '#ffb254',
    accentHex: 0xffb254,
    tracerHex: 0xffe4b8,
    maxHealth: 100,
    speed: 6.4,
    damage: 45,
    fireInterval: 0.14,
    maxAmmo: 30,
    reloadTime: 1.2,
  },
  {
    id: 'phantom',
    codename: 'PHANTOM',
    classTitle: 'Void Recon',
    callsign: 'NYX-04',
    origin: 'Umbra Relay Outpost',
    weaponName: 'Whisper VX-9',
    weaponShape: 'smg',
    passiveName: 'Vector Micro-Thrusters',
    bio: 'High-velocity reconnaissance operative built for kiting drone swarms. Trades heavy plating for blistering strafe speed and rapid-fire submunitions.',
    image: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/50b6df4fb_generated_image.png',
    accent: '#38bdf8',
    accentHex: 0x38bdf8,
    tracerHex: 0xbaf0ff,
    maxHealth: 85,
    speed: 7.9,
    damage: 32,
    fireInterval: 0.085,
    maxAmmo: 42,
    reloadTime: 0.9,
  },
  {
    id: 'aegis',
    codename: 'AEGIS',
    classTitle: 'Siege Bastion',
    callsign: 'TITAN-09',
    origin: 'Forge-Station Aphelion',
    weaponName: 'Vulcan HMG-12',
    weaponShape: 'heavy',
    passiveName: 'Ablative Bulkhead',
    bio: 'Armored breach anchor clad in reinforced ablative alloy. Absorbs punishing drone salvos while feeding a high-capacity rotary drum.',
    image: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/b5bfaa1cc_generated_image.png',
    accent: '#f87171',
    accentHex: 0xf87171,
    tracerHex: 0xffc2b8,
    maxHealth: 145,
    speed: 5.3,
    damage: 52,
    fireInterval: 0.155,
    maxAmmo: 54,
    reloadTime: 1.6,
  },
  {
    id: 'solaris',
    codename: 'SOLARIS',
    classTitle: 'Corona Specialist',
    callsign: 'HELIOS-07',
    origin: 'Helios Array Observatory',
    weaponName: 'Helios Pulse Lance',
    weaponShape: 'lance',
    passiveName: 'Coronal Overcharge',
    bio: 'Directed-energy marksman channeling focused solar plasma. Fires high-impact lance bolts capable of shattering drone cores in two hits.',
    image: 'https://media.base44.com/images/public/6aeca65b2cdb00db9e79bd99/b13115d5c_generated_image.png',
    accent: '#c084fc',
    accentHex: 0xc084fc,
    tracerHex: 0xe9d5ff,
    maxHealth: 105,
    speed: 6.7,
    damage: 68,
    fireInterval: 0.21,
    maxAmmo: 22,
    reloadTime: 1.1,
  },
];

export function loadOperators() {
  try {
    const raw = playerStorage.getItem(CUSTOM_CLASSES_KEY);
    if (!raw) return DEFAULT_OPERATORS;
    const overrides = JSON.parse(raw);
    return DEFAULT_OPERATORS.map((base) => ({
      ...base,
      ...(overrides[base.id] || {}),
    }));
  } catch {
    return DEFAULT_OPERATORS;
  }
}

export function saveOperatorOverride(id, patch) {
  try {
    const raw = playerStorage.getItem(CUSTOM_CLASSES_KEY);
    const overrides = raw ? JSON.parse(raw) : {};
    overrides[id] = { ...(overrides[id] || {}), ...patch };
    playerStorage.setItem(CUSTOM_CLASSES_KEY, JSON.stringify(overrides));
  } catch {
    /* storage unavailable */
  }
  return loadOperators();
}

export function resetOperatorOverride(id) {
  try {
    const raw = playerStorage.getItem(CUSTOM_CLASSES_KEY);
    const overrides = raw ? JSON.parse(raw) : {};
    delete overrides[id];
    playerStorage.setItem(CUSTOM_CLASSES_KEY, JSON.stringify(overrides));
  } catch {
    /* storage unavailable */
  }
  return loadOperators();
}

export function getOperatorRatings(op) {
  const shield = Math.min(100, Math.round((op.maxHealth / 150) * 100));
  const mobility = Math.min(100, Math.round(((op.speed - 4.2) / 4.2) * 100));
  const firepower = Math.min(100, Math.round((op.damage / 75) * 100));
  const cadence = Math.min(100, Math.round(((0.26 - op.fireInterval) / 0.2) * 100));
  return [
    { label: 'Shield', value: shield, display: `${op.maxHealth} HP` },
    { label: 'Mobility', value: mobility, display: `${op.speed.toFixed(1)} m/s` },
    { label: 'Impact', value: firepower, display: `${op.damage} DMG` },
    { label: 'Cadence', value: cadence, display: `${op.maxAmmo} RND` },
  ];
}