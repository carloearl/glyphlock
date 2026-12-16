import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, link, rm } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const origin = 'https://project-eclipse-9e79bd99.base44.app/';
const root = fileURLToPath(new URL('../public/', import.meta.url));
const { assets } = JSON.parse(await readFile(new URL('../media-lock.json', import.meta.url), 'utf8'));

async function verify(path, asset) {
  const hash = createHash('sha256');
  let size = 0;
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
    size += chunk.length;
  }
  if (size !== asset.bytes || hash.digest('hex') !== asset.sha256) {
    throw new Error('Content differs from media-lock.json for ' + asset.path);
  }
}

async function restore(asset) {
  const target = resolve(root, asset.path);
  const url = new URL(asset.path, origin);
  if (!target.startsWith(resolve(root) + sep) || url.origin !== new URL(origin).origin) {
    throw new Error('Invalid asset path');
  }
  try {
    await verify(target, asset);
    return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  await mkdir(dirname(target), { recursive: true });
  const temp = target + '.part-' + randomUUID();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
    await pipeline(response.body, createWriteStream(temp, { flags: 'wx' }));
    await verify(temp, asset);
    try {
      await link(temp, target);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      await verify(target, asset);
    }
  } finally {
    await rm(temp, { force: true });
  }
}

const queue = assets.values();
const failures = [];
async function worker() {
  for (const asset of queue) {
    try {
      await restore(asset);
    } catch (error) {
      failures.push(asset.path + ' — ' + error.message);
    }
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
console.log('Verified ' + (assets.length - failures.length) + ' of ' + assets.length + ' media files');
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
