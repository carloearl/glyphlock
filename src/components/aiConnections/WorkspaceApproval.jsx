import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { ConnectionCopyButton } from './ConnectionCopy';

const options = {
  glyphBot: ['Ask GlyphBot', 'One model call. Web mode can send the question to public search.'],
  forgeImage: ['Quantum Forge', 'One image generation. This uses provider credits.'],
  brainSessions: ['Agent Brain sessions', 'Share up to 20 of your saved session titles and dates. Site Builder access required.'],
  dceReport: ['DCE report', 'Share one closed REAL batch summary. Only assigned owners and managers can read it.'],
};

export default function WorkspaceApproval({paused}) {
  const [operation, setOperation] = useState('glyphBot');
  const [venue, setVenue] = useState('');
  const [current, setCurrent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setCurrent(null), Math.max(0, current.until - Date.now()));
    return () => clearTimeout(timer);
  }, [current]);
  const scoped = operation === 'dceReport';
  const valid = !scoped || /^[A-Za-z0-9_-]{1,128}$/.test(venue.trim());
  async function submit(cancel) {
    if (busy || (!cancel && (!valid || paused || current))) return;
    setBusy(true);
    setError('');
    try {
      const payload = cancel ? {action:'cancel_approval',approval_id:current.id}
        : {action:'approve_once',operation,...(scoped ? {venue_id:venue.trim()} : {})};
      const {data} = await base44.functions.invoke('glyphlockConnectionManager', payload);
      if (!data?.ok) throw Error();
      if (cancel) { setCurrent(null); return; }
      const until=Date.parse(data.expires_at);
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(data.approval_id || '') || !(until>Date.now())) throw Error();
      setCurrent({id:data.approval_id,until});
    } catch {
      setError(cancel ? 'Cancellation unconfirmed. The ID may already be used or expired.' : 'Could not issue an approval. Refresh account access and try again.');
    } finally { setBusy(false); }
  }
  return <section className="my-6 rounded-2xl border border-slate-700 bg-slate-900/60 p-5">
    <h2 className="text-lg font-semibold">Approve one request</h2>
    <p className="mt-1 text-sm leading-6 text-slate-300">Choose a tool and give the ID only to your connected assistant. Each ID works once on your account for ten minutes. Closing this page does not cancel it.</p>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="text-sm">Operation
        <select className="mt-1 block min-h-11 rounded-lg border border-slate-600 bg-slate-950 px-3" value={operation} disabled={busy || !!current} onChange={e=>setOperation(e.target.value)}>
          {Object.entries(options).map(([key,[name]])=><option value={key} key={key}>{name}</option>)}
        </select>
      </label>
      {scoped && <label className="text-sm">Venue ID
        <input className="mt-1 block min-h-11 rounded-lg border border-slate-600 bg-slate-950 px-3" maxLength={128} value={venue} disabled={busy || !!current} onChange={e=>setVenue(e.target.value)}/>
      </label>}
      {!current && <button type="button" className="min-h-11 rounded-lg bg-cyan-300 px-4 font-semibold text-slate-950 disabled:opacity-40" disabled={busy || !valid || paused} onClick={()=>submit(false)}>Approve once</button>}
    </div>
    <p className="mt-3 text-sm text-slate-300">{options[operation][1]}</p>
    {current && <div className="mt-4 flex flex-wrap items-center gap-3" role="status">
      <span className="text-sm">Use by {new Date(current.until).toLocaleTimeString()}</span>
      <code className="break-all text-cyan-200">{current.id}</code>
      <ConnectionCopyButton value={'approval_id: '+current.id+(scoped?' venue_id: '+venue.trim():'')} label="Copy for assistant"/>
      <button type="button" disabled={busy} className="min-h-11 px-2 text-sm underline" onClick={()=>submit(true)}>Cancel ID</button>
      <button type="button" disabled={busy} className="min-h-11 px-2 text-sm underline" onClick={()=>setCurrent(null)}>Dismiss</button>
    </div>}
    {error && <p role="alert" className="mt-3 text-amber-200">{error}</p>}
  </section>;
}
