import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as generation from './forgeGeneration.js';
import {
  buildForgeRequest, DEFAULT_FORGE_SETTINGS, describeForgeError, FORGE_LIMITS,
  FORGE_STYLES, normalizeRecipe, runForgeBatch, validateImageUrl, validateReferenceContents, validateReferenceFile,
} from './forgeGeneration.js';

const recipe = overrides => ({
  prompt: 'A violet glass observatory at dawn', style: 'photorealistic',
  batchCount: 1, settings: { ...DEFAULT_FORGE_SETTINGS }, ...overrides,
});
const resultUrl = index => `https://images.example.org/result-${index}.png`;
const VALID_PNG_BYTES = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQUDD4DwACBAFgjby7cQAAAABJRU5ErkJggg=='), char => char.charCodeAt(0));
const validPngFile = () => new Blob([VALID_PNG_BYTES], { type: 'image/png' });
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

test('provider payload contains only its supported prompt and reference fields', () => {
  const withoutReference = buildForgeRequest(recipe());
  assert.deepEqual(Object.keys(withoutReference), ['prompt']);
  const withReference = buildForgeRequest(recipe(), { url: 'https://files.example.org/reference.png?temporary=token', mode: 'edit' });
  assert.deepEqual(Object.keys(withReference).sort(), ['existing_image_urls', 'prompt']);
  assert.equal(withReference.existing_image_urls.length, 1);
  assert.match(withReference.prompt, /Edit the supplied reference/);
  assert.match(withReference.prompt, /Preserve elements/);
  assert.ok(!withReference.prompt.includes('temporary=token'));
});

test('composition, avoid list and detail choices become directions, never native controls', () => {
  const request = buildForgeRequest(recipe({
    style: 'watercolor', settings: {
      aspectRatio: '9:16', sharpness: 90, creativity: 10, modelStrength: 5,
      guidanceScale: 18, qualityMode: 'Ultra', negativePrompt: 'letters, logos', seed: 42, seedLocked: true,
    },
  }));
  assert.match(request.prompt, /watercolor/);
  assert.match(request.prompt, /tall portrait composition, 9:16/);
  assert.match(request.prompt, /crisp edges/);
  assert.match(request.prompt, /literal, restrained/);
  assert.match(request.prompt, /follow the requested subject, layout and details closely/);
  assert.match(request.prompt, /richly resolved materials/);
  assert.match(request.prompt, /Avoid these visual elements: letters, logos/);
  assert.ok(!/Reference influence|seed|DALL-E|resolution|pixels/.test(request.prompt));
  assert.deepEqual(Object.keys(request), ['prompt']);
});

test('reference mode and influence change the prompt only for a supplied reference', () => {
  const input = recipe({ settings: { modelStrength: 10 } });
  const request = buildForgeRequest(input, { url: resultUrl(0), mode: 'inspiration' });
  assert.match(request.prompt, /visual inspiration/);
  assert.match(request.prompt, /subtle visual cues/);
  assert.throws(() => buildForgeRequest(input, { url: resultUrl(0), mode: 'unknown' }), /inspiration or edit/);
});

test('changing style replaces the style direction without mutating user text', () => {
  const input = recipe();
  const before = input.prompt;
  buildForgeRequest(input);
  input.style = 'anime';
  const second = buildForgeRequest(input);
  assert.equal(input.prompt, before);
  assert.equal(second.prompt.split('Style direction:').length, 2);
  assert.match(second.prompt, /Style direction: anime/);
  assert.ok(!second.prompt.includes('photorealistic'));
  assert.equal(FORGE_STYLES.length, 11);
});

