import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { DAWN, playUrl } from './eclipseData';

/** 12:05. The clock that has been stuck since the top of the page finally moves, and the ticket is the way in. */
export default function EclipseReturn({ sawIntro }) {
  const section = useRef(null);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setMoved(true);
      return undefined;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setMoved(true);
        watch.disconnect();
      },
      { threshold: 0.55 },
    );
    watch.observe(section.current);
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={section} className="ep-return" data-moved={moved} aria-labelledby="ep-return-title">
      <picture>
        <source media="(max-width: 700px)" srcSet={DAWN.phone} />
        <img className="ep-return__dawn" src={DAWN.picture} width="1600" height="900" alt="Sunrise behind a radio dish. One rail carriage rolls home through the pines." loading="lazy" decoding="async" />
      </picture>
      <div className="ep-return__copy">
        <h2 id="ep-return-title">Bring them home</h2>
        <a className="ep-ticket" href={playUrl(sawIntro)}>
          <span className="ep-ticket__fare">
            <span>Corona line, return service</span>
            <strong>
              <span className="ep-hidden">12:05</span>
              <span aria-hidden="true">
                12:0
                <i data-from="4" data-to="5" />
              </span>
            </strong>
            <span>Car 9. Conductor, Ada.</span>
          </span>
          <span className="ep-ticket__stub">
            Play now <ArrowUpRight size={22} aria-hidden="true" />
          </span>
        </a>
        <p>The conductor always expected you to make it.</p>
      </div>
    </section>
  );
}
