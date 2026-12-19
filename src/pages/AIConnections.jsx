import WorkspaceApproval from '@/components/aiConnections/WorkspaceApproval';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Code2, Image, Loader2, LockKeyhole, MessageSquare, PlugZap, QrCode, RefreshCw, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import SEOHead from '@/components/SEOHead';
import ConnectionSetupDialog from '@/components/aiConnections/ConnectionSetupDialog';
import ConnectionManagement, { ToolCheckBadge } from '@/components/aiConnections/ConnectionManagement';
import { ConnectionCopyButton } from '@/components/aiConnections/ConnectionCopy';
import { formatUploadLimit, getMcpStatusError, normalizeMcpStatus } from '@/lib/glyphlock/aiConnections';
import { CONNECTION_CLIENTS, connectionManagerError, mergeConnectionSnapshot, normalizeConnectionManager } from '@/lib/glyphlock/aiConnectionCenter';

const CLIENT_ICONS = { chatgpt: MessageSquare, claude: Sparkles, cursor: Terminal };

export default function AIConnections() {
  const { isAuthenticated, isLoadingAuth, user, navigateToLogin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [service, setService] = useState(null);
  const [serviceChecking, setServiceChecking] = useState(false);
  const [serviceError, setServiceError] = useState(null);
  const [manager, setManager] = useState(null);
  const [managerLoading, setManagerLoading] = useState(false);
  const [managerError, setManagerError] = useState(null);
  const [managerAuthRequired, setManagerAuthRequired] = useState(false);
  const [changingAccess, setChangingAccess] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const serviceRequest = useRef(0);
  const managerRequest = useRef(0);
  const sessionGeneration = useRef(0);
  const managerMutation = useRef(false);
  const accessSection = useRef(null);
  const cardsSection = useRef(null);

  const checkService = useCallback(async () => {
    const request = ++serviceRequest.current;
    setServiceChecking(true);
    setServiceError(null);
    setService(null);
    try {
      const response = await base44.functions.invoke('glyphlockMcpStatus', {});
      const result = normalizeMcpStatus(response);
      if (request === serviceRequest.current) setService(result);
    } catch (error) {
      if (request === serviceRequest.current) setServiceError(getMcpStatusError(error));
    } finally {
      if (request === serviceRequest.current) setServiceChecking(false);
    }
  }, []);

  const refreshManager = useCallback(async () => {
    if (managerMutation.current) return;
    const request = ++managerRequest.current;
    setManagerLoading(true);
    setManagerError(null);
    setManagerAuthRequired(false);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'list' });
      const result = normalizeConnectionManager(response);
      if (request !== managerRequest.current) return;
      setManager(previous => mergeConnectionSnapshot(previous, result));
    } catch (error) {
      if (request !== managerRequest.current) return;
      setManager(null);
      setManagerError(connectionManagerError(error));
      setManagerAuthRequired((error?.response?.status ?? error?.status) === 401);
    } finally {
      if (request === managerRequest.current) setManagerLoading(false);
    }
  }, []);

  useEffect(() => {
    sessionGeneration.current += 1;
    managerMutation.current = false;
    setManager(null);
    setManagerError(null);
    setManagerAuthRequired(false);
    setChangingAccess(false);
    setCancellingId(null);
    if (isAuthenticated && !isLoadingAuth) {
      void checkService();
      void refreshManager();
    } else {
      serviceRequest.current += 1;
      managerRequest.current += 1;
      setService(null);
      setServiceError(null);
      setServiceChecking(false);
      setManagerLoading(false);
    }
    return () => {
      sessionGeneration.current += 1;
      serviceRequest.current += 1;
      managerRequest.current += 1;
    };
  }, [isAuthenticated, isLoadingAuth, user?.id, checkService, refreshManager]);

  const acceptSnapshot = useCallback(result => {
    managerRequest.current += 1;
    setManagerLoading(false);
    setManagerError(null);
    setManager(previous => mergeConnectionSnapshot(previous, result));
  }, []);

  const needsSignIn = !isAuthenticated || serviceError?.code === 'auth_required' || managerAuthRequired;
  const selectedClient = CONNECTION_CLIENTS.find(client => client.id === searchParams.get('client')) || null;

  function selectClient(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('client', id);
    else next.delete('client');
    setSearchParams(next, { replace: true });
  }

  async function setPaused(paused) {
    if (!manager || managerMutation.current) return;
    managerMutation.current = true;
    const generation = sessionGeneration.current;
    managerRequest.current += 1;
    setChangingAccess(true);
    setManagerError(null);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'set_access', paused });
      const result = normalizeConnectionManager(response);
      if (generation !== sessionGeneration.current) return;
      acceptSnapshot(result);
      if (result.partial) {
        setManagerError('The access change was saved, but its audit could not be recorded. The displayed access state is the observed current state. Refresh access before another change.');
      } else if (result.resumeIncomplete && result.mediaAccess.paused) {
        setManagerError('Some pause records remain. AI tools stay paused; select Resume again to continue.');
      } else if (result.mediaAccess.paused !== paused) {
        setManagerError(result.concurrentPause ? 'Another pause is still active. AI tools remain paused.' : 'The requested access change was not confirmed. The displayed state is the current state returned by GlyphLock.');
      } else {
        toast.success(paused ? 'AI tools paused' : 'AI tools resumed');
      }
    } catch (error) {
      if (generation !== sessionGeneration.current) return;
      // An unknown outcome must never appear as a successful Resume.
      setManager(null);
      setManagerError(connectionManagerError(error));
    } finally {
      if (generation === sessionGeneration.current) {
        managerMutation.current = false;
        setChangingAccess(false);
      }
    }
  }

  async function cancelCheck(challengeId) {
    if (managerMutation.current) return;
    managerMutation.current = true;
    managerRequest.current += 1;
    const generation = sessionGeneration.current;
    setCancellingId(challengeId);
    setManagerError(null);
    try {
      const response = await base44.functions.invoke('glyphlockConnectionManager', { action: 'cancel', challenge_id: challengeId });
      const result = normalizeConnectionManager(response);
      if (!result.attempt || result.attempt.id !== challengeId) throw new Error('Missing check state.');
      if (generation === sessionGeneration.current) acceptSnapshot(result);
    } catch (error) {
      if (generation === sessionGeneration.current) setManagerError(connectionManagerError(error));
    } finally {
      if (generation === sessionGeneration.current) {
        managerMutation.current = false;
        setCancellingId(null);
      }
    }
  }

  function showAccess() {
    selectClient(null);
    window.setTimeout(() => accessSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }

  const statusLabel = isLoadingAuth || serviceChecking ? 'Checking OAuth service'
    : needsSignIn ? 'Sign in to connect'
      : serviceError ? 'Service check unavailable'
        : service?.configured ? 'Ready for OAuth setup' : 'OAuth setup pending';
  const statusDescription = needsSignIn ? 'Use the GlyphLock account whose tools your assistant will access.'
    : serviceError ? serviceError.message
      : service?.configured ? 'Choose an assistant below. Each connection completes its own authorization.'
        : serviceChecking ? 'Checking the published endpoint and its authorization discovery.'
          : 'The app’s OAuth deployment must pass its readiness check before installation is available.';
  const uploadLimit = formatUploadLimit(service?.limits.uploadBytes);

  return (
    <div className="min-h-screen bg-slate-950/95 px-4 pb-16 pt-20 text-slate-100 sm:px-6">
      <SEOHead title="Connect GlyphLock to your AI — GlyphLock" description="Connect ChatGPT, Claude, or Cursor to GlyphLock’s tools. Authorize your account, run a tool check, and manage tool access." />
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 max-w-3xl">
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300"><PlugZap className="h-4 w-4" aria-hidden="true" />AI Connections</p>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">Connect GlyphLock<br className="hidden sm:block" /> to your AI.</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">Ask GlyphBot, search Agent Brain, create images and WAV loops, draft pages or review a closed venue batch.</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2"><Image className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />Your image library</span>
            <span className="inline-flex items-center gap-2"><QrCode className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />QR + hidden PNG payloads</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />OAuth authorization</span>
          </div>
        </header>

        <div className="mb-7 flex flex-col gap-3 rounded-xl border border-blue-400/20 bg-blue-950/25 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 gap-3" role="status" aria-live="polite">
            {serviceChecking || isLoadingAuth ? <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-cyan-300" aria-hidden="true" /> : service?.configured ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" /> : <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />}
            <div>
              <h2 id="connection-status-title" className="text-sm font-semibold text-white">{statusLabel}</h2>
              <p className="mt-1 text-xs leading-6 text-slate-400">{statusDescription}</p>
            </div>
          </div>
          <Button type="button" variant="ghost" disabled={serviceChecking || isLoadingAuth} onClick={needsSignIn ? navigateToLogin : checkService} className="min-h-11 w-fit shrink-0 gap-2 text-cyan-300 hover:bg-cyan-400/10 hover:text-cyan-100">
            {needsSignIn ? <LockKeyhole className="h-4 w-4" aria-hidden="true" /> : <RefreshCw className={`h-4 w-4 ${serviceChecking ? 'animate-spin' : ''}`} aria-hidden="true" />}{needsSignIn ? 'Sign in' : 'Check service'}
          </Button>
        </div>

        <section ref={cardsSection} id="choose-assistant" aria-labelledby="choose-assistant-title" className="scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 id="choose-assistant-title" className="text-xl font-semibold text-white">Choose your assistant</h2>
            <span className="text-xs text-slate-400">Native setup · Your GlyphLock account</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {CONNECTION_CLIENTS.map(client => {
              const Icon = CLIENT_ICONS[client.id];
              const lastCheck = manager?.attempts.find(attempt => attempt.clientLabel === client.label);
              return (
                <article key={client.id} className="group flex min-w-0 flex-col rounded-2xl border border-blue-400/20 bg-gradient-to-b from-blue-950/45 to-slate-900/65 p-5 transition-colors hover:border-cyan-400/40 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/10 text-cyan-200"><Icon className="h-5 w-5" aria-hidden="true" /></div>
                    <h3 className="text-xl font-semibold tracking-tight text-white">{client.label}</h3>
                  </div>
                  <p className="mb-5 min-h-12 text-sm leading-6 text-slate-400">{client.description}</p>
                  <div className="mb-5 min-h-7">{lastCheck ? <ToolCheckBadge state={lastCheck.state} /> : <p className="text-xs leading-7 text-slate-400">OAuth authorization required</p>}</div>
                  <Button type="button" onClick={() => selectClient(client.id)} disabled={isLoadingAuth || changingAccess || Boolean(cancellingId)} className="mt-auto min-h-12 w-full justify-between gap-2 bg-blue-600 px-4 font-semibold text-white hover:bg-blue-500">Connect {client.label}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-xs leading-6 text-slate-400">Setup opens your chosen client. A confirmed tool check is recorded only after GlyphLock receives the temporary check using your account.</p>
        </section>

        <details className="group my-8 overflow-hidden rounded-xl border border-slate-700 bg-slate-900/30">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-medium text-slate-200 focus-visible:rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
            <span className="inline-flex items-center gap-2"><Code2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />Tools and connection details</span><ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="border-t border-slate-800 px-5 py-5">
            <div className="mb-5">
              <label htmlFor="glyphlock-mcp-endpoint" className="mb-2 block text-xs font-medium text-slate-400">MCP server URL · Streamable HTTP with OAuth</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input id="glyphlock-mcp-endpoint" readOnly value={service?.endpoint || ''} placeholder="Available after a service check" onFocus={event => event.target.select()} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
                <ConnectionCopyButton value={service?.configured ? service.endpoint : null} label="Copy server URL" />
              </div>
              <p className="mt-2 text-xs leading-6 text-slate-400">A service check verifies OAuth discovery. Copying the address or opening a client does not verify an external connection.</p>
            </div>
            {service?.capabilities.length ? <ul className="grid gap-x-7 gap-y-5 md:grid-cols-2">{service.capabilities.map(capability => <li key={capability.name}><h3 className="text-sm font-medium text-white">{capability.title}</h3><p className="mt-1 text-xs leading-6 text-slate-400">{capability.description}</p><p className="mt-1 break-all font-mono text-[10px] text-slate-400">{capability.name}</p></li>)}</ul> : <p className="text-sm text-slate-400">Sign in and check the service to see its reported tools.</p>}
            {service && <div className="mt-5 space-y-1 border-t border-slate-800 pt-4 text-xs leading-6 text-slate-400">
              {uploadLimit && <p>Original PNG upload limit: {uploadLimit} per image.</p>}
              {service.limits.qrSafetyScore !== null && <p>QR safety threshold: {service.limits.qrSafetyScore}/100. Blocked URLs remain blocked in connected clients.</p>}
              <p>Hidden payloads require the original PNG and a GlyphLock-compatible decoder. Steganography does not encrypt the URL.</p>
            </div>}
          </div>
        </details>

        <div ref={accessSection} className="scroll-mt-24">
          {!needsSignIn && <WorkspaceApproval key={user?.id} paused={!manager || manager.mediaAccess.paused || changingAccess}/>}
          <ConnectionManagement isAuthenticated={!needsSignIn} manager={manager} loading={managerLoading} error={managerError} changingAccess={changingAccess} cancellingId={cancellingId}
            onSignIn={navigateToLogin} onRefresh={refreshManager} onSetPaused={setPaused} onCancel={cancelCheck} onStart={() => cardsSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
        </div>
        <footer className="mt-9 flex flex-col gap-2 border-t border-slate-800 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>GlyphLock permissions and content safeguards apply in every assistant.</p>
          <Link to="/AccountSecurity" className="inline-flex min-h-11 items-center gap-1 text-cyan-300 hover:text-cyan-100">Account security<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
        </footer>
      </div>
      <ConnectionSetupDialog key={`${user?.id || 'signed-out'}:${needsSignIn ? 'signed-out' : 'signed-in'}:${selectedClient?.id || 'none'}`} client={selectedClient} open={Boolean(selectedClient)} onOpenChange={open => { if (!open) selectClient(null); }}
        service={service} serviceChecking={serviceChecking} isAuthenticated={!needsSignIn} onSignIn={navigateToLogin} manager={manager} managerError={managerError}
        onRetryManager={refreshManager} onRetryService={checkService} onSnapshot={acceptSnapshot} onManageAccess={showAccess} />
    </div>
  );
}
