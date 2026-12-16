// Companion AI for the turn-based story campaign.
// When the player runs the crew solo, Rill and Tovan pick their own moves here.
// Every choice is checked against the same rules the player's buttons use, so the
// command always passes resolveTurn.
import { SKILLS, actionsFor, targetsFor, intentTargets } from './rules.mjs';

export const COMPANIONS = ['rill', 'tovan'];

const alive = (u) => u.hp > 0;
const ratio = (u) => u.hp / u.maxHp;

function can(b, actor, skill, targetId) {
  return (
    actionsFor(b, actor.id).includes(skill) &&
    actor.flux >= SKILLS[skill].cost &&
    targetsFor(b, actor.id, skill).some((u) => u.id === targetId)
  );
}

// Best enemy for a plain hit: a marked one first (bonus damage), then the one
// closest to going down, then the boss.
function strikeTarget(b) {
  const foes = b.units.filter((u) => u.side === 'foe' && alive(u));
  if (!foes.length) return null;
  const marked = foes.filter((u) => u.marked);
  const pool = marked.length ? marked : foes;
  return [...pool].sort((a, c) => a.hp - c.hp || (c.boss ? 1 : 0) - (a.boss ? 1 : 0))[0];
}

// How hard each crew member is about to be hit this round.
function threatOn(b) {
  const threat = {};
  b.units
    .filter((u) => u.side === 'foe' && alive(u))
    .forEach((foe) => {
      if (!foe.intent) return;
      if (foe.disrupted && foe.intent.kind !== 'shot') return;
      const scale = foe.intent.kind === 'heavy' ? 1.8 : foe.intent.kind === 'sweep' ? 0.85 : 1;
      intentTargets(b, foe).forEach((u) => {
        threat[u.id] = (threat[u.id] || 0) + foe.power * scale;
      });
    });
  return threat;
}

function rillMove(b, me) {
  const crew = b.units.filter((u) => u.side === 'crew');
  const fallen = crew.filter((u) => !alive(u));
  const standing = crew.filter(alive);
  if (fallen.length) {
    const who = fallen.find((u) => u.id === 'pilot') || fallen[0];
    if (can(b, me, 'revive', who.id)) return { skill: 'revive', target: who.id };
  }
  const hurt = standing.filter((u) => ratio(u) < 0.6);
  if (hurt.length >= 2 && can(b, me, 'surge', me.id)) return { skill: 'surge', target: me.id };
  const worst = [...standing].sort((a, c) => ratio(a) - ratio(c))[0];
  if (worst && ratio(worst) < 0.55 && can(b, me, 'mend', worst.id)) return { skill: 'mend', target: worst.id };
  // Low on flux with someone hurt: brace to bank flux for the next heal.
  if (me.flux < 2 && worst && ratio(worst) < 0.75 && can(b, me, 'guard', me.id))
    return { skill: 'guard', target: me.id };
  return null;
}

function tovanMove(b, me) {
  const foes = b.units.filter((u) => u.side === 'foe' && alive(u));
  // Cancel a charged hit or a sweep before it lands.
  const charging = foes
    .filter((u) => u.intent && u.intent.kind !== 'shot' && !u.disrupted)
    .sort((a, c) => c.power - a.power)[0];
  if (charging && can(b, me, 'disrupt', charging.id)) return { skill: 'disrupt', target: charging.id };
  // Step in front of single-target fire aimed at a weak teammate.
  const threat = threatOn(b);
  const exposed = b.units.find(
    (u) => u.side === 'crew' && u.id !== me.id && alive(u) && (threat[u.id] || 0) >= u.hp * 0.6,
  );
  const singleFire = foes.some((u) => u.intent && u.intent.kind !== 'sweep');
  if (exposed && singleFire && ratio(me) > 0.35 && can(b, me, 'intercept', me.id))
    return { skill: 'intercept', target: me.id };
  // About to take a big hit with no flux: brace.
  if ((threat[me.id] || 0) >= me.hp * 0.5 && can(b, me, 'guard', me.id)) return { skill: 'guard', target: me.id };
  return null;
}

// Returns { skill, target } for the companion whose turn it is, or null when it
// is not a companion's turn.
export function companionMove(b, actorId) {
  if (!b || b.status !== 'active' || !COMPANIONS.includes(actorId)) return null;
  const me = b.units.find((u) => u.id === actorId);
  if (!me || !alive(me)) return null;
  const special = actorId === 'rill' ? rillMove(b, me) : tovanMove(b, me);
  if (special) return special;
  const foe = strikeTarget(b);
  if (foe && can(b, me, 'strike', foe.id)) return { skill: 'strike', target: foe.id };
  if (can(b, me, 'guard', me.id)) return { skill: 'guard', target: me.id };
  return null;
}
