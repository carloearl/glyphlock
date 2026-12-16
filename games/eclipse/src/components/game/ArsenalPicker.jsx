import { useMemo } from 'react';
import { Lock } from 'lucide-react';
import { PRIMARY_LIST, WRAPS, standardPrimary, wrapNeedLabel, wrapUnlocked } from '@/game/weapons';
import { getData, setData } from '@/lib/eclipseAccount';
import GunPreview from './GunPreview';

const hex = (n) => `#${(n ?? 0xffffff).toString(16).padStart(6, '0')}`;

/** The saved deploy choice: which main gun and which wrap. Kept with the player's settings. */
export function savedLoadout() {
  const s = getData('settings') || {};
  return { primary: 'standard', wrap: 'factory', ...(s.loadout || {}) };
}

function saveLoadout(next) {
  const s = getData('settings') || {};
  setData('settings', { ...s, loadout: next });
}

/**
 * Pick the main gun to deploy with and a cosmetic wrap. Field weapons open one per
 * level cleared; wraps open with operator level and campaign progress.
 */
export default function ArsenalPicker({ operator, levelsCleared = 0, rank = 1, value, onChange }) {
  const standard = useMemo(() => standardPrimary(operator), [operator]);
  const guns = useMemo(() => [standard, ...PRIMARY_LIST], [standard]);
  const set = (patch) => {
    const next = { ...value, ...patch };
    saveLoadout(next);
    onChange(next);
  };
  const chosen = guns.find((g) => g.id === value.primary) || standard;
  const wrapDef = WRAPS.find((w) => w.id === value.wrap);
  const wrapOn = wrapDef && wrapDef.color !== null ? wrapDef : null;

  return (
    <div className="mt-3.5 rounded-2xl border border-white/[0.08] bg-[#070b14]/90 p-3.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">Main gun</p>
      <GunPreview gun={chosen} shape={operator?.weaponShape || 'rifle'} accentHex={operator?.accentHex || 0xffb254} wrap={wrapOn} />
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {guns.map((g) => {
          const open = (g.unlock || 0) <= levelsCleared;
          const active = g.id === chosen.id;
          const accent = hex(g.accentHex);
          return (
            <button
              key={g.id}
              type="button"
              disabled={!open}
              onClick={() => set({ primary: g.id })}
              className={`flex flex-col items-center rounded-lg border px-1 py-2 transition active:scale-[0.97] ${
                active ? 'bg-white/[0.08]' : open ? 'border-white/10 bg-white/[0.02]' : 'border-white/[0.06] bg-transparent opacity-45'
              }`}
              style={{ borderColor: active ? accent : undefined }}
            >
              <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: open ? accent : '#ffffff22' }} />
              <span className="mt-1.5 truncate font-heading text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                {g.short}
              </span>
              {!open && (
                <span className="mt-0.5 flex items-center gap-0.5 font-mono text-[7px] uppercase tracking-[0.06em] text-white/45">
                  <Lock className="h-2 w-2" /> Lv {g.unlock}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-white/60">
        <span className="font-heading font-semibold uppercase tracking-[0.06em]" style={{ color: hex(chosen.accentHex) }}>
          {chosen.name}
        </span>{' '}
        {chosen.role}. Ember pistol always on your hip: quick draw, cracks armor.
      </p>
      <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/30">
        Underbosses and bosses also drop weapon crates mid-run
      </p>

      <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">Weapon wrap</p>
      <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
        {WRAPS.map((w) => {
          const open = wrapUnlocked(w, { rank, levels: levelsCleared });
          const active = w.id === value.wrap;
          return (
            <button
              key={w.id}
              type="button"
              disabled={!open}
              onClick={() => set({ wrap: w.id })}
              className={`flex min-w-[5.5rem] shrink-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                active ? 'border-white/50 bg-white/[0.08]' : 'border-white/10 bg-white/[0.02]'
              } ${open ? '' : 'opacity-45'}`}
            >
              <span
                className="h-5 w-5 shrink-0 rounded-md border border-white/15"
                style={{
                  background: w.color === null ? 'linear-gradient(135deg,#5b6475,#23272f)' : w.prism
                    ? 'conic-gradient(#ff3df0,#38e1ff,#6dff4a,#ffd166,#ff3df0)'
                    : `linear-gradient(135deg, ${hex(w.color)}, ${hex(w.glow)})`,
                }}
              />
              <span className="min-w-0">
                <span className="block truncate font-heading text-[9px] font-bold uppercase tracking-[0.08em] text-white">{w.name}</span>
                <span className="block truncate font-mono text-[7px] uppercase tracking-[0.06em] text-white/40">
                  {open ? (active ? 'Equipped' : 'Ready') : wrapNeedLabel(w)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
