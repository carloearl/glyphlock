import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';
import { REELS, TASKS } from '../src/game/story/chapters.mjs';
import { newExpedition } from '../src/game/party/expedition.mjs';

const { chrome, page, errors, assets, saved } = await createPhoneGame();
const button = (name) => page.getByRole('button', { name, exact: true });
try {
  for (let world = 1; world < REELS.length; world++) {
    const reel = REELS[world];
    saved.progress = {
      trainingDone: true,
      partyExpedition: {
        ...newExpedition(),
        cleared: world * 2,
        xp: world * 155,
        story: { choice: 'tovan', seen: REELS.slice(0, world).map((r) => r.id) },
      },
    };
    await page.goto('https://eclipse.test/play?station=party');
    const film = page.locator('.eclipse-cutscene');
    await film.getByRole('button', { name: 'Skip' }).waitFor({ timeout: 65000 });
    if (reel.id === 'crown') {
      const ending = film.locator('video[src="/cutscenes/fall-mire.mp4"]');
      await ending.waitFor();
      await ending.evaluate(el => el.dispatchEvent(new Event('ended')));
      const recap = film.locator('video[src="/cutscenes/ninth-carriage.mp4"]');
      await recap.waitFor();
      await page.waitForFunction(() => document.querySelector('video[src="/cutscenes/ninth-carriage.mp4"]')?.currentTime > 0.1);
      assert.equal(await recap.evaluate(el => el.muted && el.textTracks.length === 1), true);
      await recap.evaluate(el => el.dispatchEvent(new Event('ended')));
      await film.locator('video[src="/cutscenes/enter-dunes.mp4"]').waitFor();
      console.log('PASS Mire aftermath, captioned ninth-carriage recap, Dunes arrival.');
    }
    if (world === 1) {
      const video = film.locator('video');
      await video.waitFor();
      await page.waitForFunction(() => document.querySelector('.eclipse-cutscene video')?.currentTime > 0.1);
      assert.equal(await video.evaluate(el => el.videoWidth), 1280);
      assert.equal(await video.evaluate(el => el.muted), true);
      await film.getByRole('button', { name: 'Sound on' }).tap();
      assert.equal(await video.evaluate(el => el.muted), false);
      await film.getByRole('button', { name: 'Scene captions' }).tap();
      assert.equal(await film.getByRole('button', { name: 'Scene captions' }).getAttribute('aria-pressed'), 'false');
    }
    await film.getByRole('button', { name: 'Skip' }).tap();
    await page.getByRole('heading', { name: reel.title }).waitFor({ timeout: 65000 });
    for (const [i, beat] of reel.beats.entries()) {
      if (beat.task === 'knock') {
        for (let n = 0; n < 3; n++) await page.getByRole('button', { name: /Knock on hatch/ }).tap();
      } else if (TASKS[beat.task]) {
        const task = TASKS[beat.task];
        if (beat.task === 'listen') {
          assert.equal(await button(task.options[0]).count(), 0);
          const art = page.locator('.story-card-thumb');
          assert(await art.evaluate(async image => { await image.decode(); return image.naturalWidth > 250; }));
          await button('Read Eclipse recorder card').tap();
          assert(await art.evaluate(async image => { await image.decode(); return image.naturalWidth > 250; }));
          assert(assets.has('/story/cards/eclipse-recorder.webp'));
          assert(assets.has('/story/cards/glyphbot-prime.webp'));
          await page.getByRole('status').filter({ hasText: 'original intake' }).waitFor();
          await button('Use GlyphBot Prime · Mirror').tap();
          await page.getByRole('status').filter({ hasText: 'identical breath' }).waitFor();
        }
        await button(task.options[task.correct === 0 ? 1 : 0]).tap();
        await page.getByRole('status').filter({ hasText: task.hint }).waitFor();
        await button(task.options[task.correct]).tap();
      } else {
        await button(i === reel.beats.length - 1 ? 'Finish scene' : 'Continue').tap();
      }
    }
    await page.getByText('Field journal · Replay scenes').waitFor();
    assert(assets.has('/story/' + reel.plate + '.webp'));
    assert(saved.progress.partyExpedition.story.seen.includes(reel.id));
    console.log('PASS interactive chapter ' + reel.title);
  }
  await button('Launch dispatch').tap();
  await button('Trace round').waitFor();
  assert.equal(saved.progress.partyExpedition.battle.operation, 1);
  assert.deepEqual(errors, []);
  console.log('PASS epilogue to a playable dispatch');
} finally {
  await chrome.close();
}
