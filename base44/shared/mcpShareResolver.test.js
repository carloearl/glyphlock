import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SHARED_HOTSPOTS, createInteractiveShareHandler,
  projectSharedImage, resolveInteractiveImageShare, safeSharedActionUrl, sanitizeSharedHotspots,
} from './mcpShareResolver.js';

const APP = '697a087fb354faebb72df54b';
const TOKEN = 'abcd1234'.repeat(4);
const NOW = Date.parse('2026-12-18T12:00:00.000Z');
const USER = { id: 'owner', email: 'owner@example.com' };
const ARTWORK = `https://media.base44.com/images/public/${APP}/artwork.png`;
const hotspot = { x: 0, y: 0, width: 100, height: 100, actionType: 'link', actionValue: 'https://glyphlock.io/', label: 'Open GlyphLock' };
const validImage = {
  id: 'image1', name: 'Artwork', fileUrl: ARTWORK, status: 'active', published: true, archived: false,
  created_by_id: USER.id, created_by: USER.email, ownerEmail: USER.email, owner_id: USER.id,
  immutableHash: 'private-evidence', asset_id: 'private-asset-id', hotspots: [hotspot],
};
const validShare = {
  id: 'share1', share_url: `/share/${TOKEN}`, interactive_image_id: validImage.id,
  share_mode: 'hosted', is_active: true, created_by_id: USER.id, created_by: USER.email,
};

function fixture({ share = validShare, image = validImage } = {}) {
  const calls = [];
  const base44 = {
    asServiceRole: { entities: {
      InteractiveImageShare: { filter: async (...args) => { calls.push(['share', ...args]); return share ? [share] : []; } },
      InteractiveImage: { get: async id => { calls.push(['image', id]); return image; } },
    } },
    auth: { me: async () => { throw new Error('Public token resolution must not authenticate.'); } },
  };
  return { base44, calls, appId: APP, now: NOW };
}

test('public resolution scopes one exact token and returns only display fields', async () => {
  const context = fixture();
  const result = await resolveInteractiveImageShare(context, { token: TOKEN });
  assert.deepEqual(context.calls[0], ['share', { share_url: `/share/${TOKEN}`, is_active: true, share_mode: 'hosted' }, '-created_date', 1]);
  assert.deepEqual(context.calls[1], ['image', 'image1']);
  assert.deepEqual(Object.keys(result.image).sort(), ['description', 'fileUrl', 'hotspots', 'name']);
  assert.equal(result.image.hotspots[0].actionType, 'openUrl');
  assert.equal(result.image.fileUrl, ARTWORK);
  const serialized = JSON.stringify(result);
  for (const privateValue of [USER.email, 'private-evidence', 'private-asset-id', TOKEN]) assert.equal(serialized.includes(privateValue), false);
});

test('legacy 16-character tokens still require the same lifecycle checks', async () => {
  const token = TOKEN.slice(0, 16);
  const context = fixture({ share: { ...validShare, share_url: `/share/${token}` } });
  assert.equal((await resolveInteractiveImageShare(context, { token })).ok, true);
  await assert.rejects(resolveInteractiveImageShare(fixture({
    share: { ...validShare, share_url: `/share/${token}`, is_active: false },
  }), { token }), { code: 'SHARE_UNAVAILABLE' });
});

test('image IDs, arbitrary filters, and malformed tokens never reach service-role reads', async () => {
  for (const body of [null, [], {}, { id: 'image1' }, { image_id: 'image1' }, { token: TOKEN, id: 'image1' },
    { token: { $ne: '' } }, { token: 'a'.repeat(24) }, { token: `../${TOKEN}` }, { token: ` ${TOKEN}` }]) {
    const context = fixture();
    await assert.rejects(resolveInteractiveImageShare(context, body), { code: 'INVALID_SHARE_TOKEN' });
    assert.equal(context.calls.length, 0);
  }
});

test('revoked, downloadable, mismatched, and absent share records cannot load an image', async () => {
  for (const share of [null, { ...validShare, is_active: false }, { ...validShare, is_active: 'true' },
    { ...validShare, share_mode: 'downloadable' }, { ...validShare, share_url: '/share/other' },
    { ...validShare, interactive_image_id: { $ne: '' } }]) {
    const context = fixture({ share });
    await assert.rejects(resolveInteractiveImageShare(context, { token: TOKEN }), { code: 'SHARE_UNAVAILABLE' });
    assert.equal(context.calls.length, 1);
  }
});

test('expiry is optional but present malformed, impossible, elapsed, and exact-boundary timestamps deny access', async () => {
  for (const expires_at of [undefined, null, '2026-12-18T12:00:01Z', '2026-12-18T13:00:01+01:00']) {
    const context = fixture({ share: { ...validShare, expires_at } });
    assert.equal((await resolveInteractiveImageShare(context, { token: TOKEN })).ok, true);
  }
  for (const expires_at of ['', 'tomorrow', true, NOW + 1000, '2026-12-18T11:59:59Z',
    '2026-12-18T12:00:00.000Z', '2027-02-30T12:00:00Z', '2027-12-18T25:00:00Z']) {
    await assert.rejects(resolveInteractiveImageShare(fixture({ share: { ...validShare, expires_at } }), { token: TOKEN }), { code: 'SHARE_UNAVAILABLE' });
  }
});

