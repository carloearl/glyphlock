import test from 'node:test';
import assert from 'node:assert/strict';
import { ownerSheet } from '../src/components/dce/ownerSheet.js';
import { initialShift, ownerExample, totals, admit, undo, sampleReport, covers } from '../src/components/dce/shiftExample.js';

test('the illustrative drawer has a reproducible starting position',()=>{
  const s=initialShift(), t=totals(s);
  assert.deepEqual([t.guests,t.comps,t.cash,t.card,t.door,t.discounts],[78,3,123500,70000,193500,3500]);
  assert.deepEqual([t.opening,t.payouts,t.remaining,t.expected],[30000,6000,3000,147500]);
  assert.equal(t.difference,null);
  assert.equal(totals({...s,count:'1455.00'}).difference,-2000);
  assert.equal(totals({...s,count:'1475.10'}).difference,10);
  for (const count of ['-1','0.009','', '1e4','Infinity']) assert.equal(totals({...s,count}).counted,null);
});
test('every admission can be undone, comps issue no revenue, card sales stay outside the drawer',()=>{
  for (const tender of ['cash','card']) for (let cover=0;cover<covers.length;cover++) {
    const s={...initialShift(),tender,cover}, added=admit(s);
    const before=totals(s), after=totals(added);
    assert.equal(after.door-before.door,covers[cover].cents);
    assert.equal(after.expected-before.expected,tender==='cash'?covers[cover].cents:0);
    assert.equal(after.door,after.cash+after.card);
    assert.equal(after.guests,before.guests+1);
    assert.deepEqual(undo(added),s);
  }
});
test('sample payouts and VIP evidence can change independently of door revenue',()=>{
  const start=initialShift();
  const paid={...start,paid:[true,true],count:'1445.00'};
  const report=sampleReport(paid);
  assert.equal(report.sample,true);
  assert.equal(report.drawer.remaining,0);
  assert.equal(report.drawer.difference,0);
  assert.equal(report.drawer.door,totals(start).door);
  assert.equal(report.review.drawerBalanced,true);
  const missing=sampleReport({...paid,receipt:false});
  assert.equal(missing.review.vipReceiptShown,false);
  assert.deepEqual(missing.drawer,report.drawer);
  assert.equal(totals(start).remaining,3000);
});

test('the short drawer case has three independent review actions and no input markup',()=>{
  const sample = ownerExample();
  const t = totals(sample);
  assert.deepEqual([t.expected,t.counted,t.difference,t.remaining],[147500,145500,-2000,3000]);
  const sheet = ownerSheet(sample);
  for (const item of ['Sample data','$20.00 short','$30.00 pending','VIP-026','Receipt missing','$1,935.00','$1,475.00','$1,455.00']) assert.ok(sheet.includes(item),item);
  assert.equal((sheet.match(/<li>/g)||[]).length,3);
  assert.doesNotMatch(sheet, /<script|<iframe|https?:/i);
  const invalid = ownerSheet({...sample,count:'<img src=x>'});
  assert.doesNotMatch(invalid, /<img/);
  assert.match(invalid,/Count needed/);
});
test('the owner report follows edits and distinguishes an overage from a matching count',()=>{
  const s={...ownerExample(),paid:[true,true],receipt:true,count:'1445.00'};
  const balanced=ownerSheet(s);
  assert.match(balanced,/Sample reconciled/);
  assert.doesNotMatch(balanced,/short|pending|missing/);
  assert.match(ownerSheet({...s,count:'1445.25'}),/\$0.25 over/);
  const card=admit({...s,cover:0,tender:'card'});
  const sheet=ownerSheet(card);
  assert.ok(sheet.includes('$1,965.00') && sheet.includes('$1,445.00'));
});
