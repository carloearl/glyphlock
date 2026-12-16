// Enemy shapes: each role has its own body, the flying Wisp hovers and swoops, and every
// body can be hit. Run after `npx vite build`.
import assert from 'node:assert/strict';
import { createPhoneGame } from './campaign-fixture.mjs';
const { chrome, page, errors } = await createPhoneGame();
try {
  await page.goto('https://eclipse.test/');
  await page.getByRole('link', { name: 'Titan hangar', exact: true }).tap();
  await page.getByRole('button', { name: /^Deploy (as|to) / }).waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    const c = document.querySelector('canvas'), key = Object.keys(c).find((k) => k.startsWith('__reactFiber'));
    for (let f = c[key]; f; f = f.return) for (let h = f.memoizedState; h; h = h.next) {
      const v = h.memoizedState;
      if (v?.canvas === c && typeof v.startWave === 'function') { window.qaEngine = v; return; }
    }
  });
  await page.getByRole('button', { name: /^Deploy (as|to) / }).first().tap();
  const film = page.locator('.eclipse-cutscene');
  await page.waitForTimeout(1500);
  if (await film.count()) await film.getByRole('button', { name: 'Skip' }).tap().catch(() => {});
  await page.waitForTimeout(4000);
  const out = await page.evaluate(() => {
    const e = window.qaEngine;
    cancelAnimationFrame(e.raf);
    const lights = () => { let n = 0; e.scene.traverse((o) => { if (o.isLight) n++; }); return n; };
    const before = lights();
    const made = ['wisp', 'lancer', 'brute'].map((t, i) => e.spawnEnemy(t, null, { at: e.pointAhead(9, (i - 1) * 4) }) || e.enemies[e.enemies.length - 1]);
    const added = lights() - before;
    const heights = [];
    for (let n = 0; n < 80; n++) { e.update(0.05); if (n % 4 === 0) heights.push(made[0].group.position.y); }
    e.scene.updateMatrixWorld(true);
    const hits = made.map((en) => {
      const meshes = []; en.group.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) meshes.push(o); });
      // Stand it in open ground a few steps ahead, so cover never blocks the test shot.
      const fwd = new en.group.position.constructor();
      e.camera.getWorldDirection(fwd);
      fwd.y = 0; fwd.normalize();
      const lift = en.group.position.y - (e.groundAt ? e.groundAt(en.group.position.x, en.group.position.z) : 0);
      en.group.position.copy(e.camera.position).addScaledVector(fwd, 8);
      en.group.position.y = (e.groundAt ? e.groundAt(en.group.position.x, en.group.position.z) : e.camera.position.y - 1.6) + (en.def.walker ? 0 : Math.min(lift, 1.6));
      e.scene.updateMatrixWorld(true);
      const prior = en.hp, priorArmor = en.armor || 0;
      const target = new en.group.position.constructor();
      en.hitbox.getWorldPosition(target);
      const origin = e.camera.position.clone();
      e.castShot(origin, target.sub(origin).normalize(), 1, {});
      const result = { type: en.type, model: en.def.model, meshes: meshes.length, wobble: en.wobble || 0, hit: en.hp < prior || (en.armor || 0) < priorArmor || en.dead };
      en.group.position.y -= 40; e.scene.updateMatrixWorld(true); // out of the way of the next shot
      return result;
    });
    return { added, low: Math.min(...heights), high: Math.max(...heights), hits };
  });
  console.log(JSON.stringify(out));
  assert.equal(out.added, 0, 'enemy models must not add scene lights');
  assert.deepEqual(out.hits.map((h) => h.model), ['drone', 'lancer', 'brute']);
  assert(out.hits.every((h) => h.meshes > 0 && h.hit), 'every body draws and takes hits');
  assert(out.high - out.low > 0.3, 'the wisp moves up and down');
  assert(out.hits[0].wobble > 0, 'a shot wisp rocks in the air');
  assert.deepEqual(errors, []);
  console.log('PASS wisp, lancer and ravager bodies spawn, the wisp flies, all take hits');
} finally { await chrome.close(); }
