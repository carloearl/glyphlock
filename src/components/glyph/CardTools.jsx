import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Globe2, Play, Square, X, ExternalLink } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import GlobalAudioEngine from '@/audio/GlobalAudioEngine';
import { CARD_VOICES } from '@/audio/personaVoiceRegistry';
import { plainText, splitNext } from './glyphFeatures';

const owner = 'glyph-card';
const key = 'glyph_card_voice_v2';
// Glyph's outside brain (Supabase). Runs the same free web sources when Base44 functions are paused.
const GLYPH_BRAIN_URL = 'https://dctvigzhxrrgclvehtrq.supabase.co/functions/v1/glyph-brain';
function saved() {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}
const preset = id => CARD_VOICES.find(v => v.id===id) || CARD_VOICES[0];
const clamp = n => Math.max(.75,Math.min(1.35,Number(n)||1));
const trusted = s => typeof s?.title==='string' && typeof s.url==='string' &&
  /^https:\/\/(news\.google\.com\/rss\/articles\/|en\.wikipedia\.org\/\?curid=)/.test(s.url);

export async function findWeb(query) {
  const q = query.slice(0,350);
  try {
    const { data } = await base44.functions.invoke('glyphCardWeb',{query:q});
    const list = Array.isArray(data?.sources) ? data.sources.filter(trusted).slice(0,8) : [];
    if (list.length) return list;
  } catch { /* Base44 functions can pause; fall through to the outside brain. */ }
  try {
    const r = await fetch(GLYPH_BRAIN_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'web',query:q})});
    const data = await r.json();
    if (Array.isArray(data?.sources)) return data.sources.filter(trusted).slice(0,8);
  } catch { /* Internet context remains independent from the source list. */ }
  return [];
}
export function WebLinks({ sources }) {
  if (!Array.isArray(sources)) return null;
  const links = sources.filter(trusted);
  if (!links.length) return <p className="mt-2 text-xs text-amber-200">Web requested · No direct sources returned. Check current details independently.</p>;
  return <details className="mt-3 rounded-xl border border-cyan-300/25 bg-black/30 p-2.5 text-left">
    <summary className="cursor-pointer text-xs font-semibold text-cyan-200"><Globe2 size={14} className="inline" /> Web sources ({links.length}) · {links[0].provider}</summary>
    <div className="max-h-52 overflow-y-auto overscroll-contain">
      {links.map((s,i)=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="block border-b border-white/10 py-2 text-xs leading-5 text-slate-100 hover:text-cyan-200">
        <span className="block text-[11px] text-cyan-200">{i+1} · {s.provider} {s.date?.slice(0,16)} <ExternalLink className="inline" size={12}/></span>{s.title}
      </a>)}
    </div>
  </details>;
}
export function useCardVoice(active,say) {
  const { isAuthenticated } = useAuth();
  const [profile,setProfile]=useState(()=>preset(saved().id));
  const [speed,setSpeed]=useState(()=>clamp(saved().speed || preset(saved().id).speed));
  const [device,setDevice]=useState(()=>saved().device===true);
  const [speakingId,setId]=useState(null);
  const [status,setStatus]=useState('');
  const token=useRef(0);
  const speech=useRef(null);
  const engine=GlobalAudioEngine.get();
  const stop=useCallback(()=>{
    token.current++;
    if (engine.snapshot().owner===owner && engine.snapshot().state!=='IDLE') engine.stop();
    if (speech.current) window.speechSynthesis?.cancel();
    speech.current=null;
    setId(null);
    setStatus('');
  },[engine]);
  useEffect(()=>{
    try { localStorage.setItem(key,JSON.stringify({id:profile.id,speed,device})); } catch { /* Session only */ }
  },[profile,speed,device]);
  useEffect(()=>{
    if (!active) {stop();return;}
    return ()=>stop();
  },[active,stop]);
  useEffect(()=>engine.subscribe(s=>{
    if (s.owner===owner && s.isSpeaking) setStatus('Studio voice playing');
    if (s.owner===owner && s.state==='IDLE' && !speech.current) {
      setId(null);setStatus(s.lastError?'Studio unavailable':'');
    }
    if (s.owner!==owner && s.state==='FETCHING') { token.current++;setId(null);setStatus(''); }
  }),[engine]);

  const speak=async msg=>{
    const again=speakingId===msg.id;
    stop();
    if (again) return;
    const id=token.current;
    const words=plainText(splitNext(msg.text).body);
    if (!words) return;
    setId(msg.id);
    if (isAuthenticated && !device) {
      setStatus('Loading studio voice…');
      const started=await engine.speak(words,{owner,voiceProfile:profile.id,speed});
      if (id!==token.current || started) return;
      say('Studio unavailable. Trying device audio.');
    }
    const synth=window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) {
      setId(null);setStatus('No audio available');say('Audio unavailable. Check your device voices.');return;
    }
    setId(msg.id);
    const u=new window.SpeechSynthesisUtterance(words);
    speech.current=u;
    const list=synth.getVoices().filter(v=>v.lang.startsWith('en'));
    if (list.length) u.voice=list[CARD_VOICES.indexOf(profile)%list.length];
    u.lang=u.voice?.lang || 'en-US';
    u.rate=speed;u.pitch=profile.pitch;
    setStatus('Device voice');
    const finish=failed=>{
      if (id!==token.current) return;
      speech.current=null;setId(null);setStatus(failed?'Device audio unavailable':'');
      if (failed) say('Device audio unavailable. Check your browser voices.');
    };
    u.onend=()=>finish(false);
    u.onerror=()=>finish(true);
    try { synth.speak(u); } catch { finish(true); }
  };
  return {profile,speed,device,isAuthenticated,stop,speakingId,speak,status,
    change:v=>{stop();setProfile(v);setSpeed(v.speed);},
    rate:n=>{stop();setSpeed(clamp(n));},local:v=>{stop();setDevice(v);} };
}

