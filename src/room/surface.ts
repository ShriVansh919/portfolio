/** How surfaces look: the light baked in Blender, mixed live, the sun through the window, and fine wood, cloth and cane patterns. */
import * as THREE from 'three';
import type { Files } from '../files';
import { pause, type Engine } from './engine';
import { clock, raw, SCREEN } from './flat';

export type Vec3 = [number, number, number];
export type Channel = 'fill' | 'sun' | 'lamp' | 'strings' | 'neon';
export const CHANNELS: Channel[] = ['fill', 'sun', 'lamp', 'strings', 'neon'];
type Probe = { at: Vec3 } & Record<Channel, number[][]>;
export interface RoomData {
  scale: Record<Channel, number>;
  probes: Probe[];
  groups: [string, number, number, number, number, number, number][];
  anchors: {
    bulbs: Vec3[];
    books: [number, number, string][];
    decals: string[];
    keys: string[];
    pins: [number, number][];
    flap: Vec3;
    globe: number[];
  };
}

/** One colour per light. Everything in the room reads these. */
export const light = Object.fromEntries(CHANNELS.map((c) => [c, new THREE.Color(0, 0, 0)])) as Record<Channel, THREE.Color>;
const colour = Object.fromEntries(CHANNELS.map((c) => ['c_' + c, { value: light[c] }]));
const maps = {
  tFill: { value: null },
  tSun: { value: null },
  tLamps: { value: null },
  tDetail: { value: null },
} as Record<string, { value: THREE.Texture | null }>;
export const air = {
  uTime: clock,
  uWind: { value: 1 },
  uShine: { value: 1 },
  /** Lifts the baked shadows of things that are not there yet. */ uBare: { value: 0 },
};
/** The sun, as the window lets it in: where it comes from, its colour, and what it can see. */
export const sunlight = {
  uSunMap: { value: null as THREE.DepthTexture | null },
  uSunView: { value: new THREE.Matrix4() },
  uSunFrom: { value: new THREE.Vector3(-1, 1, 0) },
  uSunTint: { value: new THREE.Color(0, 0, 0) },
  tDetail: maps.tDetail!,
  uTime: clock,
  /** How often a ray of light is measured. A number from outside keeps the graphics driver from writing the loop out, which takes it long. */ uSteps:
    { value: 12 },
};

/** The big joined mesh is one drawing. This little table moves its parts: a corner and a size for each. The second row is for keys. */
const PARTS = 72,
  table = new THREE.DataTexture(new Float32Array(PARTS * 2 * 4), PARTS, 2, THREE.RGBAFormat, THREE.FloatType),
  cells = table.image.data as Float32Array;
export const parts = {
  most: PARTS,
  set(i: number, x: number, y: number, z: number, size: number) {
    cells.set([x, y, z, size], i * 4);
    table.needsUpdate = true;
  },
  size(i: number, size: number) {
    cells[i * 4 + 3] = size;
    table.needsUpdate = true;
  },
  press(i: number, down: number) {
    const k = (PARTS + i) * 4;
    if (Math.abs(cells[k]! - down) < 1e-3) return;
    cells[k] = down;
    table.needsUpdate = true;
  },
};
const move = { tParts: { value: table }, uTime: clock, uWind: air.uWind };

