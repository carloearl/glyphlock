import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// An authenticated, user-reported lab record. No input text, filenames or uploaded data.
Deno.serve(async req=>{
  const refuse=(message:string,status=400)=>Response.json({error:message},{status});
  if (req.method!=='POST') return refuse('POST required',405);
  const client=createClientFromRequest(req);
  const user=await client.auth.me().catch(()=>null);
  if (!user?.email) return refuse('Sign in to save lab activity',401);
  const body=await req.json().catch(()=>null);
  const {input_hash,output_hash,operation_type}=body||{};
  const hex=(s:any,n:number)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
  const integer=(n:any,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  if (!hex(input_hash,64)||!hex(output_hash,64)) return refuse('Invalid hashes');
  const m=body.metadata||{};
  let algorithm, metadata;
  switch (operation_type) {
    case 'hash_generation':
      if (input_hash!==output_hash || !hex(m.sha512,128)||!hex(m.sha1,40)) return refuse('Incomplete hash set');
      algorithm='SHA-256/SHA-512/SHA-1';
      metadata={sha256:input_hash,sha512:m.sha512,sha1:m.sha1};break;
    case 'merkle_tree':
      if (!integer(m.transactionCount,2048)||!m.transactionCount||
        m.treeDepth!==1+Math.ceil(Math.log2(m.transactionCount))) return refuse('Invalid tree size');
      algorithm='SHA-256 Merkle';
      metadata={transactionCount:m.transactionCount,treeDepth:m.treeDepth};break;
    case 'block_mining':
      if (!integer(m.nonce,999999)||!integer(m.difficulty,5)||!m.difficulty||
        !integer(m.blockIndex,Number.MAX_SAFE_INTEGER)||!output_hash.startsWith('0'.repeat(m.difficulty)))
        return refuse('Invalid simulation data');
      algorithm='SHA-256 PoW';
      metadata={nonce:m.nonce,difficulty:m.difficulty,blockIndex:m.blockIndex};break;
    case 'hash_verification':
      algorithm='SHA-256 Verify';
      metadata={isValid:input_hash===output_hash,providedHash:output_hash};break;
    default:return refuse('Unknown operation');
  }
  try {
    const row=await client.entities.BlockchainActivity.create({user_email:user.email,
      input_hash,output_hash,operation_type,algorithm,metadata});
    if (row?.id) return Response.json({saved:true,id:row.id});
  } catch { /* Do not disclose account or storage errors. */ }
  return refuse('Could not save lab record',503);
});
