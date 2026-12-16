// Run the renderer capability check against the installed three.js distribution.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const server = createServer(async (req, res) => {
  const name = req.url.slice(1);
  if (!name) {
    res
      .writeHead(200, { 'Content-Type': 'text/html' })
      .end('<!doctype html><title>Eclipse renderer check</title>');
    return;
  }
  if (!/^[a-zA-Z0-9.]+\.js$/.test(name)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const file = await readFile(join('node_modules/three/build', name));
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(file);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      ...(process.env.SOFTWARE_WEBGPU
        ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader']
        : []),
    ],
  });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto('http://127.0.0.1:' + server.address().port);
  const result = await page.evaluate(async () => {
    const T = await import('/three.webgpu.js');
    const adapter = await navigator.gpu?.requestAdapter();
    const backends = [];
    for (const forceWebGL of [false, true]) {
      const renderer = new T.WebGPURenderer({ forceWebGL });
      await renderer.init();
      renderer.setSize(96, 64);
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(50, 1.5, 0.1, 50);
      const object = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ color: 0xff8628 }));
      camera.position.z = 3;
      scene.add(object);
      await renderer.renderAsync(scene, camera);
      backends.push(renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2');
      object.geometry.dispose();
      object.material.dispose();
      renderer.dispose();
    }
    return { adapter: !!adapter, backends };
  });
  console.log('Default and forced fallback', result);
  assert.equal(result.backends[1], 'WebGL2');
  assert.equal(result.backends[0], result.adapter ? 'WebGPU' : 'WebGL2');
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
}