const MOVE = /* glsl */ `
precision highp float;
in vec3 position; in vec2 uv2; in vec4 color;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform highp sampler2D tParts;
uniform float uTime, uWind, uUnit; uniform vec3 uSway, uMoves;
/** Where a point really is, once its part has grown, its key is down and the wind has had its way. */
vec3 moved() {
  vec3 p = position; int id = int(color.a * 255. + .5);
  if (uMoves.x > .5) { vec4 g = texelFetch(tParts, ivec2(id, 0), 0); p = g.xyz + (p - g.xyz) * g.w; }
  if (uMoves.y > .5) p.y -= texelFetch(tParts, ivec2(id, 1), 0).x * .02 * uUnit;
  if (uMoves.z > .5) {
    float extra = 1. - uv2.y, flex = extra > .5 ? (extra - .5) / .48 : 0.; vec3 w = (modelMatrix * vec4(p, 1.)).xyz;
    float k = clamp((uSway.y - w.y) / (uSway.y - uSway.z), 0., 1.), t = uTime; flex *= k * k * (3. - 2. * k) * uWind * uSway.x * uUnit;
    p += vec3(sin(t * .8 + w.x * 1.7 + w.y * 1.3) + .4 * sin(t * 1.7 + w.z * 3.1), .35 * sin(t + w.x * 2.1), sin(t * .66 + w.z * 1.9 + w.y)) * flex;
  }
  return p;
}`;
const VERTEX =
  MOVE +
  /* glsl */ `
in vec3 normal; in vec2 uv, uv1; uniform vec4 uLooks;
out vec2 vDetail, vLight; out vec3 vTint, vAt, vFace; flat out vec3 vKind;
void main() {
  vec4 w = modelMatrix * vec4(moved(), 1.);
  vAt = w.xyz; vFace = mat3(modelMatrix) * normal; vDetail = uLooks.x > .5 ? uv : uv * 64. - 16.; vLight = uv1; vTint = color.rgb * color.rgb;
  float k = uv2.x * 16.; vKind = vec3(floor(k), (fract(k) - .03) / .94, uv2.y > .6 ? min(1., (1. - uv2.y) * 4.) : 0.);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const spots = Array.from({ length: 12 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 12),
    a = i * 2.39996;
  return `vec2(${(Math.cos(a) * r).toFixed(4)}, ${(Math.sin(a) * r).toFixed(4)})`;
});
/** What everything that catches the sun needs. */
export const SUNLIGHT = /* glsl */ `
uniform highp sampler2DShadow uSunMap; uniform highp sampler2DArray tDetail; uniform mat4 uSunView; uniform vec3 uSunFrom, uSunTint; uniform float uTime; uniform int uSteps;
/** The tree outside keeps moving a little, and so does its shade. */
float leaves(vec2 q, float blur) {
  float t = uTime; vec2 s = vec2(sin(t * .37) + .5 * sin(t * .83 + q.y * 5.), .7 * sin(t * .29 + 1.)) * .011;
  float a = textureLod(tDetail, vec3(q * .9 + s, 0.), blur).r, b = textureLod(tDetail, vec3(q * 1.45 + .37 - s * 1.7, 0.), blur).r;
  return 1. - .55 * smoothstep(.14, .5, a * b);
}
bool outside(vec3 q) { return any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.))); }`;
const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vDetail, vLight; in vec3 vTint, vAt, vFace; flat in vec3 vKind;
uniform vec3 cameraPosition; uniform sampler2D tFill, tSun, tLamps, tPicture;
uniform vec3 ${CHANNELS.map((c) => 'c_' + c).join(', ')}; uniform float uShine, uBare; uniform vec3 uMoves;
/** What this thing is: printed, moving about, near a neon tube, evenly rough. */
uniform vec4 uLooks; uniform vec3 uColour, uCube[6], uTubeA, uTubeB, uTube; uniform vec2 uRough;
out vec4 ink;
${SCREEN}${SUNLIGHT}
const vec2 SPOTS[12] = vec2[12](${spots.join(', ')});
/** How much sun gets here. Its edges are softer the further it has come from the window. */
float sun(vec3 p) {
  if (uSunTint.r < .002) return 0.;
  vec3 q = (uSunView * vec4(p, 1.)).xyz; if (outside(q)) return 0.;
  float r = .0012 + .006 * q.z, s = 0.; for (int i = 0; i < uSteps; i++) s += textureLod(uSunMap, vec3(q.xy + SPOTS[i] * r, q.z - .0007), 0.);
  return s / float(uSteps) * leaves(q.xy, 2.5);
}
/** Light from a short glowing line. */
vec3 tubeLight(vec3 p, vec3 n) {
  vec3 d = uTubeB - uTubeA, l = uTubeA + d * clamp(dot(p - uTubeA, d) / dot(d, d), 0., 1.) - p; float r = dot(l, l);
  return uTube * (.12 + .88 * clamp(dot(n, l) / sqrt(r + 1e-4), 0., 1.)) / (.14 + r);
}
/** What shiny things mirror: a warm floor, green walls, the window on the left and soft daylight from the open side. */
vec3 around(vec3 r, float a) {
  float s = .5 / (a * a + .004), w = s * 26. / (s + 26.), d = s * 14. / (s + 14.), k = .1 + a;
  return mix(vec3(.13, .055, .022), vec3(.2, .15, .1), smoothstep(-k, k, r.y))
    + vec3(6.4, 4.7, 2.7) * (w / 26.) * exp(w * (dot(r, vec3(-.956, .2, -.1)) - 1.)) + vec3(4.6, 4., 3.1) * (d / 14.) * exp(d * (dot(r, vec3(.5, .56, .66)) - 1.));
}
vec3 bumped(vec3 n, vec2 slope) {
  vec3 q0 = dFdx(vAt), q1 = dFdy(vAt); vec2 s0 = dFdx(vDetail), s1 = dFdy(vDetail);
  vec3 a = cross(q1, n), b = cross(n, q0), t = a * s0.x + b * s1.x, c = a * s0.y + b * s1.y; float m = max(dot(t, t), dot(c, c));
  return m == 0. ? n : normalize(n - (t * slope.x + c * slope.y) * inversesqrt(m));
}
// How often each pattern repeats in one unit: along the grain, across it. Then how deep it looks.
const vec3 REPEAT[10] = vec3[10](vec3(1.), vec3(.5, 1., .5), vec3(3., 3., .7), vec3(1.1, 1.1, .35), vec3(5., 5., 1.2), vec3(2.2, 2.2, .8), vec3(3., 3., .5), vec3(1.4, 2.2, .3), vec3(2.1, 2.1, .4), vec3(2.3, 2.3, 1.3));
void main() {
  int layer = uLooks.x > .5 ? 0 : int(vKind.x + .5);
  vec3 n = normalize(gl_FrontFacing ? vFace : -vFace), v = normalize(cameraPosition - vAt), base = vTint;
  float rough = vKind.y, metal = vKind.z;
  if (uLooks.x > .5) base = texture(tPicture, vDetail).rgb;
  else if (layer > 0) {
    vec4 fine = texture(tDetail, vec3(vDetail * REPEAT[layer].xy, vKind.x)); base *= fine.r * 2.;
    if (layer == 8) base *= mix(vec3(1.), vec3(.56, .2, .13), fine.a); else rough += (fine.a - .5) * .5;
    n = bumped(n, (fine.gb - .5) * 2. * REPEAT[layer].z);
  }
  base *= uColour; if (uLooks.w > .5) { rough = uRough.x; metal = uRough.y; }
  vec3 soft; float shade = .6;
  if (uLooks.y > .5) { vec3 k = n * n; soft = k.x * uCube[n.x > 0. ? 0 : 1] + k.y * uCube[n.y > 0. ? 2 : 3] + k.z * uCube[n.z > 0. ? 4 : 5]; }
  else {
    vec3 a = max(texture(tFill, vLight).rgb, uBare), b = texture(tSun, vLight).rgb, c = texture(tLamps, vLight).rgb; shade = smoothstep(0., .55, a.g);
    soft = a * a * c_fill + b * b * c_sun + c.r * c.r * c_lamp + c.g * c.g * c_strings + c.b * c.b * c_neon;
  }
  if (uLooks.z > .5) { vec3 t = tubeLight(vAt, n); soft += t; shade = max(shade, min(.75, t.r * 1.4)); }
  float nv = clamp(dot(n, v), 0., 1.), nl = dot(n, uSunFrom), a = max(rough * rough, .03), lit = 0.; bool thin = nl <= 0. && uMoves.z > .5;
  if (nl > 0. || thin) lit = sun(vAt + (thin ? uSunFrom * .07 : n * .02));
  // Curtains and leaves let some of it through.
  vec3 back = uSunTint * (thin ? .34 * lit : 0.), sharp = mix(vec3(.04), base, metal);
  // Cloth is a little brighter where you look along it.
  vec3 c = base * (1. - metal) * (soft * (layer == 2 || layer == 5 || layer > 7 ? 1. + .55 * pow(1. - nv, 2.5) : 1.) + uSunTint * lit * max(nl, 0.) + back);
  vec4 q = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float e = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y;
  c += (sharp * (-1.04 * e + q.z) + 1.04 * e + q.w) * around(reflect(-v, n), a) * shade * uShine;
  if (lit > 0. && !thin) { vec3 h = normalize(v + uSunFrom); float nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.), d = nh * nh * (a * a - 1.) + 1.0001; c += sharp * uSunTint * lit * nl * a * a / (d * d * max(.1, vh * vh) * (a * 4. + 2.)); }
  ink = vec4(screen(settle(c)), 1.);
}`;

