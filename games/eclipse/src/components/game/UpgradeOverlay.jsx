import { useEffect, useState } from 'react';
import { Bomb, Crosshair, Flame, Gauge, Magnet, ShieldPlus, Sparkles, Wind, Zap } from 'lucide-react';

export const TAG_ICONS = {
  Damage: Flame,
  Precision: Crosshair,
  Chaos: Bomb,
  Handling: Gauge,
  Survival: ShieldPlus,
  Mobility: Wind,
  Ability: Zap,
  Utility: Magnet,
  Score: Sparkles,
};

export default function UpgradeOverlay({ offer, stats, onPick }) {
  const [armed, setArmed] = useState(false);
  const accent = stats?.operator?.accent || '#ffb254';
  const nextWave = (offer?.wave || 0) + 1;
  const bossNext = offer?.bossNext ?? nextWave % 9 === 0;

  // A short arming delay so a thumb still mashing Fire can't pick a card by accident.
  useEffect(() => {
    setArmed(false);
    const id = setTimeout(() => setArmed(true), 450);
    return () => clearTimeout(id);
  }, [offer]);

  if (!offer) return null;

  return (
    <div className="absolute inset-0 z-40 flex flex-col overflow-y-auto bg-[#04060b]/85 px-4 py-6 backdrop-blur-md">
      <div className="mx-auto my-auto w-full max-w-md landscape:max-w-3xl">
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.32em]" style={{ color: accent }}>
          Wave {String(offer.wave).padStart(2, '0')} cleared
        </p>
        <h2 className="mt-2 text-center font-heading text-2xl font-bold uppercase tracking-[0.04em] text-white sm:text-3xl">
          Choose an augment
        </h2>
        <p className="mt-1.5 text-center font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
          Shield {stats?.health ?? 0}/{stats?.maxHealth ?? 0} · field repair +15 · fresh mag
          {bossNext ? ' · Warden next' : ''}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-2.5 landscape:grid-cols-3">
          {offer.choices.map((choice) => {
            const Icon = TAG_ICONS[choice.tag] || Sparkles;
            return (
              <button
                key={choice.id}
                type="button"
                disabled={!armed}
                onClick={() => onPick(choice.id)}
                className="group flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition active:scale-[0.98] disabled:opacity-60 landscape:flex-col landscape:items-start"
                style={{ borderColor: armed ? `${accent}40` : undefined }}
              >
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border"
                  style={{ borderColor: `${accent}55`, backgroundColor: `${accent}1a`, color: accent }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-white/40">{choice.tag}</span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                      Lv {choice.level}/{choice.max}
                    </span>
                  </div>
                  <p className="mt-0.5 font-heading text-sm font-bold uppercase tracking-[0.06em] text-white">
                    {choice.name}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-white/60">{choice.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {stats?.upgrades?.length > 0 && (
          <div className="mt-5 flex flex-wrap justify-center gap-1.5">
            {stats.upgrades.map((u) => (
              <span
                key={u.id}
                className="rounded-full border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-white/55"
              >
                {u.name}
                {u.level > 1 ? ` ×${u.level}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
