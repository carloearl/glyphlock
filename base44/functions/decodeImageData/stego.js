import { PNG } from 'npm:pngjs@7.0.0';
import jpeg from 'npm:jpeg-js@0.4.4';
import { Buffer } from 'node:buffer';

// Each Base44 function deploys its own folder. Keep this file identical in both
// encodeImageData/ and decodeImageData/; do not import across function folders.
// Format v2: GLSTEG (6 bytes), version (1), flags (1), UTF-8 length (4 BE),
// stored length (4 BE), PBKDF2 salt (16), GCM IV (12), then stored payload.
// Flags 0: UTF-8 + SHA-256(header || UTF-8); salt/IV are zero. NOT authenticated.
// Flags 1: AES-256-GCM ciphertext + 16-byte tag; header is authenticated AAD.
// Authentication covers this envelope, not the remaining image or its origin.
const MAGIC = new TextEncoder().encode('GLSTEG');
const VERSION = 2;
const HEADER_BYTES = 44;
const ITERATIONS = 600_000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGE_BYTES = 1024 * 1024;
const MAX_PASSWORD_BYTES = 4096;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + MAX_MESSAGE_BYTES + MAX_PASSWORD_BYTES + 64 * 1024;
const MAX_PIXELS = 8_000_000;
const MAX_DIMENSION = 8192;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const utf8 = new TextEncoder();

export class StegoError extends Error {
  constructor(message, code = 'INVALID_INPUT', status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function fail(message, code = 'INVALID_INPUT', status = 400) {
  throw new StegoError(message, code, status);
}

export async function readForm(req, requireMessage) {
  const type = req.headers.get('content-type') || '';
  if (!/^multipart\/form-data\s*;/i.test(type)) fail('Multipart form data is required');
  const declared = req.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || !Number.isSafeInteger(Number(declared)))) {
    fail('Invalid content length');
  }
  if (declared !== null && Number(declared) > MAX_REQUEST_BYTES) {
    fail('Request is too large', 'REQUEST_TOO_LARGE', 413);
  }
  if (!req.body) fail('Request body is required');
  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel();
        fail('Request is too large', 'REQUEST_TOO_LARGE', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let form;
  try {
    form = await new Response(new Blob(chunks), { headers: { 'content-type': type } }).formData();
  } catch {
    fail('Malformed multipart form data');
  }
  if ([...form.keys()].length > 8) fail('Too many form fields');
  for (const field of ['image_file', 'message', 'password']) {
    if (form.getAll(field).length > 1) fail(`Duplicate ${field} field`);
  }
  const imageFile = form.get('image_file');
  // Preserve UTF-8 of the received text field. Browser multipart serialization
  // may already have normalized LF to CRLF; do not normalize it a second time.
  const message = form.get('message');
  const password = form.get('password');
  if (!(imageFile instanceof File)) fail('An image file is required');
  if (imageFile.size === 0) fail('Image file is empty');
  if (imageFile.size > MAX_IMAGE_BYTES) fail('Image exceeds 10 MiB', 'IMAGE_TOO_LARGE', 413);
  if (requireMessage && (typeof message !== 'string' || message.length === 0)) {
    fail('A nonempty text message is required');
  }
  if (message !== null && typeof message !== 'string') fail('Message must be text');
  if (typeof message === 'string' && utf8.encode(message).length > MAX_MESSAGE_BYTES) {
    fail('Message exceeds 1 MiB of UTF-8', 'MESSAGE_TOO_LARGE', 413);
  }
  if (password !== null && typeof password !== 'string') fail('Password must be text');
  if (typeof password === 'string' && utf8.encode(password).length > MAX_PASSWORD_BYTES) {
    fail('Password exceeds 4096 UTF-8 bytes', 'PASSWORD_TOO_LARGE', 413);
  }
  return { imageFile, message: message || '', password: password || '' };
}

function dimensions(width, height) {
  if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) {
    fail('Image dimensions exceed 8192 per side or 8 megapixels', 'IMAGE_DIMENSIONS', 413);
  }
}

