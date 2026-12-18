import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateForgeImageUrl, getForgeImageExtension, detectForgeImageType, forgeImageFilename,
  forgeRecipeMetadata, downloadForgeImage, downloadForgeRecipe, copyForgePrompt,
} from './forgeDownloads.js';

const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
const JPEG = Uint8Array.from([255, 216, 255, 224, 0, 16]);
const image = { id: 'render-123', url: 'https://images.example.com/render', timestamp: '2026-12-18T19:30:00Z' };

function fakeDownloads(t, { throwOnClick = false } = {}) {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const state = { appended: false, clicked: false, removed: false, revoked: [], timers: [], blobs: [] };
  const anchor = { remove() { state.removed = true; }, click() { if (throwOnClick) throw new Error('blocked'); state.clicked = true; } };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: tag => { assert.equal(tag, 'a'); return anchor; },
    body: { appendChild: element => { assert.equal(element, anchor); state.appended = true; } },
  } });
  t.after(() => { if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument); else delete globalThis.document; });
  t.mock.method(URL, 'createObjectURL', blob => { state.blobs.push(blob); return 'blob:test-download'; });
  t.mock.method(URL, 'revokeObjectURL', url => state.revoked.push(url));
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => { state.timers.push({ callback, delay }); return 1; });
  return { state, anchor };
}

test('download URLs must be absolute HTTP(S) without embedded credentials', () => {
  assert.equal(validateForgeImageUrl(' https://images.example.com/one.png?size=large '), 'https://images.example.com/one.png?size=large');
  for (const invalid of [undefined, '', '/one.png', '//images.example.com/one.png', 'javascript:alert(1)', 'data:image/png;base64,abc', 'file:///one.png', 'https://user:password@images.example.com/a']) {
    assert.throws(() => validateForgeImageUrl(invalid), /valid download URL/);
  }
});

test('extensions follow image MIME and reject executable or non-image content', () => {
  assert.equal(getForgeImageExtension('image/jpeg; charset=binary'), 'jpg');
  assert.equal(getForgeImageExtension('IMAGE/WEBP'), 'webp');
  for (const unsupported of ['image/svg+xml', 'text/html', 'application/octet-stream', 'constructor', '__proto__', '', null]) {
    assert.throws(() => getForgeImageExtension(unsupported), /supported image/);
  }
  assert.equal(forgeImageFilename({ ...image, id: '../../bad:file?secret' }, 'image/jpeg'), 'glyphlock-forge-20261218-193000-badfilesecret.jpg');
  assert.equal(forgeImageFilename({}, 'image/png'), 'glyphlock-forge-creation.png');
});

test('signature detection rejects HTML disguised as image and recognizes supported raster formats', () => {
  const bytes = text => new TextEncoder().encode(text);
  assert.equal(detectForgeImageType(PNG), 'image/png');
  assert.equal(detectForgeImageType(JPEG), 'image/jpeg');
  assert.equal(detectForgeImageType(bytes('GIF89a12345')), 'image/gif');
  assert.equal(detectForgeImageType(bytes('RIFF1234WEBP1234')), 'image/webp');
  const avif = Uint8Array.from([0, 0, 0, 24, ...bytes('ftypavif'), 0, 0, 0, 0, ...bytes('avifmif1')]);
  assert.equal(detectForgeImageType(avif), 'image/avif');
  for (const content of [bytes('<!doctype html><html>Sign in</html>'), bytes('<svg></svg>'), new Uint8Array()]) {
    assert.throws(() => detectForgeImageType(content), /not a supported image/);
  }
});

test('image download omits credentials, validates bytes, and delays object URL cleanup', async t => {
  const { state, anchor } = fakeDownloads(t);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, image.url);
    assert.deepEqual(options, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    return new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } });
  });
  const filename = await downloadForgeImage(image);
  assert.ok(filename.endsWith('.jpg'));
  assert.equal(anchor.download, filename);
  assert.equal(anchor.rel, 'noopener noreferrer');
  assert.equal(state.appended, true);
  assert.equal(state.clicked, true);
  assert.equal(state.removed, true);
  assert.deepEqual(state.revoked, []);
  assert.equal(state.timers.length, 1);
  assert.ok(state.timers[0].delay >= 1000);
  state.timers[0].callback();
  assert.deepEqual(state.revoked, ['blob:test-download']);
});

