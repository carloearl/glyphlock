import { useEffect, useRef, useState } from 'react';
import { STRIKES } from '@/game/strikes';
import { MAX_PLAYERS, OnlineSession, PVP_TARGET } from '@/game/online/session';

/*
 * Online at the Launch Gate: make a room or join one with its 4-letter code, see who is in,
 * and (for whoever made the room) pick a co-op strike or 3v3 and start.
 */

export default function OnlinePanel({ onStart, onBack }) {
  const [session, setSession] = useState(null);
  const [, setTick] = useState(0);
  const [kind, setKind] = useState('coop');
  const [strikeId, setStrikeId] = useState(STRIKES[0]?.id || 'relay');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const handedOff = useRef(false);
  const live = useRef(null);

  // Leaving the panel before the match starts closes the room.
  useEffect(
    () => () => {
      if (live.current && !handedOff.current) live.current.leave().catch(() => {});
    },
    []
  );

  const open = async (create) => {
    setBusy(true);
    setError('');
    try {
      const s = await OnlineSession.open({ code, create, kind, strikeId, onChange: () => setTick((n) => n + 1) });
      s.onStart = (started) => {
        handedOff.current = true;
        onStart?.(started);
      };
      live.current = s;
      setSession(s);
    } catch (err) {
      setError(err?.message || 'Could not reach the online server.');
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    const s = live.current;
    live.current = null;
    setSession(null);
    if (s) await s.leave().catch(() => {});
  };

  if (!session) {
    return (
      <div className="hub-weekly hub-online">
        <div className="hub-weekly-head">
          <strong>Online</strong>
          <span>with other players</span>
        </div>
        <div className="hub-online-kinds">
          <button type="button" className={kind === 'coop' ? 'on' : ''} onClick={() => setKind('coop')}>
            <b>Co-op strike</b>
            <small>2 or 3 players against the strike</small>
          </button>
          <button type="button" className={kind === 'pvp' ? 'on' : ''} onClick={() => setKind('pvp')}>
            <b>3v3</b>
            <small>Two teams, first to {PVP_TARGET} takedowns</small>
          </button>
        </div>
        {kind === 'coop' && (
          <div className="hub-online-strikes">
            {STRIKES.map((s) => (
              <button key={s.id} type="button" className={strikeId === s.id ? 'on' : ''} onClick={() => setStrikeId(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        )}
        <div className="hub-weekly-actions">
          <button type="button" className="primary" disabled={busy} onClick={() => open(true)}>
            {busy ? 'Connecting...' : 'Make a room'}
          </button>
        </div>
        <div className="hub-online-join">
          <input
            value={code}
            onChange={(ev) => setCode(ev.target.value.toUpperCase().slice(0, 4))}
            placeholder="CODE"
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            aria-label="Room code"
          />
          <button type="button" disabled={busy || code.length !== 4} onClick={() => open(false)}>
            Join
          </button>
        </div>
        {error && <p className="hub-online-error">{error}</p>}
        <p className="hub-weekly-note">Phones link straight to each other once you are in a room.</p>
        <div className="hub-weekly-actions">
          <button type="button" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    );
  }

  const host = session.isHost;
  const roster = session.roster;
  const max = MAX_PLAYERS[session.kind];
  const strike = STRIKES.find((s) => s.id === session.strikeId);
  const need = session.kind === 'pvp' ? 2 : 1;
  return (
    <div className="hub-weekly hub-online">
      <div className="hub-weekly-head">
        <strong>Room {session.code}</strong>
        <span>{session.kind === 'pvp' ? '3v3' : `Co-op · ${strike?.name || 'Strike'}`}</span>
      </div>
      <p className="hub-weekly-line">Share the code {session.code} so friends can join from their Launch Gate.</p>
      {host && (
        <div className="hub-online-kinds">
          <button type="button" className={session.kind === 'coop' ? 'on' : ''} onClick={() => session.choose('coop')}>
            <b>Co-op strike</b>
          </button>
          <button type="button" className={session.kind === 'pvp' ? 'on' : ''} onClick={() => session.choose('pvp')}>
            <b>3v3</b>
          </button>
        </div>
      )}
      {host && session.kind === 'coop' && (
        <div className="hub-online-strikes">
          {STRIKES.map((s) => (
            <button key={s.id} type="button" className={session.strikeId === s.id ? 'on' : ''} onClick={() => session.choose('coop', s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <h3>
        Players {roster.length}/{max}
      </h3>
      <ul className="hub-weekly-board">
        {roster.map((m, i) => (
          <li key={m.id} className={m.id === session.me.id ? 'me' : ''}>
            <span>{i + 1}</span>
            <span>{m.name}</span>
            <em>{m.host ? 'Host' : ''}</em>
            <em>{session.kind === 'pvp' ? (i % 2 === 0 ? 'Blue' : 'Ember') : ''}</em>
          </li>
        ))}
      </ul>
      {roster.length > max && <p className="hub-online-error">Too many players for this mode.</p>}
      <div className="hub-weekly-actions">
        <button type="button" onClick={leave}>
          Leave
        </button>
        {host ? (
          <button type="button" className="primary" disabled={!session.canStart()} onClick={() => session.start()}>
            {roster.length < need ? `Need ${need - roster.length} more` : 'Start'}
          </button>
        ) : (
          <button type="button" disabled>
            Waiting for host
          </button>
        )}
      </div>
    </div>
  );
}
