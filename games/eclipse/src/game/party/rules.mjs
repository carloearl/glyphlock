import { primeBonus, primeRank } from '../eclipsePrime.mjs';
import { applyDoctrine, evaluateObjective } from '../story/operations.mjs';
// Version 1 is shared by the single-player campaign and the private room authority.
export const PROTOCOL = 1;
export const SEATS = ['pilot', 'rill', 'tovan'];
export const CREW = {
  pilot: { name: 'Operator', role: 'Pathfinder', hp: 100, power: 21, speed: 18, color: '#ffc775' },
  rill: { name: 'Ione Rill', role: 'Field medic', hp: 84, power: 16, speed: 16, color: '#70e3ce' },
  tovan: { name: 'Tovan Reed', role: 'Shield specialist', hp: 120, power: 19, speed: 12, color: '#a1baff' },
};
export const CHAPTERS = [
  {
    title: 'A Voice in the Array',
    place: 'Corona Watch',
    brief:
      'The Corona Array keeps the rescue line open by repeating the last distress call it heard. Nine carriages sent one. Only eight reached Meridian.',
    boss: 'Carrier Thief',
    foe: 'Coil Sentry',
    escort: 'Latch Drone',
    models: ['lancer', 'swarmer', 'brute'],
    signal: 'Under the loop, a conductor whispers “Ada, car nine, Ashfall freight line.”',
  },
  {
    title: 'Below the Cinder Line',
    place: 'Ashfall Basin',
    brief:
      'Ada struck one number from the evacuation ledger. The furnace auditor still has the original weights. Keep it from burning the record.',
    boss: 'Furnace Auditor',
    foe: 'Cinder Eye',
    escort: 'Slag Runner',
    models: ['brute', 'swarmer', 'warden'],
    signal: 'The freight ledger lists a ninth carriage carrying passengers. Ada sent its voice spool north.',
  },
  {
    title: 'The Blue Archive',
    place: 'Frostline Ridge',
    brief:
      'The last crew left a recorder sealed in ice. Break the sentry line before its custodian wipes the tape.',
    boss: 'Glass Archivist',
    foe: 'Rime Lancer',
    escort: 'Echo Needle',
    models: ['lancer', 'sentinel', 'warden'],
    signal: 'The signal from Shelter 8 carries two small heartbeats. Ione is already running.',
  },
  {
    title: 'Voices Underfoot',
    place: 'Violet Mire',
    brief:
      'Ione found her sons. The pump at Shelter 8 is losing power to the relay. Keep the water down until everyone boards.',
    boss: 'Choir Root',
    foe: 'Spore Listener',
    escort: 'Husk Skater',
    models: ['swarmer', 'brute', 'brute'],
    signal: 'The last passenger climbs aboard. The Array still controls the switches out on the dunes.',
  },
  {
    title: 'The Last Return',
    place: 'Gilded Dunes',
    brief:
      'The Array keeps routing occupied cars to distress calls, including its own echoes. Give it an empty train to chase while Tovan moves the passengers.',
    boss: 'Crown Receiver',
    foe: 'Gilt Surveyor',
    escort: 'Wire Jackal',
    models: ['sentinel', 'lancer', 'warden'],
    signal:
      'The channel goes quiet. Then the first survivor checks in, followed by every crew on the ledger.',
  },
];
export const SKILLS = {
  link: {
    name: 'Titan link',
    detail: 'Call your selected chassis once in a Warden encounter.',
    target: 'team',
    cost: 0,
  },
  strike: { name: 'Strike', detail: 'Hit one enemy. Recover 1 flux.', target: 'enemy', cost: 0 },
  guard: { name: 'Brace', detail: 'Halve incoming damage. Recover 2 flux.', target: 'self', cost: 0 },
  tag: {
    name: 'Trace round',
    detail: 'Damage and mark a target. The next strike hits harder.',
    target: 'enemy',
    cost: 1,
  },
  breach: {
    name: 'Breach volley',
    detail: 'A heavy shot. Detonates a mark for extra damage.',
    target: 'enemy',
    cost: 3,
    rank: 2,
  },
  mend: {
    name: 'Field stitch',
    detail: 'Restore one conscious ally’s health.',
    target: 'wounded',
    cost: 2,
  },
  revive: {
    name: 'Restart pulse',
    detail: 'Bring a fallen ally back at 40% health.',
    target: 'fallen',
    cost: 3,
  },
  surge: {
    name: 'Group patch',
    detail: 'Restore health to the whole standing party.',
    target: 'team',
    cost: 3,
    rank: 3,
  },
  intercept: {
    name: 'Intercept',
    detail: 'Take single-target hits for the party at half damage.',
    target: 'self',
    cost: 1,
  },
  disrupt: {
    name: 'Ground spike',
    detail: 'Hit one enemy and cancel its next heavy attack.',
    target: 'enemy',
    cost: 2,
  },
};
const KITS = {
  pilot: ['strike', 'tag', 'breach', 'guard'],
  rill: ['strike', 'mend', 'revive', 'surge', 'guard'],
  tovan: ['strike', 'intercept', 'disrupt', 'guard'],
};
const alive = (u) => u.hp > 0;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const partyRank = (xp) => 1 + Math.min(6, Math.floor(Math.max(0, xp) / 100));
export const currentUnit = (b) => b.units.find((u) => u.id === b.order[b.index]);
export const actionsFor = (b, id) => {
  const actions = (KITS[id] || []).filter((k) => (SKILLS[k].rank || 1) <= b.rank);
  if (id === 'pilot' && b.stage % 2 === 1 && !b.linkUsed) actions.push('link');
  return actions;
};
export const chapterFor = (stage) => CHAPTERS[Math.floor(stage / 2)];
export function targetsFor(b, actorId, skill) {
  const kind = SKILLS[skill]?.target;
  if (kind === 'self' || kind === 'team') return b.units.filter((u) => u.id === actorId);
  if (kind === 'enemy') return b.units.filter((u) => u.side === 'foe' && alive(u));
  if (kind === 'fallen') return b.units.filter((u) => u.side === 'crew' && !alive(u));
  if (kind === 'wounded') return b.units.filter((u) => u.side === 'crew' && alive(u) && u.hp < u.maxHp);
  return [];
}
function planIntents(b) {
  const crew = b.units.filter((u) => u.side === 'crew' && alive(u));
  b.units
    .filter((u) => u.side === 'foe' && alive(u))
    .forEach((u, i) => {
      const target = crew[(b.round + i - 1) % crew.length];
      const sweep = u.boss && b.round % 3 === 0;
      const heavy = !sweep && (b.round + i + (u.boss ? 1 : 0)) % 3 === 0;
      u.intent = { target: target.id, kind: sweep ? 'sweep' : heavy ? 'heavy' : 'shot' };
    });
}
export function createBattle({
  id,
  stage = 0,
  xp = 0,
  mods = {},
  callsign = 'Operator',
  chassis = 'cairn',
  link = null,
}) {
  if (
    typeof id !== 'string' ||
    !id ||
    !Number.isInteger(stage) ||
    stage < 0 ||
    stage >= CHAPTERS.length * 2
  )
    throw Error('Invalid encounter');
  const rank = partyRank(xp),
    boss = stage % 2 === 1,
    chapter = chapterFor(stage);
  const card = primeBonus(primeRank(link));
  const crew = SEATS.map((key) => {
    const def = CREW[key],
      tune = clamp(Number(mods[key]) || 0, 0, 3),
      // The pilot is the shooter operator: its rank and gear carry over (see sharedProgress.js).
      linkHp = key === 'pilot' ? clamp(Number(link?.hp) || 0, 0, 24) + card.hp : 0,
      linkAttack = key === 'pilot' ? clamp(Number(link?.attack) || 0, 0, 6) + card.attack : 0,
      hp = def.hp + 10 * (rank - 1) + linkHp;
    return {
      id: key,
      name: key === 'pilot' ? String(callsign).slice(0, 32) : def.name,
      role: def.role,
      side: 'crew',
      maxHp: hp,
      hp,
      power: def.power + 3 * (rank - 1) + 3 * tune + linkAttack,
      speed: def.speed,
      flux: 4,
      guard: false,
      marked: false,
    };
  });
  const enemies = [boss ? chapter.boss : chapter.foe, chapter.escort].map((name, i) => {
    const elite = boss && i === 0,
      hp = (elite ? 104 : i === 0 ? 57 : 44) + stage * (elite ? 14 : 7);
    return {
      id: 'foe' + i,
      name,
      side: 'foe',
      boss: elite,
      model: chapter.models[elite ? 2 : i],
      hp,
      maxHp: hp,
      power: (elite ? 20 : i === 0 ? 14 : 11) + 2 * stage,
      speed: i === 0 ? 14 : 10,
      marked: false,
      disrupted: false,
      intent: null,
    };
  });
  const units = [...crew, ...enemies];
  const b = {
    version: PROTOCOL,
    id,
    stage,
    rank,
    chassis: ['cairn', 'silt', 'vesper', 'kiln'].includes(chassis) ? chassis : 'cairn',
    linkUsed: false,
    revision: 0,
    status: 'active',
    round: 1,
    index: 0,
    units,
    order: [...units].sort((a, c) => c.speed - a.speed).map((u) => u.id),
    receipts: [],
    events: [],
  };
  planIntents(b);
  return b;
}
function hit(u, n) {
  const loss = Math.min(u.hp, Math.max(1, Math.round(n)));
  u.hp -= loss;
  return loss;
}
function heal(u, n) {
  const gain = Math.min(u.maxHp - u.hp, n);
  u.hp += gain;
  return gain;
}
function act(b, actor, skill, target) {
  const label = SKILLS[skill].name;
  let text = '',
    affected = [target.id];
  actor.flux -= SKILLS[skill].cost;
  if (skill === 'link') {
    b.linkUsed = true;
    const crew = b.units.filter((u) => u.side === 'crew' && alive(u)),
      foes = b.units.filter((u) => u.side === 'foe' && alive(u));
    if (b.chassis === 'cairn') {
      crew.forEach((u) => {
        u.guard = true;
        heal(u, 12 + b.rank * 3);
      });
      affected = crew.map((u) => u.id);
      text = 'Cairn shields and repairs the crew.';
    } else if (b.chassis === 'silt') {
      crew.forEach((u) => {
        u.flux = 6;
      });
      foes.forEach((u) => hit(u, 18 + b.rank * 3));
      affected = foes.map((u) => u.id);
      text = 'Siltwing strafes the line and refills party flux.';
    } else if (b.chassis === 'vesper') {
      foes.forEach((u) => {
        u.marked = true;
        u.disrupted = true;
        hit(u, 16 + b.rank * 3);
      });
      affected = foes.map((u) => u.id);
      text = 'Vesper Coil snares and marks every contact.';
    } else {
      foes.forEach((u) => hit(u, 32 + b.rank * 5));
      affected = foes.map((u) => u.id);
      text = 'Kilnback discharges a furnace pulse across the field.';
    }
  } else if (skill === 'guard' || skill === 'intercept') {
    actor.guard = true;
    actor.intercept = skill === 'intercept';
    if (skill === 'guard') actor.flux = clamp(actor.flux + 2, 0, 6);
    text = actor.name + (skill === 'guard' ? ' braces and recovers flux.' : ' covers the party.');
  } else if (skill === 'mend' || skill === 'revive') {
    const amount = heal(target, skill === 'mend' ? 32 + 5 * b.rank : Math.ceil(target.maxHp * 0.4));
    text = actor.name + ' restores ' + amount + ' HP to ' + target.name + '.';
  } else if (skill === 'surge') {
    affected = b.units
      .filter((u) => u.side === 'crew' && alive(u))
      .map((u) => {
        heal(u, 22 + 3 * b.rank);
        return u.id;
      });
    text = actor.name + ' patches the party.';
  } else {
    let damage = actor.power * (skill === 'breach' ? 1.7 : skill === 'tag' ? 0.75 : 1);
    if (target.marked && skill !== 'tag') {
      damage *= skill === 'breach' ? 1.9 : 1.5;
      target.marked = false;
    }
    if (skill === 'tag') target.marked = true;
    if (skill === 'disrupt') target.disrupted = true;
    if (skill === 'strike') actor.flux = clamp(actor.flux + 1, 0, 6);
    const loss = hit(target, damage);
    text = actor.name + ' uses ' + label + ' on ' + target.name + ' for ' + loss + '.';
  }
  return { actor: actor.id, skill, affected, text };
}
export function intentTargets(b, enemy) {
  const crew = b.units.filter((u) => u.side === 'crew' && alive(u));
  if (enemy.intent.kind === 'sweep') return crew;
  const target = crew.find((u) => u.intercept) || crew.find((u) => u.id === enemy.intent.target) || crew[0];
  return target ? [target] : [];
}
function enemyAct(b, enemy) {
  const intent = enemy.intent;
  if (enemy.disrupted && intent.kind !== 'shot') {
    enemy.disrupted = false;
    return {
      actor: enemy.id,
      skill: 'interrupt',
      affected: [],
      text: enemy.name + ' loses its charged attack.',
    };
  }
  const targets = intentTargets(b, enemy);
  const hits = targets.map((u) => {
    const amount = hit(
      u,
      enemy.power *
        (intent.kind === 'heavy' ? 1.8 : intent.kind === 'sweep' ? 0.85 : 1) *
        (u.guard ? 0.5 : 1),
    );
    return u.name + ' −' + amount;
  });
  return {
    actor: enemy.id,
    skill: intent.kind,
    affected: targets.map((u) => u.id),
    text: enemy.name + ' attacks. ' + hits.join(' · ') + '.',
  };
}
function advance(b) {
  if (!b.units.some((u) => u.side === 'foe' && alive(u))) {
    b.status = 'won';
    return;
  }
  if (!b.units.some((u) => u.side === 'crew' && alive(u))) {
    b.status = 'lost';
    return;
  }
  do {
    b.index++;
    if (b.index >= b.order.length) {
      b.index = 0;
      b.round++;
      planIntents(b);
    }
  } while (!alive(currentUnit(b)));
  const next = currentUnit(b);
  if (next.side === 'crew') {
    next.guard = false;
    next.intercept = false;
  }
}
export function commandFor(b, skill, target, id) {
  return {
    version: PROTOCOL,
    room: b.id,
    revision: b.revision,
    id,
    actor: currentUnit(b).id,
    skill,
    target,
  };
}
// The authority supplies seat separately from the network payload. Only it issues enemy turns.
export function resolveTurn(before, cmd, seat) {
  if (
    !cmd ||
    cmd.version !== PROTOCOL ||
    cmd.room !== before.id ||
    typeof cmd.actor !== 'string' ||
    typeof cmd.id !== 'string' ||
    cmd.id.length < 1 ||
    cmd.id.length > 96
  )
    throw Error('Invalid command envelope');
  const actor = currentUnit(before);
  if (seat !== cmd.actor && !(seat === 'director' && cmd.actor.startsWith('foe')))
    throw Error('Wrong seat');
  if (!SEATS.includes(seat) && seat !== 'director') throw Error('Unknown seat');
  const signature = JSON.stringify([cmd.revision, cmd.actor, cmd.skill, cmd.target]);
  const previous = before.receipts.find((r) => r.id === cmd.id);
  if (previous) {
    if (previous.signature !== signature) throw Error('Command ID reused');
    return before;
  }
  if (cmd.revision !== before.revision) throw Error('Stale turn');
  if (before.status !== 'active' || cmd.actor !== actor.id) throw Error('Turn unavailable');
  const enemy = actor.side === 'foe';
  if (enemy) {
    if (seat !== 'director' || cmd.skill !== 'intent' || cmd.target !== actor.intent.target)
      throw Error('Invalid enemy turn');
  } else if (
    !actionsFor(before, actor.id).includes(cmd.skill) ||
    actor.flux < SKILLS[cmd.skill].cost ||
    !targetsFor(before, actor.id, cmd.skill).some((u) => u.id === cmd.target)
  ) {
    throw Error('Action or target unavailable');
  }
  const b = structuredClone(before),
    a = currentUnit(b),
    target = b.units.find((u) => u.id === cmd.target);
  const event = enemy ? enemyAct(b, a) : act(b, a, cmd.skill, target);
  b.revision++;
  b.events.push({ ...event, revision: b.revision });
  b.events = b.events.slice(-8);
  b.receipts.push({ id: cmd.id, signature });
  b.receipts = b.receipts.slice(-24);
  applyDoctrine(b, cmd);
  advance(b);
  evaluateObjective(b, cmd);
  return b;
}