export interface Look {
  picture?: THREE.Texture;
  probe?: { value: THREE.Color[] };
  keys?: boolean;
  grouped?: boolean;
  /** How far it moves in the wind. */
  sway?: number;
  /** Heights where it starts to hang loose, and where it is fully loose. */
  fall?: [number, number];
  rough?: number;
  metal?: number;
  side?: THREE.Side;
  unit?: number;
  /** A neon tube close by: both ends, and how bright it is. */
  tube?: { a: THREE.Vector3; b: THREE.Vector3; tint: THREE.Color };
}

export const cube = () => ({ value: Array.from({ length: 6 }, () => new THREE.Color()) });
const NOTHING = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
NOTHING.needsUpdate = true;
const DARK = cube().value,
  ZERO = new THREE.Vector3();
const loose = (l: Look) => ({
  uUnit: { value: l.unit ?? 1 },
  uSway: { value: new THREE.Vector3(l.sway ?? 0, ...(l.fall ?? [1000, 999])) },
  uMoves: { value: new THREE.Vector3(+!!l.grouped, +!!l.keys, +!!l.sway) },
});

/**
 * The one material everything in the room is made of. All kinds share one program, with switches, because building a program
 * takes a graphics card longer than anything else here.
 */
export function surface(look: Look = {}) {
  return raw(
    VERTEX,
    FRAGMENT,
    {
      ...colour,
      ...maps,
      ...air,
      ...sunlight,
      ...move,
      ...loose(look),
      uLooks: { value: new THREE.Vector4(+!!look.picture, +!!look.probe, +!!look.tube, look.rough === undefined ? 0 : 1) },
      uRough: { value: new THREE.Vector2(look.rough ?? 1, look.metal ?? 0) },
      uColour: { value: new THREE.Color(1, 1, 1) },
      tPicture: { value: look.picture ?? NOTHING },
      uCube: look.probe ?? { value: DARK },
      uTubeA: { value: look.tube?.a ?? ZERO },
      uTubeB: { value: look.tube?.b ?? ZERO },
      uTube: { value: look.tube?.tint ?? ZERO },
    },
    { side: look.side ?? THREE.FrontSide, shadowSide: THREE.DoubleSide },
  );
}

