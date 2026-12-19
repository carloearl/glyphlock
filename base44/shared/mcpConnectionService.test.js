import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CONNECTION_CHECK_TTL_MS, createConnectionHandler, mediaAccessStatus, requireMediaAccess,
  runConnectionManager, verifyConnection,
} from './mcpConnectionService.js';
import { createMcpQrHandler } from './mcpQrRuntime.js';
import { connectionStatus, createInteractiveImage, listImages, runMediaHandler, uploadArtwork } from './mcpMediaService.js';

const USER = { id: 'owner1', email: 'owner@example.com' };
const OTHER = { id: 'owner2', email: 'other@example.com', role: 'admin' };
const APP = '697a087fb354faebb72df54b';
const copy = (value) => structuredClone(value);

function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (expected && typeof expected === 'object') {
      if ('$ne' in expected) return row[key] !== expected.$ne;
      if ('$gt' in expected) return row[key] > expected.$gt;
      if ('$gte' in expected) return row[key] >= expected.$gte;
    }
    return row[key] === expected;
  });
}

function fixture() {
  const state = { attempts: [], pauses: [], audits: [], updates: [], sequence: 0, time: Date.UTC(2026, 11, 18, 18), auditFailure: false, pauseLookupFailure: false, onAudit: null };
  function entity(rows, kind) {
    return {
      create: async (data) => {
        const row = { ...copy(data), id: `${kind}-${++state.sequence}`, created_date: new Date(state.time).toISOString() };
        rows.push(row); return copy(row);
      },
      get: async (id) => {
        const row = rows.find((item) => item.id === id);
        if (!row) throw { status: 404 };
        return copy(row);
      },
      filter: async (query, _sort, limit) => {
        if (kind === 'pause' && state.pauseLookupFailure) throw new Error('storage unavailable');
        return copy(rows.filter((row) => matches(row, query)).reverse().slice(0, limit));
      },
      updateMany: async (query, update) => {
        assert.equal(typeof query.id, 'string', 'conditional writes must name one plain ID');
        state.updates.push({ kind, query: copy(query), update: copy(update) });
        const row = rows.find((item) => matches(item, query));
        if (!row) return { success: true, updated: 0, has_more: false };
        Object.assign(row, copy(update.$set));
        return { success: true, updated: 1, has_more: false };
      },
    };
  }
  const E = {
    AIConnectionAttempt: entity(state.attempts, 'check'),
    AIMediaAccessPause: entity(state.pauses, 'pause'),
    GlyphLockWriteAudit: { create: async (data) => {
      if (state.auditFailure) throw new Error('audit unavailable');
      state.audits.push(copy(data));
      if (state.onAudit) await state.onAudit(data);
      return { id: `audit-${++state.sequence}` };
    } },
  };
  const base44 = { auth: { me: async () => USER }, asServiceRole: { entities: E } };
  const context = { base44, user: USER, now: () => state.time };
  const manager = (body, user = USER) => runConnectionManager({ ...context, user }, body);
  const verify = (body, user = USER) => verifyConnection({ ...context, user }, body);
  return { state, E, base44, context, manager, verify };
}

