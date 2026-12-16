/*
 * Meridian Deck sounds, made live in Web Audio (no recordings, no music): the station's
 * hum and air, metal deck footsteps, now and then a far clank or a docking-beacon ping,
 * a soft tone as you step up to a kiosk, and panel open, close and confirm clicks.
 */

export function createHubAudio(sfx) {
  const ctx = sfx?.ensure?.();
  const nop = () => {};
  if (!ctx) return { frame: nop, near: nop, ui: nop, dispose: nop };
  const now = () => ctx.currentTime;
  // A recorded version (public/sounds/<name>.mp3, listed in extra.json) wins when loaded.
  const rec = (name, opts) => !!sfx.sample?.(name, { jitter: 0.06, ...opts });

  function out(pan = 0, wet = 0) {
    const dest = sfx.out(wet);
    if (!pan || !ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(dest);
    return p;
  }
  function env(g, peak, a, d, t) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone({ type = 'sine', from, to = from, dur, gain, pan = 0, wet = 0, delay = 0, attack = 0.004 }) {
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

  // Station bed: mains hum with a slow beat, and filtered air moving through vents.
  const bed = ctx.createGain();
  bed.gain.value = 0;
  bed.connect(sfx.out(0.25));
  const hum = ctx.createOscillator();
  hum.frequency.value = 55;
  const hum2 = ctx.createOscillator();
  hum2.frequency.value = 110.4;
  hum2.type = 'triangle';
  const humG = ctx.createGain();
  humG.gain.value = 0.05;
  const hum2G = ctx.createGain();
  hum2G.gain.value = 0.012;
  hum.connect(humG).connect(bed);
  hum2.connect(hum2G).connect(bed);
  const air = ctx.createBufferSource();
  air.buffer = sfx.noiseBuf;
  air.loop = true;
  const airF = ctx.createBiquadFilter();
  airF.type = 'lowpass';
  airF.frequency.value = 520;
  const airG = ctx.createGain();
  airG.gain.value = 0.05;
  const airLfo = ctx.createOscillator();
  airLfo.frequency.value = 0.09;
  const airDepth = ctx.createGain();
  airDepth.gain.value = 0.02;
  airLfo.connect(airDepth).connect(airG.gain);
  air.connect(airF).connect(airG).connect(bed);
  [hum, hum2, airLfo].forEach((o) => o.start());
  air.start();
  bed.gain.setTargetAtTime(1, now(), 1.2);

  let stepT = 0;
  let side = 1;
  let ambientT = 4;
  let lastNear = null;

  function ambient() {
    const pan = Math.random() * 1.6 - 0.8;
    const r = Math.random();
    if (r < 0.4) {
      // A far bulkhead clank.
      burst({ dur: 0.5, gain: 0.03, freq: 700 + Math.random() * 500, q: 6, pan, wet: 0.9 });
      tone({ type: 'triangle', from: 180 + Math.random() * 60, to: 150, dur: 0.6, gain: 0.015, pan, wet: 0.9 });
    } else if (r < 0.75) {
      // The docking beacon's two-tone ping.
      tone({ type: 'sine', from: 1318, dur: 0.5, gain: 0.012, pan, wet: 0.9 });
      tone({ type: 'sine', from: 988, dur: 0.6, gain: 0.012, pan, wet: 0.9, delay: 0.28 });
    } else {
      // A shuttle passing overhead.
      burst({ dur: 2.4, gain: 0.025, freq: 300, sweep: 2.5, q: 0.6, pan, wet: 0.4, attack: 0.9 });
    }
  }

  return {
    frame(dt, { moving }) {
      if (moving) {
        stepT -= dt;
        if (stepT <= 0) {
          stepT = 0.36;
          side = -side;
          burst({ dur: 0.045, gain: 0.05, freq: 2600 + Math.random() * 800, q: 3, pan: side * 0.12, wet: 0.2 });
          tone({ from: 95, to: 55, dur: 0.07, gain: 0.05 });
        }
      } else stepT = 0.05;
      ambientT -= dt;
      if (ambientT <= 0) {
        ambientT = 6 + Math.random() * 9;
        ambient();
      }
    },
    near(id) {
      if (id && id !== lastNear) {
        tone({ type: 'sine', from: 880, dur: 0.14, gain: 0.025, wet: 0.3 });
        tone({ type: 'sine', from: 1320, dur: 0.18, gain: 0.02, wet: 0.3, delay: 0.07 });
      }
      lastNear = id;
    },
    ui(kind) {
      if (kind === 'confirm' && rec('ui-confirm', { gain: 0.45, wet: 0.3, jitter: 0 })) return;
      if (kind === 'open') {
        burst({ dur: 0.18, gain: 0.04, freq: 1200, sweep: 2.5, q: 1 });
        tone({ type: 'triangle', from: 520, to: 780, dur: 0.12, gain: 0.03 });
      } else if (kind === 'close') {
        burst({ dur: 0.14, gain: 0.03, freq: 2400, sweep: 0.4, q: 1 });
        tone({ type: 'triangle', from: 700, to: 460, dur: 0.1, gain: 0.025 });
      } else if (kind === 'confirm') {
        burst({ dur: 0.12, gain: 0.06, freq: 3400, q: 2.5 });
        [784, 1175].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.2, gain: 0.035, wet: 0.35, delay: 0.03 + i * 0.07 }));
        tone({ from: 120, to: 60, dur: 0.12, gain: 0.06 });
      }
    },
    dispose() {
      bed.gain.setTargetAtTime(0, now(), 0.08);
      setTimeout(() => {
        [hum, hum2, airLfo, air].forEach((n) => {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        });
        bed.disconnect();
      }, 400);
    },
  };
}
