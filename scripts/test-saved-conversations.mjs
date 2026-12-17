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

test('Agent Brain summary filters by signed-in creator and mode before it leaves the server',async()=>{
  const sample={id:'owner',title:'Drawer review',mode:'brain',agent_name:'siteBuilder',is_archived:false,created_by_id:'u',
    messages:[{content:'private'}],metadata:{files:[]}};
  const rows=[sample,{...sample,id:'legacy',created_by_id:null,created_by:'u@example.test'},
    {...sample,created_by_id:null},{...sample,created_by:'other@example.test'},{...sample,created_by_id:'else'},
    {...sample,agent_name:'glyphbot'},{...sample,mode:'visual'},{...sample,is_archived:true}];
  let where,fields,auth=true;
  const client={auth:{me:async()=>auth?{id:'u',email:'u@example.test'}:null},entities:{
    ConversationStorage:{filter:async (...args)=>{where=args[0];fields=args[4];return rows;}}
  }};
  const list=endpoint('conversationList',{client});
  const query={summary:true,agent_name:'siteBuilder',mode:'brain'};
  const data=await list(query);
  assert.equal(data.status,200);
  assert.equal(where.agent_name,query.agent_name);
  assert.equal(where.is_archived,false);
  assert.ok(!fields.includes('messages'));
  assert.deepEqual(data.conversations.map(c=>c.id),['owner','legacy']);
  assert.ok(data.conversations.every(c=>!c.messages&&!c.metadata&&!c.created_by_id&&!c.created_by));
  assert.equal((await list({...query,mode:{$ne:'brain'}})).status,400);
  assert.equal((await list({...query,summary:'true'})).status,400);
  client.entities.ConversationStorage.filter=async()=>[];
  assert.equal((await list(query)).total,0);
  client.entities.ConversationStorage.filter=async()=>{throw Error('Internal issue');};
  assert.equal((await list(query)).status,503);
  auth=false;
  assert.equal((await list(query)).status,401);
});
