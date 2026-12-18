import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import pngjs from 'pngjs';
import jsQR from 'jsqr';
import { embedPayload, readPayload } from '../../src/components/qr/pngPayload.js';
import {
  decodePng, decodeStegoPng, embedPixelPayload, encodeStegoPng,
  generateVerifiedQrPng, pngDimensions, readPixelPayload, validatePngContainer,
} from './mcpQrCodec.js';

const { PNG } = pngjs;
function image(width = 128, height = 128, alpha = 255) {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 20; png.data[i + 1] = 130; png.data[i + 2] = 220; png.data[i + 3] = alpha;
  }
  return PNG.sync.write(png);
}

test('rendered QR PNG decodes to the exact requested URL using an independent reader', async () => {
  const payload = 'https://glyphlock.io/?campaign=night&name=Caf%C3%A9';
  const result = await generateVerifiedQrPng(payload, 512, { QRCode, PNG, jsQR });
  const decoded = decodePng(result.bytes, PNG);
  assert.equal(decoded.width, 512);
  assert.equal(jsQR(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height).data, payload);
  assert.equal(result.qr_verified, true);
});

test('QR generation fails visibly when payload exceeds actual library capacity', async () => {
  await assert.rejects(generateVerifiedQrPng(`https://glyphlock.io/${'x'.repeat(1900)}`, 512, { QRCode, PNG, jsQR }), { code: 'QR_RENDER_FAILED' });
});

test('PNG codec survives real serialization and remains browser compatible in both directions', () => {
  for (const payload of ['https://glyphlock.io/', 'Café 🌵 — 入口', 'before<<<END>>>after']) {
    const result = encodeStegoPng(image(), payload, PNG);
    const png = decodePng(result.bytes, PNG);
    assert.equal(readPayload(png.data), payload);
    assert.equal(decodeStegoPng(result.bytes, PNG).payload, payload);
    assert.equal(result.round_trip_verified, true);
    assert.equal(result.checksum_verified, true);
    assert.equal(result.encryption, 'none');
    const browserPixels = new Uint8ClampedArray(8192).fill(255);
    embedPayload(browserPixels, payload);
    assert.equal(readPixelPayload(browserPixels).payload, payload);
  }
});

test('transparent source colors composite onto white and opaque RGB changes only by low bits', () => {
  const result = encodeStegoPng(image(128, 128, 127), 'https://glyphlock.io/', PNG);
  const decoded = decodePng(result.bytes, PNG);
  assert.equal(result.alpha_flattened, true);
  for (let i = 0; i < decoded.data.length; i += 4) assert.equal(decoded.data[i + 3], 255);
  const opaque = decodePng(image(), PNG);
  const pixels = Uint8Array.from(opaque.data);
  embedPixelPayload(pixels, 'https://glyphlock.io/');
  for (let i = 0; i < pixels.length; i++) {
    assert.ok(Math.abs(pixels[i] - opaque.data[i]) <= 1);
    if (i % 4 === 3) assert.equal(pixels[i], opaque.data[i]);
  }
});

test('truncation, damaged payload, blank PNG and insufficient capacity have explicit errors', () => {
  assert.throws(() => decodePng(new Uint8Array([1, 2, 3]), PNG), { code: 'INVALID_PNG' });
  assert.throws(() => encodeStegoPng(image(1, 1), 'https://glyphlock.io/', PNG), { code: 'INSUFFICIENT_CAPACITY' });
  assert.throws(() => decodeStegoPng(image(), PNG), { code: 'PAYLOAD_NOT_FOUND' });
  const result = encodeStegoPng(image(), 'https://glyphlock.io/', PNG);
  const png = decodePng(result.bytes, PNG);
  png.data[169] ^= 1;
  assert.throws(() => decodeStegoPng(PNG.sync.write(png), PNG), { code: 'DAMAGED_PAYLOAD' });
  assert.throws(() => decodePng(result.bytes.subarray(0, 40), PNG), { code: 'INVALID_PNG' });
});

