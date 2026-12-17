import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Download, FileCheck } from 'lucide-react';

const box='min-w-0 rounded-xl border border-blue-300/20 bg-slate-900 p-5';
const button='inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-cyan-200 px-4 py-2 font-bold text-slate-950 disabled:opacity-50';
export default function ProofDesk({user}) {
  const [working,setWorking]=useState('');
  const [output,setOutput]=useState(null);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [link,setLink]=useState('');
  const [file,setFile]=useState(null);
  const [selection,setSelection]=useState(0);
  const clear=()=>{setError('');setResult(null);};
  const run=async(mode)=>{
    if (working) return;
    clear();setWorking(mode);
    try {
      if (mode==='export') {
        setOutput(null);
        const {data}=await base44.functions.invoke('exportBlockchainProof',{recent:true});
        if (!data?.bundle || !data.export_hash) throw Error();
        setOutput(data);
      } else {
        if (mode!=='check' && file && (file.size>524288 || !file.size)) {setError('Choose a nonempty JSON file up to 512 KB.');return;}
        const payload=mode==='check' ? {bundle:output.bundle} : file ?
          {bundle:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())} :
          {proof_bundle_url:link.trim()};
        const {data}=await base44.functions.invoke('verifyBlockchainProof',payload);
        if (data?.scope!=='saved_lab_records'||!Array.isArray(data.verifications)) throw Error();
        setResult(data);
      }
    } catch (err) {
      const code=err?.response?.status ?? err?.status;
      if (code===401) {setError('Sign in again to use your saved proofs.');return;}
      if (mode==='export' && code===404) {setError('No accessible operations. Save a new hash while signed in, then retry.');return;}
      if (mode==='export' && code===400) {setError('A saved operation is incomplete. No proof was created.');return;}
      setError(mode==='export'?'Export failed. Check your account and saved operations.':'No match confirmed. Check the original file, the signed-in account and the connection.');
    } finally { setWorking(''); }
  };
  const download=()=>{
    const url=URL.createObjectURL(new Blob([output.bundle],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='GlyphLock-'+output.export_hash.slice(0,12)+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  };
  if (!user) return <div className={box}>
    <h3 className="text-xl font-bold">Your saved proofs</h3>
    <p className="my-3 text-slate-300">Sign in to save, export and compare your own lab records. Bitcoin lookups and the local tools are available now.</p>
    <button className={button} onClick={()=>base44.auth.redirectToLogin(window.location.origin+'/Blockchain#export')}>Sign in for exports</button>
  </div>;
  const matched=result?.bundle_valid===true && result.hash_match===true && result.all_operations_verified===true &&
    result.operation_count>0 && result.operation_count===result.verifications.length && result.verifications.every(v=>v.verified && v.hash_match);
  return <section>
    <div className="grid gap-4 md:grid-cols-2">
      <div className={box}>
        <h3 className="text-xl font-semibold">Export proof bundle</h3>
        <p className="my-3 text-sm leading-6 text-slate-300">Download your last 50 lab operations as JSON. Includes IDs, timestamps, algorithms and hashes. The original input stays out of the file.</p>
        <button className={button} disabled={!!working} onClick={()=>run('export')}><Download size={16}/> {working==='export'?'Exporting…':'Create proof bundle'}</button>
        {output && <div className="mt-4 text-sm">
          <p>{output.operation_count} {output.operation_count === 1 ? 'operation' : 'operations'} · SHA-256</p>
          <p className="my-2 break-all font-mono text-xs text-cyan-100">{output.export_hash}</p>
          <div className="flex flex-wrap gap-4 text-cyan-200 underline"><button onClick={download}>Download JSON</button>
            <button disabled={!!working} onClick={()=>run('check')}>Check this export</button></div>
        </div>}
      </div>
      <div className={box}>
        <h3 className="text-xl font-semibold">Verify proof bundle</h3>
        <label className="my-3 block text-sm">Original JSON file
          <input key={selection} type="file" accept=".json,application/json" disabled={!!working} className="mt-2 block w-full text-xs file:mr-2 file:rounded-lg file:bg-blue-200 file:p-2 file:text-slate-950" onChange={e=>{setFile(e.target.files?.[0]||null);setLink('');clear();}}/>
        </label>
        {file?<button className="mb-3 block text-sm text-cyan-200" onClick={()=>{setFile(null);setSelection(x=>x+1);clear();}} disabled={!!working}>Use an older export link</button>:
          <label className="mb-4 block text-sm">Or a saved legacy URL
            <input type="url" disabled={!!working} className="mt-1 block w-full rounded-lg border border-white/20 bg-black/25 p-3" placeholder="https://…" value={link} onChange={e=>{setLink(e.target.value);clear();}}/>
          </label>}
        <button className={button} disabled={!!working || (!file&&!link.trim())} onClick={()=>run('verify')}><FileCheck size={16}/> {working && working!=='export'?'Comparing…':'Verify bundle'}</button>
      </div>
    </div>
    <div role="status" className="mt-4">
      {error && <p className="text-amber-200">{error}</p>}
      {result && <div className={box}>
        <h3 className={matched?'font-semibold text-emerald-200':'font-semibold text-rose-200'}>{matched?'File and records match':'Records do not match'}</h3>
        <p className="mt-2 text-sm">{result.verifications.filter(v=>v.verified).length} of {result.operation_count} saved {result.operation_count === 1 ? 'record' : 'records'} matched.</p>
        <p className="mt-2 break-all font-mono text-xs">{result.calculated_hash}</p>
        <details className="mt-3 text-xs"><summary className="cursor-pointer text-cyan-200">Operation details</summary>
          {result.verifications.map(v=><p key={v.operation_id} className="mt-2 break-all">{v.operation_type} · {v.operation_id} · {v.verified?'Match':'Mismatch'}</p>)}
        </details>
      </div>}
    </div>
    <p className="mt-3 text-sm text-slate-300">This compares the exact export bytes and recorded fields with your saved lab history. It does not prove authorship, validate the original input or establish a Bitcoin timestamp.</p>
  </section>;
}
