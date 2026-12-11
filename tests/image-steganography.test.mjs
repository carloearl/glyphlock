import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import ts from 'typescript';

const ROOT = new URL('../', import.meta.url);
const LIMIT = 10 * 1024 * 1024;

test('encoder and decoder ship the same envelope implementation', async () => {
  const [encoder, decoder] = await Promise.all([
    readFile(new URL('base44/functions/encodeImageData/stego.js', ROOT), 'utf8'),
    readFile(new URL('base44/functions/decodeImageData/stego.js', ROOT), 'utf8'),
  ]);
  assert.equal(encoder, decoder, 'Keep the independently bundled codec helpers in sync');
});

// Execute the real handlers and their local helper modules. Only Base44 auth,
// UploadFile and Deno.serve are replaced; codecs, multipart parsing, and crypto
// are real. No network, deployment, real user records, or provider writes occur.
async function harness(name, { authenticated = true, uploadFails = false } = {}) {
  const folder = new URL(`base44/functions/${name}/`, ROOT);
  const helperSource = (await readFile(new URL('stego.js', folder), 'utf8'))
    .replaceAll('npm:pngjs@7.0.0', import.meta.resolve('pngjs'))
    .replaceAll('npm:jpeg-js@0.4.4', import.meta.resolve('jpeg-js'));
  const helpers = await import(`data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`);
  const source = (await readFile(new URL('entry.ts', folder), 'utf8'))
    .replace(/^import \{ createClientFromRequest \} from 'npm:@base44\/sdk@0\.8\.4';\n/m, '')
    .replace(/^import \{ ([^}]+) \} from '\.\/stego\.js';/m, 'const { $1 } = helpers;');
  const uploads = [];
  let handler;
  const createClientFromRequest = () => ({
    auth: { me: async () => authenticated ? { id: 'synthetic-user' } : null },
    integrations: { Core: { UploadFile: async ({ file }) => {
      if (uploadFails) throw new Error('Synthetic provider error with sensitive detail');
      uploads.push(file);
      return { file_url: `https://example.invalid/synthetic-${uploads.length}.png` };
    } } },
  });
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  new Function('createClientFromRequest', 'helpers', 'Deno', compiled)(createClientFromRequest, helpers, { serve: fn => { handler = fn; } });
  assert.equal(typeof handler, 'function');
  return {
    uploads,
    async request(req) {
      const response = await handler(req);
      return { status: response.status, headers: response.headers, data: await response.json() };
    },
  };
}

function pixels(width = 64, height = 64, transparent = false) {
  const data = Buffer.alloc(width * height * 4);
  let seed = 0x12345678;
  for (let i = 0; i < data.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      data[i + channel] = seed & 255;
    }
    data[i + 3] = transparent ? [0, 1, 64, 127, 128, 254, 255][i / 4 % 7] : 255;
  }
  return { width, height, data };
}

function png(width = 64, height = 64, transparent = false) {
  return PNG.sync.write(pixels(width, height, transparent), { colorType: 6 });
}

function request(bytes, { message, password, type = 'image/png', append } = {}) {
  const form = new FormData();
  if (bytes !== undefined) form.append('image_file', new File([bytes], type === 'image/png' ? 'fixture.png' : 'fixture.jpg', { type }));
  if (message !== undefined) form.append('message', message);
  if (password !== undefined) form.append('password', password);
  if (append) append(form);
  return new Request('https://example.invalid/function', { method: 'POST', body: form });
}

async function encode(bytes, message, password, options = {}) {
  const endpoint = await harness('encodeImageData');
  const result = await endpoint.request(request(bytes, { message, password, ...options }));
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(endpoint.uploads.length, 1);
  const output = endpoint.uploads[0];
  assert.equal(output.type, 'image/png');
  assert.equal(output.name, 'glyphlock-stego-v2.png');
  return { ...result, bytes: Buffer.from(await output.arrayBuffer()) };
}

