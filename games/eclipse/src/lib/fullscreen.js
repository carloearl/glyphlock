/*
 * Full screen for phones. Browsers only allow it from a tap, so the game calls this from
 * the first tap (Deploy now on the home page, or any tap on the play screen). Once in full
 * screen it also asks for a landscape lock; Android Chrome allows that only while full
 * screen, and iPhones ignore both, which is harmless.
 */

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    new URLSearchParams(window.location.search).has('touch')
  );
}

export function isFullscreen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export function canFullscreen() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

function lockLandscape() {
  try {
    const request = window.screen?.orientation?.lock?.('landscape');
    if (request?.catch) request.catch(() => {});
  } catch {
    /* orientation lock not supported here */
  }
}

/** Enters full screen and locks landscape. Must run inside a tap or click handler. */
export function enterFullscreen() {
  if (typeof document === 'undefined') return;
  if (isFullscreen()) {
    lockLandscape();
    return;
  }
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) {
      const request = el.requestFullscreen({ navigationUI: 'hide' });
      if (request?.then) request.then(lockLandscape).catch(() => {});
      else lockLandscape();
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
      lockLandscape();
    }
  } catch {
    /* full screen not allowed here (iPhone Safari, some embedded previews) */
  }
}

export function exitFullscreen() {
  if (typeof document === 'undefined') return;
  try {
    window.screen?.orientation?.unlock?.();
  } catch {
    /* ignore */
  }
  try {
    if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
    else if (document.webkitFullscreenElement) document.webkitExitFullscreen?.();
  } catch {
    /* ignore */
  }
}
