import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { DASH_POWERUPS, STAGES } from '@/game/dash/dashLevels';
import { applyDashResult, createRun, resultOf, step } from '@/game/dash/dashLogic';
import { drawFrame, followCamera, layout, spawnFx } from '@/game/dash/dashDraw';
import { createDashAudio } from '@/game/dash/dashAudio';
import { formatTime } from '@/game/race/raceLogic';
import { loadProgress, saveProgress } from '@/game/progression';
import { flushSave } from '@/lib/eclipseAccount';
import './dash.css';

const STEP = 1 / 120;

export default function DashView({ engine, accent = '#ffb254', onLeave, onProgress }) {
  const canvasRef = useRef(null);
  const [progress, setProgress] = useState(() => loadProgress());
  const cleared = progress.dash?.cleared || 0;
  const [stage, setStage] = useState(() => Math.min(STAGES.length, cleared + 1));
  const [screen, setScreen] = useState('intro');
  const [hud, setHud] = useState(null);
  const [result, setResult] = useState(null);
  const input = useRef({ left: false, right: false, jumpHeld: false, jump: false, dash: false, fire: false, firePressed: false });
  const keys = useRef({ left: false, right: false, jump: false, fire: false });
  const pads = useRef({ left: false, right: false, jump: false, fire: false });
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  // Keep the 3D engine idle while this screen is up.
  useEffect(() => {
    if (!engine) return undefined;
    const idle = { update() {} };
    engine.pause?.();
    engine.overlayView = idle;
    return () => {
      if (engine.overlayView === idle) engine.overlayView = null;
    };
  }, [engine]);

  const sync = useCallback(() => {
    const i = input.current;
    i.left = keys.current.left || pads.current.left;
    i.right = keys.current.right || pads.current.right;
    i.jumpHeld = keys.current.jump || pads.current.jump;
    i.fire = keys.current.fire || pads.current.fire;
  }, []);

  useEffect(() => {
    if (screen !== 'play') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const g = canvas.getContext('2d');
    const run = createRun(stage);
    const cam = {};
    const fx = [];
    const trail = [];
    let hurtFlash = 0;
    let acc = 0;
    let last = performance.now();
    let t = 0;
    let raf = 0;
    let hudTimer = 0;
    let ended = false;
    const audio = createDashAudio(engine?.sfx);
    audio.start();

    const finish = () => {
      ended = true;
      const res = resultOf(run);
      const applied = applyDashResult(loadProgress(), res);
      const saved = saveProgress(applied.data);
      setProgress(saved);
      progressRef.current?.(saved);
      void flushSave();
      setResult({ ...res, prize: applied.prize, first: applied.first, best: saved.dash.stages[res.stage].best });
      setScreen('clear');
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = layout(W, H);

      acc += dt;
      while (acc >= STEP && !ended) {
        acc -= STEP;
        step(run, input.current, STEP);
        input.current.firePressed = false;
        input.current.jump = false;
        input.current.dash = false;
        run.events.forEach((ev) => {
          spawnFx(fx, ev);
          audio.event(ev);
          if (ev.type === 'hurt') hurtFlash = 0.35;
        });
        run.events.length = 0;
        if (run.done) {
          finish();
          break;
        }
      }
      hurtFlash = Math.max(0, hurtFlash - dt);
      const p = run.player;
      const boss = run.enemies.find((e) => e.type === 'warden' && e.alive);
      audio.frame(dt, { x: p.x, onGround: p.onGround, speed: Math.abs(p.vx), warden: boss ? Math.max(0, 1 - Math.abs(boss.x - p.x) / 22) : 0 });
      if (p.dashT > 0) trail.push({ x: p.x, y: p.y, run: p.run });
      while (trail.length > (p.dashT > 0 ? 5 : 0)) trail.shift();

      followCamera(cam, run, v, dt);
      drawFrame(g, run, v, cam, t, dt, { accent, trail, fx, hurtFlash });

      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.1;
        const warden = run.enemies.find((e) => e.type === 'warden');
        setHud({
          hp: p.hp,
          power: p.weaponUntil > run.t ? DASH_POWERUPS[p.weapon].name + ' ' + Math.ceil(p.weaponUntil - run.t) + 's' : '',
          aegis: p.aegisUntil > run.t ? 'Aegis ' + Math.ceil(p.aegisUntil - run.t) + 's' : '',
          motes: run.collected,
          total: run.motes.length,
          time: run.t,
          sealed: warden && warden.alive && run.lv.goal && run.lv.goal.x - p.x < 14,
          band: v.band,
        });
      }
    };
    raf = requestAnimationFrame(frame);
    if (import.meta.env.DEV) window.__dashRun = run;
    return () => {
      cancelAnimationFrame(raf);
      audio.dispose();
      if (import.meta.env.DEV && window.__dashRun === run) window.__dashRun = null;
    };
  }, [screen, stage, accent, engine]);

  useEffect(() => {
    const set = (code, on) => {
      if (code === 'KeyA' || code === 'ArrowLeft') keys.current.left = on;
      else if (code === 'KeyD' || code === 'ArrowRight') keys.current.right = on;
      else if (code === 'KeyF') {
        if (on && !keys.current.fire) input.current.firePressed = true;
        keys.current.fire = on;
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') {
        if (on && !keys.current.jump) input.current.jump = true;
        keys.current.jump = on;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyJ') {
        if (on) input.current.dash = true;
      } else return false;
      return true;
    };
    const down = (e) => {
      if (e.code === 'Escape') {
        onLeave?.();
        return;
      }
      if (e.repeat) {
        if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) e.preventDefault();
        return;
      }
      if (set(e.code, true)) {
        e.preventDefault();
        sync();
      }
    };
    const up = (e) => {
      if (set(e.code, false)) sync();
    };
    const reset = () => {
      for (const state of [keys.current, pads.current]) for (const key of Object.keys(state)) state[key] = false;
      input.current.firePressed = false;
      sync();
    };
    window.addEventListener('blur', reset);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('blur', reset);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [onLeave, sync]);

  const pad = (name) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      if (name === 'fire') input.current.firePressed = true;
      if (name === 'jump' && !pads.current.jump) input.current.jump = true;
      if (name === 'dash') input.current.dash = true;
      else pads.current[name] = true;
      sync();
    },
    onPointerUp: () => {
      if (name !== 'dash') pads.current[name] = false;
      sync();
    },
    onPointerCancel: () => {
      if (name !== 'dash') pads.current[name] = false;
      sync();
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  const st = STAGES[stage - 1];
  const start = (n) => {
    setStage(n);
    setResult(null);
    pads.current = { left: false, right: false, jump: false, fire: false };
    sync();
    setScreen('play');
  };

  return (
    <div className="dash-root" style={{ '--accent': accent }}>
      <canvas ref={canvasRef} className="dash-canvas" />
      <div className="dash-top">
        <button type="button" className="dash-icon" onClick={onLeave} aria-label="Back to the deck">
          <ArrowLeft size={18} />
        </button>
        {screen === 'play' && hud && (
          <>
            <div className="dash-hp" aria-label={`${hud.hp} health`}>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < hud.hp ? 'on' : ''} />
              ))}
            </div>
            <div className="dash-stats">
              <span>
                <b>{hud.motes}</b>/{hud.total} light
              </span>
              <span>{formatTime(hud.time)}</span>
              {hud.power && <span>{hud.power}</span>}
              {hud.aegis && <span>{hud.aegis}</span>}
            </div>
          </>
        )}
      </div>
      {screen === 'play' && hud?.sealed && <div className="dash-sealed">The gate is sealed. Break the Warden.</div>}

      {screen === 'play' && (
        <div className="dash-pads">
          <div className="dash-pads-move">
            <button type="button" aria-label="Run left" {...pad('left')}>
              <ChevronLeft size={34} />
            </button>
            <button type="button" aria-label="Run right" {...pad('right')}>
              <ChevronRight size={34} />
            </button>
          </div>
          <div className="dash-pads-act">
            <button type="button" className="is-fire" aria-label="Fire blaster" title="Fire (F)" {...pad('fire')}>FIRE</button>
            <button type="button" className="is-dash" {...pad('dash')}>
              DASH
            </button>
            <button type="button" className="is-jump" {...pad('jump')}>
              JUMP
            </button>
          </div>
        </div>
      )}

      {screen === 'intro' && (
        <div className="dash-card">
          <p className="dash-kicker">Campaign · Lightfall Dash</p>
          <h2>{st.name}</h2>
          <p>{st.blurb}</p>
          <div className="dash-stages">
            {STAGES.map((s) => {
              const locked = s.id > cleared + 1;
              const rec = progress.dash?.stages?.[s.id];
              return (
                <button
                  type="button"
                  key={s.id}
                  disabled={locked}
                  className={s.id === stage ? 'is-on' : ''}
                  onClick={() => setStage(s.id)}
                >
                  <strong>
                    {s.id}. {s.name}
                  </strong>
                  <span>{locked ? 'Locked' : rec ? `${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)} · ${formatTime(rec.best)}` : 'Not cleared'}</span>
                </button>
              );
            })}
          </div>
          <p className="dash-how">Run with the arrows. Jump twice to double jump, dash through foes, or hold Fire to shoot ahead. Your rifle also tracks nearby targets. Use A/D to run, Space to jump, Shift to dash and F to fire.</p>
          <div className="dash-actions">
            <button type="button" className="is-main" onClick={() => start(stage)}>
              Start stage {stage}
            </button>
            <button type="button" onClick={onLeave}>
              Back to the deck
            </button>
          </div>
        </div>
      )}

      {screen === 'clear' && result && (
        <div className="dash-card">
          <p className="dash-kicker">Stage {result.stage} cleared</p>
          <h2>{result.name}</h2>
          <p className="dash-stars">
            {'★'.repeat(result.stars)}
            <span>{'☆'.repeat(3 - result.stars)}</span>
          </p>
          <ul className="dash-result">
            <li>
              <span>Time</span>
              <b>
                {formatTime(result.time)} {result.time <= result.best + 0.001 && <em>Best</em>}
              </b>
            </li>
            <li>
              <span>Light gathered</span>
              <b>
                {result.motes}/{result.total}
              </b>
            </li>
            <li>
              <span>Foes broken</span>
              <b>{result.kills}</b>
            </li>
            <li>
              <span>Falls</span>
              <b>{result.deaths}</b>
            </li>
            <li>
              <span>Forge parts</span>
              <b>
                +{result.prize}
                {result.first ? ' (first clear)' : ''}
              </b>
            </li>
          </ul>
          <div className="dash-actions">
            {result.stage < STAGES.length ? (
              <button type="button" className="is-main" onClick={() => start(result.stage + 1)}>
                Next stage
              </button>
            ) : (
              <button type="button" className="is-main" onClick={() => setScreen('intro')}>
                Campaign complete
              </button>
            )}
            <button type="button" onClick={() => start(result.stage)}>
              Replay
            </button>
            <button type="button" onClick={onLeave}>
              Deck
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
