/*
 * Gunshots, impacts and armor use recorded CC0 samples from /sounds (see
 * public/models/LICENSES.md), layered over a light synth body. Until a sample
 * has loaded, or if it can't, the synth voice plays on its own.
 * Everything runs through one bus: a master gain, then a compressor so twenty
 * overlapping shots don't clip, plus a short synthetic room reverb that gunshots
 * send into, which gives them a tail instead of a dry beep.
 */
const SAMPLES = [
  'gun-rifle',
  'gun-smg',
  'gun-heavy',
  'gun-lance',
  'gun-sidearm',
  'gun-shotgun',
  'gun-blaster',
  'gun-fusion',
  'fusion-charge',
  'laser-tick',
  'blast',
  'armor-hit',
  'armor-break',
  // Dec 10 sound redo: real recorded bodies, deaths, casings (scripts/sound/build.py).
  'flesh-hit-1',
  'flesh-hit-2',
  'flesh-hit-3',
  'crit-hit',
  'enemy-death',
  'shell-casing-1',
  'shell-casing-2',
  'shell-casing-3',
  'shell-shotgun',
  'ricochet',
];

export default class Sfx {
  constructor() {
    this.ctx = null;
    this.lastHit = 0;
    this.lastEnemyShot = 0;
    this.buffers = {};
    this.loading = false;
    this.last = {};
  }

  /** Fetches and decodes the recorded sounds once, in the background. */
  loadSamples(ctx) {
    if (this.loading || typeof fetch === 'undefined') return;
    this.loading = true;
    const load = (name) => {
      fetch(`/sounds/${name}.mp3`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? new Promise((resolve, reject) => ctx.decodeAudioData(buf, resolve, reject)) : null))
        .then((audio) => {
          if (audio) this.buffers[name] = audio;
        })
        .catch(() => {});
    };
    SAMPLES.forEach(load);
    // Recorded versions of the synthesized mode sounds (space, race, dash, deck) load only
    // when public/sounds/extra.json lists them, so missing files cost no requests.
    fetch('/sounds/extra.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((names) => (Array.isArray(names) ? names : []).filter((n) => /^[a-z0-9-]+$/.test(n)).forEach(load))
      .catch(() => {});
  }

