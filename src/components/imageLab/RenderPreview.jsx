import { Aperture, Image as ImageIcon } from 'lucide-react';
import ForgeProgress from '@/components/imageLab/ForgeProgress';
import ForgeRenderCard from '@/components/imageLab/ForgeRenderCard';

export default function RenderPreview({ images, busy, phase, progress, failures, error, onStop, stopRequested, onDownload, onViewFullscreen, onReuse, onCopy, onRecipe }) {
  return <section className="forge-card p-5 sm:p-6" aria-label="Render output">
    <div className="mb-5 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Aperture className="forge-accent" size={20} /> Render canvas</h2><span className="forge-kicker">03 / CREATE</span></div>
    <ForgeProgress busy={busy} phase={phase} progress={progress} onStop={onStop} stopRequested={stopRequested} />
    {error && <p role="alert" className="forge-error mb-4 rounded-lg p-4 text-sm">{error}</p>}
    {failures.length > 0 && <div className="forge-error mb-4 rounded-lg p-4 text-sm" role="status"><p className="font-medium">{failures.length} request{failures.length === 1 ? '' : 's'} did not finish successfully.</p><ul className="mt-2 space-y-1">{failures.map(failure => <li key={failure.index}>Image {failure.index}: {failure.message}</li>)}</ul><p className="mt-2 text-xs">Completed images are kept. Review your settings before starting another render.</p></div>}
    {images.length ? <div className={`grid gap-4 ${images.length > 1 ? 'sm:grid-cols-2' : ''}`}>{images.map((image, index) => <ForgeRenderCard key={image.id} image={image} index={index} onDownload={onDownload} onView={onViewFullscreen} onReuse={onReuse} onCopy={onCopy} onRecipe={onRecipe} disabled={busy} />)}</div> : <div className="forge-canvas flex min-h-[330px] flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center"><div className="forge-orb mb-7 flex h-20 w-20 items-center justify-center rounded-2xl"><ImageIcon size={34} strokeWidth={1.2} /></div><h3 className="text-lg font-medium">{busy ? 'Your first image is on its way' : 'Every creation starts with an idea'}</h3><p className="forge-muted mt-3 max-w-sm text-sm leading-relaxed">{busy ? 'Results appear here as each image finishes. You can stop the remaining queue at any time.' : 'Choose a starter, describe your scene, or add a reference. Your finished images will appear here.'}</p></div>}
  </section>;
}
