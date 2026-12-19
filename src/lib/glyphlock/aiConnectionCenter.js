import { validateMcpEndpoint } from './aiConnections.js';

export const CONNECTION_CLIENTS = [
  {
    id: 'chatgpt', label: 'ChatGPT', description: 'Create and manage your artwork from a conversation.',
    actionLabel: 'Open ChatGPT plugins',
    setupInstructions: 'Select the plus button, then Add custom MCP server. Name it GlyphLock, paste the server URL, and choose OAuth.',
    authorizationInstructions: 'Create the plugin, review the tools, and complete GlyphLock’s sign-in and consent. Install it, then select GlyphLock with @ in a new conversation.',
    availabilityNote: 'Custom MCP access depends on your ChatGPT account and workspace settings.',
    documentationUrl: 'https://developers.openai.com/plugins/deploy/connect-chatgpt',
    managementUrl: 'https://chatgpt.com/plugins',
    disconnectInstructions: 'Open Settings → Plugins → GlyphLock. Under Connected accounts or Connection, use the account menu to Disconnect.',
    disconnectDocumentationUrl: 'https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt',
  },
  {
    id: 'claude', label: 'Claude', description: 'Bring GlyphLock’s image tools into your Claude workspace.',
    actionLabel: 'Add to Claude',
    setupInstructions: 'Open the prefilled connector form. Review the GlyphLock name and server URL, then add the custom connector.',
    authorizationInstructions: 'Connect GlyphLock, complete its sign-in and consent, then enable its tools in your conversation.',
    availabilityNote: 'A Team or Enterprise owner may need to allow this connector first.',
    documentationUrl: 'https://claude.com/docs/connectors/building/directory-vs-custom',
    managementUrl: 'https://claude.ai/customize/connectors',
    disconnectInstructions: 'Open Customize → Connectors → GlyphLock. Select Disconnect on the connector page or in its menu.',
    disconnectDocumentationUrl: 'https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities',
  },
  {
    id: 'cursor', label: 'Cursor', description: 'Use your image library and QR tools alongside your code.',
    actionLabel: 'Install in Cursor',
    setupInstructions: 'Open the Cursor install prompt and review the GlyphLock server. If the app does not open, add the configuration below to your MCP settings.',
    authorizationInstructions: 'Enable the GlyphLock MCP server and complete its OAuth sign-in and consent. Confirm its tools appear in the client.',
    availabilityNote: 'The install link requires a compatible desktop app. Local and cloud agents can need separate authorization.',
    documentationUrl: 'https://cursor.com/docs/context/mcp/install-links',
    managementUrl: null,
    disconnectInstructions: 'Open Customize → GlyphLock to disable its tools. For a cloud connection, use Log out in the Cloud row as well; local sign-out does not sign out cloud access.',
    disconnectDocumentationUrl: 'https://cursor.com/docs/context/mcp',
  },
];

export function createClientInstallUrl(clientId, endpoint) {
  const url = validateMcpEndpoint(endpoint);
  if (!url) return null;
  if (clientId === 'chatgpt') return 'https://chatgpt.com/plugins';
  if (clientId === 'claude') {
    return `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=GlyphLock&connectorUrl=${encodeURIComponent(url)}`;
  }
  if (clientId === 'cursor') {
    return `cursor://anysphere.cursor-deeplink/mcp/install?name=GlyphLock&config=${encodeURIComponent(btoa(JSON.stringify({ url })))}`;
  }
  return null;
}

function invalidResponse() {
  const error = new Error('Connection management returned an unsupported response.');
  error.code = 'INVALID_CONNECTION_RESPONSE';
  return error;
}

function timestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

