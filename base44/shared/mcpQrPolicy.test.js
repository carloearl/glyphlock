import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  assessQrSecurity, assertTrustedArtworkUrl, combineQrSecurity,
  fetchTrustedArtwork, loadOwnedImage, performStaticURLChecks, validateQrInput,
} from './mcpQrPolicy.js';

const APP = '697a087fb354faebb72df54b';
const USER = { id: 'user-1', email: 'owner@example.com' };
const URL = `https://media.base44.com/images/public/${APP}/source.png`;
const highScores = { domain_trust: 100, sentiment_score: 100, entity_legitimacy: 100, url_features: 100 };

test('server static checks preserve every Studio penalty across representative inputs', async () => {
  const source = await readFile(new globalThis.URL('../../src/components/utils/securityUtils.jsx', import.meta.url), 'utf8');
  const browser = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  for (const payload of ['https://glyphlock.io/', 'http://glyphlock.io/', 'https://127.0.0.1/',
    'https://bit.ly/a', 'https://example.xyz/a', 'http://tinyurl.com/abc', 'bad URL', `https://example.com/${'x'.repeat(600)}`]) {
    assert.deepEqual(performStaticURLChecks(payload), browser.performStaticURLChecks(payload));
  }
});

test('server uses weighted signals, ignores supplied final_score, and rejects incomplete scans', async () => {
  assert.equal(combineQrSecurity({ score: 100, issues: [] }, { ...highScores, final_score: 0 }).allowed, true);
  const low = { domain_trust: 49, sentiment_score: 49, entity_legitimacy: 49, url_features: 49, final_score: 100 };
  assert.equal(combineQrSecurity({ score: 100, issues: [] }, low).final_score, 49);
  assert.equal(combineQrSecurity({ score: 100, issues: [] }, low).allowed, false);
  assert.equal(combineQrSecurity({ score: 64, issues: [] }, highScores).allowed, false);
  assert.equal(combineQrSecurity({ score: 65, issues: [] }, highScores).allowed, true);
  for (const broken of [null, {}, { ...highScores, domain_trust: '100' }, { ...highScores, domain_trust: Infinity }]) {
    const result = combineQrSecurity({ score: 100, issues: [] }, broken);
    assert.equal(result.allowed, false);
    assert.equal(result.analysis_complete, false);
  }
  const unavailable = await assessQrSecurity({ integrations: { Core: { InvokeLLM: async () => { throw new Error('unavailable'); } } } }, 'https://glyphlock.io/');
  assert.equal(unavailable.allowed, false);
  assert.equal(unavailable.final_score, 50);
});

test('caller cannot submit security scores, owner identity, unsafe protocols or local URLs', () => {
  assert.throws(() => validateQrInput('generate', { payload_url: 'https://glyphlock.io/', final_score: 100 }), { code: 'INVALID_INPUT' });
  for (const payload_url of ['javascript:alert(1)', 'file:///tmp/a', 'https://user:secret@evil.example/', 'http://127.0.0.1/', 'https://localhost/', 'https://host.internal/']) {
    assert.throws(() => validateQrInput('generate', { payload_url }), { code: 'INVALID_INPUT' });
  }
  assert.throws(() => validateQrInput('generate', { payload_url: 'https://glyphlock.io/', size: 255 }), { code: 'INVALID_INPUT' });
  assert.throws(() => validateQrInput('encode', { image_id: 'asset1', payload_url: 'https://glyphlock.io/', owner_id: 'someone' }), { code: 'INVALID_INPUT' });
  assert.equal(validateQrInput('generate', { payload_url: 'https://glyphlock.io/' }).size, 512);
});

test('only exact current-app storage prefixes are permitted', () => {
  for (const value of [URL,
    `https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/${APP}/source.png`,
    `https://base44.app/api/apps/${APP}/files/mp/public/${APP}/source.png`,
    `https://base44.app/api/apps/${APP}/files/public/${APP}/source.png`]) {
    assert.equal(assertTrustedArtworkUrl(value, APP), value);
  }
  for (const value of [URL.replace('media.base44.com', 'media.base44.com.attacker.example'),
    URL.replace(APP, '000000000000000000000000'), `${URL}?redirect=http://localhost/`, `${URL}#fragment`,
    URL.replace('https://', 'https://user:secret@'), URL.replace('https://', 'http://'),
    URL.replace('/source.png', '/%2e%2e/elsewhere.png'), 'https://127.0.0.1/source.png']) {
    assert.throws(() => assertTrustedArtworkUrl(value, APP), { code: 'UNTRUSTED_ARTWORK_URL' });
  }
});

test('image ownership uses authoritative creator metadata even for administrators', async () => {
  const client = (image) => ({ entities: { InteractiveImage: { get: async () => image } } });
  const own = { id: 'image1', created_by_id: USER.id, fileUrl: URL };
  assert.equal(await loadOwnedImage(client(own), USER, 'image1'), own);
  await assert.rejects(loadOwnedImage(client({ ...own, created_by_id: 'other', owner_id: USER.id, ownerEmail: USER.email }), { ...USER, role: 'admin' }, 'image1'), { code: 'IMAGE_NOT_FOUND' });
  await assert.rejects(loadOwnedImage(client({ id: 'image1', owner_id: USER.id, ownerEmail: USER.email }), { ...USER, role: 'admin' }, 'image1'), { code: 'IMAGE_NOT_FOUND' });
  await assert.rejects(loadOwnedImage(client({ ...own, archived: true }), USER, 'image1'), { code: 'IMAGE_ARCHIVED' });
});

test('image lookup preserves auth, not-found and provider outage distinctions', async () => {
  const client = (status) => ({ entities: { InteractiveImage: { get: async () => { throw { response: { status } }; } } } });
  await assert.rejects(loadOwnedImage(client(404), USER, 'image1'), { status: 404, code: 'IMAGE_NOT_FOUND' });
  await assert.rejects(loadOwnedImage(client(401), USER, 'image1'), { status: 401, code: 'AUTH_REQUIRED' });
  await assert.rejects(loadOwnedImage(client(403), USER, 'image1'), { status: 403, code: 'IMAGE_ACCESS_DENIED' });
  for (const status of [429, 500, 502, undefined]) {
    await assert.rejects(loadOwnedImage(client(status), USER, 'image1'), (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.code, 'IMAGE_SERVICE_UNAVAILABLE');
      assert.equal(error.details.retry_safe, true);
      return true;
    });
  }
});

test('artwork fetch prevents redirects and enforces actual streamed-byte limit', async () => {
  const result = await fetchTrustedArtwork(URL, APP, 4, async (url, options) => {
    assert.equal(url, URL);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  });
  assert.equal(result.contentType, 'image/png');
  assert.deepEqual([...result.bytes], [1, 2, 3]);
  await assert.rejects(fetchTrustedArtwork(URL, APP, 4, async () => new Response(new Uint8Array(5))), { code: 'FILE_TOO_LARGE' });
  await assert.rejects(fetchTrustedArtwork(URL, APP, 4, async () => { throw new TypeError('redirect rejected'); }), { code: 'ARTWORK_FETCH_FAILED' });
});
