import { useEffect, useState } from 'react';

const SECONDS = 10;

/**
 * Shown when the player falls with a Last Light left: start the same wave again with
 * everything they had, or end the run. The timer runs out to "end run" so an idle phone
 * never sits on this screen. It holds while the screen is off.
 */
export default function LastLightOverlay({ stats, onContinue, onEnd }) {
  const [left, setLeft] = useState(SECONDS);
  // One steady tick. The clock holds while the phone is locked or the app is in the background.
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setLeft((n) => Math.max(0, n - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (left <= 0) onEnd();
  }, [left, onEnd]);

  const wave = stats?.levelWave || stats?.wave || 1;
  const lights = stats?.lights || 0;
  const pct = (left / SECONDS) * 100;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04060b]/75 px-6 backdrop-blur-sm">
      <div className="w-full max-w-xs text-center">
        <div className="mx-auto h-16 w-16 rounded-full bg-[#07080a] shadow-[0_0_0_2px_#fff3d6,0_0_38px_8px_rgba(255,243,214,0.35)]" />
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.34em] text-[#fff3d6]/80">You fell</p>
        <h2 className="mt-2 font-heading text-3xl font-bold uppercase tracking-[0.04em] text-white">Last Light</h2>
        <p className="mt-2 text-[13px] leading-snug text-white/65">
          Start wave {wave} again with your gun, gear and shards. Score goes back to the start of the wave.
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="relative mt-6 w-full overflow-hidden rounded-full bg-[#fff3d6] py-4 font-heading text-sm font-bold uppercase tracking-[0.24em] text-[#0a0a0a] active:scale-[0.98]"
        >
          <span className="absolute inset-y-0 left-0 bg-[#ffd9a0] transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} />
          <span className="relative">Continue · {left}s</span>
        </button>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">
          {lights} Last Light{lights === 1 ? '' : 's'} · uses 1
        </p>
        <button
          type="button"
          onClick={onEnd}
          className="mt-4 w-full rounded-full border border-white/12 py-3.5 font-heading text-xs font-semibold uppercase tracking-[0.26em] text-white/55"
        >
          End run
        </button>
      </div>
    </div>
  );
}
