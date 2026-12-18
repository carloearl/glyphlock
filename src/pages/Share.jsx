import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { Loader2, ExternalLink, Sparkles, MousePointer, Volume2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SEOHead from '@/components/SEOHead';
import { loadOwnedSharePreview, projectSharedImage, validateShareTokenInput } from '@/lib/glyphlock/sharedImage';

function HotspotContent({ hotspot }) {
  const Icon = hotspot.actionType === 'playAudio' ? Volume2 : hotspot.actionType === 'showModal' ? MessageSquare : ExternalLink;
  return (
    <>
      <span aria-hidden="true" className="absolute inset-0 rounded-[inherit] border-2 border-transparent transition-all duration-200 group-hover:border-cyan-400/70 group-hover:bg-cyan-400/10 group-focus-visible:border-cyan-300 group-focus-visible:bg-cyan-400/15" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className="rounded-full bg-cyan-600 p-2 shadow-[0_0_20px_rgba(6,182,212,0.8)]"><Icon className="h-4 w-4 text-white" /></span>
      </span>
      <span className="sr-only">{hotspot.label}</span>
    </>
  );
}

export default function Share() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [imageData, setImageData] = useState(null);
  const [error, setError] = useState(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [ownerPreview, setOwnerPreview] = useState(false);
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [audioError, setAudioError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setImageData(null);
    setError(null);
    setNeedsSignIn(false);
    setOwnerPreview(false);
    setSelectedHotspot(null);

    async function loadShare() {
      try {
        const params = new URLSearchParams(location.search);
        const imageId = params.get('id');
        const token = params.get('token');
        if (params.getAll('id').length > 1 || params.getAll('token').length > 1 || (imageId && token)) {
          throw new Error('Invalid share link.');
        }
        if (!imageId && !token) throw new Error('No share link provided.');

        let display;
        if (token) {
          validateShareTokenInput({ token });
          const response = await base44.functions.invoke('resolveInteractiveImageShare', { token });
          if (!response?.data?.ok || !response.data.image) throw new Error('Share unavailable.');
          display = projectSharedImage(response.data.image, appParams.appId);
        } else {
          // Direct IDs are private owner previews. Authenticate before any
          // entity lookup, then independently enforce creator ownership even
          // when the user's role allows broader entity reads.
          const user = await base44.auth.me().catch(() => null);
          if (!user?.id || !user?.email) {
            if (!cancelled) {
              setNeedsSignIn(true);
              setError('Sign in to preview your own image. Public visitors need its token-based share link.');
            }
            return;
          }
          display = await loadOwnedSharePreview({ base44, user, appId: appParams.appId }, imageId);
          if (!cancelled) setOwnerPreview(true);
        }
        if (!cancelled) setImageData(display);
      } catch {
        if (!cancelled) setError('This image is unavailable, expired, or no longer shared. An image ID can only be previewed by its owner.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadShare();
    return () => { cancelled = true; };
  }, [location.search]);

  function openHotspot(hotspot) {
    setAudioError(false);
    setSelectedHotspot(hotspot);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'transparent' }}>
        <div className="text-center" role="status">
          <Loader2 className="w-16 h-16 animate-spin text-cyan-400 mx-auto mb-4" aria-hidden="true" />
          <p className="text-white/70">Loading interactive image...</p>
        </div>
      </div>
    );
  }

  if (error || !imageData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'transparent' }}>
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-4">
            <ExternalLink className="w-8 h-8 text-red-400" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">{needsSignIn ? 'Private Image Preview' : 'Share Not Found'}</h1>
          <p className="text-slate-400">{error || 'The shared image could not be loaded.'}</p>
          {needsSignIn && <Button className="mt-5 min-h-11 bg-cyan-500 text-slate-950 hover:bg-cyan-400" onClick={() => base44.auth.redirectToLogin(window.location.href)}>Sign in to preview</Button>}
        </div>
      </div>
    );
  }

  return (
    <>
      <SEOHead
        title={`${imageData.name} | GlyphLock`}
        description="Explore this interactive image with clickable links and hotspots."
        url="/share"
      />
      <div className="min-h-screen text-white py-8 px-4" style={{ background: 'transparent' }}>
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="mb-6 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cyan-500/15 border border-cyan-400/30 mb-4">
              <Sparkles className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span className="text-cyan-300 text-sm font-semibold">{ownerPreview ? 'Your Private Preview' : 'Interactive Image'}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold mb-2">{imageData.name}</h1>
            <p className="text-slate-400 text-sm flex items-center justify-center gap-2">
              <MousePointer className="w-4 h-4" aria-hidden="true" />
              {imageData.hotspots.length ? 'Tap or focus a hotspot to interact' : 'Shared image'}
            </p>
            {ownerPreview && <p className="mt-2 text-xs leading-5 text-slate-400">This image ID link is for your account. Create a share link to give public access.</p>}
          </div>

          {/* Image Canvas */}
          <div className="relative max-w-4xl mx-auto rounded-2xl overflow-hidden border-2 border-white/10 shadow-[0_0_60px_rgba(6,182,212,0.2)]">
            <img
              src={imageData.fileUrl}
              alt={imageData.name}
              className="w-full h-auto"
              referrerPolicy="no-referrer"
              onError={() => setError('The shared artwork could not be loaded.')}
            />
            {imageData.hotspots.map((hotspot, index) => {
              const style = {
                left: `${hotspot.x}%`, top: `${hotspot.y}%`, width: `${hotspot.width}%`, height: `${hotspot.height}%`,
                borderRadius: hotspot.shape === 'circle' ? '50%' : '0.5rem',
              };
              const className = 'absolute group cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300';
              return hotspot.actionType === 'openUrl' ? (
                <a key={index} href={hotspot.actionValue} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
                  title={hotspot.label} aria-label={`${hotspot.label} (opens in a new tab)`} style={style} className={className}>
                  <HotspotContent hotspot={hotspot} />
                </a>
              ) : (
                <button key={index} type="button" onClick={() => openHotspot(hotspot)} aria-haspopup="dialog"
                  title={hotspot.label} style={style} className={className}>
                  <HotspotContent hotspot={hotspot} />
                </button>
              );
            })}
          </div>

          {imageData.hotspots.length > 0 && (
            <section aria-label="Image links and actions" className="mx-auto mt-5 flex max-w-4xl flex-wrap justify-center gap-2">
              {imageData.hotspots.map((hotspot, index) => {
                const className = 'inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300';
                return hotspot.actionType === 'openUrl' ? (
                  <a key={index} href={hotspot.actionValue} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
                    aria-label={`${hotspot.label} (opens in a new tab)`} className={className}>
                    <span className="break-words text-left">{hotspot.label}</span><ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <button key={index} type="button" onClick={() => openHotspot(hotspot)} aria-haspopup="dialog" className={className}>
                    <span className="break-words text-left">{hotspot.label}</span>
                    {hotspot.actionType === 'playAudio' ? <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </section>
          )}

          {/* Footer */}
          <div className="mt-8 text-center">
            <p className="text-xs text-slate-600">
              Powered by <span className="text-cyan-500 font-semibold">GlyphLock</span> Image Lab
            </p>
          </div>
        </div>
      </div>

      <Dialog open={Boolean(selectedHotspot)} onOpenChange={open => { if (!open) setSelectedHotspot(null); }}>
        <DialogContent className="border-slate-700 bg-slate-950 text-white">
          <DialogHeader>
            <DialogTitle>{selectedHotspot?.label}</DialogTitle>
            <DialogDescription className="text-slate-400">{selectedHotspot?.description || (selectedHotspot?.actionType === 'playAudio' ? 'Audio attached to this image.' : 'A note attached to this image.')}</DialogDescription>
          </DialogHeader>
          {selectedHotspot?.actionType === 'playAudio' ? (
            <>
              <audio key={selectedHotspot.actionValue} src={selectedHotspot.actionValue} controls autoPlay className="w-full" onError={() => setAudioError(true)} aria-label={selectedHotspot.label} />
              {audioError && <p role="alert" className="text-sm text-amber-200">This audio could not be played.</p>}
            </>
          ) : <p className="max-h-80 overflow-auto whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{selectedHotspot?.actionValue}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
