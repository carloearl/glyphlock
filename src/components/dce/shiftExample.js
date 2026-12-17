// Public, fictional walkthrough only. All currency values are integer cents.
// It has no persistence, payments, operator permissions or ledger dependencies.
export const covers = [
  { label:'Standard', cents:3000 },
  { label:'Early entry', cents:2000 },
  { label:'Military', cents:1000 },
  { label:'Promo', cents:2500 },
  { label:'Comp', cents:0 }
];
export const drivers = [
  { label:'Route A', guests:7, drops:2, cents:3000 },
  { label:'Route B', guests:4, drops:1, cents:3000 }
];
export const vip = {ref:'VIP-026', minutes:30, cents:24000, room:'Suite 2', open:'11:50 PM', end:'12:20 AM'};
export const initialShift = () => ({
  cash:[28,12,3,5,3], card:[16,8,1,2,0], paid:[true,false],
  receipt:true, count:'', entries:[], cover:0, tender:'cash'
});
export function totals(shift) {
  const sum = (arr) => arr.reduce((total,n)=>total+n,0);
  const sales = method => sum(shift[method].map((n,i)=>n*covers[i].cents));
  const cash=sales('cash'), card=sales('card');
  const guests=sum(shift.cash)+sum(shift.card);
  const payouts=sum(drivers.map((d,i)=>shift.paid[i]?d.drops*d.cents:0));
  const remaining=sum(drivers.map(d=>d.drops*d.cents))-payouts;
  const opening=30000;
  const expected=opening+cash-payouts;
  const counted=/^\d{1,7}(?:\.\d{1,2})?$/.test(shift.count) ? Math.round(Number(shift.count)*100) : null;
  return {guests, comps:shift.cash[4], discounts:500*(shift.cash[3]+shift.card[3]),
    cash, card, door:cash+card, opening, payouts, remaining, expected, counted,
    difference:counted===null?null:counted-expected};
}
export function ownerExample() {
  const sample = initialShift();
  const {expected} = totals(sample);
  return {...sample, count:((expected-2000)/100).toFixed(2), receipt:false};
}

export function admit(shift) {
  if (shift.entries.length>=100) return shift;
  const method=shift.cover===4?'cash':shift.tender;
  const counts=shift[method].slice();
  counts[shift.cover]++;
  return {...shift, [method]:counts, entries:[...shift.entries,{method, index:shift.cover}]};
}
export function undo(shift) {
  const last=shift.entries.at(-1);
  if (!last) return shift;
  const counts=shift[last.method].slice();
  counts[last.index]--;
  return {...shift, [last.method]:counts, entries:shift.entries.slice(0,-1)};
}
export function sampleReport(shift) {
  const t=totals(shift);
  return {sample:true, description:'Fictional DCE shift rehearsal. No real transactions or signatures.', currency:'USD', moneyUnit:'cents',
    admissions:covers.map(({label,cents},i)=>({label,cents,cash:shift.cash[i],card:shift.card[i]})),
    drawer:t, referrals:drivers.map((d,i)=>({...d,paid:shift.paid[i]})),
    separateVipExample:{...vip, receiptShown:shift.receipt},
    review:{drawerBalanced:t.difference===0,referralsPaid:t.remaining===0,vipReceiptShown:shift.receipt}};
}
