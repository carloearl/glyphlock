import test from 'node:test';
import assert from 'node:assert/strict';
import { createForgeGalleryStore, filterForgeImages, FORGE_STORAGE_KEY, galleryImages, isSafeImageUrl, readForgeGallery } from './forgeStorage.js';

const creation = (id, extra = {}) => ({ id, url: `https://example.com/${id}.png`, prompt: `Creation ${id}`, style: 'photorealistic', timestamp: '2026-12-18T17:00:00.000Z', ...extra });
function memoryStorage(initial = null) {
  let raw = initial;
  return {
    writes: 0,
    getItem(key) { assert.equal(key, FORGE_STORAGE_KEY); return raw; },
    setItem(key, value) { assert.equal(key, FORGE_STORAGE_KEY); this.writes++; raw = value; },
    raw: () => raw,
    externalWrite(value) { raw = value; },
  };
}

test('reading an old gallery preserves metadata and does not write or cap its history', () => {
  const records = Array.from({ length: 251 }, (_, index) => creation(index, { settings: { seed: index }, custom: { retained: true } }));
  const storage = memoryStorage(JSON.stringify(records));
  const result = readForgeGallery(storage);
  assert.equal(result.images.length, 251);
  assert.deepEqual(result.records, records);
  assert.equal(result.images[0].settings.seed, 0);
  assert.equal(storage.writes, 0);
});

test('malformed JSON stays untouched and remains available in a recipe backup', () => {
  const raw = '[{"url":"https://example.com/old.png"';
  const storage = memoryStorage(raw);
  const store = createForgeGalleryStore(storage);
  store.addImage(creation('new'));
  assert.equal(storage.raw(), raw);
  assert.equal(storage.writes, 0);
  assert.equal(store.getSnapshot().images.length, 1);
  assert.match(store.getSnapshot().warning, /original data has been preserved/);
  const backup = JSON.parse(store.exportData());
  assert.equal(backup.originalUnreadableStorage, raw);
  assert.equal(backup.images[0].id, 'new');
});

test('non-array JSON is preserved instead of being replaced by a new gallery', () => {
  const storage = memoryStorage('{"older":"format"}');
  const store = createForgeGalleryStore(storage);
  store.addImage(creation(1));
  store.clearImages();
  assert.equal(storage.raw(), '{"older":"format"}');
  assert.equal(storage.writes, 0);
  assert.equal(store.getSnapshot().images.length, 0);
});

test('blocked storage getters cannot crash a completed render', () => {
  const store = createForgeGalleryStore(() => { throw new Error('SecurityError'); });
  assert.doesNotThrow(() => store.addImage(creation(1)));
  assert.equal(store.getSnapshot().images.length, 1);
  assert.match(store.getSnapshot().warning, /storage is full or unavailable/);
});

test('unsafe and malformed old entries are hidden from rendering but kept on append and export', () => {
  const records = [null, { url: 'javascript:alert(1)' }, creation('old'), { url: 'data:image/png;base64,AA==' }];
  const storage = memoryStorage(JSON.stringify(records));
  const store = createForgeGalleryStore(storage);
  store.addImage(creation('new'));
  assert.deepEqual(JSON.parse(storage.raw()).slice(0, records.length), records);
  assert.equal(store.getSnapshot().images.length, 2);
  assert.match(store.getSnapshot().warning, /older entries cannot be displayed/);
  assert.equal(JSON.parse(store.exportData()).images.length, 5);
});

test('URL validation blocks executable, relative and credential-bearing addresses', () => {
  for (const url of ['javascript:alert(1)', 'data:image/png,abc', '/image.png', 'https://user:secret@example.com/p.png', '', null]) assert.equal(isSafeImageUrl(url), false);
  assert.equal(isSafeImageUrl('https://example.com/image.webp'), true);
  assert.equal(isSafeImageUrl('http://example.com/image.jpg'), true);
});

test('append reads the latest stored history instead of replacing another tab update', () => {
  const first = creation('first');
  const second = creation('second');
  const third = creation('third');
  const storage = memoryStorage(JSON.stringify([first]));
  const store = createForgeGalleryStore(storage);
  storage.externalWrite(JSON.stringify([first, second]));
  store.addImage(third);
  assert.deepEqual(JSON.parse(storage.raw()), [first, second, third]);
  assert.equal(store.getSnapshot().images.length, 3);
});

