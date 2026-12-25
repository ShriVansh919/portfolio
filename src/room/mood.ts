/** Time and weather: what every light does, and what is outside the window. */
import * as THREE from 'three';
import { air, light, sunlight, type RoomData } from './surface';
import { calm, clamp, damp, ease, type Engine, festive, lerp, smoothstep, TAU, V } from './engine';
import { clock, NOISE, raw } from './flat';
import { pen } from './papers';

export type Weather = 'clear' | 'rain';
interface Key {
  h: number;
  page: string;
  fill: [string, number];
  sun: [string, number];
  bounce: number;
  lamps: number;
  top: string;
  low: string;
  far: string;
  near: string;
}
/** The day, by the hour. Colours stay warm all the way round. */
export const DAY: Key[] = [
  {
    h: 0,
    page: '#3b1b2b',
    fill: ['#ffd9b8', 0.3],
    sun: ['#ffe9dc', 1.6],
    bounce: 0.05,
    lamps: 1,
    top: '#1c0b20',
    low: '#4b1d38',
    far: '#2c1026',
    near: '#1b0916',
  },
  {
    h: 5,
    page: '#4e2537',
    fill: ['#ffdabc', 0.33],
    sun: ['#ffe9dc', 0.6],
    bounce: 0.04,
    lamps: 0.95,
    top: '#2b1230',
    low: '#8a3a4c',
    far: '#401a30',
    near: '#241020',
  },
  {
    h: 6.6,
    page: '#efc09c',
    fill: ['#ffe6d4', 0.68],
    sun: ['#ffc58e', 8],
    bounce: 0.35,
    lamps: 0.3,
    top: '#ec9a78',
    low: '#ffdcae',
    far: '#a8605a',
    near: '#6b3c3c',
  },
  {
    h: 9.5,
    page: '#f3d9b2',
    fill: ['#fff4e6', 0.94],
    sun: ['#ffe4c0', 9],
    bounce: 0.4,
    lamps: 0,
    top: '#f3cfa0',
    low: '#fff1d6',
    far: '#c4a07c',
    near: '#8a7350',
  },
  {
    h: 13,
    page: '#f4dcb6',
    fill: ['#fff7ec', 1],
    sun: ['#fff0da', 9],
    bounce: 0.35,
    lamps: 0,
    top: '#eecb9a',
    low: '#fff3dc',
    far: '#c9aa85',
    near: '#8f7a55',
  },
  {
    h: 16,
    page: '#f2d5aa',
    fill: ['#fff4e6', 0.94],
    sun: ['#ffe0b8', 11],
    bounce: 0.5,
    lamps: 0.1,
    top: '#f5b875',
    low: '#ffe9bd',
    far: '#c08e68',
    near: '#7c6244',
  },
  {
    h: 17.4,
    page: '#efcfa4',
    fill: ['#fff1e0', 0.86],
    sun: ['#ffd3a0', 13],
    bounce: 0.55,
    lamps: 0.55,
    top: '#f59a5c',
    low: '#ffdfa0',
    far: '#a86452',
    near: '#5f3a34',
  },
  {
    h: 18.5,
    page: '#cd8a6c',
    fill: ['#ffdcc6', 0.52],
    sun: ['#ffae78', 5],
    bounce: 0.3,
    lamps: 0.85,
    top: '#8a3050',
    low: '#ff9a5e',
    far: '#6b2c40',
    near: '#3a1628',
  },
  {
    h: 19.6,
    page: '#4a2232',
    fill: ['#ffd9b8', 0.32],
    sun: ['#ffe9dc', 0.6],
    bounce: 0.04,
    lamps: 1,
    top: '#24102a',
    low: '#6b2a44',
    far: '#32132a',
    near: '#1e0a18',
  },
  {
    h: 24,
    page: '#3b1b2b',
    fill: ['#ffd9b8', 0.3],
    sun: ['#ffe9dc', 1.6],
    bounce: 0.05,
    lamps: 1,
    top: '#1c0b20',
    low: '#4b1d38',
    far: '#2c1026',
    near: '#1b0916',
  },
];
const A = new THREE.Color(),
  B = new THREE.Color(),
  GREY = new THREE.Color('#c9ab8f'),
  DEEP = new THREE.Color('#1c0a11'),
  /** What the page fades to: lamplight in the middle, and something deeper at the edges. */
  AROUND = { glow: ['#fff4e0', '#8f4a52'], edge: ['#d79a62', '#1c0a14'] } as const;
