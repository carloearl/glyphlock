import './opening.css';

export default function OpeningCredits() {
  return (
    <section className="ecl-credits" aria-label="Project Eclipse production credits">
      <div className="ecl-studio">
        <img src="/brand/glyphlock.png" width="256" height="256" alt="" />
        <div><h1>GLYPHLOCK</h1><p>Project Eclipse</p></div>
      </div>
      <div className="ecl-production">
        <div><span>Platform</span><img className="ecl-base44" src="/brand/base44.svg" alt="Base44" /></div>
        <div><span>3D engine</span><div className="ecl-engine"><img src="/brand/three.svg" alt="" />three.js</div></div>
        <div><span>Development tools</span><div className="ecl-dev"><img src="/brand/openai.svg" alt="OpenAI" /><b>Claude Duet</b></div></div>
      </div>
      <p className="ecl-film-credit">Cinematics by GlyphLock <i>·</i> Picture with Runway <i>·</i> Audio with Suno</p>
    </section>
  );
}
