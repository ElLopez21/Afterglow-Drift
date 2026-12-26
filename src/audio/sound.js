import { load, save } from '../core/storage.js';

/** Music and effects, all synthesised with Web Audio. There are no audio files. */
const BPM = 126;
const MASTER_VOLUME = 0.55;

export const sound = {
  on: load('sound', true),
  ctx: null,
  step: 0,
  next: 0,
  /** Music intensity: 0 calm, 1 driving, 2 full. */ level: 0,
  /** Browsers only allow audio after a click, so call this from one. */
  init() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (this.ctx = new A()),
      comp = c.createDynamicsCompressor();
    this.out = c.createGain();
    this.out.gain.value = this.on ? MASTER_VOLUME : 0;
    this.out.connect(comp);
    comp.connect(c.destination);
    this.duck = c.createGain();
    this.duck.connect(this.out);
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.357;
    const fb = c.createGain();
    fb.gain.value = 0.42;
    this.echo.connect(fb);
    fb.connect(this.echo);
    this.echo.connect(this.duck);
    const n = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.hum = c.createOscillator();
    this.hum.type = 'sawtooth';
    this.humF = c.createBiquadFilter();
    this.humF.frequency.value = 180;
    this.humG = c.createGain();
    this.humG.gain.value = 0;
    this.hum.connect(this.humF);
    this.humF.connect(this.humG);
    this.humG.connect(this.out);
    this.hum.start();
    this.next = c.currentTime + 0.1;
    setInterval(() => this.tick(), 30);
  },
  /** One synth note: oscillator, decay, optional filter sweep. */
  tone(t, f, len, type, vol, dest, cut, f2) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    if (cut) {
      const q = c.createBiquadFilter();
      q.Q.value = 7;
      q.frequency.setValueAtTime(cut, t);
      q.frequency.exponentialRampToValueAtTime(Math.max(90, cut * 0.25), t + len);
      o.connect(q);
      q.connect(g);
    } else o.connect(g);
    g.connect(dest || this.out);
    o.start(t);
    o.stop(t + len + 0.02);
  },
  /** Filtered noise for hats, claps and explosions. */
  hiss(t, len, vol, type, f, dest) {
    const c = this.ctx,
      s = c.createBufferSource(),
      q = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    q.type = type;
    q.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(q);
    q.connect(g);
    g.connect(dest || this.out);
    s.start(t, Math.random() * 0.4);
    s.stop(t + len + 0.02);
  },
  /** Schedule every sixteenth note due in the next moment. */
  tick() {
    const c = this.ctx;
    if (c.state !== 'running') return;
    if (this.next < c.currentTime - 0.2) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.12) {
      this.note(this.step++, this.next);
      this.next += 60 / BPM / 4;
    }
  },
  /** All the music: what plays on sixteenth note `s`. */
  note(s, t) {
    const n = s % 16,
      bar = Math.floor(s / 16) % 8,
      L = this.level,
      hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const root = [38, 38, 41, 36, 38, 38, 34, 33][bar];
    if (L > 0 && n % 4 === 0) {
      this.tone(t, 150, 0.26, 'sine', 0.95, this.out, 0, 42);
      const g = this.duck.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.3, t);
      g.linearRampToValueAtTime(1, t + 0.2);
    }
    if (L > 0 && n % 4 === 2) this.hiss(t, 0.09, 0.2, 'highpass', 8200);
    if (L > 1 && n % 2 === 1) this.hiss(t, 0.035, 0.07, 'highpass', 10000);
    if (L > 0 && (n === 4 || n === 12)) this.hiss(t, 0.16, 0.26, 'bandpass', 1700);
    if ([1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0][n])
      this.tone(
        t,
        hz(root + (n === 11 ? 12 : n === 14 ? 7 : 0)),
        0.17,
        'sawtooth',
        L ? 0.3 : 0.13,
        this.duck,
        L > 1 ? 1100 : 520,
      );
    if ((L !== 0 || n % 4 === 0) && (s * 5) % 8 < 3) {
      const sc = [0, 3, 7, 10, 14, 15];
      const f = hz(root + 36 + sc[(s * 7 + bar * 2) % 6]);
      this.tone(t, f, 0.22, 'square', 0.045, this.echo, 2600);
      this.tone(t, f, 0.14, 'square', 0.05, this.duck, 2200);
    }
    if (n === 0) for (const k of [0, 7, 10, 15]) this.tone(t, hz(root + 24 + k), 1.85, 'triangle', 0.05, this.duck);
  },
  sfx(k) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (k === 'orb') {
      this.tone(t, 880, 0.12, 'sine', 0.2, this.echo);
      this.tone(t + 0.06, 1320, 0.2, 'sine', 0.2);
    }
    if (k === 'phase') {
      this.tone(t, 220, 0.5, 'sawtooth', 0.18, this.echo, 3000, 1400);
    }
    if (k === 'boom') {
      this.hiss(t, 0.8, 0.6, 'lowpass', 900);
      this.tone(t, 300, 0.7, 'sawtooth', 0.35, 0, 1800, 38);
    }
    if (k === 'pop') {
      this.hiss(t, 0.4, 0.25, 'bandpass', 900);
      this.tone(t, 500, 0.4, 'square', 0.1, this.echo, 1500, 80);
    }
    if (k === 'tick') this.tone(t, 587, 0.12, 'square', 0.12, 0, 2400);
    if (k === 'go') {
      this.tone(t, 1174, 0.5, 'square', 0.15, this.echo, 4000);
    }
    if (k === 'win')
      [0, 3, 7, 12, 15].forEach((n, i) =>
        this.tone(t + i * 0.09, 587 * 2 ** (n / 12), 0.4, 'square', 0.1, this.echo, 3500),
      );
  },
  set(on) {
    this.on = on;
    save('sound', on);
    if (this.ctx) this.out.gain.setTargetAtTime(on ? MASTER_VOLUME : 0, this.ctx.currentTime, 0.03);
  },
  /** Match the engine hum to the player's speed. Pass null to silence it. */
  engine(speed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.humG.gain.setTargetAtTime(speed === null ? 0 : 0.07, now, 0.08);
    if (speed === null) return;
    this.hum.frequency.setTargetAtTime(38 + speed * 1.1, now, 0.05);
    this.humF.frequency.setTargetAtTime(140 + speed * 7, now, 0.05);
  },
};
