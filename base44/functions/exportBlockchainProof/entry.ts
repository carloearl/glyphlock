import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// This app runs legacy isolated functions. Construct the private export here.
// Verification independently compares the saved fields and exact digest.
const reject=(error:string,status=400)=>Response.json({error},{status});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reject('POST required',405);
  try {
    const client = createClientFromRequest(req);
    const user = await client.auth.me().catch(() => null);
    if (!user?.email) return reject('Sign in to export',401);
    const { operation_ids: ids } = await req.json().catch(() => ({})) || {};
    if (!Array.isArray(ids) || !ids.length || ids.length>50 || new Set(ids).size!==ids.length ||
      !ids.every(id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,96}$/.test(id))) return reject('Choose 1–50 distinct operations');
    const operations=[];
    for (let i=0;i<ids.length;i+=6) {
      const group=await Promise.all(ids.slice(i,i+6).map(id=>client.entities.BlockchainActivity.get(id).catch(()=>null)));
      for (const row of group) {
        if (!row || row.id!==ids[operations.length] || row.created_by!==user.email ||
          row.user_email!==user.email) return reject('An operation is unavailable',404);
        const {id,operation_type,input_hash,output_hash,algorithm,created_date}=row;
        if (![input_hash,output_hash].every(x=>typeof x==='string' && /^[a-f0-9]{64}$/i.test(x)) ||
          !['hash_generation','merkle_tree','block_mining','hash_verification'].includes(operation_type) ||
          typeof algorithm!=='string'||!algorithm||algorithm.length>100||!Number.isFinite(Date.parse(created_date)))
          return reject('Incomplete operation data');
        operations.push({id,operation_type,input_hash,output_hash,algorithm,timestamp:created_date});
      }
    }
    const timestamp = new Date().toISOString();
    const bundle = JSON.stringify({ version:'2.0', export_date:timestamp, operation_count:ids.length, operations });
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bundle));
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    // Keep the download local. The saved reference contains no public file or input data.
    const record = await client.entities.BlockchainProofExport.create({
      proof_bundle_url:'urn:sha256:' + hash, operation_ids:ids,
      export_hash:hash, operation_count:ids.length, timestamp
    });
    if (!record?.id) return reject('Could not save export reference',503);
    return Response.json({export_id:record.id, bundle, export_hash:hash, operation_count:ids.length},
      {headers:{'Cache-Control':'no-store'}});
  } catch {
    return reject('Export could not be completed',503);
  }
});
