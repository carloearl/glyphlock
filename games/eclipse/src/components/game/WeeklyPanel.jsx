import { useEffect, useMemo, useState } from 'react';
import { hubCall } from '@/lib/eclipseAccount';
import { weeklyConfig } from '@/game/weekly';

/*
 * Eclipse Run, the weekly hard run, as it shows at the Launch Gate: this week's start world
 * and twists, your best score this week, and the board of everyone's best.
 */

function timeLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'ending now';
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  if (h >= 1) return `${h} h left`;
  return `${Math.max(1, Math.floor(ms / 60000))} min left`;
}

export default function WeeklyPanel({ progress, onDeploy, onBack }) {
  const cfg = useMemo(() => weeklyConfig(), []);
  const [board, setBoard] = useState(null);
  const [note, setNote] = useState('Loading the board');
  const mine = progress?.weekly && progress.weekly.week === cfg.week ? progress.weekly : null;

  useEffect(() => {
    let live = true;
    hubCall('weeklyBoard')
      .then((res) => {
        if (!live) return;
        setBoard(res?.board || []);
        setNote('');
      })
      .catch((err) => {
        if (!live) return;
        setNote(/unknown action/i.test(err?.message || '') ? 'The shared board opens when this update goes live. Your best is still kept.' : 'The board is out of reach right now.');
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="hub-weekly">
      <div className="hub-weekly-head">
        <strong>Eclipse Run · {cfg.week}</strong>
        <span>{timeLeft(cfg.ends)}</span>
      </div>
      <p className="hub-weekly-line">
        Same start and twists for everyone this week. One life: no Eclipse Cores, no Last Light. Starts in {cfg.world}.
      </p>
      <ul className="hub-weekly-twists">
        {cfg.twists.map((t) => (
          <li key={t.id}>
            <b>{t.name}</b> {t.line}
          </li>
        ))}
      </ul>
      <p className="hub-weekly-best">
        {mine ? `Your best this week: ${mine.best.toLocaleString()} (wave ${mine.wave})` : 'No run yet this week.'}
      </p>
      <div className="hub-weekly-actions">
        <button type="button" className="primary" onClick={() => onDeploy?.(cfg)}>
          Deploy
        </button>
        <button type="button" onClick={onBack}>
          Back
        </button>
      </div>
      <h3>This week's board</h3>
      {note && <p className="hub-weekly-note">{note}</p>}
      {board && !board.length && <p className="hub-weekly-note">Nobody has posted a score yet.</p>}
      {board && board.length > 0 && (
        <ol className="hub-weekly-board">
          {board.map((row, i) => (
            <li key={row.id || i} className={row.me ? 'me' : ''}>
              <span>{i + 1}</span>
              <b>{row.name}</b>
              <em>{(row.best || 0).toLocaleString()}</em>
              <small>wave {row.wave || 0}</small>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
