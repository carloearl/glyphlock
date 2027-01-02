import { runMediaHandler } from './mcpMediaService.js';
import { McpQrError } from './mcpQrPolicy.js';
import { catalog } from './mcpCatalog.js';
import { consumeApproval, limited } from './mcpApproval.js';
import { retrieve, resolveSources, sourcePrompt, resolveModel } from './mcpBrain.js';
import { newPage, issues, renderPage } from './mcpPage.js';
import { buildForgeRequest, validateImageUrl } from './mcpForge.js';
import { dceReport } from './mcpDce.js';
import { renderLoop } from './mcpLoop.js';
import { askOwnKeys } from './ownKeyBrain.js';

function invalid() { throw new McpQrError(400,'INVALID_INPUT','Check required arguments and their limits in the tool definition.'); }
function validate(schema,input) {
  if (!input || Array.isArray(input) || typeof input!=='object') invalid();
  if (schema.required.some(k=>!Object.hasOwn(input,k))) invalid();
  for (const [name,value] of Object.entries(input)) {
    if (!Object.hasOwn(schema.properties,name)) invalid();
    const rule=schema.properties[name];
    if (rule.type==='integer') {
      if (!Number.isSafeInteger(value) || value<rule.minimum || value>rule.maximum) invalid();
    } else if (rule.type==='boolean') {
      if (typeof value!=='boolean') invalid();
    } else if (rule.type==='string') {
      if (typeof value!=='string' || !value.trim() || value.length>rule.maxLength ||
          (rule.enum && !rule.enum.includes(value)) || (rule.pattern && !new RegExp(rule.pattern).test(value))) invalid();
    } else invalid();
  }
}
function references(query) {
  return resolveSources(retrieve(query)).map(({title,path,body})=>({title,url:'https://glyphlock.io'+path,excerpt:body}));
}
async function invoke(client,fn,args) {
  const {data}=await client.functions.invoke(fn,args);
  if (!data || data.error) throw new Error('Service unavailable');
  return data;
}

export const operations={
  async glyphBot({base44},{question,web=false}) {
    const prompt=['You are GlyphBot. Provide a concise, sourced answer. You cannot act on accounts or change records.',
      sourcePrompt(retrieve(question)),'Question:',question].join('\n');
    // GlyphLock's own AI keys first. Base44's built-in AI is the backup and needs integration credits.
    const own=await askOwnKeys({prompt,web}).catch(()=>null);
    let answer=own?.text, model='glyphbot-main';
    if (!answer) {
      model=resolveModel('GENERAL',{webContext:web});
      const response=await base44.integrations.Core.InvokeLLM({prompt,model,add_context_from_internet:web});
      answer=typeof response==='string'?response:response?.text;
    }
    if (!answer?.trim()) throw new Error('No reply');
    return {answer:answer.slice(0,12000),model,web,references:references(question)};
  },
  async cardSearch({base44},{query}) {
    const data=await invoke(base44,'glyphCardWeb',{query});
    if (!data.available || !Array.isArray(data.sources)) throw new Error('Search unavailable');
    const sources=data.sources.filter(s=>/^https:\/\/(news\.google\.com|en\.wikipedia\.org)\//.test(s.url))
      .slice(0,8).map(({title,url,provider,snippet,date})=>({title,url,provider,snippet,date}));
    return {sources,checked_at:data.checkedAt,untrusted_content:true};
  },
  async brainSearch(_, {query}) { return {references:references(query)}; },
  async brainSessions({base44,user},{limit=10}) {
    const records=await base44.entities.ConversationStorage.filter({
      created_by_id:user.id,agent_name:'siteBuilder',mode:'brain',is_archived:false,
    },'-last_message_at',limit,0,['created_by_id','created_by','agent_name','mode','is_archived','title','last_message_at']);
    const sessions=records.filter(r=>r.created_by_id===user.id && (r.created_by==null || r.created_by===user.email) &&
      r.agent_name==='siteBuilder' && r.mode==='brain' && r.is_archived===false)
      .slice(0,limit).map(r=>({title:String(r.title||'Untitled session').slice(0,140),last_message_at:r.last_message_at}));
    return {sessions,untrusted_content:true};
  },
  async forgeImage({base44},{prompt,aspect_ratio}) {
    const request=buildForgeRequest({prompt,settings:{aspectRatio:aspect_ratio}});
    const result=await base44.integrations.Core.GenerateImage(request);
    return {image_url:validateImageUrl(result.url),published_to_gallery:false};
  },
  async siteDraft(_, {preset,...copy}) {
    const page={...newPage(preset),...copy};
    if (issues(page).length) invalid();
    return {draft:{preset,page},html:renderPage(page),published:false,
      edit:'Open Site Builder → Page Studio → Import MCP draft and paste the draft JSON.'};
  },
  async bitcoinLookup({base44},{txid=''}) {
    const result=await invoke(base44,'bitcoinLookup',{txid});
    const {state,hash,height,tip,confirmations,explorer,checkedAt}=result;
    if (!(txid?['included','pending','unknown']:['tip']).includes(state)) throw new Error('Unconfirmed');
    return {state,txid:txid.toLowerCase(),hash,height,tip,confirmations,explorer,checkedAt,network:'bitcoin-mainnet'};
  },
  async verifyProof({base44},{bundle}) {
    if (new TextEncoder().encode(bundle).length>524288) invalid();
    const result=await invoke(base44,'verifyBlockchainProof',{bundle});
    if (result.scope!=='saved_lab_records') throw new Error('No matching lab export');
    return {scope:result.scope,verified:result.bundle_valid===true && result.hash_match===true &&
      result.all_operations_verified===true && result.operation_count>0,operation_count:result.operation_count};
  },
  dceReport,
  async useDawLoop({base44},input) {
    if (![input.kick,input.snare,input.hat].some(pattern=>pattern.includes('x'))) invalid();
    const core=base44.integrations.Core;
    const filename='UseDAW-'+input.bpm+'bpm.wav';
    const file=new File([renderLoop(input)],filename,{type:'audio/wav'});
    const {file_uri}=await core.UploadPrivateFile({file});
    if (!file_uri) throw new Error('No file');
    const {signed_url}=await core.CreateFileSignedUrl({file_uri,expires_in:600});
    return {filename,download_url:validateImageUrl(signed_url),expires_in_seconds:600,bpm:input.bpm,
      format:'44.1 kHz mono 16-bit PCM',bars:1,import:'UseDAW → File → Import Audio'};
  },
};

export function workspaceHandler(createClient,op) {
  const handler='glyphlockMcp'+op[0].toUpperCase()+op.slice(1);
  const schema=catalog.find(t=>t.handler===handler)?.input_schema;
  if (!schema || !Object.hasOwn(operations,op)) throw new Error('Unknown tool');
  return req=>runMediaHandler(req,createClient,async (ctx,body)=>{
    validate(schema,body);
    if (['siteDraft','brainSessions'].includes(op) && ctx.user.role!=='admin' &&
        !['carloearl@glyphlock.com','carloearl@gmail.com'].includes(ctx.user.email)) {
      throw new McpQrError(403,'BUILDER_REQUIRED','Site Builder access is required.');
    }
    if (limited.includes(op)) await consumeApproval(ctx.base44,ctx.user,op,body);
    try {
      return {ok:true,...await operations[op](ctx,body)};
    } catch(error) {
      if (error instanceof McpQrError) throw error;
      throw new McpQrError(502,'WORKSPACE_UNCONFIRMED','Operation unconfirmed. Check the original tool before repeating a request.',{retry_safe:false});
    }
  },undefined,{maxBytes:op==='verifyProof'?1048576:8192});
}
