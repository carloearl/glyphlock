// Browser-side defensive projection. Keep backend implementation private to
// base44/shared; frontend bundles must not import deployed function sources.
const MAX_HOTSPOTS = 50;

export function validateShareTokenInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1
    || typeof body.token !== 'string' || !/^(?:[a-f0-9]{16}|[a-f0-9]{32})$/.test(body.token)) {
    throw new Error('Invalid share link.');
  }
  return body.token;
}

function trustedMediaUrl(value, appId) {
  if (typeof appId !== 'string' || !/^[a-f0-9]{24}$/i.test(appId)) throw new Error('Image unavailable.');
  const url = new URL(value);
  const prefixes = {
    'qtrypzzcjebvfcihiynt.supabase.co': [`/storage/v1/object/public/base44-prod/public/${appId}/`],
    'media.base44.com': [`/images/public/${appId}/`],
    'base44.app': [`/api/apps/${appId}/files/mp/public/${appId}/`, `/api/apps/${appId}/files/public/${appId}/`],
  };
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash
    || /%(?:2f|5c|2e|25)|\\/i.test(String(value))
    || !(prefixes[url.hostname] || []).some(prefix => url.pathname.startsWith(prefix) && url.pathname.length > prefix.length)) {
    throw new Error('Image unavailable.');
  }
  return url.href;
}

function safeActionUrl(value, appId, audio = false) {
  try {
    if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;
    if (audio) return trustedMediaUrl(value, appId);
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (url.protocol !== 'https:' || url.username || url.password || !host.includes('.') || host.includes(':')
      || /^\d+\.\d+\.\d+\.\d+$/.test(host) || /(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function text(value, maximum) {
  return typeof value === 'string' ? value.replaceAll('\u0000', '').trim().slice(0, maximum) : '';
}

export function projectSharedImage(image, appId) {
  const hotspots = Array.isArray(image?.hotspots) ? image.hotspots.slice(0, MAX_HOTSPOTS).flatMap(spot => {
    if (!spot || typeof spot !== 'object') return [];
    const { x, y, width, height } = spot;
    if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0
      || x + width > 100 || y + height > 100) return [];
    let actionType;
    let actionValue;
    if (spot.actionType === 'link' || spot.actionType === 'openUrl') {
      actionType = 'openUrl';
      actionValue = safeActionUrl(spot.actionValue, appId);
    } else if (spot.actionType === 'playAudio') {
      actionType = 'playAudio';
      actionValue = safeActionUrl(spot.actionValue, appId, true);
    } else if (spot.actionType === 'showModal') {
      actionType = 'showModal';
      actionValue = text(spot.actionValue, 2000);
    } else return [];
    if (!actionValue) return [];
    return [{
      x, y, width, height, shape: spot.shape === 'circle' ? 'circle' : 'rect',
      label: text(spot.label, 120) || (actionType === 'playAudio' ? 'Play audio' : actionType === 'showModal' ? 'Read note' : 'Open link'),
      description: text(spot.description, 300), actionType, actionValue,
    }];
  }) : [];
  const display = {
    name: text(image?.name, 160) || 'Shared image', description: text(image?.description, 1000),
    fileUrl: trustedMediaUrl(image?.fileUrl, appId), hotspots,
  };
  for (const dimension of ['width', 'height']) {
    if (Number.isFinite(image?.[dimension]) && image[dimension] > 0 && image[dimension] <= 100000) display[dimension] = image[dimension];
  }
  return display;
}

export async function loadOwnedSharePreview({ base44, user, appId }, imageId) {
  // The caller must obtain this identity with auth.me before any entity read.
  if (!user?.id || !user?.email) throw new Error('Sign in to preview your own image.');
  if (typeof imageId !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(imageId)) throw new Error('Image unavailable.');
  const image = await base44.entities.InteractiveImage.get(imageId).catch(() => null);
  const owned = image && (image.created_by_id ? image.created_by_id === user.id
    : image.created_by ? String(image.created_by).toLowerCase() === user.email.toLowerCase()
      : image.owner_id === user.id && String(image.ownerEmail || '').toLowerCase() === user.email.toLowerCase());
  if (!owned || image.id !== imageId || !['draft', 'active'].includes(image.status) || image.archived || image.archived_at) {
    throw new Error('Image unavailable.');
  }
  return projectSharedImage(image, appId);
}
