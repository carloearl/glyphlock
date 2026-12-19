import {
  McpQrError, assertTrustedArtworkUrl, loadOwnedImage,
  readBoundedBytes, validatePayloadUrl,
} from './mcpQrPolicy.js';
import { decodePng } from './mcpQrCodec.js';
import { requireMediaAccess } from './mcpConnectionService.js';

export const UPLOAD_LIMIT = 8 * 1024 * 1024;
export const MCP_ENDPOINT = 'https://glyphlock.io/api/mcp';
export const MEDIA_CAPABILITIES = [
  { name: 'glyphlock_connection_status', title: 'Check connection service', description: 'Check account authentication and native OAuth discovery.' },
  { name: 'glyphlock_upload_artwork', title: 'Upload artwork', description: 'Upload verified public PNG artwork into your image library.' },
  { name: 'glyphlock_list_images', title: 'Find my images', description: 'Read a limited list of your own images.' },
  { name: 'glyphlock_create_interactive_image', title: 'Make an image clickable', description: 'Save one full-image link; publish only when explicitly requested.' },
  { name: 'glyphlock_generate_qr', title: 'Create a QR image', description: 'Run the security check and verify that the generated PNG decodes to the requested URL.' },
  { name: 'glyphlock_encode_stego', title: 'Hide a URL in a PNG', description: 'Embed and verify a GLQR payload in your PNG. This does not encrypt the URL.' },
  { name: 'glyphlock_decode_stego', title: 'Extract a PNG payload', description: 'Read and check the hidden payload without following its contents.' },
];

function invalid(message) { throw new McpQrError(400, 'INVALID_INPUT', message); }
function fields(body, allowed) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('A JSON object is required.');
  if (Object.keys(body).some((key) => !allowed.includes(key))) invalid('Unknown input field.');
}
function boundedText(value, label, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) invalid(`${label} must contain 1 to ${max} characters.`);
  return value.trim();
}
function imageId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(value)) invalid('image_id must be an existing image ID.');
  return value;
}

export function validateUpload(body, PNG) {
  fields(body, ['name', 'content_base64', 'mime_type']);
  const name = boundedText(body.name, 'name');
  if (body.mime_type !== 'image/png') invalid('This connector accepts original non-interlaced PNG artwork.');
  const content = body.content_base64;
  if (typeof content !== 'string' || !content.length || content.length > Math.ceil(UPLOAD_LIMIT / 3) * 4) {
    throw new McpQrError(413, 'FILE_TOO_LARGE', 'Artwork must be at most 8 MiB.');
  }
  if (content.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(content)) invalid('content_base64 must contain standard padded base64 without a data URL prefix.');
  let decoded;
  try { decoded = atob(content); } catch { invalid('Invalid base64 artwork.'); }
  if (decoded.length > UPLOAD_LIMIT) throw new McpQrError(413, 'FILE_TOO_LARGE', 'Artwork must be at most 8 MiB.');
  const bytes = Uint8Array.from(decoded, (char) => char.charCodeAt(0));
  const decodedPng = decodePng(bytes, PNG);
  return { name, bytes, mime_type: body.mime_type, width: decodedPng.width, height: decodedPng.height };
}

export function publicImageSummary(image) {
  return {
    image_id: image.id, name: image.name, image_url: image.fileUrl,
    width: image.width, height: image.height, status: image.status,
    published: image.published === true, hotspot_count: Array.isArray(image.hotspots) ? image.hotspots.length : 0,
  };
}

export async function gateway(base44, action, payload) {
  const response = await base44.functions.invoke('glyphlockWriteGateway', {
    action, ...payload, intent: 'User-authorized GlyphLock MCP media operation',
  });
  const data = response?.data ?? response;
  if (!data?.ok) throw new McpQrError(409, data?.code || 'WRITE_REJECTED', 'The governed image write was not completed.');
  return data.value;
}

export async function uploadArtwork({ base44, appId, PNG }, body) {
  const clean = validateUpload(body, PNG);
  const file = new File([clean.bytes], `glyphlock-artwork-${crypto.randomUUID()}.png`, { type: clean.mime_type });
  // This tool is explicitly for public promotional artwork. Private evidence
  // has a separate protected upload path and is never exposed through MCP.
  const uploaded = await base44.integrations.Core.UploadPublicFile({ file });
  const fileUrl = assertTrustedArtworkUrl(uploaded?.file_url, appId);
  let image;
  try {
    image = await gateway(base44, 'interactive_image_create', {
      image: { name: clean.name, fileUrl, source: 'uploaded', width: clean.width, height: clean.height },
    });
  } catch (error) {
    return { ok: false, code: 'ARTWORK_RECORD_UNCONFIRMED', error: 'The public file uploaded, but image registration could not be confirmed. Check your image library before trying again.', uploaded_file_url: fileUrl, uploaded: true, saved: null, record_saved: 'unconfirmed', completion_status: 'partial', retry_safe: false };
  }
  return { ok: true, ...publicImageSummary(image), mime_type: clean.mime_type, bytes: clean.bytes.length, public_file: true };
}

