import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { TRAILER } from './eclipseData';

/** Phones and slow or metered connections get the smaller cut of the same film. */
function trailerSource() {
  const link = /** @type {any} */ (navigator).connection;
  const small = Math.min(window.screen.width, window.screen.height) < 600;
  return small || link?.saveData || /2g|3g/.test(link?.effectiveType || '') ? TRAILER.mobile : TRAILER.desktop;
}

/**
 * The trailer. Nothing downloads until someone asks for it, and the ask is a tap, so it plays with sound.
 * ref.play(seconds) scrolls here and starts from that moment.
 */
function EclipseTrailer(_props, ref) {
  const screen = useRef(null);
  const film = useRef(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  const play = (seconds = 0) => {
    const player = film.current;
    if (!player) return;
    if (!player.src) player.src = trailerSource();
    setStarted(true);
    const jump = () => {
      player.currentTime = seconds;
    };
    if (player.readyState >= 1) jump();
    else player.addEventListener('loadedmetadata', jump, { once: true });
    player.play().catch(() => {
      /* The player's own controls are showing by now. */
    });
  };
  useImperativeHandle(ref, () => ({
    play(seconds) {
      play(seconds);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      screen.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
    },
  }));

  return (
    <section id="trailer" className="ep-trailer" aria-labelledby="ep-trailer-title">
      <div ref={screen} className="ep-screen" data-started={started}>
        <video ref={film} playsInline preload="none" controls={started} aria-label="Project Eclipse trailer, 1 minute 20 seconds" onError={() => started && setFailed(true)} />
        {!started && (
          <button type="button" className="ep-screen__start" onClick={() => play(0)}>
            <picture>
              <source media="(max-width: 700px)" srcSet={TRAILER.posterPhone} />
              <img src={TRAILER.poster} width="1280" height="720" alt="" loading="lazy" decoding="async" />
            </picture>
            <span>
              <i>
                <Play size={26} aria-hidden="true" />
              </i>
              Play the trailer
            </span>
          </button>
        )}
        {failed && (
          <p className="ep-screen__error">
            The trailer didn’t load. <a href={TRAILER.mobile}>Open it on its own</a>
          </p>
        )}
      </div>
      <div className="ep-trailer__caption">
        <h2 id="ep-trailer-title">
          <span>Five worlds.</span> <span>One minute that won’t end.</span>
        </h2>
        <p>Cinematic trailer with the original score, 1:20. Frames from the game itself are further down.</p>
      </div>
    </section>
  );
}

export default forwardRef(EclipseTrailer);
