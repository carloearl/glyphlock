import { useEffect, useId, useRef, useState } from 'react';
import { ImagePlus, Upload, X } from 'lucide-react';
import { validateReferenceFile } from '@/components/imageLab/forgeGeneration';

export default function ReferenceUpload({ referenceImage, setReferenceImage, disabled }) {
  const inputId = useId();
  const input = useRef(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  useEffect(() => () => { if (referenceImage?.previewUrl) URL.revokeObjectURL(referenceImage.previewUrl); }, [referenceImage?.previewUrl]);
  const choose = file => {
    if (!file || disabled) return;
    try { validateReferenceFile(file); setReferenceImage({ file, previewUrl: URL.createObjectURL(file), mode: referenceImage?.mode || 'inspiration' }); setError(''); }
    catch (failure) { setError(failure.message); }
    if (input.current) input.current.value = '';
  };
  return <section className="forge-card p-5" aria-label="Reference image" onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files?.[0]); }}>
    <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-semibold"><ImagePlus className="forge-accent" size={17} /> Reference image</h3><span className="forge-muted text-xs">Optional</span></div>
    <input id={inputId} ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} disabled={disabled} onChange={event => choose(event.target.files?.[0])} aria-label="Upload reference image" />
    {referenceImage ? <div className="space-y-3"><div className="flex items-center gap-3"><img src={referenceImage.previewUrl} alt="Selected reference" className="h-16 w-16 rounded-lg border border-border object-cover" /><p className="min-w-0 flex-1 truncate text-xs">{referenceImage.file.name}</p><button type="button" disabled={disabled} aria-label="Remove reference image" className="forge-option p-2" onClick={() => setReferenceImage(null)}><X size={16} /></button></div><div className="grid grid-cols-2 gap-2">{[['inspiration', 'Inspiration'], ['edit', 'Edit this image']].map(([mode, label]) => <button type="button" key={mode} disabled={disabled} aria-pressed={referenceImage.mode === mode} className="forge-option px-2 py-2 text-xs" onClick={() => setReferenceImage(previous => ({ ...previous, mode }))}>{label}</button>)}</div></div> : <button type="button" disabled={disabled} onClick={() => input.current?.click()} className={`forge-dropzone flex min-h-[100px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm ${dragging ? 'forge-dropzone-active' : ''}`}><Upload className="forge-accent" size={21} /><span>Drop an image or browse</span><span className="forge-muted text-[11px]">PNG, JPG or WebP · up to 10 MB</span></button>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <p className="forge-muted mt-3 text-xs leading-relaxed">Uploaded privately when you render. A temporary link lets the image provider use it.</p>
  </section>;
}
