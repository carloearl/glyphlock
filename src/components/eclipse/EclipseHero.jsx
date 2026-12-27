import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Play, Volume2, VolumeX } from 'lucide-react';
import EclipseSun from './EclipseSun';
import { useEmblemIntro } from './emblem/useEmblemIntro';
import { IDENT, playUrl } from './eclipseData';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function seenBefore() {
  try {
    return sessionStorage.getItem(IDENT.sessionKey) === 'seen';
  } catch {
    return false;
  }
}

/**
 * 12:04. The GL emblem powers up inside the eclipse; the moment it locks, the corona catches
 * and the sky warms. The words and buttons are readable from the first frame.
 *
 * emblem/ holds the same three files the game plays (its src/components/game/emblem). Change both together.
 */
export default function EclipseHero({ sawIntro, onSawIntro, onTrailer }) {
  const [still, setStill] = useState(() => reducedMotion() || seenBefore());
  const [replay, setReplay] = useState(0);
  const [lit, setLit] = useState(still);
  const [done, setDone] = useState(still);
  const [soundOn, setSoundOn] = useState(false);

  const lock = useCallback(() => setLit(true), []);
  const finish = useCallback(() => {
    setDone(true);
    setSoundOn(false);
    onSawIntro();
    try {
      sessionStorage.setItem(IDENT.sessionKey, 'seen');
    } catch {
      /* Private browsing: the intro just plays again next time. */
    }
  }, [onSawIntro]);

  const { canvasRef, wordmarkRef, state, setSound } = useEmblemIntro({
    logoSrc: IDENT.logo,
    lightMapSrc: IDENT.lightMap,
    soundSrc: IDENT.sound,
    still,
    replayKey: replay,
    onLock: lock,
    onComplete: finish,
  });

  // A replay restarts the emblem with sound. The tap that asked for it happened a moment ago, which phones accept.
  useEffect(() => {
    if (replay > 0) void setSound(true).then(setSoundOn);
  }, [replay, setSound]);

  const sound = () => {
    if (!done) {
      void setSound(!soundOn).then(setSoundOn);
      return;
    }
    setStill(false);
    setLit(false);
    setDone(false);
    setReplay((value) => value + 1);
  };
  const soundLabel = done ? 'Replay the intro with sound' : soundOn ? 'Mute the intro' : 'Turn the intro’s sound on';

  return (
    <section className="ep-hero" data-lit={lit} data-instant={still} aria-labelledby="ep-title">
      <div className="ep-hero__sky" aria-hidden="true" />
      <div className="ep-hero__stage">
        <EclipseSun eager>
          <div className="ep-emblem" data-state={state} role="img" aria-label="The GlyphLock Games GL emblem, locked shut in front of the sun">
            <img className="ep-emblem__still" src={IDENT.logo} width="1536" height="864" alt="" aria-hidden="true" />
            <canvas ref={canvasRef} aria-hidden="true" />
          </div>
          <div ref={wordmarkRef} className="ep-wordmark" aria-hidden="true">
            <b>GLYPHLOCK</b>
            <span>GAMES</span>
          </div>
        </EclipseSun>
        <button type="button" className="ep-sound" onClick={sound} aria-label={soundLabel} title={soundLabel}>
          {soundOn ? <VolumeX size={19} /> : <Volume2 size={19} />}
        </button>
      </div>
      <div className="ep-hero__copy">
        <p className="ep-clock" aria-hidden="true">
          12:04
        </p>
        <h1 id="ep-title" className="ep-title">
          <span>Project</span> <span>Eclipse</span>
        </h1>
        <p className="ep-lede">
          <span>At 12:04 the sun stopped.</span> <span>Eight carriages made it home.</span> <span>The ninth is still calling for a pilot.</span>
        </p>
        <div className="ep-actions">
          <a className="ep-play" href={playUrl(sawIntro)}>
            Play now <ArrowUpRight size={20} aria-hidden="true" />
          </a>
          <button type="button" className="ep-ghost" onClick={onTrailer}>
            <Play size={15} aria-hidden="true" /> Trailer <span>1:20</span>
          </button>
        </div>
        <p className="ep-note">Plays in your browser. Pick a name and a PIN and you’re in.</p>
      </div>
    </section>
  );
}
