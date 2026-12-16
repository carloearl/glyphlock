// Geometry, combat range and body color are driven by the same family definition.
const families = {
  valley: ['Watch', 0xffb254, 'trooper', 1],
  ashfall: ['Clinker', 0xff602c, 'brute', 0.82],
  frost: ['Rimeglass', 0x73dfff, 'lancer', 1.22],
  mire: ['Sporekin', 0x76ffae, 'swarmer', 0.9],
  dunes: ['Giltborn', 0xffdc73, 'sentinel', 1.13],
};
const heights = { trooper: 1.8, brute: 3.2, lancer: 1.9, swarmer: 1.72, sentinel: 2, drone: 1.1 };
// Specialists keep their own body in every world, so a wave mixes shapes; when the world's
// own body is the same model, they borrow the armored soldier instead.
const ownBody = { lancer: 'lancer', sentinel: 'sentinel', brute: 'brute', wisp: 'drone' };
export function familyFor(world, type, base) {
  const [family, color, shell, range] = families[world] || families.valley;
  if (world === 'valley') return base;
  let model = base.boss ? 'warden' : ownBody[type] || shell;
  if (!base.boss && ownBody[type] && type !== 'wisp' && model === shell) model = 'trooper';
  return {
    ...base,
    name: family + ' ' + base.name,
    model,
    fitScale: base.boss ? 1 : base.height / heights[model],
    emissive: color,
    shell: color,
    keepDist: base.keepDist * range,
    clips: base.boss || model === 'trooper' ? base.clips : {},
    tint: { ...base.tint, Accent: color },
    hide: model === 'trooper' ? ['Sword'] : [],
    family,
  };
}
