import {test} from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step } from '../src/game/dash/dashLogic.js';
import { DASH_POWERUPS, STAGES, chunkRows } from '../src/game/dash/dashLevels.js';
import { buyVehicleUpgrade } from '../src/game/vehicleUpgrades.js';
import { shipStats } from '../src/game/space/spaceLogic.js';
import { makeRacer } from '../src/game/race/raceLogic.js';

test('All routes have level ground at both joins and offer timed Overdrive',()=>{
  for(const chunk of ['aqueduct','switchyard']) {
    const rows = chunkRows(chunk);
    assert.ok(rows.every(row=>row.length===18));
    assert.equal(rows[6][0]+rows[6][17],'##');
  }
  for(const [i] of STAGES.entries()) {
    const run=createRun(i+1);
    const pickup=run.powerups.find(p=>p.kind==='R');
    assert.ok(pickup);
    run.player.x=pickup.x;
    run.player.y=pickup.y+.5;
    run.enemies=[];
    step(run,{fire:true},.01);
    assert.ok(pickup.got);
    assert.equal(run.player.weaponUntil,run.t+DASH_POWERUPS.R.duration);
    assert.equal(run.player.fireCd,.085);
    run.t=run.player.weaponUntil;
    run.player.fireCd=0;
    step(run,{fire:true},.01);
    assert.equal(run.player.fireCd,.19);
  }
});
test('Ship and bike upgrades stay separate and survive a save round trip',()=>{
  let data={parts:500};
  for(const id of ['motor','cell','gyro']) data=buyVehicleUpgrade(data,'sparrow',id);
  for(const id of ['armor','drive','freight']) data=buyVehicleUpgrade(data,'ship',id);
  const saved=JSON.parse(JSON.stringify(data));
  const bike=makeRacer({id:'you',tuning:saved.races.tuning});
  assert.deepEqual([bike.motor,bike.cell,bike.gyro],[1,1,1]);
  const ship=shipStats(0,saved.reach.tuning);
  assert.deepEqual([ship.hull,ship.boost,ship.cargo],[122,127,18]);
  assert.equal(saved.parts,450);
  assert.equal(buyVehicleUpgrade(saved,'ship','motor'),saved);
});