test('normalization snapshots settings and retains legacy seed metadata without native use', () => {
  const input = recipe({ settings: { creativity: 25, seed: 123, seedLocked: true } });
  const normalized = normalizeRecipe(input);
  input.prompt = 'changed';
  input.settings.creativity = 80;
  assert.equal(normalized.prompt, 'A violet glass observatory at dawn');
  assert.equal(normalized.settings.creativity, 25);
  assert.equal(normalized.settings.seed, 123);
  assert.equal(normalized.settings.seedLocked, true);
  assert.equal(Object.isFrozen(normalized.settings), true);
  assert.ok(!buildForgeRequest(normalized).prompt.includes('123'));
});

test('normalization bounds old slider values, drops unknown fields and rejects invalid batch/input', () => {
  const normalized = normalizeRecipe(recipe({ settings: { sharpness: 999, creativity: -2, guidanceScale: 'bad', privateUrl: resultUrl(0) } }));
  assert.equal(normalized.settings.sharpness, 100);
  assert.equal(normalized.settings.creativity, 0);
  assert.equal(normalized.settings.guidanceScale, 7.5);
  assert.equal('privateUrl' in normalized.settings, false);
  for (const prompt of ['', '   ', 'a'.repeat(FORGE_LIMITS.prompt + 1)]) {
    assert.throws(() => normalizeRecipe(recipe({ prompt })));
  }
  for (const batchCount of [0, 3, 9, NaN]) assert.throws(() => normalizeRecipe(recipe({ batchCount })));
  assert.throws(() => normalizeRecipe(recipe({ settings: { negativePrompt: 'x'.repeat(1001) } })), /avoid list/);
});

test('reference file validation rejects unsupported, empty and oversized uploads', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    const file = { type, size: FORGE_LIMITS.referenceBytes };
    assert.equal(validateReferenceFile(file), file);
  }
  for (const file of [null, { type: 'image/svg+xml', size: 2 }, { type: 'image/png', size: 0 },
    { type: 'image/png', size: FORGE_LIMITS.referenceBytes + 1 }, { type: 'image/png' }]) {
    assert.throws(() => validateReferenceFile(file));
  }
});

test('reference contents require a PNG, JPEG or WebP header matching the declared MIME', async () => {
  const fixtures = [
    validPngFile(),
    new Blob([new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0])], { type: 'image/jpeg' }),
    new Blob([new Uint8Array([82, 73, 70, 70, 12, 0, 0, 0, 87, 69, 66, 80])], { type: 'image/webp' }),
  ];
  for (const file of fixtures) assert.equal(await validateReferenceContents(file), file);
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    await assert.rejects(validateReferenceContents(new Blob(['<html>not an image</html>'], { type })), /does not contain/);
  }
  await assert.rejects(validateReferenceContents(new Blob([VALID_PNG_BYTES], { type: 'image/jpeg' })), /does not contain/);
  await assert.rejects(validateReferenceContents(new Blob([new Uint8Array([137, 80, 78])], { type: 'image/png' })), /does not contain/);
  await assert.rejects(validateReferenceContents({ type: 'image/png', size: 10 }), /could not be read/);
});

test('browser decoding rejects damaged images and releases decoded bitmap resources', async () => {
  const originalDecoder = globalThis.createImageBitmap;
  let closed = 0;
  try {
    globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close: () => { closed += 1; } });
    await validateReferenceContents(validPngFile());
    assert.equal(closed, 1);
    globalThis.createImageBitmap = async () => ({ width: 0, height: 1, close: () => { closed += 1; } });
    await assert.rejects(validateReferenceContents(validPngFile()), /cannot be decoded/);
    assert.equal(closed, 2);
    globalThis.createImageBitmap = async () => { throw new Error('Invalid image data'); };
    await assert.rejects(validateReferenceContents(validPngFile()), /cannot be decoded/);
  } finally {
    if (originalDecoder === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = originalDecoder;
  }
});

test('image URLs must be HTTPS without embedded credentials', () => {
  assert.equal(validateImageUrl(resultUrl(1)), resultUrl(1));
  for (const url of [null, '', 'not-a-url', 'javascript:alert(1)', 'data:image/png;base64,test',
    'http://images.example.org/result.png', 'https://user:secret@example.org/a.png', ' https://example.org/a.png']) {
    assert.throws(() => validateImageUrl(url));
  }
});