export function CardTools({ voice:v, web, setWeb, busy, open, toggle, guides }) {
  return <>
    <div className="mb-2 flex gap-2 text-xs font-semibold">
      <button type="button" aria-label="Voice profiles" aria-expanded={open} onClick={toggle}
        className="flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10">
        <AudioLines size={15} color={v.profile.color}/><span className="truncate">{v.profile.label}<span className="hidden min-[460px]:inline"> · {v.speed.toFixed(2)}×</span></span>
      </button>
      <button type="button" disabled={busy} aria-label="Web search" aria-pressed={web} onClick={()=>setWeb(!web)}
        className={'flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border '+(web?'border-cyan-200 bg-cyan-200 text-slate-950':'border-white/20 bg-white/5 hover:bg-white/10')}>
        <Globe2 size={15}/> Web {web?'on':'off'}
      </button>
      {guides}
    </div>
    {web && <p className="mb-2 text-xs leading-4 text-cyan-100">{busy?'Looking up web sources…':'Public search is on. Keep personal details out.'}</p>}
    {open && <div className="gcd-sheet" role="dialog" aria-label="Voice studio" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();toggle();}}}>
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <div><p className="gcd-tag">GLYPH · AUDIO</p><h3 className="mt-1 text-lg font-bold">Voice studio</h3></div>
        <button type="button" className="gcd-ibtn" onClick={toggle} aria-label="Close voice studio"><X/></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
        <div className="grid grid-cols-2 gap-2">
          {CARD_VOICES.map(p=><button type="button" key={p.id} aria-pressed={v.profile.id===p.id} onClick={()=>v.change(p)}
            style={{borderColor:v.profile.id===p.id?p.color:'#ffffff24',background:v.profile.id===p.id?p.color+'19':'#ffffff06'}}
            className="rounded-xl border p-3 text-left">
            <span className="flex h-6 items-center gap-1" aria-hidden="true">{[3,7,12,18,10,16,22,12,7,3,12,7].map((h,i)=><i key={i} style={{height:(h*p.pitch+(i%3)*2)+'px',background:p.color,width:3,borderRadius:4}}/>)}</span>
            <strong className="mt-2 block text-sm">{p.label}</strong><span className="text-xs text-slate-300">{p.tone}</span>
          </button>)}
        </div>
        <label className="mt-4 block text-sm">Speed · {v.speed.toFixed(2)}×
          <input type="range" min=".75" max="1.35" step=".01" value={v.speed} onChange={e=>v.rate(e.target.value)} className="mt-1 block h-8 w-full accent-cyan-300"/>
        </label>
        {v.isAuthenticated && <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={v.device} onChange={e=>v.local(e.target.checked)}/> Use device voices</label>}
        <button type="button" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-cyan-200 font-bold text-slate-950" onClick={()=>v.speakingId?v.stop():v.speak({id:'preview',text:v.profile.sample})}>
          {v.speakingId?<Square size={16}/>:<Play size={16}/>}{v.speakingId?'Stop':'Preview '+v.profile.label}
        </button>
        <p className="mt-2 text-xs leading-5 text-slate-300" role="status">{v.status || (!v.isAuthenticated?'Device preview · Sign in for studio voices.':v.device?'Device voices vary by browser.':'AI-generated studio voices · Device fallback enabled.')}</p>
      </div>
    </div>}
  </>;
}