export function normalizeConnectionAttempt(value) {
  if (!value || typeof value.challenge_id !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(value.challenge_id)
    || typeof value.client_label !== 'string' || !value.client_label.trim() || value.client_label.length > 80
    || !['pending', 'verified', 'expired', 'cancelled'].includes(value.state)
    || value.provider_identity !== 'unverified' || value.transport_attested !== false
    || value.proof_kind !== 'authenticated_tool_call' || !timestamp(value.created_at) || !timestamp(value.expires_at)
    || (value.state === 'verified' && !timestamp(value.verified_at))) return null;
  return {
    id: value.challenge_id, clientLabel: value.client_label, state: value.state,
    createdAt: value.created_at, expiresAt: value.expires_at, verifiedAt: timestamp(value.verified_at),
    providerIdentity: 'unverified', transportAttested: false, proofKind: 'authenticated_tool_call',
  };
}

export function normalizeConnectionManager(response) {
  const data = response?.data ?? response;
  const partialPause = data?.ok === false && data.code === 'CONTROL_AUDIT_FAILED' && data.audit_recorded === false;
  if ((data?.ok !== true && !partialPause) || typeof data.media_access?.paused !== 'boolean'
    || data.media_access.scope !== 'account_media_tools' || data.media_access.native_oauth_revoked !== false) throw invalidResponse();
  if (data.attempts !== undefined && (!Array.isArray(data.attempts) || data.attempts.length > 20)) throw invalidResponse();
  const attempts = data.attempts?.map(normalizeConnectionAttempt) ?? null;
  const attempt = normalizeConnectionAttempt(data.attempt);
  if (attempts?.some(value => !value) || (data.attempt !== undefined && !attempt)) throw invalidResponse();
  return {
    mediaAccess: { paused: data.media_access.paused, scope: 'account_media_tools', nativeOAuthRevoked: false },
    attempts,
    attempt,
    partial: partialPause,
    resumeIncomplete: data.resume_incomplete === true,
    concurrentPause: data.concurrent_pause === true,
  };
}

export function normalizeVerificationStart(response) {
  const data = response?.data ?? response;
  const result = normalizeConnectionManager(response);
  if (data.ok !== true || !result.attempt || result.attempt.state !== 'pending' || data.verify_tool !== 'invoke_glyphlock_verify_connection'
    || typeof data.challenge_code !== 'string' || !/^[a-f0-9]{64}$/.test(data.challenge_code)) throw invalidResponse();
  return { ...result, challengeCode: data.challenge_code };
}

export function createVerificationPrompt(attempt, challengeCode) {
  if (!attempt || !/^[A-Za-z0-9_-]{1,160}$/.test(attempt.id || '') || !/^[a-f0-9]{64}$/.test(challengeCode || '')) return null;
  return `Use the GlyphLock invoke_glyphlock_verify_connection tool with these exact arguments:\n\n${JSON.stringify({ challenge_id: attempt.id, challenge_code: challengeCode }, null, 2)}\n\nReturn the tool result. This request only checks authenticated GlyphLock tool access.`;
}

export function mergeConnectionSnapshot(previous, next) {
  let attempts = next.attempts ?? previous?.attempts ?? [];
  if (next.attempt) attempts = [next.attempt, ...attempts.filter(attempt => attempt.id !== next.attempt.id)];
  attempts = [...attempts].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 20);
  return { mediaAccess: next.mediaAccess, attempts };
}

export function connectionManagerError(error) {
  const status = error?.response?.status ?? error?.status;
  const code = error?.response?.data?.code ?? error?.code;
  if (status === 401) return 'Sign in to GlyphLock again to manage AI access.';
  if (code === 'MEDIA_TOOLS_PAUSED') return 'AI media tools are paused. Resume access to use image and QR tools.';
  if (code === 'MEDIA_ACCESS_UNAVAILABLE') return 'The account access state could not be verified. Media tools remain blocked until the service can check it.';
  if (code === 'CHECK_NOT_FOUND') return 'This tool check is no longer available in your account. Start a new check.';
  if (status === 403) return 'This account cannot complete that connection action.';
  if (status === 404) return 'Connection management is not available in this deployment yet.';
  if (status === 429) return 'Too many connection checks. Wait a moment, then try again.';
  if (code === 'INVALID_CONNECTION_RESPONSE') return 'The service returned an unsupported response. No connection or access change has been confirmed.';
  return 'The connection action could not be confirmed. Check the service and try again.';
}
