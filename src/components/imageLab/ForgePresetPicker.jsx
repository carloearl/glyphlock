import { Disc3, Package, Megaphone, Smartphone } from 'lucide-react';

const PRESETS = [
  { title: 'Cover art', icon: Disc3, style: 'cyberpunk', ratio: '1:1', prompt: 'An original album cover: a solitary figure beneath a monumental violet eclipse, wet asphalt reflecting cyan light, cinematic depth, bold silhouette, generous negative space for a title. No text or logos.' },
  { title: 'Venue campaign', icon: Megaphone, style: 'photorealistic', ratio: '4:5', prompt: 'A premium nightlife campaign background: a modern lounge with deep violet velvet, sculptural lighting and soft cyan highlights, elegant atmosphere, a clean central area for event information. No people, text or logos.' },
  { title: 'Product visual', icon: Package, style: '3d', ratio: '1:1', prompt: 'A premium product photograph of a brushed titanium membership card on a dark sculpted pedestal, subtle violet edge light, crisp materials, editorial studio lighting, uncluttered composition. No text or logos.' },
  { title: 'Social story', icon: Smartphone, style: 'cosmic', ratio: '9:16', prompt: 'A vertical cinematic scene of an iridescent glass monolith suspended above a calm dark ocean at twilight, violet and electric blue reflections, spacious framing with room for a headline. No text or logos.' },
];

export default function ForgePresetPicker({ onSelect, disabled }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Prompt starters">
    {PRESETS.map(({ title, icon: Icon, ...preset }) => <button key={title} type="button" disabled={disabled} className="forge-option flex min-h-[72px] flex-col items-start justify-center gap-2 px-3 py-3 text-xs" onClick={() => onSelect(preset)}><Icon className="forge-accent" size={17} /><span>{title}</span></button>)}
  </div>;
}
