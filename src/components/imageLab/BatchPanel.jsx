import { Grid2X2 } from 'lucide-react';

export default function BatchPanel({ batchCount, setBatchCount, disabled }) {
  return <section className="forge-card p-5" aria-label="Batch size">
    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Grid2X2 className="forge-accent" size={17} /> Variations</h3>
    <div className="grid grid-cols-4 gap-2">{[1, 2, 4, 8].map(count => <button type="button" key={count} disabled={disabled} aria-label={`${count} image${count === 1 ? '' : 's'}`} aria-pressed={batchCount === count} onClick={() => setBatchCount(count)} className="forge-option py-3 font-mono text-base">{count}</button>)}</div>
    <p className="forge-muted mt-3 text-xs leading-relaxed">Rendered one at a time. Keep every success and stop the remaining queue whenever you need.</p>
  </section>;
}
