import assert from 'node:assert/strict';
import path from 'node:path';
import { createPhoneGame } from './campaign-fixture.mjs';
import { FIELD_JOBS, REELS } from '../src/game/story/chapters.mjs';
import { newExpedition } from '../src/game/party/expedition.mjs';

const { chrome, page, errors, saved } = await createPhoneGame();
// Cover wears the scanned (ambientCG) finish for each world's skin; see encounterTerrain.js.
const skins = ['plate', 'deck', 'paint', 'plate', 'concrete'];
try {
  for (const [index, job] of FIELD_JOBS.entries()) {
    const world = index + 1;
    saved.progress = {
      trainingDone: true,
      partyExpedition: {
        ...newExpedition(), cleared: index * 2,
        story: { choice: 'rill', seen: REELS.slice(0, world).map(reel => reel.id) },
      },
    };
    await page.goto('https://eclipse.test/');
    await page.getByRole('link', { name: /^(Begin|Continue) campaign$/ }).first().tap();
    await page.getByRole('button', { name: new RegExp(job.name, 'i') }).tap({ timeout: 65000 });
    await page.getByText(new RegExp('Reach the green ' + job.item)).waitFor();
    const card = page.locator('[data-hud="training"]');
    assert.equal(await page.getByText('Training', { exact: true }).count(), 0);
    assert.equal(await page.getByText('Drill', { exact: true }).count(), 0);
    const bounds = await card.boundingBox();
    assert(bounds && bounds.y + bounds.height < page.viewportSize().height * 0.2);
    const engine = await page.evaluateHandle(() => {
      const canvas = document.querySelector('canvas');
      const key = Object.keys(canvas).find(k => k.startsWith('__reactFiber'));
      for (let f = canvas[key]; f; f = f.return) {
        for (let h = f.memoizedState; h; h = h.next) {
          if (h.memoizedState?.relay?.pads && h.memoizedState?.fieldJob) return h.memoizedState;
        }
      }
      throw Error('Mounted first-person mission is missing');
    });
    const expected = { e: engine, item: job.item, skin: skins[index], plate: REELS[index].plate };
    await page.waitForFunction(({ e, item, skin, plate }) => {
      function ready(texture, suffix) {
        const image = texture?.image;
        return image?.naturalWidth > 64 && new URL(image.src).pathname.endsWith(suffix);
      }
      const pickup = e.relay.pads[0].node.getObjectByName(item);
      const cover = e.scene.getObjectByName('Field cover');
      if (!pickup?.parent.visible || !pickup.visible || !cover?.children.length) return false;
      const armor = cover.children[0].levels[0].object.children[0].material;
      const finish = pickup.children.map(object => object.material);
      // A scanned finish: ambientCG under /story/materials/pbr/, or Astra's matching
      // ground scan under /textures/ when her art pack supplies one (e.g. ground_deck_*).
      const scanned = (texture, normal) => {
        const image = texture?.image;
        if (!(image?.naturalWidth > 64)) return false;
        const file = new URL(image.src).pathname.split('/').pop();
        return file.includes(skin) && file.includes('normal') === normal;
      };
      return scanned(armor.map, false) && scanned(armor.normalMap, true) &&
        ['steel', 'enamel'].every(name => finish.some(mat =>
          ready(mat.map, '/materials/' + name + '.webp') &&
          ready(mat.normalMap, '/materials/' + name + '-normal.webp'))) &&
        e.scene.children.some(object => object.visible &&
          ready(object.material?.uniforms?.plate?.value, '/story/' + plate + '.webp'));
    }, expected, { timeout: 45000 });
    if (process.env.ECLIPSE_SHOT_DIR) {
      await engine.evaluate(e => {
        const pad = e.relay.pads[0].node.position;
        e.pos.copy(pad);
        e.pos.z += 2.6;
        e.yaw = 0;
        e.pitch = -0.18;
        e.update(1 / 60);
      });
      await page.screenshot({ path: path.join(process.env.ECLIPSE_SHOT_DIR, 'field-' + world + '.jpg'), type: 'jpeg', quality: 83 });
    }
    const result = await engine.evaluate(e => {
      const [pickup, receiver] = e.relay.pads;
      const route=e.relay.crossing;
      e.pos.copy(route.secret.position);
      e.relay.update(.05);
      if(route.secret.visible)throw Error('Fare not collected');
      e.pos.copy(pickup.node.position);
      for (let tick = 0; tick < 17; tick++) e.relay.update(0.1);
      if(pickup.node.visible||receiver.node.visible||e.relay.info().step!==2)throw Error('Assignment skipped');
      const hold=pos=>{e.pos.copy(pos);for(let t=0;t<17;t++)e.relay.update(.1);};
      if(e.fieldJob===5){
        hold(route.nodes[0].g.position);
        if(e.relay.info().step!==2)throw Error('Lock released without Titan');
        e.time+=2;
        e.pos.copy(e.titan.art.root.position);
        e.titan.toggle();
        if(!e.titan.piloted)throw Error('No pilot');
      }
      if(e.fieldJob===2||e.fieldJob===3){
        hold(route.nodes[0].g.position);
        if(receiver.node.visible)throw Error('Decoy accepted');
        hold(route.nodes[e.fieldJob-1].g.position);
      }else{
        hold(route.nodes[0].g.position);
        if(e.fieldJob===1||e.fieldJob===4){
          e.pos.copy(pickup.node.position);
          e.relay.update(50);
          if(e.relay.info().step!==2)throw Error('Timer did not reset');
          hold(route.nodes[0].g.position);
        }
        hold(route.nodes[1].g.position);
      }
      const transferred=receiver.node.visible&&e.relay.info().step===e.relay.info().total;
      e.pos.copy(receiver.node.position);
      for (let tick = 0; tick < 17; tick++) e.relay.update(0.1);
      return transferred && !e.relay.group.visible;
    });
    assert(result, job.item + ' did not transfer to extraction');
    await page.getByText(/Recovery assignment complete/).waitFor();
    assert.equal(saved.progress.partyExpedition.fieldJobs[world], true);
    assert.equal(saved.progress.meridian.marks['field'+world],true);
    console.log('PASS ' + job.item + ' in ' + REELS[index].plate + ' · decoded cover, cargo, horizon and saved recovery');
    await engine.dispose();
  }
  assert.deepEqual(errors, []);
} finally {
  await chrome.close();
}
