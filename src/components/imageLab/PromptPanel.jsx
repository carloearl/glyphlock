import { useId } from 'react';
import { ArrowUpRight, Loader2, WandSparkles } from 'lucide-react';
import ForgePresetPicker from '@/components/imageLab/ForgePresetPicker';
import ForgeStylePicker from '@/components/imageLab/ForgeStylePicker';

export default function PromptPanel({ prompt, setPrompt, onGenerate, loading, selectedStyle, setSelectedStyle, onPreset, batchCount, notice }) {
  const inputId = useId();
  return (
    <section className="forge-card p-5 sm:p-6" aria-label="Create an image">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><WandSparkles className="forge-accent" size={20} /> Your creative direction</h2><span className="forge-kicker">01 / PROMPT</span></div>
      <ForgePresetPicker onSelect={onPreset} disabled={loading} />
      <div className="my-5">
        <div className="mb-2 flex items-center justify-between gap-3"><label htmlFor={inputId} className="text-sm font-medium">Describe your image</label><span className="forge-muted text-xs">{prompt.length.toLocaleString()} / 4,000</span></div>
        <textarea id={inputId} value={prompt} disabled={loading} maxLength={4000} onChange={event => setPrompt(event.target.value)} onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); if (!loading && prompt.trim()) onGenerate(); } }} placeholder="A subject, a place, a mood. Add lighting, materials, and the details that make it yours…" rows={6} className="forge-input w-full resize-y p-4 text-sm leading-relaxed" aria-describedby={`${inputId}-help`} />
        <p id={`${inputId}-help`} className="forge-muted mt-2 text-xs">Start with a preset or write your own. Ctrl / ⌘ + Enter to render.</p>
      </div>
      <ForgeStylePicker selectedStyle={selectedStyle} setSelectedStyle={setSelectedStyle} disabled={loading} />
      {notice && <p role="status" className="forge-notice mt-4 rounded-lg p-3 text-sm">{notice}</p>}
      <button type="button" onClick={onGenerate} disabled={loading || !prompt.trim()} className="forge-primary mt-6 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl px-4 py-4 text-base font-semibold">
        {loading ? <Loader2 size={19} className="motion-safe:animate-spin" /> : <WandSparkles size={19} />}{loading ? 'Forging your images…' : `Ignite Render${batchCount > 1 ? ` · ${batchCount} images` : ''}`}<ArrowUpRight size={18} />
      </button>
      <p className="forge-muted mt-3 text-center text-xs">One generation request per image. Uses your existing integration credits.</p>
    </section>
  );
}
