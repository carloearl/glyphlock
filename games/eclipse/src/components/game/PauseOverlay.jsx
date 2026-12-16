import { BUILD_ID, CONTENT_ID } from '@/game/release';
import GearList from './GearList';

const QUALITY_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
];

export default function PauseOverlay({ stats, onResume, onQuit, onQuality, onReturnToHangar = null, playerSlot = null }) {
  const upgrades = stats?.upgrades || [];
  const setting = stats?.qualitySetting || 'auto';
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center overflow-y-auto touch-pan-y bg-[#04060b]/80 px-6 py-6 backdrop-blur-md">
      <div className="my-auto w-full max-w-xs shrink-0">
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.34em] text-[#ffb254]/80">Standby</p>
        <h2 className="mt-3 text-center font-heading text-3xl font-bold uppercase tracking-[0.04em] text-white">
          Paused
        </h2>

        <p className="text-center font-mono text-[10px] text-white/55">Build {BUILD_ID} · Content {CONTENT_ID}</p>
        {stats?.frameReport && <p className="text-center font-mono text-[10px] text-white/60">{stats.frameReport.fps} FPS · 95th percentile {stats.frameReport.p95} ms</p>}
        {onReturnToHangar && <button type="button" onClick={onReturnToHangar} className="mt-3 w-full rounded-lg bg-[#ffb254] py-3 font-heading font-bold text-black">Return to hangar</button>}
        <dl className="mt-7 grid grid-cols-3 gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-4 text-center">
          {[
            { label: 'Score', value: (stats?.score ?? 0).toLocaleString() },
            { label: 'Wave', value: stats?.wave ?? 1 },
            { label: 'Kills', value: stats?.kills ?? 0 },
            { label: 'Best chain', value: stats?.bestCombo ?? 0 },
            { label: 'Core hits', value: stats?.crits ?? 0 },
            { label: 'Acc', value: `${stats?.accuracy ?? 0}%` },
          ].map((item) => (
            <div key={item.label}>
              <dd className="font-mono text-lg text-white">{item.value}</dd>
              <dt className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">{item.label}</dt>
            </div>
          ))}
        </dl>

        <div className="mt-4">
          <p className="mb-2 text-center font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">Gear</p>
          <GearList gear={stats?.gear} />
        </div>

        {stats?.mode !== 'training' && (
          <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <p className="text-center font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">Relics</p>
            <div className="mt-2 flex justify-center gap-4 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-[#ffd9a0]">Eclipse Cores {stats?.cores ?? 0}</span>
              <span className="text-[#fff3d6]">Last Light {stats?.lights ?? 0}</span>
            </div>
            {(stats?.shards || []).length > 0 && (
              <ul className="mt-2 space-y-1">
                {stats.shards.map((sh, i) => (
                  <li key={`${sh.id}-${i}`} className="flex items-center gap-2 text-[11px] text-white/70">
                    <span className="inline-block h-2 w-2 shrink-0 rotate-45" style={{ backgroundColor: sh.color }} />
                    <span style={{ color: sh.color }}>{sh.name}</span>
                    <span className="text-white/45">{sh.text}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-center text-[10px] leading-snug text-white/35">
              Cores revive you where you fall. Last Light restarts the wave. Shards socket into your gun, 3 at a time.
            </p>
          </div>
        )}

        {(stats?.loreHeard || []).length > 0 && (
          <details className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <summary className="cursor-pointer text-center font-mono text-[9px] uppercase tracking-[0.24em] text-white/45">
              Field log · {stats.loreHeard.length}
            </summary>
            <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto">
              {[...stats.loreHeard].reverse().map((entry) => (
                <li key={entry.text}>
                  <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#ffb254]/80">{entry.title}</p>
                  <p className="text-[11px] leading-snug text-white/70">{entry.text}</p>
                </li>
              ))}
            </ul>
          </details>
        )}

        {upgrades.length > 0 && (
          <div className="mt-4">
            <p className="text-center font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">Augments</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {upgrades.map((u) => (
                <span
                  key={u.id}
                  className="rounded-full border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-white/60"
                >
                  {u.name}
                  {u.level > 1 ? ` ×${u.level}` : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        {onQuality && (
          <div className="mt-4">
            <p className="text-center font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">
              Graphics{setting === 'auto' && stats?.quality ? ` · auto: ${stats.quality}` : ''}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1 rounded-full border border-white/10 bg-black/40 p-1">
              {QUALITY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onQuality(option.id)}
                  className={`rounded-full py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] transition ${
                    setting === option.id ? 'bg-[#ffb254] text-[#0a0a0a]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {playerSlot && <div className="mt-5">{playerSlot}</div>}

        <button
          type="button"
          onClick={onResume}
          className="mt-6 w-full rounded-full bg-[#ffb254] py-3.5 font-heading text-xs font-bold uppercase tracking-[0.26em] text-[#0a0a0a] transition hover:bg-[#ffc477] active:scale-[0.98]"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onQuit}
          className="mt-2 w-full rounded-full border border-white/12 py-3.5 font-heading text-xs font-semibold uppercase tracking-[0.26em] text-white/55 transition hover:border-white/25 hover:text-white"
        >
          Abandon run
        </button>
      </div>
    </div>
  );
}
