/** Every sound is made on the spot. Nothing to download, and silent until you ask. */
import { keep } from '../env';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export class Sound {
  on = keep.get('sound', false);
  private c: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private loops: Record<string, GainNode> = {};
  private strings = new Map<number, AudioBuffer>();
  private beat = 0;
  private bar = 0;
  private timer = 0;
  private window: AudioNode | null = null;
  private next = { bird: 2, cricket: 1, left: 0 };
  radio = false;

  /** Browsers only allow sound after a click. */
  wake() {
    if (!this.on && !this.radio) return false;
    if (!this.c) {
      const c = (this.c = new AudioContext()),
        squash = c.createDynamicsCompressor();
      this.out = c.createGain();
      this.out.gain.value = 0.7;
      this.out.connect(squash).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.c.state === 'suspended') void this.c.resume();
    return true;
  }
  set(on: boolean) {
    this.on = on;
    keep.set('sound', on);
    if (on) {
      this.wake();
      this.tap();
    } else {
      this.radio = false;
      clearInterval(this.timer);
      for (const g of Object.values(this.loops)) g.gain.value = 0;
    }
  }

  private env(peak: number, up: number, down: number, at = 0, to: AudioNode = this.out) {
    const c = this.c!,
      g = c.createGain(),
      t = c.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, t + up + down);
    g.connect(to);
    return g;
  }
  private tone(type: OscillatorType, from: number, to: number, len: number, peak: number, at = 0, up = 0.004, dest?: AudioNode) {
    const c = this.c!,
      o = c.createOscillator(),
      t = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    o.connect(this.env(peak, up, len, at, dest));
    o.start(t);
    o.stop(t + len + up + 0.05);
    return o;
  }
  private hiss(kind: BiquadFilterType, freq: number, q: number, len: number, peak: number, at = 0, up = 0.002, to = freq) {
    const c = this.c!,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      t = c.currentTime + at;
    s.buffer = this.noise;
    s.loop = true;
    f.type = kind;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len + up);
    s.connect(f).connect(this.env(peak, up, len, at));
    s.start(t, rnd(0, 1.5));
    s.stop(t + len + up + 0.05);
  }

  tap() {
    if (this.wake()) {
      this.tone('sine', 520, 210, 0.07, 0.16);
      this.hiss('bandpass', 2400, 1, 0.02, 0.05);
    }
  }
  pop() {
    if (this.wake()) this.tone('sine', 260, 620, 0.09, 0.16);
  }
  key() {
    if (this.wake()) {
      this.hiss('bandpass', rnd(2200, 3600), 1.4, 0.022, 0.16);
      this.tone('sine', rnd(170, 230), 90, 0.04, 0.12);
    }
  }
  whoosh() {
    if (this.wake()) this.hiss('bandpass', 260, 0.7, 0.5, 0.035, 0, 0.18, 900);
  }
  /** A plucked string. */
  pluck(freq: number, hard = 1) {
    if (!this.wake()) return;
    const c = this.c!;
    let b = this.strings.get(freq);
    if (!b) {
      const sr = c.sampleRate,
        n = Math.floor(sr * 1.6),
        p = Math.round(sr / freq);
      b = c.createBuffer(1, n, sr);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = i < p ? Math.random() * 2 - 1 : 0.4985 * (d[i - p]! + (d[i - p + 1] ?? 0));
      this.strings.set(freq, b);
    }
    const s = c.createBufferSource(),
      g = c.createGain(),
      f = c.createBiquadFilter();
    s.buffer = b;
    f.type = 'lowpass';
    f.frequency.value = 1800 + 2200 * hard;
    g.gain.value = 0.11 * hard;
    s.connect(f).connect(g).connect(this.out);
    s.start();
  }
  flap() {
    if (this.wake()) for (let i = 0; i < 3; i++) this.hiss('bandpass', rnd(1500, 2400), 2.5, 0.018, 0.09, i * 0.045);
  }
  purr() {
    if (!this.wake()) return;
    const c = this.c!,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      l = c.createOscillator(),
      lg = c.createGain();
    s.buffer = this.noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 210;
    l.frequency.value = 25;
    lg.gain.value = 0.16;
    l.connect(lg).connect(g.gain);
    g.gain.value = 0.16;
    s.connect(f)
      .connect(g)
      .connect(this.env(1.5, 0.15, 1.9));
    s.start();
    l.start();
    s.stop(c.currentTime + 2.2);
    l.stop(c.currentTime + 2.2);
  }
  meow(p = 1) {
    if (!this.wake()) return;
    const c = this.c!,
      t = c.currentTime,
      o = c.createOscillator(),
      f = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(430 * p, t);
    o.frequency.linearRampToValueAtTime(690 * p, t + 0.16);
    o.frequency.linearRampToValueAtTime(470 * p, t + 0.55);
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(1900, t + 0.2);
    f.frequency.linearRampToValueAtTime(800, t + 0.55);
    o.connect(f).connect(this.env(0.22, 0.06, 0.5));
    o.start(t);
    o.stop(t + 0.65);
  }
  squeak() {
    if (this.wake()) {
      this.tone('sine', 900, 1500, 0.07, 0.14);
      this.tone('sine', 1500, 980, 0.1, 0.12, 0.08);
    }
  }
  paper() {
    if (this.wake()) {
      this.hiss('highpass', 1800, 0.6, 0.3, 0.09, 0, 0.05, 5200);
    }
  }
  printer(len: number) {
    if (this.wake())
      for (let i = 0; i < len / 0.17; i++) {
        this.tone('square', 96 + (i % 2) * 22, 90, 0.1, 0.018, i * 0.17);
        this.hiss('bandpass', 1250 + (i % 3) * 260, 3, 0.09, 0.05, i * 0.17);
      }
  }
  knock() {
    if (this.wake()) {
      this.tone('triangle', 330, 150, 0.07, 0.34);
      this.hiss('bandpass', 1500, 1.4, 0.03, 0.22);
    }
  }
  bounce(k = 1) {
    if (this.wake()) this.tone('triangle', 190, 90, 0.07, 0.16 * k);
  }
  glass() {
    if (this.wake()) {
      this.hiss('highpass', 3200, 0.7, 0.16, 0.26);
      for (let i = 0; i < 14; i++) {
        const f = rnd(2100, 6800);
        this.tone('sine', f, f * 0.98, rnd(0.12, 0.5), 0.035, rnd(0, 0.38));
      }
    }
  }
  thunder() {
    if (this.wake()) {
      this.hiss('lowpass', 420, 0.5, 2.6, 0.5, 0.5, 0.08, 60);
      this.hiss('lowpass', 900, 0.5, 0.5, 0.22, 0.45, 0.03, 200);
    }
  }
  click() {
    if (this.wake()) {
      this.hiss('bandpass', 2900, 2, 0.012, 0.22);
      this.hiss('bandpass', 1700, 2, 0.012, 0.16, 0.045);
    }
  }
  add() {
    if (this.wake()) {
      this.tone('triangle', 520, 520, 0.08, 0.1);
      this.tone('triangle', 780, 780, 0.12, 0.1, 0.07);
    }
  }
  sip() {
    if (this.wake()) {
      this.hiss('bandpass', 900, 4, 0.3, 0.09, 0, 0.1, 2100);
      this.tone('sine', 300, 190, 0.1, 0.08, 0.42);
    }
  }
  hop() {
    if (this.wake()) this.tone('square', 260, 540, 0.11, 0.035);
  }
  lose() {
    if (this.wake()) {
      this.tone('square', 300, 80, 0.4, 0.05);
    }
  }
  secret() {
    if (this.wake())
      [523, 659, 784, 1047, 1319].forEach((f, i) => {
        this.tone('triangle', f, f, 0.5, 0.09, i * 0.085);
        this.tone('sine', f * 2, f * 2, 0.3, 0.02, i * 0.085);
      });
  }

  /** Home when nothing happens: a little air, birds by day and crickets after dark. Soft, and from the window side. */
  home(dt: number, night: number, wet: number) {
    const quiet = this.on && !!this.c && !this.radio;
    this.loop('air', quiet ? 1 : 0);
    if (!quiet || wet > 0.4) return;
    const c = this.c!,
      n = this.next;
    if (!this.window) {
      const f = c.createBiquadFilter(),
        side = c.createStereoPanner();
      f.type = 'lowpass';
      f.frequency.value = 5200;
      side.pan.value = -0.45;
      f.connect(side).connect(this.out);
      this.window = f;
    }
    const to = this.window;
    if (night > 0.5) {
      if ((n.cricket -= dt) > 0) return;
      if (--n.left < 0) n.left = Math.round(rnd(5, 11));
      n.cricket = n.left ? rnd(0.56, 0.62) : rnd(1.6, 4);
      for (let i = 0; i < 3; i++) this.tone('sine', 4350, 4300, 0.022, 0.022, i * 0.042, 0.007, to);
    } else if ((n.bird -= dt) < 0) {
      n.bird = rnd(4, 10);
      const who = Math.random();
      if (who < 0.3) {
        // A koel, calling a little higher every time
        const times = Math.round(rnd(3, 5));
        n.bird += times;
        for (let i = 0; i < times; i++) {
          const k = 1 + i * 0.035;
          this.tone('sine', 760 * k, 1060 * k, 0.17, 0.038, i * 1.15, 0.03, to);
          this.tone('sine', 1080 * k, 1230 * k, 0.4, 0.055, i * 1.15 + 0.18, 0.05, to);
        }
      } else if (who < 0.65) {
        for (let i = 0, m = rnd(2, 5); i < m; i++)
          this.tone('sine', rnd(3700, 4300), rnd(2700, 3200), 0.05, 0.045, i * rnd(0.1, 0.13), 0.008, to);
      } else {
        [2300, 2850, 2450, 3050].forEach((f, i) => this.tone('sine', f * rnd(0.97, 1.03), f * 1.12, 0.085, 0.038, i * 0.13, 0.012, to));
      }
    }
  }

  /** Sounds that go on: rain, the fan, and the air in the room. */
  loop(name: 'rain' | 'fan' | 'air', level: number) {
    let g = this.loops[name];
    if (!g) {
      if (level < 0.01 || !this.on || !this.c) return;
      const c = this.c,
        s = c.createBufferSource(),
        f = c.createBiquadFilter();
      g = this.loops[name] = c.createGain();
      g.gain.value = 0;
      s.buffer = this.noise;
      s.loop = true;
      f.type = name === 'rain' ? 'highpass' : 'lowpass';
      f.frequency.value = { rain: 1400, fan: 330, air: 240 }[name];
      s.connect(f).connect(g).connect(this.out);
      s.start();
    }
    const to = this.on ? level * { rain: 0.045, fan: 0.13, air: 0.035 }[name] : 0;
    if (Math.abs(g.gain.value - to) > 0.001) g.gain.setTargetAtTime(to, this.c!.currentTime, 0.15);
  }

  /** The radio: a slow tune that never quite repeats. */
  tune(play: boolean) {
    this.radio = play;
    clearInterval(this.timer);
    if (!play || !this.wake()) return;
    const step = 60 / 74 / 2,
      chords = [
        [53, 57, 60, 64],
        [52, 55, 59, 62],
        [50, 53, 57, 60],
        [48, 52, 55, 59],
        [53, 57, 60, 67],
        [55, 59, 62, 65],
      ],
      hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
    this.beat = 0;
    let next = this.c!.currentTime + 0.08,
      chord = chords[0]!;
    this.timer = window.setInterval(() => {
      const c = this.c!;
      while (next < c.currentTime + 0.3) {
        const at = next - c.currentTime + (this.beat % 2 ? 0.035 : 0),
          b = this.beat % 8;
        if (at < 0) {
          next = c.currentTime + 0.05;
          continue;
        }
        if (b === 0) {
          chord = chords[this.bar++ % 4 === 3 ? 3 + Math.floor(Math.random() * 3) : (this.bar - 1) % 4]!;
          chord.forEach((n, i) => {
            this.tone('sine', hz(n), hz(n) * 0.998, 2.6, 0.05, at + i * 0.018, 0.02);
            this.tone('sine', hz(n) * 2, hz(n) * 2, 0.8, 0.012, at + i * 0.018, 0.01);
          });
          this.tone('sine', hz(chord[0]! - 12), hz(chord[0]! - 12), 1.1, 0.14, at, 0.02);
        }
        if (b === 5) this.tone('sine', hz(chord[0]! - 12), hz(chord[2]! - 24), 0.5, 0.1, at, 0.02);
        if (b === 0 || b === 5) this.tone('sine', 120, 42, 0.16, 0.26, at);
        if (b === 2 || b === 6) this.hiss('bandpass', 1700, 0.8, 0.11, 0.085, at);
        this.hiss('highpass', 7000, 0.7, 0.03, b % 2 ? 0.014 : 0.024, at);
        if (Math.random() < 0.34) {
          const n = chord[Math.floor(Math.random() * 4)]! + 12 + (Math.random() < 0.3 ? 12 : 0);
          this.tone('triangle', hz(n), hz(n), 0.7, 0.035, at, 0.01);
        }
        if (Math.random() < 0.5) this.hiss('highpass', 5000, 1, 0.004, 0.03, at + rnd(0, 0.2));
        next += step;
        this.beat++;
      }
    }, 90);
  }
}
