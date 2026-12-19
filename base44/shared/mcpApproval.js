import { McpQrError } from './mcpQrPolicy.js';

export const limited = ['glyphBot','brainSessions','dceReport','forgeImage'];
const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const store = client => client.asServiceRole.entities.AIWorkspaceApproval;

export async function logAccess(client,user,action,record_id,operation='access') {
  await client.asServiceRole.entities.GlyphLockWriteAudit.create({
    event_id:crypto.randomUUID(), action, operation, record_id,
    entity_name:'AIWorkspaceApproval', actor_email:user.email, actor_role:user.role || 'user',
    scope_type:'USER_PRIVATE', owner_ref:user.id, result:'allowed', created_at:new Date().toISOString(),
  });
}

// Only the website manager can issue or cancel. The native tool surface has no management verbs.
export async function manageApproval(client,user,body,now) {
  const invalid=()=>{throw new McpQrError(400,'INVALID_APPROVAL','Select an operation and provide its required fields.');};
  if (body.action==='cancel_approval') {
    if (!id(body.approval_id) || Object.keys(body).length!==2) invalid();
    const result=await store(client).updateMany({id:body.approval_id,owner_user_id:user.id,state:'ready'},{$set:{state:'cancelled'}});
    if (result?.updated!==1) throw new McpQrError(409,'NOT_PENDING','This approval is no longer available.');
    await logAccess(client,user,'mcp_approval_cancelled',body.approval_id,'update');
    return {ok:true};
  }
  const op=body.operation;
  if (body.action!=='approve_once' || !limited.includes(op) ||
      Object.keys(body).some(k=>!['action','operation','venue_id'].includes(k)) ||
      (op==='dceReport' ? !id(body.venue_id) : body.venue_id!==undefined)) invalid();
  const expiry=new Date(now()+600000).toISOString();
  const record=await store(client).create({owner_user_id:user.id,operation_key:op,
    ...(op==='dceReport'?{venue_id:body.venue_id}:{}),expires_at:expiry,state:'ready'});
  if (!id(record?.id)) throw new Error('Approval unavailable');
  await logAccess(client,user,'mcp_approved_'+op,record.id,'create');
  return {ok:true,approval_id:record.id,expires_at:expiry};
}

export async function consumeApproval(client,user,op,body) {
  const denied=()=>{throw new McpQrError(403,'APPROVAL_REQUIRED',
    'Create a one-use approval for this operation on https://glyphlock.io/AIConnections and supply its approval_id.');};
  if (!id(body.approval_id)) denied();
  const result=await store(client).updateMany({
    id:body.approval_id,owner_user_id:user.id,operation_key:op,state:'ready',
    ...(op==='dceReport'?{venue_id:body.venue_id}:{}),expires_at:{$gt:new Date().toISOString()},
  },{$set:{state:'consumed'}});
  if (result?.updated!==1) denied();
  await logAccess(client,user,'mcp_authorized_'+op,body.approval_id,'update');
}