test('a partial batch keeps every successful image and makes no automatic retry', async () => {
  const saved = [];
  const updates = [];
  let calls = 0;
  const result = await runForgeBatch(recipe({ batchCount: 4 }), {
    generateImage: async () => { calls += 1; if (calls === 2) throw new Error('A provider issue'); return { url: resultUrl(calls) }; },
    onResult: image => saved.push(image),
    onProgress: update => updates.push(update),
  });
  assert.equal(calls, 4);
  assert.deepEqual(result.images.map(image => image.url), [resultUrl(1), resultUrl(3), resultUrl(4)]);
  assert.deepEqual(saved, result.images);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].index, 2);
  assert.deepEqual(updates.at(-1), { completed: 4, total: 4, succeeded: 3, failed: 1 });
  assert.equal(new Set(saved.map(image => image.id)).size, 3);
});

test('requests are sequential, and the recipe is captured before awaiting the provider', async () => {
  const gate = deferred();
  const input = recipe({ batchCount: 2 });
  const requests = [];
  const running = runForgeBatch(input, {
    generateImage: async request => {
      requests.push(request);
      if (requests.length === 1) await gate.promise;
      return { url: resultUrl(requests.length) };
    },
  });
  assert.equal(requests.length, 1);
  input.prompt = 'Unrelated new prompt';
  input.settings.qualityMode = 'Fast';
  gate.resolve();
  const result = await running;
  assert.equal(requests.length, 2);
  assert.equal(requests[0].prompt, requests[1].prompt);
  assert.equal(result.images[1].settings.qualityMode, 'Standard');
  assert.equal(result.images[1].prompt, 'A violet glass observatory at dawn');
});

test('stop during an in-flight request still saves that result and prevents the next request', async () => {
  const gate = deferred();
  let stopped = false;
  let calls = 0;
  const saved = [];
  const running = runForgeBatch(recipe({ batchCount: 4 }), {
    generateImage: async () => { calls += 1; await gate.promise; return { url: resultUrl(calls) }; },
    isStopped: () => stopped,
    onResult: image => saved.push(image),
  });
  assert.equal(calls, 1);
  stopped = true;
  gate.resolve();
  const result = await running;
  assert.equal(calls, 1);
  assert.equal(saved.length, 1);
  assert.equal(result.stopped, true);
  assert.equal(result.completed, 1);
});

test('stop before a batch begins makes zero provider calls', async () => {
  let calls = 0;
  const result = await runForgeBatch(recipe(), { generateImage: () => { calls += 1; }, isStopped: () => true });
  assert.equal(calls, 0);
  assert.equal(result.stopped, true);
  assert.equal(result.completed, 0);
});

test('auth, quota and rate-limit errors stop the remaining batch without retries', async () => {
  for (const cause of [{ status: 401 }, { response: { status: 403 } }, { status: 402 }, { status: 429 }, { code: 'QUOTA_EXCEEDED' }]) {
    let calls = 0;
    const result = await runForgeBatch(recipe({ batchCount: 8 }), { generateImage: async () => { calls += 1; throw cause; } });
    assert.equal(calls, 1);
    assert.equal(result.terminal, true);
    assert.equal(result.failures.length, 1);
  }
});

test('a missing or malformed result URL is a failure, never an image record', async () => {
  for (const response of [{}, null, { url: 'not-a-url' }, { url: 'javascript:alert(1)' }]) {
    const saved = [];
    const result = await runForgeBatch(recipe(), { generateImage: async () => response, onResult: image => saved.push(image) });
    assert.equal(saved.length, 0);
    assert.equal(result.images.length, 0);
    assert.equal(result.failures.length, 1);
  }
});

