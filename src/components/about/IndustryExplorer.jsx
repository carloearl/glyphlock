import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Building2, DoorOpen, Music2, ScanLine, PanelsTopLeft, Bot, ReceiptText} from 'lucide-react';

const work=[
  {label:'Nightlife',icon:DoorOpen,product:'NUPS + DCE',tone:'#ffa8d8',title:'Where did the $20 go?',
    story:'An owner can start at a drawer difference and work back to the covers and driver payouts behind it.',
    steps:['Ring a cover','Review referrals','Count the drawer'],
    action:'Run a sample shift',path:'/DCE#shift',note:'Public example with fictional numbers'},
  {label:'Hospitality',icon:Building2,product:'Hotel integrations',tone:'#a6d1ff',title:'Which system owns the reservation?',
    story:'Before a venue connects to a hotel, the team has to agree which system can read a reservation, which can change it and who can approve a handoff.',
    steps:['Map the data','Define access','Test the connection'],
    action:'Review integration scope',path:'/TechnicalEvidence',note:'Integration work and validation status'},
  {label:'Commerce',icon:ReceiptText,product:'GlyphLock Financial',tone:'#80edc9',title:'Was that a sale or stored value?',
    story:'A cash sale and a stored balance can appear on the same shift. The owner needs to see them separately to avoid counting the same money twice.',
    steps:['Classify the event','Separate balances','Reconcile the shift'],
    action:'Explore financial workflows',path:'/GlyphLockFinancial',note:'Product overview · Availability varies by venue'},
  {label:'Interactive media',icon:ScanLine,product:'QR + Image Studio',tone:'#94edff',title:'Can one poster do three jobs?',
    story:'Give the lineup, ticket link and directions their own hotspots. Test each one on the same phone a guest will use at the door.',
    steps:['Choose the artwork','Place the hotspots','Test every link'],
    action:'Open interactive images',path:'/InteractiveImageStudio',note:'Image editing and hotspot preview'},
  {label:'Music',icon:Music2,product:'DJ Pro Mixer + UseDAW',tone:'#d5adff',title:'What comes after this track?',
    story:'A DJ needs to cue the next track while the room is still moving. That same attention to timing shapes how we design controls for fast shifts.',
    steps:['Load a track','Set a cue','Try a transition'],
    action:'Open the DJ mixer',path:'/GlyphBotMixer',note:'Use recordings you have permission to play'},
  {label:'AI assistance',icon:Bot,product:'GlyphBot + Agent Brain',tone:'#a7bbff',title:'Where did that answer come from?',
    story:'Ask about a sample closeout. GlyphBot retrieves the relevant guide so the reader can check the arithmetic and open the product.',
    steps:['Ask a question','Inspect the sources','Try the steps'],
    action:'Ask GlyphBot',path:'/GlyphBot',note:'Public guides only · Agent Brain requires access'},
  {label:'Web development',icon:PanelsTopLeft,product:'Site Builder + UI Forge',tone:'#ffd49d',title:'How will that button feel on a phone?',
    story:'Try a component in UI Forge. Our team can use Page Studio to fit the copy, sections and call to action into a working page for review.',
    steps:['Design a control','Preview the layout','Review the export'],
    action:'Try UI Forge',path:'/GlyphBotForge',note:'Public component tool · Page Studio requires access'}
];

export default function IndustryExplorer(){
  const [selected,select]=useState(0);
  const item=work[selected],Icon=item.icon;
  return <section id="industries" aria-labelledby="industry-title" className="relative mx-auto max-w-7xl scroll-mt-40 px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
    <div className="mb-9 grid items-end gap-6 lg:grid-cols-[.95fr_1fr] lg:gap-14">
      <div>
        <p className="mb-4 text-xs font-bold tracking-[.2em] text-cyan-200">WHY WE BUILD ACROSS INDUSTRIES</p>
        <h2 id="industry-title" className="text-4xl font-black leading-[1.04] tracking-[-.04em] text-white md:text-5xl">A better tool for the next shift</h2>
      </div>
      <div className="space-y-3 text-base leading-7 text-slate-300">
        <p>AI coding assistants and vibe coding make it easier to turn a description into a working prototype. A competitor can build a similar screen quickly. For GlyphLock, relying on a single product in one industry would leave too much of the business riding on that screen.</p>
        <p>We build in several markets because a good solution can travel. A receipt and a concert poster both need a reliable link to the right information. The person allowed to change a ticket link has different responsibilities from the person who can adjust a sale. We test those details with the people doing each job.</p>
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-[275px_minmax(0,1fr)]">
      <div role="group" aria-label="Explore our work" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
        {work.map(({label,icon:Mark},i)=><button type="button" key={label} aria-pressed={selected===i}
          onClick={()=>select(i)} aria-controls="work-example"
          className="flex min-h-12 items-center gap-2.5 rounded-xl border border-white/15 bg-white/[.03] px-3 py-3 text-left text-sm font-semibold text-slate-200 hover:border-white/45 focus-visible:outline-cyan-200 sm:px-4"
          style={selected===i?{borderColor:item.tone,color:item.tone,backgroundColor:item.tone+'10'}:undefined}>
          <Mark aria-hidden size={18} className="shrink-0"/>{label}
        </button>)}
      </div>
      <article aria-live="polite" id="work-example" className="relative isolate flex min-w-0 flex-col justify-center overflow-hidden rounded-3xl border border-white/15 bg-[#080e17] px-5 py-8 md:px-10 md:py-10">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-14 -z-10 h-64 w-64 rounded-full opacity-15 blur-3xl" style={{background:item.tone}}/>
        <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[.16em]" style={{color:item.tone}}><Icon size={22}/>{item.product}</div>
        <h3 className="mt-6 text-3xl font-bold tracking-tight text-white sm:text-4xl">{item.title}</h3>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-200">{item.story}</p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {item.steps.map((step,i)=><li className="flex gap-3 border-t border-white/15 pt-3 text-sm text-white sm:block" key={step}>
            <span className="font-mono text-xs font-bold sm:mb-2 sm:block" style={{color:item.tone}}>0{i+1}</span>{step}
          </li>)}
        </ol>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link to={item.path} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-slate-950 hover:brightness-110" style={{background:item.tone}}>{item.action}<ArrowRight size={16}/></Link>
          <span className="max-w-xs text-xs leading-5 text-slate-300">{item.note}</span>
        </div>
      </article>
    </div>
    <div className="mt-6 flex flex-wrap gap-6 text-sm text-cyan-100">
      <Link className="inline-flex min-h-11 items-center gap-2 hover:underline" to="/AboutCarlo">Carlo’s founder story <ArrowRight size={15}/></Link>
      <Link className="inline-flex min-h-11 items-center gap-2 hover:underline" to="/Solutions">Explore all industry use cases <ArrowRight size={15}/></Link>
    </div>
  </section>;
}
