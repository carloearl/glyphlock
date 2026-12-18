import { Buffer } from 'node:buffer';
import { MAX_ARTWORK_BYTES, MAX_ARTWORK_PIXELS, McpQrError } from './mcpQrPolicy.js';

// Wire-compatible with src/components/qr/pngPayload.js. Both directions are
// exercised against that browser codec in mcpQrCodec.test.js. This is not
// encryption, authentication, or a visible QR symbol.
const MAGIC = [71, 76, 81, 82, 2];
const HEADER_BYTES = MAGIC.length + 8;
const PAYLOAD_LIMIT = 65536;
const LEGACY_END = '<<<END>>>';
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function pngChunkCrc(bytes, start, end) {
  let crc = 0xffffffff;
  for (let offset = start; offset < end; offset++) crc = CRC_TABLE[(crc ^ bytes[offset]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// pngjs is a pixel decoder, not a strict container validator. Validate the
// complete byte range ourselves: truncated chunks, missing IEND and bad CRCs
// must not be accepted even if the decoder can recover some pixel data.
export function validatePngContainer(bytes) {
  const dimensions = pngDimensions(bytes);
  const invalid = () => new McpQrError(415, 'INVALID_PNG', 'The PNG container is incomplete, damaged, or contains invalid trailing data.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const depth = bytes[24];
  const colorType = bytes[25];
  const depthsByColor = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
  if (!depthsByColor[colorType]?.includes(depth) || bytes[26] !== 0 || bytes[27] !== 0) throw invalid();
  let offset = 8;
  let count = 0;
  let sawPalette = false;
  let sawData = false;
  let dataClosed = false;
  while (offset < bytes.length) {
    if (++count > 16384 || bytes.length - offset < 12) throw invalid();
    const length = view.getUint32(offset);
    if (length > 0x7fffffff || length > bytes.length - offset - 12) throw invalid();
    const typeOffset = offset + 4;
    const dataEnd = offset + 8 + length;
    const typeBytes = bytes.subarray(typeOffset, typeOffset + 4);
    if (!typeBytes.every((byte) => (byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122))) throw invalid();
    const type = Buffer.from(typeBytes).toString('ascii');
    // PNG names contain letters and have an uppercase reserved third byte.
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)) throw invalid();
    if (view.getUint32(dataEnd) !== pngChunkCrc(bytes, typeOffset, dataEnd)) throw invalid();
    if (count === 1 && (type !== 'IHDR' || length !== 13)) throw invalid();
    if (type === 'IHDR' && (count !== 1 || length !== 13)) throw invalid();
    if (sawData && type !== 'IDAT') dataClosed = true;
    if (type === 'PLTE') {
      if (sawPalette || sawData || [0, 4].includes(colorType) || !length || length > 768 || length % 3 !== 0
        || (colorType === 3 && length / 3 > 2 ** depth)) throw invalid();
      sawPalette = true;
    } else if (type === 'IDAT') {
      if (dataClosed || (colorType === 3 && !sawPalette)) throw invalid();
      sawData = true;
    } else if (type === 'IEND') {
      if (length !== 0 || !sawData || dataEnd + 4 !== bytes.length) throw invalid();
      return dimensions;
    } else if (type !== 'IHDR' && /^[A-Z]/.test(type)) {
      throw invalid(); // unknown critical chunks cannot be safely interpreted
    }
    offset = dataEnd + 4;
  }
  throw invalid(); // no complete, terminal IEND
}

function checksum(bytes) {
  let value = 2166136261;
  for (const byte of bytes) value = Math.imul(value ^ byte, 16777619);
  return value >>> 0;
}

const channel = (bit) => bit + Math.floor(bit / 3);
const capacity = (pixels) => Math.floor(pixels.length / 4 * 3 / 8);

export function pngDimensions(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 33 || bytes.length > MAX_ARTWORK_BYTES
    || !PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    throw new McpQrError(415, 'INVALID_PNG', 'Use an original PNG of at most 10 MiB.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || Buffer.from(bytes.subarray(12, 16)).toString('ascii') !== 'IHDR') {
    throw new McpQrError(415, 'INVALID_PNG', 'The PNG header is invalid.');
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (!width || !height || width > 16384 || height > 16384 || width * height > MAX_ARTWORK_PIXELS) {
    throw new McpQrError(413, 'IMAGE_TOO_LARGE', 'PNG artwork must be at most 16 megapixels and 16384 pixels per side.');
  }
  // pngjs 5 bounds the non-interlaced inflater, but not its interlaced path.
  // Fail closed before decompression rather than accept a compressed-data bomb.
  if (bytes[28] !== 0) {
    throw new McpQrError(415, 'UNSUPPORTED_PNG', 'This connector supports non-interlaced PNGs. Use GlyphLock’s browser decoder for an interlaced original.');
  }
  return { width, height };
}

export function decodePng(bytes, PNG) {
  const dimensions = validatePngContainer(bytes); // validate/bound before decompression
  let png;
  try { png = PNG.sync.read(Buffer.from(bytes), { checkCRC: true }); } catch {
    throw new McpQrError(415, 'INVALID_PNG', 'The PNG is damaged or uses an unsupported encoding.');
  }
  if (png.width !== dimensions.width || png.height !== dimensions.height
    || png.data.length !== dimensions.width * dimensions.height * 4) {
    throw new McpQrError(415, 'INVALID_PNG', 'The PNG pixel dimensions do not match its header.');
  }
  return png;
}

export function embedPixelPayload(pixels, payload) {
  const bytes = new TextEncoder().encode(payload);
  if (!bytes.length || bytes.length > PAYLOAD_LIMIT) throw new McpQrError(400, 'INVALID_PAYLOAD', 'Payload text must be 1 to 65536 UTF-8 bytes.');
  const data = new Uint8Array(HEADER_BYTES + bytes.length);
  if (data.length > capacity(pixels)) throw new McpQrError(400, 'INSUFFICIENT_CAPACITY', 'Choose a larger PNG for this URL.');
  data.set(MAGIC);
  const fields = new DataView(data.buffer);
  fields.setUint32(MAGIC.length, bytes.length);
  fields.setUint32(MAGIC.length + 4, checksum(bytes));
  data.set(bytes, HEADER_BYTES);
  for (let bit = 0; bit < data.length * 8; bit++) {
    const position = channel(bit);
    pixels[position] = (pixels[position] & 254) | ((data[bit >> 3] >> (7 - bit % 8)) & 1);
  }
}

export function readPixelPayload(pixels) {
  const available = capacity(pixels);
  const readByte = (offset) => {
    let value = 0;
    for (let bit = 0; bit < 8; bit++) value = value * 2 + (pixels[channel(offset * 8 + bit)] & 1);
    return value;
  };
  if (available >= HEADER_BYTES && MAGIC.every((byte, index) => readByte(index) === byte)) {
    const fields = Uint8Array.from({ length: 8 }, (_, index) => readByte(MAGIC.length + index));
    const view = new DataView(fields.buffer);
    const length = view.getUint32(0);
    const damaged = new McpQrError(422, 'DAMAGED_PAYLOAD', 'The hidden payload is damaged. Use the original PNG without resizing or resaving.');
    if (!length || length > PAYLOAD_LIMIT || length + HEADER_BYTES > available) throw damaged;
    const bytes = Uint8Array.from({ length }, (_, index) => readByte(HEADER_BYTES + index));
    if (checksum(bytes) !== view.getUint32(4)) throw damaged;
    let payload;
    try { payload = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { throw damaged; }
    return { payload, format: 'GLQR_V2', checksum_verified: true, encryption: 'none' };
  }
  let text = '';
  for (let i = 0; i < Math.min(available, PAYLOAD_LIMIT + LEGACY_END.length); i++) {
    text += String.fromCharCode(readByte(i));
    if (text.endsWith(LEGACY_END) && text.length > LEGACY_END.length) {
      return { payload: text.slice(0, -LEGACY_END.length), format: 'GLQR_LEGACY', checksum_verified: false, encryption: 'none' };
    }
  }
  throw new McpQrError(422, 'PAYLOAD_NOT_FOUND', 'No GlyphLock payload was found in this original PNG.');
}

export function encodeStegoPng(bytes, payload, PNG) {
  const png = decodePng(bytes, PNG);
  let flattened = false;
  // Match the browser encoder: transparent low bits do not survive canvas
  // premultiplication, so preserve visible color by compositing over white.
  for (let offset = 0; offset < png.data.length; offset += 4) {
    const alpha = png.data[offset + 3] / 255;
    if (alpha < 1) {
      flattened = true;
      for (let c = 0; c < 3; c++) png.data[offset + c] = Math.round(png.data[offset + c] * alpha + 255 * (1 - alpha));
      png.data[offset + 3] = 255;
    }
  }
  embedPixelPayload(png.data, payload);
  const output = PNG.sync.write(png, { colorType: 6, bitDepth: 8 });
  const reread = decodePng(output, PNG);
  const decoded = readPixelPayload(reread.data);
  if (decoded.payload !== payload || !decoded.checksum_verified) {
    throw new McpQrError(500, 'ROUND_TRIP_FAILED', 'The generated PNG failed its payload verification.');
  }
  return { bytes: output, width: png.width, height: png.height, alpha_flattened: flattened, ...decoded, round_trip_verified: true };
}

export function decodeStegoPng(bytes, PNG) {
  const png = decodePng(bytes, PNG);
  return { ...readPixelPayload(png.data), width: png.width, height: png.height };
}

export async function generateVerifiedQrPng(payload, size, { QRCode, PNG, jsQR }) {
  let matrix;
  try {
    matrix = QRCode.create(payload, { errorCorrectionLevel: 'H' });
  } catch {
    throw new McpQrError(422, 'QR_RENDER_FAILED', 'The URL cannot be rendered at this QR size. Shorten it or use a larger size.');
  }
  const modules = matrix.modules.size;
  const scale = Math.floor(size / (modules + 8));
  if (scale < 1) throw new McpQrError(422, 'QR_RENDER_FAILED', 'Choose a larger QR image size.');
  // Exact requested dimensions, integer module edges, and at least four full
  // quiet-zone modules. QRCode supplies the real encoded matrix; no image model
  // or hand-authored approximation is involved.
  const rendered = new PNG({ width: size, height: size });
  rendered.data.fill(255);
  const origin = Math.floor((size - modules * scale) / 2);
  for (let row = 0; row < modules; row++) {
    for (let column = 0; column < modules; column++) {
      if (!matrix.modules.get(row, column)) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const pixel = ((origin + row * scale + y) * size + origin + column * scale + x) * 4;
          rendered.data[pixel] = 0;
          rendered.data[pixel + 1] = 0;
          rendered.data[pixel + 2] = 0;
        }
      }
    }
  }
  const output = PNG.sync.write(rendered, { colorType: 6, bitDepth: 8 });
  const png = decodePng(output, PNG);
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'dontInvert' });
  if (!decoded || decoded.data !== payload) {
    throw new McpQrError(422, 'QR_VERIFICATION_FAILED', 'The generated QR did not decode to the exact URL. Shorten it or use a larger size.');
  }
  return { bytes: output, width: png.width, height: png.height, qr_verified: true };
}
