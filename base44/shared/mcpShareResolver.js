import {
  McpQrError, assertTrustedArtworkUrl, readBoundedBytes, validatePayloadUrl,
} from './mcpQrPolicy.js';

export const MAX_SHARED_HOTSPOTS = 50;
const SHARE_HEADERS = {
  'Cache-Control': 'no-store',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function unavailable() {
  return new McpQrError(404, 'SHARE_UNAVAILABLE', 'This share link is unavailable, expired, or no longer published.');
}

export function validateShareTokenInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'token')
    || typeof body.token !== 'string' || !/^(?:[a-f0-9]{16}|[a-f0-9]{32})$/.test(body.token)) {
    throw new McpQrError(400, 'INVALID_SHARE_TOKEN', 'Provide a valid share token.');
  }
  return body.token;
}

function text(value, maximum, fallback = '') {
  return typeof value === 'string' ? value.replaceAll('\u0000', '').trim().slice(0, maximum) : fallback;
}

export function safeSharedActionUrl(value, { audio = false, appId } = {}) {
  try {
    if (typeof value !== 'string' || value.length > 2048) return null;
    if (audio) return assertTrustedArtworkUrl(value, appId);
    const url = new URL(validatePayloadUrl(value));
    if (url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

export function sanitizeSharedHotspots(value, appId) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_SHARED_HOTSPOTS).flatMap((spot) => {
    if (!spot || typeof spot !== 'object') return [];
    const { x, y, width, height } = spot;
    if (![x, y, width, height].every(Number.isFinite)
      || x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 100 || y + height > 100) return [];
    let actionType;
    let actionValue;
    if (spot.actionType === 'link' || spot.actionType === 'openUrl') {
      actionType = 'openUrl';
      actionValue = safeSharedActionUrl(spot.actionValue);
    } else if (spot.actionType === 'playAudio') {
      actionType = 'playAudio';
      actionValue = safeSharedActionUrl(spot.actionValue, { audio: true, appId });
    } else if (spot.actionType === 'showModal') {
      actionType = 'showModal';
      actionValue = text(spot.actionValue, 2000);
    } else {
      return [];
    }
    if (!actionValue) return [];
    return [{
      x, y, width, height, shape: spot.shape === 'circle' ? 'circle' : 'rect',
      label: text(spot.label, 120) || (actionType === 'playAudio' ? 'Play audio' : actionType === 'showModal' ? 'Read note' : 'Open link'),
      description: text(spot.description, 300), actionType, actionValue,
    }];
  });
}

export function projectSharedImage(image, appId) {
  const display = {
    name: text(image?.name, 160) || 'Shared image',
    description: text(image?.description, 1000),
    fileUrl: assertTrustedArtworkUrl(image?.fileUrl, appId),
    hotspots: sanitizeSharedHotspots(image?.hotspots, appId),
  };
  for (const dimension of ['width', 'height']) {
    if (Number.isFinite(image?.[dimension]) && image[dimension] > 0 && image[dimension] <= 100000) {
      display[dimension] = image[dimension];
    }
  }
  return display;
}

function unexpired(value, now) {
  // Existing hosted shares have no expiry. A present expiry must be a valid,
  // unexpired RFC 3339 timestamp; malformed dates never mean "no expiration".
  if (value === undefined || value === null) return true;
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-](\d{2}):(\d{2}))$/);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zoneHour = '0', zoneMinute = '0'] = match;
  const [year, month, day, hour, minute, second] = [yearText, monthText, dayText, hourText, minuteText, secondText].map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1]
    || hour > 23 || minute > 59 || second > 59 || Number(zoneHour) > 23 || Number(zoneMinute) > 59) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp > now;
}

function sameAuthoritativeCreator(share, image) {
  if (share.created_by_id && image.created_by_id) return share.created_by_id === image.created_by_id;
  // Legacy shares expose the platform creator email instead of a creator ID.
  // Editable compatibility owner_id/ownerEmail fields never grant publication.
  return typeof share.created_by === 'string' && Boolean(share.created_by)
    && typeof image.created_by === 'string'
    && share.created_by.toLowerCase() === image.created_by.toLowerCase();
}

export async function resolveInteractiveImageShare({ base44, appId, now = Date.now() }, body) {
  const token = validateShareTokenInput(body);
  const path = `/share/${token}`;
  const entities = base44.asServiceRole.entities;
  // The public boundary accepts a bearer share token, never an image/owner ID,
  // arbitrary filter, or bulk listing. Retrieve at most one exact active share.
  const shares = await entities.InteractiveImageShare.filter({
    share_url: path, is_active: true, share_mode: 'hosted',
  }, '-created_date', 1);
  const share = Array.isArray(shares) ? shares[0] : null;
  if (!share || share.share_url !== path || share.is_active !== true || share.share_mode !== 'hosted'
    || !unexpired(share.expires_at, now)
    || typeof share.interactive_image_id !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(share.interactive_image_id)) throw unavailable();

  const image = await entities.InteractiveImage.get(share.interactive_image_id).catch(() => null);
  if (!image || image.id !== share.interactive_image_id || image.status !== 'active' || image.published !== true
    || image.archived || image.archived_at || !sameAuthoritativeCreator(share, image)) throw unavailable();

  let display;
  try { display = projectSharedImage(image, appId); } catch { throw unavailable(); }
  return { ok: true, image: display };
}

export function createInteractiveShareHandler({ createClientFromRequest, getAppId }) {
  return async function handle(req) {
    if (req.method !== 'POST') return Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Use POST.' }, {
      status: 405, headers: { ...SHARE_HEADERS, Allow: 'POST' },
    });
    try {
      if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
        throw new McpQrError(415, 'JSON_REQUIRED', 'Send application/json.');
      }
      const bytes = await readBoundedBytes(req.body, 1024);
      let body;
      try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch {
        throw new McpQrError(400, 'INVALID_SHARE_TOKEN', 'Provide a valid share token.');
      }
      // Validate before constructing a privileged client, and never call auth.me:
      // this one deliberately public endpoint exposes only the safe projection.
      validateShareTokenInput(body);
      const base44 = createClientFromRequest(req);
      const result = await resolveInteractiveImageShare({ base44, appId: getAppId() }, body);
      return Response.json(result, { headers: SHARE_HEADERS });
    } catch (error) {
      if (error instanceof McpQrError) return Response.json({ ok: false, code: error.code, error: error.message }, {
        status: error.status, headers: SHARE_HEADERS,
      });
      return Response.json({ ok: false, code: 'SHARE_LOAD_FAILED', error: 'The shared image could not be loaded. Try again later.' }, {
        status: 502, headers: SHARE_HEADERS,
      });
    }
  };
}
