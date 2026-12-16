import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';
const { chrome, page, saved, errors } = await createPhoneGame();
saved.progress = { parts: 5, trainingDone: true, ops: {}, armory: [] };
try {
  await page.goto('https://eclipse.test/play?station=hub');
  const button = name => page.getByRole('button', { name, exact: true });
  await button('Forge').tap({timeout: 65000});
  await button('GlyphBot Prime card · Upgrades').tap();
  // The original card floats continuously. A thumb lands at screen coordinates.
  async function touchCard(selector) {
    const node = page.locator(selector);
    await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForFunction(selector => {
      const el = document.querySelector(selector);
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }, selector, { timeout: 10000 });
    const rect = await node.boundingBox();
    assert(rect && rect.width > 0 && rect.height > 0);
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  }
  await touchCard('.gb-a0');
  assert(await page.locator('#gb-p1').isChecked());
  assert.equal(saved.progress.parts, 5);
  await touchCard('.gb-flipcore');
  await page.waitForFunction(() => document.querySelector('#gb-flip').checked, undefined, { timeout: 10000 });
  await button('Install White · 2 parts').tap();
  await button('Install Alpha · 3 parts').tap();
  for (let i=0; i<70 && saved.progress.glyphbotPhase!==2; i++) await page.waitForTimeout(100);
  assert.equal(saved.progress.glyphbotPhase, 2);
  assert.equal(saved.progress.parts, 0);
  await page.goto('https://eclipse.test/play?station=prime');
  await page.getByText('Installed · Alpha').waitFor({ timeout: 65000 });
  assert(await button('Install Beta · 4 parts').isDisabled());
  await page.getByLabel('Carriage log').selectOption('0');
  await page.getByText(/Tovan pried the card/).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS touch hub entrance, original flip and Ascend, free inspection, two upgrades, saved rank, balance, lore and direct link.');
} finally { await chrome.close(); }
