import assert from 'node:assert/strict';
import test from 'node:test';
import { primeBonus, primeRank, upgradePrime } from '../src/game/eclipsePrime.mjs';
import { createBattle } from '../src/game/party/rules.mjs';

test('a legacy pilot can install each phase once, earns combat stats, and keeps the rest of the save', () => {
  const original = { parts: 90, armory: [{ id: 'existing' }] };
  const battle = link => createBattle({ id: 'forge-test', link }).units.filter(unit => ['pilot','rill','tovan'].includes(unit.id));
  const before = battle({});
  let data = original;
  for (let i = 0; i < 12; i++) {
    const old = data;
    data = upgradePrime(old, i);
    assert.equal(data.parts, old.parts - (2 + i));
    assert.equal(upgradePrime(data, i), null);
    const [pilot, ...allies] = battle(data);
    const bonus = primeBonus(i + 1);
    assert.equal(pilot.power, before[0].power + bonus.attack);
    assert.equal(pilot.maxHp, before[0].maxHp + bonus.hp);
    assert.deepEqual(allies, before.slice(1));
  }
  assert.equal(upgradePrime(data, 12), null);
  assert.equal(upgradePrime({ parts: 1 }, 0), null);
  assert.equal(primeRank({ glyphbotPhase: '2' }), 0);
  assert.equal(original.parts, 90);
  assert.equal(data.armory, original.armory);
});