const request = (body) => new Request('https://glyphlock.io/api/function', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('start returns a random code once and persists only its hash with an owner and ten-minute expiry', async () => {
  const { manager, state } = fixture();
  const start = await manager({ action: 'start', client_label: 'ChatGPT' });
  assert.match(start.challenge_code, /^[a-f0-9]{64}$/);
  assert.equal(start.verify_tool, 'invoke_glyphlock_verify_connection');
  assert.equal(start.attempt.state, 'pending');
  assert.equal(Date.parse(start.attempt.expires_at) - Date.parse(start.attempt.created_at), CONNECTION_CHECK_TTL_MS);
  assert.equal(state.attempts[0].owner_user_id, USER.id);
  assert.notEqual(state.attempts[0].challenge_hash, start.challenge_code);
  assert.equal(state.attempts[0].challenge_code, undefined);
  const next = await manager({ action: 'start', client_label: 'ChatGPT' });
  assert.notEqual(next.challenge_code, start.challenge_code);
  const listed = await manager({ action: 'status', challenge_id: start.attempt.challenge_id });
  assert.equal(listed.attempts.length, 2);
  assert.equal(listed.attempt.challenge_id, start.attempt.challenge_id);
  assert.equal(JSON.stringify(listed).includes(state.attempts[0].challenge_hash), false);
  assert.equal(JSON.stringify(listed).includes(start.challenge_code), false);
  assert.equal(JSON.stringify(state.audits).includes(start.challenge_code), false);
  assert.equal(JSON.stringify(state.audits).includes(state.attempts[0].challenge_hash), false);
  assert.ok(state.audits.every((event) => event.scope_type === 'USER_PRIVATE' && event.owner_ref === USER.id));
  assert.ok(state.audits.every((event) => event.entity_name === 'AIConnectionAttempt' && event.result === 'allowed'));
});

test('cross-account reads, verification and cancellation remain forbidden for admins', async () => {
  const { manager, verify, state } = fixture();
  const check = await manager({ action: 'start', client_label: 'Claude' });
  const challenge_id = check.attempt.challenge_id;
  await assert.rejects(manager({ action: 'status', challenge_id }, OTHER), { status: 404 });
  await assert.rejects(manager({ action: 'cancel', challenge_id }, OTHER), { status: 404 });
  await assert.rejects(verify({ challenge_id, challenge_code: check.challenge_code }, OTHER), { status: 404 });
  assert.equal(state.attempts[0].state, 'pending');
  const list = await manager({ action: 'list' }, OTHER);
  assert.deepEqual(list.attempts, []);
});

test('verification rejects wrong codes and records an authenticated call without provider or transport claims', async () => {
  const { manager, verify, state } = fixture();
  const check = await manager({ action: 'start', client_label: 'ChatGPT' });
  const input = { challenge_id: check.attempt.challenge_id, challenge_code: check.challenge_code };
  await assert.rejects(verify({ ...input, challenge_code: '0'.repeat(64) }), { code: 'INVALID_CHALLENGE' });
  const result = await verify(input);
  assert.equal(result.attempt.state, 'verified');
  assert.equal(result.attempt.provider_identity, 'unverified');
  assert.equal(result.attempt.transport_attested, false);
  assert.equal(result.attempt.proof_kind, 'authenticated_tool_call');
  assert.equal(result.replayed, false);
  const originalVerifiedAt = result.attempt.verified_at;
  state.time += 20 * 60 * 1000;
  const retry = await verify(input);
  assert.equal(retry.replayed, true);
  assert.equal(retry.attempt.verified_at, originalVerifiedAt);
  assert.equal(state.updates.filter((update) => update.kind === 'check').length, 1);
});

test('simultaneous correct responses conditionally confirm once and the other response is an idempotent replay', async () => {
  const { manager, verify, state } = fixture();
  const check = await manager({ action: 'start', client_label: 'Cursor' });
  const input = { challenge_id: check.attempt.challenge_id, challenge_code: check.challenge_code };
  const results = await Promise.all([verify(input), verify(input)]);
  assert.deepEqual(results.map((result) => result.replayed).sort(), [false, true]);
  assert.ok(state.updates.every((update) => typeof update.query.id === 'string' && update.query.owner_user_id === USER.id));
});

test('expiry at the exact boundary and cancellation prevent later verification', async () => {
  const { manager, verify, state } = fixture();
  const check = await manager({ action: 'start', client_label: 'Other' });
  state.time += CONNECTION_CHECK_TTL_MS;
  await assert.rejects(verify({ challenge_id: check.attempt.challenge_id, challenge_code: check.challenge_code }), { code: 'CHECK_EXPIRED', status: 410 });
  assert.equal((await manager({ action: 'status', challenge_id: check.attempt.challenge_id })).attempt.state, 'expired');
  const current = await manager({ action: 'start', client_label: 'Other' });
  const cancelled = await manager({ action: 'cancel', challenge_id: current.attempt.challenge_id });
  assert.equal(cancelled.attempt.state, 'cancelled');
  await assert.rejects(verify({ challenge_id: current.attempt.challenge_id, challenge_code: current.challenge_code }), { code: 'CHECK_CANCELLED' });
});

test('a challenge that expires while audit is running cannot pass the conditional confirmation', async () => {
  const { manager, verify, state } = fixture();
  const check = await manager({ action: 'start', client_label: 'ChatGPT' });
  state.onAudit = (event) => { if (event.metadata.action === 'setup_check_verification_requested') state.time += CONNECTION_CHECK_TTL_MS; };
  await assert.rejects(verify({ challenge_id: check.attempt.challenge_id, challenge_code: check.challenge_code }), { code: 'CHECK_EXPIRED' });
  assert.equal(state.attempts[0].state, 'pending');
});

test('new checks are rate-limited and verification audit failure leaves the challenge unconfirmed', async () => {
  const { manager, verify, state } = fixture();
  let check;
  for (let index = 0; index < 5; index++) check = await manager({ action: 'start', client_label: 'ChatGPT' });
  await assert.rejects(manager({ action: 'start', client_label: 'ChatGPT' }), { status: 429, code: 'CHECK_RATE_LIMITED' });
  state.auditFailure = true;
  await assert.rejects(verify({ challenge_id: check.attempt.challenge_id, challenge_code: check.challenge_code }));
  assert.equal(state.attempts.at(-1).state, 'pending');
});

test('pause is account-wide, scoped to the caller, and does not revoke native OAuth', async () => {
  const { manager, base44 } = fixture();
  assert.equal((await mediaAccessStatus(base44, USER)).paused, false);
  const paused = await manager({ action: 'set_access', paused: true });
  assert.equal(paused.media_access.paused, true);
  assert.equal(paused.media_access.native_oauth_revoked, false);
  await assert.rejects(requireMediaAccess(base44, USER), { code: 'MEDIA_TOOLS_PAUSED' });
  assert.equal((await mediaAccessStatus(base44, OTHER)).paused, false);
  assert.equal((await manager({ action: 'set_access', paused: false })).media_access.paused, false);
});

test('resume clears only its snapshot and a concurrent new pause wins', async () => {
  const { manager, state } = fixture();
  await manager({ action: 'set_access', paused: true });
  state.onAudit = async (event) => {
    if (event.metadata.action === 'account_media_tools_resume_requested') {
      state.onAudit = null;
      await manager({ action: 'set_access', paused: true });
    }
  };
  const resumed = await manager({ action: 'set_access', paused: false });
  assert.equal(resumed.media_access.paused, true);
  assert.equal(resumed.concurrent_pause, true);
  assert.deepEqual(state.pauses.map((row) => row.state), ['resumed', 'paused']);
});

test('more than 100 active pause records can be resumed with successive bounded requests', async () => {
  const { manager, state } = fixture();
  for (let index = 0; index < 101; index++) await manager({ action: 'set_access', paused: true });
  const first = await manager({ action: 'set_access', paused: false });
  assert.equal(first.media_access.paused, true);
  assert.equal(first.resume_incomplete, true);
  assert.equal(first.concurrent_pause, undefined);
  assert.equal(state.pauses.filter((row) => row.state === 'paused').length, 1);
  assert.equal(state.updates.length, 100);
  const next = await manager({ action: 'set_access', paused: false });
  assert.equal(next.media_access.paused, false);
  assert.equal(next.resume_incomplete, undefined);
  assert.equal(state.pauses.filter((row) => row.state === 'paused').length, 0);
});

test('policy lookup fails closed and an audit outage cannot enable a paused account', async () => {
  const { manager, base44, state } = fixture();
  state.pauseLookupFailure = true;
  await assert.rejects(requireMediaAccess(base44, USER), { status: 503, code: 'MEDIA_ACCESS_UNAVAILABLE' });
  state.pauseLookupFailure = false;
  await manager({ action: 'set_access', paused: true });
  state.auditFailure = true;
  await assert.rejects(manager({ action: 'set_access', paused: false }));
  assert.equal((await mediaAccessStatus(base44, USER)).paused, true);
  const pausedAgain = await manager({ action: 'set_access', paused: true });
  assert.equal(pausedAgain.ok, false);
  assert.equal(pausedAgain.media_access.paused, true);
  assert.equal(pausedAgain.audit_recorded, false);
});

test('all six media handlers stop before reading, scanning, fetching, or writing while paused', async () => {
  const { manager, base44 } = fixture();
  await manager({ action: 'set_access', paused: true });
  for (const operation of [uploadArtwork, listImages, createInteractiveImage]) {
    const response = await runMediaHandler(request({}), () => base44, operation, APP);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, 'MEDIA_TOOLS_PAUSED');
  }
  for (const operation of ['generate', 'encode', 'decode']) {
    const handle = createMcpQrHandler({ operation, createClientFromRequest: () => base44, getAppId: () => APP });
    const response = await handle(request({}));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, 'MEDIA_TOOLS_PAUSED');
  }
});