test('private reference URLs and file metadata never enter a saved image recipe', async () => {
  const reference = { url: 'https://private.example.org/a.png?signature=private-token', mode: 'edit', file: { name: 'private.png' } };
  let received;
  const result = await runForgeBatch(recipe(), {
    reference,
    generateImage: async request => { received = request; return { url: resultUrl(1) }; },
  });
  assert.equal(received.existing_image_urls[0], reference.url);
  const image = result.images[0];
  assert.equal(image.hadReference, true);
  assert.equal(image.referenceMode, 'edit');
  assert.equal(image.provider, 'Base44 image generation');
  assert.equal(image.controlMode, 'prompt-guidance');
  assert.ok(!JSON.stringify(image).includes('private-token'));
  assert.ok(!JSON.stringify(image).includes('private.png'));
  assert.equal(image.model, undefined);
  assert.ok(!Number.isNaN(Date.parse(image.timestamp)));
});

test('failed persistence retains the image and does not spend another generation request', async () => {
  let calls = 0;
  const result = await runForgeBatch(recipe(), {
    generateImage: async () => { calls += 1; return { url: resultUrl(1) }; },
    onResult: () => { throw new Error('Storage quota exceeded'); },
  });
  assert.equal(calls, 1);
  assert.equal(result.images.length, 1);
  assert.equal(result.failures.length, 0);
  assert.equal(result.saveWarnings.length, 1);
  assert.match(result.saveWarnings[0].message, /Download it now/);
});

test('provider mutation of one request cannot alter the next reference request', async () => {
  const calls = [];
  const url = resultUrl(0);
  await runForgeBatch(recipe({ batchCount: 2 }), {
    reference: { url, mode: 'inspiration' },
    generateImage: async request => {
      calls.push(request.existing_image_urls[0]);
      request.existing_image_urls[0] = 'https://different.example.org/changed.png';
      return { url: resultUrl(calls.length) };
    },
  });
  assert.deepEqual(calls, [url, url]);
});

test('error feedback removes temporary resource URLs', () => {
  const info = describeForgeError(new Error('Failed request https://private.example.org/image?signature=private-token'));
  assert.equal(info.terminal, false);
  assert.ok(!info.message.includes('private-token'));
  assert.match(info.message, /\[provider resource\]/);
});

test('error feedback redacts private URIs and credential fields without exposing provider codes', () => {
  const info = describeForgeError({
    message: 'Upload failed: file_uri=private:example-reference token=example-secret; Authorization: Bearer example.bearer.value api_key="example-api-secret" refresh_token=example-refresh',
    code: 'private:example-code-value',
  });
  for (const value of ['private:', 'example-reference', 'example-secret', 'example.bearer.value', 'example-api-secret', 'example-refresh', 'example-code-value']) {
    assert.ok(!JSON.stringify(info).includes(value));
  }
  assert.equal(info.code, 'GENERATION_FAILED');
  assert.match(info.message, /Upload failed/);
  const syntheticCredential = ['sk', 'proj', 'test'].join('-') + 'x'.repeat(40);
  const syntheticToken = ['eyJexample', 'payload123', 'signature456'].join('.');
  const standalone = describeForgeError(new Error(`Cannot use ${syntheticCredential} or ${syntheticToken}`));
  assert.ok(!standalone.message.includes(syntheticCredential));
  assert.ok(!standalone.message.includes('payload123'));
  for (const prefix of ['Authorization: token', 'Authorization: Api-Key', 'Auth:', 'Bearer', 'Token']) {
    const header = describeForgeError(new Error(`Request failed ${prefix} example-header-secret`));
    assert.ok(!header.message.includes('example-header-secret'));
  }
});

test('unknown complex provider payloads receive a safe error message', () => {
  const fallback = 'Image generation failed. Try again when you are ready.';
  for (const error of [
    { response: { data: { error: { token: 'example-hidden-value', detail: 'internal data' } } } },
    new Error('{"token":"example-hidden-value","error":"internal data"}'),
    new Error('Server replied: ["example-hidden-value"]'),
  ]) {
    const info = describeForgeError(error);
    assert.equal(info.message, fallback);
    assert.ok(!JSON.stringify(info).includes('example-hidden-value'));
  }
});

