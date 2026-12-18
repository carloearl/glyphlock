import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, Check, CheckCircle2, Copy, ExternalLink, Info,
  Loader2, LockKeyhole, PlugZap, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import SEOHead from '@/components/SEOHead';
import {
  createCursorMcpConfig, formatUploadLimit, getMcpStatusError, normalizeMcpStatus,
} from '@/lib/glyphlock/aiConnections';

const CLIENTS = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    docs: 'https://developers.openai.com/plugins/deploy/connect-chatgpt',
    steps: [
      'Open Plugins in ChatGPT, select the plus button, then Add custom MCP server.',
      'Name it GlyphLock, paste the server URL above, and select OAuth authentication.',
      'Create the plugin, complete the GlyphLock sign-in and authorization, then review and install its tools.',
      'Start a new conversation and select GlyphLock with @. Ask it to list the available GlyphLock tools.',
    ],
    note: 'Custom MCP access depends on your account and workspace settings. This setup adds your own connection; it does not publish a directory listing.',
  },
  {
    id: 'claude',
    name: 'Claude',
    docs: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
    steps: [
      'Open Settings → Connectors in Claude, then Add custom connector.',
      'Name it GlyphLock and paste the server URL above. Use OAuth when a sign-in method is requested.',
      'Complete the GlyphLock sign-in and review the authorization request.',
      'Enable GlyphLock for your conversation and ask it to list the available GlyphLock tools.',
    ],
    note: 'A Team or Enterprise owner may need to allow the connector before members can connect.',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    docs: 'https://cursor.com/docs/context/mcp',
    steps: [
      'Open .cursor/mcp.json in your project, or ~/.cursor/mcp.json for your user configuration.',
      'Add the glyphlock entry below to mcpServers. Keep any servers already in the file.',
      'Open the client’s MCP settings and follow the GlyphLock OAuth sign-in and authorization flow.',
      'Check the client’s tool list, then ask the agent to list the available GlyphLock tools.',
    ],
    note: 'This configuration is for Cursor-compatible clients that support remote HTTP MCP and OAuth. A cloud agent can require its own authorization.',
  },
];

function CopyButton({ text, label, className = '' }) {
  const [copied, setCopied] = useState(false);
  const timeout = useRef(null);

  useEffect(() => () => window.clearTimeout(timeout.current), []);
  useEffect(() => setCopied(false), [text]);

  async function copy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(timeout.current);
      timeout.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Copy is unavailable in this browser. Select and copy the displayed text.');
    }
  }

  return (
    <Button
      type="button"
      onClick={copy}
      disabled={!text}
      variant="outline"
      className={`min-h-11 gap-2 border-slate-600 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-white ${className}`}
      aria-label={copied ? `${label} copied` : label}
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </Button>
  );
}

