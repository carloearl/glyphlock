import { useEffect, useState } from 'react';
import { History, Loader2, LogOut, SlidersHorizontal, User, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '@/game/GameEngine';
import { getData, loadHistory, setData, signOut, usePlayer } from '@/lib/eclipseAccount';

export function playerSettings() {
  return { ...DEFAULT_SETTINGS, ...(getData('settings') || {}) };
}

function Sheet({ title, onClose, children }) {
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-white/10 bg-[#0a0d14] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-sm font-bold uppercase tracking-[0.2em] text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-white/50 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Toggle({ label, value, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left"
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${value ? 'bg-[#ffb254]' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${value ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

const BUTTON_SIZES = [
  { id: 'compact', label: 'Small' },
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Large' },
];

/** Phone layout: button size, which hand fires, and auto-fire on target. */
function PhoneControls({ settings, update }) {
  return (
    <>
      <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">Button size</span>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-full border border-white/10 bg-black/40 p-1">
          {BUTTON_SIZES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => update({ buttonSize: option.id })}
              className={`rounded-full py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] transition ${
                (settings.buttonSize || 'normal') === option.id ? 'bg-[#ffb254] text-[#0a0a0a]' : 'text-white/55'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <Toggle label="Left-handed: fire on the left" value={Boolean(settings.leftHanded)} onChange={(v) => update({ leftHanded: v })} />
      <Toggle label="Auto-fire when on target" value={Boolean(settings.autoFire)} onChange={(v) => update({ autoFire: v })} />
    </>
  );
}

/** Turn speed, right on the pause screen, because it's the one control people change mid-fight. */
export function LookSlider({ engine }) {
  const [settings, setSettings] = useState(playerSettings);
  const update = (patch) => {
    const next = { ...playerSettings(), ...patch };
    setSettings(next);
    setData('settings', next);
    engine?.setSettings(next);
  };
  return (
    <div className="space-y-2">
      <label className="block rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <span className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">
          Turn speed <span className="text-[#ffb254]">{Number(settings.lookSensitivity).toFixed(2)}×</span>
        </span>
        <input
          type="range"
          min={0.3}
          max={2.5}
          step={0.05}
          value={settings.lookSensitivity}
          onChange={(e) => update({ lookSensitivity: Number(e.target.value) })}
          className="mt-3 w-full accent-[#ffb254]"
        />
      </label>
      <Toggle label="Auto-draw pistol when empty" value={settings.autoPistol !== false} onChange={(v) => update({ autoPistol: v })} />
      <PhoneControls settings={settings} update={update} />
    </div>
  );
}

export function SettingsSheet({ engine, onClose }) {
  const [settings, setSettings] = useState(playerSettings);

  const update = (patch) => {
    const next = { ...playerSettings(), ...patch };
    setSettings(next);
    setData('settings', next);
    engine?.setSettings(next);
  };

  return (
    <Sheet title="Controls" onClose={onClose}>
      <div className="space-y-3">
        <label className="block rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <span className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">
            Look sensitivity <span className="text-[#ffb254]">{settings.lookSensitivity.toFixed(2)}×</span>
          </span>
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.05}
            value={settings.lookSensitivity}
            onChange={(e) => update({ lookSensitivity: Number(e.target.value) })}
            className="mt-3 w-full accent-[#ffb254]"
          />
        </label>
        <Toggle label="Invert look up and down" value={settings.invertY} onChange={(v) => update({ invertY: v })} />
        <Toggle label="Head bob" value={settings.headBob} onChange={(v) => update({ headBob: v })} />
        <Toggle label="Weapon sway" value={settings.weaponSway} onChange={(v) => update({ weaponSway: v })} />
        <Toggle label="Auto-draw pistol when empty" value={settings.autoPistol !== false} onChange={(v) => update({ autoPistol: v })} />
        <PhoneControls settings={settings} update={update} />
        <p className="pt-1 text-[11px] leading-relaxed text-white/40">Saved to your player, so they follow you to any phone.</p>
      </div>
    </Sheet>
  );
}

function formatTime(seconds = 0) {
  const s = Math.round(seconds);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function HistorySheet({ onClose }) {
  const [data, setHistory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    loadHistory()
      .then((result) => alive && setHistory(result))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const stats = data?.stats || {};
  return (
    <Sheet title="My history" onClose={onClose}>
      {!data && !error && (
        <div className="flex items-center justify-center gap-2 py-6 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading
        </div>
      )}
      {error && <p className="text-xs text-red-300">{error}</p>}
      {data && (
        <>
          <dl className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-3 text-center">
            {[
              { label: 'Runs', value: stats.runs || 0 },
              { label: 'Best score', value: (stats.best_score || 0).toLocaleString() },
              { label: 'Best wave', value: stats.best_wave || 0 },
              { label: 'Kills', value: (stats.kills || 0).toLocaleString() },
              { label: 'Played', value: formatTime(stats.seconds_played) },
            ].map((item) => (
              <div key={item.label}>
                <dd className="font-mono text-sm text-white">{item.value}</dd>
                <dt className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.16em] text-white/35">{item.label}</dt>
              </div>
            ))}
          </dl>
          <div className="mt-4 space-y-1.5">
            {data.runs.length === 0 && <p className="text-xs text-white/45">No runs yet. Your runs show up here after each match.</p>}
            {data.runs.map((run) => (
              <div key={run.id} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-black/30 px-3 py-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/80">
                    {run.mode === 'training' ? 'Training' : `Wave ${run.wave}`} · {run.operator_name || 'Operator'}
                  </p>
                  <p className="mt-0.5 font-mono text-[9px] text-white/40">
                    {run.played_at ? new Date(run.played_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''} ·{' '}
                    {run.kills} kills · {run.accuracy}% · {formatTime(run.duration_seconds)}
                  </p>
                </div>
                <span className="font-mono text-sm text-[#ffb254]">{(run.score || 0).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Player chip with Controls, My history and Switch player. Shown on the briefing and pause screens. */
export default function PlayerMenu({ engine, compact = false }) {
  const { player } = usePlayer();
  const [open, setOpen] = useState(null);
  const [leaving, setLeaving] = useState(false);
  if (!player) return null;

  const btn =
    'flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-white/70 transition hover:border-[#ffb254]/60 hover:text-white';

  return (
    <>
      <div className={`flex flex-wrap items-center gap-1.5 ${compact ? 'justify-center' : 'justify-end'}`}>
        <span className="flex items-center gap-1.5 rounded-full bg-[#ffb254]/15 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#ffb254]">
          <User className="h-3 w-3" /> {player.name}
        </span>
        <button type="button" className={btn} onClick={() => setOpen('settings')} aria-label="Controls">
          <SlidersHorizontal className="h-3 w-3" />
          {!compact && 'Controls'}
        </button>
        <button type="button" className={btn} onClick={() => setOpen('history')} aria-label="My history">
          <History className="h-3 w-3" />
          {!compact && 'History'}
        </button>
        <button
          type="button"
          className={btn}
          disabled={leaving}
          onClick={async () => {
            setLeaving(true);
            await signOut();
          }}
          aria-label="Switch player"
        >
          {leaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogOut className="h-3 w-3" />}
          {!compact && 'Switch'}
        </button>
      </div>
      {open === 'settings' && <SettingsSheet engine={engine} onClose={() => setOpen(null)} />}
      {open === 'history' && <HistorySheet onClose={() => setOpen(null)} />}
    </>
  );
}
