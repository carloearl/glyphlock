import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEATS,
  currentUnit,
  commandFor,
  createBattle,
  resolveTurn,
  targetsFor,
} from '../src/game/party/rules.mjs';
import {
  newExpedition,
  enterEncounter,
  takeTurn,
  train,
  returnToCamp,
} from '../src/game/party/expedition.mjs';
import { roomServer } from '../tools/party-room-server.mjs';

function nextCommand(b) {
  const a = currentUnit(b);
  if (a.side === 'foe') return commandFor(b, 'intent', a.intent.target, 'director-' + b.revision);
  const living = b.units.filter((u) => u.side === 'foe' && u.hp > 0);
  const target = [...living].sort((x, y) => x.hp - y.hp)[0];
  let skill = 'strike',
    id = target.id;
  if (a.id === 'pilot' && b.stage % 2 && !b.linkUsed) {
    skill = 'link';
    id = a.id;
  } else if (a.id === 'rill' && a.flux >= 3 && targetsFor(b, a.id, 'revive').length) {
    skill = 'revive';
    id = targetsFor(b, a.id, skill)[0].id;
  } else if (a.id === 'rill' && a.flux >= 2) {
    const hurt = b.units
      .filter((u) => u.side === 'crew' && u.hp > 0 && u.hp < u.maxHp * 0.58)
      .sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
    if (hurt) {
      skill = 'mend';
      id = hurt.id;
    }
  } else if (a.id === 'pilot' && b.rank >= 2 && a.flux >= 3) skill = 'breach';
  return commandFor(b, skill, id, 'test-' + b.revision);
}
test('complete ten encounters through legal turns, resume, spend salvage, credit once', () => {
  let p = newExpedition();
  for (let stage = 0; stage < 10; stage++) {
    p = enterEncounter(p, 'mission-' + stage, 'Quartz', stage % 4 === 1 ? 'vesper' : 'kiln');
    assert.equal(p.battle.units.length, 5);
    for (let n = 0; p.battle.status === 'active' && n < 200; n++) {
      const a = currentUnit(p.battle),
        cmd = nextCommand(p.battle),
        seat = a.side === 'crew' ? a.id : 'director';
      const prev = p;
      p = takeTurn(p, cmd, seat);
      assert.deepEqual(p, takeTurn(structuredClone(prev), cmd, seat));
      assert.equal(takeTurn(p, cmd, seat), p);
      p = JSON.parse(JSON.stringify(p));
    }
    assert.equal(p.battle.status, 'won', 'stage ' + stage);
    assert.equal(p.cleared, stage + 1);
    p = returnToCamp(p);
    const member = SEATS[stage % 3],
      prior = p;
    p = train(p, member);
    if (prior.mods[member] < 3) {
      assert.equal(p.salvage, prior.salvage - 2);
      assert.equal(p.mods[member], prior.mods[member] + 1);
    }
  }
  assert.equal(p.xp, 775);
  assert.equal(enterEncounter(p, 'again'), p);
});
test('target legality, brace, intercept, revive, loss and retry', () => {
  const b = createBattle({ id: 'fight', stage: 1 });
  assert.throws(() => resolveTurn(b, commandFor(b, 'mend', 'rill', 'no'), 'pilot'));
  assert.throws(() => resolveTurn(b, commandFor(b, 'strike', 'pilot', 'no'), 'pilot'));
  b.index = b.order.indexOf('rill');
  b.units.find((u) => u.id === 'pilot').hp = 0;
  const r = resolveTurn(b, commandFor(b, 'revive', 'pilot', 'a'), 'rill');
  assert.equal(r.units[0].hp, 40);
  assert.equal(r.units[1].flux, 1);
  r.index = r.order.indexOf('tovan');
  const guarded = resolveTurn(r, commandFor(r, 'intercept', 'tovan', 'b'), 'tovan');
  const foe = currentUnit(guarded);
  foe.intent = { kind: 'heavy', target: 'rill' };
  const result = resolveTurn(guarded, commandFor(guarded, 'intent', 'rill', 'c'), 'director');
  assert.equal(result.units[1].hp, r.units[1].hp);
  assert.equal(result.units[2].hp, 120 - Math.round(foe.power * 1.8 * 0.5));
  const p = enterEncounter(newExpedition(), 'first');
  p.battle.index = p.battle.order.indexOf('foe0');
  p.battle.units
    .filter((u) => u.side === 'crew')
    .forEach((u) => {
      u.hp = 1;
    });
  currentUnit(p.battle).intent = { kind: 'sweep', target: 'pilot' };
  const lost = takeTurn(p, commandFor(p.battle, 'intent', 'pilot', 'loss'), 'director');
  assert.equal(lost.battle.status, 'lost');
  assert.equal(lost.xp, 0);
  const retry = enterEncounter(returnToCamp(lost), 'retry');
  assert.equal(retry.battle.stage, 0);
  assert.equal(retry.battle.units[0].hp, 100);
});
test('private three-seat HTTP room, authority, stale input, duplicate, reconnect and victory', async () => {
  const server = roomServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const root = 'http://127.0.0.1:' + server.address().port + '/rooms';
    const { id, tickets } = await (await fetch(root, { method: 'POST' })).json();
    const url = root + '/' + id;
    const headers = (seat) => ({
      authorization: 'Bearer ' + tickets[seat],
      'content-type': 'application/json',
    });
    const snap = async (seat) => (await (await fetch(url, { headers: headers(seat) })).json()).snapshot;
    const post = (seat, cmd) =>
      fetch(url + '/commands', { method: 'POST', headers: headers(seat), body: JSON.stringify(cmd) });
    assert.equal((await fetch(url)).status, 403);
    const first = await snap('pilot'),
      cmd = nextCommand(first);
    assert.equal((await post('rill', cmd)).status, 409);
    const [a, b] = await Promise.all([post('pilot', cmd), post('pilot', cmd)]);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    const reconnected = await snap('rill');
    assert.equal(reconnected.revision, 1);
    assert.equal((await post('pilot', { ...cmd, target: 'foe0' })).status, 409);
    assert.equal((await post('rill', { ...cmd, id: 'stale', actor: 'rill' })).status, 409);
    const seats = new Set(['pilot']);
    let state = reconnected;
    while (state.status === 'active') {
      assert(state.revision < 150);
      const actor = currentUnit(state);
      assert.equal(actor.side, 'crew');
      seats.add(actor.id);
      const response = await post(actor.id, nextCommand(state));
      assert.equal(response.status, 200);
      state = (await response.json()).snapshot;
    }
    assert.equal(state.status, 'won');
    assert.equal(seats.size, 3);
    assert.deepEqual(await snap('tovan'), state);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
