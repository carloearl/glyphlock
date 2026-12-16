import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { mountRace } from '@/game/race/raceScene';
import { applyRaceResult, formatTime } from '@/game/race/raceLogic';
import { loadProgress, saveProgress } from '@/game/progression';
import { flushSave } from '@/lib/eclipseAccount';
import VehicleUpgrades from './VehicleUpgrades';
import { buyVehicleUpgrade } from '@/game/vehicleUpgrades';
import './race.css';

const ORD = ['1st', '2nd', '3rd', '4th'];

function hexColor(c) {
  if (typeof c === 'number') return c;
  const n = parseInt(String(c || '').replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0xffb254;
}

export default function RaceView({ engine, accent = '#ffb254', onLeave, onProgress }) {
  const [run, setRun] = useState(0);
  const [hud, setHud] = useState(null);
  const [banner, setBanner] = useState('');
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState(loadProgress);
  const [workshop, setWorkshop] = useState(false);
  const buy = (id) => {
    const current = loadProgress();
    const next = buyVehicleUpgrade(current, 'sparrow', id);
    if (next === current) return;
    const saved = saveProgress(next);
    setProgress(saved);
    progressRef.current?.(saved);
    void flushSave();
  };
  const viewRef = useRef(null);
  const touches = useRef(new Map());
  const keys = useRef({ left: false, right: false, boost: false });
  const boostTouch = useRef(false);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  const push = useCallback(() => {
    const v = viewRef.current;
    if (!v) return;
    let steer = 0;
    touches.current.forEach((dir) => {
      steer += dir;
    });
    if (keys.current.left) steer -= 1;
    if (keys.current.right) steer += 1;
    v.setInput({ steer: Math.max(-1, Math.min(1, steer)), boost: keys.current.boost || boostTouch.current });
  }, []);

  useEffect(() => {
    if (!engine) return undefined;
    setResult(null);
    setWorkshop(false);
    setBanner('');
    let bannerTimer = 0;
    const flash = (text, ms = 900) => {
      setBanner(text);
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setBanner(''), ms);
    };
    const view = mountRace(engine, {
      color: hexColor(accent),
      tuning: loadProgress().races?.tuning,
      onEvent: (ev) => {
        if (ev.type === 'countdown' && ev.n > 0) flash(String(ev.n), 800);
        if (ev.type === 'go') flash('GO', 700);
        if (ev.type === 'lap') flash(ev.lap === 3 ? 'FINAL LAP' : `LAP ${ev.lap}`, 1200);
        if (ev.type === 'finish') {
          const applied = applyRaceResult(loadProgress(), ev.place, ev.time);
          const saved = saveProgress(applied.data);
          setProgress(saved);
          progressRef.current?.(saved);
          void flushSave();
          setResult({ ...ev, prize: applied.prize, newBest: applied.newBest, best: saved.races.best });
        }
      },
    });
    viewRef.current = view;
    touches.current.clear();
    const timer = setInterval(() => setHud(view.hud()), 90);
    return () => {
      clearInterval(timer);
      clearTimeout(bannerTimer);
      viewRef.current = null;
      view.dispose();
    };
  }, [engine, accent, run]);

  useEffect(() => {
    const set = (code, on) => {
      if (code === 'KeyA' || code === 'ArrowLeft') keys.current.left = on;
      else if (code === 'KeyD' || code === 'ArrowRight') keys.current.right = on;
      else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp' || code === 'ShiftLeft') keys.current.boost = on;
      else return false;
      return true;
    };
    const down = (e) => {
      if (e.code === 'Escape') {
        onLeave?.();
        return;
      }
      if (set(e.code, true)) {
        e.preventDefault();
        push();
      }
    };
    const up = (e) => {
      if (set(e.code, false)) push();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [onLeave, push]);

  const onDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const w = e.currentTarget.clientWidth || window.innerWidth;
    touches.current.set(e.pointerId, e.nativeEvent.offsetX < w / 2 ? -1 : 1);
    push();
  };
  const onMove = (e) => {
    if (!touches.current.has(e.pointerId)) return;
    const w = e.currentTarget.clientWidth || window.innerWidth;
    touches.current.set(e.pointerId, e.nativeEvent.offsetX < w / 2 ? -1 : 1);
    push();
  };
  const onUp = (e) => {
    touches.current.delete(e.pointerId);
    push();
  };
  const boostOn = (e) => {
    e.stopPropagation();
    boostTouch.current = true;
    push();
  };
  const boostOff = (e) => {
    e.stopPropagation();
    boostTouch.current = false;
    push();
  };

  const h = hud;
  return (
    <div className="race-root" style={{ '--accent': accent }}>
      <div className="race-touch" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      <div className="race-top">
        <button type="button" className="race-icon" onClick={onLeave} aria-label="Back to the deck">
          <ArrowLeft size={18} />
        </button>
        {h && (
          <div className="race-pos">
            <strong>
              {h.place}
              <small>/{h.racers}</small>
            </strong>
            <span>POS</span>
          </div>
        )}
        {h && (
          <div className="race-times">
            <span>
              LAP <b>{h.lap}</b>/{h.laps}
            </span>
            <span>{formatTime(h.time)}</span>
          </div>
        )}
      </div>
      {banner && <div className="race-banner">{banner}</div>}
      {h && !result && (
        <div className="race-bottom">
          <div className="race-speed">
            <strong>{h.speed}</strong>
            <span>KM/H</span>
            <div className={`race-meter${h.boosting ? ' is-on' : ''}`}>
              <div style={{ width: `${Math.round(h.boost * 100)}%` }} />
            </div>
          </div>
          <button
            type="button"
            className={`race-boost${h.boosting ? ' is-on' : ''}`}
            onPointerDown={boostOn}
            onPointerUp={boostOff}
            onPointerLeave={boostOff}
            onPointerCancel={boostOff}
          >
            BOOST
          </button>
        </div>
      )}
      {h && h.phase === 'countdown' && !banner && <p className="race-help">Hold left or right side to steer · BOOST to burn the meter · hit the chevrons</p>}
      {result && (
        <div className="race-result">
          <h2>{ORD[result.place - 1] || `${result.place}th`} place</h2>
          <p className="race-result-time">
            {formatTime(result.time)} {result.newBest && <em>New best</em>}
          </p>
          <p className="race-result-sub">
            Best lap {formatTime(result.bestLap)} · Record {formatTime(result.best)} · +{result.prize} parts for the forge
          </p>
          <ol>
            {result.board.map((r) => (
              <li key={r.name} className={r.me ? 'is-me' : ''}>
                <span>{r.name}</span>
                <span>{r.time ? formatTime(r.time) : 'racing'}</span>
              </li>
            ))}
          </ol>
          {workshop && (
            <div className="race-workshop"><VehicleUpgrades vehicle="sparrow" parts={progress.parts || 0}
              tuning={progress.races?.tuning} onBuy={buy} /></div>
          )}
          <div className="race-result-actions">
            <button type="button" aria-expanded={workshop} onClick={() => setWorkshop((open) => !open)}>Sparrow upgrades</button>
            <button type="button" onClick={() => setRun((n) => n + 1)}>
              Race again
            </button>
            <button type="button" onClick={onLeave}>
              Back to the deck
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