async function decode(bytes, password) {
  const endpoint = await harness('decodeImageData');
  const result = await endpoint.request(request(bytes, { password }));
  assert.equal(endpoint.uploads.length, 0);
  return result;
}

function mutateByte(bytes, byteIndex, value) {
  const image = PNG.sync.read(bytes);
  for (let bit = 0; bit < 8; bit++) {
    const channel = byteIndex * 8 + bit;
    const offset = Math.floor(channel / 3) * 4 + channel % 3;
    image.data[offset] = (image.data[offset] & 254) | ((value >>> (7 - bit)) & 1);
  }
  return PNG.sync.write(image);
}

function flipBit(bytes, bitIndex) {
  const image = PNG.sync.read(bytes);
  image.data[Math.floor(bitIndex / 3) * 4 + bitIndex % 3] ^= 1;
  return PNG.sync.write(image);
}

function assertNoPayload(result) {
  assert.equal(result.status, 400, JSON.stringify(result.data));
  assert.equal(result.data.success, undefined);
  assert.equal(result.data.decoded_message, undefined);
  assert.equal(result.data.partial_data, undefined);
}

test('PNG round trip preserves image dimensions, alpha, and RGB within one level; plaintext is unauthenticated', async () => {
  const cover = png(64, 64, true);
  const message = 'GlyphLock: café, 東京, € — 🔐 • Synthetic payload';
  const result = await encode(cover, message);
  assert.deepEqual([...result.bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const before = PNG.sync.read(cover), after = PNG.sync.read(result.bytes);
  assert.equal(after.width, before.width);
  assert.equal(after.height, before.height);
  for (let i = 0; i < before.data.length; i++) {
    if (i % 4 === 3) assert.equal(after.data[i], before.data[i], `alpha ${i}`);
    else assert.ok(Math.abs(after.data[i] - before.data[i]) <= 1, `RGB ${i}`);
  }
  const recovered = await decode(result.bytes);
  assert.equal(recovered.status, 200, JSON.stringify(recovered.data));
  assert.equal(recovered.data.decoded_message, message);
  assert.equal(recovered.data.bits_extracted, result.data.bits_used);
  assert.equal(result.data.encryption, 'none');
  assert.match(result.data.integrity, /unauthenticated/);
  assert.equal(recovered.data.whole_image_authenticated, false);
  assert.equal(recovered.data.origin_verified, false);
  assert.equal(recovered.data.integrity_scope, 'embedded_payload_only');
});

test('received multipart text is preserved, including browser LF-to-CRLF transport normalization', async () => {
  const endpoint = await harness('encodeImageData');
  const req = request(png(), { message: 'first line\nsecond line' });
  const receivedText = (await req.clone().formData()).get('message');
  assert.equal(receivedText, 'first line\r\nsecond line');
  const result = await endpoint.request(req);
  assert.equal(result.status, 200);
  const recovered = await decode(Buffer.from(await endpoint.uploads[0].arrayBuffer()));
  assert.equal(recovered.data.decoded_message, receivedText);
});

test('strict JPEG input produces a valid PNG that round-trips, without a second lossy compression', async () => {
  const input = jpeg.encode(pixels(64, 64), 90).data;
  const baseline = jpeg.decode(input, { useTArray: true, formatAsRGBA: true, tolerantDecoding: false });
  const result = await encode(input, 'JPEG cover → PNG output', undefined, { type: 'image/jpeg' });
  const output = PNG.sync.read(result.bytes);
  for (let i = 0; i < output.data.length; i++) {
    if (i % 4 === 3) assert.equal(output.data[i], 255);
    else assert.ok(Math.abs(output.data[i] - baseline.data[i]) <= 1);
  }
  const recovered = await decode(result.bytes);
  assert.equal(recovered.data.decoded_message, 'JPEG cover → PNG output');
});

test('encrypted Unicode round trip uses the complete long non-ASCII password and random output', async () => {
  const password = 'é東京🔒'.repeat(10) + '-different-after-32';
  const message = 'A private synthetic payload: 🧪, café, שלום';
  const cover = png();
  const first = await encode(cover, message, password);
  const second = await encode(cover, message, password);
  assert.notDeepEqual(first.bytes, second.bytes);
  const result = await decode(first.bytes, password);
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.decoded_message, message);
  assert.equal(result.data.decryption, 'AES-256-GCM');
  assert.equal(result.data.kdf_iterations, 600000);
  assert.equal(result.data.key_derivation, 'PBKDF2-SHA256');
  assert.equal(result.data.format_version, 2);
  const wrong = await decode(first.bytes, 'é東京🔒'.repeat(10) + '-changed-after-32');
  assertNoPayload(wrong);
  assert.equal(wrong.data.code, 'PAYLOAD_AUTHENTICATION_FAILED');
});

test('password padding collisions are eliminated; missing and wrong passwords return no partial data', async () => {
  const encoded = await encode(png(), 'Synthetic secret', 'a');
  for (const password of [undefined, 'a0', 'incorrect']) {
    const result = await decode(encoded.bytes, password);
    assertNoPayload(result);
    assert.equal(result.data.code, password ? 'PAYLOAD_AUTHENTICATION_FAILED' : 'PASSWORD_REQUIRED');
  }
});

test('AES-GCM rejects payload and authenticated-header corruption', async () => {
  const result = await encode(png(), 'Synthetic authenticated message', 'test password');
  for (const bit of [44 * 8, 16 * 8, 32 * 8]) {
    const recovered = await decode(flipBit(result.bytes, bit), 'test password');
    assertNoPayload(recovered);
    assert.equal(recovered.data.code, 'PAYLOAD_AUTHENTICATION_FAILED');
  }
});

test('plaintext checksum rejects payload corruption and never treats a comma as encryption', async () => {
  const result = await encode(png(), 'hello, this is plain text');
  assert.equal((await decode(result.bytes)).data.decoded_message, 'hello, this is plain text');
  const corrupted = await decode(flipBit(result.bytes, 44 * 8));
  assertNoPayload(corrupted);
  assert.equal(corrupted.data.code, 'PAYLOAD_CHECKSUM_FAILED');
  const unexpected = await decode(result.bytes, 'not an encryption switch');
  assertNoPayload(unexpected);
  assert.equal(unexpected.data.code, 'UNEXPECTED_PASSWORD');
});

test('unrelated carrier edits remain outside the explicitly reported authentication scope', async () => {
  const result = await encode(png(), 'Payload-only guarantee', 'scope password');
  const modified = PNG.sync.read(result.bytes);
  modified.data[modified.data.length - 4] ^= 128;
  const recovered = await decode(PNG.sync.write(modified), 'scope password');
  assert.equal(recovered.status, 200);
  assert.equal(recovered.data.decoded_message, 'Payload-only guarantee');
  assert.equal(recovered.data.whole_image_authenticated, false);
  assert.equal(recovered.data.origin_verified, false);
});

test('exact RGB capacity succeeds and one UTF-8 byte over fails before upload', async () => {
  const cover = png(16, 16); // 96 bytes total: 44-byte header + 32-byte checksum + 20 bytes text.
  const encoded = await encode(cover, 'x'.repeat(20));
  assert.equal(encoded.data.bits_used, 16 * 16 * 3);
  assert.equal((await decode(encoded.bytes)).data.decoded_message, 'x'.repeat(20));
  const endpoint = await harness('encodeImageData');
  for (const message of ['x'.repeat(21), '🔐'.repeat(6)]) {
    const result = await endpoint.request(request(cover, { message }));
    assert.equal(result.status, 400);
    assert.equal(result.data.code, 'CAPACITY_EXCEEDED');
  }
  assert.equal(endpoint.uploads.length, 0);
});

test('tiny carriers and truncated envelope capacity are rejected', async () => {
  const endpoint = await harness('encodeImageData');
  const tiny = await endpoint.request(request(png(1, 1), { message: 'x' }));
  assert.equal(tiny.data.code, 'CAPACITY_EXCEEDED');
  assert.equal(endpoint.uploads.length, 0);
  const result = await decode(png(1, 100));
  assertNoPayload(result);
  assert.equal(result.data.code, 'INVALID_PAYLOAD');
  const complete = await encode(png(16, 16), 'x'.repeat(20));
  const image = PNG.sync.read(complete.bytes);
  const shortened = PNG.sync.write({ width: 16, height: 15, data: image.data.subarray(0, 16 * 15 * 4) });
  const truncated = await decode(shortened);
  assertNoPayload(truncated);
  assert.equal(truncated.data.code, 'INVALID_PAYLOAD');
});

test('unknown versions, flags, impossible lengths, and ordinary images fail closed', async () => {
  const result = await encode(png(), 'format checks');
  for (const [index, value, code] of [[6, 3, 'UNSUPPORTED_PAYLOAD'], [7, 128, 'UNSUPPORTED_PAYLOAD'], [8, 255, 'INVALID_PAYLOAD'], [12, 255, 'INVALID_PAYLOAD']]) {
    const decoded = await decode(mutateByte(result.bytes, index, value));
    assertNoPayload(decoded);
    assert.equal(decoded.data.code, code);
  }
  const ordinary = await decode(png());
  assertNoPayload(ordinary);
  assert.equal(ordinary.data.code, 'UNSUPPORTED_PAYLOAD');
});

test('MIME mismatches, empty files, JPEG decode, and malformed images never upload', async () => {
  const endpoint = await harness('encodeImageData');
  const cover = png();
  const cases = [
    request(cover, { message: 'x', type: 'image/jpeg' }),
    request(Buffer.from('not an image'), { message: 'x' }),
    request(new Uint8Array(), { message: 'x' }),
    request(cover.subarray(0, cover.length - 3), { message: 'x' }),
    request(Buffer.from([255, 216, 255, 217]), { message: 'x', type: 'image/jpeg' }),
  ];
  const chunk = Buffer.from(cover); chunk.writeUInt32BE(0xffffffff, 33);
  cases.push(request(chunk, { message: 'x' }));
  const crc = Buffer.from(cover); crc[crc.length - 1] ^= 1;
  cases.push(request(crc, { message: 'x' }));
  for (const req of cases) {
    const result = await endpoint.request(req);
    assert.ok(result.status >= 400 && result.status < 500, JSON.stringify(result));
    assert.equal(result.data.success, undefined);
  }
  assert.equal(endpoint.uploads.length, 0);
  const decoder = await harness('decodeImageData');
  const jpegInput = jpeg.encode(pixels(32, 32), 90).data;
  const result = await decoder.request(request(jpegInput, { type: 'image/jpeg' }));
  assert.equal(result.status, 415);
});

test('PNG dimensions and unsupported interlacing are rejected before pixel allocation', async () => {
  const endpoint = await harness('encodeImageData');
  const oversize = Buffer.from(png());
  oversize.writeUInt32BE(100000, 16);
  const result = await endpoint.request(request(oversize, { message: 'x' }));
  assert.equal(result.status, 413);
  assert.equal(result.data.code, 'IMAGE_DIMENSIONS');
  const interlaced = Buffer.from(png()); interlaced[28] = 1;
  const unsupported = await endpoint.request(request(interlaced, { message: 'x' }));
  assert.equal(unsupported.status, 415);
  assert.equal(unsupported.data.code, 'UNSUPPORTED_IMAGE');
  assert.equal(endpoint.uploads.length, 0);
});

test('JPEG declared dimensions are bounded before decoding', async () => {
  const endpoint = await harness('encodeImageData');
  const image = Buffer.from(jpeg.encode(pixels(32, 32), 90).data);
  const sof = image.indexOf(Buffer.from([255, 192]));
  assert.ok(sof > 0);
  image.writeUInt16BE(9000, sof + 7);
  const result = await endpoint.request(request(image, { message: 'x', type: 'image/jpeg' }));
  assert.equal(result.status, 413);
  assert.equal(result.data.code, 'IMAGE_DIMENSIONS');
  assert.equal(endpoint.uploads.length, 0);
});

test('typed fields, required values, and duplicate fields fail before upload', async () => {
  const endpoint = await harness('encodeImageData');
  const cover = png();
  const cases = [
    request(undefined, { message: 'x' }),
    request(cover),
    request(cover, { message: '' }),
    request(undefined, { message: 'x', append: f => f.append('image_file', 'not a file') }),
    request(cover, { message: 'x', append: f => f.append('message', 'duplicate') }),
    request(cover, { message: 'x', append: f => f.append('password', new File(['file'], 'password.txt')) }),
    request(cover, { append: f => f.append('message', new File(['file'], 'message.txt')) }),
  ];
  for (const req of cases) assert.equal((await endpoint.request(req)).status, 400);
  assert.equal(endpoint.uploads.length, 0);
});

test('file, message and password size limits are enforced before upload', async () => {
  const endpoint = await harness('encodeImageData');
  const cases = [
    request(new Uint8Array(LIMIT + 1), { message: 'x' }),
    request(png(), { message: 'x'.repeat(1024 * 1024 + 1) }),
    request(png(), { message: 'x', password: 'é'.repeat(2049) }),
  ];
  for (const req of cases) assert.equal((await endpoint.request(req)).status, 413);
  assert.equal(endpoint.uploads.length, 0);
});

test('streamed body is bounded without Content-Length and cancels oversized input', async () => {
  const endpoint = await harness('encodeImageData');
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(1024 * 1024)); },
    cancel() { cancelled = true; },
  });
  const req = new Request('https://example.invalid/function', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=synthetic' }, body, duplex: 'half' });
  assert.equal(req.headers.has('content-length'), false);
  const result = await endpoint.request(req);
  assert.equal(result.status, 413);
  assert.equal(result.data.code, 'REQUEST_TOO_LARGE');
  assert.equal(cancelled, true);
  assert.equal(endpoint.uploads.length, 0);
});