function checkPng(bytes) {
  if (bytes.length < 33 || !PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) fail('Invalid PNG signature', 'INVALID_IMAGE');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = 8, chunks = 0, seenHeader = false, seenData = false, endedData = false, seenEnd = false;
  let width = 0, height = 0;
  while (position < bytes.length) {
    if (++chunks > 4096 || position + 12 > bytes.length) fail('Invalid PNG chunk framing', 'INVALID_IMAGE');
    const length = view.getUint32(position);
    if (length > bytes.length - position - 12) fail('Truncated PNG chunk', 'INVALID_IMAGE');
    const type = String.fromCharCode(...bytes.subarray(position + 4, position + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) fail('Invalid PNG chunk type', 'INVALID_IMAGE');
    if (!seenHeader && (type !== 'IHDR' || length !== 13)) fail('PNG must begin with IHDR', 'INVALID_IMAGE');
    if (type === 'IHDR') {
      if (seenHeader || length !== 13) fail('Invalid PNG header', 'INVALID_IMAGE');
      seenHeader = true;
      width = view.getUint32(position + 8);
      height = view.getUint32(position + 12);
      dimensions(width, height);
      const depth = bytes[position + 16], color = bytes[position + 17];
      const validDepths = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
      if (!validDepths[color]?.includes(depth) || bytes[position + 18] !== 0 || bytes[position + 19] !== 0) {
        fail('Unsupported PNG pixel format', 'UNSUPPORTED_IMAGE', 415);
      }
      // pngjs uses an unbounded inflater for interlaced input. Do not enter it.
      if (bytes[position + 20] !== 0) fail('Interlaced PNG is not supported; export a noninterlaced PNG', 'UNSUPPORTED_IMAGE', 415);
    } else if (['acTL', 'fcTL', 'fdAT'].includes(type)) {
      fail('Animated PNG is not supported', 'UNSUPPORTED_IMAGE', 415);
    } else if (type === 'IDAT') {
      if (endedData) fail('Noncontiguous PNG image data', 'INVALID_IMAGE');
      seenData = true;
    } else {
      if (seenData) endedData = true;
      if (type === 'IEND') {
        if (length !== 0 || !seenData || position + 12 !== bytes.length) fail('Invalid PNG end chunk', 'INVALID_IMAGE');
        seenEnd = true;
      }
    }
    position += length + 12;
  }
  if (!seenHeader || !seenData || !seenEnd) fail('Incomplete PNG', 'INVALID_IMAGE');
  return { width, height };
}

function checkJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) {
    fail('Invalid or truncated JPEG', 'INVALID_IMAGE');
  }
  let position = 2, frame = null;
  while (position < bytes.length - 2) {
    if (bytes[position++] !== 255) fail('Invalid JPEG marker', 'INVALID_IMAGE');
    while (bytes[position] === 255) position++;
    const marker = bytes[position++];
    if (marker === 218) break; // Start of entropy-coded scan; jpeg-js validates it.
    if (position + 2 > bytes.length) fail('Truncated JPEG segment', 'INVALID_IMAGE');
    const length = (bytes[position] << 8) | bytes[position + 1];
    if (length < 2 || position + length > bytes.length) fail('Invalid JPEG segment', 'INVALID_IMAGE');
    if ([192, 193, 194].includes(marker)) {
      if (frame || length < 11 || bytes[position + 2] !== 8) fail('Unsupported JPEG frame', 'UNSUPPORTED_IMAGE', 415);
      const height = (bytes[position + 3] << 8) | bytes[position + 4];
      const width = (bytes[position + 5] << 8) | bytes[position + 6];
      dimensions(width, height);
      frame = { width, height };
    }
    position += length;
  }
  if (!frame) fail('JPEG has no supported frame', 'INVALID_IMAGE');
  return frame;
}

export async function readImage(file, allowJpeg) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPng = PNG_SIGNATURE.every((byte, i) => bytes[i] === byte);
  const isJpeg = bytes[0] === 255 && bytes[1] === 216;
  const mime = file.type.toLowerCase();
  if ((!isPng && !isJpeg) || (isPng && mime !== 'image/png') || (isJpeg && !['image/jpeg', 'image/jpg'].includes(mime))) {
    fail('Image bytes and PNG/JPEG media type must match', 'IMAGE_TYPE_MISMATCH', 415);
  }
  if (isJpeg && !allowJpeg) fail('Decode requires an original GlyphLock v2 PNG', 'UNSUPPORTED_IMAGE', 415);
  const frame = isPng ? checkPng(bytes) : checkJpeg(bytes);
  let decoded;
  try {
    decoded = isPng
      ? PNG.sync.read(Buffer.from(bytes), { checkCRC: true })
      : jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, tolerantDecoding: false, maxResolutionInMP: 8, maxMemoryUsageInMB: 128 });
  } catch {
    fail('Image could not be decoded safely', 'INVALID_IMAGE');
  }
  if (decoded.width !== frame.width || decoded.height !== frame.height || decoded.data.length !== frame.width * frame.height * 4) {
    fail('Invalid decoded image dimensions', 'INVALID_IMAGE');
  }
  return decoded;
}

export function writeImage(image) {
  const bytes = PNG.sync.write(image, { colorType: 6, inputColorType: 6, bitDepth: 8, inputHasAlpha: true });
  if (bytes.length > MAX_IMAGE_BYTES) fail('Encoded PNG exceeds 10 MiB; use a smaller cover image', 'IMAGE_TOO_LARGE', 413);
  return new Uint8Array(bytes);
}

function slot(bit) { return Math.floor(bit / 3) * 4 + bit % 3; }

