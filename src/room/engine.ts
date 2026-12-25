/** Renderer, camera and the loop. */
import * as THREE from 'three';
import { FOV, reach, type Shot } from '../frame';

export const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;
export const TAU = Math.PI * 2;
export { calm, coarse } from '../env';
import { calm, coarse } from '../env';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** How far to go this frame. The same at any frame rate. */
export const ease = (dt: number, speed: number) => 1 - Math.exp(-speed * dt);
export const damp = (a: number, b: number, speed: number, dt: number) => lerp(a, b, ease(dt, speed));

/** A spring that can overshoot a little. */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    public to = x,
    public stiff = 170,
    public drag = 17,
  ) {}
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((this.to - this.x) * this.stiff - this.v * this.drag) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  get still() {
    return Math.abs(this.v) < 1e-3 && Math.abs(this.to - this.x) < 1e-3;
  }
}

/** Moves a point towards another: it sets off gently and arrives gently. */
export const glide = (at: THREE.Vector3, v: THREE.Vector3, to: THREE.Vector3, time: number, dt: number) => {
  const w = 2 / time,
    k = w * dt,
    e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
  for (const i of ['x', 'y', 'z'] as const) {
    const off = at[i] - to[i],
      push = (v[i] + w * off) * dt;
    v[i] = (v[i] - w * push) * e;
    at[i] = to[i] + (off + push) * e;
  }
};

/** Party colours: from magenta to gold and back. Everything stays warm. */
export const festive = (t: number, shift = 0) => (0.86 + 0.14 * (1 + Math.sin(t * 2.2 + shift * TAU))) % 1;

