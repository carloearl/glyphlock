import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';
const {chrome,ctx,page,errors,assets,saved}=await createPhoneGame();
const say = (s) => console.log(s);
async function attach() {
  await page.getByRole('button', { name: /^Deploy (as|to) / }).waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    const c = document.querySelector('canvas'),
      key = Object.keys(c).find((k) => k.startsWith('__reactFiber'));
    for (let f = c[key]; f; f = f.return) {
      for (let h = f.memoizedState; h; h = h.next) {
        const v = h.memoizedState;
        if (v?.canvas === c && typeof v.startWave === 'function') {
          window.qaEngine = v;
          cancelAnimationFrame(v.raf);
          return;
        }
      }
    }
    throw Error('Engine missing from mounted play page');
  });
}
// A film shows its stills (with the place title) until its video is found, then plays the video.
// On a fast load the video replaces the stills before the title can be read, so accept either.
const filmPath = id => id === 'intro' ? '/cutscenes/corona-watch-origin.mp4' : `/cutscenes/${id}.mp4`;
const filmShows = async (film, id, title) => {
  await film.getByText(title, { exact: true }).or(film.locator(`video[src="${filmPath(id)}"]`)).first().waitFor();
  await film.getByRole('button', { name: 'Skip' }).tap();
};
const get = () =>
  page.evaluate(() => {
    const e = window.qaEngine;
    return {
      wave: e.wave,
      id: e.world.id,
      phase: e.paused,
      titan: e.titan?.snapshot(),
      plan: e.plan?.id,
      hazard: e.director.hazard?.id,
    };
  });