/** The same movement, for the shadow. */
export const shadowOf = (look: Look = {}) =>
  raw(
    MOVE + 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(moved(), 1.); }',
    'precision lowp float; out vec4 ink; void main() { ink = vec4(1.); }',
    { ...move, ...loose(look) },
    { side: THREE.DoubleSide },
  );

// ---------- Fine patterns, drawn once by the graphics card ----------
/**
 * The noise each pattern is made of: how often it repeats both ways, how many layers of detail, whether it is pushed around by
 * the ones before it, and how far it pushes the ones after it.
 */
const NOISES: [x: number, y: number, detail?: number, pushed?: number, pushX?: number, pushY?: number][][] = [
    [[7, 5]],
    [
      [2, 3, 4, 0, 0, 0.045],
      [5, 9, 4, 0, 0, 0.012],
      [1, 5, 4, 1],
      [7, 90],
      [18, 150, 1],
    ],
    [[6, 6]],
    [
      [26, 26],
      [5, 5],
    ],
    [],
    [
      [9, 9, 4, 0, 0.05, 0.05],
      [40, 34, 4, 1],
      [8, 8],
    ],
    [
      [12, 12, 4, 0, 0.03, 0.03],
      [24, 24, 4, 1],
    ],
    [[4, 240, 1]],
    [],
    [
      [60, 80],
      [50, 50],
    ],
  ],
  LAYERS = NOISES.length;
