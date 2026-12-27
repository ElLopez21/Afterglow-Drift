import musicUrl from '../assets/music.mp3';
import voice0 from '../assets/voice-0.mp3';
import voice1 from '../assets/voice-1.mp3';
import voice2 from '../assets/voice-2.mp3';
import { load, save } from '../core/storage.js';

/** The music track, the riders' voices, and effects synthesised with Web Audio. */
const MASTER_VOLUME = 0.55;
/** The song's own quiet lead-in and tail, skipped so it loops without a hole. In seconds. */
const MUSIC_START = 0.3;
const MUSIC_END = 177.9;
/** Volume and brightness by `level`: 0 is muffled, for menus and crashes. 1 and 2 are racing. */
const MIX = [
  { volume: 0.5, cutoff: 750 },
  { volume: 0.85, cutoff: 20000 },
  { volume: 1, cutoff: 20000 },
];
/** How far the music drops while a rider speaks. */
const VOICE_DUCK = 0.3;
const VOICE_VOLUME = 1.7;

/** Loudness from 0 to 1 of whatever an analyser hears, between two of its frequency bins. */
function loudness(analyser, from, to) {
  if (!analyser) return 0;
  const bins = (analyser.bins ??= new Uint8Array(analyser.frequencyBinCount));
  analyser.getByteFrequencyData(bins);
  let total = 0;
  for (let i = from; i < to; i++) total += bins[i];
  return total / (to - from) / 255;
}

export const sound = {
  on: load('sound', true),
  ctx: null,
  /** Music intensity, an index into MIX. */
  level: 0,
  /** One recorded line per rider, in the same order as RIDERS. */
  voices: [],
  speaking: null,
  /** Browsers only allow audio after a click, so call this from one. */
  init() {
    if (this.ctx) {
      if (!document.hidden) this.ctx.resume();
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
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.357;
    const fb = c.createGain();
    fb.gain.value = 0.42;
    this.echo.connect(fb);
    fb.connect(this.echo);
    this.echo.connect(this.out);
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
    this.startMusic();
    this.loadVoices();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) c.suspend();
      else c.resume();
    });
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
  /** Stream the track through a filter and a volume that the game can move. */
  startMusic() {
    const c = this.ctx;
    const music = (this.music = new Audio(musicUrl));
    music.loop = true;
    music.currentTime = MUSIC_START;
    this.musicFilter = c.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = MIX[0].cutoff;
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0;
    this.musicMeter = c.createAnalyser();
    this.musicMeter.fftSize = 1024;
    this.musicMeter.smoothingTimeConstant = 0.5;
    const source = c.createMediaElementSource(music);
    source.connect(this.musicMeter);
    source.connect(this.musicFilter);
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.out);
    music.play().catch((error) => console.warn('The music could not start.', error));
  },
  async loadVoices() {
    this.voiceMeter = this.ctx.createAnalyser();
    this.voiceMeter.fftSize = 512;
    this.voiceMeter.smoothingTimeConstant = 0.2;
    this.voiceMeter.connect(this.out);
    await Promise.all(
      [voice0, voice1, voice2].map(async (url, index) => {
        try {
          const data = await (await fetch(url)).arrayBuffer();
          this.voices[index] = await this.ctx.decodeAudioData(data);
        } catch (error) {
          console.warn('A voice line could not load.', error);
        }
      }),
    );
  },
  /** Say a rider's line. Returns how long it lasts in seconds, or 0 if it is not ready. */
  say(index) {
    const buffer = this.voices[index];
    if (!buffer) return 0;
    this.hush();
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    gain.gain.value = VOICE_VOLUME;
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(this.voiceMeter);
    source.onended = () => {
      if (this.speaking === source) this.speaking = null;
    };
    source.start(this.ctx.currentTime + 0.12);
    this.speaking = source;
    return buffer.duration;
  },
  /** Cut a line short. */
  hush() {
    this.speaking?.stop();
    this.speaking = null;
  },
  /** Freeze or continue a line, along with the game. */
  holdVoice(held) {
    if (this.speaking) this.speaking.playbackRate.value = held ? 0 : 1;
  },
  /** How loud the current line is right now, so her mouth can follow it. Null when nobody is speaking. */
  mouth() {
    return this.speaking && this.on ? loudness(this.voiceMeter, 2, 40) : null;
  },
  /** The bass in the music right now, so the city can pulse with it. Null when there is no music. */
  bass() {
    return this.music && !this.music.paused && this.on ? loudness(this.musicMeter, 1, 4) : null;
  },
  /** Ease the music towards the current level. Call every frame. */
  update() {
    if (!this.music) return;
    if (this.music.currentTime > MUSIC_END) this.music.currentTime = MUSIC_START;
    const { volume, cutoff } = MIX[this.level];
    const now = this.ctx.currentTime;
    const talking = this.speaking?.playbackRate.value > 0;
    this.musicGain.gain.setTargetAtTime(volume * (talking ? VOICE_DUCK : 1), now, talking ? 0.05 : 0.25);
    this.musicFilter.frequency.setTargetAtTime(cutoff, now, 0.15);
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
    if (k === 'undertow') {
      this.hiss(t, 1.1, 0.5, 'lowpass', 1400);
      this.tone(t, 520, 1, 'sine', 0.35, this.echo, 0, 60);
    }
    if (k === 'lullaby')
      [19, 15, 12, 7, 3].forEach((n, i) =>
        this.tone(t + i * 0.13, 587 * 2 ** (n / 12), 0.6, 'triangle', 0.16, this.echo),
      );
    if (k === 'threadcutter') {
      this.hiss(t, 0.12, 0.4, 'highpass', 5200);
      this.hiss(t + 0.13, 0.5, 0.4, 'highpass', 3800);
      this.tone(t, 180, 0.7, 'sawtooth', 0.25, this.echo, 3200, 1500);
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