test('authentication and HTTP method guards prevent image processing and uploads', async () => {
  const endpoint = await harness('encodeImageData', { authenticated: false });
  const unauthenticated = await endpoint.request(request(png(), { message: 'x' }));
  assert.equal(unauthenticated.status, 401);
  const get = await endpoint.request(new Request('https://example.invalid/function'));
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  assert.equal(endpoint.uploads.length, 0);
});

test('provider errors do not disclose internal details or claim success', async () => {
  const endpoint = await harness('encodeImageData', { uploadFails: true });
  const result = await endpoint.request(request(png(), { message: 'synthetic' }));
  assert.equal(result.status, 500);
  assert.equal(result.data.code, 'ENCODE_FAILED');
  assert.equal(result.data.success, undefined);
  assert.doesNotMatch(JSON.stringify(result.data), /sensitive detail/);
});

test('high-entropy JPEG that would produce an oversized PNG is rejected before upload', async () => {
  const endpoint = await harness('encodeImageData');
  const image = jpeg.encode(pixels(2000, 2000), 90).data;
  assert.ok(image.length < LIMIT, `fixture is ${image.length} bytes`);
  const result = await endpoint.request(request(image, { message: 'output size check', type: 'image/jpeg' }));
  assert.equal(result.status, 413, JSON.stringify(result.data));
  assert.equal(result.data.code, 'IMAGE_TOO_LARGE');
  assert.equal(endpoint.uploads.length, 0);
});
