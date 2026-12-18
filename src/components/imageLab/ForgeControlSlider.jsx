import { useId } from 'react';

export default function ForgeControlSlider({ label, value, onChange, min = 0, max = 100, step = 1, low, high, disabled }) {
  const id = useId();
  return <div className="space-y-2">
    <label htmlFor={id} className="flex justify-between gap-2 text-sm"><span>{label}</span><span className="forge-accent font-mono text-xs">{value}</span></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={event => onChange(Number(event.target.value))} className="forge-slider w-full" />
    <div className="forge-muted flex justify-between gap-3 text-[11px]"><span>{low}</span><span>{high}</span></div>
  </div>;
}
