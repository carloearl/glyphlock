/*
 * Ship sounds for the Corona Reach, all made live in Web Audio (no recordings, no music).
 * Runs through the game's own sound bus (engine.sfx), so the shooter's compressor and
 * room reverb shape these too. Every voice is short or a single looping node, to stay
 * cheap on phones.
 */

export function createSpaceAudio(sfx) {
  const ctx = sfx?.ensure?.();
  if (!ctx) {
    const nop = () => {};
    return { engine: nop, laser: nop, enemyLaser: nop, shieldHit: nop, hullHit: nop, boom: nop, mining: nop, pickup: nop, warpSpool: nop, warpOut: nop, warpIn: nop, dock: nop, click: nop, contract: nop, alarm: nop, dispose: nop };
  }
  const out = (wet = 0) => sfx.out(wet);
  const now = () => ctx.currentTime;
  // A recorded version (public/sounds/<name>.mp3, listed in extra.json) wins when loaded.
  const rec = (name, opts) => !!sfx.sample?.(name, { jitter: 0.06, ...opts });

  function noiseSrc() {
    const s = ctx.createBufferSource();
    s.buffer = sfx.noiseBuf;
    s.loop = true;
    return s;
  }

  function env(node, peak, a, d, t = now()) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  // Engine: two detuned saws and a band of noise through a lowpass that opens with thrust.
  const eng = ctx.createGain();
  eng.gain.value = 0;
  const engFilter = ctx.createBiquadFilter();
  engFilter.type = 'lowpass';
  engFilter.frequency.value = 300;
  engFilter.Q.value = 3;
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o1.type = 'sawtooth';
  o2.type = 'sawtooth';
  o1.frequency.value = 42;
  o2.frequency.value = 42.7;
  const rumble = noiseSrc();
  const rumbleF = ctx.createBiquadFilter();
  rumbleF.type = 'bandpass';
  rumbleF.frequency.value = 180;
  rumbleF.Q.value = 0.7;
  const rumbleG = ctx.createGain();
  rumbleG.gain.value = 0.5;
  o1.connect(engFilter);
  o2.connect(engFilter);
  rumble.connect(rumbleF).connect(rumbleG).connect(engFilter);
  engFilter.connect(eng).connect(out(0));
  o1.start();
  o2.start();
  rumble.start();

  // Mining beam: a buzzing pair that wobbles, faded in and out.
  const mine = ctx.createGain();
  mine.gain.value = 0;
  const m1 = ctx.createOscillator();
  m1.type = 'square';
  m1.frequency.value = 96;
  const m2 = ctx.createOscillator();
  m2.type = 'triangle';
  m2.frequency.value = 291;
  const wob = ctx.createOscillator();
  wob.frequency.value = 7;
  const wobG = ctx.createGain();
  wobG.gain.value = 18;
  wob.connect(wobG).connect(m2.frequency);
  const mineF = ctx.createBiquadFilter();
  mineF.type = 'bandpass';
  mineF.frequency.value = 900;
  mineF.Q.value = 1.2;
  m1.connect(mineF);
  m2.connect(mineF);
  mineF.connect(mine).connect(out(0.2));
  m1.start();
  m2.start();
  wob.start();

  const last = {};
  const gap = (k, s) => {
    const t = now();
    if (t - (last[k] || 0) < s) return false;
    last[k] = t;
    return true;
  };

  function tone({ type = 'sine', from, to, dur, gain, wet = 0, delay = 0, filter = 0 }) {
    const t = now() + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    env(g, gain, 0.004, dur, t);
    let node = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      node = node.connect(f);
    }
    node.connect(g).connect(out(wet));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function hiss({ freq = 1200, q = 0.8, dur = 0.3, gain = 0.2, sweep = 0, wet = 0, delay = 0, type = 'bandpass' }) {
    const t = now() + delay;
    const s = noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, gain, 0.006, dur, t);
    s.connect(f).connect(g).connect(out(wet));
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  return {
    /** Call every frame: thrust 0..1, boost true while burning, warp true while in transit. */
    engine(thrust = 0, boost = false, warp = false) {
      const t = now();
      const level = warp ? 0.16 : 0.05 + thrust * 0.07 + (boost ? 0.06 : 0);
      eng.gain.setTargetAtTime(level, t, 0.12);
      engFilter.frequency.setTargetAtTime(warp ? 2600 : 220 + thrust * 520 + (boost ? 900 : 0), t, 0.15);
      const base = warp ? 64 : 38 + thrust * 14 + (boost ? 10 : 0);
      o1.frequency.setTargetAtTime(base, t, 0.2);
      o2.frequency.setTargetAtTime(base * 1.016, t, 0.2);
    },
    laser() {
      if (rec('ship-laser', { gain: 0.53, wet: 0.07, jitter: 0.027, minGap: 0.045 })) return;
      if (!gap('laser', 0.05)) return;
      tone({ type: 'sine', from: 130, to: 44, dur: 0.13, gain: 0.16 });
      hiss({ freq: 2600, q: 1.1, dur: 0.065, gain: 0.11, sweep: 0.34, wet: 0.08 });
      hiss({ freq: 720, dur: 0.20, gain: 0.055, delay: 0.022, sweep: 0.44 });
    },
    enemyLaser(dist = 100) {
      if (!gap('elaser', 0.08)) return;
      const k = Math.max(0.15, 1 - dist / 600);
      if (rec('ship-laser', { gain: 0.19 * k, rate: 0.70, wet: 0.24 })) return;
      hiss({ freq: 930, dur: 0.115, gain: 0.08 * k, sweep: 0.48, wet: 0.22 });
    },
    shieldHit() {
      if (rec('ship-shield-hit', { gain: 0.4, wet: 0.2, minGap: 0.08 })) return;
      if (!gap('shield', 0.07)) return;
      tone({ type: 'sine', from: 520, to: 1300, dur: 0.18, gain: 0.08, wet: 0.4 });
      hiss({ freq: 3000, q: 4, dur: 0.14, gain: 0.08, sweep: 1.6 });
    },
    hullHit() {
      if (rec('ship-hull-hit', { gain: 0.45, wet: 0.2, minGap: 0.08 })) return;
      if (!gap('hull', 0.08)) return;
      tone({ type: 'triangle', from: 140, to: 55, dur: 0.22, gain: 0.2 });
      hiss({ freq: 700, q: 0.9, dur: 0.18, gain: 0.2, sweep: 0.5 });
    },
    boom(big = false) {
      if (rec(big ? 'ship-explosion-big' : 'ship-explosion', { gain: big ? 0.7 : 0.5, wet: 0.5, minGap: 0.05 })) return;
      const s = big ? 1.6 : 1;
      tone({ type: 'sine', from: 90 * (big ? 0.7 : 1), to: 28, dur: 0.6 * s, gain: 0.45 });
      hiss({ freq: 1400, q: 0.6, dur: 0.9 * s, gain: 0.35, sweep: 0.12, wet: 0.5, type: 'lowpass' });
      hiss({ freq: 4200, q: 1.5, dur: 0.12, gain: 0.12 });
      if (big) hiss({ freq: 300, q: 0.5, dur: 1.6, gain: 0.25, sweep: 0.4, delay: 0.12, wet: 0.6 });
    },
    mining(on) {
      mine.gain.setTargetAtTime(on ? 0.07 : 0, now(), on ? 0.05 : 0.12);
    },
    pickup(kind = 'ore') {
      if (!gap('pick', 0.06)) return;
      const f = kind === 'core' ? 990 : 660;
      tone({ type: 'sine', from: f, to: f * 1.5, dur: 0.12, gain: 0.07, wet: 0.3 });
      tone({ type: 'sine', from: f * 1.5, to: f * 2, dur: 0.14, gain: 0.05, delay: 0.07, wet: 0.3 });
    },
    warpSpool() {
      tone({ type: 'sawtooth', from: 60, to: 520, dur: 1.4, gain: 0.08, filter: 1400, wet: 0.2 });
      hiss({ freq: 400, q: 1, dur: 1.4, gain: 0.1, sweep: 6 });
    },
    warpOut() {
      if (rec('warp-out', { gain: 0.6, wet: 0.4, jitter: 0 })) return;
      tone({ type: 'sine', from: 70, to: 30, dur: 0.9, gain: 0.4 });
      hiss({ freq: 6000, q: 0.7, dur: 0.6, gain: 0.18, sweep: 0.08, wet: 0.5 });
    },
    warpIn() {
      if (rec('warp-in', { gain: 0.6, wet: 0.4, jitter: 0 })) return;
      hiss({ freq: 200, q: 0.7, dur: 0.5, gain: 0.2, sweep: 18, wet: 0.4 });
      tone({ type: 'sine', from: 50, to: 120, dur: 0.4, gain: 0.25, delay: 0.35 });
    },
    dock() {
      if (rec('dock-clamp', { gain: 0.6, wet: 0.5, jitter: 0 })) return;
      [523, 659, 784].forEach((f, i) => tone({ type: 'sine', from: f, to: f, dur: 0.32, gain: 0.06, delay: i * 0.09, wet: 0.45 }));
      hiss({ freq: 900, q: 0.8, dur: 0.6, gain: 0.08, sweep: 0.3, delay: 0.2 });
    },
    click() {
      if (!gap('click', 0.03)) return;
      tone({ type: 'square', from: 1800, to: 1200, dur: 0.03, gain: 0.03, filter: 5000 });
    },
    contract() {
      [392, 587, 784, 1175].forEach((f, i) => tone({ type: 'triangle', from: f, to: f, dur: 0.24, gain: 0.05, delay: i * 0.07, wet: 0.4 }));
    },
    alarm() {
      if (!gap('alarm', 1.2)) return;
      tone({ type: 'square', from: 880, to: 880, dur: 0.12, gain: 0.04, filter: 2000 });
      tone({ type: 'square', from: 660, to: 660, dur: 0.12, gain: 0.04, delay: 0.18, filter: 2000 });
    },
    dispose() {
      const t = now();
      eng.gain.setTargetAtTime(0, t, 0.05);
      mine.gain.setTargetAtTime(0, t, 0.05);
      setTimeout(() => {
        [o1, o2, rumble, m1, m2, wob].forEach((n) => {
          try {
            n.stop();
            n.disconnect();
          } catch {
            /* already stopped */
          }
        });
        eng.disconnect();
        mine.disconnect();
      }, 300);
    },
  };
}
