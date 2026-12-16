// Activity records are user-owned lab entries, not public-chain attestations.
export const idOK = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(v);
export const validIds = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 &&
  v.length <= 50 && v.every(idOK) && new Set(v).size === v.length;

export async function digest(value: string) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2,'0')).join('');
}

export async function ownedOps(client: any, ids: string[], email: string) {
  if (!validIds(ids) || !email) return null;
  const rows = [];
  for (let i = 0; i < ids.length; i += 6) {
    const batch = await Promise.all(ids.slice(i,i+6).map(id =>
      client.entities.BlockchainActivity.get(id).catch(() => null)));
    for (const row of batch) {
      if (!row || row.id !== ids[rows.length] || row.created_by !== email || row.user_email !== email) return null;
      rows.push(row);
    }
  }
  return rows;
}

// Only include the hashes and the fields required to interpret them.
// Older exports also stored a prefix of the plaintext and arbitrary metadata.
export function project(row: any, legacy = false) {
  return {
    id: row.id, operation_type: row.operation_type,
    ...(legacy ? {input_data_truncated: row.input_data?.substring(0,100) || 'N/A'} : {}),
    input_hash: row.input_hash, output_hash: row.output_hash, algorithm: row.algorithm,
    timestamp: row.created_date, ...(legacy ? {metadata: row.metadata} : {})
  };
}
export function validOperation(op: any) {
  const hex = (x: unknown) => typeof x === 'string' && /^[0-9a-f]{64}$/i.test(x);
  return op && idOK(op.id) && hex(op.input_hash) && hex(op.output_hash) &&
    typeof op.algorithm === 'string' && op.algorithm.length > 0 && op.algorithm.length <= 100 &&
    typeof op.timestamp === 'string' && Number.isFinite(Date.parse(op.timestamp)) &&
    ['hash_generation','merkle_tree','block_mining','hash_verification'].includes(op.operation_type);
}
export const reject = (error: string, status = 400) => Response.json({
  error, bundle_valid: false, hash_match: false, all_operations_verified: false, verifications: []
}, {status});
