import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Radio, Volume2, VolumeX, Minus, Plus } from 'lucide-react';
import { mountStoryStage } from '@/game/story/environment';
import { TUNING, TASKS, originReply } from '@/game/story/chapters.mjs';
import './story.css';

export default function StoryScene({ engine, reel, step, choice, onAdvance, onExit }) {
  const finger = useRef(null),
    view = useRef(null),
    drag = useRef(null),
    sound = useRef(true);
  const [muted, setMuted] = useState(false),
    [channel, setChannel] = useState(1),
    [knocks, setKnocks] = useState(0),
    [evidence, setEvidence] = useState('sealed'),
    [hint, setHint] = useState('');
  const beat = reel.beats[step],
    task = beat.task;
  const caption =
    (reel.id === 'noon' && step === reel.beats.length - 1 && originReply[choice]) ||
    (reel.id === 'home' && step === 1 && choice
      ? choice === 'rill'
        ? 'The children from that lift are on this platform. They still have the blanket from your station.'
        : 'That last car you stopped brought thirty-one people home. Tovan kept the brake handle.'
      : beat.text);
  useEffect(() => {
    engine.pause();
    const stage = mountStoryStage(engine, reel);
    view.current = stage;
    return () => {
      view.current = null;
      stage.dispose();
    };
  }, [engine, reel]);
  useEffect(() => {
    view.current?.cue(beat.camera);
    setHint('');
    setKnocks(0);
    setEvidence('sealed');
  }, [beat]);
  useEffect(() => {
    view.current?.tune(channel);
  }, [channel]);
  function click(frequency = 410) {
    if (sound.current)
      engine.sfx?.blip?.({
        from: frequency,
        to: frequency * 0.53,
        dur: 0.11,
        type: 'triangle',
        gain: 0.07,
      });
  }
  function tune(delta) {
    const value = Math.max(0, Math.min(3, channel + delta));
    setChannel(value);
    setHint('');
    click(240 + 90 * value);
  }
  function answer(value) {
    if (task === 'tune' && value !== 2) {
      setHint('Only static. Rill said the frequency ends in four.');
      click(100);
      return;
    }
    if (TASKS[task] && TASKS[task].correct !== value) {
      setHint(TASKS[task].hint);
      click(100);
      return;
    }
    click(620);
    onAdvance(step, value);
  }
  function knock() {
    const n = knocks + 1;
    click(150);
    setKnocks(n);
    if (n === 3) answer(3);
  }
  return (
    <section className="story-screen" aria-label="Campaign scene">
      <div
        className="story-look"
        aria-label="Look around"
        onPointerDown={(e) => {
          finger.current = [e.clientX, e.clientY];
          drag.current = [e.clientX, e.clientY];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          view.current?.look((drag.current[0] - e.clientX) * 0.006, (e.clientY - drag.current[1]) * 0.005);
          drag.current = [e.clientX, e.clientY];
        }}
        onPointerUp={(e) => {
          if (
            task === 'sight' &&
            finger.current &&
            Math.hypot(e.clientX - finger.current[0], e.clientY - finger.current[1]) < 14
          ) {
            if (view.current?.scan(e.clientX, e.clientY)) answer('car');
            else {
              setHint('Tap the amber ring on the roof of the moving car.');
              click(120);
            }
          }
          finger.current = null;
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <header className="story-top">
        <button aria-label="Return to deployment" onClick={onExit}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <small>
            {reel.place} · {reel.time}
          </small>
          <h1>{reel.title}</h1>
        </div>
        <button
          className="story-sound"
          aria-label={muted ? 'Enable scene effects' : 'Mute scene effects'}
          onClick={() => {
            sound.current = muted;
            setMuted(!muted);
          }}
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      </header>
      <footer className="story-caption">
        <div className="story-line" aria-live="polite">
          <small>
            <Radio size={12} />
            {beat.speaker}
          </small>
          <p>{caption}</p>
        </div>
        <div className="story-actions">
          {!task && (
            <button className="story-main" onClick={() => answer(null)}>
              {step === reel.beats.length - 1 ? 'Finish scene' : 'Continue'}{' '}
              <span aria-hidden="true">›</span>
            </button>
          )}
          {task === 'tune' && (
            <>
              <div className="story-dial">
                <button aria-label="Lower frequency" disabled={channel === 0} onClick={() => tune(-1)}>
                  <Minus size={16} />
                </button>
                <output>{TUNING[channel]} MHz</output>
                <button aria-label="Raise frequency" disabled={channel === 3} onClick={() => tune(1)}>
                  <Plus size={16} />
                </button>
              </div>
              <button className="story-main" onClick={() => answer(channel)}>
                Lock signal
              </button>
            </>
          )}
          {task === 'sight' && (
            <button
              className="story-main"
              onClick={() => {
                const p = view.current?.marker();
                if (p && Math.abs(p.x) < 0.28 && Math.abs(p.y) < 0.32) answer('car');
                else setHint('Drag the roof beacon toward the middle, or tap it directly.');
              }}
            >
              Scan ahead
            </button>
          )}
          {task === 'choice' && (
            <>
              <button onClick={() => answer('rill')}>
                Power the lift <small>Rill · medical coil</small>
              </button>
              <button onClick={() => answer('tovan')}>
                Power the brakes <small>Tovan · shield coil</small>
              </button>
            </>
          )}
          {task === 'listen' && evidence !== 'compared' && (
            <button className="story-main" onClick={() => {
              if (evidence === 'sealed') {
                click(290);
                setEvidence('read');
                setHint('The copper ribbon plays the original intake of breath. Load it into GlyphBot Prime.');
              } else {
                if (sound.current && !engine.sfx?.sample?.('mirror-lock', { gain: 0.35, jitter: 0 })) click(540);
                setEvidence('compared');
                setHint('Mirror found an identical breath in Loop A. The second intake in Loop B runs longer. Choose a channel.');
              }
            }}>
              <img className="story-card-thumb" src={'/story/cards/' + (evidence === 'sealed' ? 'eclipse-recorder' : 'glyphbot-prime') + '.webp'} alt="" width="28" height="40" />
              {evidence === 'sealed' ? 'Read Eclipse recorder card' : 'Use GlyphBot Prime · Mirror'}
            </button>
          )}
          {(task !== 'listen' || evidence === 'compared') && TASKS[task]?.options.map((label, i) => (
            <button key={label} onClick={() => answer(i)}>
              {label}
            </button>
          ))}
          {task === 'knock' && (
            <button className="story-main" onClick={knock}>
              Knock on hatch · {knocks}/3
            </button>
          )}
        </div>
        {hint && (
          <p className="story-hint" role="status">
            {hint}
          </p>
        )}
      </footer>
    </section>
  );
}
