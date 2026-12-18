const IMAGE_EXTENSIONS = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
});

const SETTING_KEYS = Object.freeze([
  'aspectRatio', 'sharpness', 'creativity', 'modelStrength', 'guidanceScale',
  'qualityMode', 'negativePrompt', 'seed', 'seedLocked',
]);

export function validateForgeImageUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) {
    throw new Error('This image does not have a valid download URL.');
  }
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('This image does not have a valid download URL.');
  }
  if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
    throw new Error('This image does not have a valid download URL.');
  }
  return url.href;
}

export function getForgeImageExtension(mimeType) {
  const type = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const extension = Object.hasOwn(IMAGE_EXTENSIONS, type) ? IMAGE_EXTENSIONS[type] : null;
  if (!extension) throw new Error('The server did not return a supported image file.');
  return extension;
}

export function detectForgeImageType(bytes) {
  const matches = (offset, signature) => signature.every((byte, index) => bytes[offset + index] === byte);
  const textAt = (offset, text) => matches(offset, Array.from(text, character => character.charCodeAt(0)));
  if (matches(0, [137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (matches(0, [255, 216, 255])) return 'image/jpeg';
  if (textAt(0, 'GIF87a') || textAt(0, 'GIF89a')) return 'image/gif';
  if (textAt(0, 'RIFF') && textAt(8, 'WEBP')) return 'image/webp';
  if (bytes.length >= 16 && textAt(4, 'ftyp')) {
    const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    const isAvifBrand = offset => textAt(offset, 'avif') || textAt(offset, 'avis');
    if (boxSize >= 16 && isAvifBrand(8)) return 'image/avif';
    for (let offset = 16; offset + 4 <= Math.min(boxSize, bytes.length); offset += 4) {
      if (isAvifBrand(offset)) return 'image/avif';
    }
  }
  throw new Error('The downloaded file is not a supported image.');
}

function filenameStem(image) {
  const date = new Date(image?.timestamp || '');
  const stamp = Number.isFinite(date.getTime())
    ? date.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
    : 'creation';
  const id = String(image?.id ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 32);
  return `glyphlock-forge-${stamp}${id ? `-${id}` : ''}`;
}

export function forgeImageFilename(image, mimeType) {
  return `${filenameStem(image)}.${getForgeImageExtension(mimeType)}`;
}

function saveBlob(blob, filename) {
  let downloadUrl;
  let anchor;
  try {
    downloadUrl = URL.createObjectURL(blob);
    anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = filename;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
  } catch {
    throw new Error('Your browser could not start the download. Please try again.');
  } finally {
    anchor?.remove();
    // The browser must have time to consume the URL after the click, including on mobile.
    if (downloadUrl) setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
  }
  return filename;
}

export async function downloadForgeImage(image) {
  const url = validateForgeImageUrl(image?.url);
  let response;
  try {
    response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    throw new Error('The image could not be downloaded. Open the original image to save it.');
  }
  if (!response.ok) throw new Error(`The image download failed (HTTP ${response.status}). Open the original image to save it.`);
  let blob;
  try {
    blob = await response.blob();
  } catch {
    throw new Error('The image download was interrupted. Please try again.');
  }
  if (!blob.size) throw new Error('The image download was empty. Please try again.');
  const declaredType = response.headers.get('content-type') || blob.type;
  const declaredExtension = getForgeImageExtension(declaredType);
  const detectedType = detectForgeImageType(new Uint8Array(await blob.slice(0, 128).arrayBuffer()));
  if (declaredExtension !== getForgeImageExtension(detectedType)) {
    throw new Error('The downloaded image does not match its declared file type.');
  }
  return saveBlob(blob, forgeImageFilename(image, detectedType));
}

export function forgeRecipeMetadata(image) {
  const settings = {};
  for (const key of SETTING_KEYS) {
    const value = image?.settings?.[key];
    if (typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) {
      settings[key] = value;
    }
  }
  return {
    schemaVersion: 1,
    product: 'GlyphLock Quantum Image Forge',
    prompt: typeof image?.prompt === 'string' ? image.prompt : '',
    requestPrompt: typeof image?.requestPrompt === 'string' ? image.requestPrompt : '',
    style: typeof image?.style === 'string' ? image.style : '',
    settings,
    provider: typeof image?.provider === 'string' ? image.provider : 'Provider not recorded',
    timestamp: typeof image?.timestamp === 'string' ? image.timestamp : null,
    hadReference: image?.hadReference === true,
    referenceMode: ['inspiration', 'edit'].includes(image?.referenceMode) ? image.referenceMode : null,
    controlMode: image?.controlMode === 'prompt-guidance' ? 'prompt-guidance' : 'not recorded',
  };
}

export function downloadForgeRecipe(image) {
  const blob = new Blob([JSON.stringify(forgeRecipeMetadata(image), null, 2)], { type: 'application/json' });
  return saveBlob(blob, `${filenameStem(image)}-recipe.json`);
}

export async function copyForgePrompt(image) {
  const prompt = typeof image?.prompt === 'string' && image.prompt.trim()
    ? image.prompt : image?.requestPrompt;
  if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('There is no saved prompt to copy.');
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    throw new Error('Clipboard access is unavailable. Select the prompt text and copy it.');
  }
  try {
    await navigator.clipboard.writeText(prompt);
  } catch {
    throw new Error('Your browser blocked copying. Select the prompt text and copy it.');
  }
}
