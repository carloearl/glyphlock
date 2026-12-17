import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';

const source=path=>readFileSync(new URL('../base44/'+path,import.meta.url),'utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
function endpoint(name,{client={},fetch=()=>{throw Error('Unexpected network access');},key}={}) {
  let handler;
  const context=vm.createContext({crypto, Request, Response, URL, TextEncoder, TextDecoder, AbortSignal, fetch, btoa, atob,
    Deno:{serve:fn=>{handler=fn;},env:{get:()=>key}},exports:{}});
  context.require=()=>({createClientFromRequest:()=>client});
  vm.runInContext(compile(source('functions/'+name+'/entry.ts')),context);
  return async data=>{
    const response=await handler(new Request('https://example.org',{method:'POST',body:JSON.stringify(data)}));
    return {status:response.status,...await response.json()};
  };
}
function lab() {
  const email='lab@example.org';
  const user={email,id:'operator'};
  const op={created_by:email,user_email:email,created_date:'2026-12-16T10:00:00Z',input_data:'private test text',
    id:'example',input_hash:'a'.repeat(64),output_hash:'a'.repeat(64),operation_type:'hash_generation',algorithm:'SHA-256'};
  const saved=[];
  const client={auth:{me:async()=>user},entities:{BlockchainActivity:{get:async()=>op},
    BlockchainProofExport:{create:async record=>{const v={...record,id:'bundle',created_by:email};saved.push(v);return v;},
      filter:async (where,sort,limit,skip=0)=>saved.filter(r=>Object.entries(where).every(([k,v])=>r[k]===v))
        .slice(skip,skip+limit)}}};
  return {client,op,user,saved,create:endpoint('exportBlockchainProof',{client}),verify:endpoint('verifyBlockchainProof',{client})};
}
test('local export round-trips without raw input and is bound to its account',async()=>{
  const l=lab();
  const result=await l.create({operation_ids:[l.op.id]});
  assert.equal(result.status,200);
  assert.ok(!result.bundle.includes(l.op.input_data) && !result.bundle.includes(l.user.email));
  assert.equal((await l.verify(result)).all_operations_verified,true);
  assert.equal((await l.verify({bundle:result.bundle+' '})).bundle_valid,false);
  l.op.output_hash='b'.repeat(64);
  const changed=await l.verify(result);
  assert.equal(changed.all_operations_verified,false);
  assert.equal(changed.verifications[0].hash_match,false);
  l.user.email='another@example.org';
  assert.equal((await l.verify(result)).bundle_valid,false);
  assert.equal((await l.create({operation_ids:[l.op.id]})).status,404);
});
test('rejects empty, malformed, duplicate and unavailable data and never fetches unknown URLs',async()=>{
  const l=lab();
  for (const ids of [[],['example','example'],['wrong'],['../bad'],Array(51).fill('example')])
    assert.notEqual((await l.create({operation_ids:ids})).status,200);
  for (const bundle of ['','{}','{"operations":[]}', 'bad']) assert.equal((await l.verify({bundle})).bundle_valid,false);
  let requests=0;
  const check=endpoint('verifyBlockchainProof',{client:l.client,fetch:()=>{requests++;}});
  assert.equal((await check({proof_bundle_url:'https://example.org/test.json'})).bundle_valid,false);
  assert.equal(requests,0);
  l.client.auth.me=async()=>null;
  assert.equal((await check({})).status,401);
});
test('a saved legacy export can be checked and a changed file fails',async()=>{
  const l=lab(),op=l.op;
  const bundle=JSON.stringify({version:'1.0',exported_by:l.user.email,operation_count:1,
    operations:[{id:op.id,operation_type:op.operation_type,input_data_truncated:op.input_data,
      input_hash:op.input_hash,output_hash:op.output_hash,algorithm:op.algorithm,timestamp:op.created_date}]});
  const url='https://base44.app/api/apps/example/files/public/test.json';
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bundle))).toString('hex');
  l.saved.push({created_by:l.user.email,operation_ids:[op.id],operation_count:1,export_hash:hash,proof_bundle_url:url});
  const original=l.saved[0];
  l.saved.unshift(...Array.from({length:31},(_,index)=>({...original,id:'foreign-'+index,
    created_by:'other@example.org',export_hash:'b'.repeat(64)})));
  let contents=bundle;
  const verify=endpoint('verifyBlockchainProof',{client:l.client,fetch:async()=>new Response(contents)});
  assert.equal((await verify({proof_bundle_url:url})).all_operations_verified,true);
  contents+=' ';
  assert.equal((await verify({proof_bundle_url:url})).hash_match,false);
});
test('matching copies from other accounts cannot hide the administrator’s own export',async()=>{
  const l=lab();
  l.user.role='admin';
  const out=await l.create({operation_ids:[l.op.id]});
  const own=l.saved[0];
  delete own.created_by;
  own.created_by_id=l.user.id;
  const foreign=Array.from({length:52},(_,index)=>({...own,id:'copy-'+index,created_by_id:'other-'+index}));
  l.saved.unshift(...foreign);
  assert.equal((await l.verify(out)).all_operations_verified,true);
  l.saved.pop();
  assert.equal((await l.verify(out)).status,404);
  l.client.entities.BlockchainProofExport.filter=async()=>foreign.slice(0,25);
  assert.equal((await l.verify(out)).status,503);
});