function extract(image, length) {
  if (!Number.isSafeInteger(length) || length < 0 || length * 8 > image.width * image.height * 3) {
    fail('Incomplete or invalid hidden payload', 'INVALID_PAYLOAD');
  }
  const result = new Uint8Array(length);
  for (let i = 0; i < length * 8; i++) result[i >>> 3] |= (image.data[slot(i)] & 1) << (7 - i % 8);
  return result;
}

async function deriveKey(password, salt, usage) {
  const keyMaterial = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, keyMaterial, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

function concat(a, b) {
  const result = new Uint8Array(a.length + b.length);
  result.set(a); result.set(b, a.length);
  return result;
}

export async function encodeMessage(image, message, password) {
  const plain = utf8.encode(message);
  const encrypted = password.length > 0;
  const storedLength = plain.length + (encrypted ? 16 : 32);
  const totalLength = HEADER_BYTES + storedLength;
  if (totalLength * 8 > image.width * image.height * 3) fail('Message exceeds this image’s RGB capacity', 'CAPACITY_EXCEEDED');
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC);
  header[6] = VERSION; header[7] = encrypted ? 1 : 0;
  const view = new DataView(header.buffer);
  view.setUint32(8, plain.length); view.setUint32(12, storedLength);
  let stored;
  if (encrypted) {
    crypto.getRandomValues(header.subarray(16, 32));
    crypto.getRandomValues(header.subarray(32, 44));
    const key = await deriveKey(password, header.subarray(16, 32), 'encrypt');
    stored = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: header.subarray(32, 44), additionalData: header, tagLength: 128 }, key, plain));
  } else {
    const checksum = new Uint8Array(await crypto.subtle.digest('SHA-256', concat(header, plain)));
    stored = concat(plain, checksum);
  }
  const payload = concat(header, stored);
  for (let i = 0; i < payload.length * 8; i++) {
    const index = slot(i);
    image.data[index] = (image.data[index] & 254) | ((payload[i >>> 3] >>> (7 - i % 8)) & 1);
  }
  return { bits: payload.length * 8, encrypted };
}

export async function decodeMessage(image, password) {
  const header = extract(image, HEADER_BYTES);
  if (!MAGIC.every((byte, i) => header[i] === byte)) fail('No GlyphLock v2 payload; legacy formats are unsupported', 'UNSUPPORTED_PAYLOAD');
  if (header[6] !== VERSION || ![0, 1].includes(header[7])) fail('Unsupported payload version or flags', 'UNSUPPORTED_PAYLOAD');
  const encrypted = header[7] === 1;
  const view = new DataView(header.buffer);
  const plainLength = view.getUint32(8), storedLength = view.getUint32(12);
  if (plainLength === 0 || plainLength > MAX_MESSAGE_BYTES || storedLength !== plainLength + (encrypted ? 16 : 32)) {
    fail('Invalid payload length', 'INVALID_PAYLOAD');
  }
  if (!encrypted && header.subarray(16).some(byte => byte !== 0)) fail('Invalid plaintext payload header', 'INVALID_PAYLOAD');
  const payload = extract(image, HEADER_BYTES + storedLength);
  const stored = payload.subarray(HEADER_BYTES);
  let plain;
  if (encrypted) {
    if (!password) fail('Password required for this encrypted payload', 'PASSWORD_REQUIRED');
    try {
      const key = await deriveKey(password, header.subarray(16, 32), 'decrypt');
      plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: header.subarray(32, 44), additionalData: header, tagLength: 128 }, key, stored));
    } catch {
      fail('Incorrect password or corrupted payload', 'PAYLOAD_AUTHENTICATION_FAILED');
    }
  } else {
    if (password) fail('This payload is not encrypted; omit the password', 'UNEXPECTED_PASSWORD');
    plain = stored.subarray(0, plainLength);
    const actual = new Uint8Array(await crypto.subtle.digest('SHA-256', concat(header, plain)));
    const expected = stored.subarray(plainLength);
    let difference = 0;
    for (let i = 0; i < 32; i++) difference |= actual[i] ^ expected[i];
    if (difference !== 0) fail('Payload checksum failed', 'PAYLOAD_CHECKSUM_FAILED');
  }
  if (plain.length !== plainLength) fail('Invalid payload length', 'INVALID_PAYLOAD');
  let message;
  try { message = new TextDecoder('utf-8', { fatal: true }).decode(plain); }
  catch { fail('Invalid UTF-8 payload', 'INVALID_PAYLOAD'); }
  return { message, encrypted, bits: payload.length * 8 };
}

export function resultMetadata(encrypted) {
  return {
    format_version: VERSION,
    image_format: 'image/png',
    integrity: encrypted ? 'AES-GCM authenticated payload' : 'SHA-256 checksum; unauthenticated',
    integrity_scope: 'embedded_payload_only',
    origin_verified: false,
    whole_image_authenticated: false,
    ...(encrypted ? { key_derivation: 'PBKDF2-SHA256', kdf_iterations: ITERATIONS } : {}),
  };
}
