import { manageApproval } from './mcpApproval.js';
import { McpQrError, readBoundedBytes } from './mcpQrPolicy.js';

export const CONNECTION_CHECK_TTL_MS = 10 * 60 * 1000;
const MAX_RECENT_STARTS = 5;
const MAX_RESUME_RECORDS = 100;
const STATES = new Set(['pending', 'verified', 'expired', 'cancelled']);
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const idOk = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(value);
const codeOk = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const iso = (now) => new Date(now()).toISOString();

function fail(status, code, message, details) { throw new McpQrError(status, code, message, details); }
function assertUser(user) {
  if (!user?.id || !user?.email) fail(401, 'AUTH_REQUIRED', 'Sign in to manage your GlyphLock connections.');
}
function exactKeys(body, keys) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !keys.includes(key))) {
    fail(400, 'INVALID_INPUT', 'The request contains unsupported fields.');
  }
}
function databaseFailure() {
  return new McpQrError(503, 'CONNECTION_SERVICE_UNAVAILABLE', 'GlyphLock could not check the account connection records. Retry later.');
}

async function challengeHash(code) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function constantTimeEqual(left, right) {
  if (!codeOk(left) || !codeOk(right)) return false;
  let mismatch = 0;
  for (let i = 0; i < 64; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

export function projectConnectionAttempt(record, now = Date.now) {
  const expires = Date.parse(record?.expires_at || '');
  const created = Date.parse(record?.created_at || '');
  if (!record || !idOk(record.id) || !STATES.has(record.state) || !Number.isFinite(expires)
    || !Number.isFinite(created) || expires <= created || typeof record.client_label !== 'string') throw databaseFailure();
  const verified = Date.parse(record.verified_at || '');
  if (record.state === 'verified' && (!Number.isFinite(verified) || verified < created || verified >= expires)) throw databaseFailure();
  return {
    challenge_id: record.id,
    client_label: record.client_label.slice(0, 80),
    state: record.state === 'pending' && expires <= now() ? 'expired' : record.state,
    created_at: record.created_at,
    expires_at: record.expires_at,
    verified_at: record.state === 'verified' ? record.verified_at || null : null,
    provider_identity: 'unverified',
    transport_attested: false,
    proof_kind: 'authenticated_tool_call',
  };
}

async function ownedAttempt(base44, user, id) {
  if (!idOk(id)) fail(400, 'INVALID_INPUT', 'A valid challenge_id is required.');
  let record;
  try { record = await base44.asServiceRole.entities.AIConnectionAttempt.get(id); } catch (error) {
    if (Number(error?.status || error?.response?.status) === 404) fail(404, 'CHECK_NOT_FOUND', 'The setup check was not found in your account.');
    throw databaseFailure();
  }
  if (!record || record.owner_user_id !== user.id) fail(404, 'CHECK_NOT_FOUND', 'The setup check was not found in your account.');
  return record;
}

async function pauseSnapshot(base44, user, limit) {
  assertUser(user);
  let rows;
  try {
    rows = await base44.asServiceRole.entities.AIMediaAccessPause.filter(
      { owner_user_id: user.id, state: { $ne: 'resumed' } }, '-created_date', limit,
    );
  } catch { throw new McpQrError(503, 'MEDIA_ACCESS_UNAVAILABLE', 'The account’s media-tool access could not be checked. AI tools remain blocked until it can be checked.', { retry_safe: true }); }
  if (!Array.isArray(rows) || rows.some((row) => row.owner_user_id !== user.id || row.state !== 'paused' || !idOk(row.id))) {
    throw new McpQrError(503, 'MEDIA_ACCESS_UNAVAILABLE', 'The account’s media-tool access records could not be verified. AI tools remain blocked.', { retry_safe: true });
  }
  return rows;
}

export async function mediaAccessStatus(base44, user) {
  const active = await pauseSnapshot(base44, user, 1);
  return { paused: active.length > 0, scope: 'account_media_tools', native_oauth_revoked: false };
}

export async function requireMediaAccess(base44, user) {
  const access = await mediaAccessStatus(base44, user);
  if (access.paused) fail(403, 'MEDIA_TOOLS_PAUSED', 'AI tools are paused for this GlyphLock account. Resume them in AI Connections.', { media_access: access });
  return access;
}

async function audit(base44, user, action, recordId, metadata = {}) {
  // No plaintext code, code hash, auth token, provider identity claim, or
  // transport-origin claim enters the audit log. This append-only audit is
  // admin-readable; the broader venue-role SystemAuditLog is not private.
  await base44.asServiceRole.entities.GlyphLockWriteAudit.create({
    event_id: crypto.randomUUID(),
    action,
    entity_name: action.startsWith('setup_check_') ? 'AIConnectionAttempt' : 'AIMediaAccessPause',
    record_id: recordId || '',
    operation: action === 'setup_check_started' || action === 'account_media_tools_paused' ? 'create' : 'update',
    description: action,
    actor_email: user.email,
    actor_role: user.role || 'user',
    scope_type: 'USER_PRIVATE',
    owner_ref: user.id,
    result: 'allowed',
    created_at: new Date().toISOString(),
    metadata: { action, ...metadata },
  });
}

async function listAttempts(base44, user, now) {
  let records;
  try { records = await base44.asServiceRole.entities.AIConnectionAttempt.filter({ owner_user_id: user.id }, '-created_date', 20); } catch { throw databaseFailure(); }
  if (!Array.isArray(records) || records.some((record) => record.owner_user_id !== user.id)) throw databaseFailure();
  return records.map((record) => projectConnectionAttempt(record, now));
}

async function startCheck(base44, user, body, now) {
  exactKeys(body, ['action', 'client_label']);
  if (typeof body.client_label !== 'string' || !body.client_label.trim() || body.client_label.length > 80 || /[\u0000-\u001f\u007f]/.test(body.client_label)) {
    fail(400, 'INVALID_INPUT', 'client_label must contain 1 to 80 display characters.');
  }
  const access = await mediaAccessStatus(base44, user);
  const startedAt = now();
  let recent;
  try {
    recent = await base44.asServiceRole.entities.AIConnectionAttempt.filter({
      owner_user_id: user.id, created_at: { $gte: new Date(startedAt - CONNECTION_CHECK_TTL_MS).toISOString() },
    }, '-created_date', MAX_RECENT_STARTS);
  } catch { throw databaseFailure(); }
  if (!Array.isArray(recent)) throw databaseFailure();
  if (recent.length >= MAX_RECENT_STARTS) fail(429, 'CHECK_RATE_LIMITED', 'Wait before starting another setup check. At most five checks may be started in ten minutes.');
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const code = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const record = await base44.asServiceRole.entities.AIConnectionAttempt.create({
    owner_user_id: user.id,
    client_label: body.client_label.trim(),
    challenge_hash: await challengeHash(code),
    state: 'pending', created_at: new Date(startedAt).toISOString(), expires_at: new Date(startedAt + CONNECTION_CHECK_TTL_MS).toISOString(),
  });
  await audit(base44, user, 'setup_check_started', record.id);
  return {
    ok: true, attempt: projectConnectionAttempt(record, now), challenge_code: code,
    verify_tool: 'invoke_glyphlock_verify_connection', media_access: access,
  };
}

async function cancelCheck(base44, user, body, now) {
  exactKeys(body, ['action', 'challenge_id']);
  const access = await mediaAccessStatus(base44, user);
  let record = await ownedAttempt(base44, user, body.challenge_id);
  const projected = projectConnectionAttempt(record, now);
  if (projected.state === 'verified') fail(409, 'CHECK_ALREADY_VERIFIED', 'This check already recorded an authenticated tool call. Cancelling a check does not revoke OAuth access.', { attempt: projected });
  if (projected.state !== 'pending') return { ok: true, attempt: projected, media_access: access, replayed: true };
  await audit(base44, user, 'setup_check_cancellation_requested', record.id);
  await base44.asServiceRole.entities.AIConnectionAttempt.updateMany({ id: record.id, owner_user_id: user.id, state: 'pending' }, {
    $set: { state: 'cancelled', cancelled_at: iso(now) },
  });
  record = await ownedAttempt(base44, user, record.id);
  const attempt = projectConnectionAttempt(record, now);
  if (attempt.state === 'verified') fail(409, 'CHECK_ALREADY_VERIFIED', 'The check was confirmed before cancellation completed.', { attempt });
  return { ok: true, attempt, media_access: access };
}

async function setAccess(base44, user, body, now) {
  exactKeys(body, ['action', 'paused']);
  if (typeof body.paused !== 'boolean') fail(400, 'INVALID_INPUT', 'paused must be true or false.');
  if (body.paused) {
    // Always add a fresh record. A concurrent Resume may have snapshotted old
    // records; this new pause must not be cleared by that earlier snapshot.
    const pause = await base44.asServiceRole.entities.AIMediaAccessPause.create({ owner_user_id: user.id, state: 'paused', paused_at: iso(now) });
    let audited = true;
    try { await audit(base44, user, 'account_media_tools_paused', pause.id); } catch { audited = false; }
    const mediaAccess = await mediaAccessStatus(base44, user);
    return {
      ok: audited, media_access: mediaAccess, audit_recorded: audited,
      ...(!audited ? { code: 'CONTROL_AUDIT_FAILED', error: 'The access change was saved, but its audit could not be recorded. The displayed access state is the observed current state.', retry_safe: false } : {}),
    };
  }
  // A list is a snapshot, not a lock. Clear only its exact IDs; a newly added
  // pause is never touched. Single-ID updateMany rechecks conditions at write
  // time; general query updateMany is not a transaction and is not used here.
  const observed = await pauseSnapshot(base44, user, MAX_RESUME_RECORDS + 1);
  const snapshot = observed.slice(0, MAX_RESUME_RECORDS);
  const moreRecords = observed.length > MAX_RESUME_RECORDS;
  await audit(base44, user, 'account_media_tools_resume_requested', '', { pause_record_count: snapshot.length });
  const resumedAt = iso(now);
  for (const row of snapshot) {
    const result = await base44.asServiceRole.entities.AIMediaAccessPause.updateMany({ id: row.id, owner_user_id: user.id, state: 'paused' }, {
      $set: { state: 'resumed', resumed_at: resumedAt },
    });
    if (result?.updated !== 0 && result?.updated !== 1) throw databaseFailure();
  }
  const mediaAccess = await mediaAccessStatus(base44, user);
  return {
    ok: true, media_access: mediaAccess, audit_recorded: true,
    ...(mediaAccess.paused ? (moreRecords
      ? { resume_incomplete: true, message: 'Some pause records remain. AI tools stay paused; select Resume again to continue.' }
      : { concurrent_pause: true, message: 'Another pause is still active. AI tools remain paused.' }) : {}),
  };
}

export async function runConnectionManager({ base44, user, now = Date.now }, body) {
  assertUser(user);
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'INVALID_INPUT', 'A JSON object is required.');
  if (body.action === 'approve_once' || body.action === 'cancel_approval') {
    if (body.action === 'approve_once') await requireMediaAccess(base44, user);
    return manageApproval(base44,user,body,now);
  }
  if (body.action === 'start') return startCheck(base44, user, body, now);
  if (body.action === 'cancel') return cancelCheck(base44, user, body, now);
  if (body.action === 'set_access') return setAccess(base44, user, body, now);
  if (body.action !== 'status' && body.action !== 'list') fail(400, 'INVALID_INPUT', 'Choose a supported connection action.');
  exactKeys(body, body.action === 'status' ? ['action', 'challenge_id'] : ['action']);
  const access = await mediaAccessStatus(base44, user);
  const attempts = await listAttempts(base44, user, now);
  const record = body.challenge_id === undefined ? null : await ownedAttempt(base44, user, body.challenge_id);
  return { ok: true, media_access: access, attempts, ...(record ? { attempt: projectConnectionAttempt(record, now) } : {}) };
}

export async function verifyConnection({ base44, user, now = Date.now }, body) {
  assertUser(user);
  exactKeys(body, ['challenge_id', 'challenge_code']);
  if (!idOk(body.challenge_id) || !codeOk(body.challenge_code)) fail(400, 'INVALID_INPUT', 'Supply the challenge_id and 64-character challenge_code from AI Connections.');
  const access = await mediaAccessStatus(base44, user); // paused is allowed; lookup failure is explicit
  let record = await ownedAttempt(base44, user, body.challenge_id);
  const suppliedHash = await challengeHash(body.challenge_code);
  if (!constantTimeEqual(suppliedHash, record.challenge_hash)) fail(403, 'INVALID_CHALLENGE', 'The setup-check code is invalid.');
  let attempt = projectConnectionAttempt(record, now);
  if (attempt.state === 'verified') return { ok: true, attempt, media_access: access, replayed: true };
  if (attempt.state === 'expired') fail(410, 'CHECK_EXPIRED', 'This setup check expired. Start a new check in AI Connections.', { attempt });
  if (attempt.state === 'cancelled') fail(409, 'CHECK_CANCELLED', 'This setup check was cancelled.', { attempt });
  await audit(base44, user, 'setup_check_verification_requested', record.id);
  const verifiedAt = iso(now);
  // Plain single id is required for Base44's conditional write guarantee.
  const result = await base44.asServiceRole.entities.AIConnectionAttempt.updateMany({
    id: record.id, owner_user_id: user.id, state: 'pending', challenge_hash: suppliedHash,
    expires_at: { $gt: verifiedAt },
  }, { $set: { state: 'verified', verified_at: verifiedAt } });
  if (result?.updated !== 0 && result?.updated !== 1) throw databaseFailure();
  record = await ownedAttempt(base44, user, record.id);
  attempt = projectConnectionAttempt(record, now);
  if (attempt.state === 'expired') fail(410, 'CHECK_EXPIRED', 'The setup check expired before confirmation completed.', { attempt });
  if (attempt.state !== 'verified') fail(409, 'CHECK_NOT_CONFIRMED', 'The check changed before it could be confirmed.', { attempt });
  return {
    ok: true, attempt, media_access: access, replayed: result.updated === 0,
    message: 'An authenticated GlyphLock function call confirmed this check. The client label is self-selected; provider identity and MCP transport are not attested.',
  };
}

export function createConnectionHandler({ createClientFromRequest, verify = false, now = Date.now }) {
  return async (req) => {
    if (req.method !== 'POST') return Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Use POST.' }, { status: 405, headers: { ...HEADERS, Allow: 'POST' } });
    try {
      const base44 = createClientFromRequest(req);
      let user;
      try { user = await base44.auth.me(); } catch (error) {
        const status = Number(error?.status || error?.response?.status);
        if (status === 401 || status === 403) fail(401, 'AUTH_REQUIRED', 'Sign in to authorize GlyphLock.');
        throw new McpQrError(503, 'AUTH_SERVICE_UNAVAILABLE', 'GlyphLock could not verify the session. Retry later.', { retry_safe: true });
      }
      assertUser(user);
      if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) fail(415, 'JSON_REQUIRED', 'Send application/json.');
      const bytes = await readBoundedBytes(req.body, 4096);
      let body;
      try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { fail(400, 'INVALID_JSON', 'Send a valid UTF-8 JSON object.'); }
      const output = await (verify ? verifyConnection : runConnectionManager)({ base44, user, now }, body);
      return Response.json(output, { headers: HEADERS });
    } catch (error) {
      if (error instanceof McpQrError) return Response.json({ ok: false, code: error.code, error: error.message, ...error.details }, { status: error.status, headers: HEADERS });
      return Response.json({ ok: false, code: 'CONNECTION_OPERATION_FAILED', error: 'The connection operation could not be confirmed. Check its current state before repeating a change.' }, { status: 503, headers: HEADERS });
    }
  };
}