export async function listImages({ base44, user }, body) {
  fields(body, ['limit']);
  const limit = body.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) invalid('limit must be an integer from 1 to 50.');
  const rows = await base44.entities.InteractiveImage.filter({ created_by_id: user.id, archived: { $ne: true } }, '-created_date', limit);
  return { ok: true, images: rows.filter((row) => row.created_by_id === user.id && row.status !== 'revoked').map(publicImageSummary), limit };
}

export function validateInteractiveInput(body) {
  fields(body, ['image_id', 'target_url', 'label', 'publish']);
  const target = validatePayloadUrl(body.target_url);
  const normalized = new URL(target).href;
  if (normalized.length > 2000) invalid('The normalized target_url must be at most 2000 characters.');
  if (new URL(target).protocol !== 'https:') invalid('Interactive links must use HTTPS.');
  if (body.publish !== undefined && typeof body.publish !== 'boolean') invalid('publish must be true or false.');
  return { image_id: imageId(body.image_id), target_url: normalized,
    label: boundedText(body.label ?? 'Open link', 'label'), publish: body.publish === true };
}

function sameFullLink(image, target) {
  const spots = image.hotspots;
  return Array.isArray(spots) && spots.length === 1 && spots[0].x === 0 && spots[0].y === 0
    && spots[0].width === 100 && spots[0].height === 100
    && ['link', 'openUrl'].includes(spots[0].actionType) && spots[0].actionValue === target;
}

export async function createShareLink(base44, user, image) {
  const candidates = await base44.entities.InteractiveImageShare.filter({ interactive_image_id: image.id, is_active: true, share_mode: 'hosted' }, '-created_date', 20);
  const now = Date.now();
  const existing = candidates.find((share) => share.created_by_id === user.id
    && (!share.expires_at || (Number.isFinite(Date.parse(share.expires_at)) && Date.parse(share.expires_at) > now))
    && /^\/share\/[a-f0-9]{32}$/.test(share.share_url || ''));
  if (existing) return { share_id: existing.id, share_url: `https://glyphlock.io/Share?token=${existing.share_url.split('/').pop()}` };
  const token = crypto.randomUUID().replaceAll('-', '');
  // A share stays inactive until its creation is recorded in the append-only
  // audit ledger. No token is written into the audit metadata or logs.
  const share = await base44.entities.InteractiveImageShare.create({
    interactive_image_id: image.id, share_url: `/share/${token}`, share_mode: 'hosted',
    is_active: false, view_count: 0, click_count: 0,
  });
  await base44.asServiceRole.entities.GlyphLockWriteAudit.create({
    event_id: crypto.randomUUID(), action: 'interactive_image_share_create', entity_name: 'InteractiveImageShare',
    record_id: share.id, operation: 'create', actor_email: user.email, actor_role: user.role || 'user',
    scope_type: 'CONTENT_OWNER', owner_ref: user.id, intent: 'Explicit MCP request to publish an interactive image',
    fields_changed: ['interactive_image_id', 'share_url', 'share_mode', 'is_active'],
    result: 'allowed', severity: 'medium', created_at: new Date().toISOString(), metadata: { asset_id: image.id },
  });
  await base44.entities.InteractiveImageShare.update(share.id, { is_active: true });
  return { share_id: share.id, share_url: `https://glyphlock.io/Share?token=${token}` };
}

export async function createInteractiveImage(context, body) {
  const clean = validateInteractiveInput(body);
  const { base44, user, appId } = context;
  let image = await loadOwnedImage(base44, user, clean.image_id);
  const fileUrl = assertTrustedArtworkUrl(image.fileUrl, appId);
  if (image.status !== 'draft' && !sameFullLink(image, clean.target_url)) {
    throw new McpQrError(409, 'FINALIZED_IMMUTABLE', 'Upload a new copy to change a finalized image.');
  }
  if (image.status === 'draft' && image.hotspots?.length && !sameFullLink(image, clean.target_url)) {
    throw new McpQrError(409, 'EXISTING_HOTSPOTS', 'This image already contains different hotspots. Upload a new copy or edit them in the Studio.');
  }
  if (image.status === 'draft') {
    image = await gateway(base44, 'interactive_image_update', { id: image.id, hotspots: [{
      id: crypto.randomUUID(), x: 0, y: 0, width: 100, height: 100, shape: 'rect',
      label: clean.label, description: '', actionType: 'link', actionValue: clean.target_url,
    }] });
    if (!sameFullLink(image, clean.target_url)) throw new McpQrError(502, 'LINK_SAVE_UNCONFIRMED', 'The saved hotspot did not match the requested link. The image was not published.', { image_id: clean.image_id, retry_safe: false });
  }
  if (!clean.publish) return { ok: true, ...publicImageSummary(image), saved: true, published: image.published === true, target_url: clean.target_url, editor_url: 'https://glyphlock.io/InteractiveImageStudio' };
  if (!image.published || image.status !== 'active') {
    // The gateway validates this expected URL against its own current record
    // and uses the bounded trusted-storage fetch at the authoritative write.
    const final = await gateway(base44, 'interactive_image_finalize', { id: image.id, published: true, expected_file_url: fileUrl });
    image = final.image;
  }
  try {
    const share = await createShareLink(base44, user, image);
    return { ok: true, ...publicImageSummary(image), saved: true, target_url: clean.target_url, ...share };
  } catch {
    throw new McpQrError(502, 'SHARE_CREATION_FAILED', 'The image was saved and finalized, but a public share link was not created. Retry this same image ID.', { image_id: image.id, saved: true, finalized: true, share_created: false });
  }
}

