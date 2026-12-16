import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import marks from '@/components/home/technology-marks.svg?url';
import '@/components/home/strip.css';

const initials = { 'J.P. Morgan':'JPM', Base44:'B44', Qwen:'Q', Azure:'AZ', CockroachDB:'CR', Playwright:'PW' };

export default function PlatformStrip({ label, rows, featured = false }) {
  const [paused, setPaused] = useState(false);
  const [expanded, expand] = useState(false);
  const [query, search] = useState('');
  const results = expanded ? [rows.flat().filter(([name, , sub]) => [name, sub].join(' ').toLowerCase().includes(query.toLowerCase().trim()))] : rows;
  return <section className={'gl-strip ' + (featured ? 'gs-featured' : 'gs-tech')} aria-label={label}>
    <div className="gs-name">
      <span>{featured ? label : 'Technology & Integration Ecosystem'}</span>
      <button type="button" className="gs-play" hidden={expanded} aria-label={(paused ? 'Play ' : 'Pause ')+label} onClick={()=>setPaused(p=>!p)}>
        {paused ? <Play size={17}/> : <Pause size={17}/>}
      </button>
      <button type="button" className="gs-expand" aria-label={(expanded ? 'Collapse ' : 'View all ') + label} aria-expanded={expanded} onClick={() => {expand(!expanded); search('');}}>
        {expanded ? 'Collapse' : 'View all'}
      </button>
    </div>
    {!featured && <h2 className="mt-5 text-3xl font-black md:text-5xl">Built with Proven Technologies</h2>}
    <p className="mx-auto mt-3 max-w-2xl px-5 text-sm text-slate-300">
      {featured ? 'Platforms, tools and services across the GlyphLock ecosystem.' :
        'Explore tools we use, support or have evaluated. Inclusion does not imply a partnership or a live integration.'}
    </p>
    {expanded && <div className="mt-6 flex flex-wrap justify-center items-center gap-3">
      <input type="search" value={query} onChange={e=>search(e.target.value)} aria-label={'Find '+label}
        placeholder={'Find '+label.toLowerCase()} className="rounded-lg border border-slate-600 bg-slate-950 px-4 py-3 text-white" />
      <span className="text-sm text-cyan-100" role="status">{results[0].length} results</span>
    </div>}
    <div className={expanded ? 'gs-window gs-expanded' : 'gs-window'}>
      {results.map((items, row)=><div key={row} className="gs-lane">
        <div className="gs-belt" style={{ animationPlayState:paused?'paused':undefined, animationDuration:[60,70,55][row]+'s', animationDirection:row%2?'reverse':'normal' }}>
          {(expanded ? [0] : [0,1]).map(copy=><ul key={copy} aria-hidden={copy===1}>
            {items.map(([title,slug,subtitle],i)=><li key={title} style={{'--gs-color':['#67e8f9','#c4b5fd','#93c5fd','#f9a8d4','#5eead4'][i%5]}}>
              {slug ? <svg aria-hidden="true" viewBox="0 0 24 24"><use href={marks+'#'+slug}/></svg> :
                <span className="gs-initials" aria-hidden="true">{initials[title] || title.slice(0,2).toUpperCase()}</span>}
              <span>{title}{subtitle && <small>{subtitle}</small>}</span>
            </li>)}
          </ul>)}
        </div>
      </div>)}
    </div>
    {!featured && <div className="mt-4 text-xs tracking-widest text-slate-400">BROAD INTEGRATION ECOSYSTEM</div>}
  </section>;
}
