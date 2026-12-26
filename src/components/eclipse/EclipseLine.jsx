import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import EclipseSun from './EclipseSun';
import { STOPS } from './eclipseData';

const clock = (seconds) => `0:${String(seconds).padStart(2, '0')}`;

/** Five stops down the line. Every picture is cropped so the eclipse lands on the same spot: the land changes, the sun does not. */
export default function EclipseLine({ onWatch }) {
  const [active, setActive] = useState(0);
  const tabs = useRef([]);
  const touch = useRef(null);
  const stop = STOPS[active];

  const go = (index, focus = false) => {
    const next = Math.max(0, Math.min(STOPS.length - 1, index));
    setActive(next);
    if (focus) tabs.current[next]?.focus();
  };
  const keys = (event) => {
    const step = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: STOPS.length - 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    go(step, true);
  };
  const swipeEnd = (event) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const { clientX, clientY } = event.changedTouches[0];
    const across = clientX - start.x;
    if (Math.abs(across) > 44 && Math.abs(across) > Math.abs(clientY - start.y) * 1.6) go(active + (across < 0 ? 1 : -1));
  };

  return (
    <section className="ep-line" aria-labelledby="ep-line-title">
      <div className="ep-line__head">
        <h2 id="ep-line-title">
          The sun never moves. <span>You do.</span>
        </h2>
      </div>
      <div
        className="ep-line__view"
        onTouchStart={(event) => {
          touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        }}
        onTouchEnd={swipeEnd}
      >
        <div className="ep-line__sky">
          {STOPS.map((item, index) => (
            <picture key={item.id} data-on={index === active}>
              <source media="(max-width: 899px)" srcSet={item.phone} />
              <img src={item.picture} width="1600" height="931" alt={index === active ? item.alt : ''} aria-hidden={index !== active} loading="lazy" decoding="async" />
            </picture>
          ))}
          <EclipseSun />
        </div>
      </div>
      <div className="ep-line__panel">
        <div className="ep-line__stop" id="ep-stop" role="tabpanel" aria-labelledby={`ep-tab-${stop.id}`} aria-live="polite">
          <p className="ep-line__day">
            <b>12:04</b> {stop.name}, {stop.day}
          </p>
          <blockquote key={stop.id}>
            <p>“{stop.line}”</p>
            <footer>{stop.speaker}</footer>
          </blockquote>
          <dl>
            <div>
              <dt>Weather</dt>
              <dd>{stop.hazard}</dd>
            </div>
            <div>
              <dt>Held by</dt>
              <dd>{stop.warden}</dd>
            </div>
          </dl>
          <button type="button" className="ep-text" onClick={() => onWatch(stop.at)}>
            <Play size={13} aria-hidden="true" /> See it in the trailer <span>{clock(stop.at)}</span>
          </button>
        </div>
        <div className="ep-rail" role="tablist" aria-label="Stops on the line" onKeyDown={keys} style={{ '--at': active }}>
          {STOPS.map((item, index) => (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              id={`ep-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-controls="ep-stop"
              tabIndex={index === active ? 0 : -1}
              onClick={() => go(index)}
            >
              <i aria-hidden="true" />
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
