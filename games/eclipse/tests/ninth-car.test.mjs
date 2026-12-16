import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MARKS, TOWER_MARKS, CASES, recoverMark, discovered, tuneOrder, orderFor, solveDial, routeDone, routeOpen, clearRoute} from '../src/game/story/signals.mjs';
import {REELS} from '../src/game/story/chapters.mjs';

test('The signal archive accepts each authored fare once and keeps prior progress',()=>{
  let p={parts:10,ops:{existing:true},ledgerSeen:43};
  assert.equal(MARKS.length,14);
  assert.equal(TOWER_MARKS.length,8);
  assert.equal(new Set(MARKS.map(m=>m.id)).size,14);
  for(const m of TOWER_MARKS)assert(Math.hypot(m.x,m.z)<24);
  assert.equal(recoverMark(p,'injected'),p);
  assert.equal(solveDial(p,'0124'),p);
  p=solveDial(p,'1204');
  assert.equal(solveDial(p,'1204'),p);
  assert.equal(p.parts,12);
  assert.equal(tuneOrder(p,'courier'),p);
  assert.equal(orderFor(p),'medic');
  for(const m of MARKS){
    p=recoverMark(p,m.id);
    assert.equal(recoverMark(p,m.id),p);
    if(discovered(p).length===8)assert.equal(p.parts,36);
  }
  assert.equal(p.parts,68);
  assert.equal(orderFor(tuneOrder(p,'courier')),'courier');
  assert.equal(orderFor(tuneOrder(p,'signal')),'signal');
  assert.equal(tuneOrder(p,'fake'),p);
  assert.equal(p.ledgerSeen,43);
  assert(p.ops.existing);
});

test('Open the rail line one station at a time, independently of squad salvage',()=>{
  const campaign={cleared:0,salvage:3};
  let p={partyExpedition:campaign};
  for(const n of [-1,0,1.25,2,6])assert.equal(clearRoute(p,n),p);
  for(let i=1;i<=5;i++){
    assert.equal(CASES[i-1].place,REELS[i-1].place);
    assert(routeOpen(p,i));
    assert(!routeDone(p,i));
    assert(!routeOpen(p,i+1));
    p=clearRoute(p,i);
    assert(routeDone(p,i));
    assert.equal(clearRoute(p,i),p);
    assert.equal(p.partyExpedition,campaign);
  }
  assert(routeOpen({partyExpedition:{fieldJobs:{2:true}}},3));
  assert(routeOpen({partyExpedition:{cleared:10}},5));
});
