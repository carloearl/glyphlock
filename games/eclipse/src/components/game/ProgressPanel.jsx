import { useState } from 'react';
import { Plus, Lock, ChevronDown, ChevronUp } from 'lucide-react';
import { MAX_LEVEL, powersFor, opProgress, xpForLevel } from '@/game/progression';
import { GEAR_SLOTS } from '@/game/loot';

export const PLAYSTYLE = {
  vanguard: 'All-rounder: steady rifle, built-in guaranteed core hits, Overdrive for burst fights.',
  phantom: 'Hit and run: fastest mover, gains a second dash, Phase Shift makes every hit a crit.',
  aegis: 'Tank: biggest shield, shrugs off damage, Bulwark shocks anything that gets close.',
  solaris: 'Marksman: huge head-shot damage, shots that pierce, Nova clears a crowd.',
};

const POWER_ORDER = [
  ['ability', 'Ability'],
  ['passive', 'Module'],
  ['signature', 'Signature'],
];

function Pips({ rank, max, color }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className="h-1.5 w-3 rounded-sm" style={{ backgroundColor: i < rank ? color : 'rgba(255,255,255,0.12)' }} />
      ))}
    </div>
  );
}

/** Level, power upgrades and armory loadout for the selected operator. Everything here is saved on this device. */
export default function ProgressPanel({ operator, progressData, onSpend, onEquip }) {
  const [openSlot, setOpenSlot] = useState(null);
  const op = opProgress(progressData, operator.id);
  const powers = powersFor(operator.id);
  const accent = operator.accent;
  const xpNext = xpForLevel(op.level);
  const xpPct = op.level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((op.xp / xpNext) * 100));

  return (
    <div className="mt-3 rounded-2xl border bg-[#070b14]/90 p-3.5" style={{ borderColor: `${accent}33` }}>
      <p className="text-[11px] leading-snug text-white/70">{PLAYSTYLE[operator.id] || operator.bio}</p>

      <div className="mt-2.5 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border" style={{ borderColor: `${accent}66` }}>
          <span className="font-mono text-[7px] uppercase tracking-[0.14em] text-white/40">Lvl</span>
          <span className="font-heading text-base font-bold leading-none" style={{ color: accent }}>
            {op.level}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.16em]">
            <span className="text-white/45">{op.level >= MAX_LEVEL ? 'Max level' : `XP ${op.xp.toLocaleString()} / ${xpNext.toLocaleString()}`}</span>
            <span style={{ color: op.points ? accent : 'rgba(255,255,255,0.35)' }}>
              {op.points} power point{op.points === 1 ? '' : 's'}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${xpPct}%`, backgroundColor: accent }} />
          </div>
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5">
        {POWER_ORDER.map(([key, label]) => {
          const def = powers[key];
          const rank = op.powers[key] || 0;
          const locked = def.unlock && op.level < def.unlock;
          const cost = def.cost || 1;
          const canBuy = !locked && rank < def.max && op.points >= cost;
          return (
            <div key={key} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">{label}</span>
                  <span className="truncate font-heading text-[11px] font-semibold uppercase tracking-[0.06em] text-white">{def.name}</span>
                </div>
                <p className="truncate text-[10px] text-white/50">{def.desc(Math.max(rank, locked ? 0 : rank))}</p>
                <div className="mt-1">
                  <Pips rank={rank} max={def.max} color={accent} />
                </div>
              </div>
              {locked ? (
                <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-white/35">
                  <Lock className="h-3 w-3" /> Lvl {def.unlock}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onSpend(key)}
                  aria-label={`Upgrade ${def.name}`}
                  className="flex h-8 items-center gap-1 rounded-full border px-2.5 font-mono text-[9px] uppercase tracking-[0.12em] transition disabled:opacity-30"
                  style={{ borderColor: `${accent}88`, color: accent }}
                >
                  <Plus className="h-3 w-3" />
                  {rank >= def.max ? 'Max' : `${cost} pt`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 border-t border-white/[0.07] pt-2.5">
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/35">Loadout from your armory ({progressData.armory.length} items)</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {GEAR_SLOTS.map((slot) => {
            const id = op.equipped[slot.id];
            const item = id ? progressData.armory.find((i) => i.id === id) : null;
            const open = openSlot === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => setOpenSlot(open ? null : slot.id)}
                className="flex min-h-[44px] flex-col items-start rounded-lg border bg-white/[0.02] px-2 py-1.5 text-left"
                style={{ borderColor: item ? `${item.color}88` : 'rgba(255,255,255,0.08)' }}
              >
                <span className="flex w-full items-center justify-between font-mono text-[7px] uppercase tracking-[0.14em] text-white/35">
                  {slot.name}
                  {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </span>
                <span className="w-full truncate font-heading text-[10px] font-semibold uppercase" style={{ color: item ? item.color : 'rgba(255,255,255,0.4)' }}>
                  {item ? item.name : 'Empty'}
                </span>
              </button>
            );
          })}
        </div>
        {openSlot && (
          <div className="mt-1.5 max-h-44 space-y-1 overflow-y-auto pr-1">
            {progressData.armory.filter((i) => i.slot === openSlot).length === 0 && (
              <p className="py-2 text-center text-[10px] text-white/40">Nothing here yet. Matches and training drop gear into your armory.</p>
            )}
            {progressData.armory
              .filter((i) => i.slot === openSlot)
              .sort((a, b) => b.power - a.power)
              .map((item) => {
                const equipped = op.equipped[item.slot] === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEquip(item)}
                    className="flex w-full items-center gap-2 rounded-md border bg-black/30 px-2 py-1.5 text-left"
                    style={{ borderColor: equipped ? item.color : 'rgba(255,255,255,0.06)' }}
                  >
                    <span className="h-6 w-1 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-heading text-[10px] font-semibold uppercase" style={{ color: item.color }}>
                        {item.name} · {item.rarityName}
                      </span>
                      <span className="block truncate text-[9px] text-white/50">{item.perks.map((p) => p.text).join(' · ')}</span>
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/50">{equipped ? 'Equipped' : 'Equip'}</span>
                  </button>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
