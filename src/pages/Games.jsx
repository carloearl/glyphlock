import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import { ECLIPSE_PAGE, media } from '@/components/games/eclipseContent';
import '@/styles/glyphlock-games.css';

export default function Games() {
  return (
    <div className="gl-games gl-games-index">
      <SEOHead ogImage="https://glyphlock.io/games/eclipse/key-art.webp" />
      <header className="gg-wrap gg-studio"><p className="gg-label">GlyphLock</p><h1>Games</h1><p>Original games from GlyphLock. Our first campaign begins on a mountain railway at the minute the sun stops.</p></header>
      <section className="gg-wrap gg-feature" aria-labelledby="gg-feature-title">
        <Link to={ECLIPSE_PAGE} className="gg-feature-card">
          <picture><source media="(max-width: 600px)" srcSet={media('key-art-mobile.webp')} /><img src={media('key-art.webp')} alt="A Warden towers over an orange service car beneath the eclipse." /></picture>
          <div className="gg-feature-copy"><span className="gg-label">First-person shooter · Tactical RPG</span><h2 id="gg-feature-title">Project Eclipse</h2><p>One operator. Two voices on the radio. A missing train.</p><span className="gg-cta">Explore the game <ArrowUpRight size={18} aria-hidden="true" /></span></div>
        </Link>
      </section>
    </div>
  );
}