test('Bitcoin checks hash the complete header, handle pending and reject invalid IDs',async()=>{
  const root='4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b';
  const hash='000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f';
  let header='01000000'+'00'.repeat(32)+Buffer.from(root,'hex').reverse().toString('hex')+'29ab5f49ffff001d1dac2b7c';
  let confirmed=true;
  const fetch=async path=>{
    if(path.endsWith('/status')) return Response.json({confirmed,block_hash:hash,block_height:0});
    if(path.endsWith('/merkle-proof')) return Response.json({block_height:0,pos:0,merkle:[]});
    if(path.endsWith('/header')) return new Response(header);
    if(path.endsWith('/height')) return new Response('2');
    if(path.endsWith('/0')) return new Response(hash);
    return Response.json({height:0,tx_count:1,id:hash,merkle_root:root});
  };
  const lookup=endpoint('bitcoinLookup',{fetch});
  assert.equal((await lookup({txid:'bad'})).status,400);
  assert.equal((await lookup({txid:root})).state,'included');
  assert.equal((await lookup({txid:'a'.repeat(64)})).status,503);
  header=header.slice(0,-1)+'f';
  assert.equal((await lookup({txid:root})).status,503);
  confirmed=false;
  assert.equal((await lookup({txid:root})).state,'pending');
});
test('public search omits unsafe links and works with a missing provider',async()=>{
  const search=endpoint('glyphCardWeb',{fetch:async url=>{
    if (!url.startsWith('https://news.google.com/')) throw Error('offline');
    return new Response('<item><title>Good</title><link>https://news.google.com/rss/articles/abc</link></item><item><title>Bad</title><link>javascript:void</link></item>');
  }});
  assert.equal((await search({query:'NASA'})).sources.length,1);
  assert.equal((await search({query:'  '})).status,400);
});
test('studio profiles are distinct, authenticated and keep stage directions out of speech',async()=>{
  const calls=[];
  const client={auth:{me:async()=>({id:'abc'})}};
  const voice=endpoint('tts',{client,key:'stub',fetch:async (_url,opts)=>{
    calls.push(JSON.parse(opts.body));return new Response(new Uint8Array(256),{headers:{'content-type':'audio/mpeg'}});
  }});
  for(const name of ['rowan','nyx','pulse','atlas','halo','cipher'])
    assert.equal((await voice({voice:name,text:'hello',emotion:'friendly'})).bytes,256);
  assert.equal(new Set(calls.map(c=>c.voice)).size,6);
  assert.ok(calls.every(c=>c.input==='hello'&&c.instructions.includes('friendly')));
  assert.equal((await voice({text:'test',voice:'invalid'})).status,400);
  client.auth.me=async()=>null;
  assert.equal((await voice({text:'test'})).status,401);
});

test('lab saves derive ownership, strip free text and reject a simulated mining miss',async()=>{
  const l=lab();
  let row;
  l.client.entities.BlockchainActivity.create=async data=>{row=data;return {id:'item'};};
  const save=endpoint('saveLabActivity',{client:l.client});
  const data={...l.op,user_email:'wrong@example.org',metadata:{isValid:true,raw:'private text'},operation_type:'hash_verification',output_hash:'f'.repeat(64)};
  assert.equal((await save(data)).saved,true);
  assert.equal(row.user_email,l.user.email);
  assert.equal(row.metadata.isValid,false);
  assert.ok(!row.input_data&&!row.metadata.raw);
  assert.equal((await save({...data,operation_type:'block_mining',metadata:{blockIndex:1,nonce:100,difficulty:3}})).status,400);
  assert.equal((await save({...data,operation_type:'merkle_tree',metadata:{transactionCount:3,treeDepth:3}})).saved,true);
});

test('recent export and verification support hidden creator email and reject inconsistent ownership',async()=>{
  const l=lab();
  delete l.op.created_by;
  l.op.created_by_id=l.user.id;
  const fields=l.client.entities;
  fields.BlockchainActivity.filter=async (where,order,limit)=>{
    assert.equal(where.user_email,l.user.email);
    assert.equal(order,'-created_date');
    assert.equal(limit,50);
    return [l.op];
  };
  const out=await l.create({recent:true});
  assert.equal(out.status,200);
  const saved=l.saved[0];
  delete saved.created_by;
  saved.created_by_id=l.user.id;
  assert.equal((await l.verify(out)).all_operations_verified,true);
  saved.created_by_id='someone-else';
  assert.equal((await l.verify(out)).bundle_valid,false);
  saved.created_by_id=l.user.id;
  l.op.created_by_id='someone-else';
  l.op.created_by=l.user.email;
  assert.equal((await l.create({operation_ids:[l.op.id]})).status,404);
  assert.equal((await l.verify(out)).bundle_valid,false);
  delete l.op.created_by;
  delete l.op.created_by_id;
  assert.equal((await l.create({recent:true})).status,404);
  assert.equal((await l.verify(out)).bundle_valid,false);
  fields.BlockchainActivity.filter=async()=>[];
  assert.equal((await l.create({recent:true})).status,404);
});
