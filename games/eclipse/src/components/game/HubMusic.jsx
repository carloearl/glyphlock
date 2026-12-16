import { useEffect, useRef, useState } from 'react';
import { Music, VolumeX } from 'lucide-react';

/*
 * Meridian Deck music: "Project Eclipse — First Light on Meridian", an original Suno track
 * made for the game (credit in CREDITS.md). It plays on the hub only, never in combat or the
 * mini-games, and it starts off until the player turns it on, like the films' Sound on.
 * The choice and the volume are kept on the device.
 */

const SRC = '/music/hub-first-light.mp3';
const KEY = 'eclipse-hub-music';

function readPref() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { on: p.on === true, volume: Number.isFinite(p.volume) ? Math.min(1, Math.max(0, p.volume)) : 0.55 };
  } catch {
    return { on: false, volume: 0.55 };
  }
}

function writePref(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}

export default function HubMusic() {
  const audioRef = useRef(null);
  const [pref, setPref] = useState(readPref);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const a = new Audio(SRC);
    a.loop = true;
    a.preload = 'none';
    audioRef.current = a;
    return () => {
      a.pause();
      a.removeAttribute('src');
      a.load();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = pref.volume;
    if (pref.on) {
      a.play().catch(() => {
        /* the browser wants a tap first; the button stays on and the next tap starts it */
      });
    } else {
      a.pause();
    }
    writePref(pref);
  }, [pref]);

  // Pause while the app is in the background.
  useEffect(() => {
    const vis = () => {
      const a = audioRef.current;
      if (!a) return;
      if (document.hidden) a.pause();
      else if (pref.on) a.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [pref.on]);

  return (
    <div className="hub-music">
      <button
        type="button"
        className={`hub-icon${pref.on ? ' is-on' : ''}`}
        aria-label={pref.on ? 'Music on. Tap for volume' : 'Music off. Tap to turn on'}
        onClick={() => {
          if (!pref.on) setPref((p) => ({ ...p, on: true }));
          else setOpen((o) => !o);
        }}
      >
        {pref.on ? <Music size={16} /> : <VolumeX size={16} />}
      </button>
      {open && pref.on && (
        <div className="hub-music-pop">
          <span>Music</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={pref.volume}
            aria-label="Music volume"
            onChange={(e) => setPref((p) => ({ ...p, volume: Number(e.target.value) }))}
          />
          <button
            type="button"
            onClick={() => {
              setPref((p) => ({ ...p, on: false }));
              setOpen(false);
            }}
          >
            Off
          </button>
        </div>
      )}
    </div>
  );
}