test('service status, setup management, and verification still work while media is paused', async () => {
  const { manager, verify, base44 } = fixture();
  await manager({ action: 'set_access', paused: true });
  const started = await manager({ action: 'start', client_label: 'ChatGPT' });
  assert.equal((await verify({ challenge_id: started.attempt.challenge_id, challenge_code: started.challenge_code })).attempt.state, 'verified');
  const response = await runMediaHandler(request({}), () => base44, connectionStatus, APP, { fetchImpl: async () => new Response('', { status: 404 }) });
  assert.equal(response.status, 200);
});

test('management rejects caller ownership overrides, arbitrary client claims and unsupported fields', async () => {
  const { manager, verify } = fixture();
  await assert.rejects(manager({ action: 'start', client_label: 'ChatGPT', owner_user_id: OTHER.id }), { code: 'INVALID_INPUT' });
  await assert.rejects(manager({ action: 'set_access', paused: false, owner_user_id: OTHER.id }), { code: 'INVALID_INPUT' });
  await assert.rejects(verify({ challenge_id: 'check-1', challenge_code: 'a'.repeat(64), provider_verified: true }), { code: 'INVALID_INPUT' });
});

test('management and verification HTTP handlers authenticate, bound input and suppress provider errors', async () => {
  const { base44, context } = fixture();
  const handler = createConnectionHandler({ createClientFromRequest: () => base44, now: context.now });
  assert.equal((await handler(new Request('https://glyphlock.io/api/function'))).status, 405);
  base44.auth.me = async () => null;
  assert.equal((await handler(request({ action: 'list' }))).status, 401);
  base44.auth.me = async () => USER;
  assert.equal((await handler(request({ action: 'start', client_label: 'x'.repeat(5000) }))).status, 413);
  base44.auth.me = async () => { throw { status: 429, token: 'private-secret' }; };
  const unavailable = await handler(request({ action: 'list' }));
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.text()).includes('private-secret'), false);
});

test('the new lifecycle entities deny all direct client operations', async () => {
  for (const name of ['AIConnectionAttempt', 'AIMediaAccessPause']) {
    const schema = JSON.parse(await readFile(new URL(`../entities/${name}.jsonc`, import.meta.url), 'utf8'));
    assert.deepEqual(schema.rls, { create: false, read: false, update: false, delete: false });
  }
  const auditSchema = JSON.parse(await readFile(new URL('../entities/GlyphLockWriteAudit.jsonc', import.meta.url), 'utf8'));
  assert.deepEqual(auditSchema.rls.read, { user_condition: { role: 'admin' } });
});
