import { useState } from 'react';
import GlyphBotPrimeCard from '../glyphbot-prime/GlyphBotPrimeCard';
import { loadProgress, saveProgress } from '@/game/progression';
import { PRIME_PHASES, primeBonus, primeCost, primeRank, upgradePrime } from '@/game/eclipsePrime.mjs';

export default function PrimeForge({ progress, onChange }) {
  const rank = primeRank(progress);
  const cost = primeCost(rank);
  const bonus = primeBonus(rank);
  const [entry, setEntry] = useState(null);
  const [notice, setNotice] = useState('');
  const selected = entry === null ? rank : Math.min(rank, entry);
  function upgrade() {
    const current = loadProgress();
    const next = upgradePrime(current, rank);
    if (!next) {
      onChange(current);
      setNotice('Forge balance refreshed. Check the current phase and parts.');
      return;
    }
    onChange(saveProgress(next));
    setEntry(null);
    setNotice(PRIME_PHASES[rank + 1][0] + ' installed.');
  }
  return (
    <section className="prime-forge" aria-label="GlyphBot Prime card">
      <h3>GlyphBot Prime · Singularity</h3>
      <p>GlyphLock built the tether. The missing carriage left its half inside the brake recorder.</p>
      <div className="prime-forge-art"><GlyphBotPrimeCard key={rank} phase={rank} scale={9} /></div>
      <p>Tap the core for the original lore. Ascend on the card previews its phases.</p>
      <h4>Installed · {PRIME_PHASES[rank][0]}</h4>
      <p>Your pilot starts tactical fights with +{bonus.attack} attack and +{bonus.hp} health from this card.</p>
      {cost !== null ? <>
        <button type="button" disabled={(progress.parts || 0) < cost} onClick={upgrade}>Install {PRIME_PHASES[rank + 1][0]} · {cost} parts</button>
        <p>{(rank + 1) % 2 ? '+1 pilot attack' : '+3 pilot health'} · {progress.parts || 0} parts available. Earn parts in story fights or break down gear at the Forge.</p>
      </> : <p>All twelve upgrades installed.</p>}
      <div role="status">{notice}</div>
      <label>Carriage log <select aria-label="Carriage log" value={selected} onChange={event => setEntry(Number(event.target.value))}>
        {PRIME_PHASES.slice(0, rank + 1).map(([name], i) => <option key={name} value={i}>{name}</option>)}
      </select></label>
      <p>{PRIME_PHASES[selected][1]}</p>
    </section>
  );
}