async function clearWave() {
  return page.evaluate(() => {
    const e = window.qaEngine;
    for (let i = 0; i < 2500 && !e.paused && !e.dead; i++) {
      e.update(0.1);
      e.health = e.maxHealth;
      for (const enemy of [...e.enemies]) e.damageEnemy(enemy, 1e6, { crit: true });
    }
    if (!e.paused && !e.dead) throw Error('Wave did not settle: ' + e.wave);
  });
}
const augment = async () => {
  const b = page.getByRole('heading', { name: 'Choose an augment' });
  await b.waitFor();
  await b.locator('..').locator('button').first().tap();
};
try {
  await page.goto('https://eclipse.test/');
  await page.getByText(/The Ninth Car.*05 chapters/i).waitFor();
  assert(await page.locator('img[alt*="ninth carriage"]').evaluate(async el=>{await el.decode();return el.naturalWidth>600;}));
  await page.getByRole('link',{name:'Titan hangar',exact:true}).tap();
  await attach();
  say('Loaded production build');
  await page.getByRole('button',{name:/Siltwing/}).waitFor();
  const shown = await page.getByRole('button',{name:'Pilot a Titan'}).boundingBox();
  assert(shown && shown.y >= 0 && shown.y + shown.height <= 390);
  const hangarTop = await page.locator('summary').filter({hasText:'Titan hangar'}).boundingBox();
  assert(hangarTop && hangarTop.y + hangarTop.height <= 390);
  await page.getByRole('button',{name:'Pilot a Titan'}).tap();
  await page.evaluate(()=>{const e=window.qaEngine;e.update(1.3);e.emitState()});
  await page.getByRole('button',{name:'Board Titan'}).tap();
  assert((await get()).titan.piloted);
  await page.evaluate(()=>{
    const e=window.qaEngine;
    for(const en of [...e.enemies])e.damageEnemy(en,1e6,{crit:true});
    e.update(.1);
  });
  await page.getByRole('button',{name:/Deploy as/}).waitFor();
  assert(!saved.progress?.campaign?.levelsCleared);
  say('PASS visible hangar and Titan trial, boarding, three targets, return to deployment');

  if(!await page.getByRole('button',{name:/Vesper Coil/}).isVisible())await page.locator('summary').filter({hasText:'Titan hangar'}).first().tap();
  await page.getByRole('button', { name: /Vesper Coil/ }).tap();
  await page.getByLabel('Weapon', { exact: true }).selectOption('prism');
  await page.getByLabel('Module', { exact: true }).selectOption('servo');
  let releaseProbe;
  const slowVideo = new Promise(resolve => { releaseProbe = resolve; });
  await page.route('**' + filmPath('intro'), async route => {
    await slowVideo;
    await route.abort().catch(() => {});
  });
  const requested = page.waitForRequest(req => req.url().endsWith(filmPath('intro')));
  await page.getByRole('button', { name: /Deploy as/ }).tap();
  await requested;
  const film = page.locator('.eclipse-cutscene');
  await filmShows(film, 'intro', 'Noon, Forever');
  releaseProbe();
  for (let i = 1; i <= 6; i++) {
    let st = await get();
    assert.equal(st.wave, i);
    say('Wave ' + i);
    if (i === 1) {
      assert.equal(st.plan, 'corona-crossing');
      assert.equal(st.hazard, 'sunfall');
      const checked = await page.evaluate(()=>{
        const e=window.qaEngine;
        for(let n=0;n<22;n++)e.update(.1);
        e.scene.updateMatrixWorld(true);
        const array=e.arena.array, cell=array.cells[0], origin=e.camera.position.clone();
        const near=e.enemies[0];
        const prior=near?.hp;
        const aim=cell.position.clone().sub(origin).normalize();
        e.castShot(origin,aim,1,{});
        const fired=cell.material!==array.cells[1].material;
        const hit=near && (near.hp<prior || near.dead);
        return {fired,hit,forward:near?.group.position.z<0};
      });
      assert(checked.fired && checked.hit && checked.forward,JSON.stringify(checked));

    }
    if (i === 6) {
      await page.evaluate(() => {
        const e = window.qaEngine;
        e.update(1.3);
        e.emitState();
      });
      await page.getByRole('button', { name: 'Board Titan' }).tap();
      assert.equal((await get()).titan.name, 'Vesper Coil');
      assert((await get()).titan.piloted);
      await page.locator('[data-hud="titan"]').getByRole('button', { name: 'Arc snare', exact: true }).tap();
      await page.evaluate(() => {
        const e = window.qaEngine;
        e.tryFire();
        e.emitState();
      });
      assert((await get()).titan.heat > 0);
      await page.getByRole('button', { name: 'Exit', exact: true }).tap();
      assert(!(await get()).titan.piloted);
    }
    await clearWave();
    if (i === 6) {
      await filmShows(film, 'fall-valley', 'First Light');
      const travel = page.getByRole('button', { name: /Travel to Ashfall/ });
      await travel.waitFor();
      const box = await travel.boundingBox();
      assert(box.y >= 0 && box.y + box.height <= 391, 'travel outside phone screen');
      await travel.tap();
      await filmShows(film, 'enter-ashfall', 'Ashfall Basin');
    }
    await augment();
  }
  const ash = await get();
  assert.equal(ash.id, 'ashfall');
  assert.equal(ash.plan, 'cinder-forks');
  assert.equal(ash.hazard, 'emberfall');
  assert.equal(ash.phase, false);
  say(
    'PASS six wave clears, travel button, augment, interactive World 2, distinct opening hazard and Vesper loadout',
  );
  await page.getByRole('button', { name: 'Pause', exact: true }).tap();
  await page.getByRole('button', { name: 'Edit HUD' }).tap();
  await page.getByLabel('HUD element').selectOption('radar');
  const size = page.getByRole('slider', { name: 'Size' });
  await size.press('End');
  await page.getByRole('slider', { name: 'Horizontal' }).press('ArrowRight');
  await page.getByLabel('Hide element').check();
  await page.getByLabel('Clean screen').check();
  await page.getByRole('button', { name: 'Done' }).tap();
  await page.getByRole('button', { name: /Resume/ }).tap();
  assert.equal(
    await page.locator('[data-hud="radar"]').evaluate((el) => getComputedStyle(el).visibility),
    'hidden',
  );
  assert.equal(await page.locator('[data-hud="fire"]').evaluate((el) => getComputedStyle(el).opacity), '0');
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 230, y: 140 },
      { x: 280, y: 140 },
      { x: 330, y: 140 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.getByRole('button', { name: 'Edit HUD' }).tap();
  await page.getByLabel('Clean screen').uncheck();
  await page.getByRole('button', { name: 'Done' }).tap();
  await page.waitForFunction(() => true);
  await page.waitForTimeout(1800);
  assert.equal(saved.settings.hudLayout.items.radar.size, 175);
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await attach();
  await page.getByRole('button', { name: /Deploy to Ashfall/ }).tap();
  assert.equal((await get()).wave, 7);
  assert.equal(
    await page.locator('[data-hud="radar"]').evaluate((el) => getComputedStyle(el).visibility),
    'hidden',
  );
  assert.equal(saved.settings.titanLoadout.mount, 'prism');
  say('PASS portrait reload, HUD save and recovery, earned World 2 entry and loadout persistence');
  const matrix = await page.evaluate(() => {
    const e = window.qaEngine,
      res = [];
    for (const [i, frame] of ['cairn', 'silt', 'vesper', 'kiln', 'cairn'].entries()) {
      e.setSettings({
        titanLoadout: {
          frame,
          mount: ['spindle', 'fan', 'prism', 'fan'][i % 4],
          module: ['plating', 'servo', 'fins', 'plating'][i % 4],
        },
      });
      e.setMode('mission', { level: i + 1 });
      e.restart();
      cancelAnimationFrame(e.raf);
      e.startWave(6);
      e.time += 2;
      e.titan.update(0.1);
      if (!e.titan.toggle()) throw Error(frame + ' failed to board');
      e.updateCameraTransform();
      const eye = e.camera.position.y - e.pos.y;
      e.tryFire();
      e.useAbility();
      const shot = e.titan.heat,
        wait = e.titan.readyAt - e.time;
      const hull = e.titan.hull;
      e.damagePlayer(30, e.pos);
      const loss = hull - e.titan.hull;
      if (!(shot > 0 && wait > 0 && loss > 0 && eye > 2.9)) throw Error(frame + ' failed cockpit or combat');
      e.titan.toggle();
      e.titan.toggle();
      e.titan.absorb(1e6);
      if (e.titan.piloted || !e.weapons[e.slot].visible) throw Error(frame + ' failed emergency eject');
      for (let n = 0; n < 200 && !e.dead; n++) {
        e.update(0.1);
        for (const enemy of [...e.enemies]) e.damageEnemy(enemy, 1e6, { crit: true });
      }
      if (!e.missionDone || !e.dead) throw Error(frame + ' failed mission finale');
      res.push({ frame, eye, heat: shot, cooldown: wait, absorbed: Math.round(loss), world: e.world.id });
    }
    return res;
  });
  say(
    'PASS four chassis, cockpit heights, weapon heat, abilities, hull damage, manual and emergency exits, five mission finales ' +
      JSON.stringify(matrix),
  );
  const graphics = await page.evaluate(async () => {
    const e = window.qaEngine,
      tiers = [];
    e.setMode('mission', { level: 2 });
    e.restart();
    cancelAnimationFrame(e.raf);
    for (const tier of ['low', 'medium', 'high']) {
      e.setQuality(tier);
      e.cascades?.update(0.1);
      if (e.composer) e.composer.render(0.04);
      else e.renderer.render(e.scene, e.camera);
      const gl = e.renderer.getContext();
      gl.finish();
      tiers.push({ tier, error: gl.getError(), cascades: e.cascades?.csm.lights.length || 0 });
    }
    const cover = e.obstacles.find((o) => Number.isFinite(o.hp)),
      v = e.pos.clone().set(cover.x, cover.h + 0.5, cover.z),
      dir = e.pos.clone().set(0, -1, 0);
    const solid = e.physics.trace(v, dir, 8)?.ob === cover;
    e.castShot(v, dir, 500, {});
    const en = e.spawnEnemy('drone',null,{at:e.pointAhead(8)});
    e.cascades.update(.5);
    e.updateCameraTransform();e.composer.render(.04);
    const enemyShading = [...e.cascades.csm.shaders.values()].some(shader=>shader?.uniforms?.uDissolve && shader.uniforms.CSM_cascades);
    const clips = ['idle', 'run', 'attack', 'hit', 'death'].map((k) => Number(en.model.play(k)) > 0);
    e.killEnemy(en, true);
    const ragdoll = !!e.corpses.at(-1)?.ragdoll;
    e.physics.update(0.04);
    e.updateCorpses(0.04);
    return {
      tiers,
      enemyShading,
      texture: !!e.arena.terrainMaterial.map?.isCompressedTexture,
      solid,
      broken: !e.obstacles.includes(cover),
      debris: e.physics.parts.length,
      clips,
      ragdoll,
    };
  });
  say('Production graphics and physics ' + JSON.stringify(graphics));
  assert(graphics.tiers.every((r) => r.error === 0));
  assert.equal(graphics.tiers[2].cascades, 2);
  assert(graphics.solid && graphics.broken && graphics.debris > 0);
  assert(graphics.clips.every(Boolean));
  assert(graphics.ragdoll);
  assert(graphics.texture);
  assert(graphics.enemyShading);
  assert(assets.has('/textures/regolith.ktx2'));
  assert([...assets].some((v) => v.includes('/models/packed/')));
  assert.deepEqual(errors, []);
  say('PASS production assets and runtime checks');
} catch (err) {
  console.error(
    'Page:',
    (
      await page
        .locator('body')
        .innerText({ timeout: 1000 })
        .catch(() => '')
    ).slice(-1300),
    'Errors:',
    errors.slice(0, 8),
  );
  throw err;
} finally {
  await chrome.close();
}
