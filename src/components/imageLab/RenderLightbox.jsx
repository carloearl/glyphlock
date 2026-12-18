import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ForgeActionNotice from '@/components/imageLab/ForgeActionNotice';
import { isSafeImageUrl } from '@/components/imageLab/forgeStorage';

export default function RenderLightbox({ image, onClose, onDownload, onReuse, disabled, action, onDismissAction }) {
  const [zoom, setZoom] = useState(1);
  const returnFocus = useRef(typeof document === 'undefined' ? null : document.activeElement);
  const reuseRequested = useRef(false);
  useEffect(() => { setZoom(1); }, [image?.url]);
  if (!image || !isSafeImageUrl(image.url)) return null;
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="forge-shell max-h-[94dvh] w-[calc(100vw-1rem)] max-w-6xl overflow-y-auto rounded-2xl border-border p-4 text-foreground sm:p-6" onCloseAutoFocus={event => { event.preventDefault(); if (reuseRequested.current) onReuse(image); else if (returnFocus.current?.isConnected) returnFocus.current.focus(); }}>
        <DialogHeader className="pr-8"><DialogTitle>Creation preview</DialogTitle><DialogDescription>{image.provider || 'Provider not recorded'} · Original image</DialogDescription></DialogHeader>
        <ForgeActionNotice action={action} onDismiss={onDismissAction} />
        <div className="h-[52vh] min-h-[180px] overflow-auto rounded-xl border border-border bg-muted/30">
          <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}><img src={image.url} alt={image.prompt || 'Generated creation'} className="h-full w-full object-contain" /></div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Button variant="outline" size="icon" className="h-10 w-10" onClick={() => setZoom(value => Math.max(1, value - 0.25))} disabled={zoom <= 1} aria-label="Zoom out"><ZoomOut aria-hidden="true" /></Button><span className="min-w-12 text-center text-sm tabular-nums" aria-live="polite">{Math.round(zoom * 100)}%</span><Button variant="outline" size="icon" className="h-10 w-10" onClick={() => setZoom(value => Math.min(3, value + 0.25))} disabled={zoom >= 3} aria-label="Zoom in"><ZoomIn aria-hidden="true" /></Button></div>
          <div className="flex flex-wrap gap-2"><Button variant="outline" className="min-h-10" onClick={() => { reuseRequested.current = true; onClose(); }} disabled={disabled}><RotateCcw aria-hidden="true" />Reuse recipe</Button><Button className="forge-primary min-h-10" onClick={() => onDownload(image)}><Download aria-hidden="true" />Download image</Button></div>
        </div>
        <div className="space-y-2 rounded-lg border border-border p-3 text-sm"><p className="whitespace-pre-wrap break-words">{image.prompt || 'No prompt was saved with this image.'}</p>{image.hadReference && <p className="forge-muted">A reference image was used. Reattach it when reusing this recipe.</p>}{image.requestPrompt && <details><summary className="cursor-pointer py-2 forge-muted">Prompt sent to generation</summary><p className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs forge-muted">{image.requestPrompt}</p></details>}</div>
      </DialogContent>
    </Dialog>
  );
}
