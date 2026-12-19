import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { fetchMcpFinalizationArtwork } from '../base44/shared/mcpMediaFinalization.js';
import {
  MCP_ENDPOINT, validateUpload, validateInteractiveInput, uploadArtwork, listImages,
  createInteractiveImage, checkNativeOAuth, connectionStatus, runMediaHandler,
} from '../base44/shared/mcpMediaService.js';

const appId = '697a087fb354faebb72df54b';
const user = { id: 'owner-1', email: 'owner@example.com', role: 'user' };
const imageUrl = `https://media.base44.com/images/public/${appId}/test.png`;
const fixture = new PNG({ width: 10, height: 10 }); fixture.data.fill(255);
const png = PNG.sync.write(fixture);
const uploadBody = { name: 'Public artwork', mime_type: 'image/png', content_base64: png.toString('base64') };

function fakeService({ foreign = false, failAudit = false } = {}) {
  let image = { id: 'image-1', name: 'Artwork', created_by_id: foreign ? 'another-owner' : user.id,
    owner_id: user.id, ownerEmail: user.email, fileUrl: imageUrl, status: 'draft', published: false, archived: false,
    hotspots: [], width: 10, height: 10 };
  const calls = []; const shares = [];
  const base44 = {
    auth: { me: async () => user },
    integrations: { Core: { UploadPublicFile: async ({ file }) => {
      calls.push(['upload', file.type, file.size]); return { file_url: imageUrl };
    } } },
    functions: { invoke: async (name, body) => {
      assert.equal(name, 'glyphlockWriteGateway'); calls.push([body.action, body]);
      if (body.action === 'interactive_image_create') image = { ...image, ...body.image };
      if (body.action === 'interactive_image_update') image = { ...image, hotspots: body.hotspots };
      if (body.action === 'interactive_image_finalize') {
        image = { ...image, published: body.published, status: 'active' };
        return { data: { ok: true, value: { image, hash: 'verified-by-gateway' } } };
      }
      return { data: { ok: true, value: image } };
    } },
    entities: {
      InteractiveImage: { get: async () => image, filter: async (query, sort, limit) => {
        calls.push(['list', query, sort, limit]); return [image, { ...image, id: 'foreign', created_by_id: 'foreign' }];
      } },
      InteractiveImageShare: {
        filter: async () => shares.filter((share) => share.is_active),
        create: async (data) => { const row = { ...data, id: 'share-1', created_by_id: user.id }; shares.push(row); calls.push(['share-create', { ...row }]); return row; },
        update: async (id, data) => { calls.push(['share-activate', id]); Object.assign(shares.find((share) => share.id === id), data); },
      },
    },
    asServiceRole: { entities: { AIMediaAccessPause: { filter: async () => [] }, GlyphLockWriteAudit: { create: async (data) => {
      calls.push(['audit', data]); if (failAudit) throw new Error('database unavailable'); return { id: 'audit-1' };
    } } } },
  };
  const context = { base44, user, appId, PNG, fetchImpl: async (url, options) => {
    assert.equal(url, imageUrl); assert.equal(options.redirect, 'error');
    calls.push(['fetch']); return new Response(png, { headers: { 'Content-Type': 'image/png' } });
  } };
  return { context, calls, shares, image: () => image };
}

test('upload validates byte content and dimensions instead of trusting MIME labels', () => {
  const value = validateUpload(uploadBody, PNG);
  assert.equal(value.width, 10); assert.equal(value.height, 10); assert.deepEqual(Buffer.from(value.bytes), png);
  assert.throws(() => validateUpload({ ...uploadBody, mime_type: 'image/jpeg' }, PNG), { code: 'INVALID_INPUT' });
  assert.throws(() => validateUpload({ ...uploadBody, content_base64: 'data:image/png;base64,abcd' }, PNG), { code: 'INVALID_INPUT' });
  assert.throws(() => validateUpload({ ...uploadBody, owner_id: 'someone-else' }, PNG), { code: 'INVALID_INPUT' });
  const bomb = Buffer.from(png); bomb.writeUInt32BE(100000, 16);
  assert.throws(() => validateUpload({ ...uploadBody, content_base64: bomb.toString('base64') }, PNG), { code: 'IMAGE_TOO_LARGE' });
});

test('upload records public artwork through the governed gateway and returns real record ID', async () => {
  const { context, calls } = fakeService();
  const result = await uploadArtwork(context, uploadBody);
  assert.equal(result.image_id, 'image-1'); assert.equal(result.published, false); assert.equal(result.public_file, true);
  assert.deepEqual(calls.map((item) => item[0]), ['upload', 'interactive_image_create']);
  assert.equal(calls[1][1].image.owner_id, undefined);
});

test('untrusted provider upload URL is rejected before the database write', async () => {
  const { context, calls } = fakeService();
  context.base44.integrations.Core.UploadPublicFile = async () => ({ file_url: 'http://127.0.0.1/private' });
  await assert.rejects(uploadArtwork(context, uploadBody), { code: 'UNTRUSTED_ARTWORK_URL' });
  assert.equal(calls.length, 0);
});