const SOFT = new THREE.Color();
const blend = (a: string, b: string, k: number, out: THREE.Color) => out.copy(A.set(a)).lerp(B.set(b), k);

/** Things that can be switched on and off. */
export const on = { lamp: 1, strings: 1, neon: 1 };
const level = { lamp: 0, strings: 0, neon: 0, screens: 0 };
const HUE = { lamp: '#ffd6a4', strings: '#ffa25e', neon: '#ff868c' };
const POWER = { lamp: 4.2, strings: 2.1, neon: 3.2 };

export class Mood {
  hour = 17.4;
  weather: Weather = 'clear';
  wet = 0;
  flash = 0;
  party = 0;
  /** Something takes the light away, 0 to 1. */
  gloom = 0;
  private now = 17.4;
  sun = new THREE.DirectionalLight('#fff', 0);
  /** How much each lamp glows right now, 0 to 1. */
  glow = level;
  /** 1 when it is dark outside. */
  dark = 0;
  private lastSun = V();
  /** Points from the room to the sun. */
  from = V(-1, 1, 0);
  private page = new THREE.Color();
  private pageWas = '';
  constructor(
    private e: Engine,
    private data: RoomData,
    public view: THREE.RawShaderMaterial,
  ) {
    const s = this.sun,
      map = new THREE.WebGLRenderTarget(SHARP, SHARP),
      deep = (map.depthTexture = new THREE.DepthTexture(SHARP, SHARP, THREE.UnsignedIntType));
    deep.format = THREE.DepthFormat;
    deep.compareFunction = THREE.LessEqualCompare;
    deep.minFilter = deep.magFilter = THREE.LinearFilter;
    s.castShadow = true;
    s.shadow.mapSize.set(SHARP, SHARP);
    s.shadow.map = map;
    s.target.position.copy(PANE);
    sunlight.uSunMap.value = deep;
    sunlight.uSunView.value = s.shadow.matrix;
    sunlight.uSunFrom.value = this.from;
    e.scene.add(s, s.target);
  }
  /** The sun only sees the room through the window, so its picture of the room is no bigger than that. */
  private shine() {
    const c = this.sun.shadow.camera,
      side = V(0, 1, 0).cross(this.from).normalize(),
      up = V().crossVectors(this.from, side);
    let w = 0,
      h = 0;
    for (const x of [0, -0.3])
      for (const y of [-1.3, 1.3])
        for (const z of [-1.45, 1.45]) {
          const p = V(x, y, z);
          w = Math.max(w, Math.abs(p.dot(side)));
          h = Math.max(h, Math.abs(p.dot(up)));
        }
    c.right = w + 0.03;
    c.left = -c.right;
    c.top = h + 0.03;
    c.bottom = -c.top;
    c.near = 0.5;
    c.far = 22;
    c.updateProjectionMatrix();
    this.sun.position.copy(PANE).addScaledVector(this.from, 5);
    this.e.shadows();
  }
  /** Goes to an hour the short way round. */
  set(hour: number, weather = this.weather) {
    this.hour = hour;
    if (weather !== this.weather) {
      this.weather = weather;
    }
  }
  private key(h: number) {
    let i = 0;
    while (i < DAY.length - 2 && DAY[i + 1]!.h <= h) i++;
    const a = DAY[i]!,
      b = DAY[i + 1]!;
    return { a, b, k: smoothstep(h, a.h, b.h) };
  }

