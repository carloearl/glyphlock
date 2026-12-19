import test from 'node:test';
import assert from 'node:assert/strict';
import {
  connectionManagerError, createClientInstallUrl, createVerificationPrompt, mergeConnectionSnapshot,
  normalizeConnectionAttempt, normalizeConnectionManager, normalizeVerificationStart,
} from './aiConnectionCenter.js';

const ENDPOINT = 'https://glyphlock.io/api/mcp';
const CODE = 'ab'.repeat(32);
const access = { paused: false, scope: 'account_media_tools', native_oauth_revoked: false };
const attempt = {
  challenge_id: 'check-1', client_label: 'ChatGPT', state: 'pending',
  created_at: '2026-12-18T12:00:00Z', expires_at: '2026-12-18T12:10:00Z', verified_at: null,
  provider_identity: 'unverified', transport_attested: false, proof_kind: 'authenticated_tool_call',
};
const response = { ok: true, media_access: access, attempts: [attempt] };

test('documented client handoffs carry only the validated endpoint and correct client configuration', () => {
  assert.equal(createClientInstallUrl('chatgpt', ENDPOINT), 'https://chatgpt.com/plugins');
  const claude = new URL(createClientInstallUrl('claude', ENDPOINT));
  assert.equal(claude.origin, 'https://claude.ai');
  assert.equal(claude.pathname, '/customize/connectors');
  assert.equal(claude.searchParams.get('modal'), 'add-custom-connector');
  assert.equal(claude.searchParams.get('connectorName'), 'GlyphLock');
  assert.equal(claude.searchParams.get('connectorUrl'), ENDPOINT);
  const cursor = new URL(createClientInstallUrl('cursor', ENDPOINT));
  assert.equal(cursor.protocol, 'cursor:');
  assert.equal(cursor.hostname, 'anysphere.cursor-deeplink');
  assert.equal(cursor.pathname, '/mcp/install');
  assert.deepEqual(JSON.parse(atob(cursor.searchParams.get('config'))), { url: ENDPOINT });
  assert.equal(createClientInstallUrl('unknown', ENDPOINT), null);
});

test('unsafe or incomplete endpoints cannot produce install links for any client', () => {
  for (const value of [null, '', '/api/mcp', 'http://glyphlock.io/api/mcp', 'javascript:alert(1)',
    'https://user:password@glyphlock.io/api/mcp', `${ENDPOINT}?token=secret`, `${ENDPOINT}#fragment`,
    'https://glyphlock.io/api/\nmcp', 'https:\\glyphlock.io\\api\\mcp']) {
    for (const client of ['chatgpt', 'claude', 'cursor']) assert.equal(createClientInstallUrl(client, value), null);
  }
});

test('tool-check projection rejects provider identity claims and invalid verification records', () => {
  const pending = normalizeConnectionAttempt(attempt);
  assert.equal(pending.state, 'pending');
  assert.equal(pending.providerIdentity, 'unverified');
  assert.equal(pending.transportAttested, false);
  for (const change of [{ provider_identity: 'verified' }, { transport_attested: true }, { proof_kind: 'clicked_launch' },
    { state: 'connected' }, { state: 'verified', verified_at: null }, { expires_at: 'never' }]) {
    assert.equal(normalizeConnectionAttempt({ ...attempt, ...change }), null);
  }
  assert.equal(normalizeConnectionAttempt({ ...attempt, state: 'verified', verified_at: '2026-12-18T12:01:00Z' }).state, 'verified');
});

test('manager status fails closed on missing policy, forged grants, and malformed check records', () => {
  assert.equal(normalizeConnectionManager({ data: response }).mediaAccess.paused, false);
  for (const value of [null, {}, { ...response, ok: false }, { ...response, media_access: null },
    { ...response, media_access: { ...access, paused: 'false' } },
    { ...response, media_access: { ...access, native_oauth_revoked: true } },
    { ...response, attempts: [{ ...attempt, transport_attested: true }] },
    { ...response, attempt: { challenge_id: 'fake' } }]) {
    assert.throws(() => normalizeConnectionManager(value), { code: 'INVALID_CONNECTION_RESPONSE' });
  }
});

