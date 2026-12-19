import { McpQrError } from './mcpQrPolicy.js';

function unavailable() {
  throw new McpQrError(409,'REPORT_INCOMPLETE','A complete closed REAL batch could not be verified. Review the original DCE batch.');
}
const validId = id => typeof id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
function cents(value) {
  const n=Math.round((value+Number.EPSILON)*100);
  if (typeof value!=='number' || !Number.isSafeInteger(n) || n<0 || value<0) unavailable();
  return n;
}
function real(row,venue) {
  return row.venue_id===venue && row.mode==='REAL' && row.is_demo===false &&
    !row.training_session_id && !row.validation_run;
}

export async function dceReport({base44,user},{venue_id,batch_id}) {
  // Assignment rows are managed by administrators. Never infer an assignment
  // from the global platform role, an editable profile or the caller's inputs.
  const db=base44.asServiceRole.entities;
  const grants=await db.UserRoleAssignment.filter({user_email:user.email,venue_id,is_active:true},'-created_date',50);
  const active=grants.filter(g=>g.user_email===user.email && g.venue_id===venue_id &&
    g.is_active===true && !g.deactivated_at && ['VENUE_OWNER','VENUE_MANAGER'].includes(g.role_key) &&
    (!g.expires_at || Date.parse(g.expires_at)>Date.now()) &&
    (!g.assigned_at || Date.parse(g.assigned_at)<=Date.now()));
  // Explicit email-only assignments come from manageRoleAssignment. Migrated
  // IDs can refer to a NUPSUser. Never use its creator as the account binding.
  let allowed=active.some(g=>g.user_id==null || g.user_id===user.id);
  if (!allowed && active.length) {
    const ids=active.map(g=>g.user_id).filter(validId);
    const members=ids.length ? await db.NUPSUser.filter({venue_id,platform_email:user.email,id:{$in:ids}},
      '-created_date',50,0,['id','venue_id','platform_email','status','is_demo','access_mode']) : [];
    allowed=members.some(m=>ids.includes(m.id) && m.platform_email===user.email && m.venue_id===venue_id &&
      m.status==='active' && m.is_demo===false && m.access_mode==='REAL');
  }
  if (!allowed) throw new McpQrError(403,'VENUE_DENIED','An active owner or manager assignment for this venue is required.');
  const [config]=await db.VenueRateConfig.filter({venue_id,active:true},'-created_date',1);
  if (!config?.active || config.venue_id!==venue_id || config.mode!=='REAL') unavailable();
  const where={venue_id,mode:'REAL',is_demo:false,status:'closed'};
  const batchFields=['id','batch_id','mode','venue_id','is_demo','training_session_id','status','end_time','transaction_count'];
  const batches=await db.POSBatch.filter({...where,...(batch_id?{id:batch_id}:{})},'-end_time',1,0,batchFields);
  const b=batches[0];
  if (!b || !validId(b.id) || !real(b,venue_id) || b.status!=='closed' ||
      (batch_id && b.id!==batch_id) || !Number.isFinite(Date.parse(b.end_time))) unavailable();
  const ids=[b.id];
  if (b.batch_id && b.batch_id!==b.id) {
    if (!validId(b.batch_id)) unavailable();
    const matches=await db.POSBatch.filter({venue_id,batch_id:b.batch_id},'-created_date',2,0,['id']);
    if (matches.length!==1 || matches[0].id!==b.id) unavailable();
    ids.push(b.batch_id);
  }
  const fields=['id','transaction_id','venue_id','batch_id','mode','is_demo','validation_run',
    'training_session_id','status','cash_sales','card_sales','payment_method','station','tip','total','funds_settled'];
  let cash=0, card=0, count=0;
  const records=new Set(), sales=new Set();
  for (let offset=0;;offset+=100) {
    if (offset>=5000) unavailable();
    const rows=await db.POSTransaction.filter({venue_id,mode:'REAL',batch_id:{$in:ids},status:'completed'},'id',100,offset,fields);
    if (!Array.isArray(rows) || rows.length>100) unavailable();
    for (const t of rows) {
      if (!validId(t.id) || records.has(t.id) || !ids.includes(t.batch_id) ||
          t.venue_id!==venue_id || t.mode!=='REAL' || t.status!=='completed') unavailable();
      records.add(t.id);
      if (t.funds_settled===false || t.validation_run || t.training_session_id || t.is_demo) continue;
      if (!real(t,venue_id)) unavailable();
      if (t.station==='vip' || t.payment_method==='Comp' || t.payment_method==='GlyphBucks') continue;
      if (t.transaction_id && sales.has(t.transaction_id)) unavailable();
      if (t.transaction_id) sales.add(t.transaction_id);
      let cashPart=cents(t.cash_sales),cardPart=cents(t.card_sales);
      const tip=cents(t.tip??0);
      // POSCashRegister includes tips in the tender. Do not subtract again
      // for previously normalized rows. Refuse an ambiguous split allocation.
      if (tip) {
        const gross=cents(t.total);
        if (cashPart+cardPart===gross) {
          if (cashPart>=tip && !cardPart && t.payment_method==='Cash') cashPart-=tip;
          else if (cardPart>=tip && !cashPart && ['Credit Card','Debit Card','Digital Wallet'].includes(t.payment_method)) cardPart-=tip;
          else unavailable();
        } else if (cashPart+cardPart!==gross-tip) unavailable();
      }
      cash+=cashPart;
      card+=cardPart;
      count++;
    }
    if (rows.length<100) break;
  }
  if (!Number.isSafeInteger(cash+card) || (!records.size && b.transaction_count!==0)) unavailable();
  return {venue_id,batch_id:b.id,mode:'REAL',closed_at:new Date(b.end_time).toISOString(),
    currency:'USD',scope:'Completed non-VIP cash and card sales only. Excludes tips, comps, stored value and validation runs.',
    included_transactions:count,cash_sales:cash/100,card_sales:card/100,total_sales:(cash+card)/100};
}