export async function checkNativeOAuth(fetchImpl = fetch) {
  try {
    const response = await fetchImpl(MCP_ENDPOINT, {
      method: 'POST', redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {
        protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'glyphlock-connection-check', version: '1.0.0' },
      } }),
    });
    await response.body?.cancel().catch(() => {});
    const challenge = response.headers.get('www-authenticate') || '';
    const match = challenge.match(/resource_metadata="([^"]+)"/i);
    if (response.status !== 401 || (challenge && !/\bBearer(?:\s|,|$)/i.test(challenge))) return false;
    const origin = new URL(MCP_ENDPOINT).origin;
    const candidates = match ? [match[1]] : [
      `${origin}/.well-known/oauth-protected-resource/api/mcp`,
      `${origin}/.well-known/oauth-protected-resource`,
    ];
    for (const candidate of candidates) {
      const metadataUrl = new URL(candidate);
      if (metadataUrl.origin !== origin || metadataUrl.protocol !== 'https:'
          || metadataUrl.username || metadataUrl.password || metadataUrl.hash) return false;
      const metadataResponse = await fetchImpl(metadataUrl.href, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000) });
      if (!metadataResponse.ok) { await metadataResponse.body?.cancel().catch(() => {}); continue; }
      const bytes = await readBoundedBytes(metadataResponse.body, 16384);
      let metadata;
      try { metadata = JSON.parse(new TextDecoder().decode(bytes)); } catch { continue; }
      const valid = String(metadata.resource || '').replace(/\/$/, '') === MCP_ENDPOINT
        && Array.isArray(metadata.authorization_servers) && metadata.authorization_servers.length > 0
        && metadata.authorization_servers.every((value) => { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; });
      if (valid) return true;
    }
    return false;
  } catch { return false; }
}

export async function connectionStatus({ user, fetchImpl }, body) {
  fields(body, []);
  const verified = await checkNativeOAuth(fetchImpl);
  return {
    ok: true, version: '1', transport: 'streamable-http', authentication: 'oauth', endpoint: MCP_ENDPOINT,
    authenticated: true, user: { id: user.id }, capabilities: MEDIA_CAPABILITIES,
    limits: { upload_bytes: UPLOAD_LIMIT, qr_min_safety_score: 65 },
    setup_required: !verified, release_status: verified ? 'configured' : 'setup_required',
    oauth_discovery_verified: verified, client_connection_verified: false,
  };
}

export async function runMediaHandler(req, createClientFromRequest, operation, appId, dependencies = {}) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  try {
    if (req.method !== 'POST') return Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Use POST.' }, { status: 405, headers: { ...headers, Allow: 'POST' } });
    const base44 = createClientFromRequest(req);
    let user;
    try { user = await base44.auth.me(); } catch (error) {
      const status = error?.status || error?.response?.status;
      if (status !== 401 && status !== 403) throw new McpQrError(503, 'AUTH_SERVICE_UNAVAILABLE', 'The account service is temporarily unavailable. Try again.', { retry_safe: true });
    }
    if (!user?.id || !user?.email) throw new McpQrError(401, 'AUTH_REQUIRED', 'Sign in to authorize GlyphLock.');
    if (operation !== connectionStatus) await requireMediaAccess(base44, user);
    if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) throw new McpQrError(415, 'JSON_REQUIRED', 'Send application/json.');
    const max = operation === uploadArtwork ? Math.ceil(UPLOAD_LIMIT / 3) * 4 + 4096 : 8192;
    if (Number(req.headers.get('content-length')) > max) throw new McpQrError(413, 'BODY_TOO_LARGE', 'Request exceeds the supported limit.');
    const bytes = await readBoundedBytes(req.body, max);
    let body;
    try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { invalid('A valid JSON object is required.'); }
    return Response.json(await operation({ ...dependencies, base44, user, appId }, body), { headers });
  } catch (error) {
    if (error instanceof McpQrError) return Response.json({ ok: false, code: error.code, error: error.message, ...error.details }, { status: error.status, headers });
    return Response.json({ ok: false, code: 'MEDIA_OPERATION_FAILED', error: 'GlyphLock could not complete this media operation. Retry or check the service status.' }, { status: 502, headers });
  }
}
