import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Crosshair, HeartPulse, Shield, Swords } from 'lucide-react';
import { getData, setData, flushSave } from '@/lib/eclipseAccount';
import { mountPartyField } from '@/game/party/field';
import {
  CHAPTERS,
  CREW,
  SEATS,
  SKILLS,
  actionsFor,
  chapterFor,
  commandFor,
  currentUnit,
  intentTargets,
  partyRank,
  targetsFor,
} from '@/game/party/rules.mjs';
import {
  enterEncounter,
  enterOperation,
  newExpedition,
  returnToCamp,
  rewards,
  takeTurn,
  train,
} from '@/game/party/expedition.mjs';
import StoryScene from './StoryScene';
import CutscenePlayer from './CutscenePlayer';
import { seen } from '@/game/cutscenes';

const CHAPTER_FILMS = {
  noon: ['intro'],
  ledger: ['fall-valley', 'enter-ashfall'],
  archive: ['fall-ashfall', 'enter-frost'],
  hatch: ['fall-frost', 'enter-mire'],
  crown: ['fall-mire', 'ninth-carriage', 'enter-dunes'],
  home: ['fall-dunes'],
};
import { COMPANIONS, companionMove } from '@/game/party/companions.mjs';
import { CASES } from '@/game/story/signals.mjs';
import { advanceReel, dueReel, REELS, FIELD_JOBS } from '@/game/story/chapters.mjs';
import { DOCTRINES, fitDoctrine, OBJECTIVES, objectiveAt, operationAt } from '@/game/story/operations.mjs';
import { loadProgress, saveProgress } from '@/game/progression';
import { primeBonus } from '@/game/eclipsePrime.mjs';
import { applyStoryWin, fieldLink } from '@/game/sharedProgress';
import './party.css';

const ICONS = { pilot: Crosshair, rill: HeartPulse, tovan: Shield };
const nameOf = (u) => (u.id === 'rill' ? 'Rill' : u.id === 'tovan' ? 'Tovan' : u.name);
const moveHint = {
  strike: 'Damage',
  guard: 'Defend',
  tag: 'Mark',
  breach: 'Detonate',
  mend: 'Heal',
  revive: 'Revive',
  surge: 'Heal all',
  intercept: 'Cover crew',
  disrupt: 'Interrupt',
  link: 'Titan support',
};
const intentName = { shot: 'Shot', heavy: 'Charged hit', sweep: 'Party sweep' };
function IdIcon({ id }) {
  const Icon = ICONS[id] || Swords;
  return <Icon size={16} aria-hidden="true" />;
}
function uid() {
  return crypto.randomUUID();
}
function Meter({ value, max, color }) {
  return (
    <span className="pe-meter" aria-hidden="true">
      <i style={{ width: (100 * value) / max + '%', background: color }} />
    </span>
  );
}

