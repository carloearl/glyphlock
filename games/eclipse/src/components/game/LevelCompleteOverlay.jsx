import { useEffect, useState } from 'react';
import { ArrowRight, Flag, Skull, Timer, Trophy, Zap } from 'lucide-react';

const hex = (n) => `#${(n ?? 0).toString(16).padStart(6, '0')}`;

function skyGradient(sky) {
  if (!sky) return 'linear-gradient(180deg,#13204a,#e08a58)';
  return `linear-gradient(180deg, ${hex(sky.zenith)} 0%, ${hex(sky.mid)} 48%, ${hex(sky.horizon)} 86%, ${hex(sky.glow)} 100%)`;
}

function clock(seconds = 0) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/**
 * Shown after the 9th wave of a level: what you did in this world, the mission it unlocked,
 * and the world you travel to next.
 */
export default function LevelCompleteOverlay({ summary, accent = '#ffb254', onContinue }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    setArmed(false);
    const id = setTimeout(() => setArmed(true), 900);
    return () => clearTimeout(id);
  }, [summary]);
  if (!summary) return null;
  const { level, world, next } = summary;

  const stats = [
    { icon: Skull, label: 'Kills', value: summary.kills.toLocaleString() },
    { icon: Trophy, label: 'Score', value: `+${summary.score.toLocaleString()}` },
    { icon: Timer, label: 'Time', value: clock(summary.seconds) },
    { icon: Zap, label: 'Flawless', value: `${summary.flawless}/${summary.waves || 6}` },
  ];

  return (
    <div className="absolute inset-0 z-[45] flex flex-col bg-[#030409]/92 backdrop-blur-md">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-60" style={{ background: skyGradient(world?.sky) }} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-transparent to-[#030409]" />

      <div className="relative mx-auto flex min-h-0 overflow-y-auto touch-pan-y w-full max-w-md flex-col px-5 py-8 landscape:max-w-3xl">
        <p className="font-mono text-[10px] uppercase tracking-[0.36em]" style={{ color: accent }}>
          {world?.name} · secured
        </p>
        <h2 className="mt-2 font-heading text-[2.6rem] font-black uppercase leading-[0.9] tracking-[0.02em] text-white sm:text-6xl">
          Level {level}
          <span className="block" style={{ color: accent }}>
            complete
          </span>
        </h2>
        <div className="mt-4 h-px w-full bg-gradient-to-r from-white/40 via-white/10 to-transparent" />

        <div className="landscape:grid landscape:grid-cols-[1fr_1.1fr] landscape:gap-6">
          <div>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {stats.map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-2.5">
                  <Icon className="h-3.5 w-3.5 text-white/40" />
                  <p className="mt-1.5 font-heading text-sm font-bold text-white">{value}</p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/40">{label}</p>
                </div>
              ))}
            </div>

            <div
              className="mt-3 flex items-center gap-2.5 rounded-xl border px-3 py-2.5"
              style={{ borderColor: `${accent}55`, backgroundColor: `${accent}12` }}
            >
              <Flag className="h-4 w-4 shrink-0" style={{ color: accent }} />
              <p className="text-xs leading-snug text-white/80">
                <span className="font-bold text-white">Mission {ROMAN[summary.missionUnlocked] || summary.missionUnlocked} unlocked.</span>{' '}
                Replay {world?.name} as a 7-wave mission from the deploy screen.
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-white/12 landscape:mt-4">
            <div className="relative h-28" style={{ background: skyGradient(next?.sky) }}>
              <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-black/70 to-transparent" />
              <div
                className="absolute right-5 top-4 h-10 w-10 rounded-full"
                style={{ background: '#07060b', boxShadow: `0 0 18px 6px ${hex(next?.sky?.glow)}` }}
              />
              <p className="absolute bottom-2 left-3 font-mono text-[9px] uppercase tracking-[0.24em] text-white/70">Next · Level {next?.level}</p>
            </div>
            <div className="bg-white/[0.035] px-3.5 py-3">
              <p className="font-heading text-xl font-bold uppercase tracking-[0.04em] text-white">{next?.name}</p>
              <p className="text-xs text-white/55">{next?.tagline}</p>
              {next?.scenery && <p className="mt-2 text-xs text-white/75">{next.scenery}.</p>}
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-white/45">
                Enemies {summary.enemyHp}% health · {summary.enemyDmg}% damage · boss: {next?.boss}
              </p>
            </div>
          </div>
        </div>

      </div>
      <div className="relative mx-auto mt-auto w-full max-w-lg shrink-0 bg-[#080b11] px-4 pb-[max(.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          disabled={!armed}
          onClick={onContinue}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-heading text-sm font-bold uppercase tracking-[0.18em] text-black transition active:scale-[0.98] disabled:opacity-50"
          style={{ backgroundColor: accent }}
        >
          Travel to {next?.name} <ArrowRight className="h-4 w-4" />
        </button>
        <p className="mt-2 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">
          Pick an augment, then the drop begins
        </p>
      </div>
    </div>
  );
}
