// Sound smoke test: every mode outside the shooter makes its own sounds and none of
// them throws. Counts Web Audio voices started per mode. Build first (npx vite build).
import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';

const { chrome, ctx, page, errors } = await createPhoneGame();
await ctx.addInitScript(() => {
  window.__voices = 0;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const made = [];
  window.AudioContext = function Tracked(...args) {
    const c = new Ctx(...args);
    made.push(c);
    return c;
  };
  window.AudioContext.prototype = Ctx.prototype;
  window.__acState = () => made[made.length - 1]?.state;
  for (const name of ['createOscillator', 'createBufferSource']) {
    const real = Ctx.prototype[name];
    Ctx.prototype[name] = function patched(...args) {
      window.__voices += 1;
      return real.apply(this, args);
    };
  }
});
const voices = () => page.evaluate(() => window.__voices);

try {
  // Skyline Sprint: turbine, wind, rival, countdown and GO.
  await page.goto('https://eclipse.test/play?station=race');
  await page.locator('.race-boost').waitFor({ timeout: 90000 });
  // The test browser draws the race at a few frames a second, so wait for the countdown
  // to reach its beeps instead of a fixed six seconds.
  await page.waitForFunction(() => window.__voices >= 12, null, { timeout: 45000 }).catch(() => {});
  const race = await voices();
  assert.ok(race >= 12, `race should start its engine and countdown voices, got ${race}`);

  // Lightfall Dash: stage start, then footsteps and shots while running.
  await page.goto('https://eclipse.test/play?station=dash');
  await page.getByRole('button', { name: /Start stage/ }).tap();
  await page.waitForTimeout(1500);
  const before = await voices();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowRight');
  const dash = (await voices()) - before;
  assert.ok(dash >= 6, `running and jumping should make sounds, got ${dash}`);

  // Meridian Deck: the station bed and footsteps.
  await page.goto('https://eclipse.test/play');
  await page.waitForTimeout(8000);
  const hubStart = await voices();
  assert.ok(hubStart >= 4, `the deck should have its station hum, got ${hubStart}`);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(4000);
  // At a few frames a second the deck may need longer to land four steps.
  await page.waitForFunction((start) => window.__voices - start >= 4, hubStart, { timeout: 12000 }).catch(() => {});
  await page.keyboard.up('KeyW');
  const steps = (await voices()) - hubStart;
  // The test browser draws slowly, so only a few steps land in four seconds.
  assert.ok(steps >= 4, `walking should make footsteps, got ${steps}`);

  // A tap wakes audio that started before any touch.
  await page.mouse.click(420, 200);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__acState?.()), 'running');

  assert.deepEqual(errors, []);
  console.log(`PASS sounds: race ${race} voices, dash ${dash} while running, deck ${hubStart} + ${steps} footsteps`);
} finally {
  await chrome.close();
}
