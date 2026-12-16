import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZONES,
  RANKS,
  MAX_ACTIVE,
  shipStats,
  rankFor,
  contractBoard,
  newReach,
  readReach,
  accept,
  abandon,
  credit,
  load,
  cargoUsed,
  dock,
  wreck,
  raiderCount,
  zoneById,
} from '../src/game/space/spaceLogic.js';

test('the system has one safe station and four zones with threat', () => {
  assert.equal(ZONES.filter((z) => z.safe).length, 1);
  assert.equal(zoneById('deck').safe, true);
  assert.equal(raiderCount(zoneById('deck')), 0);
  for (const z of ZONES.filter((x) => !x.safe)) assert.ok(raiderCount(z) >= 2);
  assert.ok(raiderCount(zoneById('gate')) > raiderCount(zoneById('belt')));
});

test('ranks grow the ship', () => {
  assert.equal(rankFor(0), 0);
  assert.equal(rankFor(RANKS[2]), 2);
  const a = shipStats(0);
  const b = shipStats(RANKS[4]);
  for (const k of ['hull', 'shield', 'cargo', 'gunDmg', 'speed']) assert.ok(b[k] > a[k], k);
});

test('the board is the same for a seed and offers three different jobs', () => {
  const a = contractBoard(42, 0);
  assert.deepEqual(a, contractBoard(42, 0));
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((c) => c.kind)).size, 3);
  for (const c of a) {
    assert.ok(c.need >= 1 && c.parts > 0 && c.standing > 0);
    assert.ok(zoneById(c.zone));
  }
});

test('accepting, crediting and dropping contracts', () => {
  let r = newReach();
  const bounty = { id: 'b', kind: 'bounty', zone: 'gate', unit: 'kill', need: 2, have: 0, parts: 9, standing: 20 };
  const patrol = { id: 'p', kind: 'patrol', zone: 'belt', unit: 'kill', need: 2, have: 0, parts: 6, standing: 14 };
  const courier = { id: 'c', kind: 'courier', zone: 'vesper', unit: 'drop', need: 1, have: 0, parts: 8, standing: 14 };
  r = accept(r, bounty);
  r = accept(r, bounty);
  assert.equal(r.active.length, 1);
  r = accept(r, patrol);
  r = accept(r, courier);
  assert.equal(r.crate, true);
  assert.equal(accept(r, { ...bounty, id: 'x' }).active.length, MAX_ACTIVE);
  // A kill at the gate counts for the bounty but not for the belt patrol.
  let res = credit(r, { unit: 'kill', zone: 'gate' });
  assert.equal(res.reach.active.find((c) => c.id === 'b').have, 1);
  assert.equal(res.reach.active.find((c) => c.id === 'p').have, 0);
  res = credit(res.reach, { unit: 'kill', zone: 'gate' });
  assert.deepEqual(res.met.map((c) => c.id), ['b']);
  // The drop only counts at the Vesper relay.
  assert.equal(credit(res.reach, { unit: 'drop', zone: 'belt' }).met.length, 0);
  assert.equal(credit(res.reach, { unit: 'drop', zone: 'vesper' }).met.length, 1);
  r = abandon(res.reach, 'c');
  assert.equal(r.crate, false);
});

test('the hold has a size and is lost when the ship is destroyed', () => {
  let r = newReach();
  let res = load(r, 'ore', 5, 6);
  assert.equal(res.fit, 5);
  res = load(res.reach, 'core', 5, 6);
  assert.equal(res.fit, 1);
  assert.equal(cargoUsed(res.reach), 6);
  assert.equal(load(res.reach, 'ore', 1, 6).fit, 0);
  r = wreck(res.reach);
  assert.equal(cargoUsed(r), 0);
});

test('docking delivers cargo, pays parts, sells the rest and refreshes the board', () => {
  const mine = { id: 'm', kind: 'mine', zone: 'belt', unit: 'ore', need: 4, have: 0, parts: 7, standing: 14 };
  const salvage = { id: 's', kind: 'salvage', zone: 'wrecks', unit: 'core', need: 3, have: 0, parts: 9, standing: 20 };
  const reach = { ...newReach(), seed: 5, active: [mine, salvage], cargo: { ore: 6, core: 1 } };
  const out = dock({ parts: 10, other: 'kept', reach });
  assert.deepEqual(out.finished.map((c) => c.id), ['m']);
  // 2 ore left over sell for 2 parts; the one core goes to the salvage contract.
  assert.equal(out.sold, 2);
  assert.equal(out.parts, 9);
  assert.equal(out.data.parts, 19);
  assert.equal(out.data.other, 'kept');
  assert.equal(out.data.reach.standing, 14);
  assert.equal(out.data.reach.active.length, 1);
  assert.equal(out.data.reach.active[0].have, 1);
  assert.deepEqual(out.data.reach.cargo, { ore: 0, core: 0 });
  assert.notEqual(out.data.reach.seed, 5);
  // Nothing finished: the board stays the same.
  assert.equal(dock({ reach: { ...newReach(), seed: 9 } }).data.reach.seed, 9);
});

test('a broken save is repaired', () => {
  const r = readReach({ reach: { standing: 30, active: 'nope', cargo: null } });
  assert.equal(r.standing, 30);
  assert.deepEqual(r.active, []);
  assert.deepEqual(r.cargo, { ore: 0, core: 0 });
});
