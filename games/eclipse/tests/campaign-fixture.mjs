// Build first. CHROME_BIN points to a Chromium executable. All HTTP is fulfilled locally.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
export async function createPhoneGame({ showOpening = false } = {}) {
  const root = path.resolve('dist');
  const chrome = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    headless: true,
    args: [
      '--no-sandbox',
      '--no-zygote',
      '--in-process-gpu',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });
  const ctx = await chrome.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage(),
    errors = [],
    assets = new Set();
  page.on('crash', () => console.log('Browser page crashed'));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (
      e.type() === 'error' &&
      /shader error|VALIDATE_STATUS|INVALID_OPERATION|program not valid/i.test(e.text())
    )
      errors.push(e.text().slice(0, 500));
  });
  let saved = {};
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.webp': 'image/webp',
    '.json': 'application/json',
    '.wasm': 'application/wasm',
    '.html': 'text/html',
    '.glb': 'model/gltf-binary',
    '.ktx2': 'image/ktx2',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.vtt': 'text/vtt',
  };
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url()),
      p = u.pathname;
    if (p.includes('eclipse-account')) {
      const body = r.request().postDataJSON() || {};
      if (body.action === 'save') Object.assign(saved, body.data);
      return r.fulfill({
        json: { player: { id: 'offline-fixture', name: 'Test Pilot' }, data: saved, fresh: false },
      });
    }
    if (p.includes('/api/')) return r.fulfill({ json: { id: 'offline-fixture', public_settings: {} } });
    if (u.hostname !== 'eclipse.test') return r.fulfill({ status: 204, body: '' });
    const name = p === '/play' || p === '/' ? 'index.html' : p.slice(1);
    let bytes;
    try {
      bytes = await fs.readFile(path.join(root, name));
    } catch {
      return r.fulfill({ status: 404, body: '' });
    }
    assets.add(p);
    const type = mime[path.extname(name)] || 'application/octet-stream';
    // Serve byte ranges like a real host, so films can seek (skip to the end, replay).
    const range = /^bytes=(\d*)-(\d*)$/.exec(r.request().headers()['range'] || '');
    if (range && (range[1] || range[2])) {
      const size = bytes.length;
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start >= size || start > end) return r.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${size}` }, body: '' });
      return r.fulfill({
        status: 206,
        contentType: type,
        headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}` },
        body: bytes.subarray(start, end + 1),
      });
    }
    return r.fulfill({ body: bytes, contentType: type, headers: { 'Accept-Ranges': 'bytes' } });
  });
  await ctx.addInitScript((showOpening) => {
    if (!showOpening) sessionStorage.setItem('eclipse.opening.trailer.7af8b5fa', 'seen');
    localStorage.setItem('eclipse.session.v1', 'offline-fixture');
    localStorage.setItem('eclipse-quality', 'low');
  }, showOpening);
  return { chrome, ctx, page, errors, assets, saved };
}
