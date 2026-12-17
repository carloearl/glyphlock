import React from 'react';
import { BookOpen, Globe, Volume2 } from 'lucide-react';

const actions = [
  [Volume2, 'Preview GlyphCard voices', { panel: 'voice' }],
  [Globe, 'Web search guide', { guide: 'GlyphCard web search' }],
  [BookOpen, 'DCE guide', { guide: 'DCE walkthrough' }]
];

export default function CardLaunchers() {
  return <div className="my-4 flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Open GlyphCard">
    {actions.map(([Icon, label, detail]) => (
      <button key={label} type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cyan-300/25 bg-cyan-300/5 px-3 py-2 text-sm font-semibold text-cyan-100 transition-colors hover:bg-cyan-300/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
        onClick={() => window.dispatchEvent(new CustomEvent('glyph:open', { detail }))}>
        <Icon aria-hidden="true" size={16} />{label}
      </button>
    ))}
  </div>;
}
