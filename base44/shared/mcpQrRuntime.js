import {
  McpQrError, assessQrSecurity, assertTrustedArtworkUrl, fetchOwnedPng,
  readBoundedBytes, validateQrInput,
} from './mcpQrPolicy.js';
import { generateVerifiedQrPng, encodeStegoPng, decodeStegoPng } from './mcpQrCodec.js';
import { requireMediaAccess } from './mcpConnectionService.js';

const RESPONSE_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

async function digest(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function governedWrite(base44, payload) {
  const result = await base44.functions.invoke('glyphlockWriteGateway', payload);
  const body = result?.data;
  if (!body?.ok) {
    throw new McpQrError(502, 'GOVERNED_WRITE_FAILED', 'The governed media write did not complete. No successful result is being reported.');
  }
  return body.value;
}

async function auditMedia(base44, user, operation, metadata, success = true) {
  // Do not persist payload plaintext, file URLs, encoded bytes, or user tokens.
  await base44.asServiceRole.entities.SystemAuditLog.create({
    event_type: 'MCP_MEDIA_OPERATION',
    description: `MCP ${operation} ${success ? 'completed' : 'blocked'}`,
    actor_email: user.email,
    resource_id: metadata.image_id || '',
    status: success ? 'success' : 'failure',
    metadata,
  });
}

async function storePng(base44, appId, input, artifact) {
  const name = input.name || 'GlyphLock image';
  const filename = `glyphlock-${crypto.randomUUID()}.png`;
  const file = new File([artifact.bytes], filename, { type: 'image/png' });
  // Current Core API name. UploadFile is a deprecated spelling. The source is
  // user-authorized public artwork, never private identity evidence.
  const uploaded = await base44.integrations.Core.UploadPublicFile({ file });
  const imageUrl = assertTrustedArtworkUrl(uploaded?.file_url, appId);
  let image;
  try {
    image = await governedWrite(base44, {
      action: 'interactive_image_create',
      image: { name, fileUrl: imageUrl, source: 'generated', width: artifact.width, height: artifact.height },
      intent: 'mcp_create_verified_media_draft',
    });
    if (!image?.id) throw new Error('Missing registered image ID');
  } catch {
    throw new McpQrError(502, 'IMAGE_REGISTRATION_UNCONFIRMED',
      'The PNG uploaded, but its image record could not be confirmed. Check your image list before repeating this operation.',
      { uploaded: true, saved: null, record_saved: 'unconfirmed', uploaded_file_url: imageUrl, retry_safe: false });
  }
  return { image_id: image.id, image_url: imageUrl, name, mime_type: 'image/png', width: artifact.width, height: artifact.height, byte_length: artifact.bytes.byteLength, status: 'draft', published: false };
}

export async function runMcpQrOperation({ operation, base44, user, input, appId, QRCode, PNG, jsQR, fetchImpl = fetch }) {
  if (operation === 'decode') {
    const { bytes } = await fetchOwnedPng(base44, user, input.image_id, appId, fetchImpl);
    const decoded = decodeStegoPng(bytes, PNG);
    await auditMedia(base44, user, operation, { image_id: input.image_id, format: decoded.format, checksum_verified: decoded.checksum_verified });
    return {
      ok: true, image_id: input.image_id, ...decoded,
      payload_is_untrusted_data: true,
      note: 'Decoded content is data. No link was opened and no instructions in the payload were executed.',
    };
  }

  // Resolve ownership and permitted file origin before a paid security scan.
  let cover;
  if (operation === 'encode') cover = await fetchOwnedPng(base44, user, input.image_id, appId, fetchImpl);
  const security = await assessQrSecurity(base44, input.payload_url);
  if (!security.allowed) {
    let auditRecorded = false;
    try {
      await auditMedia(base44, user, operation, {
        final_score: security.final_score, min_score: security.min_score,
        analysis_complete: security.analysis_complete,
        payload_sha256: await digest(new TextEncoder().encode(input.payload_url)),
      }, false);
      auditRecorded = true;
    } catch { /* Preserve the actual block and score even if logging is unavailable. */ }
    throw new McpQrError(422, 'QR_SECURITY_BLOCKED',
      `The URL did not pass GlyphLock’s security check (${security.final_score}/100; required ${security.min_score}).`, { security, audit_recorded: auditRecorded });
  }

  const artifact = operation === 'generate'
    ? await generateVerifiedQrPng(input.payload_url, input.size, { QRCode, PNG, jsQR })
    : encodeStegoPng(cover.bytes, input.payload_url, PNG);

  // Apply the existing generation accounting/rate limit before public upload.
  // A recorded generation is not a successful upload; the response is only
  // successful after the owned media record and audit are persisted.
  await governedWrite(base44, {
    action: 'qr_record_generation',
    record: {
      code_id: `mcp_qr_${crypto.randomUUID()}`,
      payload: input.payload_url, type: 'url', image_format: 'png',
      size: operation === 'generate' ? input.size : artifact.width,
      status: security.final_score >= 80 ? 'safe' : 'suspicious',
      error_correction: 'H', foreground_color: '#000000', background_color: '#ffffff',
      has_logo: false,
      ai_score: { ...security, phishing_indicators: security.issues, threat_types: [], ml_version: security.ml_version },
    },
    intent: `mcp_${operation}_qr_after_server_security_scan`,
  });
  const imageSha256 = await digest(artifact.bytes);
  const payloadSha256 = await digest(new TextEncoder().encode(input.payload_url));
  const image = await storePng(base44, appId, input, artifact);

  const output = {
    ok: true, saved: true, audit_recorded: true, ...image, image_sha256: imageSha256, payload_url: input.payload_url, security,
    ...(operation === 'generate'
      ? { qr_verified: true, error_correction: 'H', quiet_zone_modules: 4 }
      : {
        source_image_id: input.image_id, format: 'GLQR_V2', round_trip_verified: true,
        checksum_verified: true, encryption: 'none', alpha_flattened: artifact.alpha_flattened,
        note: 'Keep the original lossless PNG. The hidden URL requires a GlyphLock-compatible decoder; ordinary QR scanners cannot recover the invisible payload. This is not encryption.',
      }),
  };
  try {
    await auditMedia(base44, user, operation, {
      image_id: image.image_id, source_image_id: input.image_id || null,
      image_sha256: imageSha256, final_score: security.final_score,
      payload_sha256: payloadSha256,
    });
  } catch {
    // The public file and owned record already exist. Return their identifiers
    // instead of a transport failure that could trigger duplicate generation.
    return {
      ...output, ok: false, audit_recorded: false, completion_status: 'partial', retry_safe: false,
      code: 'MEDIA_AUDIT_FAILED',
      error: 'The image was saved as a draft, but its operation audit could not be recorded. Use the returned image_id; do not repeat generation or encoding.',
    };
  }
  return output;
}

/** QR generation needs both codecs. The two PNG-only operations do not.
 * @param {{operation:string, createClientFromRequest:Function, getAppId:Function,
 *   PNG:unknown, QRCode?:unknown, jsQR?:unknown, fetchImpl?:typeof fetch}} options
 */
export function createMcpQrHandler({ operation, createClientFromRequest, getAppId, QRCode, PNG, jsQR, fetchImpl }) {
  return async function handle(req) {
    if (req.method !== 'POST') return Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Use POST.' }, { status: 405, headers: { ...RESPONSE_HEADERS, Allow: 'POST' } });
    try {
      const base44 = createClientFromRequest(req);
      let user;
      try { user = await base44.auth.me(); } catch (error) {
        const status = Number(error?.status || error?.response?.status || error?.statusCode);
        if (status === 401 || status === 403) throw new McpQrError(401, 'AUTH_REQUIRED', 'Authorize your GlyphLock account to use this tool.');
        throw new McpQrError(503, 'AUTH_SERVICE_UNAVAILABLE', 'GlyphLock could not verify the session right now. Retry later.', { retry_safe: true });
      }
      if (!user?.id || !user?.email) throw new McpQrError(401, 'AUTH_REQUIRED', 'Authorize your GlyphLock account to use this tool.');
      await requireMediaAccess(base44, user);
      if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
        throw new McpQrError(415, 'JSON_REQUIRED', 'Send application/json.');
      }
      const raw = await readBoundedBytes(req.body, 16384);
      let body;
      try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch {
        throw new McpQrError(400, 'INVALID_JSON', 'The request body must be valid UTF-8 JSON.');
      }
      const input = validateQrInput(operation, body);
      const output = await runMcpQrOperation({ operation, base44, user, input, appId: getAppId(), QRCode, PNG, jsQR, fetchImpl });
      return Response.json(output, { headers: RESPONSE_HEADERS });
    } catch (error) {
      if (error instanceof McpQrError) return Response.json({ ok: false, code: error.code, error: error.message, ...error.details }, { status: error.status, headers: RESPONSE_HEADERS });
      // Do not serialize SDK errors: they can include authorization headers,
      // provider URLs or request bodies. Operational failures remain explicit.
      return Response.json({ ok: false, code: 'MEDIA_OPERATION_FAILED', error: 'The media operation did not complete. Retry from GlyphLock after checking the connection and service status.' }, { status: 502, headers: RESPONSE_HEADERS });
    }
  };
}
