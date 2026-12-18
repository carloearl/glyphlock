import React, { useId, useMemo, useState } from 'react';
import { Archive, FileDown, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GalleryCard from '@/components/imageLab/GalleryCard';
import { filterForgeImages } from '@/components/imageLab/forgeStorage';

export default function GalleryPanel({ images = [], onImageSelect, onReuse, onDownload, onRemove, onClear, warning, onExport, disabled }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [style, setStyle] = useState('all');
  const [period, setPeriod] = useState('all');
  const filtered = useMemo(() => filterForgeImages(images, { query, style, period }), [images, query, style, period]);
  const styles = [...new Set([...images.map(image => image.style), ...(style === 'all' ? [] : [style])])].sort();
  const clearAll = () => {
    if (window.confirm('Remove all saved creations from this browser? Export recipes or download any images you want to keep first.')) onClear();
  };
  return (
    <section className="forge-card space-y-5 p-4 sm:p-6" aria-labelledby={`${id}-heading`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 id={`${id}-heading`} className="flex items-center gap-2 text-xl font-semibold"><Archive className="h-5 w-5 text-primary" aria-hidden="true" />Saved creations</h2><p className="mt-1 text-sm forge-muted">{images.length} image{images.length === 1 ? '' : 's'} · Stored in this browser</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-10" onClick={onExport} disabled={!images.length && !warning}><FileDown aria-hidden="true" />Export recipes</Button>
          {!!images.length && <Button variant="ghost" className="min-h-10 text-destructive" onClick={clearAll} disabled={disabled}><Trash2 aria-hidden="true" />Clear library</Button>}
        </div>
      </div>
      <p className="text-xs forge-muted">Recipes include prompts, settings and image links. Download images separately to keep their original files.</p>
      {warning && <p role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm">{warning}</p>}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,auto)_minmax(8rem,auto)]">
        <div className="relative"><label className="sr-only" htmlFor={`${id}-search`}>Search saved creations</label><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 forge-muted" aria-hidden="true" /><input id={`${id}-search`} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search prompts or styles" className="forge-input min-h-10 w-full pl-10 pr-3" type="search" /></div>
        <div><label className="sr-only" htmlFor={`${id}-style`}>Filter by style</label><select id={`${id}-style`} className="forge-input min-h-10 w-full px-3" value={style} onChange={event => setStyle(event.target.value)}><option value="all">All styles</option>{styles.map(value => <option key={value} value={value}>{value === 'legacy' ? 'Saved images' : value.replaceAll('-', ' ')}</option>)}</select></div>
        <div><label className="sr-only" htmlFor={`${id}-period`}>Filter by date</label><select id={`${id}-period`} className="forge-input min-h-10 w-full px-3" value={period} onChange={event => setPeriod(event.target.value)}><option value="all">Any date</option><option value="today">Today</option><option value="recent">Last 7 days</option></select></div>
      </div>
      {filtered.length ? <div className="grid max-h-[48rem] grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(image => <GalleryCard key={image.galleryKey} image={image} onImageSelect={onImageSelect} onReuse={onReuse} onDownload={onDownload} onRemove={onRemove} disabled={disabled} />)}</div>
        : <div className="rounded-xl border border-dashed border-border py-10 text-center"><p className="forge-muted">{images.length ? 'No creations match these filters.' : 'Your next idea starts the collection.'}</p>{images.length ? <Button variant="ghost" className="mt-2" onClick={() => { setQuery(''); setStyle('all'); setPeriod('all'); }}>Reset filters</Button> : <p className="mt-2 text-xs forge-muted">Completed renders appear here automatically.</p>}</div>}
    </section>
  );
}
