// Read-only Bitcoin mainnet. Check the supplied branch against a hashed block header.
// The selected explorer supplies the best-chain view. This is not a full node.
const providers = ['https://blockstream.info/api','https://mempool.space/api'];
const validHash = (s: unknown):s is string => typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
const bytes = (s:string) => Uint8Array.from(s.match(/../g)!, v=>parseInt(v,16));
const hex = (arr:Uint8Array) => Array.from(arr,x=>x.toString(16).padStart(2,'0')).join('');
async function hash256(data: Uint8Array) {
  const first=await crypto.subtle.digest('SHA-256',new Uint8Array(data));
  return new Uint8Array(await crypto.subtle.digest('SHA-256',first));
}
async function inclusion(txid:string, proof:any, count:number) {
  if (!validHash(txid) || !Number.isSafeInteger(proof?.pos) || proof.pos<0 || proof.pos>=count ||
      !Array.isArray(proof.merkle) || proof.merkle.length!==Math.ceil(Math.log2(count))) throw Error('Invalid branch');
  let node=bytes(txid).reverse(), index=proof.pos, width=count;
  for (const sibling of proof.merkle) {
    if (!validHash(sibling)) throw Error('Invalid sibling');
    const other=bytes(sibling).reverse();
    if (!(index%2) && index+1===width && hex(other)!==hex(node)) throw Error('Invalid tail');
    node=await hash256(Uint8Array.from(index%2 ? [...other,...node] : [...node,...other]));
    index=Math.floor(index/2);
    width=Math.ceil(width/2);
  }
  return hex(node.reverse());
}
async function inspect(origin:string, txid:string) {
  const signal=AbortSignal.timeout(7200);
  const get=async(path:string) => {
    const r=await fetch(origin+path,{redirect:'error',signal,headers:{Accept:'application/json,text/plain'}});
    if (r.status===404 && path.endsWith('/status')) throw Error('unknown');
    if (!r.ok) throw Error('Explorer unavailable');
    return (await r.text()).trim();
  };
  const json=async(path:string)=>JSON.parse(await get(path));
  const status=txid ? await json('/tx/'+txid+'/status') : null;
  if (txid && status?.confirmed===false) return {state:'pending',txid};
  if (txid && status?.confirmed!==true) throw Error('Unknown transaction status');
  const hash=txid ? status.block_hash : await get('/blocks/tip/hash');
  if (!validHash(hash)) throw Error('Invalid hash');
  const [block,header,proof]=await Promise.all([
    json('/block/'+hash),get('/block/'+hash+'/header'),txid?json('/tx/'+txid+'/merkle-proof'):null
  ]);
  if (block?.id!==hash || !Number.isSafeInteger(block.height) || block.height<0 ||
    !Number.isSafeInteger(block.tx_count) || block.tx_count<1 || block.tx_count>1000000 ||
    !/^[a-f0-9]{160}$/.test(header) || hex((await hash256(bytes(header))).reverse())!==hash) throw Error('Header mismatch');
  const root=hex(bytes(header.slice(72,136)).reverse());
  if (block.merkle_root!==root) throw Error('Root mismatch');
  if (txid && (status.block_height!==block.height || proof?.block_height!==block.height ||
    await inclusion(txid,proof,block.tx_count)!==root)) throw Error('Inclusion mismatch');
  const [best,tip]=await Promise.all([get('/block-height/'+block.height),get('/blocks/tip/height')]);
  if (best!==hash || !/^\d+$/.test(tip) || Number(tip)<block.height) throw Error('Chain view changed');
  return {state:txid?'included':'tip',txid,hash,height:block.height,tip:Number(tip),transactions:block.tx_count,
    time:new DataView(bytes(header).buffer).getUint32(68,true)*1000,root,confirmations:Number(tip)-block.height+1,
    position:proof?.pos,branchLength:proof?.merkle?.length};
}

Deno.serve(async req=>{
  if (req.method!=='POST') return Response.json({error:'POST required'},{status:405});
  const body=await req.json().catch(()=>null);
  if (!body || typeof body.txid!=='string' || (body.txid!=='' && !validHash(body.txid.toLowerCase())))
    return Response.json({error:'Expected a 64-character Bitcoin transaction ID or an empty string for the tip'},{status:400});
  let missing=0;
  for (const origin of providers) {
    try {
      const data=await inspect(origin,body.txid.toLowerCase());
      return Response.json({...data,explorer:new URL(origin).hostname,checkedAt:new Date().toISOString()},
        {headers:{'Cache-Control':'no-store'}});
    } catch (e) { if (e instanceof Error && e.message==='unknown') missing++; }
  }
  return missing===providers.length ? Response.json({state:'unknown'}) :
    Response.json({error:'No consistent network response. Inclusion unconfirmed.'},{status:503});
});
