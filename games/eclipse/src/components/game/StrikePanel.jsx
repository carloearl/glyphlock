import { STRIKES } from '@/game/strikes';
import { worldFor } from '@/game/campaign';

/*
 * Strikes at the Launch Gate: three missions you run with Rill (medic) and Tovan (shield)
 * as AI teammates. Shows your clears and best score for each.
 */

export default function StrikePanel({ progress, onDeploy, onBack }) {
  const records = progress?.strikes || {};
  return (
    <div className="hub-weekly hub-strikes">
      <div className="hub-weekly-head">
        <strong>Strikes</strong>
        <span>with Rill and Tovan</span>
      </div>
      <p className="hub-weekly-line">
        Rill heals you when you drop low and Tovan throws up a barrier when you get swarmed. If one goes down, stand next to them to bring them back. Foes are tougher here, and the first clear of each strike drops gear.
      </p>
      <ul className="hub-strike-list">
        {STRIKES.map((s) => {
          const rec = records[s.id];
          return (
            <li key={s.id}>
              <div>
                <b>{s.name}</b>
                <small>{worldFor(s.level)?.name || `Level ${s.level}`}</small>
                <p>{s.line}</p>
                <em>
                  {rec?.clears
                    ? `Cleared ${rec.clears}x · best ${(rec.best || 0).toLocaleString()} · ${s.parts} parts a clear`
                    : `First clear: ${s.floor === 'mythic' ? 'mythic' : 'rare'} or better gear and ${s.parts} parts`}
                </em>
              </div>
              <button type="button" className="primary" onClick={() => onDeploy?.(s.id)}>
                Launch
              </button>
            </li>
          );
        })}
      </ul>
      <div className="hub-weekly-actions">
        <button type="button" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}