export default function AIConnections() {
  const { isAuthenticated, isLoadingAuth, user, navigateToLogin } = useAuth();
  const [service, setService] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const [checkedAt, setCheckedAt] = useState(null);
  const requestId = useRef(0);

  const checkService = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setChecking(true);
    setError(null);
    // A failed refresh must never leave a previously copyable endpoint behind.
    setService(null);
    setCheckedAt(null);
    try {
      const response = await base44.functions.invoke('glyphlockMcpStatus', {});
      const nextService = normalizeMcpStatus(response);
      if (currentRequest !== requestId.current) return;
      setService(nextService);
      setCheckedAt(new Date());
    } catch (statusError) {
      if (currentRequest !== requestId.current) return;
      setError(getMcpStatusError(statusError));
    } finally {
      if (currentRequest === requestId.current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && !isLoadingAuth) {
      void checkService();
    } else {
      requestId.current += 1;
      setService(null);
      setError(null);
      setCheckedAt(null);
      setChecking(false);
    }
    return () => { requestId.current += 1; };
  }, [isAuthenticated, isLoadingAuth, user?.id, checkService]);

  const needsSignIn = !isAuthenticated || error?.code === 'auth_required';
  const endpoint = service?.endpoint ?? null;
  const cursorConfig = service?.configured ? createCursorMcpConfig(endpoint) : null;
  const uploadLimit = formatUploadLimit(service?.limits.uploadBytes);
  const statusTitle = checking || isLoadingAuth
    ? 'Checking service'
    : needsSignIn
      ? 'Sign in to get started'
      : error
        ? 'Service check unavailable'
        : service?.configured
          ? 'Service configured'
          : 'OAuth setup pending';

  return (
    <div className="min-h-screen bg-slate-950/90 px-4 pb-16 pt-20 text-slate-100 sm:px-6">
      <SEOHead
        title="AI Connections — GlyphLock"
        description="Connect an AI assistant to GlyphLock image and QR tools using MCP and OAuth."
      />
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">GlyphLock / Integrations</p>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">AI Connections</h1>
            <p className="mt-3 text-base leading-7 text-slate-300">
              Bring GlyphLock’s image and QR tools into your AI assistant.
              Authorize access with your GlyphLock account, then work from your conversation.
            </p>
          </div>
          <div className="flex w-fit items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/5 px-3 py-2 text-xs font-medium text-cyan-200">
            <PlugZap className="h-4 w-4" aria-hidden="true" />
            MCP <span className="text-slate-500" aria-hidden="true">/</span> OAuth
          </div>
        </header>

        <section aria-labelledby="connection-status-title" className="mb-8 rounded-2xl border border-slate-700 bg-slate-900/80 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 gap-3" role="status" aria-live="polite" aria-atomic="true">
              <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${service?.configured ? 'bg-cyan-400/10 text-cyan-300' : 'bg-slate-800 text-slate-300'}`}>
                {checking || isLoadingAuth
                  ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  : service?.configured
                    ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    : <LockKeyhole className="h-5 w-5" aria-hidden="true" />}
              </div>
              <div>
                <h2 id="connection-status-title" className="text-base font-semibold text-white">{statusTitle}</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-300">
                  {checking || isLoadingAuth
                    ? 'Checking your signed-in account and the GlyphLock service configuration.'
                    : error
                      ? error.message
                      : needsSignIn
                        ? 'Sign in to GlyphLock to check the service and get its configured connection address.'
                        : service?.configured
                          ? 'The signed-in service returned a configured MCP address. Complete authorization in your assistant to connect it.'
                          : 'The service responded, but its OAuth readiness check has not passed. The app owner needs to finish deployment before a client can connect.'}
                </p>
                {checkedAt && <p className="mt-2 text-xs text-slate-400">Service checked at {checkedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. External client connection has not been verified here.</p>}
              </div>
            </div>
            <Button
              type="button"
              onClick={needsSignIn ? navigateToLogin : checkService}
              disabled={checking || isLoadingAuth}
              className="min-h-11 shrink-0 gap-2 bg-cyan-300 font-semibold text-slate-950 hover:bg-cyan-200"
            >
              {needsSignIn ? <LockKeyhole className="h-4 w-4" aria-hidden="true" /> : <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />}
              {needsSignIn ? 'Sign in to GlyphLock' : checking ? 'Checking…' : 'Check service'}
            </Button>
          </div>

          <div className="mt-5 border-t border-slate-700/80 pt-5">
            <label htmlFor="glyphlock-mcp-endpoint" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">MCP server URL</label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="glyphlock-mcp-endpoint"
                type="text"
                readOnly
                value={endpoint ?? ''}
                placeholder={checking ? 'Checking configuration…' : 'Available after a service check'}
                aria-describedby="mcp-endpoint-help"
                className="min-h-12 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-sm text-cyan-100 placeholder:font-sans placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                onFocus={event => event.target.select()}
              />
              <CopyButton text={service?.configured ? endpoint : null} label="Copy server URL" className="sm:min-w-40" />
            </div>
            <p id="mcp-endpoint-help" className="mt-2 text-xs leading-5 text-slate-400">
              {service && !service.configured
                ? 'OAuth setup must pass the service check before the connection settings can be copied. The displayed address alone does not prove the service is ready.'
                : 'Streamable HTTP with OAuth. Copying the URL does not authorize or verify a connection.'}
            </p>
          </div>
        </section>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <section aria-labelledby="assistant-setup-title" className="min-w-0">
            <div className="mb-4">
              <h2 id="assistant-setup-title" className="text-xl font-semibold text-white">Choose your assistant</h2>
              <p className="mt-1 text-sm leading-6 text-slate-400">Each client completes its own sign-in and authorization.</p>
            </div>
            <Tabs defaultValue="chatgpt" className="min-w-0">
              <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1">
                {CLIENTS.map(client => (
                  <TabsTrigger key={client.id} value={client.id} className="min-h-11 rounded-lg text-slate-300 data-[state=active]:bg-cyan-300 data-[state=active]:text-slate-950">
                    {client.name}
                  </TabsTrigger>
                ))}
              </TabsList>
              {CLIENTS.map(client => (
                <TabsContent key={client.id} value={client.id} className="mt-4 space-y-5 rounded-2xl border border-slate-700 bg-slate-900/60 p-5 sm:p-6">
                  <ol className="space-y-5">
                    {client.steps.map((step, index) => (
                      <li key={step} className="flex gap-3 text-sm leading-6 text-slate-200">
                        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-cyan-400/30 bg-cyan-400/5 text-xs font-semibold text-cyan-300">{index + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {client.id === 'cursor' && (
                    <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 px-3 py-2">
                        <span className="font-mono text-xs text-slate-400">mcp.json</span>
                        <CopyButton text={cursorConfig} label="Copy config" className="min-h-10 text-xs" />
                      </div>
                      {cursorConfig
                        ? <pre tabIndex={0} aria-label="Cursor MCP configuration" className="max-h-64 overflow-auto p-4 text-xs leading-6 text-cyan-100"><code>{cursorConfig}</code></pre>
                        : <p className="p-4 text-sm leading-6 text-slate-400">The configuration appears after the GlyphLock service passes its OAuth readiness check.</p>}
                    </div>
                  )}
                  <p className="border-t border-slate-700/80 pt-4 text-xs leading-6 text-slate-400">{client.note}</p>
                  <a href={client.docs} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-cyan-300 hover:text-cyan-100 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
                    {client.name} setup documentation <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </TabsContent>
              ))}
            </Tabs>
          </section>

          <section aria-labelledby="available-tools-title" className="min-w-0">
            <h2 id="available-tools-title" className="text-xl font-semibold text-white">GlyphLock tools</h2>
            <p className="mb-4 mt-1 text-sm leading-6 text-slate-400">Capabilities reported by the signed-in service.</p>
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/60">
              {service?.capabilities.length ? (
                <ul className="divide-y divide-slate-700/70">
                  {service.capabilities.map(capability => (
                    <li key={capability.name} className="px-5 py-4">
                      <h3 className="text-sm font-semibold text-white">{capability.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-300">{capability.description}</p>
                      <p className="mt-2 break-all font-mono text-[11px] text-slate-400">{capability.name}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-5 py-6">
                  <PlugZap className="mb-3 h-5 w-5 text-cyan-300" aria-hidden="true" />
                  <p className="text-sm leading-6 text-slate-300">
                    {service ? 'No tool capabilities were returned. Check the service configuration before connecting.' : 'Sign in and check the service to see its available tools and limits.'}
                  </p>
                </div>
              )}
              {service && (
                <div className="space-y-2 border-t border-slate-700 bg-slate-950/50 px-5 py-4 text-xs leading-6 text-slate-400">
                  {uploadLimit && <p><span className="font-medium text-slate-300">Upload limit:</span> {uploadLimit} per image.</p>}
                  {service.limits.qrSafetyScore !== null && <p><span className="font-medium text-slate-300">QR safety threshold:</span> {service.limits.qrSafetyScore}/100. Blocked URLs remain blocked in connected clients.</p>}
                  <p>Hidden image payloads use the original PNG and GlyphLock’s decoder. Steganography is not encryption.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <section aria-labelledby="authorization-title" className="mt-10 border-t border-slate-700 pt-7">
          <div className="grid gap-7 md:grid-cols-2">
            <div className="flex gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
              <div>
                <h2 id="authorization-title" className="text-sm font-semibold text-white">Authorization stays with your account</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">Review the OAuth consent screen before granting access. Your assistant uses its own authorization; being signed in to another browser does not establish that connection.</p>
                <Link to="/AccountSecurity" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-cyan-300 hover:text-cyan-100">Account security <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            </div>
            <div className="flex gap-3">
              <Info className="mt-1 h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-white">Manage access in your assistant</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">Open the assistant’s connector settings to disconnect or remove GlyphLock, and use its authorization controls to revoke access. Deleting a local config file alone does not confirm OAuth access was revoked.</p>
                <p className="mt-2 text-xs leading-6 text-slate-500">This page checks the GlyphLock service. It does not list connected clients or change their grants.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
