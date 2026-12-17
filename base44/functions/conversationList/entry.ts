import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Keep the caller's RLS context. List summaries exclude messages, uploads and metadata.
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
Deno.serve(async req=>{
  if (req.method!=='POST') return reply({error:'POST required'},405);
  try {
    const client=createClientFromRequest(req);
    const user=await client.auth.me().catch(()=>null);
    if (!user?.id || !user.email) return reply({error:'Sign in to see saved conversations'},401);
    const input=await req.json().catch(()=>({}));
    if (!input || Array.isArray(input) || typeof input!=='object') return reply({error:'Invalid filters'},400);
    const {agent_name,mode,archived=false,summary=false}=input;
    if (typeof archived!=='boolean'||typeof summary!=='boolean'||
        (agent_name!==undefined&&!['siteBuilder','glyphbot','glyphbot_jr','sie_architect','alfred'].includes(agent_name))||
        (mode!==undefined&&!['visual','brain','dev'].includes(mode))) return reply({error:'Invalid filters'},400);
    const where={is_archived:archived,...(agent_name?{agent_name}:{}),...(mode?{mode}:{})};
    const fields=['id','created_by','created_by_id','agent_name','mode','mode_subtype','last_message_at','created_date','title','is_archived'];
    const rows=await client.entities.ConversationStorage.filter(where,'-last_message_at',100,0,summary?fields:undefined);
    const conversations=rows.filter((row:any)=>
      (row.created_by_id===user.id || row.created_by===user.email) &&
      (row.created_by_id==null || row.created_by_id===user.id) &&
      (row.created_by==null || row.created_by===user.email) &&
      (!agent_name || row.agent_name===agent_name) && (!mode || row.mode===mode) &&
      Boolean(row.is_archived)===archived
    ).map((row:any)=>summary?{
      id:row.id,title:row.title||'Untitled session',mode:row.mode,mode_subtype:row.mode_subtype,
      agent_name:row.agent_name,last_message_at:row.last_message_at||row.created_date
    }:row);
    return reply({success:true,conversations,total:conversations.length});
  } catch {return reply({error:'Unable to read saved conversations'},503);}
});
