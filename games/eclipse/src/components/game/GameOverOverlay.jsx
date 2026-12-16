import GearList from './GearList';
import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { loadProfile, saveProfile } from '@/lib/playerProfile';
import { getPlayerState } from '@/lib/eclipseAccount';
import { worldFor } from '@/game/campaign';
import { strikeById } from '@/game/strikes';

function RewardCard({ reward, accent }) {
  if (!reward) return null;
  const pct = Math.min(100, Math.round((reward.xp / Math.max(1, reward.xpNext)) * 100));
  return (
    <div className="mt-4 rounded-2xl border bg-white/[0.03] p-4" style={{ borderColor: `${accent}55` }}>
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/45">Saved to your profile</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
          +{reward.xpGained.toLocaleString()} XP
        </p>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="font-heading text-lg font-bold uppercase" style={{ color: accent }}>
          Level {reward.level}
        </span>
        {reward.levelsGained > 0 && (
          <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-white">
            Level up · {reward.points} power point{reward.points === 1 ? '' : 's'} to spend
          </span>
        )}
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: accent }} />
      </div>
      {reward.drops?.length > 0 && (
        <div className="mt-3 space-y-1">
          <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-white/40">Final drops, added to your armory</p>
          {reward.drops.map((item) => (
            <div key={item.id} className="flex items-center gap-2 rounded-md bg-black/30 px-2 py-1.5">
              <span className="h-6 w-1 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-heading text-[11px] font-semibold uppercase" style={{ color: item.color }}>
                  {item.name} · {item.rarityName} {item.slotName}
                </span>
                <span className="block truncate text-[10px] text-white/50">{item.perks.map((p) => p.text).join(' · ')}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      {reward.kept > 0 && <p className="mt-2 text-[10px] text-white/45">Gear you were wearing at the end was kept too.</p>}
    </div>
  );
}

export default function GameOverOverlay({ result, reward, onRedeploy, onQuit, onLoadout, onLiveMatch, campaign = null, onMission }) {
  const accent = result.operator?.accent || '#ffb254';
  const training = Boolean(result.training);
  const mission = result.mode === 'mission';
  const won = mission && result.missionDone;
  const cleared = result.levelsCleared || 0;
  // After a won mission, offer the next one if a run has unlocked it.
  const nextMission = won && campaign && (result.missionLevel || 1) < (campaign.levelsCleared || 0) ? (result.missionLevel || 1) + 1 : null;
  let kicker = 'Shield depleted';
  let title = 'Run over';
  if (training) {
    kicker = 'All 8 drills passed';
    title = 'Training complete';
  } else if (result.strike) {
    kicker = `Strike · ${strikeById(result.strike)?.name || 'Strike'}`;
    title = won ? 'Strike cleared' : 'Strike failed';
  } else if (won) {
    kicker = `${result.worldName || 'World'} secured`;
    title = `Mission ${result.missionLevel} complete`;
  } else if (mission) {
    title = `Mission ${result.missionLevel} failed`;
  } else if (result.weekly) {
    kicker = `Eclipse Run · ${result.weekly}`;
    title = result.weeklyNew ? 'New weekly best' : 'Run over';
  }
  const [name, setName] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(loadProfile().callsign || getPlayerState().player?.name || '');
  }, []);

  const submit = async () => {
    const callsign = (name.trim() || 'Anonymous').slice(0, 20);
    setStatus('saving');
    setError('');
    try {
      await base44.entities.Score.create({
        player_name: callsign,
        score: result.score,
        wave: result.wave,
        kills: result.kills,
        accuracy: result.accuracy,
        duration_seconds: result.elapsed,
        mode: 'survival',
      });
      saveProfile({ callsign });
      setStatus('saved');
    } catch (err) {
      setStatus('error');
      setError(err?.message || 'Could not save this run.');
    }
  };

  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-[#04060b]/90 px-6 py-8 backdrop-blur-md">
      <div className="mx-auto w-full max-w-sm">
        <p className={`font-mono text-[10px] uppercase tracking-[0.34em] ${training || won ? 'text-emerald-300' : 'text-red-400/80'}`}>
          {kicker}
        </p>
        <h2 className="mt-3 font-heading text-4xl font-bold uppercase leading-none tracking-[0.02em] text-white">
          {title}
        </h2>
        {!training && (
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">
            {mission
              ? `${result.worldName || ''} · wave ${Math.min(result.levelWave || 1, result.levelWaves || 6)} of ${result.levelWaves || 6}`
              : `Reached level ${result.levelNum || 1}, ${result.worldName || ''} · wave ${result.levelWave || 1} of ${result.levelWaves || 6}`}
          </p>
        )}
        {!training && !mission && cleared > 0 && (
          <p className="mt-2 rounded-xl border border-emerald-300/25 bg-emerald-300/[0.06] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-200">
            {cleared === 1 ? 'Mission 1 unlocked' : `Missions 1 to ${cleared} unlocked`} · {worldFor(cleared).name}
          </p>
        )}

        <RewardCard reward={reward} accent={accent} />

        {training && (
          <div className="mt-5 space-y-2">
            <button
              type="button"
              onClick={onLiveMatch}
              className="w-full rounded-full py-3.5 font-heading text-xs font-bold uppercase tracking-[0.26em] text-[#0a0a0a] active:scale-[0.98]"
              style={{ backgroundColor: accent }}
            >
              Start a live match
            </button>
            <button
              type="button"
              onClick={onLoadout}
              className="w-full rounded-full border border-white/15 py-3 font-heading text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70"
            >
              Upgrade powers and loadout
            </button>
            <button type="button" onClick={onQuit} className="w-full py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              Return to deck
            </button>
          </div>
        )}

        {!training && (
        <>
        <div className="mt-7 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">Final score</p>
          <p className="mt-1 font-mono text-4xl leading-none text-[#ffb254]">{result.score.toLocaleString()}</p>
          {result.weekly && (
            <p className="mt-2 text-[11px] text-white/60">
              {result.weeklyNew ? 'Posted to this week\'s board.' : `Your best this week is ${Number(result.weeklyBest || 0).toLocaleString()}.`}
            </p>
          )}
          {result.strikeReward && (
            <p className="mt-2 text-[11px] text-[#9fe3ff]">
              {result.strikeReward.cleared
                ? `+${result.strikeReward.parts} forge parts${
                    result.strikeReward.item
                      ? result.strikeReward.item.scrapped
                        ? '. Armory full, so the first-clear gear was broken down.'
                        : `. First clear: ${result.strikeReward.item.name} sent to your armory.`
                      : '.'
                  }`
                : 'Clear the Warden with your team to earn the strike rewards.'}
            </p>
          )}

          <dl className="mt-5 grid grid-cols-4 gap-x-2 gap-y-3 border-t border-white/[0.07] pt-4 text-center">
            {[
              { label: 'Wave', value: result.wave },
              { label: 'Kills', value: result.kills },
              { label: 'Acc', value: `${result.accuracy}%` },
              { label: 'Time', value: `${result.elapsed}s` },
              { label: 'Chain', value: result.bestCombo ?? 0 },
              { label: 'Core', value: result.crits ?? 0 },
              { label: 'Augs', value: result.upgrades?.reduce((sum, u) => sum + u.level, 0) ?? 0 },
              { label: 'Goals', value: result.objectivesDone ?? 0 },
            ].map((item) => (
              <div key={item.label}>
                <dd className="font-mono text-sm text-white">{item.value}</dd>
                <dt className="mt-1 font-mono text-[8px] uppercase tracking-[0.16em] text-white/30">{item.label}</dt>
              </div>
            ))}
          </dl>

          {result.gear?.some((slot) => slot.name) && (
            <div className="mt-4 border-t border-white/[0.07] pt-4">
              <GearList gear={result.gear} compact />
            </div>
          )}

          {result.upgrades?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.07] pt-4">
              {result.upgrades.map((u) => (
                <span
                  key={u.id}
                  className="rounded-full border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/55"
                >
                  {u.name}
                  {u.level > 1 ? ` ×${u.level}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        {status === 'saved' ? (
          <p className="mt-6 rounded-xl border border-[#ffb254]/25 bg-[#ffb254]/[0.06] px-4 py-3 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-[#ffb254]">
            Run logged to the board
          </p>
        ) : (
          <div className="mt-6">
            <label htmlFor="callsign" className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">
              Callsign
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="callsign"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 20))}
                placeholder="Anonymous"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-3 font-heading text-sm uppercase tracking-[0.16em] text-white placeholder:text-white/25 focus:border-[#ffb254]/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={submit}
                disabled={status === 'saving'}
                className="rounded-xl bg-[#ffb254] px-4 font-heading text-[10px] font-bold uppercase tracking-[0.18em] text-[#0a0a0a] transition hover:bg-[#ffc477] disabled:opacity-60"
              >
                {status === 'saving' ? 'Saving' : 'Log run'}
              </button>
            </div>
            {status === 'error' && <p className="mt-2 text-xs text-red-400">{error}</p>}
          </div>
        )}

        <button
          type="button"
          onClick={onLoadout}
          className="mt-5 w-full rounded-full border py-3 font-heading text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80"
          style={{ borderColor: `${accent}88` }}
        >
          Upgrade powers and loadout
        </button>
        {nextMission && onMission && (
          <button
            type="button"
            onClick={() => onMission(nextMission)}
            className="mt-2 w-full rounded-full py-3.5 font-heading text-xs font-bold uppercase tracking-[0.26em] text-[#0a0a0a] active:scale-[0.98]"
            style={{ backgroundColor: accent }}
          >
            Next: mission {nextMission}
          </button>
        )}
        <button
          type="button"
          onClick={onRedeploy}
          className="mt-2 w-full rounded-full bg-white/10 py-3.5 font-heading text-xs font-bold uppercase tracking-[0.26em] text-white transition hover:bg-white/15 active:scale-[0.98]"
        >
          {mission ? (won ? 'Play this mission again' : 'Retry mission') : 'Redeploy'}
        </button>
        {mission && onLiveMatch && (
          <button
            type="button"
            onClick={onLiveMatch}
            className="mt-2 w-full rounded-full border border-white/12 py-3 font-heading text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70"
          >
            Start a full run
          </button>
        )}
        <button
          type="button"
          onClick={onQuit}
          className="mt-2 w-full rounded-full border border-white/12 py-3.5 font-heading text-xs font-semibold uppercase tracking-[0.26em] text-white/55 transition hover:border-white/25 hover:text-white"
        >
          Return to deck
        </button>
        </>
        )}
      </div>
    </div>
  );
}