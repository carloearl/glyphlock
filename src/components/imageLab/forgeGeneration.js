/**
 * Quantum Forge's provider contract is deliberately small: Core.GenerateImage
 * accepts a prompt and optional reference URLs. Composition and detail controls
 * are written as prompt directions, not advertised as native model parameters.
 */
export const FORGE_LIMITS = Object.freeze({
  prompt: 4000,
  negativePrompt: 1000,
  referenceBytes: 10 * 1024 * 1024,
});

export const FORGE_BATCH_COUNTS = Object.freeze([1, 2, 4, 8]);
export const FORGE_ASPECT_RATIOS = Object.freeze(['1:1', '16:9', '4:5', '3:2', '9:16']);
export const FORGE_PROVIDER = 'Base44 image generation';
export const DEFAULT_FORGE_SETTINGS = Object.freeze({
  aspectRatio: '1:1', modelStrength: 75, sharpness: 50, creativity: 70,
  guidanceScale: 7.5, qualityMode: 'Standard', negativePrompt: '',
});
export const FORGE_STYLES = Object.freeze([
  { id: 'photorealistic', label: 'Photorealistic' },
  { id: 'illustration', label: 'Illustration' },
  { id: 'anime', label: 'Anime' },
  { id: '3d', label: '3D Render' },
  { id: 'cyberpunk', label: 'Neon Cyberpunk' },
  { id: 'cosmic', label: 'Cosmic Fractal' },
  { id: 'portrait', label: 'Studio Portrait' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'pixar', label: 'Stylized Animation' },
  { id: 'lineart', label: 'Line Art' },
  { id: 'vaporwave', label: 'Vaporwave' },
].map(style => Object.freeze(style)));

const STYLES = Object.freeze({
  photorealistic: 'photorealistic, natural textures and believable lighting',
  illustration: 'detailed illustration with intentional shapes and color',
  anime: 'anime illustration',
  '3d': 'three-dimensional rendered artwork',
  cyberpunk: 'neon cyberpunk',
  cosmic: 'cosmic, with celestial forms and atmospheric depth',
  portrait: 'studio portrait with carefully shaped lighting',
  watercolor: 'watercolor, with translucent washes and paper texture',
  pixar: 'expressive stylized three-dimensional animation',
  lineart: 'clean line art',
  vaporwave: 'vaporwave, with retro colors and surreal atmosphere',
});

const COMPOSITIONS = Object.freeze({
  '1:1': 'square composition, 1:1 framing',
  '16:9': 'wide landscape composition, 16:9 framing',
  '4:5': 'portrait composition, 4:5 framing',
  '3:2': 'landscape composition, 3:2 framing',
  '9:16': 'tall portrait composition, 9:16 framing',
});

function inputError(message) {
  const error = new Error(message);
  error.code = 'INVALID_INPUT';
  return error;
}

function boundedNumber(value, fallback, min, max) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

/** Creates an independent, immutable recipe before any asynchronous work. */
export function normalizeRecipe(input = {}) {
  const prompt = typeof input?.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt) throw inputError('Describe the image you want to create.');
  if (prompt.length > FORGE_LIMITS.prompt) {
    throw inputError(`Keep your prompt within ${FORGE_LIMITS.prompt.toLocaleString('en-US')} characters.`);
  }

  const incoming = input?.settings && typeof input.settings === 'object' ? input.settings : {};
  const negativePrompt = typeof incoming.negativePrompt === 'string' ? incoming.negativePrompt.trim() : '';
  if (negativePrompt.length > FORGE_LIMITS.negativePrompt) {
    throw inputError(`Keep the avoid list within ${FORGE_LIMITS.negativePrompt.toLocaleString('en-US')} characters.`);
  }

  const batchCount = input?.batchCount === undefined ? 1 : Number(input.batchCount);
  if (!FORGE_BATCH_COUNTS.includes(batchCount)) throw inputError('Choose a batch of 1, 2, 4 or 8 images.');

  const style = typeof input?.style === 'string' && Object.hasOwn(STYLES, input.style)
    ? input.style : 'photorealistic';
  const settings = {
    aspectRatio: FORGE_ASPECT_RATIOS.includes(incoming.aspectRatio) ? incoming.aspectRatio : '1:1',
    modelStrength: boundedNumber(incoming.modelStrength, 75, 0, 100),
    sharpness: boundedNumber(incoming.sharpness, 50, 0, 100),
    creativity: boundedNumber(incoming.creativity, 70, 0, 100),
    guidanceScale: boundedNumber(incoming.guidanceScale, 7.5, 1, 20),
    qualityMode: ['Fast', 'Standard', 'Ultra'].includes(incoming.qualityMode) ? incoming.qualityMode : 'Standard',
    negativePrompt,
  };

  // Keep old recipes readable; these values are never sent as provider controls.
  if (Object.hasOwn(incoming, 'seed')) {
    settings.seed = Math.floor(boundedNumber(incoming.seed, 0, 0, 2147483647));
  }
  if (Object.hasOwn(incoming, 'seedLocked')) settings.seedLocked = incoming.seedLocked === true;

  return Object.freeze({ prompt, style, settings: Object.freeze(settings), batchCount });
}

