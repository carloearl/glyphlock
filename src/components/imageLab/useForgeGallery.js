import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createForgeGalleryStore, FORGE_GALLERY_EVENT, FORGE_STORAGE_KEY } from '@/components/imageLab/forgeStorage';

// Keep unsaved creations through route and Image Lab tab changes. The document
// owns this memory fallback; a reload still requires downloads or a recipe export.
const documentStores = new WeakMap();
function galleryForDocument(doc) {
  if (documentStores.has(doc)) return documentStores.get(doc);
  const view = doc.defaultView;
  let gallery;
  gallery = createForgeGalleryStore(() => view.localStorage, () => {
    view.dispatchEvent(new view.CustomEvent(FORGE_GALLERY_EVENT, { detail: gallery }));
  });
  documentStores.set(doc, gallery);
  return gallery;
}

export default function useForgeGallery() {
  const [store] = useState(() => typeof document === 'undefined'
    ? createForgeGalleryStore(null) : galleryForDocument(document));
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [exportError, setExportError] = useState('');
  useEffect(() => {
    store.refresh();
    const sync = event => {
      if (event.type === 'storage' && event.key !== null && event.key !== FORGE_STORAGE_KEY) return;
      if (event.type !== 'storage' && event.detail === store) return;
      store.refresh();
    };
    window.addEventListener('storage', sync);
    window.addEventListener(FORGE_GALLERY_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(FORGE_GALLERY_EVENT, sync);
    };
  }, [store]);
  const exportGallery = useCallback(() => {
    let url;
    try {
      setExportError('');
      url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `glyphlock-forge-recipes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setExportError('The recipe export could not start. Please try again or allow downloads in this browser.');
    } finally {
      if (url) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }, [store]);
  return { images: snapshot.images, addImage: store.addImage, removeImage: store.removeImage,
    clearImages: store.clearImages, warning: exportError || snapshot.warning, exportGallery };
}
