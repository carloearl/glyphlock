// Public, read-only search. Fixed endpoints, no credentials, uploads or chat history.
const decode = (v:string) => v.replace(/<!\[CDATA\[(.*?)\]\]>/gs,'$1')
  .replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
  .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,280);
function compact(s:string) {
  const ignore = /^(?:a|an|what|can|is|in|for|find|search|show|tell|me|latest|news|about|recent|the|from|today|please|web|updates?|on|who|was|are|this|week|new|of|give|current|look|up|online|articles?|summari[sz]e|latest|with|links?|sources?)$/i;
  return s.split(/\s+/).map(w=>w.replace(/^[?!,.]+|[?!,.]+$/g,'')).filter(w=>w&&!ignore.test(w)).slice(0,12).join(' ') || s;
}
async function read(url:string) {
  const r=await fetch(url,{signal:AbortSignal.timeout(4800),redirect:'error',
    headers:{'User-Agent':'GlyphLock/1.0 (+https://glyphlock.io/Contact)'}});
  if (!r.ok) throw Error('Search unavailable');
  return r.text();
}
async function news(term:string) {
  const xml=await read('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q='+encodeURIComponent(term));
  const tag=(s:string,k:string)=>decode(s.match(new RegExp('<'+k+'(?: [^>]*)?>(.*?)</'+k+'>','s'))?.[1]||'');
  return (xml.match(/<item>.*?<\/item>/gs)||[]).slice(0,6).map(item=>{
    const url=item.match(/<link>([^<]+)<\/link>/)?.[1]?.trim().replace(/&amp;/g,'&')||'';
    return {title:tag(item,'title'),url,provider:tag(item,'source')||'Google News',date:tag(item,'pubDate'),snippet:''};
  }).filter(x=>x.title && /^https:\/\/news\.google\.com\/rss\/articles\/[\w\-?=.&%]+$/.test(x.url) && x.url.length<=2500);
}
async function reference(term:string) {
  const data=JSON.parse(await read('https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srlimit=3&srsearch='+encodeURIComponent(term)));
  return (data?.query?.search||[]).filter((r:any)=>r.title&&Number.isSafeInteger(r.pageid)).map((r:any)=>({
    title:decode(r.title),provider:'Wikipedia',snippet:decode(r.snippet||''),date:'',
    url:'https://en.wikipedia.org/?curid='+r.pageid
  }));
}
Deno.serve(async req=>{
  if (req.method!=='POST') return Response.json({error:'POST required'},{status:405});
  const body=await req.json().catch(()=>null);
  const query=typeof body?.query==='string'?body.query.trim():'';
  if (!query || query.length>350) return Response.json({error:'Enter a short public query'},{status:400});
  const term=compact(query);
  const results=await Promise.allSettled([news(term),reference(term)]);
  const hits=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  const sources=Array.from(new Map(hits.map(hit=>[hit.url,hit])).values()).slice(0,8);
  return Response.json({sources,checkedAt:new Date().toISOString(),available:results.some(r=>r.status==='fulfilled')},
    {headers:{'Cache-Control':'no-store'}});
});
