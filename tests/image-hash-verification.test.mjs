import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = ts.transpileModule(
  readFileSync(new URL('../base44/functions/getImageHashLog/entry.ts', import.meta.url), 'utf8').replace(/^import .*\n/, ''),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } },
).outputText;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 4096;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMZkAAAAASUVORK5CYII=', 'base64');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const fixture = {
  id: 'log-1', imageId: 'image-1', hash: 'a'.repeat(64),
  imageFileHash: digest(png), hotspotsSnapshot: '[]',
  ownerEmail: 'owner@example.test', created_date: '2026-12-04T00:00:00Z',
};

function harness(options = {}) {
  const reads = [];
  let serve;
  const sdk = {
    auth: { me: async () => {
      if (options.authError) throw new Error('synthetic auth failure');
      return options.user === null ? null : { id: 'owner-1', email: 'owner@example.test' };
    } },
    entities: {
      ImageHashLog: { filter: async (filter) => {
        reads.push(['log', filter.id]);
        return options.logs || [{ ...fixture, ...options.log }];
      } },
      InteractiveImage: { filter: async (filter) => {
        reads.push(['image', filter.id]);
        return options.images || [{ id: 'image-1', name: 'Example', fileUrl: 'https://example.test/image.png' }];
      } },
    },
  };
  Object.defineProperty(sdk, 'asServiceRole', { get() { throw new Error('Service role is forbidden in verification'); } });
  vm.runInNewContext(source, {
    createClientFromRequest: () => sdk,
    Deno: { serve: (handler) => { serve = handler; } },
    Response, URL, TextDecoder, Uint8Array, crypto: webcrypto, atob, btoa,
    fetch() { throw new Error('Verification must not fetch a URL'); },
  }, { filename: 'getImageHashLog/entry.ts' });
  return {
    reads,
    async invoke(req) {
      const response = await serve(req);
      return { status: response.status, data: await response.json() };
    },
  };
}

function request(body, query = '', headers = {}) {
  return new Request('https://app.example.test/getImageHashLog' + query, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
}

test('legacy GET and actual frontend POST can read a record without asserting verification', async () => {
  for (const req of [new Request('https://app.example.test/getImageHashLog?logId=log-1'), request({ logId: 'log-1' })]) {
    const h = harness();
    const { status, data } = await h.invoke(req);
    assert.equal(status, 200);
    assert.equal(data.success, true);
    assert.equal(data.verification.status, 'unverifiable');
    assert.equal(data.verification.verified, false);
    assert.equal(data.verification.reason, 'NO_FILE_SUBMITTED');
    assert.equal(data.log.createdAt, fixture.created_date);
    assert.deepEqual(h.reads, [['log', 'log-1'], ['image', 'image-1']]);
  }
});

test('matching submitted PNG bytes are hashed with real SHA-256', async () => {
  const { status, data } = await harness().invoke(request({ logId: 'log-1', imageBase64: png.toString('base64') }));
  assert.equal(status, 200);
  assert.equal(data.verification.status, 'match');
  assert.equal(data.verification.verified, true);
  assert.equal(data.verification.scope, 'submitted_file_bytes');
  assert.equal(data.verification.actualHash, digest(png));
  assert.equal(data.verification.fileSize, png.length);
});

test('one changed byte and an unrelated file both produce a mismatch', async () => {
  const changed = Buffer.from(png);
  changed[changed.length - 1] ^= 1;
  for (const bytes of [changed, Buffer.from('different file')]) {
    const { status, data } = await harness().invoke(request({ logId: 'log-1', imageBase64: bytes.toString('base64') }));
    assert.equal(status, 200);
    assert.equal(data.verification.status, 'mismatch');
    assert.equal(data.verification.verified, false);
    assert.equal(data.verification.actualHash, digest(bytes));
  }
});

test('a client-supplied matching hash cannot substitute for actual file bytes', async () => {
  const { data } = await harness().invoke(request({ logId: 'log-1', hash: fixture.imageFileHash, imageFileHash: fixture.imageFileHash }));
  assert.equal(data.verification.status, 'unverifiable');
  assert.equal(data.verification.verified, false);
  assert.equal(data.verification.actualHash, null);
});

test('missing and malformed stored hashes remain unverifiable', async () => {
  for (const imageFileHash of [undefined, null, '', 'not-a-digest', 'a'.repeat(63), 'g'.repeat(64)]) {
    const { status, data } = await harness({ log: { imageFileHash } })
      .invoke(request({ logId: 'log-1', imageBase64: png.toString('base64') }));
    assert.equal(status, 200);
    assert.equal(data.verification.status, 'unverifiable');
    assert.equal(data.verification.verified, false);
    assert.equal(data.verification.reason, 'STORED_FILE_HASH_UNAVAILABLE');
  }
});

test('uppercase hexadecimal stored digests preserve valid matches', async () => {
  const { data } = await harness({ log: { imageFileHash: fixture.imageFileHash.toUpperCase() } })
    .invoke(request({ logId: 'log-1', imageBase64: png.toString('base64') }));
  assert.equal(data.verification.status, 'match');
});

test('authentication is required before parsing or entity reads', async () => {
  for (const options of [{ user: null }, { authError: true }]) {
    const h = harness(options);
    const { status } = await h.invoke(request({ logId: 'log-1' }));
    assert.equal(status, 401);
    assert.deepEqual(h.reads, []);
  }
});

test('an inaccessible log stays not found with no service-role fallback', async () => {
  const h = harness({ logs: [] });
  const { status, data } = await h.invoke(request({ logId: 'other-users-log', imageBase64: png.toString('base64') }));
  assert.equal(status, 404);
  assert.equal(data.verification, undefined);
  assert.deepEqual(h.reads, [['log', 'other-users-log']]);
});

test('query/body ambiguity and malformed IDs are rejected before reads', async () => {
  for (const req of [request({ logId: 'other' }, '?logId=log-1'), request({ logId: 123 }), request({}), request({ logId: 'a'.repeat(201) })]) {
    const h = harness();
    assert.equal((await h.invoke(req)).status, 400);
    assert.deepEqual(h.reads, []);
  }
});

test('malformed, empty, noncanonical, URL and data-URL inputs are rejected', async () => {
  for (const imageBase64 of ['', null, 3, [], '!!!=', 'YQ=', 'YR==', 'YQ==\n', 'https://localhost/image', 'data:image/png;base64,YQ==']) {
    const { status, data } = await harness().invoke(request({ logId: 'log-1', imageBase64 }));
    assert.equal(status, 400, String(imageBase64));
    assert.equal(data.verification, undefined);
  }
});

test('declared oversized requests are rejected before reading body or records', async () => {
  const h = harness();
  const { status } = await h.invoke(request({ logId: 'log-1' }, '', { 'content-length': String(MAX_REQUEST_BYTES + 1) }));
  assert.equal(status, 413);
  assert.deepEqual(h.reads, []);
});

test('chunked oversized requests are bounded without Content-Length', async () => {
  const h = harness();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_REQUEST_BYTES));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  const req = new Request('https://app.example.test/getImageHashLog', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half',
  });
  assert.equal((await h.invoke(req)).status, 413);
  assert.deepEqual(h.reads, []);
});

