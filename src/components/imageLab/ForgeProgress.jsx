import { AlertCircle, Check, Loader2, Square } from 'lucide-react';

export default function ForgeProgress({ busy, phase, progress, onStop, stopRequested }) {
  if (!busy && !progress.total) return null;
  const endedEarly = !busy && progress.completed < progress.total;
  const interrupted = phase === 'error' || phase === 'interrupted' || endedEarly;
  const description = phase === 'uploading' ? 'Preparing your private reference…' : busy ? `Rendering image ${Math.min(progress.completed + 1, progress.total)} of ${progress.total}` : phase === 'stopped' ? 'Batch stopped' : phase === 'error' ? 'Render could not finish' : interrupted ? 'Batch interrupted' : progress.failed ? 'Batch finished with errors' : 'Batch complete';
  return <div className="forge-notice mb-5 rounded-xl p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div role="status" aria-live="polite" className="flex items-center gap-2 text-sm">{busy ? <Loader2 size={16} className="motion-safe:animate-spin" /> : interrupted || progress.failed ? <AlertCircle size={16} /> : <Check size={16} />}<span>{description} · {progress.succeeded} ready{progress.failed ? ` · ${progress.failed} failed` : ''}</span></div>{busy && <button type="button" onClick={onStop} disabled={stopRequested} className="forge-option flex items-center gap-2 px-3 py-2 text-xs"><Square size={12} />{stopRequested ? 'Stopping after this image…' : 'Stop remaining'}</button>}</div>
    <progress value={progress.completed} max={progress.total || 1} className="forge-progress mt-3 h-1.5 w-full" aria-label="Completed image requests" />
    {endedEarly && <p className="forge-muted mt-2 text-xs">{progress.total - progress.completed} image request{progress.total - progress.completed === 1 ? ' was' : 's were'} not started.</p>}
    {stopRequested && busy && <p className="forge-muted mt-2 text-xs">The active request will finish and its image will be kept.</p>}
  </div>;
}