test('PNG container requires a complete final IEND, valid CRCs, and no trailing bytes', () => {
  const original = image();
  assert.deepEqual(validatePngContainer(original), { width: 128, height: 128 });
  const noDecoder = { sync: { read() { assert.fail('malformed container must be rejected before pixel decoding'); } } };
  // Remove IEND entirely or truncate its CRC, even though IDAT is complete.
  assert.throws(() => decodePng(original.subarray(0, original.length - 12), noDecoder), { code: 'INVALID_PNG' });
  assert.throws(() => decodePng(original.subarray(0, original.length - 1), noDecoder), { code: 'INVALID_PNG' });
  assert.throws(() => decodePng(Buffer.concat([original, Buffer.from([0])]), noDecoder), { code: 'INVALID_PNG' });
  assert.throws(() => decodePng(Buffer.concat([original, original]), noDecoder), { code: 'INVALID_PNG' });
  const damagedHeaderCrc = Buffer.from(original);
  damagedHeaderCrc[29] ^= 1;
  assert.throws(() => decodePng(damagedHeaderCrc, noDecoder), { code: 'INVALID_PNG' });
  const damagedDataCrc = Buffer.from(original);
  let offset = 8;
  while (damagedDataCrc.toString('ascii', offset + 4, offset + 8) !== 'IDAT') offset += damagedDataCrc.readUInt32BE(offset) + 12;
  damagedDataCrc[offset + 8 + damagedDataCrc.readUInt32BE(offset)] ^= 1;
  assert.throws(() => decodePng(damagedDataCrc, noDecoder), { code: 'INVALID_PNG' });
  // Unknown ancillary chunks are otherwise skippable, but their CRC is still
  // mandatory. This empty tEXt chunk deliberately contains an invalid CRC.
  const invalidAncillary = Buffer.from([0, 0, 0, 0, 116, 69, 88, 116, 0, 0, 0, 0]);
  const withBadAncillary = Buffer.concat([original.subarray(0, 33), invalidAncillary, original.subarray(33)]);
  assert.throws(() => decodePng(withBadAncillary, noDecoder), { code: 'INVALID_PNG' });
  assert.throws(() => validatePngContainer(original.subarray(0, original.length - 12)), { code: 'INVALID_PNG' });
});

test('oversized advertised PNG dimensions are rejected before the decoder allocates pixels', () => {
  const bytes = Uint8Array.from(image());
  new DataView(bytes.buffer).setUint32(16, 100000);
  assert.throws(() => pngDimensions(bytes), { code: 'IMAGE_TOO_LARGE' });
  assert.throws(() => decodePng(bytes, { sync: { read() { assert.fail('decoder must not be invoked'); } } }), { code: 'IMAGE_TOO_LARGE' });
});

test('interlaced inputs fail closed before the library enters its unbounded inflater', () => {
  const bytes = Uint8Array.from(image());
  bytes[28] = 1;
  assert.throws(() => decodePng(bytes, { sync: { read() { assert.fail('decoder must not be invoked'); } } }), { code: 'UNSUPPORTED_PNG' });
});

test('legacy payloads remain readable without claiming a nonexistent checksum', () => {
  const png = decodePng(image(), PNG);
  let bit = 0;
  for (const character of 'legacy link<<<END>>>') {
    for (let shift = 7; shift >= 0; shift--) {
      const index = bit + Math.floor(bit / 3);
      png.data[index] = (png.data[index] & 254) | ((character.charCodeAt(0) >> shift) & 1);
      bit++;
    }
  }
  const decoded = decodeStegoPng(PNG.sync.write(png), PNG);
  assert.equal(decoded.payload, 'legacy link');
  assert.equal(decoded.format, 'GLQR_LEGACY');
  assert.equal(decoded.checksum_verified, false);
});
