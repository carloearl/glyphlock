/*
 * Skyline Sprint sounds, made live in Web Audio (no recordings, no music):
 * a hover-bike turbine that climbs with speed, wind over the fairing, a rival's
 * drive that swells and bends in pitch as it passes, boost pad surges, rail scrapes,
 * bumps, and the start lights, lap and finish tones. Runs through engine.sfx.
 */

export function createRaceAudio(sfx) {
  const ctx = sfx?.ensure?.();
  const nop = () => {};
  if (!ctx) return { frame: nop, countdown: nop, go: nop, lap: nop, finish: nop, pad: nop, scrape: nop, bump: nop, pass: nop, dispose: nop };
  const now = () => ctx.currentTime;
  const out = (wet = 0) => sfx.out(wet);
  // A recorded version (public/sounds/<name>.mp3, listed in extra.json) wins when loaded.
  const rec = (name, opts) => !!sfx.sample?.(name, { jitter: 0.06, ...opts });
  const live = [];

  function noiseSrc() {
    const s = ctx.createBufferSource();
    s.buffer = sfx.noiseBuf;
    s.loop = true;
    return s;
  }
  function env(g, peak, a, d, t = now()) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone({ type = 'sine', from, to = from, dur, gain, wet = 0, delay = 0, attack = 0.004 }) {
    const t = now() + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    env(g, gain, attack, dur, t);
    o.connect(g).connect(out(wet));
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }
  function burst({ dur, gain, freq, q = 0.8, type = 'bandpass', sweep = 0, wet = 0, delay = 0, attack = 0.004 }) {
    const t = now() + delay;
    const s = noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, gain, attack, dur, t);
    s.connect(f).connect(g).connect(out(wet));
    s.start(t, Math.random() * 0.8);
    s.stop(t + attack + dur + 0.05);
  }

  // Turbine: a sine whine and its fifth over a filtered saw, plus a low hover thrum.
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(out(0.08));
  const whine = ctx.createOscillator();
  whine.type = 'sine';
  const fifth = ctx.createOscillator();
  fifth.type = 'triangle';
  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  const sawF = ctx.createBiquadFilter();
  sawF.type = 'lowpass';
  sawF.Q.value = 4;
  const whineG = ctx.createGain();
  whineG.gain.value = 0.019;
  const fifthG = ctx.createGain();
  fifthG.gain.value = 0.012;
  const sawG = ctx.createGain();
  sawG.gain.value = 0.11;
  whine.connect(whineG).connect(bus);
  fifth.connect(fifthG).connect(bus);
  saw.connect(sawF).connect(sawG).connect(bus);
  const thrum = ctx.createOscillator();
  thrum.type = 'sine';
  thrum.frequency.value = 48;
  const thrumLfo = ctx.createOscillator();
  thrumLfo.frequency.value = 11;
  const thrumDepth = ctx.createGain();
  thrumDepth.gain.value = 0.06;
  const thrumG = ctx.createGain();
  thrumG.gain.value = 0.19;
  thrumLfo.connect(thrumDepth).connect(thrumG.gain);
  thrum.connect(thrumG).connect(bus);

  // Wind: noise through a bandpass that opens with speed.
  const wind = noiseSrc();
  const windF = ctx.createBiquadFilter();
  windF.type = 'bandpass';
  windF.Q.value = 0.6;
  const windG = ctx.createGain();
  windG.gain.value = 0;
  wind.connect(windF).connect(windG).connect(out(0));

  // Rail grind: a looping metallic band, only up while scraping.
  const grind = noiseSrc();
  const grindF = ctx.createBiquadFilter();
  grindF.type = 'bandpass';
  grindF.frequency.value = 3200;
  grindF.Q.value = 6;
  const grindG = ctx.createGain();
  grindG.gain.value = 0;
  grind.connect(grindF).connect(grindG).connect(out(0.2));

  // The nearest rival: a buzzier drive that swells and dips in pitch as it passes.
  const rival = ctx.createOscillator();
  rival.type = 'sawtooth';
  const rivalF = ctx.createBiquadFilter();
  rivalF.type = 'lowpass';
  rivalF.frequency.value = 900;
  const rivalG = ctx.createGain();
  rivalG.gain.value = 0;
  rival.connect(rivalF).connect(rivalG).connect(out(0.15));

  [whine, fifth, saw, thrum, thrumLfo, rival].forEach((o) => o.start());
  [wind, grind].forEach((s) => s.start());
  live.push(whine, fifth, saw, thrum, thrumLfo, rival, wind, grind);

  const last = {};
  const gap = (k, s) => {
    const t = now();
    if (t - (last[k] || 0) < s) return false;
    last[k] = t;
    return true;
  };
  const glide = (param, v, k = 0.06) => param.setTargetAtTime(v, now(), k);

  return {
    /**
     * Once a frame. speed in m/s, top is the boosted top speed, near is the closest rival
     * as { gap (metres along the track, + ahead), closing (m/s) } or null.
     */
    frame({ speed, top, boosting, scraping, near, on = true }) {
      const x = Math.min(1.25, speed / Math.max(1, top));
      glide(bus.gain, on ? 0.55 + x * 0.35 : 0, 0.12);
      const base = 95 + x * 210 + (boosting ? 68 : 0);
      glide(whine.frequency, base * 2.02);
      glide(fifth.frequency, base * 3.01);
      glide(saw.frequency, base * 0.5);
      glide(sawF.frequency, 190 + x * 650 + (boosting ? 480 : 0));
      glide(thrum.frequency, 42 + x * 31 + (boosting ? 12 : 0));
      glide(thrumLfo.frequency, 7 + x * 19);
      glide(windF.frequency, 500 + x * 2200);
      glide(windG.gain, on ? x * x * 0.22 + (boosting ? 0.08 : 0) : 0, 0.15);
      glide(grindG.gain, on && scraping ? 0.09 : 0, 0.03);
      glide(grindF.frequency, 2600 + x * 1600);
      if (near && on) {
        const d = Math.abs(near.gap);
        const vol = Math.max(0, 1 - d / 26);
        const doppler = 1 + Math.max(-0.25, Math.min(0.25, (near.gap > 0 ? -1 : 1) * near.closing * 0.006));
        glide(rivalG.gain, vol * vol * 0.07, 0.08);
        glide(rival.frequency, (150 + x * 260) * doppler, 0.05);
      } else glide(rivalG.gain, 0, 0.2);
    },
    countdown(n) {
      tone({ type: 'square', from: 660, dur: 0.16, gain: 0.05, wet: 0.2 });
      tone({ type: 'sine', from: 1320, dur: 0.12, gain: 0.03 });
      if (n === 1) burst({ dur: 0.5, gain: 0.03, freq: 300, sweep: 3, type: 'lowpass' });
    },
    go() {
      if (rec('race-go', { gain: 0.6, wet: 0.3, jitter: 0 })) return;
      tone({ type: 'square', from: 990, dur: 0.38, gain: 0.06, wet: 0.3 });
      tone({ type: 'sine', from: 1980, dur: 0.3, gain: 0.035 });
      burst({ dur: 0.7, gain: 0.09, freq: 260, sweep: 6, type: 'lowpass', attack: 0.02 });
      tone({ type: 'sawtooth', from: 70, to: 220, dur: 0.6, gain: 0.05 });
    },
    lap(final) {
      const notes = final ? [784, 988, 1175, 1568] : [880, 1175];
      notes.forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.22, gain: 0.05, wet: 0.35, delay: i * 0.09 }));
    },
    finish(place) {
      const win = place === 1;
      const notes = win ? [659, 784, 988, 1319, 1568] : [659, 784, 880];
      notes.forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.3, gain: 0.05, wet: 0.45, delay: i * 0.1 }));
      burst({ dur: 1.4, gain: 0.05, freq: 1800, sweep: 0.3, wet: 0.5, delay: 0.1, attack: 0.08 });
    },
    pad() {
      if (rec('boost-pad', { gain: 0.55, wet: 0.2, minGap: 0.4 })) return;
      if (!gap('pad', 0.4)) return;
      tone({ type: 'sawtooth', from: 160, to: 900, dur: 0.45, gain: 0.06, wet: 0.2 });
      burst({ dur: 0.6, gain: 0.12, freq: 600, sweep: 5, q: 1.4, wet: 0.2 });
      tone({ type: 'sine', from: 2400, to: 3600, dur: 0.2, gain: 0.02 });
    },
    scrape() {
      if (rec('rail-scrape', { gain: 0.5, wet: 0.1, minGap: 0.25 })) return;
      if (!gap('scrape', 0.25)) return;
      burst({ dur: 0.22, gain: 0.16, freq: 1400, q: 2, sweep: 0.5 });
      tone({ type: 'square', from: 220, to: 90, dur: 0.12, gain: 0.05 });
      burst({ dur: 0.08, gain: 0.12, freq: 160, type: 'lowpass' });
    },
    bump() {
      if (!gap('bump', 0.3)) return;
      burst({ dur: 0.12, gain: 0.12, freq: 420, q: 1.2 });
      tone({ type: 'sine', from: 130, to: 60, dur: 0.14, gain: 0.1 });
    },
    pass(gained) {
      if (!gap('pass', 0.6)) return;
      burst({ dur: 0.5, gain: 0.07, freq: gained ? 900 : 1600, sweep: gained ? 0.3 : 0.6, q: 1.1, wet: 0.1 });
      if (gained) tone({ type: 'triangle', from: 1175, to: 1400, dur: 0.12, gain: 0.025, delay: 0.1 });
    },
    dispose() {
      const t = now();
      [bus, windG, grindG, rivalG].forEach((g) => g.gain.setTargetAtTime(0, t, 0.05));
      setTimeout(() => {
        live.forEach((n) => {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        });
        [bus, windG, grindG, rivalG].forEach((g) => g.disconnect());
      }, 300);
    },
  };
}
