import assert from 'node:assert/strict';
import test from 'node:test';
import { REELS, advanceReel, dueReel, TASKS, creditFieldJob } from '../src/game/story/chapters.mjs';
import { OBJECTIVES, operationAt, fitDoctrine } from '../src/game/story/operations.mjs';
import { newExpedition, enterOperation, takeTurn, returnToCamp } from '../src/game/party/expedition.mjs';
import { currentUnit, commandFor } from '../src/game/party/rules.mjs';
for (const choice of ['rill', 'tovan'])
  test('origin through epilogue, replay safety and coil for ' + choice, () => {
    let p = newExpedition();
    for (const [i, reel] of REELS.entries()) {
      p = { ...p, cleared: i * 2 };
      assert.equal(dueReel(p), reel);
      for (const [step, { task }] of reel.beats.entries()) {
        const before = p;
        if (task) assert.equal(advanceReel(before, reel.id, step, 'bad'), before);
        const answer =
          task === 'choice'
            ? choice
            : task === 'tune'
              ? 2
              : task === 'knock'
                ? 3
                : task === 'sight'
                  ? 'car'
                  : TASKS[task]?.correct;
        p = advanceReel(p, reel.id, step, answer);
        assert.notEqual(p, before);
        assert.equal(advanceReel(p, reel.id, step, answer), p);
        p = JSON.parse(JSON.stringify(p));
      }
      assert.equal(dueReel(p), null);
    }
    assert.equal(p.mods[choice], 1);
    assert.equal(p.story.seen.length, 6);
  });
test('repeatable dispatches pay once, retain the story, vary weather, world and tactical win conditions', () => {
  let p = { ...newExpedition(), cleared: 10, xp: 775 };
  const objectives = new Set(),
    weather = new Set(),
    worlds = new Set();
  for (let serial = 1; serial <= 16; serial++) {
    const op = operationAt(serial);
    objectives.add(op.type);
    weather.add(op.weatherId);
    worlds.add(op.world);
    assert(OBJECTIVES[op.type].name);
    p = enterOperation(p, 'dispatch-' + serial, 'Pilot', 'vesper');
    for (let turn = 0; p.battle.status === 'active' && turn < 140; turn++) {
      const b = p.battle,
        a = currentUnit(b),
        foes = b.units.filter((u) => u.side === 'foe' && u.hp > 0);
      const foe = foes.find((u) => !b.objective.signals.includes(u.id)) || foes[0];
      let skill = 'strike',
        target = foe.id;
      if (a.side === 'foe') {
        skill = 'intent';
        target = a.intent.target;
      } else if (op.type === 'hold') {
        skill = 'guard';
        target = a.id;
      } else if (op.type === 'trace' && a.flux > 1 && ['pilot', 'tovan'].includes(a.id))
        skill = a.id === 'pilot' ? 'tag' : 'disrupt';
      const cmd = commandFor(b, skill, target, 't' + turn),
        seat = a.side === 'foe' ? 'director' : a.id;
      p = takeTurn(p, cmd, seat);
      assert.equal(takeTurn(p, cmd, seat), p);
    }
    assert.equal(p.battle.status, 'won');
    assert.equal(p.operations, serial);
    assert.equal(p.cleared, 10);
    if (op.type === 'hold') assert(p.battle.units.some((u) => u.side === 'foe' && u.hp > 0));
    p = returnToCamp(p);
  }
  assert.equal(objectives.size, 4);
  assert.equal(weather.size, 3);
  assert.equal(worlds.size, 5);
});

test('crew specialization unlocks and first-person assignment rewards are enforced', () => {
  let p = newExpedition();
  const paid = creditFieldJob(p, 1);
  assert.equal(paid.salvage, 2);
  assert.equal(creditFieldJob(paid, 1), paid);
  assert.equal(creditFieldJob(p, 2), p);
  assert.equal(fitDoctrine(p, 'breacher'), p);
  p = { ...p, cleared: 10, operations: 6, xp: 775 };
  for (const id of ['channel', 'triage', 'breacher']) {
    const b = enterOperation(fitDoctrine(p, id), 'room' + id, 'Op', 'kiln').battle;
    assert.equal(b.doctrine, id);
    if (id === 'breacher') assert(b.units.filter((u) => u.side === 'foe').every((u) => u.marked));
    if (id === 'channel') {
      b.units[1].flux = 1;
      const s = takeTurn({ ...p, battle: b }, commandFor(b, 'guard', 'pilot', 'one'), 'pilot');
      assert.equal(s.battle.units[1].flux, 2);
    }
    if (id === 'triage') {
      b.units[1].hp = 0;
      const s = takeTurn({ ...p, battle: b }, commandFor(b, 'guard', 'pilot', 'one'), 'pilot');
      assert(s.battle.units[1].hp > 0);
      assert(s.battle.triageUsed);
    }
  }
});
