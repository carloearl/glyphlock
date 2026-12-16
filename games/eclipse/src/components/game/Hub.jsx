import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { KIOSKS, mountHub } from '@/game/hub/hubScene';
import { applyLedger } from '@/game/hub/ledger';
import { MAX_TUNE, breakDownItem, breakdownValue, partsOf, tuneCost, tuneItem } from '@/game/hub/forge';
import { VAULT_CAP, equipItem, loadProgress, loadoutFor, opProgress, saveProgress, transferVault } from '@/game/progression';
import { flushSave, hubCall } from '@/lib/eclipseAccount';
import WeeklyPanel from './WeeklyPanel';
import StrikePanel from './StrikePanel';
import OnlinePanel from './OnlinePanel';
import PrimeForge from './PrimeForge';
import HubMusic from './HubMusic';
import './primeForge.css';
import { TitanHangar } from './TitanHangar';
import { recoverMark, MARKS, discovered } from '@/game/story/signals.mjs';
import WalkerPreview from './WalkerPreview';
import TowerArchive from './TowerArchive';
import './hub.css';

const PRIME_STATION = { id: 'prime', name: 'GlyphBot Prime', line: 'Meridian Deck · Card forge', color: 0x93e9ca };

/*
 * Meridian Deck, the social hub. Walk the deck in first person, see who else is on it,
 * and use the four kiosks: Armory (your gear and loadouts), Forge (tune or break down gear),
 * Exchange (look at another player's gear and trade in-game items, both sides confirm)
 * and the Launch Gate. Trades move in-game gear only; there is no money involved.
 */

const PING_MS = 3000;

function itemsByPower(list) {
  return [...(list || [])].filter(Boolean).sort((a, b) => (b.power || 0) - (a.power || 0));
}

