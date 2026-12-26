import { CAPTURES } from './eclipseData';

/** Real frames out of the running game, kept apart from the cinematic trailer. */
export default function EclipseCaptures() {
  return (
    <section className="ep-shots" aria-labelledby="ep-shots-title">
      <div className="ep-shots__head">
        <h2 id="ep-shots-title">Captured in the game</h2>
        <p>No cinematics here. Each of these came out of the game while it was running in a browser.</p>
      </div>
      <ul className="ep-shots__wall">
        {CAPTURES.map((shot) => (
          <li key={shot.id} className={`ep-shot ep-shot--${shot.id}`}>
            <figure>
              <img src={shot.picture} width="1280" height="720" alt={shot.alt} loading="lazy" decoding="async" />
              <figcaption>
                <b>{shot.name}</b> {shot.text}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
