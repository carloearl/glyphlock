// Private Remix Room streams. No venue login, app data or service-role access.
const noStore = {'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const json = (data, status=200) => Response.json(data,{status,headers:noStore});
const attempts = new Map();
const encoder = new TextEncoder();
const library = 'https://c-dash-lo-remix-room-dec-2026.cdashlo.chatgpt.site';
const audioKey = /^audio\/(?:libfile_[a-zA-Z0-9_-]{8,90}\.m4a|suno_[a-zA-Z0-9_-]{8,90}\.mp3|soundtrap_[a-zA-Z0-9_-]{8,90}\.m4a)$/;
const asHex = bytes => Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
async function signature(key,expires) {
  const signer = await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return asHex(await crypto.subtle.sign('HMAC',signer,encoder.encode('music-v1:'+expires)));
}
function equal(a,b) {
  if(a.length!==b.length)return false;
  let diff=0;
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
Deno.serve(async req => {
  const pin = Deno.env.get('GLYPHLOCK_ROOMS_PIN');
  const signing = Deno.env.get('GLYPHLOCK_MEDIA_SIGNING');
  const service = Deno.env.get('GLYPHLOCK_MUSIC_SOURCE');
  if (!pin || !/^\d{4}$/.test(pin)) return json({error:'Access is being configured.'},503);
  const now = Date.now();
  if(req.method==='POST'){
    const client = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'shared';
    if(attempts.size>2000)for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
    if(attempts.size>4000&&!attempts.has(client))return json({error:'Try again in one minute.'},429);
    let bucket=attempts.get(client);
    if(!bucket||bucket.until<=now)bucket={count:0,until:now+60000};
    if(bucket.count>=6)return json({error:'Too many attempts. Try again in one minute.'},429);
    if(Number(req.headers.get('content-length')||0)>512)return json({error:'Invalid request.'},400);
    const input=await req.json().catch(()=>null);
    if(!['music','visualizer'].includes(input?.room))return json({error:'Select a room.'},400);
    if(typeof input.pin!=='string'||!equal(input.pin,pin)){
      bucket.count++; attempts.set(client,bucket);
      return json({error:'Incorrect PIN. Try again.'},403);
    }
    attempts.delete(client);
    if(input.room==='visualizer')return json({unlocked:'visualizer'});
    if(!signing||!service)return json({error:'Music storage is unavailable.'},503);
    const expires=now+4*60*60*1000;
    return json({unlocked:'music',expires,ticket:expires+'.'+await signature(signing,expires)});
  }
  if(req.method!=='GET' && req.method!=='HEAD')return json({error:'Method not allowed.'},405);
  const query = new URL(req.url).searchParams;
  const ticket = query.get('ticket')||'';
  const [expires,mac] = ticket.split('.');
  if(!signing||!service||!/^\d{13}\.[a-f0-9]{64}$/.test(ticket)||Number(expires)<=now||
     !equal(mac,await signature(signing,expires)))return json({error:'Enter your PIN again.'},403);
  const file=query.get('file')||'';
  if(!audioKey.test(file))return json({error:'Track unavailable.'},404);
  const range=req.headers.get('range');
  if(range&&!/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range))return json({error:'Invalid range.'},416);
  try{
    const headers = new Headers({'OAI-Sites-Authorization':'Bearer '+service});
    if(range)headers.set('range',range);
    const response = await fetch(library+'/'+file,{headers,method:req.method,redirect:'error',signal:AbortSignal.timeout(120000)});
    if(response.status===416)return new Response(null,{status:416,headers:{...noStore,'Content-Range':response.headers.get('content-range')||'bytes */0'}});
    if(![200,206].includes(response.status)||!response.headers.get('content-type')?.startsWith('audio/')){
      await response.body?.cancel();
      return json({error:'Recording unavailable.'},response.status===404?404:502);
    }
    const out = new Headers(noStore);
    for(const name of ['content-type','content-length','accept-ranges','content-range']){
      const value=response.headers.get(name);
      if(value)out.set(name,value);
    }
    return new Response(response.body,{headers:out,status:response.status});
  }catch{return json({error:'Could not reach the audio library.'},502)}
});