  step(dt: number, t: number) {
    let gap = this.hour - this.now;
    if (gap > 12) gap -= 24;
    if (gap < -12) gap += 24;
    this.now = (this.now + gap * (calm ? 1 : ease(dt, 2.4)) + 24) % 24;
    this.wet = damp(this.wet, this.weather === 'rain' ? 1 : 0, 1.8, dt);
    this.flash = damp(this.flash, 0, 5, dt);
    const { a, b, k } = this.key(this.now),
      w = this.wet,
      S = this.data.scale,
      day = this.now > 5.8 && this.now < 19;
    const mix = (f: (q: Key) => number) => lerp(f(a), f(b), k),
      lamps = clamp(mix((q) => q.lamps) + w * 0.5 * (day ? 1 : 0), 0, 1);
    this.dark = smoothstep(lamps, 0.45, 1) * (1 - w * 0.3 * (day ? 1 : 0));
    blend(a.fill[0], b.fill[0], k, light.fill).multiplyScalar(
      (mix((q) => q.fill[1]) * (1 - 0.22 * w) + this.flash * 0.9) * S.fill * (1 - 0.8 * this.gloom),
    );
    blend(a.sun[0], b.sun[0], k, this.sun.color);
    this.sun.intensity = mix((q) => q.sun[1]) * (1 - 0.93 * w) * (1 - 0.97 * this.gloom);
    light.sun.copy(this.sun.color).multiplyScalar(mix((q) => q.bounce) * 5 * (1 - 0.9 * w) * S.sun * (1 - this.gloom));
    // It climbs in front of the window and sets there. The moon looks in at the same place.
    const p = clamp((this.now - 6) / 12.6, 0, 1),
      night = Math.max(smoothstep(this.now, 18.8, 19.8), 1 - smoothstep(this.now, 4.8, 5.8)),
      high = lerp(0.345 + 0.63 * Math.sin(p * Math.PI) ** 1.5, 0.66, night),
      turn = lerp(0.42, 0.34, night);
    this.from.set(-Math.cos(turn) * Math.cos(high), Math.sin(high), -Math.sin(turn) * Math.cos(high));
    if (this.from.distanceToSquared(this.lastSun) > 1e-5) {
      this.lastSun.copy(this.from);
      this.shine();
    }
    sunlight.uSunTint.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / Math.PI);
    level.screens = 0.35 + 0.65 * lamps;
    for (const n of ['lamp', 'strings', 'neon'] as const) {
      const auto = n === 'lamp' ? 0.25 + 0.75 * lamps : lamps;
      level[n] = damp(level[n], on[n] * auto, 9, dt);
      light[n].set(HUE[n]);
      if (this.party > 0 && n !== 'lamp')
        light[n]
          .setHSL(festive(t, { strings: 0.3, neon: 0.6 }[n]), 0.95, 0.55)
          .multiplyScalar(1.6 + 1.2 * Math.max(0, Math.sin(t * TAU * 2)));
      light[n].multiplyScalar(level[n] * POWER[n] * S[n] * (n === 'neon' && !calm ? 0.97 + 0.03 * Math.sin(t * 0.9) : 1));
    }
    air.uShine.value = lerp(1, 0.2, this.dark) * (1 - 0.15 * w);
    // The page behind the room
    blend(a.page, b.page, k, this.page).lerp(GREY.set(day ? '#b29175' : '#3a1826'), w * 0.75);
    if (this.gloom > 0.002) this.page.lerp(DEEP, this.gloom * 0.985);
    if (this.party > 0) this.page.setHSL(festive(t * 0.6), 0.6, 0.34);
    const css = '#' + this.page.getHexString();
    if (css !== this.pageWas) {
      this.pageWas = css;
      const root = document.documentElement;
      root.style.setProperty('--page', css);
      const night = 1 - smoothstep(this.page.r * 0.3 + this.page.g * 0.59 + this.page.b * 0.11, 0.08, 0.42);
      for (const n of ['glow', 'edge'] as const)
        root.style.setProperty(
          '--' + n,
          '#' +
            blend(AROUND[n][0], AROUND[n][1], night, SOFT)
              .lerp(this.page, n === 'glow' ? lerp(0.42, 0.72, night) : 0.55)
              .getHexString(),
        );
      root.classList.toggle('dim', this.page.r * 0.3 + this.page.g * 0.59 + this.page.b * 0.11 < 0.16);
    }
    const u = this.view.uniforms;
    blend(a.top, b.top, k, u.top!.value);
    blend(a.low, b.low, k, u.low!.value);
    blend(a.far, b.far, k, u.far!.value);
    blend(a.near, b.near, k, u.near!.value);
    u.wet!.value = w;
    u.dark!.value = this.dark;
    u.flash!.value = this.flash;
    const s = u.sunAt!.value as THREE.Vector2;
    if (day) s.set(0.36, lerp(0.95, 0.15, smoothstep(this.now, 15, 18.6)));
    else s.set(0.7, 0.78);
    u.moon!.value = day ? 0 : 1;
  }
}