test('a quota failure keeps new images in memory and a later save includes them plus newer disk data', () => {
  const storage = memoryStorage(JSON.stringify([creation('old')]));
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  const store = createForgeGalleryStore(storage);
  store.addImage(creation('pending'));
  assert.deepEqual(store.getSnapshot().images.map(image => image.id), ['old', 'pending']);
  assert.equal(store.getSnapshot().hasUnsavedChanges, true);
  storage.externalWrite(JSON.stringify([creation('old'), creation('other-tab')]));
  store.refresh();
  assert.deepEqual(store.getSnapshot().images.map(image => image.id), ['old', 'other-tab', 'pending']);
  storage.setItem = write;
  store.addImage(creation('next'));
  assert.deepEqual(JSON.parse(storage.raw()).map(image => image.id), ['old', 'other-tab', 'pending', 'next']);
  assert.equal(store.getSnapshot().hasUnsavedChanges, false);
});

test('an invalid new image cannot become a gallery entry or poison existing records', () => {
  const storage = memoryStorage(JSON.stringify([creation('old')]));
  const store = createForgeGalleryStore(storage);
  store.addImage({ id: 'unsafe', url: 'javascript:alert(1)' });
  assert.equal(storage.writes, 0);
  assert.equal(store.getSnapshot().images.length, 1);
  assert.match(store.getSnapshot().warning, /invalid/);
});

test('old duplicate IDs have distinct keys and removing one preserves the others and invalid records', () => {
  const records = [creation(17), null, creation(17), creation('last')];
  const storage = memoryStorage(JSON.stringify(records));
  const store = createForgeGalleryStore(storage);
  const images = store.getSnapshot().images;
  assert.notEqual(images[0].galleryKey, images[1].galleryKey);
  store.removeImage(images[1].galleryKey);
  assert.deepEqual(JSON.parse(storage.raw()), [records[0], null, records[3]]);
});

test('repeated completion is idempotent without deleting existing duplicate legacy history', () => {
  const first = creation('first');
  const storage = memoryStorage(JSON.stringify([first, first]));
  const store = createForgeGalleryStore(storage);
  store.addImage(creation('new'));
  store.addImage(creation('new'));
  assert.equal(JSON.parse(storage.raw()).length, 3);
});

test('subscription cleanup does not prevent a completing image from being saved', () => {
  const storage = memoryStorage();
  const store = createForgeGalleryStore(storage);
  let notifications = 0;
  const unsubscribe = store.subscribe(() => notifications++);
  store.addImage(creation('visible'));
  unsubscribe();
  store.addImage(creation('finished-after-unmount'));
  assert.equal(notifications, 1);
  assert.equal(JSON.parse(storage.raw()).length, 2);
});

test('refresh reflects another tab removal while keeping a stable snapshot between reads', () => {
  const storage = memoryStorage(JSON.stringify([creation(1), creation(2)]));
  const store = createForgeGalleryStore(storage);
  assert.equal(store.getSnapshot(), store.getSnapshot());
  storage.externalWrite(JSON.stringify([creation(2)]));
  store.refresh();
  assert.deepEqual(store.getSnapshot().images.map(image => image.id), [2]);
});

test('display fields handle malformed old metadata without rewriting it', () => {
  const record = creation(1, { prompt: { invalid: true }, timestamp: 'unknown', settings: [], provider: 42 });
  const [image] = galleryImages([record]);
  assert.equal(image.prompt, '');
  assert.equal(image.timestamp, null);
  assert.deepEqual(image.settings, {});
  assert.equal(image.provider, 'Provider not recorded');
  assert.deepEqual(record.settings, []);
});

test('search, style, and recent filters are functional and combine without mutating the gallery', () => {
  const images = galleryImages([
    creation('old', { prompt: 'Neon event', style: 'anime', timestamp: '2026-11-01T12:00:00Z' }),
    creation('recent', { prompt: 'Neon skyline', style: 'anime' }),
    creation('future', { prompt: 'Neon skyline', style: 'anime', timestamp: '2027-01-01T12:00:00Z' }),
    creation('different', { prompt: 'Neon skyline', style: '3d' }),
  ]);
  const result = filterForgeImages(images, { query: '  NEON  ', style: 'anime', period: 'recent', now: Date.parse('2026-12-18T20:00:00Z') });
  assert.deepEqual(result.map(image => image.id), ['recent']);
  assert.deepEqual(images.map(image => image.id), ['old', 'recent', 'future', 'different']);
});
