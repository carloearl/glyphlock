import { useState } from 'react';
import { Copy, Download, FileJson, Maximize2, RotateCcw } from 'lucide-react';

export default function ForgeRenderCard({ image, index, onDownload, onView, onReuse, onCopy, onRecipe, disabled }) {
  const [broken, setBroken] = useState(false);
  return <article className="overflow-hidden rounded-xl border border-border bg-background">
    <button type="button" onClick={() => onView(image)} className="forge-canvas relative flex aspect-square w-full items-center justify-center overflow-hidden" aria-label={`View generated image ${index + 1} full screen`}>
      {broken ? <span className="forge-muted p-6 text-center text-sm">The image preview is unavailable. Use Download or open the full view.</span> : <img src={image.url} alt={image.prompt || `Generated image ${index + 1}`} decoding="async" onError={() => setBroken(true)} className="h-full w-full object-contain" />}
      <span className="forge-chip absolute right-3 top-3"><Maximize2 size={14} /></span>
    </button>
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]"><span className="forge-accent font-mono uppercase">{image.style}</span><span className="forge-muted">{image.hadReference ? 'Reference used' : 'Prompt generated'}</span></div>
      <p className="line-clamp-2 text-sm leading-relaxed">{image.prompt}</p>
      <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => onDownload(image)} className="forge-primary flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs"><Download size={14} /> Download</button><button type="button" disabled={disabled} onClick={() => onReuse(image)} className="forge-option flex items-center justify-center gap-2 px-3 py-2.5 text-xs"><RotateCcw size={14} /> Reuse recipe</button></div>
      <div className="flex flex-wrap gap-3"><button type="button" onClick={() => onCopy(image)} className="forge-muted flex items-center gap-1.5 py-1 text-xs hover:text-foreground"><Copy size={12} /> Copy prompt</button><button type="button" onClick={() => onRecipe(image)} className="forge-muted flex items-center gap-1.5 py-1 text-xs hover:text-foreground"><FileJson size={13} /> Save recipe</button></div>
      <p className="forge-muted border-t border-border pt-3 text-[11px]">{image.provider || 'Provider not recorded'} · {image.settings?.aspectRatio || 'Unspecified'} framing requested</p>
    </div>
  </article>;
}
