// Run after npm run build. The phone fixture serves all media locally.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';
import { createPhoneGame } from './campaign-fixture.mjs';

const bundle = await build({
  configFile: false, logLevel:'error',
  resolve:{alias:{ '@':resolve('src') }},
  build:{ write:false, minify:false, lib:{entry:resolve('tests/meridian-view.mjs'),name:'Meridian',formats:['iife']} },
});
const code = (Array.isArray(bundle) ? bundle[0] : bundle).output.find(o=>o.type==='chunk' && o.isEntry).code;
const {chrome, page, errors} = await createPhoneGame();
try {
  await page.route('https://eclipse.test/visual',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
  await page.goto('https://eclipse.test/visual');
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,300)); });
  await page.addScriptTag({content:code});
  for (const tier of ['high','low']) {
    const {clipped, shades, buildings, tower, exchange} = await page.evaluate(q=>window.Meridian.capture(q),tier);
    if(process.env.ECLIPSE_CAPTURES) {
      for (const [name,data] of Object.entries({tower,exchange})) {
        await writeFile(resolve(process.env.ECLIPSE_CAPTURES, name+'-'+tier+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
      }
    }
    console.log(tier,{clipped, shades, buildings});
    assert.ok(clipped < .12 && shades > 25, 'Deck has lost its surface detail');
    assert.ok(buildings > .05, 'City buildings are missing from the Exchange view');
  }
  assert.deepEqual(errors,[]);
} finally {
  await chrome.close();
}