/** Validates the local reference before uploading any bytes. */
export function validateReferenceFile(file) {
  if (!file || typeof file !== 'object' || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw inputError('Choose a PNG, JPEG or WebP reference image.');
  }
  if (!Number.isFinite(file.size) || file.size <= 0) throw inputError('The reference image is empty or unreadable.');
  if (file.size > FORGE_LIMITS.referenceBytes) throw inputError('The reference image must be 10 MB or smaller.');
  return file;
}

/** Inspect bytes before upload; a file's declared MIME type is not evidence. */
export async function validateReferenceContents(file) {
  validateReferenceFile(file);
  let header;
  try {
    const sample = typeof file.slice === 'function' ? file.slice(0, 12) : file;
    if (typeof sample?.arrayBuffer !== 'function') throw new Error('Unreadable image');
    header = new Uint8Array(await sample.arrayBuffer()).subarray(0, 12);
  } catch {
    throw inputError('The reference image could not be read. Choose the file again.');
  }
  const startsWith = signature => signature.every((byte, index) => header[index] === byte);
  const isPng = startsWith([137, 80, 78, 71, 13, 10, 26, 10]);
  const isJpeg = startsWith([255, 216, 255]);
  const isWebp = startsWith([82, 73, 70, 70])
    && header[8] === 87 && header[9] === 69 && header[10] === 66 && header[11] === 80;
  const matchesType = file.type === 'image/png' ? isPng : file.type === 'image/jpeg' ? isJpeg : isWebp;
  if (!matchesType) {
    throw inputError('The reference file does not contain the PNG, JPEG or WebP image its type declares. Export a valid image and try again.');
  }

  // Where supported, ensure the entire image can be decoded, then release the
  // temporary graphics resource immediately. Header checking still runs on
  // browsers that do not expose createImageBitmap.
  if (typeof globalThis.createImageBitmap === 'function') {
    let bitmap;
    try {
      bitmap = await globalThis.createImageBitmap(file);
      if (!bitmap || !Number.isFinite(bitmap.width) || !Number.isFinite(bitmap.height) || bitmap.width <= 0 || bitmap.height <= 0) throw new Error('Invalid dimensions');
    } catch {
      throw inputError('The reference image is damaged or cannot be decoded. Export a new PNG, JPEG or WebP and try again.');
    } finally {
      bitmap?.close?.();
    }
  }
  return file;
}

export function validateImageUrl(value) {
  if (typeof value !== 'string' || !value || value !== value.trim()) {
    throw new Error('The image provider did not return a usable image URL.');
  }
  let url;
  try { url = new URL(value); } catch { throw new Error('The image provider returned an invalid image URL.'); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw new Error('The image provider returned an unsupported image URL.');
  }
  return value;
}

function referenceMode(reference) {
  if (!reference) return null;
  if (reference.mode === undefined || reference.mode === 'inspiration') return 'inspiration';
  if (reference.mode === 'edit') return 'edit';
  throw inputError('Choose inspiration or edit mode for the reference image.');
}

