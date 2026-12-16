import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GameEngine from '@/game/GameEngine';
import { preparePhysics } from '@/game/fieldPhysics';
import { preloadAssets } from '@/game/assets';
import LoadingScreen from './LoadingScreen';

export default function GameCanvas({ onEngine, onState, onGameOver, onPause, onUpgradeOffer, mobile, operator, mode = 'match' }) {
  const canvasRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [physicsReady, setPhysicsReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const prepared = useRef(null);
  const enter = useCallback(() => {
    if (!prepared.current) return;
    const instance = prepared.current;
    prepared.current = null;
    setEntered(true);
    onEngine(instance);
  }, [onEngine]);

  useEffect(() => {
    let engine = null;
    let cancelled = false;
    Promise.all([preparePhysics().then(api => {
      if (!cancelled) setPhysicsReady(true);
      return api;
    }), preloadAssets((p) => {
      if (!cancelled) setProgress(p);
    })]).then(([physicsApi]) => {
      if (cancelled) return;
      try {
        engine = new GameEngine({
          canvas: canvasRef.current,
          physicsApi,
          onState,
          onGameOver,
          onPause,
          onUpgradeOffer,
          mobile,
          operator,
          mode,
        });
      } catch (err) {
        console.warn('Project Eclipse could not start 3D graphics', err);
        setFailed(true);
        return;
      }
      prepared.current = engine;
      setProgress(1);
      setLoaded(true);
    }).catch(err=>{console.error("Eclipse startup",err);if(!cancelled)setFailed(true)});
    return () => {
      cancelled = true;
      prepared.current = null;
      if (engine) engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
      {!entered && !failed && <LoadingScreen progress={progress} physicsReady={physicsReady} ready={loaded} onComplete={enter} />}
      {failed && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04060b] px-6 text-center">
          <div className="max-w-sm space-y-4">
            <p className="font-display text-xl font-semibold text-white">3D graphics couldn't start</p>
            <p className="text-sm text-slate-400">
              This browser has 3D (WebGL) turned off or busy. Close other tabs, update Chrome, or turn on hardware
              acceleration in Chrome settings, then try again.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md bg-amber-400 px-4 py-2 text-sm font-semibold text-black"
              >
                Try again
              </button>
              <Link to="/" className="rounded-md border border-white/20 px-4 py-2 text-sm text-white">
                Back to deck
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