test('published active image and matching creator are required independently of share activation', async () => {
  for (const image of [null, { ...validImage, id: 'other' }, { ...validImage, status: 'draft' },
    { ...validImage, status: 'revoked' }, { ...validImage, published: false }, { ...validImage, published: 'true' },
    { ...validImage, archived: true }, { ...validImage, archived_at: '2026-01-01T00:00:00Z' },
    { ...validImage, created_by_id: 'another-owner' }]) {
    await assert.rejects(resolveInteractiveImageShare(fixture({ image }), { token: TOKEN }), { code: 'SHARE_UNAVAILABLE' });
  }
  const legacy = fixture({ share: { ...validShare, created_by_id: undefined }, image: { ...validImage, created_by_id: undefined } });
  assert.equal((await resolveInteractiveImageShare(legacy, { token: TOKEN })).ok, true);
  await assert.rejects(resolveInteractiveImageShare(fixture({ share: { ...validShare, created_by_id: undefined, created_by: 'attacker@example.com' } }), { token: TOKEN }), { code: 'SHARE_UNAVAILABLE' });
});

test('public projection rejects off-app or unsafe artwork origins', async () => {
  for (const fileUrl of ['https://example.com/art.png', ARTWORK.replace(APP, '000000000000000000000000'),
    `${ARTWORK}?redirect=https://attacker.example`, 'javascript:alert(1)']) {
    await assert.rejects(resolveInteractiveImageShare(fixture({ image: { ...validImage, fileUrl } }), { token: TOKEN }), { code: 'SHARE_UNAVAILABLE' });
  }
});

test('hotspot actions allow public HTTPS links, same-app audio, and plaintext notes only', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,hello', 'http://example.com/',
    'https://user:secret@example.com/', 'https://127.0.0.1/', 'https://localhost/', 'https://host.internal/']) {
    assert.equal(safeSharedActionUrl(value), null);
  }
  assert.equal(safeSharedActionUrl('https://example.com/path?q=ok#part'), 'https://example.com/path?q=ok#part');
  assert.equal(safeSharedActionUrl(ARTWORK.replace('artwork.png', 'audio.mp3'), { audio: true, appId: APP }), ARTWORK.replace('artwork.png', 'audio.mp3'));
  assert.equal(safeSharedActionUrl('https://example.com/audio.mp3', { audio: true, appId: APP }), null);
  const spots = sanitizeSharedHotspots([
    hotspot,
    { ...hotspot, actionType: 'openUrl' },
    { ...hotspot, actionType: 'invokeAgent' },
    { ...hotspot, actionType: 'verifyAccess' },
    { ...hotspot, actionValue: 'javascript:alert(1)' },
    { ...hotspot, actionType: 'playAudio', actionValue: 'https://other.example/audio.mp3' },
    { ...hotspot, actionType: 'showModal', actionValue: '<img src=x onerror=alert(1)>', private_metadata: 'excluded' },
  ], APP);
  assert.equal(spots.length, 3);
  assert.equal(spots[2].actionValue, '<img src=x onerror=alert(1)>');
  assert.equal('private_metadata' in spots[2], false);
});

test('hotspot projection bounds count, text, and percentage geometry', () => {
  const bounded = sanitizeSharedHotspots(Array.from({ length: 200 }, () => ({
    ...hotspot, label: 'x'.repeat(1000), description: 'y'.repeat(1000), shape: 'unsafe',
  })), APP);
  assert.equal(bounded.length, MAX_SHARED_HOTSPOTS);
  assert.equal(bounded[0].label.length, 120);
  assert.equal(bounded[0].description.length, 300);
  assert.equal(bounded[0].shape, 'rect');
  for (const change of [{ x: -1 }, { y: 101 }, { width: Infinity }, { height: 0 }, { x: 1, width: 100 }, { y: '0' }]) {
    assert.deepEqual(sanitizeSharedHotspots([{ ...hotspot, ...change }], APP), []);
  }
  assert.equal(projectSharedImage({ ...validImage, width: Infinity, height: -1 }, APP).width, undefined);
});

test('public handler rejects IDs before creating a client, returns no-store, and does not leak provider errors', async () => {
  let clientsCreated = 0;
  const handle = createInteractiveShareHandler({
    createClientFromRequest: () => { clientsCreated += 1; return fixture().base44; }, getAppId: () => APP,
  });
  const request = body => new Request('https://glyphlock.io/api/functions/resolveInteractiveImageShare', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await handle(request({ image_id: 'image1' }))).status, 400);
  assert.equal(clientsCreated, 0);
  const response = await handle(request({ token: TOKEN }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await response.json()).ok, true);
  assert.equal((await handle(new Request('https://glyphlock.io/'))).status, 405);
  const unavailable = createInteractiveShareHandler({
    createClientFromRequest: () => { throw new Error('Authorization: Bearer secret-value'); }, getAppId: () => APP,
  });
  const failed = await unavailable(request({ token: TOKEN }));
  assert.equal(failed.status, 502);
  assert.equal((await failed.text()).includes('secret-value'), false);
});
