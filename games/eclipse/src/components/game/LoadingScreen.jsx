import { useEffect, useRef, useState } from 'react';
import ShipFlight from './ShipFlight';
import OpeningCredits from './OpeningCredits';

const STORAGE = 'eclipse.opening.trailer.7af8b5fa';
function firstView() {
  if (new URLSearchParams(window.location.search).get('opening') === 'replay') return true;
  try { return sessionStorage.getItem(STORAGE) !== 'seen'; } catch { return true; }
}

// Keep the loading status visible if the film ends or is skipped before the renderer is ready.
export default function LoadingScreen({ progress, physicsReady, ready, onComplete }) {
  const [phase, setPhase] = useState(() => firstView() ? 'studio' : 'load');
  const [muted, setMuted] = useState(true);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [captions, setCaptions] = useState(true);
  const film = useRef(null);
  useEffect(() => {
    if (phase !== 'studio') return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setPhase(reduced && !new URLSearchParams(location.search).has('opening') ? 'load' : 'film'), 2800);
    return () => clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'load' || !ready) return;
    try { sessionStorage.setItem(STORAGE, 'seen'); } catch { /* private storage */ }
    onComplete();
  }, [phase, ready, onComplete]);
  useEffect(() => {
    if (phase !== 'film') return undefined;
    const player = film.current;
    let timer;
    let lastTime = -1;
    let active = true;
    const fallback = () => { if (active) setPhase('load'); };
    const arm = () => { clearTimeout(timer); timer = setTimeout(fallback, 8000); };
    const advanced = () => {
      if (player.currentTime !== lastTime) { lastTime = player.currentTime; arm(); }
    };
    arm();
    player.addEventListener('waiting', arm);
    player.addEventListener('stalled', arm);
    player.addEventListener('playing', arm);
    player.addEventListener('timeupdate', advanced);
    player.play().catch(fallback);
    return () => {
      active = false; clearTimeout(timer); player.removeEventListener('waiting', arm); player.removeEventListener('stalled', arm);
      player.removeEventListener('playing', arm); player.removeEventListener('timeupdate', advanced);
    };
  }, [phase]);
  const skip = () => setPhase('load');
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const label = ready ? 'Game ready' : pct < 100 ? 'Loading models · ' + pct + '%' : physicsReady ? 'Starting renderer' : 'Preparing physics';
  return (
    <div className="ecl-boot" data-opening-phase={phase}>
      {phase === 'film' ? <>
        <video className="ecl-opening-film" ref={film} playsInline muted={muted} preload="auto" aria-label="Project Eclipse opening trailer"
          src="/cutscenes/eclipse-trailer-7af8b5fa.mp4" onEnded={skip} onError={skip}>
          <track kind="captions" src="/cutscenes/eclipse-trailer-7af8b5fa.vtt" srcLang="en" label="English" default />
        </video>
        <div className="ecl-movie-tools">
          <button type="button" onClick={() => setMuted(value => !value)}>{muted ? 'Sound on' : 'Mute'}</button>
          <button type="button" aria-pressed={captions} onClick={() => {
            const next = !captions;
            Array.from(film.current?.textTracks || []).forEach(track => { track.mode = next ? 'showing' : 'hidden'; });
            setCaptions(next);
          }}>CC</button>
          <button type="button" onClick={skip}>Skip trailer</button>
        </div>
      </> : phase === 'load' ? <>
        {!reducedMotion && <ShipFlight progress={progress} className="absolute inset-0 h-full w-full" />}
        <div className="ecl-flight-status">
          <img src="/brand/glyphlock.png" width="36" height="36" alt="GlyphLock" />
          <div><strong>Project Eclipse</strong><small role="status">{label}</small>
            <progress value={pct} max="100" aria-label="Game models loaded" /></div>
        </div>
      </> : <div className="ecl-slate">
        <OpeningCredits />
        <div className="ecl-boot-status">
          <progress value={pct} max="100" aria-label="Game models loaded" />
          <div><small role="status">{label}</small>{phase === 'studio' && <button type="button" onClick={skip}>Skip opening</button>}</div>
        </div>
      </div>}
    </div>
  );
}