test('failed, empty, non-image, and mismatched responses never start a download', async t => {
  const { state } = fakeDownloads(t);
  const responses = [
    new Response('denied', { status: 403 }),
    new Response('', { headers: { 'content-type': 'image/png' } }),
    new Response('<html>login</html>', { headers: { 'content-type': 'text/html' } }),
    new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }),
    new Response('<html>login</html>', { headers: { 'content-type': 'image/png' } }),
    new Response(JPEG, { headers: { 'content-type': 'image/png' } }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  for (let index = 0; index < 6; index += 1) await assert.rejects(downloadForgeImage(image));
  assert.equal(state.clicked, false);
  assert.equal(state.blobs.length, 0);
});

test('network and browser save failures report errors and clean up resources', async t => {
  const { state } = fakeDownloads(t, { throwOnClick: true });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('network'); });
  await assert.rejects(downloadForgeImage(image), /Open the original/);
  fetchMock.mock.mockImplementation(async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }));
  await assert.rejects(downloadForgeImage(image), /could not start the download/);
  assert.equal(state.removed, true);
  assert.equal(state.timers.length, 1);
  state.timers[0].callback();
  assert.deepEqual(state.revoked, ['blob:test-download']);
});

test('recipe exports preserve creative inputs while excluding private upload data and unknown settings', async t => {
  const { state, anchor } = fakeDownloads(t);
  const record = {
    ...image, prompt: 'Chrome owl', requestPrompt: 'Chrome owl, square composition', style: '3d',
    provider: 'Base44 image generation', controlMode: 'prompt-guidance', hadReference: true, referenceMode: 'edit',
    file_uri: 'private:reference', signed_url: 'https://private.example.com/ref?token=secret', token: 'secret',
    settings: { aspectRatio: '1:1', sharpness: 60, negativePrompt: 'letters', seedLocked: false, modelStrength: NaN,
      referenceUrl: 'https://private.example.com/ref?token=secret', token: 'secret', nested: { file_uri: 'private:reference' } },
  };
  const metadata = forgeRecipeMetadata(record);
  assert.deepEqual(metadata.settings, { aspectRatio: '1:1', sharpness: 60, negativePrompt: 'letters', seedLocked: false });
  assert.equal(metadata.prompt, record.prompt);
  assert.equal(metadata.requestPrompt, record.requestPrompt);
  assert.equal(metadata.hadReference, true);
  assert.equal(metadata.referenceMode, 'edit');
  const filename = downloadForgeRecipe(record);
  assert.ok(filename.endsWith('-recipe.json'));
  assert.equal(anchor.download, filename);
  const exported = await state.blobs[0].text();
  assert.deepEqual(JSON.parse(exported), metadata);
  assert.doesNotMatch(exported, /private\.example|private:reference|secret|https?:\/\//);
});

test('copying prefers the original prompt and reports unsupported or refused clipboard access', async t => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => { if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator); else delete globalThis.navigator; });
  let copied;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async text => { copied = text; } } } });
  await copyForgePrompt({ prompt: 'Original idea', requestPrompt: 'Expanded idea' });
  assert.equal(copied, 'Original idea');
  await copyForgePrompt({ requestPrompt: 'Recovered request' });
  assert.equal(copied, 'Recovered request');
  await assert.rejects(copyForgePrompt({}), /no saved prompt/);
  navigator.clipboard.writeText = async () => { throw new Error('denied'); };
  await assert.rejects(copyForgePrompt({ prompt: 'Idea' }), /blocked copying/);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  await assert.rejects(copyForgePrompt({ prompt: 'Idea' }), /Clipboard access is unavailable/);
});
