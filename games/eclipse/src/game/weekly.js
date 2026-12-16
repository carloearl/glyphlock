import { WORLDS } from '@/game/campaign';

/*
 * Eclipse Run: the weekly hard run. Everyone gets the same start world and the same two
 * twists for the whole week (Monday to Sunday, UTC). One life: no Eclipse Cores and no
 * Last Light. Best score per player goes on the weekly board.
 */

export const TWISTS = [
  { id: 'glass', name: 'Glass Edge', line: 'Foes hit 40% harder.', diff: { dmg: 1.4 } },
  { id: 'ironhide', name: 'Ironhide', line: 'Foes have 35% more health.', diff: { hp: 1.35 } },
  { id: 'trigger', name: 'Hair Trigger', line: 'Foes fire 25% more often.', diff: { fire: 0.75 } },
  { id: 'swarm', name: 'Swarm', line: '30% more foes every wave.', swarm: 0.3 },
  { id: 'quick', name: 'Quickstep', line: 'Foes move 15% faster.', diff: { speed: 1.15 } },
];

/** ISO-8601 week key, e.g. "2026-W50", for a date (UTC). */
export function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** When this week's run ends (next Monday 00:00 UTC). */
export function weekEnds(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + (8 - day));
  return d;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** This week's setup: start level (one of the first three worlds) and two different twists. */
export function weeklyConfig(date = new Date()) {
  const week = weekKey(date);
  const h = hash(week);
  const level = 1 + (h % 3);
  const a = (h >>> 3) % TWISTS.length;
  let b = (h >>> 7) % TWISTS.length;
  if (b === a) b = (b + 1) % TWISTS.length;
  const twists = [TWISTS[a], TWISTS[b]];
  const diff = { hp: 1, dmg: 1, fire: 1, speed: 1 };
  let swarm = 0;
  twists.forEach((t) => {
    Object.entries(t.diff || {}).forEach(([k, v]) => {
      diff[k] *= v;
    });
    swarm += t.swarm || 0;
  });
  const world = WORLDS[(level - 1) % WORLDS.length];
  return { week, level, world: world?.name || `World ${level}`, twists, diff, swarm, ends: weekEnds(date).toISOString() };
}

/** Applies the week's twists to a level's difficulty numbers. */
export function weeklyDiff(diff, cfg) {
  if (!cfg) return diff;
  return {
    ...diff,
    hp: diff.hp * cfg.diff.hp,
    dmg: diff.dmg * cfg.diff.dmg,
    fire: diff.fire * cfg.diff.fire,
    speed: Math.min(1.6, diff.speed * cfg.diff.speed),
  };
}

/** Adds extra foes to a wave roster for Swarm weeks; the guardian is never doubled. */
export function swarmRoster(roster, share, rand = Math.random) {
  if (!share) return roster;
  const pool = roster.filter((t) => t !== 'warden');
  const extra = Math.round(pool.length * share);
  const out = [...roster];
  for (let i = 0; i < extra && out.length < 42; i += 1) out.push(pool[Math.floor(rand() * pool.length)]);
  return out;
}

/** Keeps this player's best Eclipse Run score for the week in progress. */
export function applyWeeklyResult(data, { week, score, wave }) {
  const prev = data.weekly && data.weekly.week === week ? data.weekly : null;
  const better = !prev || score > (prev.best || 0);
  return {
    data: better ? { ...data, weekly: { week, best: score, wave } } : data,
    newBest: better,
    best: better ? score : prev.best,
  };
}
