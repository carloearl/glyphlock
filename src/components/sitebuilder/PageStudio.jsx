import React, {useMemo, useRef, useState} from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Download, ExternalLink, Laptop, Smartphone, Trash2 } from 'lucide-react';
import { destinations, issues, layouts, moveSection, newPage, palettes, renderPage, validPage } from './pageTemplate';

const btn='inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-3 py-2 min-h-10 text-sm font-semibold text-slate-100 hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-cyan-200';
const field='mt-2 w-full rounded-lg border border-slate-600 bg-slate-950/70 px-3 py-2 leading-6 text-base text-white focus:border-cyan-200 focus:outline-none focus:ring-1 focus:ring-cyan-200';
const label='block text-sm font-medium text-slate-200';
function TextField({title,value,onEdit,max,multiline=false}) {
  const Control=multiline?'textarea':'input';
  return <label className={label}>{title}
    <Control className={field} rows={multiline?3:undefined} value={value} maxLength={max} onChange={e=>onEdit(e.target.value)}/>
  </label>;
}
export default function PageStudio({accountId,onReview}) {
  const [page,setPage]=useState(()=>newPage('venue'));
  const [preset,setPreset]=useState('venue');
  const [status,setStatus]=useState('');
  const [narrow,setNarrow]=useState(false);
  const [section,setSection]=useState('copy');
  const [dirty,setDirty]=useState(false);
  const [saved,setSaved]=useState(()=>{
    try{return !!accountId && !!localStorage.getItem('gl:studio:v1:'+accountId);}catch{return false;}
  });
  const preview=useRef(null);
  const key='gl:studio:v1:'+accountId;
  const html=useMemo(()=>renderPage(page,true),[page]);
  const problems=issues(page);
  function edit(patch) {
    setPage(current=>({...current,...patch}));
    setDirty(true);
    setStatus('');
  }
  function switchTo(id) {
    if (!Object.hasOwn(layouts,id) || (dirty&&!confirm('Replace the unsaved changes with this starting design?'))) return;
    setPreset(id);setPage(newPage(id));setSection('copy');setStatus('Starting design loaded.');setDirty(false);
  }
  function updateBlock(i,part,value) {
    edit({blocks:page.blocks.map((b,j)=>j===i?b.map((v,k)=>k===part?value:v):b)});
  }
  function save() {
    try {
      if (!accountId) throw Error();
      if (saved && !confirm('Replace your one saved draft on this browser?')) return;
      localStorage.setItem(key,JSON.stringify({page,preset}));
      setSaved(true);setDirty(false);setStatus('Draft saved on this browser.');
    } catch {setStatus('Browser storage unavailable. Download the page to keep your work.');}
  }
  function restore() {
    if (!accountId || (dirty&&!confirm('Replace unsaved changes with your saved draft?'))) return;
    try {
      const data=JSON.parse(localStorage.getItem(key));
      if(!validPage(data?.page)||typeof data.preset!=='string'||!Object.hasOwn(layouts,data.preset)) throw Error();
      setPage(data.page);setPreset(data.preset);setDirty(false);setStatus('Draft loaded from this browser.');
    } catch {setStatus('Saved draft unavailable or invalid. Your open draft is unchanged.');}
  }
  function importDraft() {
    const raw=window.prompt('Paste the draft JSON returned by GlyphLock. Leave out the HTML.');
    if(!raw) return;
    try {
      if(raw.length>16000) throw Error();
      const data=JSON.parse(raw);
      const draft=data?.draft ?? data;
      if(typeof draft?.preset!=='string'||!Object.hasOwn(layouts,draft.preset)||issues(draft.page).length) throw Error();
      if(dirty&&!confirm('Replace your unsaved edits with this draft?')) return;
      const {brand,headline,intro,path,theme,action,blocks}=draft.page;
      setPage({...newPage(draft.preset),brand,headline,intro,path,theme,action,blocks});
      setPreset(draft.preset);setDirty(true);setSection('copy');setStatus('Draft loaded. Review before saving.');
    } catch {setStatus('Invalid draft. Your current page is unchanged.');}
  }
  function forget() {
    if (!accountId || !confirm('Remove the copy stored on this browser? The current page stays open.')) return;
    try {localStorage.removeItem(key);setSaved(false);setDirty(true);setStatus('The saved copy was removed.');}
    catch {setStatus('Unable to remove this draft from browser storage.');}
  }
  async function exportPage(copy) {
    if(problems.length){setStatus(problems[0]);return;}
    const documentText=renderPage(page);
    try {
      if(copy) {await navigator.clipboard.writeText(documentText);setStatus('Page HTML copied.');return;}
      const url=URL.createObjectURL(new Blob([documentText],{type:'text/html;charset=utf-8'}));
      const a=document.createElement('a');
      a.href=url;a.download='GlyphLock-'+preset+'.html';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),2500);
      setStatus('HTML prepared. Check your downloads.');
    } catch {setStatus(copy?'Copy blocked by your browser. Try Download HTML.':'Download unavailable. Try Copy HTML.');}
  }
  return <section className="mx-auto max-w-[1500px] px-3 py-6 text-white sm:px-6" aria-label="Page Studio">
    <div className="flex items-center justify-between gap-4 flex-wrap mb-5">
      <div><h2 className="font-bold text-2xl">Page Studio</h2><p className="text-sm text-slate-300 mt-1">Edit a standalone landing page. Downloads stay separate from the live site.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={importDraft}>Import MCP draft</button>
        <button type="button" className={btn} onClick={()=>exportPage(true)} disabled={!!problems.length}><Copy size={16}/> Copy HTML</button>
        <button type="button" className={btn+' !bg-cyan-200 !text-slate-950'} onClick={()=>exportPage(false)} disabled={!!problems.length}><Download size={16}/> Download HTML</button>
      </div>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-[355px_minmax(0,1fr)] xl:grid-cols-[398px_minmax(0,1fr)] gap-5 items-start">
      <aside className="min-w-0 space-y-4 bg-slate-900/90 rounded-2xl border border-slate-700 p-4 md:p-5">
        <div className="flex flex-wrap gap-2 items-end">
          <label className={label+' flex-1'}>Starting design
            <select className={field} value={preset} onChange={e=>switchTo(e.target.value)}>
              {Object.entries(layouts).map(([k,v])=><option value={k} key={k}>{v.name}</option>)}
            </select>
          </label>
          <button type="button" className={btn} onClick={()=>switchTo(preset)}>Reset</button>
        </div>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Editing tools">
          {['copy','sections','style'].map(s=><button key={s} type="button" aria-pressed={s===section} onClick={()=>setSection(s)}
            className={btn+' capitalize '+(s===section?'!border-cyan-300 !text-cyan-100 !bg-cyan-900/70':'')}>{s}</button>)}
        </div>
        {section==='copy' && <>
          <TextField title="Brand" max={60} value={page.brand} onEdit={brand=>edit({brand})}/>
          <TextField title="Headline" max={140} value={page.headline} onEdit={headline=>edit({headline})} multiline/>
          <TextField title="Introduction" max={500} value={page.intro} onEdit={intro=>edit({intro})} multiline/>
          <TextField title="Button label" max={48} value={page.action} onEdit={action=>edit({action})}/>
          <label className={label}>Button destination<select className={field} value={page.path} onChange={e=>edit({path:e.target.value})}>
            {Object.entries(destinations).map(([path,title])=><option value={path} key={path}>{title}</option>)}
          </select></label>
        </>}
        {section==='sections' && <>
          {page.blocks.map(([heading,body],i)=><fieldset key={i} className="min-w-0 space-y-3 border-t border-slate-700 pt-3">
            <legend className="text-sm text-cyan-200 pr-3">Section {i+1}</legend>
            <TextField title={'Title '+(i+1)} value={heading} max={80} onEdit={v=>updateBlock(i,0,v)}/>
            <TextField title={'Body '+(i+1)} value={body} max={320} onEdit={v=>updateBlock(i,1,v)} multiline/>
            <div className="flex gap-2">
              {[-1,1].map(offset=><button type="button" key={offset} className={btn} disabled={!page.blocks[i+offset]}
                aria-label={'Move section '+(i+1)+(offset===1?' down':' up')} onClick={()=>edit(moveSection(page,i,offset))}>
                {offset===1?<ArrowDown size={16}/>:<ArrowUp size={16}/>}</button>)}
              <button type="button" className={btn+' ml-auto'} disabled={page.blocks.length===1} aria-label={'Remove section '+(i+1)}
                onClick={()=>{if(confirm('Remove this section from the draft?'))edit({blocks:page.blocks.filter((_,j)=>j!==i)});}}><Trash2 size={16}/> Remove</button>
            </div>
          </fieldset>)}
          <button type="button" className={btn+' w-full'} disabled={page.blocks.length===6} onClick={()=>edit({blocks:[...page.blocks,['','']]})}>Add section ({page.blocks.length}/6)</button>
        </>}
        {section==='style' && <div className="space-y-3">
          {Object.entries(palettes).map(([key,colors])=><button key={key} type="button" aria-pressed={key===page.theme}
            className={btn+' w-full !justify-between capitalize '+(key===page.theme?'!border-cyan-200':'')} onClick={()=>edit({theme:key})}>
            <span className="flex gap-1">{colors.map(c=><span key={c} style={{backgroundColor:c}} className="h-6 w-6 border border-white/20 rounded-full"/>)}</span>
            {key}{key===page.theme?<Check size={18}/>:<span/>}
          </button>)}
        </div>}
        <div className="border-t border-slate-700 pt-4 text-sm">
          <p className="text-slate-300 mb-3">{dirty?'Unsaved changes. ':''}One draft per account on this browser. Only save on a trusted device.</p>
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={save} disabled={!accountId} className={btn}>Save draft</button>
            <button type="button" onClick={restore} disabled={!saved} className={btn}>Load draft</button>
            {saved&&<button type="button" onClick={forget} className={btn}>Forget draft</button>}
          </div>
        </div>
        <button type="button" className={btn+' lg:hidden w-full'} onClick={()=>preview.current?.scrollIntoView({block:'start'})}>Show preview</button>
      </aside>
      <div ref={preview} className="lg:sticky lg:top-28 scroll-mt-36 min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Preview size">
            <button type="button" className={btn+(narrow?'':' !border-cyan-200')} aria-pressed={!narrow} onClick={()=>setNarrow(false)}><Laptop size={16}/>Fit</button>
            <button type="button" className={btn+(narrow?' !border-cyan-200':'')} aria-pressed={narrow} onClick={()=>setNarrow(true)}><Smartphone size={16}/>Phone</button>
          </div>
          <button type="button" className={btn} onClick={()=>onReview(page)}>Draft a review request</button>
        </div>
        <div role="status" className="text-sm mb-3 text-cyan-100">
          {status && <p>{status}</p>}
          {problems.length>0 && <p className="text-amber-200">{problems.join(' ')}</p>}
        </div>
        <iframe sandbox="" referrerPolicy="no-referrer" title="Local page preview" srcDoc={html}
          className={'block mx-auto w-full h-[min(72dvh,860px)] min-h-[430px] rounded-2xl bg-white border border-slate-600 '+(narrow?'max-w-[375px]':'')}/>
        <p className="mt-3 text-sm text-slate-300">Navigation is disabled inside the preview. <a className="inline-flex items-center gap-1 text-cyan-200 underline" href={'https://glyphlock.io'+page.path} target="_blank" rel="noreferrer">Test destination · {destinations[page.path]} <ExternalLink size={14}/></a></p>
      </div>
    </div>
  </section>;
}
