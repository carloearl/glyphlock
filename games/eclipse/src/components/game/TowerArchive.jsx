import { useState } from 'react';
import { loadProgress,saveProgress } from '@/game/progression';
import { flushSave } from '@/lib/eclipseAccount';
import { REELS } from '@/game/story/chapters.mjs';
import { MARKS,CASES,routeOpen,routeDone,ORDERS,discovered,orderFor,tuneOrder,solveDial } from '@/game/story/signals.mjs';

export default function TowerArchive({dial,progress,onChange,onStory,onReplay}) {
  const [code,setCode]=useState('');
  const [error,setError]=useState(false);
  const [tab,setTab]=useState('Routes');
  const count=discovered(progress).length;
  const has=id=>progress.meridian?.marks?.[id];
  function apply(next) {
    onChange(saveProgress(next));
    void flushSave();
  }
  function press(k){
    if(k==='Reset'){setCode('');setError(false);return;}
    const entry=(error?'':code)+k;
    setCode(entry);setError(false);
    if(entry.length===4){
      const initial=loadProgress(),next=solveDial(initial,entry);
      if(next===initial)setError(true);
      else apply(next);
    }
  }
  return <article className="fare">
    <header><small>MERIDIAN RAIL  /  {count} OF {MARKS.length} FARES</small>
      <h3>{dial?'Last departure':'The Ninth Car'}</h3></header>
    {dial?has('key')?<section><b>12:04 · Manifest restored</b>
      <p>{MARKS.find(m=>m.id==='key').text}</p><p>Ada’s note reads “If they ask for a head count, tell them I’m still boarding.”</p>
    </section>:<>
      <p>Enter the missing departure in hours and minutes. The station bell struck noon. Four minutes later the last wheels crossed the switch.</p>
      <output aria-live="polite">{(code+'––––').slice(0,2)} : {(code+'––––').slice(2,4)}</output>
      <div className="fare-pad">{[1,2,3,4,5,6,7,8,9,'Reset',0].map(k=><button type="button" key={k} onClick={()=>press(k)}>{k}</button>)}</div>
      {error&&<p role="alert">No train logged at this time. Try again from noon.</p>}
    </>:<>
      {count===MARKS.length?<section><b>Hidden recording · 12:06</b>
      “This is Ada. I left my name off the ledger too. I thought if I counted every passenger twice, someone might remember to count me.” A little boy interrupts. “I did.”</section>:
      <p>{routeDone(progress,5)?'The train is back on the platform. Find every fare to hear Ada’s final message.':'Eight cars arrived at Meridian. Find the ninth before the Array closes the line.'}</p>}
      <nav>{['Orders','Clues','Routes'].map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      {tab==='Orders'&&<>
        <p>Choose one crew order for your next field assignment.</p>
        {ORDERS.map(o=><button key={o.id} type="button" disabled={count<o.need} aria-pressed={orderFor(progress)===o.id}
          onClick={()=>apply(tuneOrder(loadProgress(),o.id))}>
          <b>{o.name}{count<o.need?' · '+o.need+' clues':orderFor(progress)===o.id?' · Equipped':''}</b>{o.detail}</button>)}
      </>}
      {tab==='Clues'&&<>
        <p>Walk through a floating gold token to recover a fare and two parts. Earn ten extra at eight clues and twenty at fourteen.</p>
        {MARKS.map((m,i)=><section key={m.id}><b>{String(i+1).padStart(2,'0')}  /  {has(m.id)?m.name:'Missing'}</b>{has(m.id)?m.text:m.hint}</section>)}
      </>}
      {tab==='Routes'&&CASES.map((c,i)=>{
        const done=routeDone(progress,i+1),open=routeOpen(progress,i+1);
        return open?<section className="route-sheet" key={c.title}
          style={{backgroundImage:'linear-gradient(95deg,#07101ff5,#09131f93),url(/story/'+REELS[i].plate+'.webp)'}}>
          <small>0{i+1} / {c.place} · {has('field'+(i+1))?'Fare found':'Missing fare'}</small>
          <b>{c.title}</b>{done?c.report:c.brief}
          <button type="button" onClick={()=>onReplay(i+1)}>{done?'Revisit':'Deploy to'} {c.place} →</button></section>:
          <section key={c.title}><b>0{i+1} · {c.place}</b>Clear {CASES[i-1].place} to open this line.</section>;
      })}
      <button type="button" onClick={onStory}>Open campaign →</button>
    </>}
  </article>;
}
