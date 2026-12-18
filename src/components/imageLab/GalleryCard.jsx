import React, { useState } from 'react';
import { Download, ImageOff, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GalleryCard({ image, onImageSelect, onReuse, onDownload, onRemove, disabled }) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-background/60">
      <button type="button" className="block aspect-square w-full overflow-hidden bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" onClick={() => onImageSelect(image)} aria-label={`View ${image.prompt.slice(0, 100) || 'saved creation'}`}>
        {unavailable ? <span className="flex h-full flex-col items-center justify-center gap-2 text-sm forge-muted"><ImageOff aria-hidden="true" />Preview unavailable</span>
          : <img src={image.url} alt={image.prompt.slice(0, 180) || 'Saved creation'} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform motion-safe:hover:scale-105" onError={() => setUnavailable(true)} />}
      </button>
      <div className="space-y-3 p-3">
        <p className="line-clamp-2 min-h-10 break-words text-sm">{image.prompt || 'Untitled creation'}</p>
        <div className="flex flex-wrap justify-between gap-1 text-xs forge-muted">
          <span className="capitalize">{image.style === 'legacy' ? 'Saved image' : image.style.replaceAll('-', ' ')}</span>
          {image.timestamp && <time dateTime={image.timestamp}>{new Date(image.timestamp).toLocaleDateString()}</time>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="min-h-10 flex-1" onClick={() => onReuse(image)} disabled={disabled}><RotateCcw aria-hidden="true" />Reuse</Button>
          <Button variant="outline" size="sm" className="min-h-10 flex-1" onClick={() => onDownload(image)}><Download aria-hidden="true" />Download</Button>
          <Button variant="ghost" size="icon" className="h-10 w-10 text-destructive" onClick={() => onRemove(image.galleryKey)} disabled={disabled} aria-label="Remove this saved creation"><Trash2 aria-hidden="true" /></Button>
        </div>
      </div>
    </article>
  );
}
