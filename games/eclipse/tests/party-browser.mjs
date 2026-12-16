import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';
const { chrome, page, errors, saved, assets } = await createPhoneGame();
saved.progress = { trainingDone: true };
const button = (name) => page.getByRole('button', { name, exact: true });
async function choose(name, target) {
  const before = saved.progress?.partyExpedition?.battle?.revision ?? 0;
  await button(name).tap();
  if (await page.locator('.pe-caption').filter({ hasText: 'Choose target' }).isVisible()) {
    if (target && (await button(target).count())) await button(target).tap();
    else await page.locator('.pe-choices button').first().tap();
  }
  await page.waitForFunction(
    () => !document.querySelector('.pe-caption')?.textContent.includes('Choose target'),
  );
  for (let n = 0; n < 50 && (saved.progress?.partyExpedition?.battle?.revision ?? 0) === before; n++)
    await page.waitForTimeout(50);
  assert((saved.progress?.partyExpedition?.battle?.revision ?? 0) > before);
}
try {
  await page.goto('https://eclipse.test/');
  await page.getByRole('link', { name: 'Begin campaign', exact: true }).first().tap();
  await page.getByRole('heading', { name: 'The minute the sun stopped' }).waitFor({ timeout: 65000 });
  await button('Continue').tap();
  await button('Lock signal').tap();
  await page.getByText('Only static.', { exact: false }).waitFor();
  await button('Raise frequency').tap();
  await button('Lock signal').tap();
  await button('Continue').tap();
  await page.locator('.eclipse-cutscene').getByRole('button', { name: 'Skip' }).tap();
  await page.getByText('Scan ahead', { exact: true }).waitFor();
  const roof = await page.evaluate(async () => {
    const c = document.querySelector('canvas'),
      k = Object.keys(c).find((k) => k.startsWith('__reactFiber'));
    for (let f = c[k]; f; f = f.return)
      for (let h = f.memoizedState; h; h = h.next) {
        const stage = h.memoizedState?.storyStage;
        if (stage) {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const p = stage.marker(),
            rect = c.getBoundingClientRect();
          return {
            x: rect.left + ((p.x + 1) * rect.width) / 2,
            y: rect.top + ((1 - p.y) * rect.height) / 2,
          };
        }
      }
    throw Error('Missing 3D scene');
  });
  await page.touchscreen.tap(roof.x, roof.y);
  await page.getByRole('button', { name: /Power the lift/ }).tap();
  await button('Finish scene').tap();
  assert.equal(saved.progress.partyExpedition.story.choice, 'rill');
  assert(assets.has('/story/corona-watch.webp'));
  await page.getByRole('button', { name: /Recover the brake recorder/ }).tap();
  await page.getByText(/Reach the green brake recorder/).waitFor();
  await page.evaluate(() => {
    const c = document.querySelector('canvas'),
      k = Object.keys(c).find((k) => k.startsWith('__reactFiber'));
    for (let f = c[k]; f; f = f.return)
      for (let h = f.memoizedState; h; h = h.next) {
        const e = h.memoizedState;
        if (e?.fieldJob === 1 && e.relay?.pads) {
          if (e.enemies.length !== 2) throw Error('Missing field opposition');
          for (const pad of e.relay.pads) {
            e.pos.copy(pad.node.position);
            for (let tick = 0; tick < 18; tick++) e.relay.update(0.1);
          }
          return;
        }
      }
    throw Error('Missing recovery assignment');
  });
  await page.getByText(/Recovery assignment complete/).waitFor();
  assert.equal(saved.progress.partyExpedition.fieldJobs[1], true);
  assert.equal(saved.progress.partyExpedition.salvage, 2);
  await button('Enter encounter').waitFor({ timeout: 65000 });
  await button('Enter encounter').tap();
  await button('Trace round').waitFor();
  const fits = await page.locator('.pe-console').boundingBox();
  assert(fits.y >= 390 * 0.67 && fits.y + fits.height <= 391);
  // Solo play now lets Rill and Tovan act on their own; this check commands all three.
  const crewToggle = page.getByRole('button', { name: 'Crew: auto' });
  if (await crewToggle.count()) await crewToggle.first().tap();
  await choose('Trace round', 'Coil Sentry');
  await page.getByText('Rill’s turn', { exact: true }).waitFor();
  const id = saved.progress.partyExpedition.battle.id;
  if (await page.evaluate(() => Boolean(document.fullscreenElement)))
    await page.evaluate(() => document.exitFullscreen());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByText('Rill’s turn', { exact: true }).waitFor({ timeout: 65000 });
  assert.equal(saved.progress.partyExpedition.battle.id, id);
  const hasMarks = await page.locator('.pe-enemies').innerText();
  assert(hasMarks.includes('Marked'));
  await choose('Strike', 'Coil Sentry');
  await button('Return to deployment').tap();
  await button('Story campaign')
    .or(page.getByRole('button', { name: /Story campaign/ }))
    .first()
    .tap();
  assert.equal(new URL(page.url()).searchParams.get('station'), 'party');
  for (let i = 0; i < 20; i++) {
    if (await button('Return to camp').isVisible()) break;
    await button('Strike').or(button('Return to camp')).first().waitFor();
    if (await button('Return to camp').isVisible()) break;
    await choose('Strike', 'Coil Sentry');
  }
  await button('Return to camp').tap();
  await button('Upgrades · 4 salvage').tap();
  await page.locator('.pe-workshop button').first().tap();
  assert.equal(saved.progress.partyExpedition.cleared, 1);
  await button('Enter encounter').tap();
  await choose('Titan link');
  assert.equal(saved.progress.partyExpedition.battle.linkUsed, true);
  await button('Return to deployment').tap();
  assert.equal(new URL(page.url()).searchParams.get('station'), 'skirmish');
  assert.equal(saved.progress.trainingDone, true);
  await page.getByRole('button', { name: /^Deploy as / }).tap();
  // The story opening plays once before the first battle; skip it here.
  const skip = page.getByRole('button', { name: 'Skip' });
  await skip.or(button('Pause')).first().waitFor({ timeout: 65000 });
  if (await skip.isVisible()) await skip.tap();
  await button('Pause').waitFor();
  await button('Equipment').tap();
  assert.equal(await button('Equipment').getAttribute('aria-expanded'), 'true');
  await button('Equipment').tap();
  const central = await page.evaluate(() => {
    const w = innerWidth,
      h = innerHeight;
    return [...document.querySelectorAll('[data-hud]')]
      .filter((el) => {
        if (
          ![
            'banner',
            'loot',
            'titan',
            'transmission',
            'gear',
            'fire',
            'reload',
            'ability',
            'aim',
            'pause',
            'jump',
            'dash',
            'grenade',
            'objective',
            'fullscreen',
          ].includes(el.dataset.hud)
        )
          return false;
        if (
          el.tagName !== 'BUTTON' &&
          ['gear', 'fire', 'reload', 'ability', 'aim', 'jump', 'dash', 'grenade'].includes(el.dataset.hud)
        )
          return false;
        const r = el.getBoundingClientRect(),
          s = getComputedStyle(el);
        return (
          r.width &&
          r.height &&
          s.visibility !== 'hidden' &&
          Number(s.opacity) > 0.05 &&
          r.left < w * 0.65 &&
          r.right > w * 0.35 &&
          r.top < h * 0.61 &&
          r.bottom > h * 0.39
        );
      })
      .map((el) => el.dataset.hud);
  });
  assert.deepEqual(central, []);
  assert.equal(await page.locator('.pe').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS home, party and FPS entry, mobile commands, enemy turn, portrait reload, mark, return, victory, upgrade, boss Titan link',
  );
} finally {
  await chrome.close();
}