/** Rooftops, drawn as grey shapes. The shader colours them for the hour. */
function town() {
  const draw = (seed: number, high: number, busy: number) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = pen(c, true);
    let s = seed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // Red is shade, green is a lit window.
    const box = (x: number, y: number, w: number, h: number, v: number) => {
      g.fillStyle = `rgb(${v},0,0)`;
      g.fillRect(x, y, w, h);
    };
    for (let x = -30; x < 1040;) {
      const w = 60 + r() * 95,
        h = high * (0.45 + r() * 0.75),
        y = 512 - h,
        v = 120 + r() * 100;
      box(x, y, w, h, v);
      box(x, y, w * 0.2, h, v * 0.82);
      box(x - 3, y - 5, w + 6, 7, v * 1.12);
      for (let wy = y + 18; wy < 505; wy += 30)
        for (let wx = x + 14; wx < x + w - 16; wx += 24)
          if (r() > 0.25) {
            g.fillStyle = r() > 0.5 ? `rgb(${v * 0.6},255,0)` : `rgb(${v * 0.55},0,0)`;
            g.fillRect(wx, wy, 10, 14);
          }
      if (r() < busy) {
        const tx = x + w * (0.25 + r() * 0.4);
        box(tx, y - 27, 26, 22, 62);
        box(tx + 3, y - 31, 20, 5, 48);
        box(tx + 2, y - 6, 3, 6, 60);
        box(tx + 21, y - 6, 3, 6, 60);
      }
      if (r() < busy * 0.6) {
        g.strokeStyle = 'rgb(50,0,0)';
        g.lineWidth = 1.6;
        const ax = x + w * 0.8;
        g.beginPath();
        g.moveTo(ax, y);
        g.lineTo(ax, y - 46);
        for (let i = 0; i < 4; i++) {
          g.moveTo(ax - 10 + i * 1.5, y - 44 + i * 7);
          g.lineTo(ax + 10 - i * 1.5, y - 44 + i * 7);
        }
        g.stroke();
      }
      if (r() < busy * 0.5) {
        const cx = x + w * 0.5;
        for (let i = 0; i < 9; i++) {
          g.fillStyle = `rgb(${78 + r() * 34},0,0)`;
          g.beginPath();
          g.arc(cx + (r() - 0.5) * 66, y - 20 - r() * 34, 13 + r() * 13, 0, TAU);
          g.fill();
        }
      }
      x += w + r() * 10;
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return [draw(41, 190, 0.35), draw(977, 170, 0.95)] as const;
}

/** Clouds and stars in the upper half, going round and round. A neem tree in the lower half. All in one picture. */
function sky() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = pen(c);
  let s = 77;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 512);
  g.globalCompositeOperation = 'lighter';
  // Red for clouds, green for stars
  for (let i = 0; i < 13; i++) {
    const cx = r() * 1024,
      cy = 50 + r() * 160;
    for (let k = 0; k < 8; k++) {
      const x = cx + (r() - 0.5) * 250,
        y = cy + (r() - 0.5) * 26,
        size = 20 + r() * 34;
      for (const o of [-1024, 0, 1024]) {
        const f = g.createRadialGradient(x + o, y, 0, x + o, y, size);
        f.addColorStop(0, 'rgba(255,0,0,.3)');
        f.addColorStop(1, 'rgba(255,0,0,0)');
        g.fillStyle = f;
        g.fillRect(x + o - size, y - size, size * 2, Math.min(size * 2, 250 - y + size));
      }
    }
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(0,255,0,${0.35 + r() * 0.65})`;
    g.fillRect(Math.floor(r() * 1022), Math.floor(r() * 250), 2, 1);
  }
  // Neem: long thin twigs that hang a little, with slim curved leaves on both sides. Blue is where it is, red how bright.
  g.globalCompositeOperation = 'source-over';
  g.save();
  g.beginPath();
  g.rect(0, 258, 1024, 254);
  g.clip();
  const leaf = (x: number, y: number, a: number, long: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = `rgb(${90 + r() * 165},0,255)`;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(long * 0.45, -long * 0.2, long, long * 0.08);
    g.quadraticCurveTo(long * 0.4, long * 0.2, 0, 0);
    g.fill();
    g.restore();
  };
  const twig = (x: number, y: number, a: number, long: number) => {
    const n = 11;
    g.strokeStyle = 'rgb(70,0,255)';
    g.lineWidth = 1.6;
    for (let i = 1; i <= n; i++) {
      const nx = x + Math.cos(a) * (long / n),
        ny = y + Math.sin(a) * (long / n);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      const size = 25 * Math.sin((0.16 + (i / n) * 0.84) * 2.75);
      if (i > 1)
        for (const side of [1, -1]) leaf(nx, ny, a + side * (0.95 - 0.35 * (i / n)) + (r() - 0.5) * 0.25, size * (0.85 + r() * 0.3));
      if (i === n) leaf(nx, ny, a, size);
      a += 0.055 + (r() - 0.5) * 0.05;
      x = nx;
      y = ny;
    }
  };
  const bough = (x: number, y: number, a: number, long: number, wide: number, twigs: number) => {
    const n = twigs * 2;
    for (let i = 1; i <= n; i++) {
      const nx = x + Math.cos(a) * (long / n),
        ny = y + Math.sin(a) * (long / n);
      g.strokeStyle = 'rgb(60,0,255)';
      g.lineWidth = Math.max(1.5, wide * (1 - i / (n + 1)));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      if (i % 2 === 0) twig(nx, ny, a + (i % 4 ? 0.95 : -0.1) + (r() - 0.5) * 0.3, 105 + r() * 55);
      a += (r() - 0.42) * 0.16;
      x = nx;
      y = ny;
    }
  };
  bough(-8, 268, 0.05, 560, 9, 8);
  bough(-8, 300, 0.62, 190, 6, 3);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  return t;
}

/** What the window looks out on. Needs nothing but itself, so it can be made while the room is still on its way. */
export function outside() {
  const [far, near] = town(),
    C = () => ({ value: new THREE.Color() });
  return raw(
    /* glsl */ `in vec3 position; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; out vec2 vUv; out vec3 vDir;
      void main() { vUv = vec2(uv.x, 1. - uv.y); vec4 w = modelMatrix * vec4(position, 1.); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    /* glsl */ `precision highp float;
      in vec2 vUv; in vec3 vDir; out vec4 ink; uniform sampler2D tFar, tNear, tSky; uniform vec3 top, low, far, near; uniform float uTime, wet, dark, moon, flash; uniform vec2 sunAt; uniform vec4 kite, dart;
      ${NOISE}
      // Follows the line of sight past the glass, so near things slide against far ones as you move.
      vec2 at(float d) { return vUv + vec2(-vDir.z, vDir.y) / max(.2, -vDir.x) * d * .33; }
      vec3 diamond(vec3 c, vec2 q, float s, float a, vec3 k1, vec3 k2) { q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / s; float d = abs(q.x) * 1.12 + abs(q.y); vec3 k = q.x * q.y > 0. ? k1 : k2; float tail = step(-1.9, q.y) * step(q.y, -1.) * smoothstep(.09, .04, abs(q.x + .13 * sin(q.y * 9. + uTime * 6.))); return mix(mix(c, k2, tail), k, smoothstep(1.04, .96, d)); }
      void main() {
        vec2 s = at(1.6), u; float v = clamp(s.y * .8 + .1, 0., 1.), t = uTime;
        vec3 c = mix(low, top, smoothstep(0., 1., v)); vec4 b;
        vec2 d = (s - sunAt) * vec2(1., .9); float r = length(d);
        c += mix(vec3(1., .62, .3) * exp(-r * 4.5) * .55, vec3(.9, .5, .5) * exp(-r * 5.) * .28, moon) * (1. - wet);
        c = mix(c, mix(vec3(1., .95, .8), vec3(.94, .85, .74), moon), smoothstep(.088, .082, r) * (1. - wet));
        c += texture(tSky, vec2(s.x * .4, clamp(.46 - s.y * .42, .01, .48))).g * dark * (1. - wet) * smoothstep(.3, .6, v) * (.7 + .3 * sin(t * 1.3 + s.x * 60.));
        u = at(1.1); float cl = smoothstep(.2 - wet * .2, .75 - wet * .3, texture(tSky, vec2(u.x * .28 + t * .0018, clamp(.46 - u.y * .42, .01, .48))).r);
        c = mix(c, mix(mix(low, vec3(1., .96, .88), .6), top * 1.5, dark) * mix(1., .74, wet), cl * mix(.6, .85, wet) * smoothstep(.12, .5, v));
        u = at(.75); b = texture(tFar, vec2(u.x * .62 + .1, u.y * .9 + .12)); c = mix(c, mix(far, low, .3) * (.55 + b.r * .8) + b.g * dark * vec3(1., .62, .26) * .8, b.a);
        // Kites over the roofs, and one close enough to cut
        c = diamond(c, at(.7) - vec2(.2 + .03 * sin(t * .5), .66 + .03 * sin(t * .8)), .034, .3 + .2 * sin(t), vec3(.72, .14, .16), vec3(1., .86, .5));
        c = diamond(c, at(.7) - vec2(.82 + .02 * sin(t * .4 + 2.), .52 + .02 * sin(t * .7)), .028, -.4, vec3(.16, .36, .26), vec3(1., .92, .74));
        vec2 k = at(.4); if (kite.z > .5) { vec2 e = kite.xy - vec2(-.1, .1), w = k - vec2(-.1, .1); float l = clamp(dot(w, e) / dot(e, e), 0., 1.); c = mix(c, vec3(1., .95, .85), smoothstep(.0022, .0008, length(w - e * l)) * .55); }
        c = diamond(c, k - kite.xy, .066, kite.w, vec3(.82, .12, .2), vec3(1., .78, .22));
        // The paper plane on its way out
        if (dart.z > .001) { vec2 q = (vUv - dart.xy) / dart.z; float l = clamp(q.x + .5, 0., 1.), in1 = step(abs(q.x), .5) * smoothstep(.04, -.02, abs(q.y - q.x * .22) - .17 * l); c = mix(c, mix(vec3(1., .97, .9), vec3(.93, .82, .68), step(q.y, q.x * .22)), in1 * dart.w); }
        u = at(.22); b = texture(tNear, vec2(u.x * .52 + .33, u.y * 1.02 + .24)); c = mix(c, near * (.5 + b.r * .95) + b.g * dark * vec3(1., .66, .3), b.a);
        // The neem tree next door reaches past the window
        u = at(.1); u = vec2(1. - u.x, 1. - u.y); u += vec2(sin(t * .37) + .5 * sin(t * .83 + u.x * 5.), .7 * sin(t * .29 + 1.)) * .01 * (.3 + u.x); u = vec2(u.x * .54 + .005, .51 + u.y * .47);
        if (u.x > 0. && u.y > .51 && u.y < .99) { b = texture(tSky, u); c = mix(c, mix(near * .8, vec3(.17, .27, .09), .75 * (1. - dark)) * (.35 + b.r * 1.5), b.b); }
        if (wet > .01) { vec2 q = vUv * vec2(26., 5.) + vec2(vUv.y * 1.6, t * 7.); float col = floor(q.x); q.y += hash(vec2(col, 1.)) * 9.; float dr = smoothstep(.42, .1, abs(fract(q.x) - .5)) * step(.82, hash(vec2(col, floor(q.y)))) * smoothstep(0., .5, fract(q.y)); c = mix(c, c * .8 + .28, dr * wet * .6); }
        c = min(c + flash * .7, 1.); ink = vec4(mix(1.055 * pow(c, vec3(.41666)) - .055, c * 12.92, lessThan(c, vec3(.0031308))), 1.);
      }`,
    {
      tFar: { value: far },
      tNear: { value: near },
      tSky: { value: sky() },
      top: C(),
      low: C(),
      far: C(),
      near: C(),
      uTime: clock,
      wet: { value: 0 },
      dark: { value: 0 },
      moon: { value: 0 },
      flash: { value: 0 },
      sunAt: { value: new THREE.Vector2(0.4, 0.3) },
      kite: { value: new THREE.Vector4(0.34, 0.62, 1, 0.3) },
      dart: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
  );
}
/** The middle of the window, and how finely the sun sees through it. */
export const PANE = V(-5.2, 2.9, -0.9);
const SHARP = 1024;