// Exercise the actual hook's provider and lifecycle boundaries with an isolated
// hook runner. No network requests, uploads or paid provider calls are made.
const hookSource = ts.transpileModule(readFileSync(new URL('./useForgeRender.js', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function mountForgeHook(core, onResult) {
  const cells = [];
  const effects = [];
  const cleanups = [];
  let cursor = 0;
  let unmounted = false;
  let lateUpdates = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in cells)) cells[index] = typeof initial === 'function' ? initial() : initial;
      return [cells[index], value => {
        if (unmounted) lateUpdates += 1;
        cells[index] = typeof value === 'function' ? value(cells[index]) : value;
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in cells)) cells[index] = { current: initial };
      return cells[index];
    },
    useCallback(callback) { cursor += 1; return callback; },
    useEffect(effect) {
      const index = cursor++;
      if (!(index in cells)) { cells[index] = true; effects.push(effect); }
    },
  };
  const context = vm.createContext({
    exports: {},
    require(name) {
      if (name === 'react') return react;
      if (name === '@/api/base44Client') return { base44: { integrations: { Core: core } } };
      if (name === './forgeGeneration') return generation;
      throw new Error(`Unexpected test import: ${name}`);
    },
  });
  vm.runInContext(hookSource, context);
  return {
    render() {
      cursor = 0;
      const value = context.exports.default({ onResult });
      effects.splice(0).forEach(effect => cleanups.push(effect()));
      return value;
    },
    unmount() { cleanups.forEach(cleanup => cleanup?.()); unmounted = true; },
    lateUpdates: () => lateUpdates,
  };
}

test('hook blocks double submit and renews signed access without reuploading the same File', async () => {
  let uploaded = 0;
  let signed = 0;
  let generated = 0;
  const saved = [];
  const seen = [];
  const fixture = mountForgeHook({
    UploadPrivateFile: async () => { uploaded += 1; return { file_uri: 'private/reference-file' }; },
    CreateFileSignedUrl: async request => {
      signed += 1;
      assert.equal(request.file_uri, 'private/reference-file');
      assert.equal(request.expires_in, 1800);
      return { signed_url: `https://private.example.org/reference.png?access=${signed}` };
    },
    GenerateImage: async request => { generated += 1; seen.push(request); return { url: resultUrl(generated) }; },
  }, image => saved.push(image));
  const reference = { file: validPngFile(), mode: 'edit', previewUrl: 'blob:local-preview' };
  const hook = fixture.render();
  const first = hook.generate(recipe(), reference);
  assert.equal(await hook.generate(recipe(), reference), null);
  await first;
  await fixture.render().generate(recipe(), reference);
  assert.equal(uploaded, 1);
  assert.equal(signed, 2);
  assert.equal(generated, 2);
  assert.ok(seen[0].existing_image_urls[0].endsWith('access=1'));
  assert.ok(seen[1].existing_image_urls[0].endsWith('access=2'));
  assert.equal(saved.length, 2);
  assert.ok(!JSON.stringify(saved).includes('access='));
  assert.ok(!JSON.stringify(saved).includes('blob:'));
  assert.equal(fixture.render().busy, false);
});

test('hook unmount saves its in-flight result, stops the batch and skips React updates', async () => {
  const gate = deferred();
  const saved = [];
  let calls = 0;
  const fixture = mountForgeHook({
    GenerateImage: async () => { calls += 1; await gate.promise; return { url: resultUrl(calls) }; },
  }, image => saved.push(image));
  const running = fixture.render().generate(recipe({ batchCount: 4 }));
  assert.equal(calls, 1);
  fixture.unmount();
  gate.resolve();
  const result = await running;
  assert.equal(calls, 1);
  assert.equal(saved.length, 1);
  assert.equal(result.stopped, true);
  assert.equal(fixture.lateUpdates(), 0);
});

