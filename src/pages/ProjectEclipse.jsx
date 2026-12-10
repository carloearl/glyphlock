import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, Play, X } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import { captures, media, PLAY_URL, worlds } from '@/components/games/eclipseContent';
import EclipseCards from '@/components/games/EclipseCards';
import '@/styles/glyphlock-games.css';

function Viewer({ selection, close }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    const previous = document.activeElement;
    el.showModal();
    return () => { el.close(); previous?.focus?.(); };
  }, []);
  const cinematic = selection === 'intro';
  const film = cinematic || selection === 'film';
  const capture = film ? null : captures[selection];
  return (
    <dialog className="gg-dialog gl-games" ref={dialog} aria-labelledby="gg-view-title"
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="gg-view-inner">
        <header><h2 id="gg-view-title">{cinematic ? 'Noon, Forever' : film ? 'Campaign field test' : capture.title}</h2><button type="button" aria-label="Close viewer" onClick={close}><X /></button></header>
        {film ? <video controls autoPlay playsInline preload="metadata" poster={media(cinematic ? 'intro-poster.webp' : 'rail-capture.webp')} src={media(cinematic ? 'intro.mp4' : 'field-test.mp4')} aria-label={cinematic ? 'Corona Watch intro cinematic with Ione Rill on the radio' : 'Silent campaign gameplay capture'} />
          : <img src={media(capture.image + '.webp')} alt={capture.description} />}
        <p>{cinematic ? 'Corona Watch, 12:04. Ione Rill calls the operator as the gate lamp goes dark. Original score, radio voice and location effects.' : film ? '22 seconds of captured gameplay. The recording has no audio.' : capture.description}</p>
      </div>
    </dialog>
  );
}

export default function ProjectEclipse() {
  const [worldIndex, setWorldIndex] = useState(0);
  const [selection, setSelection] = useState(null);
  const world = worlds[worldIndex];
  return (
    <article className="gl-games gg-eclipse">
      <SEOHead ogImage="https://glyphlock.io/games/eclipse/key-art.webp" />
      <header className="gg-hero">
        <picture><source media="(max-width: 600px)" srcSet={media('key-art-mobile.webp')} /><img className="gg-keyart" src={media('key-art.webp')} alt="Original campaign artwork of the Corona Watch railway beneath the Umbra." fetchPriority="high" /></picture>
        <div className="gg-wrap gg-hero-copy">
          <Link to="/games" className="gg-back"><ArrowLeft size={15} aria-hidden="true" /> GlyphLock Games</Link>
          <h1><span>Project</span> Eclipse</h1>
          <p>At 12:04, the sun stopped.<br />The trains didn’t.</p>
          <div className="gg-actions"><a className="gg-cta" href={PLAY_URL}>Play the campaign <ArrowUpRight size={18} aria-hidden="true" /></a><button type="button" className="gg-ghost" onClick={() => setSelection('film')}><Play size={15} aria-hidden="true" /> Watch gameplay</button><button type="button" className="gg-ghost" onClick={() => setSelection('intro')}>Opening cinematic</button></div>
        </div>
      </header>
      <nav className="gg-section-nav" aria-label="Explore Project Eclipse"><div className="gg-wrap"><a href="#eclipse-story">The story</a><a href="#eclipse-worlds">World atlas</a><a href="#eclipse-cards">GlyphBot Prime card</a><a href="#eclipse-gameplay">Gameplay</a></div></nav>
      <section id="eclipse-story" className="gg-wrap gg-story">
        <div><p className="gg-label">Corona Watch / Day zero</p><h2>The minute<br />the sun stopped.</h2></div>
        <div className="gg-prose"><p>The station clock reads 12:04. In the valley below, an orange service car is rolling toward the grade. Ione Rill calls from the infirmary. The nursery lift is running backwards. Tovan Reed calls from the tracks. He’s got a hand brake. You’ve got power for one of them.</p><p>The black disc overhead is the Umbra. Each Warden holds it in place over another world. Follow the missing ninth carriage with Rill and Tovan, break the anchors, and find out who is reading your names on the rescue band.</p></div>
      </section>
      <section id="eclipse-worlds" className="gg-atlas"><div className="gg-wrap">
        <div className="gg-heading"><p className="gg-label">Campaign lore</p><h2>World atlas</h2></div>
        <div className="gg-world-buttons" role="group" aria-label="Select a campaign world">{worlds.map((w, i) => <button key={w.image} type="button" aria-pressed={worldIndex === i} aria-controls="gg-world-detail" onClick={() => setWorldIndex(i)}>{w.name}</button>)}</div>
        <div id="gg-world-detail" className="gg-world-detail" aria-live="polite"><img src={media(world.image + '.webp')} alt={world.name + ' environment artwork'} loading="lazy" width="888" height="444" /><div><span className="gg-label">{world.day} / {world.name}</span><h3>{world.title}</h3><p>{world.detail}</p><p className="gg-objective"><strong>Field assignment</strong> {world.objective}</p></div></div>
      </div></section>
      <EclipseCards />
      <section id="eclipse-gameplay" className="gg-wrap gg-gameplay"><div className="gg-heading"><p className="gg-label">Captured in the campaign build</p><h2>Gameplay</h2></div>
        <div className="gg-gallery">{captures.map((capture,i) => <figure key={capture.image}><button onClick={() => setSelection(i)} aria-label={'Enlarge ' + capture.title}><img src={media(capture.image + '.webp')} alt={capture.description} loading="lazy" width="760" height="352" /><Maximize2 size={17} aria-hidden="true" /></button><figcaption>{capture.title}</figcaption></figure>)}</div>
        <div className="gg-features"><div><h3>Fight on foot</h3><p>Work through six waves, board a Titan for the Warden fight, and take the route to the next world.</p></div><div><h3>Command three seats</h3><p>Read the enemy’s intended move. Set up a mark for Tovan, or save Ione’s turn for a wounded crewmate.</p></div><div><h3>Fit your Titan</h3><p>Choose Cairn, Siltwing, Vesper Coil, or Kilnback. Fit a weapon and a module before you climb into the cockpit.</p></div></div>
        <div className="gg-end"><span>Project Eclipse</span><a href={PLAY_URL}>Play in your browser <ArrowRight size={18} aria-hidden="true" /></a></div>
      </section>
      {selection !== null && <Viewer selection={selection} close={() => setSelection(null)} />}
    </article>
  );
}