test('temporary verification prompt requires the exact tool and a one-time 64-character code', () => {
  const started = normalizeVerificationStart({ ok: true, media_access: access, attempt, challenge_code: CODE, verify_tool: 'invoke_glyphlock_verify_connection' });
  const prompt = createVerificationPrompt(started.attempt, started.challengeCode);
  assert.match(prompt, /^Use the GlyphLock invoke_glyphlock_verify_connection tool with these exact arguments:/);
  assert.match(prompt, /"challenge_id": "check-1"/);
  assert.ok(prompt.includes(CODE));
  assert.equal('challengeCode' in normalizeConnectionManager(response), false);
  assert.equal(createVerificationPrompt(started.attempt, 'bad'), null);
  for (const change of [{ challenge_code: 'a'.repeat(63) }, { verify_tool: 'other_tool' }, { verify_tool: 'glyphlock_verify_connection' },
    { ok: false, code: 'CONTROL_AUDIT_FAILED', audit_recorded: false },
    { attempt: { ...attempt, state: 'verified', verified_at: '2026-12-18T12:01:00Z' } }]) {
    assert.throws(() => normalizeVerificationStart({ ok: true, media_access: access, attempt, challenge_code: CODE, verify_tool: 'invoke_glyphlock_verify_connection', ...change }));
  }
});

test('policy updates preserve history and reflect observed pause outcomes including partial audit failure', () => {
  const previous = mergeConnectionSnapshot(null, normalizeConnectionManager(response));
  const partial = normalizeConnectionManager({ ok: false, code: 'CONTROL_AUDIT_FAILED', audit_recorded: false, media_access: { ...access, paused: true } });
  const paused = mergeConnectionSnapshot(previous, partial);
  assert.equal(paused.mediaAccess.paused, true);
  assert.equal(paused.attempts.length, 1);
  assert.equal(partial.partial, true);
  const unfinished = normalizeConnectionManager({ ok: true, media_access: { ...access, paused: true }, resume_incomplete: true });
  assert.equal(unfinished.resumeIncomplete, true);
  assert.equal(unfinished.mediaAccess.paused, true);
  const concurrent = normalizeConnectionManager({ ok: true, media_access: { ...access, paused: true }, concurrent_pause: true });
  assert.equal(concurrent.concurrentPause, true);
  assert.equal(concurrent.mediaAccess.paused, true);
});

test('verified server response replaces its pending check without creating a new client identity', () => {
  const previous = mergeConnectionSnapshot(null, normalizeConnectionManager(response));
  const updated = normalizeConnectionManager({ ok: true, media_access: access, attempt: { ...attempt, state: 'verified', verified_at: '2026-12-18T12:01:00Z' } });
  const merged = mergeConnectionSnapshot(previous, updated);
  assert.equal(merged.attempts.length, 1);
  assert.equal(merged.attempts[0].state, 'verified');
  assert.equal(merged.attempts[0].providerIdentity, 'unverified');
  assert.equal(merged.attempts[0].transportAttested, false);
});

test('blocked access and unavailable policy errors never imply successful Resume or expose backend details', () => {
  assert.match(connectionManagerError({ response: { status: 403, data: { code: 'MEDIA_TOOLS_PAUSED' } } }), /paused/);
  assert.match(connectionManagerError({ response: { status: 503, data: { code: 'MEDIA_ACCESS_UNAVAILABLE' } } }), /remain blocked/);
  assert.match(connectionManagerError({ response: { status: 404, data: { code: 'CHECK_NOT_FOUND' } } }), /Start a new check/);
  assert.equal(connectionManagerError({ message: 'Bearer secret-token' }).includes('secret-token'), false);
});
