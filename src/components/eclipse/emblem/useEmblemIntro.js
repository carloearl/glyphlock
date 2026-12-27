import { useCallback, useEffect, useRef, useState } from 'react';
import { createElectricEmblem, EMBLEM_LOCK, EMBLEM_NAME, EMBLEM_SECONDS } from './electricEmblem';

/**
 * Plays the GL emblem ident once and keeps picture and soundtrack together.
 *
 * It starts silent, because browsers block sound until someone taps. Once sound is on, the
 * soundtrack leads and the picture follows it, so the two cannot drift apart. Call setSound()
 * straight from a tap: phones only allow it there.
 *
 * @param {object} options
 * @param {string} options.logoSrc
 * @param {string} options.lightMapSrc
 * @param {string} options.soundSrc
 * @param {boolean} [options.still] show the finished emblem without playing anything
 * @param {number} [options.replayKey] change it to play again
 * @param {() => void} [options.onLock] the emblem has locked shut (or a still is up)
 * @param {() => void} [options.onComplete]
 * @param {(error: Error) => void} [options.onError]
 */
export function useEmblemIntro({ logoSrc, lightMapSrc, soundSrc, still = false, replayKey = 0, onLock, onComplete, onError }) {
  const canvasRef = useRef(null);
  const wordmarkRef = useRef(null);
  const player = useRef(null);
  const calls = useRef(/** @type {{ onLock?: () => void, onComplete?: () => void, onError?: (error: Error) => void }} */ ({}));
  calls.current = { onLock, onComplete, onError };
  const [state, setState] = useState('loading');

  useEffect(() => {
    const sound = new Audio();
    sound.preload = 'none';
    sound.src = soundSrc;
    const intro = { sound, wanted: false, leads: false, running: false, seconds: still ? EMBLEM_SECONDS : 0 };
    player.current = intro;
    let alive = true;
    let locked = false;
    let fallbackTimer;
    setState('loading');

    const showName = (seconds) => {
      const mark = wordmarkRef.current;
      if (!mark) return;
      const progress = Math.max(0, Math.min(1, (seconds - EMBLEM_NAME[0]) / (EMBLEM_NAME[1] - EMBLEM_NAME[0])));
      const shown = progress * progress * (3 - 2 * progress);
      mark.style.opacity = String(shown);
      mark.style.transform = `translateY(${(1 - shown) * 9}px)`;
      mark.style.filter = shown < 1 ? `blur(${(1 - shown) * 6}px)` : 'none';
    };
    const lock = () => {
      if (locked) return;
      locked = true;
      calls.current.onLock?.();
    };
    const finish = () => {
      intro.running = false;
      intro.leads = false;
      calls.current.onComplete?.();
    };

    const emblem = createElectricEmblem(canvasRef.current, {
      logoSrc,
      lightMapSrc,
      startAt: intro.seconds,
      startPaused: true,
      getTime: () => (intro.leads && !sound.paused ? sound.currentTime : null),
      onFrame: (seconds) => {
        intro.seconds = seconds;
        showName(seconds);
        if (seconds >= EMBLEM_LOCK) lock();
      },
      onReady: () => {
        if (!alive) return;
        setState('ready');
        if (still) {
          emblem.renderAt(EMBLEM_SECONDS);
          finish();
          return;
        }
        sound.preload = 'auto';
        intro.running = true;
        emblem.reset();
        emblem.play();
        if (intro.wanted) intro.follow();
      },
      onComplete: () => alive && finish(),
      onError: (error) => {
        if (!alive) return;
        setState('fallback');
        showName(EMBLEM_SECONDS);
        lock();
        calls.current.onError?.(error);
        // A lost graphics context must never trap a visitor in an intro overlay.
        fallbackTimer = window.setTimeout(() => alive && finish(), still ? 0 : 1200);
      },
    });

    intro.follow = () => {
      sound.muted = false;
      sound.currentTime = Math.min(intro.seconds, EMBLEM_SECONDS - 0.05);
      return sound.play().then(
        () => {
          if (!alive || !intro.wanted) sound.pause();
          else intro.leads = true;
          return intro.wanted;
        },
        () => false
      );
    };
    const visibility = () => {
      if (document.hidden) {
        intro.leads = false;
        sound.pause();
      } else if (intro.wanted && intro.running) void intro.follow();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      alive = false;
      window.clearTimeout(fallbackTimer);
      document.removeEventListener('visibilitychange', visibility);
      sound.pause();
      sound.removeAttribute('src');
      emblem.destroy();
      player.current = null;
    };
  }, [logoSrc, lightMapSrc, soundSrc, still, replayKey]);

  /** Turns sound on or off. Resolves to whether sound is really on. */
  const setSound = useCallback((on) => {
    const intro = player.current;
    if (!intro) return Promise.resolve(false);
    intro.wanted = on;
    if (!on) {
      intro.leads = false;
      intro.sound.pause();
      return Promise.resolve(false);
    }
    if (intro.running) return intro.follow();
    // Tapped while the emblem is still loading: start and hold the sound inside the tap, so phones
    // let onReady play it a moment later.
    intro.sound.muted = true;
    return intro.sound.play().then(
      () => {
        if (!intro.running) intro.sound.pause();
        return true;
      },
      () => false
    );
  }, []);

  return { canvasRef, wordmarkRef, state, setSound };
}
