import { useState } from 'react';

const items = {
  gear: 'Equipment menu',
  radar: 'Radar',
  shield: 'Shield',
  ammo: 'Magazine',
  reticle: 'Crosshair',
  'reticle-ammo': 'Crosshair ammo',
  score: 'Score',
  kills: 'Kills',
  combo: 'Combo',
  wave: 'Wave',
  world: 'World',
  rank: 'Rank',
  hostiles: 'Hostiles',
  boss: 'Boss health',
  operator: 'Operator',
  relics: 'Relics',
  objective: 'Objective',
  banner: 'Wave banner',
  transmission: 'Radio',
  points: 'Kill score',
  hit: 'Hit marker',
  damage: 'Damage numbers',
  note: 'Notifications',
  loot: 'Loot',
  training: 'Training',
  intro: 'World title',
  visor: 'Visor',
  hurt: 'Damage flash',
  block: 'Block flash',
  arcs: 'Damage direction',
  'power-glow': 'Power glow',
  'low-health': 'Low health',
  rear: 'Rear warning',
  'left-threat': 'Left warning',
  'right-threat': 'Right warning',
  'rear-text': 'Rear alert',
  move: 'Move stick',
  fire: 'Fire',
  ability: 'Ability',
  dash: 'Dash',
  jump: 'Jump',
  crouch: 'Crouch',
  turn: 'Turn',
  aim: 'Aim',
  reload: 'Reload',
  swap: 'Swap weapon',
  grenade: 'Grenade',
  'grenade-type': 'Grenade type',
  wire: 'Tripwire',
  titan: 'Titan controls',
  pause: 'Pause',
  fullscreen: 'Fullscreen',
};
const defaults = { x: 0, y: 0, size: 100, hidden: false };
function numeric(value, fallback, low, high) {
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
}
function item(layout, id) {
  const v = layout?.items?.[id] || {};
  return {
    x: numeric(v.x, 0, -90, 90),
    y: numeric(v.y, 0, -90, 90),
    size: numeric(v.size, 100, 50, 175),
    hidden: v.hidden === true,
  };
}
export function HudStyle({ layout, piloted }) {
  let css = layout?.clean ? '[data-hud]{opacity:0!important}' : '';
  if (piloted)
    for (const id of [
      'swap',
      'jump',
      'dash',
      'crouch',
      'reload',
      'grenade',
      'grenade-type',
      'wire',
      'reticle-ammo',
      'ammo',
      'shield',
    ])
      css += '[data-hud="' + id + '"]{display:none}';
  for (const id of Object.keys(items)) {
    if (!layout?.items?.[id]) continue;
    const v = item(layout, id);
    css +=
      '[data-hud="' +
      id +
      '"]{translate:' +
      v.x +
      'vw ' +
      v.y +
      'dvh;scale:' +
      v.size / 100 +
      ';' +
      (v.hidden ? 'visibility:hidden!important;' : '') +
      '}';
  }
  return <style>{css}</style>;
}
export function HudEditor({ layout, onChange, onDone }) {
  const [id, setId] = useState('radar'),
    v = item(layout, id);
  const change = (patch) => onChange({ ...layout, items: { ...layout?.items, [id]: { ...v, ...patch } } });
  return (
    <div className="absolute inset-0 z-[60] overflow-y-auto touch-pan-y bg-black/35 p-3 text-white">
      <section className="ml-auto w-[min(88vw,310px)] rounded-xl border border-white/20 bg-[#0b1119]/95 p-3 text-sm">
        <header className="mb-3 flex items-center justify-between">
          <h2 className="font-heading text-lg">HUD layout</h2>
          <button className="rounded bg-amber-200 px-4 py-2 font-bold text-black" onClick={onDone}>
            Done
          </button>
        </header>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={layout?.clean === true}
            onChange={(e) => onChange({ ...layout, clean: e.target.checked })}
          />
          Clean screen
        </label>
        <label className="my-2 flex items-center gap-2"><input type="checkbox"
          checked={layout?.focusMobile ?? !Object.keys(layout?.items || {}).length}
          onChange={e=>onChange({...layout,focusMobile:e.target.checked})}/>Clear mobile sightline</label>
        <p className="my-2 text-xs text-white/65">
          Touch controls still work on a clean screen. Three fingers or Escape opens Pause.
        </p>
        <select
          aria-label="HUD element"
          className="my-1 w-full rounded bg-slate-800 p-2"
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          {Object.entries(items).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 py-1">
          <input type="checkbox" checked={v.hidden} onChange={(e) => change({ hidden: e.target.checked })} />
          Hide element
        </label>
        {[
          { key: 'x', label: 'Horizontal', min: -90, max: 90 },
          { key: 'y', label: 'Vertical', min: -90, max: 90 },
          { key: 'size', label: 'Size', min: 50, max: 175 },
        ].map(({ key, label, min, max }) => (
          <label className="my-2 block text-xs" key={key}>
            {label} · {v[key]}%
            <input
              aria-label={label}
              className="block w-full accent-amber-300"
              type="range"
              min={min}
              max={max}
              value={v[key]}
              onChange={(e) => change({ [key]: Number(e.target.value) })}
            />
          </label>
        ))}
        <div className="flex justify-between">
          <button className="py-2 underline" onClick={() => change(defaults)}>
            Reset element
          </button>
          <button className="py-2 underline" onClick={() => onChange({ clean: false, items: {} })}>
            Reset layout
          </button>
        </div>
      </section>
    </div>
  );
}
