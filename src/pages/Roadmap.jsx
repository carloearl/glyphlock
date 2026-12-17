import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Clock3, Circle } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import '@/components/home/product.css';

const topics = {
  all: 'All products', ai: 'GlyphBot', media: 'Images & QR', venues: 'NUPS & DCE', platform: 'Platform'
};
const stages = [
  ['2025','Delivered','First tools',[
    ['media','QR creation and verification','Create a code and review the encoded destination.','/SecureQRStudio'],
    ['ai','GlyphBot assistant','Choose a persona and ask for help with a project.','/GlyphBot'],
    ['venues','NUPS foundation','Bring venue staff and front-of-house workflows into a shared portal.','/NUPSLanding'],
    ['platform','Governance library','Read the Master Covenant and the principles behind GlyphLock.','/GovernanceHub']
  ]],
  ['Jan – Jun 2026','Delivered','Venue operations',[
    ['venues','Register, contracts and closeout','Connect guest check-in, staff activity, agreements, payouts and end-of-shift reporting.','/NUPSLanding'],
    ['platform','Integration documentation','Review the scope of the Oracle OHIP work and its validation status.','/TechnicalEvidence']
  ]],
  ['Dec 2026','Delivered','From the door to closeout',[
    ['venues','Run a DCE sample shift','Take a cover, adjust a driver payout, inspect a VIP receipt and close a fictional shift. Download the review without touching a live venue.','/DCE#shift'],
    ['ai','GlyphCard product guides','Find a guide, listen to it or open the exact step in the product. Ask Glyph prepares a draft for you to review.','/FAQ'],
    ['platform','Page Studio and saved sessions','Administrators can preview landing pages on a phone layout, export HTML and reopen their own saved Agent Brain conversations. Try UI Forge for a public component preview.','/GlyphBotForge'],
    ['ai','Glyph voice and web search','Open the Glyph card to preview six voice profiles or turn on Web to explore public sources.','/'],
    ['platform','Bitcoin and lab proofs','Look up a public transaction, inspect its inclusion proof and compare exported lab files with saved records.','/Blockchain'],
    ['ai','Retrieval-augmented generation','GlyphBot and Agent Brain look up public GlyphLock guides. Expand Matching references before sending to see up to three relevant passages. Private conversations, uploaded files and venue records stay out of the search index.','/GlyphBot']
  ]],
  ['Jul – Dec 2026','In progress','Reliability and usability',[
    ['ai','GlyphBot and Agent Brain','Improve conversation continuity, stop controls and product guidance. Agent Brain remains a restricted Site Builder tool.','/GlyphBot'],
    ['media','Interactive image editing','Make it easier to place hotspots accurately with touch, mouse and zoom.','/InteractiveImageStudio'],
    ['media','QR and PNG recovery','Improve QR previews and test hidden text with accented characters, emoji and older PNG files.','/SecureQRStudio?tab=stego'],
    ['venues','DCE transaction history','Review how receipts, agreements, staff actions and shift reports fit together.','/DCE'],
    ['platform','Navigation and accessibility','Repair older links and improve the mobile menu, keyboard controls and reduced-motion experience.','/']
  ]],
  ['Next','Planned','Validation',[
    ['ai','Assistant quality','Test multi-turn questions and source attribution across assistant modes.'],
    ['media','Cross-device testing','Check scan readability, image integrity and hotspot behavior across browsers and devices.'],
    ['venues','Recovery and reconciliation','Test interrupted shifts and hardware recovery before expanding venue deployments.'],
    ['platform','Independent review','Seek independent security and governance reviews and publish supported findings.']
  ]],
  ['Longer term','Planned','Expansion',[
    ['venues','Multi-venue tools','Simplify configuration and reporting for teams running multiple locations.'],
    ['platform','Developer tools','Package integration examples and expand supported hardware options.']
  ]]
];
const statusStyle = {
  'Delivered':[CheckCircle2,'text-emerald-300'], 'In progress':[Clock3,'text-cyan-300'], 'Planned':[Circle,'text-violet-300']
};

export default function Roadmap() {
  const [params,setParams] = useSearchParams();
  const filter = Object.hasOwn(topics, params.get('product')) ? params.get('product') : 'all';
  return <div className="gl-products">
    <SEOHead title="GlyphLock product roadmap and timeline" description="Explore GlyphBot, image tools, QR Studio, NUPS and DCE milestones, current work and planned improvements." url="/Roadmap"/>
    <section className="gp-wrap gp-section">
      <div className="gp-kicker">Updated December 2026</div>
      <h1 className="mt-5 text-4xl font-bold tracking-tight md:text-7xl">Product roadmap</h1>
      <p className="mt-5 max-w-2xl text-lg text-slate-300">Follow each product from its first release through current work. Planned milestones have no fixed delivery date.</p>
      <div role="group" aria-label="Filter timeline by product" className="my-9 flex flex-wrap gap-2">
        {Object.entries(topics).map(([key,label])=><button key={key} aria-pressed={key===filter}
          onClick={()=>setParams(key==='all'?{}:{product:key})}
          className={key===filter?'rounded-lg bg-cyan-200 px-4 py-3 font-bold text-slate-950':'rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-slate-100 hover:border-cyan-300'}>{label}</button>)}
      </div>
      <ol aria-label={topics[filter]+' timeline'} aria-live="polite">
        {stages.map(([period,status,title,items])=>{
          const matches = items.filter(([key])=>filter==='all'||key===filter);
          if (!matches.length) return null;
          const [Icon,color] = statusStyle[status];
          return <li key={period} className="grid gap-5 border-l border-slate-700 pb-12 pl-6 md:grid-cols-[230px_1fr] md:pl-10">
            <div className="relative">
              <Icon className={'absolute -left-[35px] top-1 bg-[#060c18] md:-left-[51px] '+color} size={21}/>
              <p className="text-xl font-bold">{period}</p>
              <p className={'mt-2 text-sm font-semibold '+color}>{status}</p>
            </div>
            <div>
              <h2 className="!mt-0 !text-3xl">{title}</h2>
              {matches.map(([,name,detail,url])=><div key={name} className="mt-5 border-t border-slate-700 pt-4">
                <h3 className="text-lg font-bold">{url?<Link className="inline-flex items-center gap-2 text-cyan-200 hover:underline" to={url}>{name}<ArrowUpRight size={16}/></Link>:name}</h3>
                <p className="mt-1 max-w-3xl text-base leading-7 text-slate-300">{detail}</p>
              </div>)}
            </div>
          </li>;
        })}
      </ol>
      <div className="gp-buttons"><Link to="/TechnicalEvidence">Technical evidence <ArrowUpRight size={17}/></Link><Link to="/Consultation">Discuss a project</Link></div>
    </section>
  </div>;
}