const PATTERNS = /* glsl */ `
precision highp float; in vec2 vUv; uniform float uLayer; uniform int uNoises; uniform vec4 uNoise[5]; uniform vec2 uPush[5]; out vec4 ink; const float TAU = 6.2831853;
vec4 h4(vec4 x, vec4 y) { x = fract(x * 123.34); y = fract(y * 456.21); vec4 d = x * (x + 45.32) + y * (y + 45.32); return fract((x + d) * (y + d)); }
vec2 weave(vec2 q) { vec2 c = fract(q) - .5; float o = mod(floor(q.x) + floor(q.y), 2.); vec2 e = sqrt(max(vec2(0), 1. - 3.6 * c * c)); return vec2(o > .5 ? e.x * (1. - abs(c.y)) : e.y * (1. - abs(c.x)), o); }
// x: height, y: tint, z: roughness
vec3 pat(vec2 u) {
  // One loop makes all the noise. Written out at every place that needs it, this program took some graphics cards seconds to build.
  vec4 n = vec4(0.); float last = 0.; vec2 off = vec2(0.);
  for (int i = 0; i < uNoises; i++) {
    vec4 k = uNoise[i]; vec2 per = k.xy, q = u + off * k.w; float a = .5, s = 0.;
    for (float o = 0.; o < k.z; o++) {
      vec2 p = q * per, c = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      vec4 h = h4(mod(c.x + vec4(0, 1, 0, 1), per.x) + .5, mod(c.y + vec4(0, 0, 1, 1), per.y) + .5);
      vec2 m = mix(h.xz, h.yw, f.x); s += a * mix(m.x, m.y, f.y); per *= 2.; a *= .5;
    }
    n = mix(n, vec4(s), equal(ivec4(i), ivec4(0, 1, 2, 3))); last = s; off += uPush[i] * (s - .5);
  }
  if (uLayer < .5) return vec3(0., 2. * smoothstep(.36, .62, n.x), 0.); // Shade under a tree
  if (uLayer < 1.5) { // Wood
    float w = u.y + .045 * (n.x - .5) + .012 * (n.y - .5), r = .5 + .5 * sin(TAU * (w * 9. + 1.6 * n.z)), pore = smoothstep(.66, .84, last * 2.), fib = n.w;
    return vec3(fib * .5 - pore * .5, 1.02 - .12 * (pow(r, 2.2) - .4) + .18 * (fib - .5) - .12 * pore, (fib - .5) * .5);
  }
  if (uLayer < 2.5) { vec2 q = u * 34., w = weave(q); vec2 id = w.y > .5 ? vec2(floor(q.x), 3.) : vec2(7., floor(q.y)); float th = h4(id.xxxx, id.yyyy).x; return vec3(w.x, .8 + .26 * w.x + .12 * (th - .5) + .1 * (n.x - .5), 0.); } // Cloth
  if (uLayer < 3.5) return vec3(n.x * 1.1, 1. + .05 * (n.y - .47) + .05 * (n.x - .47), (n.x - .5) * .3); // Plaster
  if (uLayer < 4.5) { // Cane
    vec2 p = fract(u) - .5, a = abs(p); float s = min(min(abs(a.x - .36), abs(a.y - .36)), .7071 * min(min(abs(p.x + p.y), abs(p.x - p.y)), abs(a.x + a.y - 1.))), k = smoothstep(.07, .045, s);
    return vec3(k * (1. - s * 9.), mix(.32, 1.06 - s * 3., k), k * -.1);
  }
  if (uLayer < 5.5) return vec3(n.y, .9 + .34 * (n.y - .45) + .16 * (n.z - .47), 0.); // Felt
  if (uLayer < 6.5) { float k = smoothstep(.3, .62, n.y); return vec3(k, .9 + .12 * k, (1. - k) * .2); } // Leather
  if (uLayer < 7.5) { float s = n.x * 2.; return vec3(s, 1. + .1 * (s - .5), (s - .5) * .35); } // Brushed metal
  if (uLayer < 8.5) { // Cotton with small printed flowers
    vec2 q = u * 3.; q.x += .5 * mod(floor(q.y), 2.); vec2 p = fract(q) - vec2(.5, .56); float r = length(p), a = atan(p.x, p.y), m = smoothstep(.012, -.012, r - .15 * (.66 + .34 * cos(a * 5.))) * smoothstep(.026, .04, r);
    vec2 s = p + vec2(0., .24); m = max(m, smoothstep(.014, .004, abs(s.x + .1 * s.y * s.y * 8.)) * step(abs(s.y), .1)); vec2 l = vec2(abs(s.x) - .055, s.y + .02 - abs(s.x) * .6); m = max(m, smoothstep(.012, -.012, length(l / vec2(1.6, .8)) - .034));
    vec2 w = weave(u * 58.); return vec3(w.x, .87 + .16 * w.x, m * (.8 + .3 * w.x) - .5);
  }
  vec2 q = u * vec2(9, 12), c = vec2(fract(q.x) - .5, q.y); float x = (abs(c.x) - .25) / .27, y = (fract(c.y + abs(c.x) * 1.1) - .5) / .6, s = sqrt(max(0., 1. - x * x - y * y)); // Knitted wool
  return vec3(s * 1.3 + .15 * n.x, .7 + .36 * s + .06 * (n.y - .5), 0.);
}
void main() { vec3 c = pat(vUv); ink = vec4(clamp(c.y * .5, 0., 1.), clamp(vec2(dFdx(c.x), dFdy(c.x)) * 1.4 + .5, 0., 1.), clamp(c.z + .5, 0., 1.)); }`;