test('exactly 10 MB is accepted and the next byte is rejected despite base64 rounding', async () => {
  const bytes = Buffer.alloc(MAX_IMAGE_BYTES, 42);
  const { status, data } = await harness({ log: { imageFileHash: digest(bytes) } })
    .invoke(request({ logId: 'log-1', imageBase64: bytes.toString('base64') }));
  assert.equal(status, 200);
  assert.equal(data.verification.status, 'match');
  assert.equal(data.verification.fileSize, MAX_IMAGE_BYTES);
  const tooBig = Buffer.alloc(MAX_IMAGE_BYTES + 1, 42);
  assert.equal((await harness().invoke(request({ logId: 'log-1', imageBase64: tooBig.toString('base64') }))).status, 413);
});

test('malformed snapshots and missing image metadata do not fabricate whole-record verification', async () => {
  const { status, data } = await harness({ log: { hotspotsSnapshot: '{broken', hash: undefined }, images: [] })
    .invoke(request({ logId: 'log-1', imageBase64: png.toString('base64') }));
  assert.equal(status, 200);
  assert.equal(data.verification.status, 'match');
  assert.equal(data.verification.scope, 'submitted_file_bytes');
  assert.equal(data.log.snapshotAvailable, false);
  assert.deepEqual(data.log.hotspotsSnapshot, []);
  assert.equal(data.log.hash, null);
  assert.equal(data.log.imageUrl, undefined);
});

test('unsupported methods, invalid JSON, and non-JSON content fail explicitly', async () => {
  const cases = [
    [new Request('https://app.example.test/getImageHashLog', { method: 'DELETE' }), 405],
    [new Request('https://app.example.test/getImageHashLog', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }), 400],
    [request([]), 400],
    [request(null), 400],
    [request({ logId: 'log-1' }, '', { 'content-type': 'text/plain' }), 415],
  ];
  for (const [req, expectedStatus] of cases) {
    const h = harness();
    assert.equal((await h.invoke(req)).status, expectedStatus);
    assert.deepEqual(h.reads, []);
  }
});
