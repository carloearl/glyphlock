import {groups} from './library.mjs';
const $=id=>document.getElementById(id);
const api='/api/apps/697a087fb354faebb72df54b/functions/roomAccess';
const audio=$('audio'), data=JSON.parse($('catalogData').textContent);
const songs=groups(data.rows), music=songs.filter(s=>s.sources.some(r=>r.audio));
const links=songs.filter(s=>s.sources.some(r=>!r.audio));
let ticket='', expiration, current=null, source=null, matches=[], queue=[], page=45;
const favorites=new Set();
try { for(const key of JSON.parse(localStorage.getItem('cdash:favorites')||'[]'))favorites.add(key); } catch { /* Optional preferences */ }
const safeLink=u=>{try{const a=new URL(u);return a.protocol==='https:'?a.href:null}catch{return null}};
const pressed=id=>$(id).getAttribute('aria-pressed')==='true';
const toggle=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
const time=n=>n?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'';
function lock(message=''){
  clearTimeout(expiration);
  ticket='';current=source=null;audio.pause();audio.removeAttribute('src');audio.load();
  $('gate').hidden=false;$('room').hidden=$('lock').hidden=true;$('lo-code').value='';
  $('lo-error').textContent=message;$('lo-code').focus();
}
$('lock').onclick=()=>lock();
$('lo-unlock').onsubmit=async e=>{
  e.preventDefault();if($('enter').disabled)return;
  $('lo-error').textContent='';$('enter').disabled=true;
  try{
    const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:'music',pin:$('lo-code').value}),cache:'no-store'});
    const res=await r.json();
    if(!r.ok||!res.ticket||res.unlocked!=='music')return lock(res.error||'Could not unlock. Please try again.');
    ticket=res.ticket;
    expiration=setTimeout(()=>lock('Session ended. Enter your PIN to continue.'),Math.max(0,res.expires-Date.now()));
    $('lo-code').value='';$('gate').hidden=true;$('room').hidden=$('lock').hidden=false;
    $('search').value='';$('filter').value='play';render();choose(music[0],false);$('search').focus({preventScroll:true});
  }catch{ lock('Could not reach GlyphLock. Check your connection and try again.'); }
  finally{$('enter').disabled=false;}
};
const originalLink=document.createElement('a');
originalLink.id='original'; originalLink.target='_blank'; originalLink.rel='noopener noreferrer';
originalLink.textContent='Original file · source account may be required';
originalLink.style.fontSize='.875rem';originalLink.hidden=true;
$('status').after(originalLink);
function choose(item,start=true,recording){
  if(!ticket||!item)return;
  const records=item.sources.filter(r=>r.audio);
  source=recording||records[0];if(!source)return;
  current=item;
  if(matches.includes(item)&&!['links','originals'].includes($('filter').value))queue=matches.slice();
  $('title').textContent=item.title;$('credit').textContent='C DASH LO  /  '+source.provider.toUpperCase();
  const link=$('original'), original=safeLink(source.download);
  link.hidden=!original;
  if(original)link.href=original;else link.removeAttribute('href');
  $('status').textContent='';toggle('favorite',favorites.has(item.key));
  $('recording').hidden=records.length<2;
  $('recording').replaceChildren(...records.map((r,i)=>new Option((i+1)+' · '+r.title+' · '+r.provider+' '+time(r.duration),String(i),false,r===source)));
  audio.src=api+'?'+new URLSearchParams({file:source.audio,ticket});
  audio.load();
  if(start)audio.play().catch(err=>{if(err.name==='NotAllowedError')$('status').textContent='Press Play to start.';});
  render();
}
$('recording').onchange=()=>choose(current,true,current.sources.filter(r=>r.audio)[Number($('recording').value)]);
function advance(step){
  if(!queue.length)return;
  let pos=queue.indexOf(current);
  if(pressed('shuffle')&&queue.length>1)step=1+Math.floor(Math.random()*(queue.length-1));
  choose(queue[(pos+step+queue.length)%queue.length]);
}
$('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);
audio.onended=()=>{if(pressed('repeat')){audio.currentTime=0;audio.play().catch(()=>{});}else advance(1)};
audio.onerror=()=>{if(ticket&&audio.hasAttribute('src'))$('status').textContent='Could not play this recording. Choose another version or the next track.';};
audio.onplaying=()=>{$('status').textContent='';};
for(const id of ['repeat','shuffle'])$(id).onclick=()=>toggle(id,!pressed(id));
$('favorite').onclick=()=>{
 if(!current)return;
 if(favorites.has(current.key))favorites.delete(current.key);else favorites.add(current.key);
 toggle('favorite',favorites.has(current.key));
 try{localStorage.setItem('cdash:favorites',JSON.stringify([...favorites]))}catch{ /* Session only */ }
 render();
};
function render(){
 const mode=$('filter').value, term=$('search').value.trim().toLowerCase();
 const external=mode==='links', files=mode==='originals';
 const base=external?links:files?data.rows.filter(r=>r.mode!=='music'&&r.download).map(r=>({title:r.title,sources:[r]})):music;
 matches=base.filter(item=>(mode!=='remix'||item.remix)&&(mode!=='favorites'||favorites.has(item.key))&&
   (!term||item.sources.some(r=>[r.title,r.provider,r.collection].join(' ').toLowerCase().includes(term))));
 $('count').textContent=(matches.length?matches.length+(external?' artist links':files?' source files':' tracks'):'No matches')+
   (files?' · Original downloads may require the source account.':external?' · Opens the artist page in a new tab.':'');
 $('rows').replaceChildren();
 for(const item of matches.slice(0,page)){
    const row=document.createElement('div'), desc=document.createElement('div'), name=document.createElement('strong'), info=document.createElement('small');
    row.className='track'+(item===current?' active':'');name.textContent=item.title;
    const records=item.sources.filter(r=>r.audio);
    const r=external?item.sources.find(s=>!s.audio):item.sources[0];
    info.textContent=[r.provider,time(r.duration),records.length>1?records.length+' recordings':'',favorites.has(item.key)?'★':''].filter(Boolean).join('  ·  ');
    desc.append(name,info);row.append(desc);
    if(external||files){
      const link=document.createElement('a'),url=safeLink(files?r.download:r.listen);
      if(!url)continue;
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=files?'Source':'Open';row.append(link);
    }else{
      const b=document.createElement('button');b.textContent='Play';b.setAttribute('aria-label','Play '+item.title);b.onclick=()=>choose(item);row.append(b);
    }
    $('rows').append(row);
 }
 $('more').hidden=matches.length<=page;
}
$('more').onclick=()=>{page+=45;render();};
$('filter').onchange=$('search').oninput=()=>{page=45;render();};

