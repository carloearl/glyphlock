import { ArrowUpRight, Diamond, Images, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ForgeHeader({ embedded, savedCount }) {
  const Heading = embedded ? 'h2' : 'h1';
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
      <div className="max-w-2xl">
        <div className="forge-kicker mb-4 flex items-center gap-2"><Diamond size={15} /> GLYPHLOCK / CREATIVE STUDIO</div>
        <Heading className="forge-title text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Quantum <span className="forge-gradient-text">Image Forge</span></Heading>
        <p className="forge-muted mt-4 max-w-xl text-base leading-relaxed">Build the visual in your head. Shape a prompt, bring a reference, and forge something worth keeping.</p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs">
          <span className="forge-chip"><Sparkles size={13} /> Prompt to image</span>
          <span className="forge-chip"><Images size={13} /> {savedCount} saved on this browser</span>
        </div>
      </div>
      {!embedded && <Link to="/imagelab" className="forge-option inline-flex items-center gap-2 px-4 py-3 text-sm">Open Image Lab <ArrowUpRight size={16} /></Link>}
    </header>
  );
}
