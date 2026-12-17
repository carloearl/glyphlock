import React, { useState } from 'react';
import { Search, X, Volume2, Square, ArrowUpRight } from 'lucide-react';
import { resolveSources, retrieve } from '@/lib/glyphbot/brain/retrieval';

const topics=['DCE walkthrough','Drawer shortage','VIP receipt','GlyphCard voices','QR hotspots','PNG steganography','Bitcoin inclusion','Agent Brain','Company','Founder story'];
const linkStyle='inline-flex items-center justify-center gap-1.5 px-2.5 min-h-10 rounded-lg text-xs font-semibold border border-white/20 hover:bg-white/10';
export default function CardGuides({initial,close,voice,draft,go,busy}) {
  const [query,setQuery]=useState(initial || '');
  const docs=resolveSources(query.trim()?retrieve(query):['walkthrough','assistant','hotspots']);
  const change=value=>{voice.stop();setQuery(value);};
  return <div className="gcd-sheet" role="dialog" aria-label="GlyphLock guides"
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}>
    <div className="px-4 pt-4 pb-3 border-b border-white/10">
      <div className="flex items-center justify-between">
        <div><p className="gcd-tag">GLYPH · PRODUCT GUIDES</p>
          <h3 className="text-lg font-bold text-white">Find a workflow</h3></div>
        <button type="button" className="gcd-ibtn" aria-label="Close guides" onClick={close}><X size={20}/></button>
      </div>
      <label className="flex items-center gap-2 mt-3 px-3 py-2 rounded-xl bg-white/5 border border-white/20 focus-within:border-cyan-200">
        <Search size={16} aria-hidden className="text-cyan-200"/>
        <input type="search" aria-label="Search GlyphLock guides" value={query} maxLength={140} onChange={e=>change(e.target.value)}
          className="min-w-0 w-full bg-transparent text-base text-white outline-none" placeholder="Search the product guides"/>
      </label>
      <p className="mt-2 text-xs text-slate-300">Search stays on this device. Web is separate.</p>
    </div>
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
      <div role="group" aria-label="Guide topics" className="flex flex-wrap gap-1.5">
        {topics.map(topic=><button type="button" key={topic} className={linkStyle+(query===topic?' bg-cyan-900 text-cyan-100':' text-slate-200')}
          aria-pressed={query===topic} onClick={()=>change(topic)}>{topic}</button>)}
      </div>
      <div className="my-3 text-xs text-cyan-100" role="status">{docs.length?query.trim()?docs.length+' matching '+(docs.length===1?'guide':'guides'):'Suggested guides':'No matching guide. Try a product name or ask Glyph.'}</div>
      {docs.map(d=>{
        const reading=voice.speakingId==='guide-'+d.id;
        return <article key={d.id} className="mb-3 rounded-xl border border-white/15 bg-white/5 p-3">
          <h4 className="text-sm text-cyan-100 font-semibold">{d.title}</h4>
          <p className="my-2 text-sm text-slate-200 leading-relaxed">{d.body}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={linkStyle} onClick={()=>go(d.path)}>Open <ArrowUpRight size={13}/></button>
            <button type="button" className={linkStyle} aria-pressed={reading} onClick={()=>voice.speak({id:'guide-'+d.id,text:d.body})}>
              {reading?<Square size={13}/>:<Volume2 size={13}/>}{reading?'Stop':'Listen'}</button>
            <button type="button" className={linkStyle} disabled={busy} onClick={()=>draft('Walk me through '+d.title+'.')}>Ask Glyph</button>
          </div>
        </article>;
      })}
      {query.trim() && <button type="button" disabled={busy} onClick={()=>draft(query.trim())} className="min-h-11 w-full rounded-xl bg-cyan-200 px-3 py-2 font-bold text-sm text-slate-950 disabled:opacity-50">Use search as a draft</button>}
    </div>
  </div>;
}
