import { useId } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import ForgeControlSlider from '@/components/imageLab/ForgeControlSlider';

export default function ControlsPanel({ controls, setControls, disabled, hasReference }) {
  const negativeId = useId();
  const change = (key, value) => setControls(previous => ({ ...previous, [key]: value }));
  return (
    <section className="forge-card p-5 sm:p-6" aria-label="Creative settings">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><SlidersHorizontal className="forge-accent" size={19} /> Art direction</h2><span className="forge-kicker">02 / SHAPE</span></div>
      <p className="forge-muted mb-5 text-xs leading-relaxed">These choices become instructions in your prompt. The provider decides the final dimensions and detail.</p>
      <fieldset disabled={disabled} className="space-y-6">
        <div><p className="mb-3 text-sm font-medium">Framing suggestion</p><div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Framing suggestion">{['1:1', '16:9', '4:5', '3:2', '9:16'].map(ratio => <button type="button" key={ratio} aria-pressed={controls.aspectRatio === ratio} className="forge-option px-1 py-3 text-xs" onClick={() => change('aspectRatio', ratio)}>{ratio}</button>)}</div></div>
        <div><p className="mb-3 text-sm font-medium">Detail direction</p><div className="grid grid-cols-3 gap-2" role="group" aria-label="Detail direction">{[['Fast', 'Simple'], ['Standard', 'Balanced'], ['Ultra', 'Detailed']].map(([value, label]) => <button type="button" key={value} aria-pressed={controls.qualityMode === value} className="forge-option px-2 py-2 text-xs" onClick={() => change('qualityMode', value)}>{label}</button>)}</div></div>
        <ForgeControlSlider label="Creative freedom" value={controls.creativity} onChange={value => change('creativity', value)} low="Literal" high="Experimental" />
        <div><label htmlFor={negativeId} className="mb-2 block text-sm font-medium">Elements to avoid</label><textarea id={negativeId} maxLength={1000} value={controls.negativePrompt} onChange={event => change('negativePrompt', event.target.value)} placeholder="For example: text, clutter, harsh lighting…" rows={3} className="forge-input w-full resize-y p-3 text-sm" /></div>
        <details className="border-t border-border pt-4"><summary className="cursor-pointer text-sm font-medium">Fine-tune prompt direction</summary><div className="mt-5 space-y-5">
          <ForgeControlSlider label="Detail emphasis" value={controls.sharpness} onChange={value => change('sharpness', value)} low="Soft" high="Crisp" />
          <ForgeControlSlider label="Prompt adherence" value={controls.guidanceScale} min={1} max={20} step={0.5} onChange={value => change('guidanceScale', value)} low="Interpretive" high="Close to the brief" />
          <ForgeControlSlider label="Reference influence" value={controls.modelStrength} onChange={value => change('modelStrength', value)} low="Loose inspiration" high="Close resemblance" disabled={!hasReference} />
          {!hasReference && <p className="forge-muted text-xs">Add a reference image to use reference influence.</p>}
          <p className="forge-muted rounded-lg border border-border p-3 text-xs leading-relaxed">Seed and model sampling are provider-managed. Reusing a recipe creates a new interpretation; it cannot reproduce identical pixels.</p>
        </div></details>
      </fieldset>
    </section>
  );
}
