import { useRef, useState } from 'react';
import ForgeActionNotice from '@/components/imageLab/ForgeActionNotice';
import ForgeHeader from '@/components/imageLab/ForgeHeader';
import PromptPanel from '@/components/imageLab/PromptPanel';
import ControlsPanel from '@/components/imageLab/ControlsPanel';
import BatchPanel from '@/components/imageLab/BatchPanel';
import ReferenceUpload from '@/components/imageLab/ReferenceUpload';
import RenderPreview from '@/components/imageLab/RenderPreview';
import GalleryPanel from '@/components/imageLab/GalleryPanel';
import RenderLightbox from '@/components/imageLab/RenderLightbox';
import useForgeRender from '@/components/imageLab/useForgeRender';
import useForgeGallery from '@/components/imageLab/useForgeGallery';
import { DEFAULT_FORGE_SETTINGS, normalizeRecipe } from '@/components/imageLab/forgeGeneration';
import { copyForgePrompt, downloadForgeImage, downloadForgeRecipe, validateForgeImageUrl } from '@/components/imageLab/forgeDownloads';
import '@/components/imageLab/forge.css';

export default function ForgeWorkspace({ embedded = false }) {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('photorealistic');
  const [controls, setControls] = useState({ ...DEFAULT_FORGE_SETTINGS });
  const [batchCount, setBatchCount] = useState(1);
  const [referenceImage, setReferenceImage] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [notice, setNotice] = useState('');
  const [action, setAction] = useState(null);
  const editor = useRef(null);
  const gallery = useForgeGallery();
  const render = useForgeRender({ onResult: gallery.addImage });
  const generate = () => { setNotice(''); setAction(null); return render.generate({ prompt, style: selectedStyle, settings: controls, batchCount }, referenceImage); };
  const reuse = image => {
    if (render.busy) return;
    try {
      const recipe = normalizeRecipe({ ...image, batchCount: 1 });
      setPrompt(recipe.prompt); setSelectedStyle(recipe.style); setControls({ ...recipe.settings }); setBatchCount(1); setReferenceImage(null); setFullscreenImage(null);
      setNotice(image.hadReference ? 'Recipe loaded. Reattach the original reference before rendering to use it again.' : 'Recipe loaded. Review your direction, then choose Ignite Render.');
      editor.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
      editor.current?.querySelector('textarea')?.focus({ preventScroll: true });
    } catch (failure) { setAction({ error: true, message: failure.message }); }
  };
  const runAction = async (operation, image, message, allowOriginal = false) => {
    try { await operation(image); setAction({ message }); }
    catch (failure) {
      let url;
      if (allowOriginal) { try { url = validateForgeImageUrl(image.url); } catch { /* Do not render an unsafe fallback link. */ } }
      setAction({ error: true, message: failure.message, url });
    }
  };
  const download = image => runAction(downloadForgeImage, image, 'Image download started.', true);
  const preset = value => { if (render.busy) return; setPrompt(value.prompt); setSelectedStyle(value.style); setControls(previous => ({ ...previous, aspectRatio: value.ratio })); setNotice('Starter loaded. Make it yours before rendering.'); };
  return (
    <div className={`forge-shell mx-auto w-full max-w-[1500px] ${embedded ? 'py-2' : 'px-4 py-10 sm:px-6 lg:px-8'}`}>
      <ForgeHeader embedded={embedded} savedCount={gallery.images.length} />
      {action && !fullscreenImage && <div className="mb-5"><ForgeActionNotice action={action} onDismiss={() => setAction(null)} /></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div ref={editor} className="min-w-0 scroll-mt-24 space-y-5">
          <PromptPanel prompt={prompt} setPrompt={setPrompt} onGenerate={generate} loading={render.busy} selectedStyle={selectedStyle} setSelectedStyle={setSelectedStyle} onPreset={preset} batchCount={batchCount} notice={notice} />
          <div className="grid gap-5 sm:grid-cols-2"><BatchPanel batchCount={batchCount} setBatchCount={setBatchCount} disabled={render.busy} /><ReferenceUpload referenceImage={referenceImage} setReferenceImage={setReferenceImage} disabled={render.busy} /></div>
          <ControlsPanel controls={controls} setControls={setControls} disabled={render.busy} hasReference={Boolean(referenceImage)} />
        </div>
        <div className="min-w-0 xl:sticky xl:top-24"><RenderPreview {...render} onStop={render.stop} onDownload={download} onViewFullscreen={setFullscreenImage} onReuse={reuse} onCopy={image => runAction(copyForgePrompt, image, 'Prompt copied.')} onRecipe={image => runAction(downloadForgeRecipe, image, 'Recipe download started.')} /></div>
      </div>
      <div className="mt-8"><GalleryPanel images={gallery.images} onImageSelect={setFullscreenImage} onReuse={reuse} onDownload={download} onRemove={gallery.removeImage} onClear={gallery.clearImages} warning={gallery.warning} onExport={gallery.exportGallery} disabled={render.busy} /></div>
      {fullscreenImage && <RenderLightbox image={fullscreenImage} onClose={() => setFullscreenImage(null)} onDownload={download} onReuse={reuse} disabled={render.busy} action={action} onDismissAction={() => setAction(null)} />}
    </div>
  );
}
