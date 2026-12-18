export const FORGE_STORAGE_KEY = 'glyphlock_generated_images';
export const FORGE_GALLERY_EVENT = 'glyphlock:forge-gallery-changed';

const MEMORY_WARNING = 'Browser storage is full or unavailable. Your creations remain visible in this tab. Download images and export recipes before leaving.';
const CORRUPT_WARNING = 'Saved history could not be read. Its original data has been preserved. New creations stay in this tab; download images and export recipes before leaving.';

export function isSafeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const validRecord = record => record && typeof record === 'object' && !Array.isArray(record) && isSafeImageUrl(record.url);
const recordIdentity = record => JSON.stringify([record?.id ?? null, record?.url ?? null, record?.timestamp ?? null]);

// Reading never rewrites legacy records. Extra fields and undisplayable entries stay intact.
export function galleryImages(records) {
  const occurrences = new Map();
  return records.flatMap(record => {
    if (!validRecord(record)) return [];
    const identity = recordIdentity(record);
    const occurrence = occurrences.get(identity) || 0;
    occurrences.set(identity, occurrence + 1);
    const galleryKey = `${identity}:${occurrence}`;
    return [{
      ...record,
      galleryKey,
      id: typeof record.id === 'string' || typeof record.id === 'number' ? record.id : galleryKey,
      prompt: typeof record.prompt === 'string' ? record.prompt : '',
      requestPrompt: typeof record.requestPrompt === 'string' ? record.requestPrompt : '',
      style: typeof record.style === 'string' && record.style ? record.style : 'legacy',
      settings: record.settings && typeof record.settings === 'object' && !Array.isArray(record.settings) ? record.settings : {},
      timestamp: typeof record.timestamp === 'string' && Number.isFinite(Date.parse(record.timestamp)) ? record.timestamp : null,
      provider: typeof record.provider === 'string' && record.provider ? record.provider : 'Provider not recorded',
    }];
  });
}

export function readForgeGallery(storage) {
  let raw = null;
  try {
    raw = storage.getItem(FORGE_STORAGE_KEY);
    const records = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error('Invalid gallery');
    const images = galleryImages(records);
    return {
      records, images, blocked: false, raw,
      warning: images.length < records.length ? 'Some older entries cannot be displayed. They are preserved in your recipe export.' : '',
    };
  } catch {
    return { records: [], images: [], blocked: true, raw, warning: raw !== null ? CORRUPT_WARNING : MEMORY_WARNING };
  }
}

function applyOperations(records, operations) {
  return operations.reduce((current, operation) => {
    if (operation.type === 'clear') return [];
    if (operation.type === 'append') {
      // Repeated delivery of one completion must not add duplicate records.
      const exists = current.some(item => validRecord(item) && recordIdentity(item) === recordIdentity(operation.image));
      return exists ? current : [...current, operation.image];
    }
    let visibleIndex = 0;
    const visible = galleryImages(current);
    return current.filter(record => !validRecord(record) || visible[visibleIndex++].galleryKey !== operation.key);
  }, [...records]);
}

export function filterForgeImages(images, { query = '', style = 'all', period = 'all', now = Date.now() } = {}) {
  const search = query.trim().toLowerCase();
  return images.filter(image => {
    const timestamp = Date.parse(image.timestamp);
    const age = now - timestamp;
    if (style !== 'all' && image.style !== style) return false;
    if (period === 'recent' && (!Number.isFinite(age) || age < 0 || age > 7 * 86400000)) return false;
    if (period === 'today' && (!Number.isFinite(timestamp) || new Date(timestamp).toDateString() !== new Date(now).toDateString())) return false;
    return !search || [image.prompt, image.requestPrompt, image.style].some(value => String(value || '').toLowerCase().includes(search));
  }).sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0));
}

// A small external store lets an in-flight render finish saving after its view unmounts.
// Every mutation rereads disk, so appending does not overwrite another tab's newer history.
export function createForgeGalleryStore(storageSource, onWrite = () => {}) {
  const listeners = new Set();
  let pending = [];
  let lastReadable = [];
  let rawBackup = null;
  let snapshot;
  const storage = () => typeof storageSource === 'function' ? storageSource() : storageSource;
  const read = () => {
    try { return readForgeGallery(storage()); }
    catch { return readForgeGallery(null); }
  };
  const publish = (records, warning, blocked) => {
    snapshot = { images: galleryImages(records), records, warning, blocked, hasUnsavedChanges: pending.length > 0 };
    listeners.forEach(listener => listener());
    return snapshot;
  };
  const refresh = () => {
    const latest = read();
    if (!latest.blocked) lastReadable = latest.records;
    rawBackup = latest.blocked ? latest.raw : null;
    return publish(applyOperations(lastReadable, pending), latest.warning || (pending.length ? MEMORY_WARNING : ''), latest.blocked);
  };
  const mutate = operation => {
    pending.push(operation);
    const latest = read();
    if (!latest.blocked) lastReadable = latest.records;
    rawBackup = latest.blocked ? latest.raw : null;
    const records = applyOperations(lastReadable, pending);
    if (latest.blocked) return publish(records, latest.warning, true);
    try {
      storage().setItem(FORGE_STORAGE_KEY, JSON.stringify(records));
    } catch {
      return publish(records, MEMORY_WARNING, false);
    }
    pending = [];
    lastReadable = records;
    const warning = galleryImages(records).length < records.length ? 'Some older entries cannot be displayed. They are preserved in your recipe export.' : '';
    publish(records, warning, false);
    onWrite();
    return snapshot;
  };
  refresh();
  return {
    getSnapshot: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    refresh,
    addImage: image => {
      if (!validRecord(image)) return publish(snapshot.records, 'The image address was invalid, so it could not be saved.', snapshot.blocked);
      return mutate({ type: 'append', image });
    },
    removeImage: key => mutate({ type: 'remove', key }),
    clearImages: () => mutate({ type: 'clear' }),
    exportData: () => JSON.stringify({
      format: 'glyphlock-forge-gallery', version: 1, exportedAt: new Date().toISOString(),
      images: snapshot.records,
      ...(rawBackup !== null ? { originalUnreadableStorage: rawBackup } : {}),
    }, null, 2),
  };
}
