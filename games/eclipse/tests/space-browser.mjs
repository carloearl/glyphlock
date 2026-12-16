// Corona Reach smoke test on a phone-sized screen. Build first (npx vite build).
// Station board, launch, warp to the belt, mine, fly with the stick, warp home, dock and get paid.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createPhoneGame } from './campaign-fixture.mjs';

const { chrome, ctx, page, errors } = await createPhoneGame();
await ctx.addInitScript(() => {
  window.__ECLIPSE_TEST__ = true;
});
const shots = process.env.ECLIPSE_SHOT_DIR;
const shot = async (name) => {
  if (shots) await page.screenshot({ path: path.join(shots, `space-${name}.jpg`), type: 'jpeg', quality: 70 });
};
const button = (name) => page.getByRole('button', { name, exact: true });
const state = () => page.evaluate(() => {
  const d = window.__space?.debug();
  if (!d) return null;
  return { mode: d.mode, zone: d.zone, cargo: { ...d.reach.cargo }, active: d.reach.active.length, raiders: d.raiders.length, hull: d.ship.hull };
});
const until = async (fn, what, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await state();
    if (s && fn(s)) return s;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}: ${JSON.stringify(s)}`);
    await page.waitForTimeout(250);
  }
};

try {
  await page.goto('https://eclipse.test/play?station=space');
  await button('Launch').waitFor({ timeout: 90000 });
  await page.getByRole('heading', { name: /Meridian Deck/ }).waitFor();
  const accepts = page.getByRole('button', { name: 'Accept' });
  assert.equal(await accepts.count(), 3);
  await accepts.first().tap();
  await until((s) => s.active === 1, 'a contract to be taken');
  await shot('docked');

  await button('Launch').tap();
  await until((s) => s.mode === 'flight', 'launch');
  assert.ok(await button('Fire').isVisible());

  // The stick turns the ship.
  const q0 = await page.evaluate(() => window.__space.debug().ship.quat.toArray());
  const zone = page.locator('.sp-stick-zone');
  const box = await zone.boundingBox();
  const cx = box.x + box.width * 0.4;
  const cy = box.y + box.height * 0.6;
  await page.dispatchEvent('.sp-stick-zone', 'pointerdown', { clientX: cx, clientY: cy, pointerId: 7, pointerType: 'touch', isPrimary: true, buttons: 1 });
  await page.dispatchEvent('.sp-stick-zone', 'pointermove', { clientX: cx + 50, clientY: cy - 30, pointerId: 7, pointerType: 'touch', isPrimary: true, buttons: 1 });
  await page.waitForTimeout(900);
  await page.dispatchEvent('.sp-stick-zone', 'pointerup', { clientX: cx + 50, clientY: cy - 30, pointerId: 7, pointerType: 'touch', isPrimary: true });
  const q1 = await page.evaluate(() => window.__space.debug().ship.quat.toArray());
  assert.ok(q0.some((v, i) => Math.abs(v - q1[i]) > 0.01), 'stick should turn the ship');

  await page.evaluate(() => window.__space.warpTo('belt'));
  await until((s) => s.zone === 'belt' && s.mode === 'flight', 'warp to the Cinder Belt');
  // Raiders jump in a few seconds after arrival.
  await until((s) => s.raiders >= 2, 'raiders to jump into the belt');
  await shot('belt');

  // Park in front of a rich rock and hold the mining beam.
  for (let i = 0; i < 80; i++) {
    const ore = await page.evaluate(() => {
      const d = window.__space.debug();
      const rock = d.content.belt.rocks.find((k) => k.alive && k.ore > 0);
      const f = d.ship.pos.clone().set(0, 0, -1).applyQuaternion(d.ship.quat);
      d.ship.pos.copy(rock.pos).addScaledVector(f, -(rock.size + 70));
      d.ship.vel.set(0, 0, 0);
      d.ship.hull = 999;
      window.__space.setInput({ action: true, x: 0, y: 0 });
      return d.reach.cargo.ore;
    });
    if (ore >= 2) break;
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__space.setInput({ action: false }));
  const mined = await state();
  assert.ok(mined.cargo.ore >= 2, `mining should fill the hold: ${JSON.stringify(mined.cargo)}`);
  await shot('mining');

  // Guns fire.
  await page.evaluate(() => window.__space.setInput({ fire: true }));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__space.setInput({ fire: false }));

  // Keep the test ship alive through the raider fire while it warps home.
  await page.evaluate(() => {
    window.__space.debug().ship.hull = 1e6;
    window.__space.warpTo('deck');
  });
  const home = await until((s) => s.zone === 'deck' && s.mode === 'flight', 'warp home');
  assert.ok(home.cargo.ore >= 2, 'the hold survives the trip home');
  await page.evaluate(() => {
    const d = window.__space.debug();
    d.ship.pos.copy(d.content.bay).add(d.ship.pos.clone().set(0, 0, 200));
    d.ship.vel.set(0, 0, 0);
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__space.setInput({ action: true }));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__space.setInput({ action: false }));
  await until((s) => s.mode === 'docked', 'docking');
  await page.locator('.sp-payout').waitFor({ timeout: 15000 });
  const after = await state();
  assert.equal(after.cargo.ore, 0, 'docking sells or delivers the ore');
  await shot('paid');

  assert.deepEqual(errors, []);
  console.log('Corona Reach phone test passed: board, launch, stick, warp, mine, guns, dock, payout');
} catch (err) {
  await shot('fail');
  console.log('Corona Reach errors:', errors);
  throw err;
} finally {
  await chrome.close();
}