/** Lets the page breathe: clicks and typing go first. */
export const pause = () => new Promise<void>((r) => setTimeout(r));

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  w = 1;
  h = 1;
  upright = false;
  time = 0;
  frameMs = 0;
  /** Free space for the picture, once the panel and bars have taken theirs. */
  room = { left: 0, right: 0, top: 0, bottom: 0 };
  yaw = 0;
  pitch = 0;
  lookX = 0;
  lookY = 0;
  held = false;
  free = true;
  private yawNow = 0;
  private pitchNow = 0;
  private px = 0;
  private py = 0;
  private pan = V();
  private eye = V();
  private aim = V();
  private speed = { eye: V(), aim: V(), pan: V() };
  private goalEye = V();
  private goalAim = V();
  private arm = V();
  private ball = new THREE.Spherical();
  private shot!: Shot;
  /** Seconds, more or less, until the camera is where it wants to be. */
  private pace = 0.6;
  /** Points drawn for each point on the page: how many now, and the limits. */
  private ratio: number;
  private most: number;
  private least: number;
  /** The last sharpness we gave up, to see if it helped. */
  private bet: { ratio: number; mean: number; late: number } | null = null;
  /** No more trying until then. */
  private settled = 0;
  private busy = 0;
  private shadowAsk = 2;
  private jobs: ((dt: number, t: number) => void)[] = [];
  private plays: { t: number; len: number; step: (k: number) => void; then?: () => void }[] = [];
  /** Nothing is drawn while a sheet of paper covers the room. */
  paused = false;

  constructor(public canvas: HTMLCanvasElement) {
    // The page has started it already, in src/main.ts.
    this.renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2')! });
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    // Every answer from the graphics card makes the page wait for all the work it still has. So: ask this one now, while it is idle,
    // and look for mistakes in the shaders only while working on them.
    r.capabilities.getMaxAnisotropy();
    r.debug.checkShaderErrors = import.meta.env.DEV;
    // Ordinary screens get more points than they have, if the machine is fast enough. It takes the last jagged edges away.
    this.most = coarse ? Math.min(devicePixelRatio, 2.25) : clamp(devicePixelRatio, 1.5, 2);
    this.least = coarse ? Math.min(devicePixelRatio, 1.5) : 1;
    this.ratio = this.most;
    this.resize();
    addEventListener('resize', () => {
      this.resize();
      this.touch();
    });
    for (const n of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart'])
      addEventListener(n, () => this.touch(), { passive: true });
  }
  each(job: (dt: number, t: number) => void) {
    this.jobs.push(job);
  }
  /** Runs something from 0 to 1 over a number of seconds. Jumps to the end for people who prefer less motion. */
  play(len: number, step: (k: number) => void, then?: () => void) {
    if (calm) {
      step(1);
      then?.();
      return;
    }
    step(0);
    this.plays.push({ t: 0, len, step, then });
  }
  /** Call when something that casts a shadow has moved. */
  shadows() {
    this.shadowAsk = 2;
    this.touch();
  }

  /** Points drawn for each point on the page. */
  get sharp() {
    return this.ratio;
  }
  /** Something is going on, so draw every frame. After a while of nothing, every other frame is enough. */
  touch() {
    this.busy = this.time + 5;
  }
  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.upright = this.w / this.h < 0.85;
    const r = this.renderer,
      now = r.getSize(new THREE.Vector2());
    // A new size throws the old picture away and costs time, so only when it really is new.
    if (now.x !== this.w || now.y !== this.h || r.getPixelRatio() !== this.ratio) r.setDrawingBufferSize(this.w, this.h, this.ratio);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }
  look(shot: Shot, pace = 0.6, jump = false) {
    this.shot = shot;
    this.pace = pace;
    this.yaw = this.pitch = 0;
    if (jump) {
      this.yawNow = this.pitchNow = 0;
      this.aimAt(0);
      this.eye.copy(this.goalEye);
      this.aim.copy(this.goalAim);
      this.pan.copy(this.panTo);
      for (const v of Object.values(this.speed)) v.set(0, 0, 0);
    }
  }
  /** Starts from somewhere else, then glides in. */
  start(from: THREE.Vector3) {
    this.eye.copy(from);
  }

  private get panTo() {
    const r = this.room;
    return PAN.set((r.left - r.right) / 2, (r.top - r.bottom) / 2, 0);
  }
  private aimAt(dt: number) {
    const { from, to } = this.shot;
    this.goalAim.set(...to);
    this.arm.set(...from).sub(this.goalAim);
    this.arm.setLength(reach(this.shot, this.w, this.h, this.room));
    this.ball.setFromVector3(this.arm);
    this.yawNow = damp(this.yawNow, this.yaw, 9, dt);
    this.pitchNow = damp(this.pitchNow, this.pitch, 9, dt);
    if (!this.held && !this.free) {
      this.yaw = damp(this.yaw, 0, 0.9, dt);
      this.pitch = damp(this.pitch, 0, 0.9, dt);
    }
    const sway = calm || coarse ? 0 : this.free ? 0.055 : 0.035;
    this.px = damp(this.px, this.lookX, 3.5, dt);
    this.py = damp(this.py, this.lookY, 3.5, dt);
    // Even when nobody moves, the view breathes a little.
    const drift = calm || !this.free ? 0 : 0.011;
    this.ball.theta += this.yawNow - this.px * sway + drift * Math.sin(this.time * 0.13);
    this.ball.phi = clamp(this.ball.phi - this.pitchNow - this.py * sway * 0.6 + drift * 0.4 * Math.sin(this.time * 0.09), 0.3, 1.62);
    this.goalEye.setFromSpherical(this.ball).add(this.goalAim);
  }
  /** True once the camera has arrived. */
  get arrived() {
    return this.eye.distanceTo(this.goalEye) < 0.35;
  }

  /** Everything moves on a little, and the camera with it. */
  step(dt: number) {
    this.time += dt;
    for (const p of [...this.plays]) {
      p.t += dt;
      const k = Math.min(1, p.t / p.len);
      p.step(k);
      if (k === 1) {
        this.plays.splice(this.plays.indexOf(p), 1);
        p.then?.();
      }
    }
    for (const job of this.jobs) job(dt, this.time);
    this.aimAt(dt);
    const { speed } = this,
      soon = calm ? 0.001 : this.pace;
    glide(this.eye, speed.eye, this.goalEye, soon, dt);
    glide(this.aim, speed.aim, this.goalAim, soon, dt);
    glide(this.pan, speed.pan, this.panTo, soon, dt);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.aim);
    this.camera.setViewOffset(this.w, this.h, -this.pan.x, -this.pan.y, this.w, this.h);
  }
  private draw() {
    if (this.shadowAsk > 0) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowAsk--;
    }
    this.renderer.render(this.scene, this.camera);
  }

  run() {
    let last = performance.now(),
      n = -30,
      changed = false;
    const paces: number[] = [];
    this.resize();
    this.renderer.setAnimationLoop((now) => {
      const idle = this.time > this.busy && !this.plays.length,
        gap = now - last;
      // Thirty pictures a second are plenty while nobody does anything, and sixty are plenty for a phone. It stays cool that way.
      if (idle ? gap < 27 : coarse && gap < 12) return;
      const real = (now - last) / 1000,
        dt = clamp(real, 0.0001, 0.05);
      last = now;
      if (this.paused) {
        n = -10;
        return;
      }
      this.step(dt);
      // Changing the size wipes the picture, so it happens just before a new one is drawn.
      if (changed) {
        changed = false;
        this.resize();
      }
      this.draw();
      if (this.ready && !idle && real < 0.25 && ++n > 0) {
        paces.push(real * 1000);
        if (n === 50) {
          changed = this.judge(paces);
          paces.length = 0;
          n = changed ? -8 : 0;
        }
      }
    });
  }
  /**
   * A softer picture beats a jerky one, but only if it really helps. A laptop that saves power shows 30 pictures a second
   * whatever we draw, and then giving up sharpness would be for nothing. So we try, look, and take it back if it did not help.
   */
  private judge(paces: number[]) {
    paces.sort((a, b) => a - b);
    const beat = paces[Math.floor(paces.length * 0.2)]!,
      mean = paces.reduce((a, b) => a + b, 0) / paces.length,
      late = paces.filter((p) => p > beat * 1.45).length / paces.length;
    this.frameMs = mean;
    const { bet } = this;
    if (bet) {
      this.bet = null;
      if (mean > bet.mean * 0.95 && late > bet.late - 0.06) {
        this.ratio = bet.ratio;
        this.settled = this.time + 40;
        return true;
      }
    }
    if (this.time < this.settled || this.ratio <= this.least || (beat < 21 && late < 0.1)) return false;
    this.bet = { ratio: this.ratio, mean, late };
    this.ratio = Math.max(this.least, this.ratio * 0.84);
    return true;
  }
  /** Builds graphics programs in the background. Drawing with one that is not ready would freeze the page. */
  compile(what: THREE.Object3D) {
    return this.renderer.compileAsync(what, this.camera, this.scene);
  }
  /** Graphics cards only finish a program when something is drawn with it. So we draw a speck with each, while we still have other things to do. */
  firstUse(all: THREE.Scene) {
    const r = this.renderer;
    // Questions first. Asked after a drawing, each one would wait for that drawing.
    for (const p of r.info.programs ?? []) {
      p.getUniforms();
      p.getAttributes();
    }
    r.setViewport(0, 0, 1, 1);
    r.render(all, this.camera);
    r.setViewport(0, 0, this.w, this.h);
  }
  /** A full rehearsal behind the still picture, so the first live picture has nothing left to prepare. It also shows how sharp a picture this device can keep smooth. */
  async warm() {
    const r = this.renderer,
      gl = r.getContext(),
      px = new Uint8Array(4);
    await this.compile(this.scene);
    const time = async (times: number) => {
      let best = 1e9;
      for (let i = 0; i < times; i++) {
        await pause();
        this.step(0.01);
        const t = performance.now();
        this.draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        best = Math.min(best, performance.now() - t);
      }
      return best;
    };
    await time(1); // Everything goes to the graphics card
    let all = await time(1);
    if (all > BUDGET) all = Math.min(all, await time(1));
    // The same picture in a small corner shows how much of that has nothing to do with its size.
    if (all > BUDGET) {
      r.setViewport(0, 0, this.w / 8, this.h / 8);
      const none = await time(1);
      r.setViewport(0, 0, this.w, this.h);
      this.ratio = clamp(this.ratio * Math.sqrt(Math.max(BUDGET - none, 1) / Math.max(all - none, 0.1)), this.least, this.most);
    }
    this.resize();
    this.ready = true;
  }
  private ready = false;
  /** Where a point in the room is on the page. */
  project(p: THREE.Vector3, out: { x: number; y: number; ok: boolean }) {
    TMP.copy(p).project(this.camera);
    out.x = ((TMP.x + 1) / 2) * this.w;
    out.y = ((1 - TMP.y) / 2) * this.h;
    out.ok = TMP.z < 1 && TMP.z > -1;
    return out;
  }
}
const TMP = V(),
  PAN = V();
/** Milliseconds for one picture when the processor and the graphics chip take turns. Really they overlap, so this keeps 60 a second. */
const BUDGET = 15;
