import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
// Activity records are user-owned lab entries, not public-chain attestations.
const idOK = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(v);
const validIds = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 &&
  v.length <= 50 && v.every(idOK) && new Set(v).size === v.length;

async function digest(value: string) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2,'0')).join('');
}

// The SDK may redact creator email. Require trusted creator metadata even for admins.
function owns(row:any,user:{id:string,email:string}) {
  if (!row || !user.id || !user.email) return false;
  if (row.created_by_id != null && row.created_by_id !== user.id) return false;
  if (row.created_by != null && row.created_by !== user.email) return false;
  return row.created_by_id === user.id || row.created_by === user.email;
}

async function ownedOps(client: any, ids: string[], user:{id:string,email:string}) {
  if (!validIds(ids) || !user.email) return null;
  const rows = [];
  for (let i = 0; i < ids.length; i += 6) {
    const batch = await Promise.all(ids.slice(i,i+6).map(id =>
      client.entities.BlockchainActivity.get(id).catch(() => null)));
    for (const row of batch) {
      if (!row || row.id !== ids[rows.length] || !owns(row,user) || row.user_email !== user.email) return null;
      rows.push(row);
    }
  }
  return rows;
}

// Only include the hashes and the fields required to interpret them.
// Older exports also stored a prefix of the plaintext and arbitrary metadata.
function project(row: any, legacy = false) {
  return {
    id: row.id, operation_type: row.operation_type,
    ...(legacy ? {input_data_truncated: row.input_data?.substring(0,100) || 'N/A'} : {}),
    input_hash: row.input_hash, output_hash: row.output_hash, algorithm: row.algorithm,
    timestamp: row.created_date, ...(legacy ? {metadata: row.metadata} : {})
  };
}
function validOperation(op: any) {
  const hex = (x: unknown) => typeof x === 'string' && /^[0-9a-f]{64}$/i.test(x);
  return op && idOK(op.id) && hex(op.input_hash) && hex(op.output_hash) &&
    typeof op.algorithm === 'string' && op.algorithm.length > 0 && op.algorithm.length <= 100 &&
    typeof op.timestamp === 'string' && Number.isFinite(Date.parse(op.timestamp)) &&
    ['hash_generation','merkle_tree','block_mining','hash_verification'].includes(op.operation_type);
}
const reject = (error: string, status = 400) => Response.json({
  error, bundle_valid: false, hash_match: false, all_operations_verified: false, verifications: []
}, {status});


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
    if (!user?.id || !user.email) return reject('Sign in to check an export',401);
    if (Number(req.headers.get('content-length')) > 2*maxBytes) return reject('Bundle too large',413);
    const data = await req.json().catch(() => null);
    const file = typeof data?.bundle === 'string' && data.bundle.length > 0;
    const link = data?.proof_bundle_url;
    if (!file && (typeof link !== 'string' || !link.startsWith('https://') || link.length > 2048)) return reject('Supply an exported file or saved legacy URL');
    if (file && new TextEncoder().encode(data.bundle).length > maxBytes) return reject('Bundle too large',413);
    const lookup = file ? { export_hash: await digest(data.bundle) } : { proof_bundle_url:link };
    // Administrators can read many accounts. Several users can have references
    // to the same file. A page of other owners' rows is not a negative result.
    // Check both trusted creator fields after reading because email can be hidden.
    const pageSize = 25;
    let previousFirst: string | undefined;
    let saved: any;
    for (let skip = 0; ; skip += pageSize) {
      const records = await client.entities.BlockchainProofExport.filter(lookup,'-created_date',pageSize,skip);
      if (skip && records.length && records[0].id && records[0].id === previousFirst) {
        return reject('Cannot page through saved references. Try again.',503);
      }
      saved = records.find((r:any) => owns(r,user) &&
        (file ? r.export_hash === lookup.export_hash : r.proof_bundle_url === link));
      if (saved || records.length < pageSize) break;
      previousFirst = records[0].id;
    }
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
    const rows = await ownedOps(client,saved.operation_ids,user);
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
