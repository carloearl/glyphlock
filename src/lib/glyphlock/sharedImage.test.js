import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOwnedSharePreview, projectSharedImage, validateShareTokenInput } from './sharedImage.js';

const APP = '697a087fb354faebb72df54b';
const USER = { id: 'owner', email: 'owner@example.com' };
const ARTWORK = `https://media.base44.com/images/public/${APP}/artwork.png`;
const spot = { x: 0, y: 0, width: 100, height: 100, actionType: 'link', actionValue: 'https://glyphlock.io/' };
const image = { id: 'image1', fileUrl: ARTWORK, status: 'draft', published: false, created_by_id: USER.id, hotspots: [spot] };

test('owner preview authenticates before entity reads and never bypasses ownership for admins', async () => {
  const calls = [];
  const base44 = { entities: { InteractiveImage: { get: async id => { calls.push(id); return image; } } } };
  await assert.rejects(loadOwnedSharePreview({ base44, user: null, appId: APP }, image.id));
  assert.deepEqual(calls, []);
  assert.equal((await loadOwnedSharePreview({ base44, user: USER, appId: APP }, image.id)).fileUrl, ARTWORK);
  await assert.rejects(loadOwnedSharePreview({ base44, user: { id: 'admin', email: 'admin@example.com', role: 'admin' }, appId: APP }, image.id));
});

test('creator metadata defeats editable ownership claims and archived or revoked previews stay unavailable', async () => {
  for (const record of [
    { ...image, created_by_id: 'other', owner_id: USER.id, ownerEmail: USER.email },
    { ...image, archived: true }, { ...image, status: 'revoked' }, { ...image, id: 'other' },
  ]) {
    const base44 = { entities: { InteractiveImage: { get: async () => record } } };
    await assert.rejects(loadOwnedSharePreview({ base44, user: USER, appId: APP }, image.id));
  }
});

test('browser projection rejects unsafe media and drops executable or off-app audio actions', () => {
  for (const fileUrl of ['javascript:alert(1)', 'https://other.example/image.png', `${ARTWORK}?redirect=outside`, ARTWORK.replace(APP, '000000000000000000000000')]) {
    assert.throws(() => projectSharedImage({ ...image, fileUrl }, APP));
  }
  for (const actionValue of ['javascript:alert(1)', 'http://example.com/', 'https://user:pass@example.com/', 'https://127.0.0.1/', 'https://host.internal/']) {
    assert.equal(projectSharedImage({ ...image, hotspots: [{ ...spot, actionValue }] }, APP).hotspots.length, 0);
  }
  const display = projectSharedImage({ ...image, ownerEmail: 'private@example.com', hotspots: [
    spot, { ...spot, actionType: 'playAudio', actionValue: 'https://other.example/audio.mp3' },
    { ...spot, actionType: 'invokeAgent' }, { ...spot, actionType: 'showModal', actionValue: '<script>untrusted plaintext</script>' },
  ] }, APP);
  assert.equal(display.hotspots.length, 2);
  assert.equal(display.hotspots[0].actionType, 'openUrl');
  assert.equal(display.hotspots[1].actionValue, '<script>untrusted plaintext</script>');
  assert.equal('ownerEmail' in display, false);
  assert.throws(() => validateShareTokenInput({ id: 'image1' }));
  assert.throws(() => validateShareTokenInput({ token: 'a'.repeat(32), id: 'image1' }));
});
