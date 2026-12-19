import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { workspaceHandler, operations } from './mcpWorkspace.js';
import { publishedTools, catalog } from './mcpCatalog.js';
import { createConnectionHandler } from './mcpConnectionService.js';
import { renderLoop } from './mcpLoop.js';

const actor={id:'u1',email:'admin@example.invalid',role:'admin'};
const req=input=>new Request('https://example.invalid/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
function setup() {
  const rows=[],audit=[],calls=[];
  const grant={user_id:actor.id,user_email:actor.email,venue_id:'venue',role_key:'VENUE_MANAGER',is_active:true};
  const batch={id:'batch',venue_id:'venue',mode:'REAL',is_demo:false,status:'closed',end_time:'2026-01-02T07:00:00Z'};
  const sale={id:'tx1',venue_id:'venue',mode:'REAL',is_demo:false,batch_id:'batch',status:'completed',cash_sales:15.15,card_sales:21.09,total:46.24,tip:10,gb_liability:200};
  const transactions=[sale];
  const db={
    AIMediaAccessPause:{filter:async()=>[]},
    AIWorkspaceApproval:{
      create:async payload=>{const row={...payload,id:'a'+rows.length};rows.push(row);return row;},
      updateMany:async(filter,patch)=>{
        const row=rows.find(r=>Object.entries(filter).every(([k,v])=>k==='expires_at'?r[k]>v.$gt:r[k]===v));
        if(row) Object.assign(row,patch.$set);
        return {updated:row?1:0};
      },
    },
    GlyphLockWriteAudit:{create:async event=>audit.push(event)},
    NUPSUser:{filter:async()=>[]},
    UserRoleAssignment:{filter:async()=>[grant]},
    VenueRateConfig:{filter:async()=>[{venue_id:'venue',mode:'REAL',active:true}]},
    POSBatch:{filter:async()=>[batch]},
    POSTransaction:{filter:async(where,sort,n,offset)=>transactions.slice(offset,offset+n)},
  };
  const client={
    auth:{me:async()=>actor},asServiceRole:{entities:db},
    entities:{ConversationStorage:{filter:async()=>[
      {created_by_id:'u1',agent_name:'siteBuilder',mode:'brain',is_archived:false,title:'Mine',messages:['private']},
      {created_by_id:'other',agent_name:'siteBuilder',mode:'brain',is_archived:false,title:'Theirs'},
    ]}},
    functions:{invoke:async(name,input)=>{
      calls.push({name,input});
      return {data:{
        bitcoinLookup:{state:'tip',height:100},
        verifyBlockchainProof:{scope:'saved_lab_records',hash_match:true,bundle_valid:true,operation_count:1,all_operations_verified:true},
        glyphCardWeb:{available:true,sources:[{title:'Example',url:'https://en.wikipedia.org/wiki/Example'},{url:'javascript:void(0)'}]},
      }[name]};
    }},
    integrations:{Core:{
      InvokeLLM:async input=>{calls.push(input);return 'Test answer';},
      GenerateImage:async input=>{calls.push(input);return {url:'https://example.invalid/test.png'};},
      UploadPrivateFile:async({file})=>{assert.equal(file.type,'audio/wav');return {file_uri:'private'};},
      CreateFileSignedUrl:async({file_uri,expires_in})=>{assert.equal(file_uri,'private');assert.equal(expires_in,600);return {signed_url:'https://example.invalid/file.wav'};},
    }},
  };
  const manager=async args=>(await createConnectionHandler({createClientFromRequest:()=>client})(req(args))).json();
  const approve=async operation=>(await manager({action:'approve_once',operation,...(operation==='dceReport'?{venue_id:'venue'}:{})})).approval_id;
  async function run(op,input,status=200) {
    const response=await workspaceHandler(()=>client,op)(req(input));
    const body=await response.json();
    assert.equal(response.status,status,JSON.stringify(body));
    assert.equal(response.headers.get('cache-control'),'no-store');
    return body;
  }
  return {db,client,run,manager,approve,rows,calls,audit,grant,transactions,sale,batch};
}

test('catalog matches all advertised names, generated product source and deployed entry wiring',()=>{
  execFileSync(process.execPath,['scripts/generate-mcp-catalog.mjs','--check']);
  const config=JSON.parse(readFileSync('base44/mcp/config.json','utf8'));
  assert.deepEqual(catalog,config.tools.functions);
  assert.deepEqual(publishedTools.map(t=>t.name),catalog.map(t=>'invoke_'+t.name));
  for(const op of Object.keys(operations)){
    const handler='glyphlockMcp'+op[0].toUpperCase()+op.slice(1);
    assert.ok(catalog.some(t=>t.handler===handler));
    assert.ok(readFileSync('base44/functions/'+handler+'/entry.ts','utf8').includes("workspaceHandler(createClientFromRequest, '"+op+"')"));
  }
  assert.match(readFileSync('src/components/glyph/GlyphChat.jsx','utf8'),/path: "\/AIConnections"/);
});
test('all new tools reject unsigned, paused and unknown inputs before work',async()=>{
  for(const op of Object.keys(operations)){
    const {client,db,run,calls}=setup();
    await run(op,{owner_id:'other'},400);
    client.auth.me=async()=>null;
    await run(op,{},401);
    client.auth.me=async()=>actor;
    db.AIMediaAccessPause.filter=async()=>[{owner_user_id:'u1',id:'pause',state:'paused'}];
    await run(op,{},403);
    assert.equal(calls.length,0);
  }
});
test('Agent Brain returns setup links and GlyphCard filters public sources',async()=>{
  const {run}=setup();
  const result=await run('brainSearch',{query:'ChatGPT plugin MCP setup'});
  assert.equal(result.references[0].url,'https://glyphlock.io/AIConnections');
  assert.equal((await run('cardSearch',{query:'example'})).sources.length,1);
});
test('one approval allows one model call under concurrency, logs no text',async()=>{
  const {run,approve,calls,audit}=setup();
  const input={approval_id:await approve('glyphBot'),question:'private-query',web:true};
  const results=await Promise.all([1,2].map(()=>run('glyphBot',input).catch(e=>e)));
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.equal(calls.length,1);
  assert.equal(calls[0].add_context_from_internet,true);
  assert.ok(!JSON.stringify(audit).includes(input.question));
  await run('glyphBot',input,403);
});
test('wrong tool, account, expiration and cancellation cannot authorize Forge',async()=>{
  const {run,approve,manager,client,rows,calls}=setup();
  const input={approval_id:await approve('forgeImage'),prompt:'cityscape'};
  await run('glyphBot',{question:'x',approval_id:input.approval_id},403);
  client.auth.me=async()=>({...actor,id:'other'});
  await run('forgeImage',input,403);
  client.auth.me=async()=>actor;
  assert.ok((await manager({action:'cancel_approval',approval_id:input.approval_id})).ok);
  await run('forgeImage',input,403);
  input.approval_id=await approve('forgeImage');
  rows[1].expires_at='2001-01-01T00:00:00Z';
  await run('forgeImage',input,403);
  assert.equal(calls.length,0);
  const result=await run('forgeImage',{...input,approval_id:await approve('forgeImage'),aspect_ratio:'9:16'});
  assert.equal(result.published_to_gallery,false);
  assert.match(calls[0].prompt,/cityscape/);
});
test('sessions are scoped, draft HTML escapes markup and neither grants builder access',async()=>{
  const {client,run,approve}=setup();
  const sessions=await run('brainSessions',{approval_id:await approve('brainSessions')});
  assert.deepEqual(sessions.sessions,[{title:'Mine'}]);
  const draft={preset:'media',intro:'intro',headline:'<script>oops()</script>'};
  const {html,published}=await run('siteDraft',draft);
  assert.match(html,/&lt;script&gt;/);
  assert.equal(published,false);
  await run('siteDraft',{...draft,path:'javascript:void(0)'},400);
  client.auth.me=async()=>({...actor,role:'user'});
  await run('siteDraft',draft,403);
  await run('brainSessions',{approval_id:await approve('brainSessions')},403);
});
test('Bitcoin explorer and saved lab verifier stay distinct',async()=>{
  const {run}=setup();
  await run('bitcoinLookup',{txid:'invalid'},400);
  assert.equal((await run('bitcoinLookup',{})).state,'tip');
  assert.equal((await run('verifyProof',{bundle:'{}'})).scope,'saved_lab_records');
});
test('DCE returns cents-accurate closed sales only with active venue authority',async()=>{
  const {run,approve,transactions,sale,grant}=setup();
  const input=async()=>({venue_id:'venue',approval_id:await approve('dceReport')});
  transactions.push(...[{station:'vip'},{validation_run:true},{payment_method:'Comp'},{payment_method:'GlyphBucks'}].map((v,i)=>({...sale,id:'skip'+i,...v})));
  const report=await run('dceReport',await input());
  assert.equal(report.total_sales,36.24);
  assert.equal(report.included_transactions,1);
  assert.ok(!JSON.stringify(report).includes('tx1'));
  await run('dceReport',{...await input(),venue_id:'other'},403);
  grant.expires_at='2020-01-01';
  await run('dceReport',await input(),403);
  grant.expires_at=null;grant.user_id='other';
  await run('dceReport',await input(),403);
});
test('DCE fails closed for mixed venues, stale grants, corrupt amounts or batch ambiguity',async()=>{
  const {run,approve,sale,batch,db}=setup();
  const check=async()=>run('dceReport',{venue_id:'venue',approval_id:await approve('dceReport')},409);
  sale.venue_id='other';await check();
  sale.venue_id='venue';sale.mode='DEMO';await check();
  sale.mode='REAL';sale.cash_sales=null;await check();
  sale.cash_sales=1;batch.status='open';await check();
  batch.status='closed';db.VenueRateConfig.filter=async()=>[];await check();
});
test('UseDAW renders a one-bar private signed playable WAV and refuses silence',async()=>{
  const {run}=setup();
  const pattern={bpm:120,kick:'x-------x-------',hat:'--x---x---x---x-',snare:'----x-------x---'};
  const wav=renderLoop(pattern);
  assert.equal(wav.byteLength,44+88200*2);
  assert.equal(new TextDecoder().decode(wav.slice(0,4)),'RIFF');
  assert.ok(new Int16Array(wav,44).some(n=>n>1000));
  assert.equal((await run('useDawLoop',pattern)).expires_in_seconds,600);
  await run('useDawLoop',{...pattern,bpm:0},400);
  await run('useDawLoop',{...pattern,hat:'-'.repeat(16),kick:'-'.repeat(16),snare:'-'.repeat(16)},400);
});

test('email-only and migrated venue assignments require a real matching identity',async()=>{
  const {grant,db,run,approve}=setup();
  const check=async status=>run('dceReport',{venue_id:'venue',approval_id:await approve('dceReport')},status);
  delete grant.user_id;
  await check(200);
  grant.user_id='nups1';
  const member={id:'nups1',venue_id:'venue',platform_email:actor.email,status:'active',is_demo:false,access_mode:'REAL'};
  db.NUPSUser.filter=async()=>[member];
  await check(200);
  member.platform_email='other@example.invalid';
  await check(403);
  member.platform_email=actor.email;member.access_mode='DEMO';
  await check(403);
  member.access_mode='REAL';grant.user_email='other@example.invalid';
  await check(403);
});
test('gross cash and card tips come out once, ambiguous splits and unsettled funds are excluded',async()=>{
  const {run,sale,transactions,approve}=setup();
  const input=async()=>({venue_id:'venue',approval_id:await approve('dceReport')});
  Object.assign(sale,{station:'bar',payment_method:'Cash',cash_sales:25,card_sales:0,total:25,tip:5});
  transactions.push({...sale,id:'card',payment_method:'Credit Card',cash_sales:0,card_sales:25},
    {...sale,id:'unsettled',funds_settled:false});
  const report=await run('dceReport',await input());
  assert.equal(report.cash_sales,20);assert.equal(report.card_sales,20);assert.equal(report.total_sales,40);
  sale.cash_sales=15;sale.card_sales=10;
  await run('dceReport',await input(),409);
});
