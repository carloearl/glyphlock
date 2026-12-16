/*
 * Lightfall Dash sounds, made live in Web Audio (no recordings, no music). Each run event
 * from dashLogic gets its own voice, panned by where it happens on screen, so a turret
 * firing from the right is heard on the right. Footsteps follow the run cycle, and a low
 * pressure drone rises while the Warden is close.
 */

export function createDashAudio(sfx) {
  const ctx = sfx?.ensure?.();
  const nop = () => {};
  if (!ctx) return { event: nop, frame: nop, start: nop, dispose: nop };
  const now = () => ctx.currentTime;
  // A recorded version (public/sounds/<name>.mp3, listed in extra.json) wins when loaded.
  const rec = (name, opts) => !!sfx.sample?.(name, { jitter: 0.06, ...opts });

  function out(pan = 0, wet = 0) {
    const dest = sfx.out(wet);
    if (!pan || !ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }
  function env(g, peak, a, d, t) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone({ type = 'sine', from, to = from, dur, gain, pan = 0, wet = 0, delay = 0, attack = 0.003 }) {
    const t = now() + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    env(g, gain, attack, dur, t);
    o.connect(g).connect(out(pan, wet));
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }
  function burst({ dur, gain, freq, q = 0.8, type = 'bandpass', sweep = 0, pan = 0, wet = 0, delay = 0, attack = 0.002 }) {
    const t = now() + delay;
    const s = ctx.createBufferSource();
    s.buffer = sfx.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, gain, attack, dur, t);
    s.connect(f).connect(g).connect(out(pan, wet));
    s.start(t, Math.random() * 0.7);
    s.stop(t + attack + dur + 0.05);
  }

  // The Warden's pressure: two low detuned sines, only up while it is near.
  const drone = ctx.createGain();
  drone.gain.value = 0;
  drone.connect(sfx.out(0.3));
  const d1 = ctx.createOscillator();
  const d2 = ctx.createOscillator();
  d1.frequency.value = 41;
  d2.frequency.value = 43.3;
  d2.type = 'triangle';
  d1.connect(drone);
  d2.connect(drone);
  d1.start();
  d2.start();

  const last = {};
  const gap = (k, s) => {
    const t = now();
    if (t - (last[k] || 0) < s) return false;
    last[k] = t;
    return true;
  };
  let stepPhase = 0;
  let stepSide = 1;
  let px = 0;
  const panOf = (x) => (typeof x === 'number' ? Math.max(-0.9, Math.min(0.9, (x - px) / 12)) : 0);

  return {
    start() {
      tone({ type: 'sawtooth', from: 90, to: 420, dur: 0.6, gain: 0.04, wet: 0.3 });
      burst({ dur: 0.7, gain: 0.06, freq: 400, sweep: 5, wet: 0.3, attack: 0.05 });
    },
    /** Once a frame: player position and speed, and how close the Warden is (0 far, 1 on top). */
    frame(dt, { x, onGround, speed, warden = 0 }) {
      px = x;
      drone.gain.setTargetAtTime(warden * warden * 0.12, now(), 0.3);
      if (onGround && speed > 1.5) {
        stepPhase += dt * (2.2 + speed * 0.38);
        if (stepPhase >= 1) {
          stepPhase = 0;
          stepSide = -stepSide;
          burst({ dur: 0.05, gain: 0.05, freq: 1800 + Math.random() * 600, q: 1.5, pan: stepSide * 0.08 });
          tone({ from: 120, to: 70, dur: 0.05, gain: 0.04 });
        }
      } else stepPhase = 0.6;
    },
    event(ev) {
      const pan = panOf(ev.x);
      const recorded = { fire: ['dash-shot', 0.3, 0.05], hit: ['dash-hit', 0.35, 0.04], kill: [ev.big ? 'warden-fall' : 'dash-kill', ev.big ? 0.8 : 0.45, 0.05] }[ev.type];
      if (recorded && rec(recorded[0], { gain: recorded[1], minGap: recorded[2], wet: ev.big ? 0.6 : 0.25 })) return;
      switch (ev.type) {
        case 'fire':
          if (!gap('fire', 0.05)) return;
          tone({ type: 'square', from: 1500, to: 420, dur: 0.07, gain: 0.035, pan });
          tone({ type: 'sine', from: 2600, to: 1800, dur: 0.04, gain: 0.02, pan });
          burst({ dur: 0.05, gain: 0.04, freq: 3200, q: 1.2, pan });
          break;
        case 'foefire':
          if (!gap('foefire', 0.08)) return;
          tone({ type: 'sawtooth', from: 520, to: 260, dur: 0.12, gain: 0.03, pan, wet: 0.2 });
          break;
        case 'hit':
          tone({ type: 'triangle', from: 900, to: 500, dur: 0.06, gain: 0.04, pan });
          burst({ dur: 0.06, gain: 0.06, freq: 2400, q: 2, pan });
          break;
        case 'kill':
          if (ev.big) {
            burst({ dur: 1.4, gain: 0.25, freq: 900, sweep: 0.08, type: 'lowpass', pan, wet: 0.6 });
            tone({ type: 'sawtooth', from: 220, to: 30, dur: 1.2, gain: 0.1, pan, wet: 0.5 });
            [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.35, gain: 0.04, wet: 0.5, delay: 0.5 + i * 0.1 }));
          } else {
            burst({ dur: 0.32, gain: 0.14, freq: 1400, sweep: 0.15, type: 'lowpass', pan, wet: 0.3 });
            tone({ type: 'square', from: 340, to: 60, dur: 0.22, gain: 0.05, pan });
            burst({ dur: 0.1, gain: 0.06, freq: 5200, q: 3, pan, delay: 0.03 });
          }
          break;
        case 'hurt':
          tone({ type: 'sawtooth', from: 300, to: 90, dur: 0.25, gain: 0.08 });
          burst({ dur: 0.2, gain: 0.12, freq: 600, q: 0.9 });
          tone({ type: 'sine', from: 70, to: 40, dur: 0.3, gain: 0.12 });
          break;
        case 'down':
          tone({ type: 'sawtooth', from: 400, to: 40, dur: 1.1, gain: 0.08, wet: 0.5 });
          burst({ dur: 1, gain: 0.08, freq: 800, sweep: 0.1, type: 'lowpass', wet: 0.5 });
          break;
        case 'jump':
          burst({ dur: 0.12, gain: 0.05, freq: 700, sweep: 3, q: 1.2 });
          tone({ type: 'sine', from: 260, to: 520, dur: 0.1, gain: 0.03 });
          break;
        case 'jump2':
          burst({ dur: 0.18, gain: 0.06, freq: 900, sweep: 4, q: 1.4, wet: 0.2 });
          tone({ type: 'triangle', from: 520, to: 1040, dur: 0.14, gain: 0.035, wet: 0.2 });
          break;
        case 'land':
          if (!gap('land', 0.12)) return;
          burst({ dur: 0.08, gain: 0.08, freq: 260, type: 'lowpass' });
          tone({ from: 110, to: 55, dur: 0.08, gain: 0.07 });
          break;
        case 'dash':
          burst({ dur: 0.28, gain: 0.12, freq: 2400, sweep: 0.25, q: 0.9, wet: 0.15 });
          tone({ type: 'sawtooth', from: 180, to: 520, dur: 0.18, gain: 0.03 });
          break;
        case 'spring':
          tone({ type: 'sine', from: 180, to: 900, dur: 0.3, gain: 0.07, pan, wet: 0.2 });
          tone({ type: 'triangle', from: 360, to: 1800, dur: 0.25, gain: 0.03, pan, delay: 0.02 });
          break;
        case 'mote':
          if (!gap('mote', 0.03)) return;
          tone({ type: 'sine', from: 1568 + Math.random() * 100, dur: 0.16, gain: 0.04, pan, wet: 0.35 });
          tone({ type: 'sine', from: 2349, dur: 0.12, gain: 0.02, pan, wet: 0.35, delay: 0.05 });
          break;
        case 'beacon':
          [587, 880, 1175].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.28, gain: 0.04, pan, wet: 0.45, delay: i * 0.07 }));
          burst({ dur: 0.6, gain: 0.04, freq: 3000, sweep: 0.5, wet: 0.5 });
          break;
        case 'clear':
          [659, 784, 988, 1319].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.32, gain: 0.05, wet: 0.45, delay: i * 0.1 }));
          break;
        default:
      }
    },
    dispose() {
      drone.gain.setTargetAtTime(0, now(), 0.05);
      setTimeout(() => {
        try {
          d1.stop();
          d2.stop();
        } catch {
          /* already stopped */
        }
        drone.disconnect();
      }, 300);
    },
  };
}