/** Draws the patterns, once. First its program has to be built, together with the others. */
export function patterns() {
  const layer = { value: 0 },
    noises = { value: 0 },
    noise = { value: new Float32Array(20) },
    push = { value: new Float32Array(10) },
    sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      raw(
        'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
        PATTERNS,
        { uLayer: layer, uNoises: noises, uNoise: noise, uPush: push },
        { depthTest: false },
      ),
    );
  sheet.frustumCulled = false;
  const draw = (r: THREE.WebGLRenderer, camera: THREE.Camera) => {
    const rt = new THREE.WebGLArrayRenderTarget(512, 512, LAYERS, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        depthBuffer: false,
        anisotropy: 8,
      }),
      scene = new THREE.Scene().add(sheet);
    NOISES.forEach((list, i) => {
      layer.value = i;
      noises.value = list.length;
      list.forEach(([x, y, detail = 4, pushed = 0, px = 0, py = 0], k) => {
        noise.value.set([x, y, detail, pushed], k * 4);
        push.value.set([px, py], k * 2);
      });
      rt.texture.generateMipmaps = i === LAYERS - 1; // Smaller copies once, at the end
      r.setRenderTarget(rt, i);
      r.render(scene, camera);
    });
    r.setRenderTarget(null);
    sheet.material.dispose();
    sheet.geometry.dispose();
    maps.tDetail!.value = rt.texture;
  };
  return { sheet, draw };
}

/** Loads the three light pictures, and hands them over once the graphics card is free. Before that, the page would have to wait for it. */
export async function lightMaps(e: Engine, pictures: Files['pictures'], free: Promise<unknown>, step: () => void) {
  const slot = { fill: maps.tFill, sun: maps.tSun, lamps: maps.tLamps };
  await Promise.all(
    pictures.map(async ([name, file]) => {
      const t = new THREE.Texture(
        await createImageBitmap(await file, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
      );
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
      slot[name]!.value = t;
      await free;
      await pause();
      e.renderer.initTexture(t);
      step();
    }),
  );
}

/** Light for something that stands free or moves: blends the nearest places we measured. Finding those is only needed after a move. */
export function probeAt(data: RoomData) {
  const was = new THREE.Vector3(1e9);
  let near: { p: RoomData['probes'][number]; k: number }[] = [];
  return (at: THREE.Vector3, out: THREE.Color[]) => {
    if (was.distanceToSquared(at) > 1e-5) {
      was.copy(at);
      near = data.probes
        .map((p) => ({ p, k: 1 / (0.02 + (p.at[0] - at.x) ** 2 + 2 * (p.at[1] - at.y) ** 2 + (p.at[2] - at.z) ** 2) ** 1.5 }))
        .sort((a, b) => b.k - a.k)
        .slice(0, 4);
      const sum = near.reduce((n, q) => n + q.k, 0);
      for (const q of near) q.k /= sum;
    }
    for (let i = 0; i < 6; i++) {
      const c = out[i]!.setRGB(0, 0, 0);
      for (const { p, k } of near)
        for (const ch of CHANNELS) {
          const v = p[ch][i]!,
            l = light[ch];
          c.r += l.r * v[0]! * k;
          c.g += l.g * (v[1] ?? v[0]!) * k;
          c.b += l.b * (v[2] ?? v[0]!) * k;
        }
    }
  };
}

/** Gives a plain three.js shape the extra numbers our surfaces expect. */
export function dress(g: THREE.BufferGeometry, rough = 0.6, colour: (i: number) => THREE.Color = () => WHITE, layer = 0) {
  const n = g.attributes.position!.count,
    kind = new Float32Array(n * 2).fill(1),
    tint = new Float32Array(n * 4),
    uv = g.attributes.uv;
  for (let i = 0; i < n; i++) {
    const c = colour(i);
    kind[i * 2] = (layer + 0.03 + rough * 0.94) / 16;
    tint.set([Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b), 1], i * 4);
    if (layer && uv) uv.setXY(i, (uv.getX(i) + 16) / 64, (uv.getY(i) + 16) / 64);
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('uv2', new THREE.BufferAttribute(kind, 2));
  g.setAttribute('color', new THREE.BufferAttribute(tint, 4));
  return g;
}
const WHITE = new THREE.Color(1, 1, 1);
