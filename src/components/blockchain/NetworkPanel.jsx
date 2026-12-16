import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCw, ScanLine, Pickaxe } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const example = '152b928e97bb9e874da1bd4abdf766ae0cdc7a2f260dad5542967cb414c58489';
const number = n => n.toLocaleString('en-US');

function BlockStack() {
  return <svg aria-hidden="true" viewBox="0 0 200 152" className="hidden h-32 w-44 shrink-0 md:block">
    <defs>
      <linearGradient id="cubeGlass"><stop stopColor="#051637"/><stop offset="1" stopColor="#157797"/></linearGradient>
      <linearGradient id="cubeFace"><stop stopColor="#14429a"/><stop offset="1" stopColor="#203475"/></linearGradient>
    </defs>
    {[0,1,2].map(i=><g key={i} transform={'translate('+(i*55+4)+' '+(65-i*28)+')'} stroke={i===2?'#76f9ff':'#5192f6'} strokeLinejoin="round">
      <path d="M4 22 40 3 76 22 40 41Z" fill="url(#cubeGlass)"/>
      <path d="M4 22V64L40 83V41Z" fill="url(#cubeFace)"/>
      <path d="M76 22V64L40 83V41Z" fill="#081937"/>
      <path d="M16 16 52 35V77 M28 9 64 28V70 M16 70V28L52 9 M28 77V35L64 16 M4 36 40 55 76 36 M4 50 40 69 76 50" fill="none" opacity=".42"/>
    </g>)}
  </svg>;
}

export default function NetworkPanel() {
  const [query,setQuery]=useState('');
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const ticket=useRef(0);
  const lookup=async(id)=>{
    const rev=++ticket.current;
    setQuery(id);setError('');setData(null);
    if (id && !/^[a-f0-9]{64}$/i.test(id)) {setError('Enter a Bitcoin transaction ID with 64 hexadecimal characters.');return;}
    setBusy(true);
    try {
      const {data:r}=await base44.functions.invoke('bitcoinLookup',{txid:id});
      if (rev!==ticket.current) return;
      if (r?.state==='unknown') {setError('Transaction not found by either explorer. Check the ID and network.');return;}
      if (!['included','tip','pending'].includes(r?.state)) throw Error();
      setData(r);
    } catch {
      if (ticket.current===rev) setError('Could not confirm this lookup. Try again. The local lab is still available.');
    } finally { if (rev===ticket.current) setBusy(false); }
  };
  useEffect(()=>{void lookup('');return ()=>{ticket.current++;};},[]);
  const included=data?.state==='included';
  const host=data?.explorer==='mempool.space'?'https://mempool.space':'https://blockstream.info';
  return <section aria-label="Bitcoin network" className="mb-7 overflow-hidden rounded-2xl border border-cyan-300/30 bg-[#09162d] text-left text-slate-100 shadow-xl">
    <div className="flex items-center justify-between gap-5 bg-gradient-to-r from-blue-950/80 via-[#09162d] to-cyan-500/10 p-5 md:px-8">
      <div className="min-w-0 flex-1" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs uppercase tracking-widest text-cyan-200">
          <span className={'h-2 w-2 rounded-full '+(busy?'animate-pulse bg-blue-300':data?'bg-cyan-300':'bg-amber-300')}/>
          Bitcoin mainnet · Read only
        </div>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">
          {busy?'Checking Bitcoin…':error?'Lookup unavailable':included?'Inclusion proof matched':data?.state==='pending'?'Awaiting confirmation':data?'Latest block #'+number(data.height):'Bitcoin explorer'}
        </h2>
        {error && <p role="alert" className="mt-2 text-sm text-amber-200">{error}</p>}
        {data?.state==='pending' && <p className="mt-2 text-slate-300">The explorer sees this transaction. It has no confirmed block yet.</p>}
        {data?.hash && <>
          <p className="mt-2 text-sm text-blue-100">{included?'Block #'+number(data.height)+' · '+number(data.confirmations)+' confirmations · '+data.branchLength+' proof steps':number(data.transactions)+' transactions · '+new Date(data.time).toLocaleString()}</p>
          <p className="mt-3 break-all font-mono text-xs leading-5 text-cyan-100">{data.hash}</p>
          <details className="mt-2 text-xs text-slate-300">
            <summary className="cursor-pointer text-cyan-200">{included?'Inspect the proof':'Inspect the header'}</summary>
            <p className="mt-2 break-all font-mono leading-5">Merkle root · {data.root}</p>
            <p className="mt-1 leading-5">{included?'The transaction branch matches the Merkle root in the hashed block header. ':'The header hash matches the block ID. '}The explorer supplies the chain view. GlyphLock does not independently validate the full network.</p>
          </details>
        </>}
        {data && <a className="mt-3 inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline" href={host+(data.txid?'/tx/'+data.txid:'/block/'+data.hash)} target="_blank" rel="noopener noreferrer">{data.explorer} · checked {new Date(data.checkedAt).toLocaleTimeString()} <ArrowUpRight size={14}/></a>}
      </div><BlockStack/>
    </div>
    <form className="border-t border-white/10 p-5 md:px-8" onSubmit={e=>{e.preventDefault();if (!busy && query.trim()) void lookup(query.trim());}}>
      <label htmlFor="btc-txid" className="text-sm font-medium">Bitcoin transaction ID</label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input id="btc-txid" className="min-w-0 flex-1 rounded-lg border border-blue-300/30 bg-black/30 px-3 py-3 font-mono text-sm" placeholder="Paste a public transaction ID" spellCheck={false} value={query} disabled={busy}
          onChange={e=>{setQuery(e.target.value);setError('');if(data?.txid)setData(null);}}/>
        <button className="flex items-center justify-center gap-2 rounded-lg bg-cyan-200 px-5 py-3 font-bold text-slate-950 disabled:opacity-50" disabled={busy||!query.trim()}><ScanLine size={18}/> Check inclusion</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cyan-200">
        <button type="button" disabled={busy} className="inline-flex min-h-9 items-center gap-2 hover:underline" onClick={()=>lookup(example)}><Pickaxe size={15}/> Try block 840,000</button>
        <button type="button" disabled={busy} className="inline-flex min-h-9 items-center gap-2 hover:underline" onClick={()=>lookup('')}><RotateCw size={15}/> Latest block</button>
      </div>
    </form>
  </section>;
}
