import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { digest, ownedOps, project, reject, validIds, validOperation } from '../../shared/blockchainProof.ts';

const maxBytes = 512 * 1024;
async function readLegacy(url: string) {
  const parsed = new URL(url);
  const allowed = ['base44.app','app.base44.com','media.base44.com','glyphlock.io','glyphlock.base44.app'];
  if (parsed.protocol !== 'https:' || !allowed.includes(parsed.hostname) || parsed.username || parsed.password ||
    parsed.port || !/^\/(?:api\/apps\/[a-z0-9]+\/files\/(?:public|mp\/public)\/|files\/public\/)/i.test(parsed.pathname)) return null;
  const resp = await fetch(parsed.href, {redirect:'error',signal:AbortSignal.timeout(6000)});
  if (!resp.ok || !resp.body || Number(resp.headers.get('content-length')) > maxBytes) return null;
  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  let size=0, body='';
  for (;;) {
    const {done,value} = await reader.read();
    if (done) return body + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return null; }
    body += decoder.decode(value,{stream:true});
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reject('POST required',405);
  try {
    const client = createClientFromRequest(req);
    const user = await client.auth.me().catch(() => null);
    if (!user?.email) return reject('Sign in to check an export',401);
    if (Number(req.headers.get('content-length')) > 2*maxBytes) return reject('Bundle too large',413);
    const data = await req.json().catch(() => null);
    const file = typeof data?.bundle === 'string' && data.bundle.length > 0;
    const link = data?.proof_bundle_url;
    if (!file && (typeof link !== 'string' || !link.startsWith('https://') || link.length > 2048)) return reject('Supply an exported file or saved legacy URL');
    if (file && new TextEncoder().encode(data.bundle).length > maxBytes) return reject('Bundle too large',413);
    const lookup = file ? { export_hash: await digest(data.bundle) } : { proof_bundle_url:link };
    const records = await client.entities.BlockchainProofExport.filter({created_by:user.email,...lookup},'-created_date',5);
    const saved = records.find((r:any) => r.created_by === user.email &&
      (file ? r.export_hash === lookup.export_hash : r.proof_bundle_url === link));
    if (!saved || !validIds(saved.operation_ids) || saved.operation_count !== saved.operation_ids.length)
      return reject('No matching export in this account. Check the file and account.',404);
    const text = file ? data.bundle : await readLegacy(saved.proof_bundle_url).catch(()=>null);
    if (!text) return reject('Legacy file unavailable. Choose its original JSON file.');
    const calculated = await digest(text);
    if (calculated !== saved.export_hash) return reject('Export hash mismatch',422);
    let bundle;
    try { bundle=JSON.parse(text); } catch { return reject('Invalid JSON'); }
    const legacy=bundle?.version==='1.0';
    if ((!legacy && bundle?.version!=='2.0') || (legacy && bundle.exported_by!==user.email) ||
        !Array.isArray(bundle.operations) || bundle.operation_count !== saved.operation_count ||
        bundle.operations.length !== saved.operation_count || !bundle.operations.every(validOperation) ||
        bundle.operations.some((op:any,i:number)=>op.id!==saved.operation_ids[i])) return reject('Invalid export contents',422);
    const rows = await ownedOps(client,saved.operation_ids,user.email);
    if (!rows) return reject('A saved operation is unavailable',404);
    const verifications = rows.map((row,i) => {
      const op=bundle.operations[i];
      const hash_match=op.input_hash===row.input_hash && op.output_hash===row.output_hash;
      const verified=hash_match && JSON.stringify(op)===JSON.stringify(project(row,legacy));
      return { operation_id:op.id, operation_type:op.operation_type, hash_match, verified };
    });
    const all=verifications.length>0 && verifications.every(v=>v.verified);
    return Response.json({ bundle_valid:all, hash_match:calculated===saved.export_hash, calculated_hash:calculated,
      operation_count:rows.length, all_operations_verified:all, verifications, scope:'saved_lab_records' },
      {headers:{'Cache-Control':'no-store'}});
  } catch { return reject('Verification unavailable. No match confirmed.',503); }
});