  /** Plays a recorded sample. Returns false if it isn't loaded yet, so the caller can fall back. */
  sample(name, { gain = 0.5, rate = 1, jitter = 0.05, wet = 0.3, delay = 0, minGap = 0 } = {}) {
    const ctx = this.ensure();
    const buf = this.buffers[name];
    if (!ctx || !buf) return false;
    if (minGap && ctx.currentTime - (this.last[name] || 0) < minGap) return true;
    this.last[name] = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 - jitter + Math.random() * jitter * 2);
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(amp).connect(this.out(wet));
    src.start(ctx.currentTime + delay);
    return true;
  }

  ensure() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.ctx = new Ctx();
        this.buildBus(this.ctx);
        this.loadSamples(this.ctx);
        // Phones start audio suspended until a touch. Modes with looping sounds (deck hum,
        // race turbine, ship engine) are created before any tap, so wake on the first one.
        const wake = () => {
          if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        };
        ['pointerdown', 'touchend', 'keydown'].forEach((t) => window.addEventListener(t, wake, { capture: true, passive: true }));
      } catch {
        this.ctx = null;
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  buildBus(ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 6;
    comp.attack.value = 0.002;
    comp.release.value = 0.14;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp);

    // A short, dark room: decaying noise as an impulse response.
    try {
      const len = Math.floor(ctx.sampleRate * 0.7);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch += 1) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = ir;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 2400;
      this.reverbIn = ctx.createGain();
      this.reverbIn.gain.value = 0.32;
      this.reverbIn.connect(this.reverb).connect(tone).connect(this.master);
    } catch {
      this.reverbIn = null;
    }

    const len = Math.floor(ctx.sampleRate * 1);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  }

  out(wet = 0) {
    if (wet > 0 && this.reverbIn) {
      const split = this.ctx.createGain();
      split.connect(this.master);
      const send = this.ctx.createGain();
      send.gain.value = wet;
      split.connect(send).connect(this.reverbIn);
      return split;
    }
    return this.master;
  }

  blip({ from = 440, to = 220, dur = 0.12, type = 'square', gain = 0.05, delay = 0, wet = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + dur);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(amp).connect(this.out(wet));
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** Filtered noise burst. attack in seconds; the rest decays exponentially. */
  noise({ dur = 0.08, gain = 0.05, freq = 1800, q = 0.8, type = 'bandpass', delay = 0, attack = 0.002, wet = 0, sweep = 0 }) {
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), now + dur);
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(amp).connect(this.out(wet));
    const offset = Math.random() * 0.5;
    src.start(now, offset);
    src.stop(now + dur + 0.03);
  }

  /**
   * A gunshot in four layers: a sharp transient click, the crack (bright noise),
   * the body (a pitched thump you feel), and a tail that rings into the room.
   * Every shot is detuned a little so automatic fire doesn't sound like one sample.
   */
  gunshot({ click = 0.05, crack = 0.09, crackFreq = 2600, crackDur = 0.07, body = 0.12, bodyFrom = 170, bodyTo = 48, bodyDur = 0.13, tail = 0.05, tailDur = 0.32, tailFreq = 900, wet = 0.5, mech = 0 }) {
    const v = 0.94 + Math.random() * 0.12;
    this.noise({ dur: 0.012, gain: click, freq: 6000, q: 0.5, type: 'highpass', attack: 0.0008 });
    this.noise({ dur: crackDur, gain: crack, freq: crackFreq * v, q: 0.7, type: 'bandpass', sweep: 0.45, wet: wet * 0.5 });
    this.blip({ from: bodyFrom * v, to: bodyTo, dur: bodyDur, type: 'sine', gain: body });
    this.blip({ from: bodyFrom * 1.5 * v, to: bodyTo * 1.2, dur: bodyDur * 0.7, type: 'triangle', gain: body * 0.35 });
    this.noise({ dur: tailDur, gain: tail, freq: tailFreq, q: 0.4, type: 'lowpass', attack: 0.004, wet, sweep: 0.4, delay: 0.01 });
    if (mech) this.blip({ from: 2400 * v, to: 1800, dur: 0.025, type: 'square', gain: mech, delay: 0.035 });
  }

  titanStep(frame) {
    const voices = {
      cairn: [86, 39, 0.16, 460, 0.13],
      silt: [141, 65, 0.075, 1450, 0.058],
      vesper: [117, 51, 0.115, 920, 0.083],
      kiln: [101, 43, 0.14, 650, 0.115],
    };
    const [from, to, dur, freq, gain] = voices[frame] || voices.cairn;
    if (this.sample('titan-step-' + frame, { gain: 0.34, wet: 0.08 })) return;
    this.blip({ from, to, dur, gain, type: 'sine' });
    this.noise({ dur: dur * 0.8, gain: gain * 0.55, freq, q: 0.9, sweep: 0.54, wet: 0.08 });
    this.noise({ dur: 0.042, gain: gain * 0.24, freq: freq * 2, q: 1.5, delay: 0.027 });
  }

  titanVent() {
    this.noise({ dur: 0.48, gain: 0.064, freq: 1100, q: 0.6, sweep: 0.32, attack: 0.014 });
    this.blip({ from: 125, to: 53, dur: 0.24, gain: 0.073, type: 'sine' });
  }

  titanCannon(shape) {
    const heavy = shape !== 'heavy';
    const rate = shape === 'lance' ? 0.73 : heavy ? 0.86 : 1.08;
    if (this.sample('titan-cannon', { gain: 0.55, rate, jitter: 0.025, wet: 0.07 })) return;
    this.gunshot({
      click: 0.022, crack: 0.105, crackFreq: 1450, crackDur: 0.055,
      body: 0.19, bodyFrom: heavy ? 115 : 140, bodyTo: 44,
      bodyDur: heavy ? 0.17 : 0.105, tail: 0.037, tailDur: 0.21, tailFreq: 620, wet: 0.13,
    });
  }

  /** Each gun has its own recorded voice, with a light synth body under it for weight. */
  /** Brass hitting the floor a beat after a kinetic shot; energy guns eject nothing. */
  casing(shape) {
    if (shape === 'shotgun') {
      this.sample('shell-shotgun', { gain: 0.16, wet: 0.05, jitter: 0.06, delay: 0.42 + Math.random() * 0.1, minGap: 0.3 });
      return;
    }
    if (!['rifle', 'smg', 'heavy', 'sidearm'].includes(shape)) return;
    const n = 1 + Math.floor(Math.random() * 3);
    this.sample(`shell-casing-${n}`, { gain: 0.11 + Math.random() * 0.05, wet: 0.04, jitter: 0.08, delay: 0.28 + Math.random() * 0.18, minGap: 0.11 });
  }

  shoot(shape = 'rifle') {
    // Layer a short mechanical transient under the distinct recorded weapon voices.
    const heavy = shape === 'heavy' || shape === 'shotgun' || shape === 'lance';
    this.sample(heavy ? 'suno-weapon-blast' : 'suno-weapon-crack', {
      gain: heavy ? 0.18 : 0.11, rate: shape === 'smg' ? 1.25 : shape === 'laser' ? 1.39 : 1,
      wet: 0.025, minGap: shape === 'fusion' || shape === 'laser' ? 0.12 : 0,
    });
    const v = 0.94 + Math.random() * 0.12;
    this.casing(shape);
    if (shape === 'shotgun') {
      // Recorded layers (real 20-gauge blast, energy punch, sub) carry the whole sound.
      if (this.sample('gun-shotgun', { gain: 0.74 + Math.random() * 0.08, wet: 0.1, rate: 1, jitter: 0.04 })) return;
      this.shoot('heavy');
      return;
    }
    if (shape === 'blaster') {
      if (this.sample('gun-blaster', { gain: 0.5 + Math.random() * 0.06, wet: 0.12, rate: 1, jitter: 0.045 })) return;
      this.blip({ from: 1200 * v, to: 140, dur: 0.2, type: 'sawtooth', gain: 0.05, wet: 0.4 });
      this.blip({ from: 160, to: 50, dur: 0.18, type: 'sine', gain: 0.12 });
      return;
    }
    if (shape === 'fusion') {
      // A five-bolt burst: the full recorded zap once, light synth snaps for the rest.
      if (this.sample('gun-fusion', { gain: 0.52, wet: 0.09, rate: 1, jitter: 0.04, minGap: 0.2 })) return;
      this.blip({ from: 2200 * v, to: 500, dur: 0.08, type: 'sawtooth', gain: 0.035, wet: 0.3 });
      return;
    }
    if (shape === 'laser') {
      if (!this.sample('laser-tick', { gain: 0.17, wet: 0.05, rate: 0.79, jitter: 0.037, minGap: 0.09 })) {
        this.blip({ from: 3200 * v, to: 2400, dur: 0.03, type: 'sine', gain: 0.012 });
      }
      return;
    }
    const recorded = { rifle: 'gun-rifle', smg: 'gun-smg', heavy: 'gun-heavy', lance: 'gun-lance', sidearm: 'gun-sidearm' }[shape];
    const mix = {
      rifle: [0.56, 1, 0.08],
      smg: [0.5, 1, 0.05],
      heavy: [0.72, 1, 0.12],
      lance: [0.6, 1, 0.1],
      sidearm: [0.55, 1, 0.05],
    };
    if (recorded) {
      const [gain, rate, wet] = mix[shape];
      // Each shot varies a little in pitch and level so bursts don't sound looped.
      if (this.sample(recorded, { gain: gain * (0.9 + Math.random() * 0.2), rate, wet, jitter: 0.045 })) return;
    }
    if (shape === 'smg') {
      this.gunshot({ click: 0.04, crack: 0.07, crackFreq: 3200, crackDur: 0.045, body: 0.07, bodyFrom: 220, bodyTo: 70, bodyDur: 0.07, tail: 0.03, tailDur: 0.18, tailFreq: 1300, wet: 0.35, mech: 0.012 });
    } else if (shape === 'heavy') {
      // A scatter cannon: big low boom, long rolling tail.
      this.gunshot({ click: 0.07, crack: 0.12, crackFreq: 1500, crackDur: 0.12, body: 0.2, bodyFrom: 120, bodyTo: 32, bodyDur: 0.24, tail: 0.09, tailDur: 0.6, tailFreq: 600, wet: 0.7 });
      this.blip({ from: 600, to: 300, dur: 0.05, type: 'square', gain: 0.02, delay: 0.32 });
      this.noise({ dur: 0.06, gain: 0.03, freq: 2200, q: 2, delay: 0.36 });
    } else if (shape === 'lance') {
      // Energy rail: a charged zap with a falling whine and a bright hiss.
      const v = 0.96 + Math.random() * 0.08;
      this.blip({ from: 2600 * v, to: 380, dur: 0.22, type: 'sawtooth', gain: 0.045, wet: 0.4 });
      this.blip({ from: 1300 * v, to: 190, dur: 0.26, type: 'square', gain: 0.025 });
      this.blip({ from: 90, to: 40, dur: 0.18, type: 'sine', gain: 0.16 });
      this.noise({ dur: 0.16, gain: 0.05, freq: 5200, q: 1.2, sweep: 0.3, wet: 0.5 });
    } else if (shape === 'sidearm') {
      // Pistol: snappy and dry, a higher crack and a short body.
      this.gunshot({ click: 0.06, crack: 0.1, crackFreq: 3600, crackDur: 0.05, body: 0.1, bodyFrom: 260, bodyTo: 80, bodyDur: 0.08, tail: 0.035, tailDur: 0.22, tailFreq: 1500, wet: 0.4, mech: 0.018 });
    } else {
      this.gunshot({});
    }
  }

  /** Enemy fire, quieter with distance so you can hear where it came from. */
  enemyShot(kind = 'orb', dist = 20) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.currentTime - this.lastEnemyShot < 0.05) return;
    this.lastEnemyShot = ctx.currentTime;
    const g = Math.max(0.15, Math.min(1, 12 / Math.max(4, dist)));
    if (kind === 'lance') {
      this.blip({ from: 1800, to: 260, dur: 0.3, type: 'sawtooth', gain: 0.04 * g, wet: 0.5 });
    } else if (kind === 'spread' || kind === 'boss') {
      this.blip({ from: 300, to: 90, dur: 0.18, type: 'square', gain: 0.03 * g, wet: 0.4 });
      this.noise({ dur: 0.12, gain: 0.03 * g, freq: 900, q: 0.8, wet: 0.4 });
    } else {
      this.blip({ from: 900, to: 300, dur: 0.12, type: 'triangle', gain: 0.03 * g, wet: 0.4 });
      this.noise({ dur: 0.06, gain: 0.02 * g, freq: 2200, q: 1 });
    }
  }

  /** The laser's steady hum while the beam is on. */
  beam(on) {
    if (!on) {
      if (this.beamNodes && this.ctx) {
        const { osc, osc2, amp } = this.beamNodes;
        const now = this.ctx.currentTime;
        amp.gain.cancelScheduledValues(now);
        amp.gain.setValueAtTime(amp.gain.value, now);
        amp.gain.linearRampToValueAtTime(0, now + 0.08);
        osc.stop(now + 0.1);
        osc2.stop(now + 0.1);
      }
      this.beamNodes = null;
      return;
    }
    if (this.beamNodes) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 220;
    osc2.type = 'sine';
    osc2.frequency.value = 441;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    lp.Q.value = 4;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(0.035, now + 0.06);
    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(amp).connect(this.out(0.2));
    osc.start(now);
    osc2.start(now);
    this.beamNodes = { osc, osc2, amp };
  }

  fusionCharge() {
    if (!this.sample('fusion-charge', { gain: 0.35, wet: 0.3, rate: 1.6, jitter: 0.02 })) {
      this.blip({ from: 200, to: 1400, dur: 0.5, type: 'sawtooth', gain: 0.025 });
    }
  }

  blast() {
    if (!this.sample('blast', { gain: 0.45, wet: 0.5, minGap: 0.06 })) {
      this.noise({ dur: 0.3, gain: 0.07, freq: 500, q: 0.5, type: 'lowpass', wet: 0.5 });
      this.blip({ from: 110, to: 35, dur: 0.25, type: 'sine', gain: 0.12 });
    }
  }

  armorHit() {
    if (Math.random() < 0.18) this.sample('ricochet', { gain: 0.14, wet: 0.3, jitter: 0.12, delay: 0.02, minGap: 0.4 });
    if (!this.sample('armor-hit', { gain: 0.34, wet: 0.15, minGap: 0.07, jitter: 0.1 })) {
      this.blip({ from: 2600, to: 2100, dur: 0.05, type: 'triangle', gain: 0.03 });
    }
  }

  armorBreak() {
    if (!this.sample('armor-break', { gain: 0.6, wet: 0.5 })) {
      this.noise({ dur: 0.35, gain: 0.08, freq: 3000, q: 0.6, sweep: 0.3, wet: 0.5 });
    }
    this.blip({ from: 300, to: 60, dur: 0.4, type: 'sawtooth', gain: 0.05, wet: 0.4 });
  }

  dryFire() {
    this.blip({ from: 2200, to: 1900, dur: 0.02, type: 'square', gain: 0.03 });
  }

  swap() {
    this.noise({ dur: 0.08, gain: 0.03, freq: 1600, q: 1.2 });
    this.blip({ from: 900, to: 1300, dur: 0.04, type: 'square', gain: 0.02, delay: 0.12 });
  }

  levelUp() {
    [523, 659, 784, 1047].forEach((f, i) => this.blip({ from: f, to: f * 1.01, dur: 0.3, type: 'triangle', gain: 0.05, delay: i * 0.12, wet: 0.5 }));
  }

  jump() {
    this.noise({ dur: 0.075, gain: 0.052, freq: 570, q: 0.48, type: 'lowpass' });
    this.noise({ dur: 0.095, gain: 0.032, freq: 1550, q: 0.64, delay: 0.018 });
  }

  land(speed = 5) {
    const weight = Math.min(1, speed / 12);
    this.noise({ dur: 0.105, gain: 0.04 + weight * 0.045, freq: 420, q: 0.5, type: 'lowpass' });
    this.noise({ dur: 0.047, gain: weight * 0.034, freq: 1380, q: 0.73, delay: 0.014 });
    this.blip({ from: 83, to: 39, dur: 0.11, type: 'sine', gain: weight * 0.072 });
  }

  slide() {
    this.noise({ dur: 0.45, gain: 0.04, freq: 700, q: 0.4 });
  }

  hit(crit = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.currentTime - this.lastHit < 0.03) return;
    this.lastHit = ctx.currentTime;
    // The recorded impact on the body, then the light hit-marker tick on top.
    if (crit) this.sample('crit-hit', { gain: 0.4, wet: 0.08, jitter: 0.06 });
    else this.sample(`flesh-hit-${1 + Math.floor(Math.random() * 3)}`, { gain: 0.26 + Math.random() * 0.06, wet: 0.05, jitter: 0.08 });
    if (crit) this.blip({ from: 1500, to: 1100, dur: 0.06, type: 'triangle', gain: 0.05 });
    else this.blip({ from: 920, to: 620, dur: 0.05, type: 'triangle', gain: 0.04 });
  }

  kill() {
    if (this.sample('enemy-death', { gain: 0.5, wet: 0.18, jitter: 0.07, minGap: 0.08 })) return;
    this.blip({ from: 320, to: 70, dur: 0.26, type: 'sawtooth', gain: 0.055 });
  }

  hurt() {
    this.blip({ from: 170, to: 55, dur: 0.3, type: 'sine', gain: 0.09 });
  }

  block() {
    this.blip({ from: 1200, to: 1800, dur: 0.07, type: 'sine', gain: 0.03 });
  }

  reload() {
    // Mag out, mag in, then the bolt.
    this.noise({ dur: 0.06, gain: 0.04, freq: 1400, q: 1.5 });
    this.blip({ from: 520, to: 380, dur: 0.05, type: 'square', gain: 0.02, delay: 0.18 });
    this.noise({ dur: 0.05, gain: 0.05, freq: 2400, q: 2, delay: 0.32 });
  }

  dash() {
    this.blip({ from: 260, to: 900, dur: 0.16, type: 'sine', gain: 0.06 });
  }

  ability() {
    this.blip({ from: 220, to: 880, dur: 0.35, type: 'sawtooth', gain: 0.045 });
    this.blip({ from: 330, to: 1320, dur: 0.35, type: 'sine', gain: 0.04, delay: 0.05 });
  }

  nova() {
    this.blip({ from: 900, to: 60, dur: 0.6, type: 'sawtooth', gain: 0.07 });
  }

  pickup() {
    this.blip({ from: 700, to: 900, dur: 0.06, type: 'sine', gain: 0.045 });
    this.blip({ from: 1050, to: 1400, dur: 0.08, type: 'sine', gain: 0.04, delay: 0.06 });
  }

  combo() {
    this.blip({ from: 880, to: 1760, dur: 0.12, type: 'triangle', gain: 0.04 });
  }

  charge() {
    this.blip({ from: 180, to: 720, dur: 0.9, type: 'sine', gain: 0.03 });
  }

  waveStart() {
    this.blip({ from: 110, to: 220, dur: 0.5, type: 'triangle', gain: 0.06 });
  }

  waveClear() {
    this.blip({ from: 440, to: 660, dur: 0.14, type: 'triangle', gain: 0.05 });
    this.blip({ from: 660, to: 990, dur: 0.22, type: 'triangle', gain: 0.05, delay: 0.12 });
  }

  boss() {
    this.blip({ from: 95, to: 42, dur: 1.1, type: 'sawtooth', gain: 0.08 });
  }

  /* ---------- gadgets ---------- */

  grenadeThrow() {
    this.noise({ dur: 0.12, gain: 0.035, freq: 1200, q: 0.6, sweep: 2.2 });
    this.blip({ from: 900, to: 1500, dur: 0.05, type: 'triangle', gain: 0.018, delay: 0.02 });
  }

  grenadeBounce() {
    this.blip({ from: 1800, to: 1200, dur: 0.04, type: 'triangle', gain: 0.025 });
  }

  grenadeBlast(type = 'frag') {
    if (type === 'cryo') {
      this.noise({ dur: 0.5, gain: 0.07, freq: 5200, q: 0.4, type: 'highpass', wet: 0.6, sweep: 0.4 });
      this.blip({ from: 2400, to: 600, dur: 0.45, type: 'sine', gain: 0.035, wet: 0.5 });
      return;
    }
    if (!this.sample('blast', { gain: type === 'plasma' ? 0.7 : 0.6, rate: type === 'plasma' ? 0.75 : type === 'void' ? 0.6 : 0.9, wet: 0.6 })) {
      this.noise({ dur: 0.45, gain: 0.09, freq: 420, q: 0.5, type: 'lowpass', wet: 0.6 });
    }
    this.blip({ from: 140, to: 30, dur: 0.5, type: 'sine', gain: 0.16, wet: 0.3 });
    if (type === 'plasma') this.blip({ from: 600, to: 90, dur: 0.35, type: 'sawtooth', gain: 0.04, wet: 0.5 });
  }

  voidWell() {
    this.blip({ from: 60, to: 180, dur: 2, type: 'sawtooth', gain: 0.04, wet: 0.6 });
    this.blip({ from: 90, to: 260, dur: 2, type: 'sine', gain: 0.06, wet: 0.4 });
  }

  wireArm(armed) {
    this.blip({ from: armed ? 700 : 520, to: armed ? 1400 : 640, dur: 0.12, type: 'square', gain: 0.025 });
    if (armed) this.noise({ dur: 0.3, gain: 0.03, freq: 3400, q: 2, wet: 0.3 });
  }

  disintegrate() {
    this.noise({ dur: 0.35, gain: 0.06, freq: 4200, q: 1.2, sweep: 0.25, wet: 0.4 });
    this.blip({ from: 1600, to: 120, dur: 0.3, type: 'sawtooth', gain: 0.035, wet: 0.4 });
  }

  /** A rift opening: a low pull and a hiss, deeper for a boss. */
  rift(heavy = false) {
    this.blip({ from: heavy ? 70 : 140, to: heavy ? 28 : 55, dur: heavy ? 1.4 : 0.7, type: 'sine', gain: heavy ? 0.16 : 0.07, wet: 0.6 });
    this.noise({ dur: heavy ? 1.2 : 0.6, gain: heavy ? 0.06 : 0.035, freq: 600, q: 0.6, type: 'bandpass', attack: 0.25, wet: 0.6, sweep: 0.3 });
  }

  /** A hazard shard landing. */
  strike() {
    this.blip({ from: 220, to: 40, dur: 0.45, type: 'triangle', gain: 0.12, wet: 0.4 });
    this.noise({ dur: 0.35, gain: 0.09, freq: 1400, q: 0.5, type: 'lowpass', wet: 0.5 });
  }

  beaconPulse() {
    this.blip({ from: 80, to: 40, dur: 1.4, type: 'sine', gain: 0.2, wet: 0.7 });
    this.blip({ from: 400, to: 1600, dur: 0.6, type: 'triangle', gain: 0.05, wet: 0.7 });
    this.noise({ dur: 1, gain: 0.06, freq: 900, q: 0.4, type: 'lowpass', wet: 0.8 });
  }

  dispose() {
    this.beam(false);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.reverbIn = null;
    }
  }
}
