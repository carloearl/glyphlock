import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Map as MapIcon, X } from 'lucide-react';
import { mountSpace } from '@/game/space/spaceScene';
import { MAX_ACTIVE, RANKS, ZONES, abandon, accept, contractBoard, dock, readReach } from '@/game/space/spaceLogic';
import { loadProgress, saveProgress } from '@/game/progression';
import { flushSave } from '@/lib/eclipseAccount';
import VehicleUpgrades from './VehicleUpgrades';
import { buyVehicleUpgrade } from '@/game/vehicleUpgrades';
import './space.css';

/*
 * The Corona Reach overlay: thumb stick on the left half, fire / boost / action on the right,
 * target brackets drawn from the scene's projected markers, the warp list, and the
 * Meridian Deck station panel (contract board, payouts, launch).
 */

const RANK_NAMES = ['Drifter', 'Hauler', 'Runner', 'Warden', 'Corona Ace'];

function hexColor(c) {
  if (typeof c === 'number') return c;
  const n = parseInt(String(c || '').replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0xffb254;
}

function Bar({ value, max, tone }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`sp-bar sp-${tone}`}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function SpaceView({ engine, accent = '#ffb254', onLeave, onProgress }) {
  const [hud, setHud] = useState(null);
  const [reach, setReachState] = useState(() => readReach(loadProgress()));
  const [docked, setDocked] = useState(true);
  const [payout, setPayout] = useState(null);
  const [lost, setLost] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [mapOpen, setMapOpen] = useState(false);
  const [tab, setTab] = useState('board');
  const [parts, setParts] = useState(() => loadProgress().parts || 0);
  const viewRef = useRef(null);
  const stick = useRef({ id: null, ox: 0, oy: 0, x: 0, y: 0 });
  const [knob, setKnob] = useState(null);
  const keys = useRef({});
  const btn = useRef({ fire: false, boost: false, action: false });
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  const push = useCallback(() => {
    const v = viewRef.current;
    if (!v) return;
    const k = keys.current;
    let x = stick.current.x;
    let y = stick.current.y;
    if (k.left) x -= 1;
    if (k.right) x += 1;
    if (k.up) y += 1;
    if (k.down) y -= 1;
    v.setInput({
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
      fire: btn.current.fire || !!k.fire,
      boost: btn.current.boost || !!k.boost,
      action: btn.current.action || !!k.action,
    });
  }, []);

  const saveReach = useCallback((r) => {
    const data = { ...loadProgress(), reach: r };
    const saved = saveProgress(data);
    progressRef.current?.(saved);
    setReachState(r);
  }, []);

  useEffect(() => {
    if (!engine) return undefined;
    const startReach = readReach(loadProgress());
    let msgId = 0;
    const view = mountSpace(engine, {
      color: hexColor(accent),
      accent: hexColor(accent),
      reach: startReach,
      onEvent: (ev) => {
        if (ev.type === 'reach') saveReach(ev.reach);
        if (ev.type === 'msg') {
          msgId += 1;
          const id = msgId;
          setMsgs((m) => [...m.slice(-2), { id, text: ev.text, tone: ev.tone }]);
          setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), ev.tone === 'zone' ? 2600 : 3600);
        }
        if (ev.type === 'destroyed') setLost({ cargo: ev.lost });
        if (ev.type === 'dock') {
          const res = dock(loadProgress());
          const saved = saveProgress(res.data);
          progressRef.current?.(saved);
          void flushSave();
          viewRef.current?.setReach(res.data.reach);
          setReachState(res.data.reach);
          setParts(saved.parts || 0);
          setPayout({ parts: res.parts, sold: res.sold, finished: res.finished, rankUp: res.rankUp, rescued: !!ev.rescued });
          setDocked(true);
          setTab('board');
        }
        if (ev.type === 'undock') setDocked(false);
      },
    });
    viewRef.current = view;
    // Browser tests set this flag to drive the flight scene directly.
    if (window.__ECLIPSE_TEST__) window.__space = view;
    const timer = setInterval(() => setHud(view.hud()), 80);
    return () => {
      clearInterval(timer);
      viewRef.current = null;
      view.dispose();
      void flushSave();
    };
  }, [engine, accent, saveReach]);

  useEffect(() => {
    const map = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'fire', ShiftLeft: 'boost', ShiftRight: 'boost', KeyE: 'action', KeyF: 'action' };
    const down = (e) => {
      if (e.code === 'Escape') {
        onLeave?.();
        return;
      }
      if (e.code === 'KeyM') setMapOpen((o) => !o);
      const k = map[e.code];
      if (!k) return;
      e.preventDefault();
      keys.current[k] = true;
      push();
    };
    const up = (e) => {
      const k = map[e.code];
      if (!k) return;
      keys.current[k] = false;
      push();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [onLeave, push]);

  // Thumb stick: it appears where the thumb lands on the left side.
  const capture = (e) => {
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* the pointer already ended */
    }
  };
  const R = 58;
  const onStickDown = (e) => {
    if (stick.current.id !== null) return;
    capture(e);
    stick.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
    setKnob({ ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 });
    push();
  };
  const onStickMove = (e) => {
    const s = stick.current;
    if (s.id !== e.pointerId) return;
    let dx = e.clientX - s.ox;
    let dy = e.clientY - s.oy;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    const dead = 0.08;
    const nx = dx / R;
    const ny = -dy / R;
    s.x = Math.abs(nx) < dead ? 0 : nx;
    s.y = Math.abs(ny) < dead ? 0 : ny;
    setKnob({ ox: s.ox, oy: s.oy, dx, dy });
    push();
  };
  const onStickUp = (e) => {
    if (stick.current.id !== e.pointerId) return;
    stick.current = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    setKnob(null);
    push();
  };
  const hold = (name) => ({
    onPointerDown: (e) => {
      e.stopPropagation();
      capture(e);
      btn.current[name] = true;
      push();
    },
    onPointerUp: () => {
      btn.current[name] = false;
      push();
    },
    onPointerCancel: () => {
      btn.current[name] = false;
      push();
    },
    onLostPointerCapture: () => {
      btn.current[name] = false;
      push();
    },
  });

  const buy = (id) => {
    if (viewRef.current?.hud().mode !== 'docked') return;
    const stored = loadProgress();
    const current = { ...stored, reach: readReach(stored) };
    const next = buyVehicleUpgrade(current, 'ship', id);
    if (next === current) return;
    const saved = saveProgress(next);
    viewRef.current.setReach(saved.reach);
    setReachState(saved.reach);
    setParts(saved.parts);
    progressRef.current?.(saved);
    void flushSave();
  };

  const launch = (zoneId) => {
    viewRef.current?.click();
    setPayout(null);
    setLost(null);
    setMapOpen(false);
    if (zoneId && zoneId !== 'deck') viewRef.current?.warpTo(zoneId);
    else viewRef.current?.undock();
    setDocked(false);
  };
  const warp = (zoneId) => {
    viewRef.current?.click();
    setMapOpen(false);
    if (docked) launch(zoneId);
    else viewRef.current?.warpTo(zoneId);
  };
  const take = (c) => {
    viewRef.current?.click();
    const next = accept(reach, c);
    viewRef.current?.setReach(next);
    saveReach(next);
  };
  const drop = (id) => {
    viewRef.current?.click();
    const next = abandon(reach, id);
    viewRef.current?.setReach(next);
    saveReach(next);
  };

  const h = hud;
  const rank = h?.rank ?? 0;
  const board = contractBoard(reach.seed, rank).filter((c) => !reach.active.some((a) => a.id === c.id));
  const nextRank = RANKS[rank + 1];
  const flying = h && !docked && h.mode !== 'dead';

  return (
    <div className="sp-root" style={{ '--accent': accent }}>
      {flying && <div className="sp-stick-zone" onPointerDown={onStickDown} onPointerMove={onStickMove} onPointerUp={onStickUp} onPointerCancel={onStickUp} />}
      {knob && (
        <div className="sp-stick" style={{ left: knob.ox, top: knob.oy }}>
          <div className="sp-knob" style={{ transform: `translate(${knob.dx}px, ${knob.dy}px)` }} />
        </div>
      )}

      {flying && (
        <div className="sp-markers">
          {h.markers.map((m, i) => (
            <div
              key={`${m.kind}-${m.id || m.label}-${i}`}
              className={`sp-mark sp-mark-${m.kind}${m.on ? '' : ' is-edge'}`}
              style={{ left: `${Math.max(4, Math.min(96, m.x * 100))}%`, top: `${Math.max(9, Math.min(84, m.y * 100))}%` }}
            >
              <i />
              {(m.kind === 'zone' || m.on) && (
                <span>
                  {m.kind === 'zone' ? `${m.label} · ${m.dist} km` : m.kind === 'hostile' ? `${m.dist} m` : `${m.label} · ${m.dist} m`}
                </span>
              )}
            </div>
          ))}
          <div className="sp-reticle" />
        </div>
      )}

      {h?.flash > 0.02 && <div className="sp-flash" style={{ opacity: Math.min(0.75, h.flash) }} />}

      <div className="sp-top">
        <button type="button" className="sp-icon" onClick={onLeave} aria-label="Back to the deck">
          <ArrowLeft size={18} />
        </button>
        {h && (
          <div className="sp-status">
            <div className="sp-zone">{h.warpTo ? `Warping to ${h.warpTo}` : h.zoneName}</div>
            <div className="sp-bars">
              <label>Shield</label>
              <Bar value={h.shield} max={h.shieldMax} tone="shield" />
              <label>Hull</label>
              <Bar value={h.hull} max={h.hullMax} tone="hull" />
            </div>
          </div>
        )}
        {h && (
          <div className="sp-right">
            <span>
              Hold <b>{h.cargo}</b>/{h.cargoMax}
            </span>
            {h.hostiles > 0 && <span className="sp-red">{h.hostiles} hostile</span>}
            {!docked && (
              <button type="button" className="sp-icon" onClick={() => setMapOpen(true)} aria-label="Warp map">
                <MapIcon size={18} />
              </button>
            )}
          </div>
        )}
      </div>

      {!docked && reach.active.length > 0 && (
        <ul className="sp-track">
          {reach.active.map((c) => (
            <li key={c.id} className={c.have >= c.need ? 'is-done' : ''}>
              {c.title}
              <b>
                {c.unit === 'ore' || c.unit === 'core' ? `${Math.min(c.need, (c.unit === 'ore' ? reach.cargo.ore : reach.cargo.core) + c.have)}/${c.need}` : `${c.have}/${c.need}`}
              </b>
            </li>
          ))}
        </ul>
      )}

      <div className="sp-msgs">
        {msgs.map((m) => (
          <p key={m.id} className={`sp-msg sp-${m.tone}`}>
            {m.text}
          </p>
        ))}
      </div>

      {flying && (
        <div className="sp-controls">
          <div className="sp-speed">
            <strong>{h.speed}</strong>
            <span>M/S</span>
            <Bar value={h.fuel} max={1} tone={h.boosting ? 'boosting' : 'fuel'} />
          </div>
          <div className="sp-buttons">
            {h.action && (
              <button type="button" className={`sp-btn sp-act${h.mining ? ' is-on' : ''}`} {...hold('action')}>
                {h.action}
              </button>
            )}
            <button type="button" className={`sp-btn sp-boost${h.boosting ? ' is-on' : ''}`} {...hold('boost')}>
              Boost
            </button>
            <button type="button" className="sp-btn sp-fire" {...hold('fire')}>
              Fire
            </button>
          </div>
        </div>
      )}

      {flying && h.mode === 'flight' && !h.hostiles && !reach.active.length && <p className="sp-help">Drag on the left to fly · hold Fire · tap the map to warp</p>}

      {mapOpen && (
        <div className="sp-sheet">
          <div className="sp-sheet-head">
            <h3>Warp to</h3>
            <button type="button" className="sp-icon" onClick={() => setMapOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
          </div>
          {ZONES.map((z) => (
            <button key={z.id} type="button" className="sp-zone-row" disabled={h?.zone === z.id && !docked} onClick={() => warp(z.id)}>
              <strong>{z.name}</strong>
              <span>{z.blurb}</span>
              {z.threat ? <em>{'▲'.repeat(z.threat)} threat</em> : <em className="sp-safe">Safe</em>}
            </button>
          ))}
        </div>
      )}

      {docked && h && h.mode === 'docked' && (
        <div className="sp-station">
          <header>
            <h2>Meridian Deck</h2>
            <p>
              {RANK_NAMES[rank]} · standing {reach.standing}
              {nextRank ? ` / ${nextRank}` : ''} · {reach.done} contracts done
            </p>
          </header>
          {lost && <p className="sp-note sp-warn">The Halcyon was lost. Your crew patched her up at the deck{lost.cargo ? `, but ${lost.cargo} cargo was lost` : ''}.</p>}
          {payout && (payout.parts > 0 || payout.finished.length > 0) && (
            <div className="sp-payout">
              <strong>+{payout.parts} parts for the forge</strong>
              {payout.finished.map((c) => (
                <span key={c.id}>Paid: {c.title}</span>
              ))}
              {payout.sold > 0 && <span>Sold the rest of the hold for {payout.sold}</span>}
              {payout.rankUp && <span className="sp-good">New rank: {RANK_NAMES[rank]}. Bigger hold, tougher hull.</span>}
            </div>
          )}
          <nav className="sp-tabs">
            <button type="button" className={tab === 'board' ? 'is-on' : ''} onClick={() => setTab('board')}>
              Contracts
            </button>
            <button type="button" className={tab === 'active' ? 'is-on' : ''} onClick={() => setTab('active')}>
              Active {reach.active.length}/{MAX_ACTIVE}
            </button>
            <button type="button" className={tab === 'upgrades' ? 'is-on' : ''} onClick={() => { setParts(loadProgress().parts || 0); setTab('upgrades'); }}>
              Ship upgrades
            </button>
          </nav>
          {tab === 'upgrades' && <VehicleUpgrades vehicle="ship" parts={parts} tuning={reach.tuning} onBuy={buy} />}
          {tab === 'board' && (
            <ul className="sp-list">
              {board.map((c) => (
                <li key={c.id}>
                  <div>
                    <strong>{c.title}</strong>
                    <span>
                      {ZONES.find((z) => z.id === c.zone)?.name} · {c.parts} parts · +{c.standing} standing
                    </span>
                  </div>
                  <button type="button" disabled={reach.active.length >= MAX_ACTIVE} onClick={() => take(c)}>
                    Accept
                  </button>
                </li>
              ))}
              {!board.length && <li className="sp-empty">Board is empty. Finish a contract for new work.</li>}
            </ul>
          )}
          {tab === 'active' && (
            <ul className="sp-list">
              {reach.active.map((c) => (
                <li key={c.id}>
                  <div>
                    <strong>{c.title}</strong>
                    <span>
                      {c.have}/{c.need} · {ZONES.find((z) => z.id === c.zone)?.name}
                    </span>
                  </div>
                  <button type="button" className="sp-ghost" onClick={() => drop(c.id)}>
                    Drop
                  </button>
                </li>
              ))}
              {!reach.active.length && <li className="sp-empty">No contracts yet. Take one from the board.</li>}
            </ul>
          )}
          <div className="sp-launch">
            <button type="button" className="sp-primary" onClick={() => launch('deck')}>
              Launch
            </button>
            <button type="button" onClick={() => setMapOpen(true)}>
              Launch and warp
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
