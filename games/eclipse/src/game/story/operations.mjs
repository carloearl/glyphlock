export const OBJECTIVES = {
  sweep: { name: 'Clear the approach', detail: 'Clear both contacts so the crew can cross.' },
  hold: {
    name: 'Hold the crossing',
    detail: 'Keep one crew member standing through round three, or clear both contacts early.',
  },
  trace: {
    name: 'Trace the carrier',
    detail:
      'Use Trace round or Ground spike on each contact to finish the uplink. Destroyed contacts also go offline.',
  },
  isolate: {
    name: 'Silence the lead relay',
    detail: 'Disable the lead contact. Its escort loses the signal when it falls.',
  },
};
const STORY = [
  'trace',
  'isolate',
  'hold',
  'isolate',
  'trace',
  'isolate',
  'hold',
  'isolate',
  'trace',
  'isolate',
];
export const objectiveAt = (n) => STORY[n] || 'sweep';
const kinds = ['hold', 'trace', 'isolate', 'sweep'];
const weather = [
  { name: 'Clear channel', effect: 'Crew starts with full flux.' },
  { name: 'Crosswind', effect: 'The escort moves before the medic.' },
  { name: 'Static front', effect: 'The crew starts with two flux. Brace replenishes it.' },
];
export function operationAt(number) {
  const serial = Math.max(1, Math.floor(Number(number) || 1));
  const cycle = Math.floor((serial - 1) / 5),
    offset = (serial - 1) % 5;
  const world = (offset * 2 + cycle) % 5;
  const type = kinds[(serial + Math.floor((serial - 1) / 4)) % kinds.length];
  const weatherId = (offset + Math.floor(cycle / 2)) % weather.length;
  return {
    serial,
    world,
    type,
    weatherId,
    weather: weather[weatherId],
    stage: 2 * world + Number(serial % 5 === 0),
  };
}
export function configureEncounter(b, type, op = null) {
  b.objective = { kind: type, signals: [] };
  if (op) {
    b.operation = op.serial;
    for (const u of b.units) {
      if (u.side === 'crew') u.flux = op.weatherId === 0 ? 6 : op.weatherId === 2 ? 2 : u.flux;
      else {
        const bonus = Math.min(24, Math.floor((op.serial - 1) / 5) * 3);
        u.hp += bonus;
        u.maxHp += bonus;
        if (op.weatherId === 1 && u.id === 'foe1') u.speed = 17;
      }
    }
    b.order = [...b.units].sort((a, c) => c.speed - a.speed).map((u) => u.id);
  }
  return b;
}
export function evaluateObjective(b, cmd) {
  const o = b.objective;
  if (!o || b.status === 'lost') return;
  if (o.kind === 'hold' && b.round >= 4) b.status = 'won';
  if (o.kind === 'isolate' && b.units.find((u) => u.id === 'foe0')?.hp === 0) b.status = 'won';
  if (o.kind === 'trace') {
    if (['tag', 'disrupt'].includes(cmd.skill) && !o.signals.includes(cmd.target))
      o.signals.push(cmd.target);
    if (b.units.filter((u) => u.side === 'foe').every((u) => u.hp === 0 || o.signals.includes(u.id)))
      b.status = 'won';
  }
}

export const DOCTRINES = [
  { id: 'channel', at: 1, name: 'Crossfeed', detail: 'Bracing sends one flux to each standing ally.' },
  {
    id: 'triage',
    at: 3,
    name: 'Failsafe',
    detail: 'Once per dispatch, the first fallen ally returns with 25% health.',
  },
  { id: 'breacher', at: 6, name: 'Opening cut', detail: 'Both enemies enter the dispatch marked.' },
];
export function fitDoctrine(p, id) {
  if (p.battle || !DOCTRINES.some((d) => d.id === id && (p.operations || 0) >= d.at)) return p;
  return { ...p, doctrine: id };
}
export function applyDoctrine(b, cmd) {
  if (b.doctrine === 'channel' && cmd.skill === 'guard') {
    b.units
      .filter((u) => u.side === 'crew' && u.id !== cmd.actor && u.hp > 0)
      .forEach((u) => {
        u.flux = Math.min(6, u.flux + 1);
      });
  }
  if (b.doctrine === 'triage' && !b.triageUsed) {
    const fallen = b.units.find((u) => u.side === 'crew' && u.hp === 0);
    if (fallen) {
      fallen.hp = Math.ceil(fallen.maxHp * 0.25);
      b.triageUsed = true;
    }
  }
}
