import { ChevronDown, ExternalLink, History, Loader2, Pause, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CONNECTION_CLIENTS } from '@/lib/glyphlock/aiConnectionCenter';

function formatDate(value) {
  return new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function ToolCheckBadge({ state }) {
  const labels = { verified: 'Tool check confirmed', pending: 'Check pending', expired: 'Expired', cancelled: 'Cancelled' };
  return (
    <span className={`inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${state === 'verified' ? 'border-cyan-400/25 bg-cyan-400/10 text-cyan-200' : state === 'pending' ? 'border-amber-400/20 bg-amber-400/5 text-amber-200' : 'border-slate-700 text-slate-400'}`}>{labels[state] || 'Unverified'}</span>
  );
}

export default function ConnectionManagement({
  isAuthenticated, manager, loading, error, changingAccess, cancellingId,
  onSignIn, onRefresh, onSetPaused, onCancel, onStart,
}) {
  const paused = manager?.mediaAccess.paused;
  const attempts = manager?.attempts ?? [];
  return (
    <section id="ai-access" aria-labelledby="ai-access-title" className="scroll-mt-24">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="ai-access-title" className="text-xl font-semibold text-white">Manage AI access</h2>
          <p className="mt-1 text-sm leading-6 text-slate-400">Control GlyphLock’s tools and review your recent checks.</p>
        </div>
        {isAuthenticated && <Button type="button" variant="ghost" disabled={loading || changingAccess || Boolean(cancellingId)} onClick={onRefresh} className="min-h-11 w-fit gap-2 px-0 text-cyan-300 hover:bg-transparent hover:text-cyan-100"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh access</Button>}
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm leading-6 text-amber-200">{error}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="rounded-2xl border border-blue-400/20 bg-slate-900/70 p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <ShieldCheck className="h-6 w-6 text-cyan-300" aria-hidden="true" />
            <span role="status" className={`rounded-full border px-2.5 py-1 text-xs ${!manager ? 'border-slate-700 text-slate-400' : paused ? 'border-amber-400/25 bg-amber-400/5 text-amber-200' : 'border-cyan-400/25 bg-cyan-400/5 text-cyan-200'}`}>
              {!isAuthenticated ? 'Sign-in required' : !manager ? loading ? 'Checking access' : 'Status unavailable' : paused ? 'Media tools paused' : 'Media tools enabled'}
            </span>
          </div>
          <h3 className="font-semibold text-white">Your account’s media tools</h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">Pausing blocks new GlyphLock media tool requests for your account. Operations already running may finish. Existing OAuth grants remain in each assistant.</p>
          {!isAuthenticated ? (
            <Button type="button" onClick={onSignIn} className="mt-5 min-h-11 w-full bg-cyan-300 font-semibold text-slate-950 hover:bg-cyan-200">Sign in to manage access</Button>
          ) : (
            <Button type="button" onClick={() => onSetPaused(!paused)} disabled={!manager || changingAccess || loading || Boolean(cancellingId)}
              className={`mt-5 min-h-11 w-full gap-2 ${paused ? 'bg-cyan-300 text-slate-950 hover:bg-cyan-200' : 'border border-slate-600 bg-slate-800 text-white hover:bg-slate-700'}`}>
              {changingAccess ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
              {changingAccess ? 'Confirming access…' : paused ? 'Resume AI media tools' : 'Pause AI media tools'}
            </Button>
          )}
          <p className="mt-3 text-xs leading-5 text-slate-400">This applies across your assistants. Each client’s authorization is managed separately below.</p>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/50">
          <div className="flex items-center gap-2 border-b border-slate-700 px-5 py-4 text-sm font-semibold text-white"><History className="h-4 w-4 text-cyan-300" aria-hidden="true" />Recent tool checks</div>
          {attempts.length ? (
            <ul className="divide-y divide-slate-800">
              {attempts.slice(0, 6).map(attempt => (
                <li key={attempt.id} className="px-5 py-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h4 className="break-words text-sm font-semibold text-white">{attempt.clientLabel}</h4>
                      <p className="mt-1 text-xs leading-5 text-slate-400">{attempt.state === 'verified' ? `Confirmed ${formatDate(attempt.verifiedAt)}` : `Started ${formatDate(attempt.createdAt)}`}</p>
                    </div>
                    <ToolCheckBadge state={attempt.state} />
                  </div>
                  {attempt.state === 'pending' && <Button type="button" variant="ghost" disabled={Boolean(cancellingId) || changingAccess || loading} onClick={() => onCancel(attempt.id)} className="mt-2 min-h-11 gap-2 px-0 text-xs text-slate-400 hover:bg-transparent hover:text-white">{cancellingId === attempt.id && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}{cancellingId === attempt.id ? 'Cancelling…' : 'Cancel this check'}</Button>}
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-6">
              <p className="text-sm font-medium text-slate-200">{loading ? 'Loading your checks…' : 'No tool checks recorded here yet'}</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">Choose an assistant above and run a check after authorization.</p>
              {isAuthenticated && manager && <Button type="button" variant="ghost" onClick={onStart} className="mt-2 min-h-11 px-0 text-cyan-300 hover:bg-transparent hover:text-cyan-100">Choose an assistant</Button>}
            </div>
          )}
          <p className="border-t border-slate-800 px-5 py-4 text-xs leading-6 text-slate-400">Client labels are selected during setup. A confirmed check records an authenticated tool call; provider identity, MCP transport, and active OAuth grants are not verified here.</p>
        </div>
      </div>

      <details className="group mt-5 rounded-xl border border-slate-700 bg-slate-900/30">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-medium text-slate-200 focus-visible:rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
          Disconnect in your assistant<ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="grid gap-6 border-t border-slate-800 px-5 py-5 md:grid-cols-3">
          {CONNECTION_CLIENTS.map(client => (
            <div key={client.id}>
              <h3 className="text-sm font-semibold text-white">{client.label}</h3>
              <p className="mt-2 text-xs leading-6 text-slate-400">{client.disconnectInstructions}</p>
              <a href={client.managementUrl || client.disconnectDocumentationUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-xs font-medium text-cyan-300 hover:text-cyan-100">{client.managementUrl ? `Open ${client.label}` : 'Open Cursor guide'}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>
              {client.managementUrl && <a href={client.disconnectDocumentationUrl} target="_blank" rel="noopener noreferrer" className="block w-fit py-2 text-[11px] text-slate-400 underline underline-offset-4 hover:text-slate-300">Official disconnect instructions</a>}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