test('stopping during a private upload prevents signing and generation', async () => {
  const gate = deferred();
  const uploadStarted = deferred();
  let signed = 0;
  let generated = 0;
  const fixture = mountForgeHook({
    UploadPrivateFile: async () => { uploadStarted.resolve(); await gate.promise; return { file_uri: 'private/reference-file' }; },
    CreateFileSignedUrl: async () => { signed += 1; },
    GenerateImage: async () => { generated += 1; },
  });
  const hook = fixture.render();
  const running = hook.generate(recipe(), { file: validPngFile() });
  await uploadStarted.promise;
  hook.stop();
  gate.resolve();
  const result = await running;
  assert.equal(signed, 0);
  assert.equal(generated, 0);
  assert.equal(result.stopped, true);
  assert.equal(fixture.render().phase, 'stopped');
  assert.equal(fixture.render().busy, false);
});

test('failed private upload shows an inline preparation error without generating', async () => {
  let generated = 0;
  const fixture = mountForgeHook({
    UploadPrivateFile: async () => { throw new Error('Upload unavailable'); },
    GenerateImage: async () => { generated += 1; },
  });
  const result = await fixture.render().generate(recipe(), { file: validPngFile() });
  assert.equal(result, null);
  assert.equal(generated, 0);
  const state = fixture.render();
  assert.equal(state.busy, false);
  assert.equal(state.phase, 'error');
  assert.match(state.error, /Reference preparation failed: Upload unavailable/);
});

test('stopping or unmounting during file validation prevents every upload and model call', async () => {
  for (const unmount of [false, true]) {
    const read = deferred();
    let uploaded = 0;
    let generated = 0;
    const file = { type: 'image/png', size: VALID_PNG_BYTES.length, arrayBuffer: () => read.promise };
    const fixture = mountForgeHook({
      UploadPrivateFile: async () => { uploaded += 1; return { file_uri: 'private:example-reference' }; },
      GenerateImage: async () => { generated += 1; return { url: resultUrl(1) }; },
    });
    const hook = fixture.render();
    const pending = hook.generate(recipe(), { file });
    if (unmount) fixture.unmount(); else hook.stop();
    read.resolve(VALID_PNG_BYTES.buffer);
    const result = await pending;
    assert.equal(result.stopped, true);
    assert.equal(uploaded, 0);
    assert.equal(generated, 0);
    assert.equal(fixture.lateUpdates(), 0);
  }
});

test('mislabeled reference bytes fail before any private upload', async () => {
  let uploaded = 0;
  const fixture = mountForgeHook({ UploadPrivateFile: async () => { uploaded += 1; } });
  await fixture.render().generate(recipe(), { file: new Blob(['not image content'], { type: 'image/png' }) });
  assert.equal(uploaded, 0);
  assert.match(fixture.render().error, /does not contain/);
});

test('hook distinguishes a terminal interruption from a fully attempted batch', async () => {
  const scenarios = [
    { terminal: true, successes: 1, expected: 'interrupted', calls: 2 },
    { terminal: true, successes: 0, expected: 'interrupted', calls: 1 },
    { terminal: false, successes: 1, expected: 'complete', calls: 4 },
    { terminal: false, successes: 0, expected: 'error', calls: 4 },
  ];
  for (const scenario of scenarios) {
    let calls = 0;
    const fixture = mountForgeHook({ GenerateImage: async () => {
      calls += 1;
      if (calls <= scenario.successes) return { url: resultUrl(calls) };
      throw scenario.terminal ? { status: 429 } : new Error('Generation unavailable');
    } });
    await fixture.render().generate(recipe({ batchCount: 4 }));
    const state = fixture.render();
    assert.equal(state.phase, scenario.expected);
    assert.equal(state.progress.completed, scenario.calls);
    assert.equal(calls, scenario.calls);
    assert.equal(state.busy, false);
  }
});