test('list operation uses authenticated creator ID and strips owner metadata', async () => {
  const { context, calls } = fakeService();
  const result = await listImages(context, { limit: 5 });
  assert.equal(calls[0][1].created_by_id, user.id); assert.equal(result.images.length, 1);
  assert.equal(result.images[0].ownerEmail, undefined);
  await assert.rejects(listImages(context, { owner_id: 'foreign' }), { code: 'INVALID_INPUT' });
});

test('interactive input rejects executable, private and non-HTTPS targets and implicit publication', () => {
  for (const target_url of ['javascript:alert(1)', 'https://localhost/', 'https://127.0.0.1/', 'http://example.com/', 'https://u:p@example.com/']) {
    assert.throws(() => validateInteractiveInput({ image_id: 'image-1', target_url }));
  }
  assert.throws(() => validateInteractiveInput({ image_id: 'image-1', target_url: 'https://example.com', publish: 'true' }));
  assert.equal(validateInteractiveInput({ image_id: 'image-1', target_url: 'https://example.com' }).publish, false);
});

test('another creator cannot be impersonated through editable owner fields', async () => {
  const { context, calls } = fakeService({ foreign: true });
  await assert.rejects(createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/' }), { code: 'IMAGE_NOT_FOUND' });
  assert.equal(calls.length, 0);
});

test('default action saves a full-image link draft without publishing or making a share', async () => {
  const { context, calls, image, shares } = fakeService();
  const result = await createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/' });
  assert.equal(result.saved, true); assert.equal(result.published, false); assert.equal(shares.length, 0);
  assert.deepEqual(calls.map((item) => item[0]), ['interactive_image_update']);
  assert.equal(image().hotspots[0].actionType, 'link'); assert.equal(image().hotspots[0].width, 100);
});

test('explicit publication finalizes through gateway and audits before activating a share', async () => {
  const { context, calls, shares } = fakeService();
  const body = { image_id: 'image-1', target_url: 'https://glyphlock.io/', publish: true };
  const result = await createInteractiveImage(context, body);
  assert.equal(result.published, true); assert.match(result.share_url, /^https:\/\/glyphlock\.io\/Share\?token=[a-f0-9]{32}$/);
  assert.deepEqual(calls.map((item) => item[0]), ['interactive_image_update', 'interactive_image_finalize', 'share-create', 'audit', 'share-activate']);
  assert.equal(calls[2][1].is_active, false); assert.equal(shares[0].is_active, true);
  assert.equal(calls[1][1].expected_file_url, imageUrl);
  assert.equal(JSON.stringify(calls[3]).includes(result.share_url.split('=')[1]), false);
  const retry = await createInteractiveImage(context, body);
  assert.equal(retry.share_url, result.share_url); assert.equal(shares.length, 1);
});

test('audit failure leaves share inactive and reports the actual partial result', async () => {
  const { context, calls, shares } = fakeService({ failAudit: true });
  await assert.rejects(createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/', publish: true }),
    (error) => error.code === 'SHARE_CREATION_FAILED' && error.details.finalized === true && error.details.share_created === false);
  assert.equal(shares[0].is_active, false); assert.equal(calls.some((call) => call[0] === 'share-activate'), false);
});

test('existing hotspots and finalized links cannot be silently overwritten', async () => {
  const { context, image } = fakeService();
  image().hotspots = [{ actionType: 'link', actionValue: 'https://existing.example.com/' }];
  await assert.rejects(createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/' }), { code: 'EXISTING_HOTSPOTS' });
  image().status = 'active';
  await assert.rejects(createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/' }), { code: 'FINALIZED_IMMUTABLE' });
});

test('public MCP response and an arbitrary 401 never become an OAuth-ready badge', async () => {
  assert.equal(await checkNativeOAuth(async () => new Response('{}')), false);
  assert.equal(await checkNativeOAuth(async () => new Response('', { status: 401 })), false);
  let calls = 0;
  assert.equal(await checkNativeOAuth(async () => { calls += 1; return new Response('', { status: 401,
    headers: { 'WWW-Authenticate': 'Bearer resource_metadata="https://attacker.example.com/metadata"' } }); }), false);
  assert.equal(calls, 1);
});

test('status checks protected resource metadata without forwarding user credentials', async () => {
  const fetchImpl = async (url, options) => {
    assert.equal(options.credentials, 'omit'); assert.equal(options.redirect, 'error');
    assert.equal(options.headers?.Authorization, undefined);
    if (url === MCP_ENDPOINT) return new Response('', { status: 401, headers: {
      'WWW-Authenticate': 'Bearer resource_metadata="https://glyphlock.io/.well-known/oauth-protected-resource/api/mcp"',
    } });
    return Response.json({ resource: MCP_ENDPOINT, authorization_servers: ['https://app.base44.com'] });
  };
  const status = await connectionStatus({ user, fetchImpl }, {});
  assert.equal(status.oauth_discovery_verified, true); assert.equal(status.setup_required, false);
  assert.equal(status.client_connection_verified, false); assert.deepEqual(status.user, { id: user.id });
});

test('handler rejects anonymous access, malformed bodies and invalid methods before operations', async () => {
  let operated = false;
  const operation = async () => { operated = true; return { ok: true }; };
  const anonymous = () => ({ auth: { me: async () => null } });
  const response = await runMediaHandler(new Request('https://example.com', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }), anonymous, operation, appId);
  assert.equal(response.status, 401); assert.equal(operated, false);
  const authenticated = () => ({ auth: { me: async () => user }, asServiceRole: { entities: { AIMediaAccessPause: { filter: async () => [] } } } });
  assert.equal((await runMediaHandler(new Request('https://example.com'), authenticated, operation, appId)).status, 405);
  assert.equal((await runMediaHandler(new Request('https://example.com', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }), authenticated, operation, appId)).status, 400);
  const failed = await runMediaHandler(new Request('https://example.com', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }), authenticated,
    async () => { throw new Error('Bearer private-secret'); }, appId);
  assert.equal(failed.status, 502); assert.equal((await failed.text()).includes('private-secret'), false);
});

