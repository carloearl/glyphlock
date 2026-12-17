import { sampleReport } from './shiftExample.js';

const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const usd = cents => cents === null ? 'Not counted' : currency.format(cents/100);

// Keep all inputs numeric or drawn from the fixed examples. Never serialize the raw input field.
// The standalone sheet needs neither a network connection nor a script to print.
export function ownerSheet(shift) {
  const { drawer:t, admissions, referrals, separateVipExample:v } = sampleReport(shift);
  const variance = t.difference === null ? 'Count needed' : t.difference === 0 ? 'Balanced'
    : usd(Math.abs(t.difference)) + (t.difference < 0 ? ' short' : ' over');
  const tasks = [
    t.difference === null ? 'Count the cash and enter the total in Closeout.'
      : t.difference !== 0 && 'Recount the drawer. Check cash covers and paid driver slips against the shift.',
    t.remaining > 0 && 'Review '+usd(t.remaining)+' in pending driver payouts. Only paid cash leaves the drawer.',
    !v.receiptShown && 'Find the missing receipt for '+v.ref+' and compare it with the agreement.'
  ].filter(Boolean);
  const row = (name,amount) => '<div class="line"><span>'+name+'</span><b>'+amount+'</b></div>';
  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DCE · Sample night shift · Owner review</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e9eef5;color:#111827;font:15px/1.4 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:820px;margin:20px auto;padding:32px;background:white;border-top:5px solid #0e7490}
header,.line{display:flex;justify-content:space-between;align-items:center;gap:12px}
header{color:#0e6077;text-transform:uppercase;letter-spacing:1.6px;font-weight:800;font-size:12px}
h1{font-size:32px;line-height:1.12;letter-spacing:-1px;margin:18px 0 4px}
h2{font-size:17px;margin:16px 0 7px}p{margin:4px 0;color:#425064}
.metrics,.pair{display:grid;gap:18px;grid-template-columns:1fr 1fr}
.metrics{grid-template-columns:repeat(3,1fr);background:#111c30;color:white;margin-top:18px;padding:18px;border-radius:12px;font-size:13px}
.metrics strong{display:block;font-size:22px;overflow-wrap:anywhere}.line{padding:5px 0;border-bottom:1px solid #dae1e9}
table{width:100%;border-collapse:collapse;text-align:right}th,td{padding:5px 4px;border-bottom:1px solid #dae1e9}
th:first-child,td:first-child{text-align:left}thead{font-size:12px;color:#425064}
aside{padding:12px 16px;border-left:4px solid ${tasks.length?'#bc4264':'#087b62'};background:${tasks.length?'#fff1f5':'#ecfdf5'};margin:18px 0}
aside h2{margin-top:0}ul{margin:4px 0;padding-left:20px}li+li{margin-top:4px}
footer{font-size:12px;color:#49566a}section,table,aside{break-inside:avoid}
@media screen and (max-width:620px){main{padding:16px;margin:0}body{font-size:13px}.metrics,.pair{grid-template-columns:1fr;gap:6px}
.metrics div{display:flex;justify-content:space-between;align-items:center;gap:8px}.metrics strong{font-size:16px}th,td{padding:5px 1px}}
@page{size:letter;margin:0.45in}
@media print{body{background:white;font-size:10pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}main{margin:0;padding:14px 0 0}
.metrics{color:#111827;border:1px solid #98a4b3;background:white;padding:12px}.metrics strong{font-size:17px}.line,td,th{padding:4px 0}h1{font-size:25px}}
</style></head>
<body><main>
<header><span>GlyphLock / DCE</span><span>Sample data</span></header>
<h1>Night shift owner review</h1>
<p>Fictional shift · 9 PM to 8 AM · ${t.guests} admissions · ${t.comps} comps</p>
<div class="metrics">
<div>Door sales<strong>${usd(t.door)}</strong></div>
<div>Expected cash<strong>${usd(t.expected)}</strong></div>
<div>Drawer check<strong>${variance}</strong></div>
</div>
<aside><h2>${tasks.length ? 'Follow up before closing' : 'Sample reconciled'}</h2>
${tasks.length ? '<ul>'+tasks.map(task=>'<li>'+task+'</li>').join('')+'</ul>' : '<p>Cash matches, all driver payouts are recorded and the sample VIP receipt is present.</p>'}</aside>
<section><h2>Admissions</h2>
<table><thead><tr><th>Cover</th><th>Price</th><th>Cash</th><th>Card</th><th>Sales</th></tr></thead>
<tbody>${admissions.map(a=>`<tr><td>${a.label}</td><td>${usd(a.cents)}</td><td>${a.cents?a.cash:'—'}</td><td>${a.cents?a.card:'—'}</td><td>${usd((a.cash+a.card)*a.cents)}</td></tr>`).join('')}</tbody></table>
<p>Cash and card columns count paid entries. Comped guests enter free. Promo discounts of ${usd(t.discounts)} are already reflected in door sales.</p></section>
<div class="pair"><section><h2>Drawer reconciliation</h2>
${row('Opening float',usd(t.opening))}${row('Cash covers',usd(t.cash))}${row('Driver cash paid',usd(-t.payouts))}${row('Expected',usd(t.expected))}${row('Counted',usd(t.counted))}
</section><section><h2>Sales and referrals</h2>
${row('Cash sales',usd(t.cash))}${row('Card sales',usd(t.card))}
${referrals.map(d=>row(d.label+' · '+d.drops+(d.drops===1?' drop':' drops'),usd(d.cents*d.drops)+(d.paid?' paid':' pending'))).join('')}
${row('Driver balance',usd(t.remaining))}
</section></div>
<section><h2>VIP · Separate from door sales</h2>
${row(v.ref+' · '+v.room,usd(v.cents))}<p>${v.open} to ${v.end} · ${v.minutes} minutes · Same night shift · Receipt ${v.receiptShown?'present':'missing'}</p></section>
<hr style="border:none;border-top:1px solid #b9c3ce;margin:16px 0 9px">
<footer>Practice only. No payments, signatures or live venue records. This example excludes service fees, tips, labor and safe drops. All amounts in USD.</footer>
</main></body></html>`;
}
