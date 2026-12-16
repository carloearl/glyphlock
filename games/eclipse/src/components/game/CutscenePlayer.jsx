import { useEffect, useRef, useState } from 'react';
import { CUTSCENES, markSeen, videoFor } from '@/game/cutscenes';
import { FILM_LINES } from '@/game/filmLines';

/**
 * Plays a list of cutscene ids, one after the other, then calls onDone.
 * A video in public/cutscenes/<id>.mp4 plays if present; otherwise captioned stills.
 * Tap or click moves to the next line; Skip ends the whole list.
 */
export default function CutscenePlayer({ ids, onDone }) {
  const [index, setIndex] = useState(0);
  const [panel, setPanel] = useState(0);
  const [clip, setClip] = useState(null);
  const reading = useRef(null);
  const player = useRef(null);
  const [audible, setAudible] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [mediaTime, setMediaTime] = useState(0);
  const [typed, setTyped] = useState(0);
  const done = useRef(false);
  const id = ids[index];
  const scene = CUTSCENES[id];
  const video = clip?.id === id ? clip.url : null;
  const line = scene?.panels[panel];

  const finish = () => {
    if (done.current) return;
    done.current = true;
    ids.forEach(markSeen);
    onDone?.();
  };

  const nextScene = () => {
    markSeen(id);
    if (index + 1 >= ids.length) finish();
    else {
      setIndex(index + 1);
      setPanel(0);
    }
  };

  useEffect(() => {
    if (!scene) {
      finish();
      return undefined;
    }
    setMediaTime(0);
    const probe = new AbortController();
    const timeout = setTimeout(() => probe.abort(), 1800);
    videoFor(id, probe.signal).then(url => {
      clearTimeout(timeout);
      if (url && !probe.signal.aborted && reading.current !== id) setClip({ id, url });
    });
    return () => {
      clearTimeout(timeout);
      probe.abort();
    };
  }, [id]);

  useEffect(() => {
    setTyped(0);
    if (!line) return undefined;
    const t = setInterval(() => setTyped((n) => (n >= line.text.length ? n : n + 2)), 22);
    return () => clearInterval(t);
  }, [line]);

  const advance = () => {
    if (!line) return;
    reading.current = id;
    if (typed < line.text.length) {
      setTyped(line.text.length);
      return;
    }
    if (panel + 1 < scene.panels.length) setPanel(panel + 1);
    else nextScene();
  };

  if (!scene) return null;

  return (
    <div className="eclipse-cutscene absolute inset-0 z-[70] select-none overflow-hidden bg-black text-white" onClick={video ? undefined : advance}>
      {video ? (
        <>
        <video
          ref={player}
          key={video}
          className="absolute inset-0 h-full w-full object-contain"
          src={video}
          autoPlay
          muted={!audible}
          playsInline
          onTimeUpdate={event => setMediaTime(event.currentTarget.currentTime)}
          onEnded={nextScene}
          onLoadedData={event => {
            const el = event.currentTarget;
            if (scene.captions && el.textTracks[0]) el.textTracks[0].mode = captions ? 'showing' : 'hidden';
            el.play().catch(() => {
              if (!el.isConnected) return;
              el.muted = true;
              setAudible(false);
              el.play().catch(() => setClip(current => current?.id === id ? null : current));
            });
          }}
          onError={() => setClip(null)}
        >
          {scene.captions && <track kind="captions" srcLang="en" label="English" src={scene.captions} default={captions} />}
        </video>
        <div className="absolute left-3 top-3 flex gap-2 text-xs">
          <button type="button" aria-pressed={audible} className="rounded-full bg-black/70 px-3 py-2" onClick={() => {
            const el = player.current;
            if (!el) return;
            el.muted = audible;
            setAudible(!audible);
            if (!audible) el.play().catch(() => { el.muted = true; setAudible(false); });
          }}>{audible ? 'Mute' : 'Sound on'}</button>
          <button type="button" aria-label="Scene captions" aria-pressed={captions} className="rounded-full bg-black/70 px-3 py-2" onClick={() => {
            if (player.current?.textTracks[0]) player.current.textTracks[0].mode = captions ? 'hidden' : 'showing';
            setCaptions(!captions);
          }}>CC</button>
        </div>
        {captions && !scene.captions && mediaTime >= 1.1 && mediaTime < 7.3 && FILM_LINES[id] && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[7%] px-5 text-center">
            <span className="rounded bg-black/75 px-2 py-1 text-sm text-white">{FILM_LINES[id].join(' · ')}</span>
          </div>
        )}
        </>
      ) : (
        <>
          <div
            key={`${id}-${panel}`}
            className="absolute inset-[-6%] bg-cover bg-center"
            style={{
              backgroundImage: `url(${scene.art})`,
              animation: 'eclipseCutPush 9s ease-out forwards',
              transformOrigin: panel % 2 ? '30% 40%' : '70% 45%',
            }}
          />
          <div className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 50% 30%, transparent 30%, rgba(0,0,0,.75) 100%), linear-gradient(180deg, ${scene.tint}22 0%, transparent 35%, rgba(0,0,0,.85) 100%)` }} />
          <div className="absolute inset-x-0 top-0 h-[9%] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[9%] bg-black" />
          <div className="absolute left-0 right-0 top-[11%] px-6 text-center">
            <div className="text-[11px] uppercase tracking-[0.45em] opacity-70" style={{ color: scene.tint }}>
              Project Eclipse
            </div>
            <div className="mt-1 font-semibold tracking-wide text-xl sm:text-3xl" style={{ textShadow: `0 0 18px ${scene.tint}88` }}>
              {scene.title}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-[12%] mx-auto max-w-2xl px-5">
            <div className="rounded-xl border border-white/10 bg-black/55 p-4 backdrop-blur-sm">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: scene.tint }}>
                {line.speaker}
              </div>
              <div className="min-h-[3.2em] text-[15px] leading-relaxed sm:text-lg">{line.text.slice(0, typed)}</div>
              <div className="mt-2 flex items-center justify-between text-[11px] opacity-60">
                <span>
                  {panel + 1} / {scene.panels.length}
                </span>
                <span>Tap to continue</span>
              </div>
            </div>
          </div>
        </>
      )}
      <button
        type="button"
        className="absolute right-3 top-3 z-10 rounded-full border border-white/25 bg-black/50 px-4 py-2 text-xs font-semibold uppercase tracking-widest"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
      >
        Skip
      </button>
      <style>{`@keyframes eclipseCutPush{from{transform:scale(1)}to{transform:scale(1.08)}}`}</style>
    </div>
  );
}
