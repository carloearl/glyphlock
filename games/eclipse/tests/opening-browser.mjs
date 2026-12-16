import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPhoneGame } from './campaign-fixture.mjs';

const { chrome, page, errors, saved } = await createPhoneGame({ showOpening: true });
saved.progress = { parts: 0, trainingDone: true, ops: {}, armory: [] };
const base = 'https://eclipse.test/play?station=hub';
const boot = page.locator('.ecl-boot');
const phase = name => page.locator('[data-opening-phase="' + name + '"]');
const deck = page.getByRole('button', { name: 'Forge', exact: true });
const lifetime = { timeout: 90000 };
let release;
let held = false;
const gate = new Promise(resolve => { release = resolve; });
try {
  await page.route('**/*.glb*', async route => {
    held = true;
    await gate;
    await route.fallback();
  });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await phase('studio').waitFor(lifetime);
  for (const alt of ['Base44','OpenAI']) assert(await boot.getByAltText(alt).isVisible());
  for (const credit of ['GLYPHLOCK', 'three.js','Claude Duet']) assert(await boot.getByText(credit, { exact: true }).isVisible());
  await phase('film').waitFor(lifetime);
  assert(held, 'Game models start loading while credits or trailer are visible');
  const film = boot.locator('video');
  assert(await film.evaluate(el => el.muted && el.playsInline && el.textTracks.length === 1));
  await page.waitForFunction(() => {
    const video = document.querySelector('.ecl-opening-film');
    return video?.currentSrc.endsWith('/cutscenes/eclipse-trailer-7af8b5fa.mp4') &&
      video.videoWidth > 0 && video.currentTime > 0.05;
  }, undefined, lifetime);
  await boot.getByRole('button', { name: 'Sound on' }).tap();
  assert.equal(await film.evaluate(el => el.muted), false);
  await boot.getByRole('button', { name: 'CC' }).tap();
  assert.equal(await film.evaluate(el => el.textTracks[0].mode), 'hidden');
  await boot.getByRole('button', { name: 'Skip trailer' }).tap();
  await phase('load').waitFor();
  assert(await boot.getByRole('progressbar').isVisible());
  assert.equal(await deck.isVisible(), false);
  release();
  await deck.waitFor(lifetime);
  assert.equal(await boot.count(), 0);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('eclipse.opening.trailer.7af8b5fa')), 'seen');
  let movieRequests = 0;
  page.on('request', req => { if (req.url().endsWith('/cutscenes/eclipse-trailer-7af8b5fa.mp4')) movieRequests++; });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await deck.waitFor(lifetime);
  assert.equal(movieRequests, 0, 'repeat visit does not download trailer');
  await page.goto('https://eclipse.test/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Replay opening trailer' }).tap({ timeout: 90000 });
  // Match whatever cut is saved: its caption count comes from the .vtt itself.
  const cueCount = (readFileSync('public/cutscenes/eclipse-trailer-7af8b5fa.vtt', 'utf8').match(/-->/g) || []).length;
  await page.waitForFunction((cues) => {
    const video = document.querySelector('.ecl-opening-film');
    return video?.currentSrc.endsWith('/cutscenes/eclipse-trailer-7af8b5fa.mp4') &&
      video.currentTime > 0.05 && video.duration > 30 &&
      video.textTracks[0]?.cues?.length === cues;
  }, cueCount, lifetime);
  await film.evaluate(el => { el.currentTime = el.duration - 0.45; });
  await deck.waitFor(lifetime);
  assert.equal(await boot.count(), 0, 'Home replay played the updated cut and returned to the deck');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/cutscenes/eclipse-trailer-7af8b5fa.mp4', route => route.fulfill({status:404, body:''}));
  await page.goto(base+'&opening=replay', { waitUntil:'domcontentloaded' });
  await phase('studio').waitFor(lifetime);
  const button = await boot.getByRole('button', {name:'Skip opening'}).boundingBox();
  assert(button && button.x >= 0 && button.x + button.width <= 391 && button.y + button.height <= 845);
  await deck.waitFor(lifetime);
  assert(movieRequests > 0, 'replay attempted trailer; missing film returned to the game');
  assert.deepEqual(errors, []);
  console.log('PASS branded credits, concurrent model requests, sound/CC, skip + readiness gate, return, portrait replay and missing trailer recovery.');
} finally {
  release();
  await chrome.close();
}
