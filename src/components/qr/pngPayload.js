// GlyphLock PNG v2. Framing detects truncation and accidental damage.
// This is a transport format. It provides neither encryption nor proof of origin.
const magic = [71, 76, 81, 82, 2];
const header = magic.length + 8;
const legacyEnd = '<<<END>>>';
const limit = 65536;

function checksum(bytes) {
  let value = 2166136261;
  for (const byte of bytes) value = Math.imul(value ^ byte, 16777619);
  return value >>> 0;
}

export function capacity(pixels) {
  return Math.floor(pixels.length / 4 * 3 / 8);
}

function channel(bit) {
  return bit + Math.floor(bit / 3);
}

export function embedPayload(pixels, payload) {
  const bytes = new TextEncoder().encode(payload);
  if (!bytes.length || bytes.length > limit) throw new Error('Invalid QR text length.');
  const data = new Uint8Array(header + bytes.length);
  if (data.length > capacity(pixels)) throw new Error('Choose a larger image for this QR code.');
  data.set(magic);
  const view = new DataView(data.buffer);
  view.setUint32(magic.length, bytes.length);
  view.setUint32(magic.length + 4, checksum(bytes));
  data.set(bytes, header);
  for (let i = 0; i < data.length * 8; i++) {
    const pos = channel(i);
    pixels[pos] = (pixels[pos] & 254) | ((data[i >> 3] >> (7 - i % 8)) & 1);
  }
}

export function readPayload(pixels) {
  const available = capacity(pixels);
  const readByte = (offset) => {
    let n = 0;
    for (let bit = 0; bit < 8; bit++) n = n * 2 + (pixels[channel(offset * 8 + bit)] & 1);
    return n;
  };
  if (available >= header && magic.every((b, i) => readByte(i) === b)) {
    const fields = Uint8Array.from({length:8}, (_,i) => readByte(magic.length+i));
    const view = new DataView(fields.buffer);
    const length = view.getUint32(0);
    const damaged = new Error('Damaged payload. Use the original PNG without resizing or resaving it.');
    if (!length || length > limit || length + header > available) throw damaged;
    const bytes = Uint8Array.from({length}, (_,i) => readByte(header+i));
    if (checksum(bytes) !== view.getUint32(4)) throw damaged;
    return new TextDecoder('utf-8',{fatal:true, ignoreBOM:true}).decode(bytes);
  }
  // Earlier exports used one byte per character and a terminator.
  let text = '';
  for (let i = 0; i < Math.min(available,limit+legacyEnd.length); i++) {
    text += String.fromCharCode(readByte(i));
    if (text.endsWith(legacyEnd) && text.length > legacyEnd.length) return text.slice(0,-legacyEnd.length);
  }
  throw new Error('No GlyphLock payload found. Choose the original exported PNG.');
}