test('header-only and truncated PNGs fail the upload validator before storage', () => {
  assert.throws(() => validateUpload({ ...uploadBody, content_base64: png.subarray(0, 33).toString('base64') }, PNG), { code: 'INVALID_PNG' });
  assert.throws(() => validateUpload({ ...uploadBody, content_base64: png.subarray(0, png.length - 3).toString('base64') }, PNG), { code: 'INVALID_PNG' });
});

test('URL normalization expansion cannot reach the gateway truncation boundary', () => {
  assert.throws(() => validateInteractiveInput({ image_id: 'image-1', target_url: `https://example.com/${'é'.repeat(400)}` }), { code: 'INVALID_INPUT' });
});

test('a truncated or changed persisted hotspot is never published', async () => {
  const { context, calls } = fakeService();
  context.base44.functions.invoke = async () => ({ data: { ok: true, value: { id: 'image-1', hotspots: [] } } });
  await assert.rejects(createInteractiveImage(context, { image_id: 'image-1', target_url: 'https://glyphlock.io/', publish: true }), { code: 'LINK_SAVE_UNCONFIRMED' });
  assert.equal(calls.length, 0);
});

test('authoritative finalization rejects a swapped URL and bounds the permitted fetch', async () => {
  let fetched = false;
  const fetchImpl = async (_url, options) => { fetched = true; assert.equal(options.redirect, 'error'); return new Response(png, { headers: { 'Content-Type': 'image/png' } }); };
  await assert.rejects(fetchMcpFinalizationArtwork('https://attacker.example.com/file', imageUrl, appId, fetchImpl), { code: 'IMAGE_CHANGED' });
  assert.equal(fetched, false);
  const result = await fetchMcpFinalizationArtwork(imageUrl, imageUrl, appId, fetchImpl);
  assert.deepEqual(Buffer.from(result.bytes), png);
  await assert.rejects(fetchMcpFinalizationArtwork(imageUrl, imageUrl, appId,
    async () => new Response('', { headers: { 'Content-Length': String(9 * 1024 * 1024) } })), { code: 'FILE_TOO_LARGE' });
});

test('lost registration acknowledgement is reported as unconfirmed, without automatic retry', async () => {
  const { context } = fakeService();
  context.base44.functions.invoke = async () => { throw new Error('request timed out after write'); };
  const result = await uploadArtwork(context, uploadBody);
  assert.equal(result.ok, false); assert.equal(result.uploaded, true); assert.equal(result.saved, null);
  assert.equal(result.record_saved, 'unconfirmed'); assert.equal(result.retry_safe, false);
});

test('OAuth readiness follows same-origin advertised metadata and standard fallback paths', async () => {
  const paths = [];
  const fetchImpl = async (url) => {
    paths.push(url);
    if (url === MCP_ENDPOINT) return new Response('', { status: 401 });
    if (url.endsWith('/api/mcp')) return new Response('', { status: 404 });
    return Response.json({ resource: MCP_ENDPOINT, authorization_servers: ['https://app.base44.com'] });
  };
  assert.equal(await checkNativeOAuth(fetchImpl), true);
  assert.deepEqual(paths, [MCP_ENDPOINT, 'https://glyphlock.io/.well-known/oauth-protected-resource/api/mcp', 'https://glyphlock.io/.well-known/oauth-protected-resource']);
  const advertised = async (url) => url === MCP_ENDPOINT
    ? new Response('', { status: 401, headers: { 'WWW-Authenticate': 'Bearer resource_metadata="https://glyphlock.io/api/native-resource-metadata"' } })
    : Response.json({ resource: MCP_ENDPOINT, authorization_servers: ['https://app.base44.com'] });
  assert.equal(await checkNativeOAuth(advertised), true);
});

test('authentication outages are not misreported as a request to sign in again', async () => {
  const response = await runMediaHandler(new Request('https://example.com', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    () => ({ auth: { me: async () => { throw { status: 429 }; } } }), async () => ({ ok: true }), appId);
  assert.equal(response.status, 503); assert.equal((await response.json()).code, 'AUTH_SERVICE_UNAVAILABLE');
});
