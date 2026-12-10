import React, { useState } from 'react';
import GlyphBotPrimeCard from '../glyphbot-prime/GlyphBotPrimeCard';
import { PRIME_PHASES, primeBonus } from './eclipsePrime.mjs';
import { media, PLAY_URL } from './eclipseContent';


export default function EclipseCards() {
  const [phase, setPhase] = useState(0);
  const bonus = primeBonus(phase);
  const [read, setRead] = useState(false);
  const [result, setResult] = useState('');
  const compare = () => setResult(read
    ? 'Rill took a second breath on channel two. The first channel repeats the same intake of air twice, right down to a click from her loose tooth. GlyphBot opens the second channel. “About time,” she says.'
    : 'Mirror needs a reference. Read the Eclipse recorder to recover the original transmission.');
  function readCard(event) {
    const input = event.target;
    if (input.id === 'gb-m4') compare();
    if (input.name !== 'gb-phase') return;
    const next = input.id === 'gb-fin' ? 0 : Number(input.id.slice(4));
    if (Number.isInteger(next) && PRIME_PHASES[next]) setPhase(next);
  }
  return (
    <section id="eclipse-cards" className="gg-wrap gg-evidence" aria-labelledby="evidence-title">
      <header className="gg-heading"><p className="gg-label">Frostline relay / recovered evidence</p><h2 id="evidence-title">GlyphBot Prime and the Eclipse recorder</h2><p>At Frostline, two calls arrive in Ione’s voice. The Eclipse card holds the train’s last recording. GlyphBot Prime can compare it with the rescue band.</p></header>
      <div className="gg-evidence-pair">
        <article><img className="gg-recorder-art" src={media('brake-recorder.webp')} width="260" height="390" loading="lazy" alt="Copper recording ribbon threaded through the blackened brake recorder." />
          <div><span className="gg-label">Project Eclipse</span><h3>The brake recorder</h3><p>Tovan found it bolted under the ninth carriage. The rails went quiet at 12:04. The tape ran eight seconds longer.</p><button type="button" className="gg-ghost" onClick={() => { setRead(true); setResult('The copper ribbon catches. “Hold the brake,” Rill says, with a tiny click before the last word. Mirror now has the original.'); }}>Read the recorder</button></div></article>
        <article><div className="gg-prime-art" onChange={readCard}><GlyphBotPrimeCard scale={8} /></div>
          <div><span className="gg-label">GlyphLock</span><h3>GlyphBot Prime · Singularity</h3><p>Flip the core for its original lore. Ascend through thirteen phases, from Void to Omega. In the game, visit Meridian Deck’s Forge and spend parts to install each phase for your pilot.</p><p>Mirror can put the instant a sound was recorded next to the instant someone claims to be speaking. A perfect match would give the impostor away.</p><button type="button" className="gg-ghost" onClick={compare}>Compare broadcasts</button> <a className="gg-ghost" href={PLAY_URL.replace('station=party', 'station=prime')}>Open my card in the Forge</a></div></article>
      </div>
      <aside className="gg-carriage-log" aria-live="polite"><h3>Carriage log · {PRIME_PHASES[phase][0]}</h3><p>{PRIME_PHASES[phase][1]}</p><small>Installed pilot bonus · +{bonus.attack} attack · +{bonus.hp} health</small></aside>
      <p className="gg-evidence-result" role="status" aria-live="polite">{result || 'Relay standing by.'}</p>
    </section>
  );
}