function hexColor(n) {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function ItemRow({ item, note, children, selected, onClick }) {
  if (!item) return null;
  const perks = (item.perks || []).map((p) => (typeof p === 'string' ? p : p.text));
  return (
    <div
      className={`hub-item${selected ? ' is-picked' : ''}${onClick ? ' is-pickable' : ''}`}
      style={{ '--rarity': item.color || '#9aa4b8' }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
    >
      <div className="hub-item-main">
        <div className="hub-item-name">
          {item.name}
          {item.tune ? <span className="hub-tune">+{item.tune}</span> : null}
        </div>
        <div className="hub-item-sub">
          {item.rarityName} {item.slotName}
          {note ? <span className="hub-note"> · {note}</span> : null}
        </div>
        <div className="hub-item-perks">{perks.join(' · ')}</div>
      </div>
      {children ? <div className="hub-item-actions">{children}</div> : null}
    </div>
  );
}

/** Codenames of the operators that have this item equipped. */
function wornBy(progress, operators, item) {
  return operators.filter((op) => opProgress(progress, op.id).equipped[item.slot] === item.id).map((op) => op.codename);
}

function VaultPanel({ progress, operators, onChange }) {
  const [stored, setStored] = useState(true);
  const [status, setStatus] = useState('');
  const list = itemsByPower(stored ? progress.vault : progress.armory);
  function move(item) {
    const result = transferVault(loadProgress(), item.id, !stored);
    if (result.error) {
      setStatus(result.error);
      return;
    }
    onChange(saveProgress(result.progress));
    setStatus(stored ? item.name + ' returned to the armory.' : item.name + ' stored in the vault.');
  }
  return <>
    <div className="hub-tabs">
      <button type="button" className={stored ? 'is-on' : ''} onClick={() => setStored(true)}>Stored gear · {progress.vault?.length || 0}/{VAULT_CAP}</button>
      <button type="button" className={!stored ? 'is-on' : ''} onClick={() => setStored(false)}>Armory gear</button>
    </div>
    {status && <p className="hub-hint" role="status">{status}</p>}
    {!list.length && <p className="hub-hint">{stored ? 'The vault is empty. Open Armory gear to store an item.' : 'Your armory is empty.'}</p>}
    {list.map(item => {
      const equipped = !stored && wornBy(progress, operators, item).length > 0;
      return <ItemRow key={item.id} item={item} note={equipped ? 'equipped' : undefined}>
        <button type="button" disabled={equipped} onClick={() => move(item)}>{stored ? 'Withdraw' : 'Store'}</button>
      </ItemRow>;
    })}
  </>;
}

function ArmoryPanel({ progress, operators, selectedId, onChange }) {
  const [opId, setOpId] = useState(selectedId);
  const op = operators.find((o) => o.id === opId) || operators[0];
  const gear = loadoutFor(progress, op.id);
  const level = opProgress(progress, op.id).level;
  const slotLabel = { weapon: 'weapon mod', core: 'reactor core', armor: 'plating' };
  return (
    <>
      <div className="hub-tabs">
        {operators.map((o) => (
          <button key={o.id} type="button" className={o.id === op.id ? 'is-on' : ''} style={{ '--accent': o.accent }} onClick={() => setOpId(o.id)}>
            {o.codename}
          </button>
        ))}
      </div>
      <div className="walker-workshop operator-studio">
        <WalkerPreview pilot={op.accent}/>
        <div className="crew-title"><span>{op.codename}</span> · {op.role||'Rescue detail'}</div>
      </div>
      <p className="hub-hint">
        {op.codename} · level {level}. Equipped gear:
      </p>
      {['weapon', 'core', 'armor'].map((slot) =>
        gear[slot] ? (
          <ItemRow key={slot} item={gear[slot]} note="equipped">
            <button type="button" onClick={() => onChange(equipItem(op.id, gear[slot]))}>Take off</button>
          </ItemRow>
        ) : (
          <div key={slot} className="hub-empty">No {slotLabel[slot]} equipped</div>
        )
      )}
      <p className="hub-hint">Armory ({(progress.armory || []).length}/48)</p>
      {itemsByPower(progress.armory).map((item) => {
        if (gear[item.slot]?.id === item.id) return null;
        const others = wornBy(progress, operators, item);
        return (
          <ItemRow key={item.id} item={item} note={others.length ? `on ${others.join(', ')}` : ''}>
            <button type="button" onClick={() => onChange(equipItem(op.id, item))}>Equip</button>
          </ItemRow>
        );
      })}
      {!(progress.armory || []).length && <div className="hub-empty">No gear yet. Runs and story fights drop it.</div>}
    </>
  );
}

function ForgePanel({ progress, operators, onChange }) {
  const [armed, setArmed] = useState('');
  const [msg, setMsg] = useState('');
  const parts = partsOf(progress);
  return (
    <>
      <p className="hub-hint">
        You have <strong>{parts} parts</strong>. Break down gear you don&apos;t need for parts, then tune the pieces you keep. Each tune adds 10% to every perk, up to {MAX_TUNE} times.
      </p>
      {msg && <p className="hub-msg">{msg}</p>}
      {itemsByPower(progress.armory).map((item) => {
        const cost = tuneCost(item);
        const maxed = (item.tune || 0) >= MAX_TUNE;
        const others = wornBy(progress, operators, item);
        return (
          <ItemRow key={item.id} item={item} note={others.length ? `on ${others.join(', ')}` : ''}>
            <button
              type="button"
              disabled={maxed || parts < cost}
              onClick={() => {
                const r = tuneItem(item.id);
                setMsg(r.data ? `${item.name} tuned to +${(item.tune || 0) + 1}.` : r.reason);
                if (r.data) onChange(r.data);
              }}
            >
              {maxed ? 'Max' : `Tune · ${cost}`}
            </button>
            <button
              type="button"
              className={armed === item.id ? 'is-danger' : 'is-quiet'}
              onClick={() => {
                if (armed !== item.id) {
                  setArmed(item.id);
                  return;
                }
                const r = breakDownItem(item.id);
                setArmed('');
                setMsg(r.data ? `${item.name} broke down into ${breakdownValue(item)} parts.` : r.reason);
                if (r.data) onChange(r.data);
              }}
            >
              {armed === item.id ? `Sure? +${breakdownValue(item)}` : 'Break down'}
            </button>
          </ItemRow>
        );
      })}
      {!(progress.armory || []).length && <div className="hub-empty">Nothing to work on yet.</div>}
    </>
  );
}

function OfferCard({ offer, mine, busy, onAccept, onDecline, onCancel }) {
  return (
    <div className="hub-offer">
      <p className="hub-offer-head">{mine ? `To ${offer.to_name}` : `From ${offer.from_name}`}</p>
      <p className="hub-offer-label">{mine ? 'You give' : 'They give'}</p>
      <ItemRow item={offer.give_item} />
      <p className="hub-offer-label">{offer.ask_item ? (mine ? 'You get' : 'You give') : 'A gift, nothing asked back'}</p>
      {offer.ask_item && <ItemRow item={offer.ask_item} />}
      <div className="hub-offer-actions">
        {mine ? (
          <button type="button" disabled={busy} onClick={onCancel}>Cancel offer</button>
        ) : (
          <>
            <button type="button" className="is-go" disabled={busy} onClick={onAccept}>Accept trade</button>
            <button type="button" disabled={busy} onClick={onDecline}>Decline</button>
          </>
        )}
      </div>
    </div>
  );
}

function ExchangePanel({ link, peers, inbox, outbox, progress, operators, onLedger, onRefresh }) {
  const [view, setView] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ask, setAsk] = useState('');
  const [give, setGive] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const opName = (id) => operators.find((o) => o.id === id)?.codename || id;

  const run = async (fn) => {
    setBusy(true);
    setMsg('');
    try {
      await flushSave();
      await fn();
    } catch (err) {
      setMsg(err.message || 'That did not go through.');
    } finally {
      setBusy(false);
    }
  };

  const openPlayer = (peer) =>
    run(async () => {
      setView(peer);
      setProfile(null);
      setAsk('');
      setGive('');
      setProfile(await hubCall('hubProfile', { id: peer.id }));
    });

  if (link === 'notlive') {
    return <p className="hub-hint">Trading and other players show up here once this update is live. Your Armory and Forge work now.</p>;
  }

  if (view) {
    return (
      <>
        <button type="button" className="hub-back" onClick={() => setView(null)}>
          <ArrowLeft size={14} /> Players
        </button>
        <h3 className="hub-h3">{view.name}</h3>
        {msg && <p className="hub-msg">{msg}</p>}
        {!profile && <p className="hub-hint">Loading their gear…</p>}
        {profile && (
          <>
            {profile.ops.map((op) => (
              <div key={op.id} className="hub-loadout">
                <p className="hub-hint">
                  {opName(op.id)} · level {op.level}
                  {op.id === profile.operatorId ? ' · main' : ''}
                </p>
                {['weapon', 'core', 'armor'].map((slot) => (op.equipped[slot] ? <ItemRow key={slot} item={op.equipped[slot]} /> : null))}
              </div>
            ))}
            <p className="hub-hint">Pick one of theirs to ask for (or none for a gift), then one of yours to give.</p>
            {itemsByPower(profile.armory).map((item) => (
              <ItemRow key={item.id} item={item} selected={ask === item.id} onClick={() => setAsk(ask === item.id ? '' : item.id)} />
            ))}
            {!profile.armory.length && <div className="hub-empty">Their armory is empty.</div>}
            <p className="hub-hint">Your item to give:</p>
            {itemsByPower(progress.armory).map((item) => (
              <ItemRow key={item.id} item={item} selected={give === item.id} onClick={() => setGive(give === item.id ? '' : item.id)} />
            ))}
            <div className="hub-sticky">
              <button
                type="button"
                className="is-go"
                disabled={!give || busy}
                onClick={() =>
                  run(async () => {
                    await hubCall('tradeOffer', { to: view.id, give, ask: ask || null });
                    setMsg(`Offer sent to ${view.name}. The trade happens only when they accept.`);
                    setGive('');
                    setAsk('');
                    onRefresh();
                  })
                }
              >
                {ask ? 'Send trade offer' : 'Send as a gift'}
              </button>
            </div>
          </>
        )}
      </>
    );
  }

  return (
    <>
      {msg && <p className="hub-msg">{msg}</p>}
      {link === 'offline' && <p className="hub-msg">Can&apos;t reach the deck right now. Trying again…</p>}
      {inbox.length > 0 && <h3 className="hub-h3">Offers for you</h3>}
      {inbox.map((offer) => (
        <OfferCard
          key={offer.id}
          offer={offer}
          busy={busy}
          onAccept={() =>
            run(async () => {
              const res = await hubCall('tradeAnswer', { id: offer.id, accept: true });
              onLedger(res.ledger);
              setMsg(`Trade done with ${offer.from_name}.`);
              onRefresh();
            })
          }
          onDecline={() =>
            run(async () => {
              await hubCall('tradeAnswer', { id: offer.id, accept: false });
              onRefresh();
            })
          }
        />
      ))}
      <h3 className="hub-h3">On the deck now</h3>
      {peers.length ? (
        peers.map((p) => (
          <button key={p.id} type="button" className="hub-peer" onClick={() => openPlayer(p)}>
            <strong>{p.name}</strong>
            <span>{opName(p.op)} · view gear and trade</span>
          </button>
        ))
      ) : (
        <p className="hub-hint">Nobody else is on the deck right now. Players show up here the moment they walk on.</p>
      )}
      {outbox.length > 0 && <h3 className="hub-h3">Your offers</h3>}
      {outbox.map((offer) => (
        <OfferCard
          key={offer.id}
          offer={offer}
          mine
          busy={busy}
          onCancel={() =>
            run(async () => {
              await hubCall('tradeCancel', { id: offer.id });
              onRefresh();
            })
          }
        />
      ))}
    </>
  );
}

function GatePanel({ progress, onStory, onSkirmish, onHangar, onRace, onSpace, onDash, onWeekly, onStrike, onOnline }) {
  const [weekly, setWeekly] = useState(false);
  const [strikes, setStrikes] = useState(false);
  const [online, setOnline] = useState(false);
  if (online) return <OnlinePanel onStart={onOnline} onBack={() => setOnline(false)} />;
  if (weekly) return <WeeklyPanel progress={progress} onDeploy={onWeekly} onBack={() => setWeekly(false)} />;
  if (strikes) return <StrikePanel progress={progress} onDeploy={onStrike} onBack={() => setStrikes(false)} />;
  return (
    <div className="hub-gate">
      {onOnline && (
        <button type="button" onClick={() => setOnline(true)}>
          <strong>Online</strong>
          <span>Co-op strikes with friends, or 3v3</span>
        </button>
      )}
      {onStrike && (
        <button type="button" onClick={() => setStrikes(true)}>
          <strong>Strikes</strong>
          <span>Missions with two AI teammates, gear on first clear</span>
        </button>
      )}
      {onWeekly && (
        <button type="button" onClick={() => setWeekly(true)}>
          <strong>Eclipse Run</strong>
          <span>Weekly hard run, one life, shared board</span>
        </button>
      )}
      <button type="button" onClick={onStory}>
        <strong>Story campaign · The Ninth Car</strong>
        <span>Search the rail line on foot and command your crew</span>
      </button>
      <button type="button" onClick={onSkirmish}>
        <strong>Skirmishes</strong>
        <span>Survival waves, boss fights and loadouts</span>
      </button>
      <button type="button" onClick={onHangar}>
        <strong>Titan hangar</strong>
        <span>Build and pilot a titan</span>
      </button>
      {onDash && (
        <button type="button" onClick={onDash}>
          <strong>Lightfall Dash</strong>
          <span>Side-scrolling campaign, 3 stages and a guardian</span>
        </button>
      )}
      {onRace && (
        <button type="button" onClick={onRace}>
          <strong>Skyline Sprint</strong>
          <span>Slipjack race, 3 laps, parts for the forge</span>
        </button>
      )}
      {onSpace && (
        <button type="button" onClick={onSpace}>
          <strong>Corona Reach</strong>
          <span>Fly the Halcyon: contracts, mining, salvage, raiders, parts for the forge</span>
        </button>
      )}
    </div>
  );
}

export default function Hub({ archiveReturn, titan, presets, onTitan, onReplay, engine, operators, selectedId, onProgress, onStory, onSkirmish, onHangar, onRace, onSpace, onDash, onWeekly, onStrike, onOnline, onLeave }) {
  const viewRef = useRef(null);
  const pointers = useRef(new Map());
  const [near, setNear] = useState(null);
  const [panel,setPanel]=useState(()=>{
    const station=new URLSearchParams(window.location.search).get('station');
    return archiveReturn?'archive':['prime','archive','dock','dial'].includes(station)?station:null;
  });
  const [progress, setProgress] = useState(() => loadProgress());
  const [peers, setPeers] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [outbox, setOutbox] = useState([]);
  const [link, setLink] = useState('connecting');
  const [stick, setStick] = useState(null);

  const refresh = useCallback(
    (data) => {
      const next = data || loadProgress();
      setProgress(next);
      onProgress?.(next);
    },
    [onProgress]
  );

  // A craft, equip or trade that went through: refresh and give it a confirm sound.
  const changed = useCallback(
    (data) => {
      viewRef.current?.ui?.('confirm');
      refresh(data);
    },
    [refresh]
  );
  const [found,setFound]=useState('');
  const notify=useRef(null);
  /** @type {import('react').MutableRefObject<(id:string)=>void>} */
  const find=useRef(()=>{});
  find.current=id=>{
    const past=loadProgress(), next=recoverMark(past,id);
    if(next===past)return;
    changed(saveProgress(next));
    void flushSave();
    setFound(MARKS.find(m=>m.id===id).name+'  /  +'+(next.parts-partsOf(past))+' parts');
    clearTimeout(notify.current);
    notify.current=setTimeout(()=>setFound(''),3800);
  };
  const closePanel = () => {
    viewRef.current?.ui?.('close');
    setPanel(null);
  };

  const applyEntries = useCallback(
    (entries) => {
      if (!entries?.length) return;
      const current = loadProgress();
      const next = applyLedger(current, entries);
      if (next !== current) refresh(saveProgress(next));
    },
    [refresh]
  );

  useEffect(() => {
    if (!engine) return undefined;
    const initial=loadProgress();
    const view = mountHub(engine, { onNear: setNear, tuning: initial.reach?.tuning,
      progress:initial,config:engine.settings?.titanLoadout,onFind:id=>find.current(id) });
    viewRef.current = view;
    if(panel)view.visit(panel);
    return () => {
      clearTimeout(notify.current);
      view.dispose();
      viewRef.current = null;
      hubCall('hubLeave').catch(() => {});
    };
  }, [engine]);

  // Presence, offers and settled trades, every few seconds while the deck is on screen.
  const ping = useCallback(async () => {
    const view = viewRef.current;
    if (!view || document.hidden) return;
    try {
      const res = await hubCall('hubPing', { pos: view.pose(), op: selectedId, seen: loadProgress().ledgerSeen || 0 });
      view.setPeers(res.players || []);
      setPeers(res.players || []);
      setInbox(res.inbox || []);
      setOutbox(res.outbox || []);
      applyEntries(res.ledger);
      setLink('ok');
    } catch (err) {
      setLink(/unknown action/i.test(err?.message || '') ? 'notlive' : 'offline');
    }
  }, [selectedId, applyEntries]);

  useEffect(() => {
    ping();
    const id = setInterval(ping, PING_MS);
    return () => clearInterval(id);
  }, [ping]);

  // Keyboard: WASD or arrows to walk, E to use the kiosk you face, Esc to close.
  useEffect(() => {
    const keys = new Set();
    const sync = () => {
      const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const z = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
      viewRef.current?.setMove(x, z);
    };
    const down = (e) => {
      if (e.target?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') closePanel();
      else if(panel) return;
      else if (k === 'e' && viewRef.current?.near()) setPanel(viewRef.current.near());
      else {
        keys.add(k);
        sync();
      }
    };
    const up = (e) => {
      keys.delete(e.key.toLowerCase());
      sync();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      viewRef.current?.setMove(0,0);
    };
  }, [panel]);

  // Touch: left side is a move stick, right side drags the view. Mouse drag looks around.
  const onDown = (e) => {
    if (panel) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const left = e.pointerType !== 'mouse' && e.clientX < window.innerWidth * 0.45;
    pointers.current.set(e.pointerId, { kind: left ? 'stick' : 'look', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
    if (left) setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const onMove = (e) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    if (p.kind === 'look') {
      viewRef.current?.look((e.clientX - p.x) * 0.0052, (e.clientY - p.y) * 0.0052);
    } else {
      const dx = Math.max(-56, Math.min(56, e.clientX - p.x0));
      const dy = Math.max(-56, Math.min(56, e.clientY - p.y0));
      viewRef.current?.setMove(dx / 56, -dy / 56);
      setStick({ x: p.x0, y: p.y0, dx, dy });
    }
    p.x = e.clientX;
    p.y = e.clientY;
  };
  const onUp = (e) => {
    const p = pointers.current.get(e.pointerId);
    pointers.current.delete(e.pointerId);
    if (p?.kind === 'stick') {
      viewRef.current?.setMove(0, 0);
      setStick(null);
    }
  };

  const openPanel = (id) => {
    viewRef.current?.setMove(0, 0);
    pointers.current.clear();
    setStick(null);
    viewRef.current?.ui?.('open');
    setPanel(id);
  };

  const kiosk = panel === 'prime' ? PRIME_STATION : KIOSKS.find((k) => k.id === panel);
  const nearKiosk = KIOSKS.find((k) => k.id === near);
  const parts = partsOf(progress);
  const status =
    link === 'ok' ? `${peers.length + 1} on deck` : link === 'notlive' ? 'Solo preview' : link === 'offline' ? 'Reconnecting' : 'Connecting';

  return (
    <div className="hub-root">
      <div className="hub-touch" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      {stick && (
        <div className="hub-stick" style={{ left: stick.x, top: stick.y }}>
          <div style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      )}

      <header className="hub-top">
        <button type="button" className="hub-icon" onClick={onLeave} aria-label="Leave the deck">
          <ArrowLeft size={16} />
        </button>
        <div className="hub-title">
          <strong>Meridian Deck</strong>
          <span>
            {status} · {parts} parts · {discovered(progress).length}/14 clues
            {inbox.length ? ` · ${inbox.length} offer${inbox.length > 1 ? 's' : ''}` : ''}
          </span>
        </div>
        <HubMusic />
      </header>

      <nav className="hub-quick">
        {KIOSKS.map((k) => (
          <button key={k.id} type="button" style={{ '--accent': hexColor(k.color) }} onClick={() => {viewRef.current?.visit(k.id);openPanel(k.id);}}>
            {k.name}
            {k.id === 'exchange' && inbox.length ? <i>{inbox.length}</i> : null}
          </button>
        ))}
      </nav>

      {found&&!panel&&<div role="status" className="hub-discovery">{found}</div>}
      {!panel && nearKiosk && (
        <button type="button" className="hub-use" onClick={() => openPanel(nearKiosk.id)}>
          Open {nearKiosk.name} <span>{nearKiosk.line}</span>
        </button>
      )}
      {!panel && !nearKiosk && <p className="hub-help">WASD or left thumb to walk · Drag to look · Find the gold fares</p>}

      {kiosk && (
        <section data-station={panel} className="hub-sheet" style={{ '--accent': hexColor(kiosk.color) }}>
          <div className="hub-sheet-head">
            <div>
              <h2>{kiosk.name}</h2>
              <p>{kiosk.line}</p>
            </div>
            <button type="button" onClick={closePanel}>Close</button>
          </div>
          <div className="hub-sheet-body">
            {panel==='dock'&&<TitanHangar featured startOpen value={titan} presets={presets} onChange={c=>{onTitan(c);viewRef.current?.refit(c);}}/>}
            {(panel==='archive'||panel==='dial')&&<TowerArchive key={panel} dial={panel==='dial'} progress={progress}
              onChange={changed} onStory={onStory} onReplay={onReplay}/>}
            {panel === 'vault' && <VaultPanel progress={progress} operators={operators} onChange={changed} />}
            {panel === 'armory' && <ArmoryPanel progress={progress} operators={operators} selectedId={selectedId} onChange={changed} />}
            {panel === 'forge' && <>
              <button className="prime-forge-open" type="button" onClick={() => openPanel('prime')}>GlyphBot Prime card · Upgrades</button>
              <ForgePanel progress={progress} operators={operators} onChange={changed} />
            </>}
            {panel === 'prime' && <>
              <PrimeForge progress={progress} onChange={changed} />
              <button className="prime-forge-open" type="button" onClick={() => openPanel('forge')}>Back to Forge</button>
            </>}
            {panel === 'exchange' && (
              <ExchangePanel
                link={link}
                peers={peers}
                inbox={inbox}
                outbox={outbox}
                progress={progress}
                operators={operators}
                onLedger={applyEntries}
                onRefresh={ping}
              />
            )}
            {panel === 'gate' && (
              <GatePanel
                progress={progress}
                onStory={onStory}
                onSkirmish={onSkirmish}
                onHangar={onHangar}
                onRace={onRace}
                onSpace={onSpace}
                onDash={onDash}
                onWeekly={onWeekly}
                onStrike={onStrike}
                onOnline={onOnline}
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