/**
 * reference is ephemeral { url, mode }; its URL must never enter saved metadata.
 * No seed, ratio, quality, strength or guessed model name enters the API schema.
 */
export function buildForgeRequest(input, reference = null) {
  const recipe = normalizeRecipe(input);
  const { settings } = recipe;
  const directions = [
    recipe.prompt,
    '',
    `Style direction: ${STYLES[recipe.style]}.`,
    `Composition direction: ${COMPOSITIONS[settings.aspectRatio]}.`,
    `Edge and texture direction: ${settings.sharpness < 34 ? 'soft edges and gentle texture' : settings.sharpness > 66 ? 'crisp edges and finely resolved texture' : 'balanced edge definition and natural texture'}.`,
    `Creative direction: ${settings.creativity < 34 ? 'a literal, restrained interpretation of the description' : settings.creativity > 66 ? 'inventive composition and expressive details consistent with the description' : 'balanced interpretation with a few original details'}.`,
    `Prompt adherence direction: ${settings.guidanceScale < 7 ? 'allow a loose interpretation while keeping the main subject' : settings.guidanceScale > 13 ? 'follow the requested subject, layout and details closely' : 'preserve the main subject and requested visual features'}.`,
    `Detail direction: ${settings.qualityMode === 'Fast' ? 'simple, clean shapes and an uncluttered finish' : settings.qualityMode === 'Ultra' ? 'richly resolved materials, fine detail and carefully finished lighting' : 'balanced detail and a polished finish'}.`,
  ];
  if (settings.negativePrompt) directions.push(`Avoid these visual elements: ${settings.negativePrompt}`);
  const mode = referenceMode(reference);
  if (mode === 'inspiration') {
    directions.push('Use the supplied reference for visual inspiration, mood and palette while creating the requested image.');
  } else if (mode === 'edit') {
    directions.push('Edit the supplied reference according to the requested changes. Preserve elements the request does not ask to change.');
  }
  if (reference) {
    directions.push(`Reference influence direction: ${settings.modelStrength < 34 ? 'take subtle visual cues from the reference' : settings.modelStrength > 66 ? 'use the reference as a strong visual guide while following the requested changes' : 'balance the reference with the new prompt'}.`);
  }
  const request = { prompt: directions.join('\n') };
  if (reference) request.existing_image_urls = [validateImageUrl(reference.url)];
  return request;
}

