import test from 'node:test';
import assert from 'node:assert/strict';
import { embedPayload, readPayload } from './pngPayload.js';

test('round trip Unicode, emoji, delimiter and untouched alpha', () => {
  const pixels = new Uint8ClampedArray(4096).fill(255);
  for (const value of ['Café 🌵 — 入口', 'before<<<END>>>after', 'https://glyphlock.io/DCE']) {
    embedPayload(pixels,value);
    assert.equal(readPayload(pixels),value);
    assert.ok(pixels.every((byte,i)=> i%4===3 ? byte===255 : byte>=254));
  }
});
test('fail visibly on insufficient capacity, truncation, corruption and blank images', () => {
  const pixels = new Uint8ClampedArray(2048);
  assert.throws(()=>readPayload(pixels));
  assert.throws(()=>embedPayload(pixels,'x'.repeat(800)));
  embedPayload(pixels,'this is a test');
  assert.throws(()=>readPayload(pixels.subarray(0,160)));
  pixels[169] ^= 1;
  assert.throws(()=>readPayload(pixels));
});
test('read an existing legacy PNG byte stream', () => {
  const pixels = new Uint8ClampedArray(2048);
  let n = 0;
  for(const char of 'old QR<<<END>>>') {
    for(let i=7; i>=0; i--) {
      if(n%4===3) n++;
      pixels[n++]=(char.charCodeAt(0)>>i)&1;
    }
  }
  assert.equal(readPayload(pixels),'old QR');
});
