import { TITANS } from './eclipseData';

const METERS = [1, 2, 3, 4];

/** Four Titans on one floor line, drawn to the game's own heights against a meter scale. */
export default function EclipseTitans() {
  return (
    <section className="ep-titans" aria-labelledby="ep-titans-title">
      <div className="ep-titans__head">
        <h2 id="ep-titans-title">Four Titans in the depot</h2>
        <p>Pick a frame, its gun and its finish in the hangar. When it drops into the fight, climb in.</p>
      </div>
      <div className="ep-bay">
        <ol className="ep-bay__scale" aria-hidden="true">
          {METERS.map((meter) => (
            <li key={meter} style={{ '--m': meter }}>
              {meter} m
            </li>
          ))}
        </ol>
        <ul className="ep-bay__row" tabIndex={0} aria-label="Titans, shortest to tallest">
          {TITANS.map((titan) => (
            <li key={titan.id} style={{ '--h': titan.height, '--shape': titan.width / titan.tall, '--glow': titan.color }}>
              <div className="ep-bay__stand">
                <img src={titan.picture} width={titan.width} height={titan.tall} alt={`${titan.name}, a ${titan.height.toFixed(2).replace(/0$/, '')} meter walking machine`} loading="lazy" decoding="async" />
              </div>
              <h3>{titan.name}</h3>
              <dl>
                <div>
                  <dt>Role</dt>
                  <dd>{titan.role}</dd>
                </div>
                <div>
                  <dt>System</dt>
                  <dd>{titan.system}</dd>
                </div>
                <div>
                  <dt>Hull</dt>
                  <dd>{titan.hull}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
