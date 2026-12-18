import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCursorMcpConfig, getMcpStatusError, normalizeMcpStatus, validateMcpEndpoint,
} from './aiConnections.js';

const endpoint = 'https://glyphlock.io/api/mcp';
const readyStatus = {
  ok: true,
  version: '1',
  transport: 'streamable-http',
  authentication: 'oauth',
  authenticated: true,
  endpoint,
  release_status: 'configured',
  setup_required: false,
  oauth_discovery_verified: true,
  capabilities: [{ name: 'glyphlock_status', title: 'Check service', description: 'Check service availability.' }],
  limits: { upload_bytes: 10485760, qr_min_safety_score: 65 },
};

test('service readiness requires all OAuth checks, without hiding a known endpoint', () => {
  assert.equal(normalizeMcpStatus({ data: readyStatus }).configured, true);
  for (const change of [
    { release_status: 'setup_required' },
    { setup_required: true },
    { oauth_discovery_verified: false },
    { oauth_discovery_verified: undefined },
  ]) {
    const service = normalizeMcpStatus({ ...readyStatus, ...change });
    assert.equal(service.configured, false);
    assert.equal(service.endpoint, endpoint);
  }
});

test('missing or unsafe endpoints cannot produce a ready status or client configuration', () => {
  for (const value of [
    null, '', '/api/mcp', 'http://glyphlock.io/api/mcp', 'javascript:alert(1)',
    'https://user:secret@glyphlock.io/api/mcp', 'https://glyphlock.io/api/mcp?token=secret',
    'https://glyphlock.io/api/mcp#secret',
  ]) {
    assert.equal(validateMcpEndpoint(value), null);
    assert.equal(createCursorMcpConfig(value), null);
    const service = normalizeMcpStatus({ ...readyStatus, endpoint: value });
    assert.equal(service.configured, false);
    assert.equal(service.endpoint, null);
  }
});

test('unauthenticated and incompatible responses fail closed', () => {
  for (const response of [null, {}, { ...readyStatus, ok: false }, { ...readyStatus, authenticated: false }]) {
    assert.throws(() => normalizeMcpStatus(response));
  }
  for (const change of [{ version: '2' }, { authentication: 'none' }, { transport: 'sse' }]) {
    assert.throws(() => normalizeMcpStatus({ ...readyStatus, ...change }), { code: 'unsupported_status' });
  }
});

test('status projection excludes user identity and ignores malformed capabilities or limits', () => {
  const service = normalizeMcpStatus({
    ...readyStatus,
    user: { id: 'private-user-id' },
    capabilities: [null, { name: 'bad', title: 4 }, ...readyStatus.capabilities],
    limits: { upload_bytes: -1, qr_min_safety_score: 500 },
  });
  assert.equal('user' in service, false);
  assert.deepEqual(service.capabilities, readyStatus.capabilities);
  assert.deepEqual(service.limits, { uploadBytes: null, qrSafetyScore: null });
});

test('client configuration contains only the verified URL, with no token or authentication headers', () => {
  assert.deepEqual(JSON.parse(createCursorMcpConfig(endpoint)), {
    mcpServers: { glyphlock: { url: endpoint } },
  });
});

test('service errors distinguish sign-in, permissions, and unavailable deployment without echoing payloads', () => {
  assert.equal(getMcpStatusError({ response: { status: 401 } }).code, 'auth_required');
  assert.equal(getMcpStatusError({ response: { status: 403 } }).code, 'access_denied');
  assert.equal(getMcpStatusError({ response: { status: 404 } }).code, 'unavailable');
  assert.equal(getMcpStatusError({ code: 'unsupported_status' }).code, 'invalid_status');
  assert.equal(getMcpStatusError({ message: 'token=private-value' }).message.includes('private-value'), false);
});
