import { DOCTRINES, configureEncounter, objectiveAt, operationAt } from '../story/operations.mjs';
import { CHAPTERS, SEATS, createBattle, resolveTurn } from './rules.mjs';

export function newExpedition() {
  return { version: 1, cleared: 0, xp: 0, salvage: 0, mods: { pilot: 0, rill: 0, tovan: 0 }, battle: null };
}
export function enterEncounter(p, id, callsign, chassis, link = null) {
  if (p.battle || p.cleared >= 2 * CHAPTERS.length) return p;
  return {
    ...p,
    battle: configureEncounter(
      createBattle({ id, stage: p.cleared, xp: p.xp, mods: p.mods, callsign, chassis, link }),
      objectiveAt(p.cleared),
    ),
  };
}
export function enterOperation(p, id, callsign, chassis, link = null) {
  if (p.battle || p.cleared !== CHAPTERS.length * 2) return p;
  const op = operationAt((p.operations || 0) + 1);
  const battle = configureEncounter(
    createBattle({ id, stage: op.stage, xp: p.xp, mods: p.mods, callsign, chassis, link }),
    op.type,
    op,
  );
  const doctrine = DOCTRINES.find((d) => d.id === p.doctrine && (p.operations || 0) >= d.at);
  if (doctrine) battle.doctrine = doctrine.id;
  if (battle.doctrine === 'breacher')
    battle.units
      .filter((u) => u.side === 'foe')
      .forEach((u) => {
        u.marked = true;
      });
  return { ...p, battle };
}
export function takeTurn(p, cmd, seat) {
  if (!p.battle) throw Error('No active encounter');
  const b = resolveTurn(p.battle, cmd, seat);
  if (b === p.battle) return p;
  if (
    b.operation &&
    b.status === 'won' &&
    p.battle.status === 'active' &&
    b.operation === (p.operations || 0) + 1
  ) {
    const reward = rewards(b.stage);
    return {
      ...p,
      battle: b,
      operations: b.operation,
      xp: p.xp + reward.xp,
      salvage: p.salvage + reward.salvage,
    };
  }
  if (!b.operation && b.status === 'won' && p.battle.status === 'active' && b.stage === p.cleared) {
    const reward = rewards(b.stage);
    return {
      ...p,
      battle: b,
      cleared: p.cleared + 1,
      xp: p.xp + reward.xp,
      salvage: p.salvage + reward.salvage,
    };
  }
  return { ...p, battle: b };
}
export function rewards(stage) {
  return stage % 2 ? { xp: 100, salvage: 3 } : { xp: 55, salvage: 2 };
}
export function returnToCamp(p) {
  if (!p.battle || p.battle.status === 'active') return p;
  return { ...p, battle: null };
}
export function train(p, seat) {
  if (p.battle || p.salvage < 2 || !SEATS.includes(seat) || p.mods[seat] >= 3) return p;
  return { ...p, salvage: p.salvage - 2, mods: { ...p.mods, [seat]: p.mods[seat] + 1 } };
}
