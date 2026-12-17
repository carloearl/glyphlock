import React, {useEffect, useRef, useState} from 'react';
import { createPortal } from 'react-dom';
import { ownerSheet } from './ownerSheet';
import { useLocation } from 'react-router-dom';
import { DoorOpen, Car, FileSignature, Receipt, ClipboardCheck, RotateCcw, ArrowRight, Download, Check, AlertCircle, ChevronRight } from 'lucide-react';
import { initialShift, ownerExample, totals, admit, undo, sampleReport, covers, drivers, vip } from './shiftExample';
import './ShiftWalkthrough.css';

const tabs = [
  ['Door', DoorOpen], ['Drivers', Car], ['VIP', FileSignature],
  ['Closeout', Receipt], ['Review', ClipboardCheck],
];
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',
  minimumFractionDigits:cents%100?2:0}).format(cents/100);
const when = ['9:00 PM','10:35 PM','11:50 PM','4:00 AM','After close'];
function Row({label,amount,bold}) {
  return <div className={bold?'shift-line emp':'shift-line'}><span>{label}</span><strong>{amount}</strong></div>;
}
function Flag({ok,children}) {
  const Icon=ok?Check:AlertCircle;
  return <span className={ok?'shift-flag ok':'shift-flag'}><Icon aria-hidden size={16}/>{children}</span>;
}
function Selector({items,current,choose,label}) {
  return <div className="shift-select" role="group" aria-label={label}>{items.map((item,i)=>
    <button type="button" key={item} aria-pressed={i===current} onClick={()=>choose(i)}>{item}</button>)}</div>;
}
export default function ShiftWalkthrough() {
  const reportDialog=useRef(null);
  const [shift,set]=useState(initialShift);
  const [index,show]=useState(0);
  const [message,tell]=useState('');
  const top=useRef(null);
  const location=useLocation();
  const t=totals(shift);
  const price=covers[shift.cover].cents;
  const ready=shift.receipt && !t.remaining && t.difference===0;
  const missing=t.difference===null;
  const go=i=>{show(i);tell('');};
  const change=patch=>{set(s=>({...s,...patch}));tell('');};
  const jump=i=>{
    go(i);
    top.current?.scrollIntoView({block:'start'});
    top.current?.focus({preventScroll:true});
  };
  useEffect(()=>{
    const follow=()=>{
      const value=location.hash.slice(1).toLowerCase();
      if (value==='owner-review') {
        set(ownerExample());
        jump(4);
        tell('Three open items. Select one to inspect it or preview the owner report.');
      } else if (value==='shift') jump(0);
      else if(value.startsWith('shift-')) {
        const step=tabs.findIndex(([name])=>name.toLowerCase()===value.slice(6));
        if (step>=0) jump(step);
      }
    };
    const frame=requestAnimationFrame(follow);
    return ()=>cancelAnimationFrame(frame);
  },[location.hash,location.key]);
  const download=(sheet=false)=>{
    const data=sheet?ownerSheet(shift):JSON.stringify(sampleReport(shift),null,2);
    const url=URL.createObjectURL(new Blob([data],{type:sheet?'text/html;charset=utf-8':'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download=sheet?'DCE-Owner-Review.html':'DCE-sample-shift.json';a.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    tell('Sample report prepared. Check your downloads.');
  };
  const left=[
    <>
      <h3>Ring a cover</h3>
      <p>Choose an admission and see where the money lands. The first 78 entries are already in the sample.</p>
      <Selector label="Admission type" current={shift.cover} choose={cover=>change({cover})}
        items={covers.map(c=>c.cents?c.label+' '+money(c.cents):c.label)}/>
      {!!price && <Selector label="Tender" items={['Cash','Card']} current={shift.tender==='cash'?0:1}
        choose={i=>change({tender:i?'card':'cash'})}/>}
      <div className="shift-actions">
        <button type="button" className="shift-primary" disabled={shift.entries.length>=100} onClick={()=>{
          set(admit);tell(price?money(price)+' added to '+shift.tender+' sales.':'Comp recorded. Sales unchanged.');
        }}>Add {price?money(price)+' '+shift.tender:'a comp'}</button>
        <button type="button" disabled={!shift.entries.length} onClick={()=>{set(undo);tell('Last sample entry removed.');}}>Undo entry</button>
      </div>
      {shift.entries.length>=100 && <p>100 new entries. Undo or reset to practice again.</p>}
    </>,
    <>
      <h3>Trace a referral</h3>
      <p>Each drop pays $30 in this example. Mark a payout to see what leaves the drawer. Cover sales stay the same.</p>
      {drivers.map((d,i)=><div key={d.label} className="shift-driver">
        <span><b>{d.label}</b><small>{d.guests} guests · {d.drops} {d.drops===1?'drop':'drops'}</small></span>
        <button type="button" aria-label={d.label+' payout'} aria-pressed={shift.paid[i]} onClick={()=>{
          change({paid:shift.paid.map((p,n)=>n===i?!p:p)});
          tell(d.label+(shift.paid[i]?' returned to pending.':' marked paid in the example.'));
        }}>{shift.paid[i]?'Paid · undo ':'Mark paid '}{money(d.cents*d.drops)}</button>
      </div>)}
    </>,
    <>
      <h3>A VIP visit crosses midnight</h3>
      <p>Follow one room from the agreement to its receipt. Both times belong to the same night shift.</p>
      <Row label={vip.room+' · '+vip.minutes+' minutes'} amount={money(vip.cents)}/>
      <Row label="Service window" amount={vip.open+' – '+vip.end}/>
      <Row label="Agreement reference" amount={vip.ref}/>
      <button type="button" className="shift-primary" onClick={()=>change({receipt:!shift.receipt})}>{shift.receipt?'Simulate a missing receipt':'Restore sample receipt'}</button>
    </>,
    <>
      <h3>Count the drawer</h3>
      <p>The opening float and cash admissions go in. Paid driver drops come out. Card and VIP totals stay separate.</p>
      <label>Counted cash in dollars
        <input type="text" inputMode="decimal" placeholder="0.00" maxLength={10} value={shift.count}
          aria-invalid={!!shift.count&&missing} onChange={e=>change({count:e.target.value})}/>
      </label>
      {shift.count && missing && <p>Enter dollars with up to two decimal places.</p>}
      <div className="shift-actions">
        <button type="button" onClick={()=>change({count:((t.expected-2000)/100).toFixed(2)})}>Try a $20 shortage</button>
        <button type="button" onClick={()=>change({count:(t.expected/100).toFixed(2)})}>Try a balanced count</button>
      </div>
    </>,
    <>
      <h3>{ready?'Sample reconciled':'Owner review'}</h3>
      <p>{ready?'The count matches and the sample evidence is present.':'Select a row to inspect the underlying step. This review never closes a real shift.'}</p>
      {[[1,!t.remaining,t.remaining?money(t.remaining)+' in pending payouts':'Driver payouts accounted for'],
        [2,shift.receipt,shift.receipt?'VIP receipt present':'VIP receipt missing'],
        [3,t.difference===0,missing?'Drawer count needed':t.difference===0?'Drawer count balanced':money(t.difference)+' drawer difference']].map(([step,ok,label])=>
        <button type="button" className="shift-review" key={step} onClick={()=>jump(step)}><Flag ok={ok}>{label}</Flag><ChevronRight size={16}/></button>)}
      <button type="button" className="shift-primary" onClick={()=>reportDialog.current?.showModal()}>Preview owner report <ArrowRight size={16}/></button>
      <div className="shift-actions">
        <button type="button" onClick={()=>download(true)}><Download size={16}/> Owner report · HTML</button>
        <button type="button" onClick={()=>download()}><Download size={16}/> Sample data · JSON</button>
      </div>
      {createPortal(<dialog ref={reportDialog} className="dce-owner-dialog" aria-label="Sample owner report">
        <div className="dce-owner-buttons">
          <button type="button" onClick={()=>download(true)}>Save offline report</button>
          <button type="button" onClick={()=>reportDialog.current?.close()}>Close report</button>
        </div>
        <p>Open the saved HTML file in a browser to print or save as PDF.</p>
        <iframe title="Printable DCE sample" sandbox="" srcDoc={ownerSheet(shift)} />
      </dialog>,document.body)}
    </>
  ];
  const right=[
    <>
      <h4>Admission mix</h4>
      {covers.map((c,i)=>{
        const n=shift.cash[i]+shift.card[i];
        return <div className="shift-bar" key={c.label}>
          <span>{c.label}</span><span className="shift-rail"><i style={{width:(100*n/t.guests)+'%'}}/></span><strong>{n}</strong>
        </div>;
      })}
      <Row label="Promo savings" amount={money(t.discounts)}/>
      <Row label="Door sales" amount={money(t.door)} bold/>
    </>,
    <>
      <h4>Driver ledger</h4>
      <Row label="Guests referred" amount="11"/>
      <Row label="Eligible drops" amount="3"/>
      <Row label="Cash paid out" amount={money(t.payouts)}/>
      <Row label="Still due" amount={money(t.remaining)}/>
      <Row label="Expected drawer" amount={money(t.expected)} bold/>
    </>,
    <>
      <h4>Sample evidence</h4>
      <Flag ok>Terms matched to {vip.ref}</Flag>
      <Flag ok>Service window recorded</Flag>
      <Flag ok={shift.receipt}>{shift.receipt?'Receipt linked to '+vip.ref:'Hold for manager review'}</Flag>
      <Row label="Separate VIP amount" amount={money(vip.cents)} bold/>
      <p>Sample references only. No signature, charge or customer data.</p>
    </>,
    <>
      <h4>Cash reconciliation</h4>
      <Row label="Opening float" amount={money(t.opening)}/>
      <Row label="Cash covers" amount={money(t.cash)}/>
      <Row label="Paid drops" amount={money(-t.payouts)}/>
      <Row label="Expected" amount={money(t.expected)} bold/>
      <Row label="Counted" amount={missing?'Awaiting count':money(t.counted)}/>
      <Flag ok={t.difference===0}>{missing?'Count required':t.difference===0?'Balanced':money(Math.abs(t.difference))+(t.difference<0?' short · recount cash':' over · check entries')}</Flag>
    </>,
    <>
      <h4>Night shift summary</h4>
      <Row label="Cash covers" amount={money(t.cash)}/>
      <Row label="Card covers" amount={money(t.card)}/>
      <Row label="Door sales" amount={money(t.door)} bold/>
      <Row label="VIP · separate" amount={money(vip.cents)}/>
      <Row label="Driver cash paid" amount={money(t.payouts)}/>
      <Row label="Drawer difference" amount={missing?'Uncounted':money(t.difference)}/>
    </>
  ];
  return <section className="dce-shift" id="shift" ref={top} tabIndex={-1} aria-label="DCE sample shift">
    <div className="shift-cap"><span>Owner walkthrough &nbsp; / &nbsp; Sample data</span>
      <button type="button" onClick={()=>{set(initialShift());go(0);tell('Original sample restored.');}}><RotateCcw size={14}/> Reset shift</button></div>
    <h2>One night at the door</h2>
    <p>Try all five stations. Changes stay on this page. The example excludes service fees, tips, labor and cash drops to the safe.</p>
    <div className="shift-board">
      <div className="shift-stats">
        {[['Admissions',t.guests],['Cash covers',money(t.cash)],['Card covers',money(t.card)],['Door sales',money(t.door)]].map(([k,v])=>
          <div key={k}><span>{k}</span><strong>{v}</strong></div>)}
      </div>
      <div className="shift-steps" role="group" aria-label="Sample shift stations">{tabs.map(([label,Icon],i)=>
        <button type="button" key={label} aria-pressed={index===i} onClick={()=>go(i)}>
          <Icon size={17} aria-hidden/>{label}
        </button>)}</div>
      <div className="shift-grid">
        <div className="shift-step"><div className="shift-kicker">0{index+1} &nbsp; / &nbsp; {when[index]}</div>
          {left[index]}
          <div className="shift-message" role="status">{message}</div>
        </div>
        <div className="shift-slip" aria-live="polite">{right[index]}</div>
      </div>
      <div className="shift-footer">
        <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('glyph:open',{detail:{
          guide:['DCE walkthrough','DCE driver payout','DCE VIP receipt','DCE drawer shortage','DCE owner report'][index]
        }}))}>Ask Glyph</button>
        <button type="button" onClick={()=>jump((index+1)%tabs.length)}>{index===4?'Back to door':'Next · '+tabs[index+1][0]}<ArrowRight size={16}/></button>
      </div>
    </div>
  </section>;
}
