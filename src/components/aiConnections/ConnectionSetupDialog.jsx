import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Info, Loader2, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createCursorMcpConfig } from '@/lib/glyphlock/aiConnections';
import {
  connectionManagerError, createClientInstallUrl, createVerificationPrompt,
  normalizeConnectionManager, normalizeVerificationStart,
} from '@/lib/glyphlock/aiConnectionCenter';
import { ConnectionCode, ConnectionCopyButton } from './ConnectionCopy';

const STEPS = ['Add GlyphLock', 'Authorize', 'Check tools'];

export default function ConnectionSetupDialog({
  client, open, onOpenChange, service, serviceChecking, isAuthenticated, onSignIn,
  manager, managerError, onRetryManager, onRetryService, onSnapshot, onManageAccess,
}) {
  const [step, setStep] = useState(0);
  const [attempt, setAttempt] = useState(null);
  const [challengeCode, setChallengeCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());
  const generation = useRef(0);
  const pollInFlight = useRef(false);
  const mutationInFlight = useRef(false);
  const activeAttemptId = useRef(null);
  const currentClient = client?.id;
  const promptExpired = Boolean(attempt && Date.parse(attempt.expiresAt) <= now);

  useEffect(() => {
    generation.current += 1;
    pollInFlight.current = false;
    mutationInFlight.current = false;
    activeAttemptId.current = null;
    setStep(0);
    setAttempt(null);
    setChallengeCode(null);
    setError(null);
    setBusy(false);
    setChecking(false);
    setNow(Date.now());
    return () => { generation.current += 1; };
  }, [open, currentClient, isAuthenticated]);

  useEffect(() => {
    if (promptExpired) setChallengeCode(null);
  }, [promptExpired]);

  const checkAttempt = useCallback(async () => {
    if (!isAuthenticated || !attempt?.id || attempt.id !== activeAttemptId.current
      || pollInFlight.current || mutationInFlight.current) return;
    const requestGeneration = generation.current;
    pollInFlight.current = true;
    setChecking(true);
    setError(null);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'status', challenge_id: attempt.id });
      const result = normalizeConnectionManager(response);
      if (!result.attempt || result.attempt.id !== attempt.id) throw new Error('Missing requested check.');
      if (requestGeneration !== generation.current) return;
      setAttempt(result.attempt);
      onSnapshot(result);
      if (result.attempt.state !== 'pending') {
        activeAttemptId.current = null;
        setChallengeCode(null);
      }
    } catch (requestError) {
      if (requestGeneration === generation.current) setError(connectionManagerError(requestError));
    } finally {
      if (requestGeneration === generation.current) {
        pollInFlight.current = false;
        setChecking(false);
      }
    }
  }, [attempt?.id, isAuthenticated, onSnapshot]);

  useEffect(() => {
    if (!open || !isAuthenticated || step !== 2 || attempt?.state !== 'pending'
      || busy || error || !challengeCode || promptExpired) return undefined;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void checkAttempt();
    }, 4000);
    const onVisible = () => { if (document.visibilityState === 'visible') void checkAttempt(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [open, isAuthenticated, step, attempt?.state, busy, error, challengeCode, promptExpired, checkAttempt]);

  useEffect(() => {
    if (!open || attempt?.state !== 'pending') return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [open, attempt?.state]);

  const canStart = Boolean(isAuthenticated && service?.configured && manager);

  async function startCheck() {
    if (!client || !canStart || mutationInFlight.current) return;
    mutationInFlight.current = true;
    const previousAttemptId = activeAttemptId.current;
    activeAttemptId.current = null;
    const requestGeneration = ++generation.current;
    pollInFlight.current = false;
    setBusy(true);
    setChecking(false);
    setError(null);
    setChallengeCode(null);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'start', client_label: client.label });
      const result = normalizeVerificationStart(response);
      if (requestGeneration !== generation.current) return;
      activeAttemptId.current = result.attempt.id;
      setAttempt(result.attempt);
      setChallengeCode(result.challengeCode);
      setNow(Date.now());
      onSnapshot(result);
    } catch (requestError) {
      if (requestGeneration === generation.current) {
        activeAttemptId.current = previousAttemptId;
        setError(connectionManagerError(requestError));
      }
    } finally {
      if (requestGeneration === generation.current) {
        mutationInFlight.current = false;
        setBusy(false);
      }
    }
  }

  async function cancelCheck() {
    if (!attempt || mutationInFlight.current) return;
    mutationInFlight.current = true;
    const requestGeneration = ++generation.current;
    pollInFlight.current = false;
    setBusy(true);
    setChecking(false);
    setError(null);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'cancel', challenge_id: attempt.id });
      const result = normalizeConnectionManager(response);
      if (!result.attempt || result.attempt.id !== attempt.id) throw new Error('Missing cancelled check.');
      if (requestGeneration !== generation.current) return;
      activeAttemptId.current = result.attempt.state === 'pending' ? result.attempt.id : null;
      setAttempt(result.attempt);
      setChallengeCode(null);
      onSnapshot(result);
    } catch (requestError) {
      if (requestGeneration === generation.current) setError(connectionManagerError(requestError));
    } finally {
      if (requestGeneration === generation.current) {
        mutationInFlight.current = false;
        setBusy(false);
      }
    }
  }

  if (!client) return null;
  const endpoint = service?.configured ? service.endpoint : null;
  const installUrl = createClientInstallUrl(client.id, endpoint);
  const cursorConfig = createCursorMcpConfig(endpoint);
  const prompt = promptExpired ? null : createVerificationPrompt(attempt, challengeCode);
  const seconds = attempt ? Math.max(0, Math.ceil((Date.parse(attempt.expiresAt) - now) / 1000)) : 0;
  const remaining = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const verified = attempt?.state === 'verified';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh_-_2rem)] w-[calc(100vw_-_2rem)] max-w-2xl gap-0 overflow-y-auto rounded-2xl border-blue-400/25 bg-slate-950 p-0 text-slate-100">
        <DialogHeader className="border-b border-slate-800 px-5 pb-5 pt-6 text-left sm:px-7">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">GlyphLock AI Connections</p>
          <DialogTitle className="pr-6 text-2xl font-semibold tracking-tight">Connect {client.label}</DialogTitle>
          <DialogDescription className="pt-1 text-sm leading-6 text-slate-400">Add the server, authorize your account, then confirm an authenticated tool call.</DialogDescription>
        </DialogHeader>

        <div className="px-5 py-5 sm:px-7">
          <ol aria-label="Connection setup steps" className="mb-6 grid grid-cols-3 gap-2">
            {STEPS.map((label, index) => (
              <li key={label} aria-current={step === index ? 'step' : undefined}
                className={`flex flex-col gap-2 rounded-lg border px-2 py-3 text-xs sm:flex-row sm:items-center sm:gap-2.5 sm:px-3 ${step === index ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200' : 'border-slate-800 text-slate-400'}`}>
                <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${step === index ? 'bg-cyan-300 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>{index + 1}</span>
                <span>{label}</span>
              </li>
            ))}
          </ol>

          {!isAuthenticated ? (
            <div className="rounded-xl border-slate-700 bg-slate-900 p-5">
              <LockKeyhole className="mb-3 h-5 w-5 text-cyan-300" aria-hidden="true" />
              <h3 className="font-semibold text-white">Sign in to GlyphLock</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Use the account whose artwork you want your assistant to access. This setup will stay selected when you return.</p>
              <Button type="button" onClick={onSignIn} className="mt-4 min-h-11 w-full bg-cyan-300 font-semibold text-slate-950 hover:bg-cyan-200 sm:w-auto">Sign in to continue</Button>
            </div>
          ) : (
            <div className="space-y-5">
              {!service?.configured && (
                <div role="status" className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
                  <p className="text-sm font-medium text-amber-200">{serviceChecking ? 'Checking the connection service…' : 'OAuth service setup is pending'}</p>
                  <p className="mt-1 text-xs leading-6 text-slate-400">The server must pass its OAuth readiness check before you can start an installation or a tool check.</p>
                  <Button type="button" variant="ghost" disabled={serviceChecking} onClick={onRetryService} className="mt-2 min-h-11 gap-2 px-0 text-cyan-300 hover:bg-transparent hover:text-cyan-100"><RefreshCw className={`h-4 w-4 ${serviceChecking ? 'animate-spin' : ''}`} aria-hidden="true" />Check service</Button>
                </div>
              )}

              {step === 0 && (
                <>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Add GlyphLock to {client.label}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{client.setupInstructions}</p>
                  </div>
                  <div>
                    <label htmlFor="setup-server-url" className="mb-2 block text-xs font-medium text-slate-400">MCP server URL</label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input id="setup-server-url" readOnly value={endpoint || ''} placeholder="Available when OAuth is ready"
                        onFocus={event => event.target.select()}
                        className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-xs text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
                      <ConnectionCopyButton value={endpoint} label="Copy URL" />
                    </div>
                  </div>
                  {client.id === 'cursor' && <ConnectionCode title="mcp.json · merge into existing mcpServers" value={cursorConfig} copyLabel="Copy config" unavailableText="A configuration appears when the service is ready." />}
                  <Button asChild={Boolean(installUrl)} disabled={!installUrl} className="min-h-12 w-full gap-2 bg-blue-600 font-semibold text-white hover:bg-blue-500">
                    {installUrl ? <a href={installUrl} target={client.id === 'cursor' ? undefined : '_blank'} rel="noopener noreferrer">{client.actionLabel}<ExternalLink className="h-4 w-4" aria-hidden="true" /></a> : <span>{client.actionLabel}</span>}
                  </Button>
                  <p className="text-xs leading-6 text-slate-400">{client.availabilityNote} Opening the setup page or install prompt does not confirm installation.</p>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="flex gap-3">
                    <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-cyan-300" aria-hidden="true" />
                    <div>
                      <h3 className="text-lg font-semibold text-white">Authorize in {client.label}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-300">{client.authorizationInstructions}</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-sm leading-6 text-slate-300">
                    Review the native GlyphLock consent screen. The connection uses your account’s image tools and existing access rules. Return here after completing that flow.
                  </div>
                  {installUrl && <a href={installUrl} target={client.id === 'cursor' ? undefined : '_blank'} rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-cyan-300 hover:text-cyan-100">Reopen {client.label} setup<ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}
                  <p className="text-xs leading-6 text-slate-400">Your assistant completes its own authorization. An existing login in another browser does not establish this connection.</p>
                </>
              )}

              {step === 2 && (
                <>
                  {verified ? (
                    <div role="status" className="rounded-xl border border-cyan-400/30 bg-cyan-400/5 p-5">
                      <CheckCircle2 className="mb-3 h-7 w-7 text-cyan-300" aria-hidden="true" />
                      <h3 className="text-xl font-semibold text-white">Tool check confirmed</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-300">GlyphLock received the check using your authenticated account.</p>
                      <p className="mt-3 text-xs leading-6 text-slate-400">Client label: {attempt.clientLabel}, selected during setup. Provider identity and MCP transport remain unverified.</p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="text-lg font-semibold text-white">Run a tool check</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-300">Generate a temporary prompt, paste it into {client.label} with GlyphLock enabled, then wait for the authenticated tool response.</p>
                      </div>
                      {manager?.mediaAccess.paused && (
                        <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
                          <p className="text-sm leading-6 text-amber-200">Media tools are paused. You can finish this connection check, then resume access when you’re ready to use image and QR tools.</p>
                          <Button type="button" variant="ghost" onClick={onManageAccess} className="mt-2 min-h-11 px-0 text-cyan-300 hover:bg-transparent hover:text-cyan-100">Manage AI access<ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></Button>
                        </div>
                      )}
                      {!manager && (
                        <div role="status" className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm leading-6 text-slate-400">
                          <p>{managerError || 'Loading your account’s connection controls…'}</p>
                          {managerError && <Button type="button" variant="ghost" onClick={onRetryManager} className="mt-2 min-h-11 px-0 text-cyan-300">Retry connection controls</Button>}
                        </div>
                      )}
                      {attempt?.state === 'pending' && prompt ? (
                        <>
                          <ConnectionCode title="Paste into your assistant" value={prompt} copyLabel="Copy check prompt" />
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400" role="status">
                            <span className="inline-flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />Waiting for the tool check</span>
                            <span>{seconds ? `Expires in ${remaining}` : 'Checking expiration…'}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" onClick={checkAttempt} disabled={checking || busy} className="min-h-11 gap-2 border-slate-600 bg-slate-900 text-white hover:bg-slate-800"><RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />Check now</Button>
                            <Button type="button" variant="ghost" onClick={cancelCheck} disabled={busy} className="min-h-11 text-slate-400 hover:bg-slate-800 hover:text-white">Cancel check</Button>
                          </div>
                        </>
                      ) : (
                        <>
                          {attempt && <p role="status" className="rounded-lg border border-slate-700 px-4 py-3 text-sm leading-6 text-slate-300">{attempt.state === 'pending'
                            ? 'This temporary prompt is no longer available on this page. Check the result in case your assistant already completed it, or generate a new check.'
                            : attempt.state === 'expired' ? 'This tool check expired. Generate a new prompt to try again.' : 'This check was cancelled. You can start another when ready.'}</p>}
                          {attempt?.state === 'pending' && <Button type="button" variant="outline" onClick={checkAttempt} disabled={checking || busy} className="min-h-11 gap-2 border-slate-600 bg-slate-900 text-white hover:bg-slate-800"><RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />Check existing result</Button>}
                          <Button type="button" onClick={startCheck} disabled={!canStart || busy} className="min-h-12 w-full gap-2 bg-blue-600 font-semibold text-white hover:bg-blue-500">{busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{busy ? 'Creating check…' : attempt ? 'Generate a new check' : 'Generate check prompt'}</Button>
                        </>
                      )}
                      <p className="text-xs leading-6 text-slate-400">The prompt expires after 10 minutes. Closing this dialog clears its code from this page; start a new check if you return later.</p>
                    </>
                  )}
                </>
              )}
              {error && <div role="alert" className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm leading-6 text-amber-200">{error}</div>}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <a href={client.documentationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-xs text-slate-400 hover:text-cyan-200"><Info className="h-4 w-4" aria-hidden="true" />Official setup guide<ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
          {isAuthenticated && <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {step > 0 && !verified && <Button type="button" variant="ghost" disabled={busy} onClick={() => setStep(value => value - 1)} className="min-h-11 gap-1 text-slate-300 hover:bg-slate-800 hover:text-white"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back</Button>}
            {step < 2 ? <Button type="button" disabled={!service?.configured} onClick={() => setStep(value => value + 1)} className="min-h-11 flex-1 gap-2 bg-cyan-300 font-semibold text-slate-950 hover:bg-cyan-200">{step === 0 ? 'Continue to authorization' : 'Continue to tool check'}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
              : <Button type="button" variant={verified ? 'default' : 'outline'} onClick={() => onOpenChange(false)} className={`min-h-11 ${verified ? 'bg-cyan-300 text-slate-950 hover:bg-cyan-200' : 'border-slate-600 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'}`}>{verified ? 'Done' : 'Close'}</Button>}
          </div>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