export default function PartyExpedition({ engine, operator, onLeave, onFieldJob }) {
  const [save, setSave] = useState(() => getData('progress')?.partyExpedition || newExpedition());
  const latest = useRef(save),
    field = useRef(null),
    busy = useRef(false);
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState('');
  const [training, setTraining] = useState(false);
  const [replay, setReplay] = useState(null);
  const [closedFilmChapter, setClosedFilmChapter] = useState(null);
  const [intel, setIntel] = useState(false);
  // What the shooter operator brings in, and what the last story win sent back to the shooter.
  const link = useMemo(() => fieldLink(loadProgress(), operator?.id), [operator?.id, save]);
  const [linkWin, setLinkWin] = useState(null);
  // Solo play: Rill and Tovan pick their own moves unless the player switches to full command.
  const [npcCrew, setNpcCrew] = useState(() => getData('settings')?.partyNpcCrew !== false);
  const toggleCrew = () => {
    const next = !npcCrew;
    setNpcCrew(next);
    setSelection(null);
    setData('settings', { ...(getData('settings') || {}), partyNpcCrew: next });
  };
  const reel = replay ? REELS.find((r) => r.id === replay.id) : dueReel(save);
  const sceneActive = Boolean(reel);
  const op =
    (!save.battle && save.cleared === 10) || save.battle?.operation
      ? operationAt(save.battle?.operation || (save.operations || 0) + 1)
      : null;
  const supported = save?.version === 1;
  const battle = supported ? save.battle : null;
  const stage = battle?.stage ?? op?.stage ?? Math.min(save.cleared || 0, CHAPTERS.length * 2 - 1);
  const chapter = chapterFor(stage),
    boss = stage % 2 === 1,
    rank = partyRank(save.xp || 0);
  const finished = save.cleared === CHAPTERS.length * 2 && !battle;
  const combat = battle?.status === 'active',
    actor = combat ? currentUnit(battle) : null;
  const npcMove = combat && npcCrew && actor && COMPANIONS.includes(actor.id) ? companionMove(battle, actor.id) : null;
  const npcActing = Boolean(npcMove);
  const allies = battle?.units.filter((u) => u.side === 'crew') || [];
  const foes = battle?.units.filter((u) => u.side === 'foe') || [];
  const onExit = () => {
    flushSave();
    onLeave();
  };
  useEffect(() => {
    if (!supported || sceneActive) return;
    const view = mountPartyField(engine);
    field.current = view;
    view.sync(latest.current);
    return () => {
      field.current = null;
      view.dispose();
    };
  }, [engine, supported, sceneActive]);
  useEffect(() => {
    field.current?.sync(save);
  }, [save, sceneActive]);
  const commit = useCallback((transition) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const before = latest.current,
        next = transition(before);
      if (next === before) return;
      latest.current = next;
      setData('progress', { ...(getData('progress') || {}), partyExpedition: next });
      const firstWin = next.cleared > (before.cleared || 0) || (next.operations || 0) > (before.operations || 0);
      if (firstWin && next.battle?.status === 'won') {
        const won = next.battle;
        const credit = applyStoryWin(loadProgress(), {
          stage: won.stage,
          boss: !won.operation && won.stage % 2 === 1,
          operation: Boolean(won.operation),
        });
        saveProgress(credit.data);
        setLinkWin({ parts: credit.parts, item: credit.item });
      } else if (!next.battle) setLinkWin(null);
      setSave(next);
      setSelection(null);
      setError('');
      void flushSave();
    } catch (err) {
      setError(err.message);
    } finally {
      busy.current = false;
    }
  }, []);
  useEffect(() => {
    if (!actor || actor.side !== 'foe') return;
    let timer;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(() => {
        const cmd = commandFor(battle, 'intent', actor.intent.target, 'director-' + battle.revision);
        commit((p) =>
          p.battle?.revision === battle.revision && p.battle.id === battle.id
            ? takeTurn(p, cmd, 'director')
            : p,
        );
      }, 900);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [actor, battle, commit]);
  useEffect(() => {
    if (!npcActing) return;
    let timer;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(() => {
        const move = companionMove(battle, actor.id);
        if (!move) return;
        const cmd = commandFor(battle, move.skill, move.target, 'crew-' + actor.id + '-' + battle.revision);
        commit((p) =>
          p.battle?.revision === battle.revision && p.battle.id === battle.id
            ? takeTurn(p, cmd, actor.id)
            : p,
        );
      }, 1000);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [npcActing, actor, battle, commit]);
  function issue(skill, target) {
    if (!actor || actor.side !== 'crew' || npcActing) return;
    const cmd = commandFor(battle, skill, target, uid());
    commit((p) =>
      p.battle?.id === battle.id && p.battle.revision === battle.revision ? takeTurn(p, cmd, actor.id) : p,
    );
  }
  if (!supported)
    return (
      <section className="pe">
        <div className="pe-panel">
          <p>This expedition needs a newer game build.</p>
          <button onClick={onExit}>Return to deployment</button>
        </div>
      </section>
    );
  function choose(skill) {
    const targets = targetsFor(battle, actor.id, skill);
    if (targets.length === 1) issue(skill, targets[0].id);
    else setSelection(skill);
  }
  if (reel) {
    const step = replay?.step ?? (save.story?.reel === reel.id ? save.story.step : 0);
    const atFilmCue = step === (reel.id === 'noon' ? 3 : 0);
    const films = !replay && atFilmCue && closedFilmChapter !== reel.id
      ? (CHAPTER_FILMS[reel.id] || []).filter(id => !seen(id)) : [];
    if (films.length) {
      return <CutscenePlayer key={reel.id} ids={films} onDone={() => setClosedFilmChapter(reel.id)} />;
    }
    function advance(stepIndex, answer) {
      if (replay) {
        if (stepIndex + 1 >= reel.beats.length) setReplay(null);
        else
          setReplay({
            ...replay,
            step: stepIndex + 1,
            choice: reel.beats[stepIndex].task === 'choice' ? answer : replay.choice,
          });
      } else commit((p) => advanceReel(p, reel.id, stepIndex, answer));
    }
    return (
      <StoryScene
        key={reel.id}
        engine={engine}
        reel={reel}
        step={step}
        choice={replay?.choice || save.story?.choice}
        onAdvance={advance}
        onExit={replay ? () => setReplay(null) : onExit}
      />
    );
  }
  const objective = OBJECTIVES[battle?.objective?.kind || op?.type || objectiveAt(stage)];
  const mission = boss ? chapter.boss : chapter.foe;
  return (
    <section
      className={'pe ' + (combat ? 'pe-fight' : 'pe-camp')}
      data-intel={intel ? 'open' : 'closed'}
      aria-label="Party Expedition"
    >
      <header className="pe-head">
        <button className="pe-back" onClick={onExit} aria-label="Return to deployment">
          <ArrowLeft size={18} />
        </button>
        <div>
          <span className="pe-kicker">
            {chapter.place} · Chapter {Math.floor(stage / 2) + 1}
          </span>
          <h1>{chapter.title}</h1>
        </div>
        {combat && (
          <button className="pe-inspect" aria-expanded={intel} onClick={() => setIntel(!intel)}>
            {intel ? 'Close intel' : 'Crew intel'}
          </button>
        )}
        {combat && (
          <button className="pe-inspect" aria-pressed={npcCrew} onClick={toggleCrew}>
            {npcCrew ? 'Crew: auto' : 'Crew: you'}
          </button>
        )}
        <div className="pe-rank">
          Rank <b>{rank}</b>
        </div>
      </header>
      {!battle && (
        <div className="pe-campbody">
          <article className="pe-panel">
            <span className="pe-kicker">
              {finished
                ? 'After the return · Dispatch ' + op.serial
                : boss
                  ? 'Warden encounter'
                  : 'The Ninth Car · Field operation'}
            </span>
            <h2>{finished ? objective.name : mission}</h2>
            <p>
              {finished
                ? chapter.place + ' · ' + op.weather.name + '. ' + op.weather.effect
                : boss
                  ? 'The signal is coming from ' +
                    chapter.boss +
                    '. Your team has one more contact to break in this sector.'
                  : chapter.brief}
            </p>
            {!finished&&<div className="pe-fieldjob">
              {save.fieldJobs?.[Math.floor(stage/2)+1]?
                <span>Recovery assignment complete · {CASES[Math.floor(stage/2)].report}</span>:
                <button type="button" onClick={()=>onFieldJob(Math.floor(stage/2)+1)}
                  style={{backgroundImage:'linear-gradient(90deg,#07131ff7,#07131f77), url(/story/'+REELS[Math.floor(stage/2)].plate+'.webp)'}}>
                  <small>FIRST PERSON  /  +2 SALVAGE</small>
                  <strong>{FIELD_JOBS[Math.floor(stage/2)].name}</strong>
                  <small>{CASES[Math.floor(stage/2)].brief}</small>
                </button>}
            </div>}
            <p className="pe-goal">
              <strong>{objective.name}.</strong> {objective.detail}
            </p>
            <div className="pe-roster">
              {SEATS.map((id) => (
                <div key={id} style={{ color: CREW[id].color }}>
                  <IdIcon id={id} />
                  <strong>{id === 'pilot' ? operator.codename : CREW[id].name}</strong>
                  <small>{CREW[id].role}</small>
                </div>
              ))}
            </div>
            <div className="pe-link">
              <strong>Linked with your shooter operator</strong>
              <small>
                {operator.codename} is rank {link.level} with {link.gearCount} gear equipped: +{link.hp} health and +{link.attack} attack
                here. {link.glyphbotPhase > 0 && <>GlyphBot adds +{primeBonus(link.glyphbotPhase).attack} attack and +{primeBonus(link.glyphbotPhase).hp} health. </>}Story wins send forge parts back, and each Warden's first defeat sends gear to your armory.
              </small>
            </div>
            <button className="pe-crewmode" aria-pressed={npcCrew} onClick={toggleCrew}>
              <strong>{npcCrew ? 'Solo with AI crew' : 'You command all three'}</strong>
              <small>
                {npcCrew
                  ? 'You play your operator. Rill heals and Tovan shields on their own. Tap to command all three.'
                  : 'You pick every move for Rill and Tovan too. Tap to let them fight on their own.'}
              </small>
            </button>
            {
              <button
                className="pe-primary"
                onClick={() => {
                  setTraining(false);
                  commit((p) =>
                    (finished ? enterOperation : enterEncounter)(
                      p,
                      uid(),
                      operator.codename,
                      getData('settings')?.titanLoadout?.frame,
                      link,
                    ),
                  );
                }}
              >
                {finished ? 'Launch dispatch' : 'Enter encounter'} <ChevronRight size={17} />
              </button>
            }
            {finished && (
              <button className="pe-primary" onClick={onExit}>
                Return to deployment <ChevronRight size={17} />
              </button>
            )}
            {finished && (
              <details className="story-journal">
                <summary>
                  Crew specializations ·{' '}
                  {save.doctrine ? DOCTRINES.find((d) => d.id === save.doctrine)?.name : 'Select loadout'}
                </summary>
                {DOCTRINES.map((d) => (
                  <button
                    key={d.id}
                    disabled={(save.operations || 0) < d.at}
                    aria-pressed={save.doctrine === d.id}
                    onClick={() => commit((p) => fitDoctrine(p, d.id))}
                  >
                    {d.name} · {d.detail}{' '}
                    {(save.operations || 0) < d.at
                      ? 'Unlock at dispatch ' + d.at
                      : save.doctrine === d.id
                        ? ' · Equipped'
                        : ''}
                  </button>
                ))}
              </details>
            )}
            <details className="story-journal">
              <summary>Field journal · Replay scenes</summary>
              {REELS.filter(
                (r, i) => (save.story?.seen || []).includes(r.id) || i <= Math.floor(save.cleared / 2),
              ).map((r) => (
                <button
                  key={r.id}
                  onClick={() => setReplay({ id: r.id, step: 0, choice: save.story?.choice })}
                >
                  {r.place} · {r.title}
                </button>
              ))}
            </details>
            <div className="pe-campfoot">
              <span>
                {save.cleared}/10 cleared · {save.xp} XP{' '}
                {save.operations > 0 ? '· ' + save.operations + ' dispatches' : ''}
              </span>
              <button aria-expanded={training} onClick={() => setTraining(!training)}>
                Upgrades · {save.salvage} salvage
              </button>
            </div>
            {training && (
              <div className="pe-workshop">
                <p>Fit a power coil for 2 salvage. Each coil adds 3 attack.</p>
                {SEATS.map((id) => (
                  <button
                    key={id}
                    disabled={save.salvage < 2 || save.mods[id] >= 3}
                    onClick={() => commit((p) => train(p, id))}
                  >
                    {id === 'pilot' ? operator.codename : CREW[id].name} · {save.mods[id]}/3
                  </button>
                ))}
              </div>
            )}
          </article>
        </div>
      )}
      {combat && (
        <>
          <div
            className="pe-aim-area"
            aria-label="Battlefield targeting"
            onClick={(ev) => {
              if (actor?.side !== 'crew' || npcActing) return;
              const skill = selection || 'strike';
              const target = field.current?.targetAt(
                ev.clientX,
                ev.clientY,
                targetsFor(battle, actor.id, skill).map((u) => u.id),
              );
              if (target) issue(skill, target);
            }}
          />
          <div className="pe-enemies" aria-label="Enemy intent">
            {foes
              .filter((u) => u.hp > 0)
              .map((u) => (
                <div key={u.id}>
                  <div>
                    <b>{u.name}</b>
                    <small>
                      {u.hp}/{u.maxHp}
                    </small>
                  </div>
                  <Meter value={u.hp} max={u.maxHp} color="#f99876" />
                  <span>
                    {u.marked ? 'Marked · ' : ''}
                    {u.disrupted && u.intent.kind !== 'shot' ? 'Interrupted' : intentName[u.intent.kind]}
                    {u.intent.kind !== 'sweep' && !(u.disrupted && u.intent.kind !== 'shot')
                      ? ' → ' + nameOf(intentTargets(battle, u)[0])
                      : ''}
                  </span>
                </div>
              ))}
          </div>
          <div className="pe-console">
            <div className="pe-timeline">
              <span>Round {battle.round}</span>
              <span>
                {objective.name}
                {battle.objective?.kind === 'trace' ? ' · ' + battle.objective.signals.length + '/2' : ''}
              </span>
              <span>
                {battle.order
                  .slice(battle.index)
                  .map((id) => battle.units.find((u) => u.id === id))
                  .filter((u) => u.hp > 0)
                  .map(nameOf)
                  .join(' › ')}
              </span>
            </div>
            <div className="pe-units">
              {allies.map((u) => (
                <div
                  key={u.id}
                  className={(actor.id === u.id ? 'current ' : '') + (!u.hp ? 'down' : '')}
                  data-seat={u.id}
                >
                  <div>
                    <IdIcon id={u.id} />
                    <strong>{nameOf(u)}</strong>
                    <small>{u.flux}ϟ</small>
                  </div>
                  <Meter value={u.hp} max={u.maxHp} color={CREW[u.id].color} />
                  <span>
                    {u.hp ? u.hp + ' / ' + u.maxHp + ' HP' : 'Down'}
                    {u.intercept ? ' · Covering' : u.guard ? ' · Braced' : ''}
                  </span>
                </div>
              ))}
            </div>
            <div className="pe-orders" aria-label="Battle commands">
              {actor.side === 'crew' && !npcActing && !selection && (
                <>
                  <div className="pe-caption">
                    <span>{nameOf(actor)}’s turn</span> <small>· Tap a contact to strike</small>
                  </div>
                  <div className="pe-choices">
                    {actionsFor(battle, actor.id).map((k) => (
                      <button
                        key={k}
                        disabled={actor.flux < SKILLS[k].cost || !targetsFor(battle, actor.id, k).length}
                        title={SKILLS[k].detail}
                        aria-label={SKILLS[k].name}
                        onClick={() => choose(k)}
                      >
                        {SKILLS[k].name}
                        <small>
                          {moveHint[k]} ·{' '}
                          {SKILLS[k].cost
                            ? SKILLS[k].cost + 'ϟ'
                            : k === 'link'
                              ? '1×'
                              : k === 'guard'
                                ? '+2ϟ'
                                : '+1ϟ'}
                        </small>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {actor.side === 'crew' && !npcActing && selection && (
                <>
                  <div className="pe-caption">{SKILLS[selection].name} · Choose target</div>
                  <div className="pe-choices">
                    {targetsFor(battle, actor.id, selection).map((u) => (
                      <button key={u.id} onClick={() => issue(selection, u.id)}>
                        {u.name}
                      </button>
                    ))}
                    <button onClick={() => setSelection(null)}>Back</button>
                  </div>
                </>
              )}
              {npcActing && (
                <div className="pe-caption pe-intent">
                  {nameOf(actor)} · {SKILLS[npcMove.skill].name}…
                </div>
              )}
              {actor.side === 'foe' && (
                <div className="pe-caption pe-intent">
                  {actor.name} prepares {intentName[actor.intent.kind].toLowerCase()}…
                </div>
              )}
            </div>
            <p className="pe-log" role="status">
              {error ||
                battle.events.at(-1)?.text ||
                'Choose a command. Inspect the enemy intent before ending your turn.'}
            </p>
          </div>
        </>
      )}
      {battle && !combat && (
        <div className="pe-campbody">
          <article className="pe-panel" role="status">
            <span className="pe-kicker">{chapter.place} · Debrief</span>
            <h2>{battle.status === 'won' ? 'Encounter cleared' : 'Party down'}</h2>
            <p>
              {battle.status === 'lost'
                ? 'Rally at camp and try a different opening.'
                : battle.operation
                  ? objective.name + ' complete. Dispatch control has a new route.'
                  : boss
                    ? chapter.signal
                    : 'The approach is clear. Rill has a bearing on ' + chapter.boss + '.'}
            </p>
            {battle.status === 'won' && (
              <div className="pe-rewards">
                <b>+{rewards(stage).xp} XP</b>
                <b>+{rewards(stage).salvage} salvage</b>
                <b>Party rank {rank}</b>
                {linkWin && <b>+{linkWin.parts} forge parts</b>}
                {linkWin?.item && (
                  <b style={{ color: linkWin.item.color }}>
                    {linkWin.item.scrapped ? 'Armory full: ' + linkWin.item.name + ' broken down' : linkWin.item.name + ' sent to your armory'}
                  </b>
                )}
              </div>
            )}
            <button className="pe-primary" onClick={() => commit(returnToCamp)}>
              Return to camp <ChevronRight size={17} />
            </button>
          </article>
        </div>
      )}
      {!combat && error && (
        <p className="pe-log" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
