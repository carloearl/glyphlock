const artist=/\b(?:by\.?\s*)?c[\s_-]*dash[\s_-]*lo\b/gi;
const version=/\b(remix|mashup|rework|dubstep|trench|riddim|bootleg|club mix|acoustic|instrumental|edit|blend|flip|vip)\b/i;
export function titleKey(title) {
  const key=String(title||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/\.[a-z0-9]{3,4}$/i,'').replace(artist,' ')
    .replace(/__[\w-]{8,}$/,'').replace(/·\s*[\w-]{8}$/,'')
    .replace(/\[\d+m\d+s[^\]]*\]/g,'')
    .replace(/\((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[^)]*\d{4}[^)]*\)/g,'')
    .replace(/\((?:copy\s*)?\d+\)/g,' ')
    .replace(/\b(?:prod\.?\s+by|featuring|feat\.?|ft\.?|w\/)\s+.+$/i,'')
    .replace(/\bdj\s+extended\b/g,' ').replace(/(?:\s*\(remix\)){2,}/g,' (remix)')
    .replace(/\b(?:remastered?|master(?:ed)?|preview|converted|official|lyrics?|video|audio|demo|copy|final mix|final|extended|showcase|usedaw|radio edit|single edit|v(?:er(?:sion)?)?\.?\s*\d+|\d+(?:\.\d+)?\s*bpm)\b/g,' ')
    .replace(/['’]/g,'').replace(/[^\p{L}\p{N}]/gu,'')
    .replace(/(?:fullmix|finalmix|preview|roughmix)$/,'')
    .replace(/^untitled(song|project)?\d*$/,'untitled');
  return key||String(title).toLowerCase();
}
export function groups(rows){
  const seen=new Map(), map=new Map(), list=[];
  for(const r of rows){
    if(r.mode!=='music'||!r.listen)continue;
    const key=titleKey(r.title);
    // ReverbNation supplies a shared artist landing page for multiple distinct works.
    const sharedPage=r.provider==='ReverbNation'&&!r.listen.includes('/song/');
    let item=(!sharedPage&&seen.get(r.listen))||map.get(key);
    if(!item){
      item={key,title:r.title,sources:[],remix:version.test(r.title)};
      list.push(item);
    }
    if(!sharedPage)seen.set(r.listen,item);
    map.set(key,item);
    if(!item.sources.some(row=>row.id===r.id))item.sources.push(r);
  }
  for(const item of list){
    const rank=r=> (r.audio?1000:0) + (/\b(?:preview|demo|converted|copy)\b|\(\d+\)/i.test(r.title)?0:500) +
      (r.duration>45?100:0) + (r.provider==='Remixes'?50:0) - Math.min(r.title.length,45);
    item.sources.sort((a,b)=>rank(b)-rank(a));
    item.title=item.sources[0].title.replace(artist,'').replace(/\s*\[\d+m\d+s[^\]]*\]/g,'').replace(/^[\s—-]+|[\s—-]+$/g,'').trim()||item.sources[0].title;
    if(item.key==='untitled'&&item.sources.length>1)item.title='Untitled recordings';
    item.remix=version.test(item.title)||item.sources.some(r=>r.provider==='Remixes'&&r.collection&&!['Original','Remixes'].includes(r.collection)&&titleKey(r.title)!==titleKey(r.collection));
  }
  return list;
}

