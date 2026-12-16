import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { digest, ownedOps, project, reject, validIds, validOperation } from '../../shared/blockchainProof.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reject('POST required',405);
  try {
    const client = createClientFromRequest(req);
    const user = await client.auth.me().catch(() => null);
    if (!user?.email) return reject('Sign in to export',401);
    const { operation_ids: ids } = await req.json().catch(() => ({})) || {};
    if (!validIds(ids)) return reject('Choose 1–50 distinct operations');
    const rows = await ownedOps(client, ids, user.email);
    if (!rows) return reject('One or more operations are unavailable',404);
    const operations = rows.map(row => project(row));
    if (!operations.every(validOperation)) return reject('One or more entries have incomplete hashes');
    const timestamp = new Date().toISOString();
    const bundle = JSON.stringify({ version:'2.0', export_date:timestamp, operation_count:ids.length, operations });
    const hash = await digest(bundle);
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