/** Errors are useful to the operator without echoing signed URLs or payloads. */
export function describeForgeError(error, fallback = 'Image generation failed. Try again when you are ready.') {
  const status = Number(error?.status || error?.statusCode || error?.response?.status || 0);
  const rawCode = error?.code || error?.response?.data?.code || error?.data?.code;
  const code = typeof rawCode === 'string' ? rawCode.toUpperCase() : '';
  if (status === 401 || ['UNAUTHORIZED', 'AUTH_REQUIRED', 'AUTHENTICATION_REQUIRED'].includes(code)) {
    return { message: 'Your session has expired. Sign in again before generating more images.', code: 'AUTH_REQUIRED', terminal: true };
  }
  if (status === 403 || code === 'FORBIDDEN') {
    return { message: 'Image generation is not available for this account. Check your account access.', code: 'FORBIDDEN', terminal: true };
  }
  if (status === 429 || /RATE_LIMIT|TOO_MANY_REQUESTS/.test(code)) {
    return { message: 'The image service is rate limited. Keep any completed images and try the remaining images later.', code: 'RATE_LIMITED', terminal: true };
  }
  if (status === 402 || /QUOTA|CREDIT|PAYMENT_REQUIRED|BILLING_LIMIT/.test(code)) {
    return { message: 'The image service has reached an account credit or usage limit. Check your available credits before trying again.', code: 'USAGE_LIMIT', terminal: true };
  }
  const candidate = error?.response?.data?.error || error?.data?.error || error?.message;
  let message = fallback;
  // Unknown objects and serialized responses can contain credentials or whole
  // request bodies. Do not display them or stringify them into the UI.
  if (typeof candidate === 'string' && candidate.trim() && !/[{[]/.test(candidate)) {
    message = candidate
      .replace(/https?:\/\/[^\s"'<>]+/gi, '[provider resource]')
      .replace(/\bprivate:[^\s"'<>),;]+/gi, '[private reference]')
      .replace(/\b(?:authorization|proxy-authorization|authentication|auth)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\r\n,;]+)/gi, 'authorization=[redacted]')
      .replace(/\b(?:Bearer|Basic|Token)\s+["']?[-a-z0-9._~+/=]+["']?/gi, '[redacted authorization]')
      .replace(/\b(access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|session[_-]?token|token|authorization|proxy-authorization|api[_-]?key|client[_-]?secret|secret|password|passwd|credentials?|signature|signed[_-]?url|file[_-]?uri)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[redacted]')
      .replace(/\b(?:sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]+|(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|gh[pousr]_[A-Za-z0-9_]+|AIza[A-Za-z0-9_-]+)\b/g, '[redacted credential]')
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[redacted token]')
      .replace(/\b[A-Za-z0-9_-]{32,}\b/g, value => /[A-Za-z]/.test(value) && /\d/.test(value) ? '[redacted value]' : value)
      .trim().slice(0, 320) || fallback;
    message = Array.from(message).filter(char => {
      const point = char.charCodeAt(0);
      return (point >= 32 && point !== 127) || [9, 10, 13].includes(point);
    }).join('');
  }
  const publicCode = ['INVALID_INPUT', 'CONTENT_BLOCKED'].includes(code) ? code : 'GENERATION_FAILED';
  return { message, code: publicCode, terminal: false };
}

function newId() {
  return globalThis.crypto?.randomUUID?.() || `forge-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Runs each request once, sequentially. A stop request finishes and saves the
 * in-flight image, then prevents the next provider call. A failed save callback
 * never reissues a paid generation request.
 */
export async function runForgeBatch(input, {
  generateImage,
  reference = null,
  isStopped = () => false,
  onResult,
  onProgress,
} = {}) {
  const recipe = normalizeRecipe(input);
  const preparedReference = reference ? Object.freeze({ url: reference.url, mode: referenceMode(reference) }) : null;
  const request = buildForgeRequest(recipe, preparedReference);
  if (typeof generateImage !== 'function') throw new Error('The image generation service is unavailable.');
  const images = [];
  const failures = [];
  const saveWarnings = [];
  let completed = 0;
  let terminal = false;
  const progress = () => ({ completed, total: recipe.batchCount, succeeded: images.length, failed: failures.length });
  onProgress?.(progress());

  for (let index = 1; index <= recipe.batchCount; index += 1) {
    if (isStopped()) break;
    let output;
    try {
      // Give each invocation its own object so a provider cannot mutate the
      // next request or the metadata snapshot.
      const response = await generateImage({ ...request, ...(request.existing_image_urls ? { existing_image_urls: [...request.existing_image_urls] } : {}) });
      output = validateImageUrl(response?.url);
    } catch (error) {
      const failure = describeForgeError(error);
      failures.push({ index, message: failure.message, code: failure.code });
      completed += 1;
      onProgress?.(progress());
      if (failure.terminal) { terminal = true; break; }
      continue;
    }

    const image = {
      id: newId(),
      url: output,
      timestamp: new Date().toISOString(),
      prompt: recipe.prompt,
      style: recipe.style,
      settings: { ...recipe.settings },
      batchCount: recipe.batchCount,
      provider: FORGE_PROVIDER,
      source: 'base44',
      requestPrompt: request.prompt,
      controlMode: 'prompt-guidance',
      hadReference: Boolean(preparedReference),
      referenceMode: preparedReference?.mode || null,
    };
    images.push(image);
    completed += 1;
    try { await onResult?.(image); } catch {
      saveWarnings.push({ index, message: 'The image was generated, but could not be added to saved creations. Download it now.' });
    }
    onProgress?.(progress());
  }

  return {
    images, failures, saveWarnings, completed, total: recipe.batchCount,
    stopped: isStopped() && completed < recipe.batchCount,
    terminal,
  };
}
